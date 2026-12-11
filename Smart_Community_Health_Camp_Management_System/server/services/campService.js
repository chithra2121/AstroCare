const {
  HealthCamp,
  CampDepartment,
  CampDoctor,
  Doctor,
  Appointment,
  CampAttendance,
} = require('../models');
const AppError = require('../utils/AppError');
const { nextCode } = require('../utils/codeGenerator');
const { logAudit } = require('../utils/auditLogger');
const { createNotification } = require('../utils/notificationHelper');

async function attachCampRelations(camps) {
  if (camps.length === 0) return [];
  const campIds = camps.map((c) => c._id);

  const [campDepts, campDocs, aptStats, attStats] = await Promise.all([
    CampDepartment.find({ camp_id: { $in: campIds } }).populate('department_id').lean(),
    CampDoctor.find({ camp_id: { $in: campIds } })
      .populate({ path: 'doctor_id', populate: { path: 'user_id' } })
      .populate('department_id')
      .lean(),
    Appointment.aggregate([
      { $match: { camp_id: { $in: campIds }, status: { $nin: ['Cancelled', 'Rejected'] } } },
      {
        $group: {
          _id: '$camp_id',
          total_registrations: { $sum: 1 },
          completed_consultations: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
        },
      },
    ]),
    CampAttendance.aggregate([
      { $match: { camp_id: { $in: campIds }, status: { $ne: 'No Show' } } },
      { $group: { _id: '$camp_id', total_attendance: { $sum: 1 } } },
    ]),
  ]);

  const deptByCamp = {};
  for (const cd of campDepts) {
    const cid = cd.camp_id.toString();
    if (!cd.department_id) continue;
    if (!deptByCamp[cid]) deptByCamp[cid] = [];
    deptByCamp[cid].push({
      id: cd.department_id._id.toString(),
      name: cd.department_id.name,
      code: cd.department_id.code,
    });
  }

  const docByCamp = {};
  for (const cd of campDocs) {
    const cid = cd.camp_id.toString();
    const doc = cd.doctor_id;
    const u = doc?.user_id;
    if (!doc || !u || doc.verification_status !== 'approved' || !u.is_active) continue;
    if (!docByCamp[cid]) docByCamp[cid] = [];
    docByCamp[cid].push({
      id: doc._id.toString(),
      doctor_code: doc.doctor_code,
      full_name: u.full_name,
      qualification: doc.qualification,
      specialization: doc.specialization,
      years_of_experience: doc.years_of_experience,
      department_id: cd.department_id?._id.toString() || null,
      department_name: cd.department_id?.name || '',
    });
  }

  const aptMap = Object.fromEntries(aptStats.map((a) => [a._id.toString(), a]));
  const attMap = Object.fromEntries(attStats.map((a) => [a._id.toString(), a.total_attendance]));

  const statusOrder = { Ongoing: 1, Upcoming: 2, Completed: 3, Cancelled: 4 };
  const now = new Date();

  const enriched = camps.map((c) => {
    const cid = c._id.toString();
    const totalReg = aptMap[cid]?.total_registrations || 0;
    const completed = aptMap[cid]?.completed_consultations || 0;
    const attendance = attMap[cid] || 0;
    const remaining = Math.max(0, c.max_capacity - totalReg);
    const deadlinePassed = new Date(c.registration_deadline) < now;
    const isRegistrationOpen = ['Upcoming', 'Ongoing'].includes(c.status) && !deadlinePassed && remaining > 0;

    return {
      ...c,
      id: cid,
      total_registrations: totalReg,
      completed_consultations: completed,
      total_attendance: attendance,
      remaining_capacity: remaining,
      is_registration_open: isRegistrationOpen,
      departments: (deptByCamp[cid] || []).sort((a, b) => a.name.localeCompare(b.name)),
      doctors: (docByCamp[cid] || []).sort((a, b) => a.full_name.localeCompare(b.full_name)),
    };
  });

  return enriched.sort((a, b) => {
    const diff = (statusOrder[a.status] || 5) - (statusOrder[b.status] || 5);
    if (diff !== 0) return diff;
    return String(a.camp_date).localeCompare(String(b.camp_date));
  });
}

async function listCamps(filters = {}) {
  const { search, location, date, departmentId, status } = filters;
  const queryFilter = {};

  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    queryFilter.$or = [{ name: regex }, { location: regex }, { services_offered: regex }];
  }
  if (location) {
    queryFilter.location = new RegExp(location.trim(), 'i');
  }
  if (date) {
    queryFilter.camp_date = date;
  }
  if (status) {
    queryFilter.status = status;
  }
  if (departmentId) {
    const matching = await CampDepartment.find({ department_id: departmentId }).select('camp_id').lean();
    queryFilter._id = { $in: matching.map((m) => m.camp_id) };
  }

  const camps = await HealthCamp.find(queryFilter).lean();
  return attachCampRelations(camps);
}

async function getCampById(campId) {
  const camp = await HealthCamp.findById(campId).lean();
  if (!camp) throw new AppError(404, 'Health camp not found.');
  const [enriched] = await attachCampRelations([camp]);
  return enriched;
}

function parseDeadlineSafe(val) {
  if (!val) throw new AppError(400, 'Registration deadline is required.');
  const raw = String(val).trim();
  // Support bare YYYY-MM-DD by defaulting to end of day
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T23:59:59` : raw;
  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) {
    throw new AppError(400, 'Please enter a valid registration deadline date and time.');
  }
  return dt;
}

async function createCamp(payload, actor, ipAddress) {
  const {
    name,
    location,
    address = '',
    camp_date,
    start_time,
    end_time,
    max_capacity,
    services_offered,
    registration_deadline,
    description = '',
    status = 'Upcoming',
    department_ids = [],
    doctor_assignments = [],
  } = payload;

  if (!camp_date || Number.isNaN(new Date(`${camp_date}T00:00:00`).getTime())) {
    throw new AppError(400, 'Please enter a valid camp date.');
  }
  const parsedDeadline = parseDeadlineSafe(registration_deadline);
  if (end_time <= start_time) {
    throw new AppError(400, 'Camp end time must be after start time.');
  }
  if (parseInt(max_capacity, 10) <= 0) {
    throw new AppError(400, 'Maximum capacity must be greater than zero.');
  }

  for (const assign of doctor_assignments) {
    if (!assign.doctor_id || !assign.department_id) continue;
    const doc = await Doctor.findById(assign.doctor_id).lean();
    if (!doc || doc.verification_status !== 'approved') {
      throw new AppError(400, 'Only approved doctors can be assigned to a health camp.');
    }
  }

  const campCode = await nextCode('seq_camp_code', 'CMP');
  const camp = await HealthCamp.create({
    camp_code: campCode,
    name: name.trim(),
    location: location.trim(),
    address: address.trim(),
    camp_date,
    start_time,
    end_time,
    max_capacity: parseInt(max_capacity, 10),
    services_offered: services_offered.trim(),
    registration_deadline: parsedDeadline,
    description: description.trim(),
    status,
    created_by: actor.id,
  });

  const deptSet = new Set(department_ids.map(String));
  for (const assign of doctor_assignments) {
    if (assign.department_id) deptSet.add(String(assign.department_id));
  }

  for (const deptId of deptSet) {
    await CampDepartment.updateOne(
      { camp_id: camp._id, department_id: deptId },
      { $setOnInsert: { camp_id: camp._id, department_id: deptId } },
      { upsert: true }
    );
  }

  for (const assign of doctor_assignments) {
    if (!assign.doctor_id || !assign.department_id) continue;
    await CampDoctor.updateOne(
      { camp_id: camp._id, doctor_id: assign.doctor_id },
      { $set: { department_id: assign.department_id } },
      { upsert: true }
    );
  }

  await logAudit({
    userId: actor.id,
    userRole: actor.role,
    action: 'CAMP_CREATED',
    entityType: 'health_camp',
    entityId: camp._id,
    details: { camp_code: campCode, name },
    ipAddress,
  });

  return getCampById(camp._id);
}

async function updateCamp(campId, payload, actor, ipAddress) {
  const current = await HealthCamp.findById(campId);
  if (!current) throw new AppError(404, 'Health camp not found.');

  const startTime = payload.start_time || current.start_time;
  const endTime = payload.end_time || current.end_time;
  if (endTime <= startTime) {
    throw new AppError(400, 'Camp end time must be after start time.');
  }

  if (payload.name) current.name = payload.name.trim();
  if (payload.location) current.location = payload.location.trim();
  if (payload.address !== undefined) current.address = payload.address;
  if (payload.camp_date) {
    if (Number.isNaN(new Date(`${payload.camp_date}T00:00:00`).getTime())) {
      throw new AppError(400, 'Please enter a valid camp date.');
    }
    current.camp_date = payload.camp_date;
  }
  if (payload.start_time) current.start_time = payload.start_time;
  if (payload.end_time) current.end_time = payload.end_time;
  if (payload.max_capacity) current.max_capacity = parseInt(payload.max_capacity, 10);
  if (payload.services_offered) current.services_offered = payload.services_offered;
  if (payload.registration_deadline) {
    current.registration_deadline = parseDeadlineSafe(payload.registration_deadline);
  }
  if (payload.description !== undefined) current.description = payload.description;
  if (payload.status) current.status = payload.status;
  await current.save();

  if (Array.isArray(payload.department_ids)) {
    await CampDepartment.deleteMany({ camp_id: campId });
    for (const deptId of payload.department_ids) {
      await CampDepartment.updateOne(
        { camp_id: campId, department_id: deptId },
        { $setOnInsert: { camp_id: campId, department_id: deptId } },
        { upsert: true }
      );
    }
  }

  if (Array.isArray(payload.doctor_assignments)) {
    await CampDoctor.deleteMany({ camp_id: campId });
    for (const assign of payload.doctor_assignments) {
      if (!assign.doctor_id || !assign.department_id) continue;
      await CampDepartment.updateOne(
        { camp_id: campId, department_id: assign.department_id },
        { $setOnInsert: { camp_id: campId, department_id: assign.department_id } },
        { upsert: true }
      );
      await CampDoctor.updateOne(
        { camp_id: campId, doctor_id: assign.doctor_id },
        { $set: { department_id: assign.department_id } },
        { upsert: true }
      );
    }
  }

  await logAudit({
    userId: actor.id,
    userRole: actor.role,
    action: 'CAMP_UPDATED',
    entityType: 'health_camp',
    entityId: campId,
    ipAddress,
  });

  return getCampById(campId);
}

async function updateCampStatus(campId, status, actor, ipAddress) {
  const allowed = ['Upcoming', 'Ongoing', 'Completed', 'Cancelled'];
  if (!allowed.includes(status)) {
    throw new AppError(400, `Invalid camp status. Allowed: ${allowed.join(', ')}`);
  }
  const camp = await HealthCamp.findByIdAndUpdate(campId, { $set: { status } }, { new: true });
  if (!camp) throw new AppError(404, 'Health camp not found.');

  await logAudit({
    userId: actor.id,
    userRole: actor.role,
    action: 'CAMP_STATUS_UPDATED',
    entityType: 'health_camp',
    entityId: campId,
    details: { status },
    ipAddress,
  });

  return getCampById(campId);
}

async function getCampRegistrations(campId) {
  const apts = await Appointment.find({ camp_id: campId })
    .populate({ path: 'patient_id', populate: { path: 'user_id' } })
    .populate({ path: 'doctor_id', populate: { path: 'user_id' } })
    .populate('department_id')
    .sort({ appointment_date: 1, token_number: 1 })
    .lean();

  const attList = await CampAttendance.find({ camp_id: campId }).lean();
  const attMap = Object.fromEntries(attList.map((a) => [a.appointment_id.toString(), a]));

  return apts.map((a) => {
    const att = attMap[a._id.toString()];
    return {
      ...a,
      id: a._id.toString(),
      patient_id: a.patient_id?._id.toString(),
      patient_code: a.patient_id?.patient_code,
      patient_name: a.patient_id?.user_id?.full_name,
      patient_phone: a.patient_id?.user_id?.phone,
      patient_email: a.patient_id?.user_id?.email,
      doctor_name: a.doctor_id?.user_id?.full_name,
      specialization: a.doctor_id?.specialization,
      department_name: a.department_id?.name,
      attendance_status: att?.status || null,
      check_in_time: att?.check_in_time || null,
    };
  });
}

async function checkInAppointment(campId, appointmentId, actor, ipAddress) {
  const apt = await Appointment.findOne({ _id: appointmentId, camp_id: campId })
    .populate('patient_id')
    .populate('camp_id');
  if (!apt) throw new AppError(404, 'Appointment not found for this camp.');
  if (['Cancelled', 'Rejected'].includes(apt.status)) {
    throw new AppError(400, `Cannot check in a ${apt.status.toLowerCase()} appointment.`);
  }

  apt.checked_in = true;
  if (!apt.checked_in_at) apt.checked_in_at = new Date();
  if (apt.status === 'Pending') apt.status = 'Confirmed';
  await apt.save();

  const att = await CampAttendance.findOneAndUpdate(
    { appointment_id: appointmentId },
    {
      $set: {
        camp_id: campId,
        patient_id: apt.patient_id._id,
        checked_in_by: actor.id,
        check_in_time: new Date(),
        status: 'Checked In',
      },
    },
    { upsert: true, new: true }
  );

  await createNotification({
    userId: apt.patient_id.user_id,
    title: 'Checked In at Health Camp',
    message: `You are checked in for ${apt.camp_id.name}. Token #${apt.token_number}. Please wait for your turn.`,
    type: 'appointment',
    relatedEntityType: 'appointment',
    relatedEntityId: apt._id,
  });

  await logAudit({
    userId: actor.id,
    userRole: actor.role,
    action: 'PATIENT_CHECKED_IN',
    entityType: 'camp_attendance',
    entityId: att._id,
    details: { camp_id: campId, appointment_id: appointmentId, token_number: apt.token_number },
    ipAddress,
  });

  return att.toJSON();
}

module.exports = {
  listCamps,
  getCampById,
  createCamp,
  updateCamp,
  updateCampStatus,
  getCampRegistrations,
  checkInAppointment,
};

const {
  Doctor,
  CampDoctor,
  DoctorAvailability,
  AppointmentSlot,
  Appointment,
  Patient,
  PatientVisit,
  VitalSign,
  Diagnosis,
  Prescription,
  PrescriptionItem,
} = require('../models');
const AppError = require('../utils/AppError');
const { logAudit } = require('../utils/auditLogger');
const { todayStr } = require('../utils/mongoFormat');

function timeToMinutes(t) {
  const parts = String(t).split(':').map(Number);
  return parts[0] * 60 + parts[1];
}

function minutesToTime(mins) {
  const h = String(Math.floor(mins / 60)).padStart(2, '0');
  const m = String(mins % 60).padStart(2, '0');
  return `${h}:${m}:00`;
}

async function listDoctors({ status = 'approved', campId = null, departmentId = null } = {}) {
  const filter = {};
  if (status && status !== 'all') {
    filter.verification_status = status;
  }

  if (campId || departmentId) {
    const cdFilter = {};
    if (campId) cdFilter.camp_id = campId;
    if (departmentId) cdFilter.department_id = departmentId;
    const links = await CampDoctor.find(cdFilter).select('doctor_id').lean();
    filter._id = { $in: links.map((l) => l.doctor_id) };
  }

  const docs = await Doctor.find(filter).populate('user_id').lean();
  return docs
    .filter((d) => d.user_id && d.user_id.is_active)
    .map((d) => ({
      ...d,
      id: d._id.toString(),
      user_id: d.user_id._id.toString(),
      full_name: d.user_id.full_name,
      email: d.user_id.email,
      phone: d.user_id.phone,
      is_active: d.user_id.is_active,
    }))
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
}

async function getDoctorDashboard(user) {
  const doctorId = user.doctor_id;
  if (!doctorId) throw new AppError(404, 'Doctor profile not found.');

  if (user.verification_status !== 'approved') {
    return {
      verification_status: user.verification_status,
      rejection_reason: user.rejection_reason || null,
      stats: {
        today_appointments: 0,
        total_scheduled: 0,
        pending_consultations: 0,
        completed_consultations: 0,
      },
      today_queue: [],
      upcoming_appointments: [],
      assigned_camps: [],
    };
  }

  const today = todayStr();
  const [allDocApts, campDocs] = await Promise.all([
    Appointment.find({ doctor_id: doctorId })
      .populate({ path: 'patient_id', populate: { path: 'user_id' } })
      .populate('camp_id')
      .populate('department_id')
      .lean(),
    CampDoctor.find({ doctor_id: doctorId }).populate('camp_id').populate('department_id').lean(),
  ]);

  const visitDocs = await PatientVisit.find({
    appointment_id: { $in: allDocApts.map((a) => a._id) },
  })
    .select('_id appointment_id visit_code status')
    .lean();
  const visitByApt = Object.fromEntries(visitDocs.map((v) => [v.appointment_id.toString(), v]));

  const stats = {
    today_appointments: allDocApts.filter(
      (a) => a.appointment_date === today && !['Cancelled', 'Rejected'].includes(a.status)
    ).length,
    total_scheduled: allDocApts.filter(
      (a) => a.appointment_date >= today && ['Pending', 'Confirmed', 'In Progress'].includes(a.status)
    ).length,
    pending_consultations: allDocApts.filter((a) =>
      ['Pending', 'Confirmed', 'In Progress'].includes(a.status)
    ).length,
    completed_consultations: allDocApts.filter((a) => a.status === 'Completed').length,
  };

  const formatApt = (a) => {
    const v = visitByApt[a._id.toString()];
    return {
      ...a,
      id: a._id.toString(),
      patient_id: a.patient_id?._id.toString(),
      patient_code: a.patient_id?.patient_code,
      patient_name: a.patient_id?.user_id?.full_name,
      patient_phone: a.patient_id?.user_id?.phone,
      camp_id: a.camp_id?._id.toString(),
      camp_name: a.camp_id?.name,
      camp_location: a.camp_id?.location,
      department_name: a.department_id?.name,
      visit_id: v ? v._id.toString() : null,
      visit_code: v ? v.visit_code : null,
    };
  };

  const todayQueue = allDocApts
    .filter((a) => a.appointment_date === today)
    .sort((a, b) => a.token_number - b.token_number)
    .map(formatApt);

  const upcomingAppointments = allDocApts
    .filter((a) => a.appointment_date >= today && ['Pending', 'Confirmed', 'In Progress'].includes(a.status))
    .sort((a, b) =>
      a.appointment_date === b.appointment_date
        ? a.start_time.localeCompare(b.start_time)
        : a.appointment_date.localeCompare(b.appointment_date)
    )
    .slice(0, 10)
    .map(formatApt);

  const assignedCamps = campDocs
    .filter((cd) => cd.camp_id)
    .map((cd) => ({
      id: cd.camp_id._id.toString(),
      camp_code: cd.camp_id.camp_code,
      name: cd.camp_id.name,
      location: cd.camp_id.location,
      camp_date: cd.camp_id.camp_date,
      start_time: cd.camp_id.start_time,
      end_time: cd.camp_id.end_time,
      status: cd.camp_id.status,
      department_name: cd.department_id?.name || '',
    }))
    .sort((a, b) => String(a.camp_date).localeCompare(String(b.camp_date)));

  return {
    verification_status: user.verification_status,
    stats,
    today_queue: todayQueue,
    upcoming_appointments: upcomingAppointments,
    assigned_camps: assignedCamps,
  };
}

async function listMyAvailability(doctorId) {
  const avs = await DoctorAvailability.find({ doctor_id: doctorId })
    .populate('camp_id')
    .sort({ available_date: 1, start_time: 1 })
    .lean();

  const avIds = avs.map((a) => a._id);
  const slotStats = await AppointmentSlot.aggregate([
    { $match: { availability_id: { $in: avIds } } },
    {
      $group: {
        _id: '$availability_id',
        total_slots: { $sum: 1 },
        booked_slots: { $sum: { $cond: ['$is_booked', 1, 0] } },
        available_slots: {
          $sum: {
            $cond: [{ $and: [{ $eq: ['$is_booked', false] }, { $eq: ['$is_blocked', false] }] }, 1, 0],
          },
        },
      },
    },
  ]);
  const statMap = Object.fromEntries(slotStats.map((s) => [s._id.toString(), s]));

  return avs.map((av) => {
    const st = statMap[av._id.toString()] || { total_slots: 0, booked_slots: 0, available_slots: 0 };
    return {
      ...av,
      id: av._id.toString(),
      camp_id: av.camp_id?._id.toString(),
      camp_name: av.camp_id?.name || '',
      camp_location: av.camp_id?.location || '',
      camp_date: av.camp_id?.camp_date || '',
      total_slots: st.total_slots,
      booked_slots: st.booked_slots,
      available_slots: st.available_slots,
    };
  });
}

async function createAvailability(doctorId, payload, actor, ipAddress) {
  const {
    camp_id,
    available_date,
    start_time,
    end_time,
    slot_duration_minutes = 15,
    break_start_time = null,
    break_end_time = null,
  } = payload;

  const startMins = timeToMinutes(start_time);
  const endMins = timeToMinutes(end_time);
  const duration = parseInt(slot_duration_minutes, 10);

  if (endMins <= startMins) {
    throw new AppError(400, 'End time must be after start time.');
  }
  if (duration < 5 || duration > 120) {
    throw new AppError(400, 'Appointment duration must be between 5 and 120 minutes.');
  }
  if ((break_start_time && !break_end_time) || (!break_start_time && break_end_time)) {
    throw new AppError(400, 'Provide both break start and break end times, or leave both empty.');
  }
  if (break_start_time && break_end_time) {
    const bStart = timeToMinutes(break_start_time);
    const bEnd = timeToMinutes(break_end_time);
    if (bEnd <= bStart || bStart < startMins || bEnd > endMins) {
      throw new AppError(400, 'Break period must fall within the availability window.');
    }
  }

  const campDoc = await CampDoctor.findOne({ doctor_id: doctorId, camp_id }).populate('camp_id').lean();
  if (!campDoc || !campDoc.camp_id) {
    throw new AppError(403, 'You are not assigned to this health camp. Ask an administrator to assign you first.');
  }
  if (['Cancelled', 'Completed'].includes(campDoc.camp_id.status)) {
    throw new AppError(400, 'Cannot add availability to a completed or cancelled camp.');
  }

  const normalizedStart = start_time.length === 5 ? `${start_time}:00` : start_time;
  const normalizedEnd = end_time.length === 5 ? `${end_time}:00` : end_time;

  const existingWindows = await DoctorAvailability.find({
    doctor_id: doctorId,
    available_date,
    is_active: true,
  }).lean();

  for (const w of existingWindows) {
    if (!(w.end_time <= normalizedStart || w.start_time >= normalizedEnd)) {
      throw new AppError(
        409,
        `Overlapping availability exists on ${available_date} (${w.start_time.slice(0, 5)} - ${w.end_time.slice(0, 5)}).`
      );
    }
  }

  const availability = await DoctorAvailability.create({
    doctor_id: doctorId,
    camp_id,
    available_date,
    start_time: normalizedStart,
    end_time: normalizedEnd,
    slot_duration_minutes: duration,
    break_start_time: break_start_time
      ? break_start_time.length === 5
        ? `${break_start_time}:00`
        : break_start_time
      : null,
    break_end_time: break_end_time
      ? break_end_time.length === 5
        ? `${break_end_time}:00`
        : break_end_time
      : null,
  });

  const breakStartMins = break_start_time ? timeToMinutes(break_start_time) : null;
  const breakEndMins = break_end_time ? timeToMinutes(break_end_time) : null;
  let generatedCount = 0;

  for (let cur = startMins; cur + duration <= endMins; cur += duration) {
    const slotEnd = cur + duration;
    if (breakStartMins !== null && breakEndMins !== null) {
      if (cur < breakEndMins && slotEnd > breakStartMins) continue;
    }
    try {
      await AppointmentSlot.create({
        availability_id: availability._id,
        doctor_id: doctorId,
        camp_id,
        slot_date: available_date,
        start_time: minutesToTime(cur),
        end_time: minutesToTime(slotEnd),
      });
      generatedCount++;
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }

  await logAudit({
    userId: actor.id,
    userRole: actor.role,
    action: 'AVAILABILITY_CREATED',
    entityType: 'doctor_availability',
    entityId: availability._id,
    details: { camp_id, available_date, slots_generated: generatedCount },
    ipAddress,
  });

  return { ...availability.toJSON(), slots_generated: generatedCount };
}

async function deleteAvailability(doctorId, availabilityId, actor, ipAddress) {
  const av = await DoctorAvailability.findOne({ _id: availabilityId, doctor_id: doctorId });
  if (!av) throw new AppError(404, 'Availability schedule not found.');

  const bookedCount = await AppointmentSlot.countDocuments({
    availability_id: availabilityId,
    is_booked: true,
  });
  if (bookedCount > 0) {
    throw new AppError(409, 'Cannot remove availability that already has booked appointments.');
  }

  await AppointmentSlot.deleteMany({ availability_id: availabilityId });
  await DoctorAvailability.deleteOne({ _id: availabilityId });

  await logAudit({
    userId: actor.id,
    userRole: actor.role,
    action: 'AVAILABILITY_DELETED',
    entityType: 'doctor_availability',
    entityId: availabilityId,
    ipAddress,
  });
  return { deleted: true };
}

async function getAvailableSlots({ doctorId, campId, date }) {
  const doc = await Doctor.findById(doctorId).lean();
  if (!doc || doc.verification_status !== 'approved') return [];

  const activeAvs = await DoctorAvailability.find({ doctor_id: doctorId, is_active: true })
    .select('_id')
    .lean();

  const filter = {
    doctor_id: doctorId,
    availability_id: { $in: activeAvs.map((a) => a._id) },
    is_booked: false,
    is_blocked: false,
  };
  if (campId) filter.camp_id = campId;
  if (date) filter.slot_date = date;
  else filter.slot_date = { $gte: todayStr() };

  const slots = await AppointmentSlot.find(filter)
    .populate('camp_id')
    .sort({ slot_date: 1, start_time: 1 })
    .lean();

  return slots.map((s) => ({
    ...s,
    id: s._id.toString(),
    camp_id: s.camp_id?._id.toString(),
    camp_name: s.camp_id?.name || '',
    camp_date: s.camp_id?.camp_date || s.slot_date,
  }));
}

async function getDoctorQueue(doctorId, { status = null, date = null } = {}) {
  const filter = {
    doctor_id: doctorId,
    appointment_date: date || todayStr(),
  };

  if (status && status !== 'all') {
    if (status === 'waiting') {
      filter.status = { $in: ['Pending', 'Confirmed'] };
    } else {
      filter.status = status;
    }
  }

  const apts = await Appointment.find(filter)
    .populate({ path: 'patient_id', populate: { path: 'user_id' } })
    .populate('camp_id')
    .populate('department_id')
    .sort({ token_number: 1 })
    .lean();

  const visits = await PatientVisit.find({ appointment_id: { $in: apts.map((a) => a._id) } })
    .select('_id appointment_id visit_code status')
    .lean();
  const visitMap = Object.fromEntries(visits.map((v) => [v.appointment_id.toString(), v]));

  return apts.map((a) => {
    const v = visitMap[a._id.toString()];
    return {
      ...a,
      id: a._id.toString(),
      patient_id: a.patient_id?._id.toString(),
      patient_code: a.patient_id?.patient_code,
      gender: a.patient_id?.gender,
      blood_group: a.patient_id?.blood_group,
      date_of_birth: a.patient_id?.date_of_birth,
      allergies: a.patient_id?.allergies,
      chronic_conditions: a.patient_id?.chronic_conditions,
      patient_name: a.patient_id?.user_id?.full_name,
      patient_phone: a.patient_id?.user_id?.phone,
      camp_name: a.camp_id?.name,
      department_name: a.department_id?.name,
      visit_id: v ? v._id.toString() : null,
      visit_code: v ? v.visit_code : null,
      visit_status: v ? v.status : null,
    };
  });
}

async function getPatientMedicalHistory(patientId) {
  const pat = await Patient.findById(patientId).populate('user_id').lean();
  if (!pat || !pat.user_id) throw new AppError(404, 'Patient not found.');

  const visits = await PatientVisit.find({ patient_id: patientId })
    .populate('camp_id')
    .populate('department_id')
    .populate({ path: 'doctor_id', populate: { path: 'user_id' } })
    .sort({ visit_date: -1 })
    .lean();

  const visitIds = visits.map((v) => v._id);
  const [vitalsList, diagList, rxList] = await Promise.all([
    VitalSign.find({ visit_id: { $in: visitIds } }).lean(),
    Diagnosis.find({ visit_id: { $in: visitIds } }).lean(),
    Prescription.find({ visit_id: { $in: visitIds } }).lean(),
  ]);

  const rxIds = rxList.map((r) => r._id);
  const rxItems = rxIds.length
    ? await PrescriptionItem.find({ prescription_id: { $in: rxIds } }).sort({ created_at: 1 }).lean()
    : [];

  const vitalsMap = Object.fromEntries(vitalsList.map((x) => [x.visit_id.toString(), x]));
  const diagMap = Object.fromEntries(diagList.map((x) => [x.visit_id.toString(), x]));
  const rxMap = Object.fromEntries(rxList.map((x) => [x.visit_id.toString(), x]));
  const itemsMap = {};
  for (const item of rxItems) {
    const rid = item.prescription_id.toString();
    if (!itemsMap[rid]) itemsMap[rid] = [];
    itemsMap[rid].push({ ...item, id: item._id.toString() });
  }

  const formattedVisits = visits.map((v) => {
    const vid = v._id.toString();
    const vs = vitalsMap[vid];
    const diag = diagMap[vid];
    const rx = rxMap[vid];
    return {
      ...v,
      id: vid,
      appointment_id: v.appointment_id.toString(),
      camp_name: v.camp_id?.name,
      camp_location: v.camp_id?.location,
      department_name: v.department_id?.name,
      doctor_name: v.doctor_id?.user_id?.full_name,
      specialization: v.doctor_id?.specialization,
      qualification: v.doctor_id?.qualification,
      blood_pressure: vs?.blood_pressure || null,
      pulse_bpm: vs?.pulse_bpm || null,
      temperature_f: vs?.temperature_f || null,
      height_cm: vs?.height_cm || null,
      weight_kg: vs?.weight_kg || null,
      oxygen_saturation: vs?.oxygen_saturation || null,
      primary_diagnosis: diag?.primary_diagnosis || null,
      secondary_diagnosis: diag?.secondary_diagnosis || null,
      severity: diag?.severity || null,
      icd_code: diag?.icd_code || null,
      clinical_summary: diag?.clinical_summary || null,
      prescription_id: rx ? rx._id.toString() : null,
      prescription_code: rx?.prescription_code || null,
      prescription_notes: rx?.notes || null,
      prescription_status: rx?.status || null,
      prescription_items: rx ? itemsMap[rx._id.toString()] || [] : [],
    };
  });

  return {
    patient: {
      ...pat,
      id: pat._id.toString(),
      full_name: pat.user_id.full_name,
      email: pat.user_id.email,
      phone: pat.user_id.phone,
    },
    visits: formattedVisits,
  };
}

module.exports = {
  listDoctors,
  getDoctorDashboard,
  listMyAvailability,
  createAvailability,
  deleteAvailability,
  getAvailableSlots,
  getDoctorQueue,
  getPatientMedicalHistory,
};

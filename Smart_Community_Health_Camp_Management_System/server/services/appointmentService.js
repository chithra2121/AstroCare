const {
  Appointment,
  AppointmentSlot,
  HealthCamp,
  CampDoctor,
  DoctorAvailability,
  Patient,
  CampAttendance,
  PatientVisit,
} = require('../models');
const AppError = require('../utils/AppError');
const { nextCode, nextCampToken } = require('../utils/codeGenerator');
const { logAudit } = require('../utils/auditLogger');
const { createNotification } = require('../utils/notificationHelper');
const { todayStr } = require('../utils/mongoFormat');

async function getAppointmentDetails(appointmentId) {
  const a = await Appointment.findById(appointmentId)
    .populate({ path: 'patient_id', populate: { path: 'user_id' } })
    .populate({ path: 'doctor_id', populate: { path: 'user_id' } })
    .populate('camp_id')
    .populate('department_id')
    .lean();
  if (!a) return null;

  const att = await CampAttendance.findOne({ appointment_id: a._id }).lean();

  return {
    ...a,
    id: a._id.toString(),
    patient_id: a.patient_id?._id.toString(),
    patient_code: a.patient_id?.patient_code,
    patient_name: a.patient_id?.user_id?.full_name,
    patient_email: a.patient_id?.user_id?.email,
    patient_phone: a.patient_id?.user_id?.phone,
    patient_user_id: a.patient_id?.user_id?._id.toString(),
    doctor_id: a.doctor_id?._id.toString(),
    doctor_code: a.doctor_id?.doctor_code,
    specialization: a.doctor_id?.specialization,
    qualification: a.doctor_id?.qualification,
    doctor_name: a.doctor_id?.user_id?.full_name,
    doctor_user_id: a.doctor_id?.user_id?._id.toString(),
    camp_id: a.camp_id?._id.toString(),
    camp_code: a.camp_id?.camp_code,
    camp_name: a.camp_id?.name,
    camp_location: a.camp_id?.location,
    camp_date: a.camp_id?.camp_date,
    department_id: a.department_id?._id.toString(),
    department_name: a.department_id?.name,
    attendance_status: att?.status || null,
  };
}

async function bookAppointment({ patientId, campId, departmentId, doctorId, slotId, reason = '' }, actor, ipAddress) {
  const camp = await HealthCamp.findById(campId).lean();
  if (!camp) throw new AppError(404, 'Health camp not found.');

  if (!['Upcoming', 'Ongoing'].includes(camp.status)) {
    throw new AppError(400, `Cannot book appointment because camp status is ${camp.status}.`);
  }
  if (new Date(camp.registration_deadline) < new Date()) {
    throw new AppError(400, 'The registration deadline for this health camp has passed.');
  }

  const activeCount = await Appointment.countDocuments({
    camp_id: campId,
    status: { $nin: ['Cancelled', 'Rejected'] },
  });
  if (activeCount >= camp.max_capacity) {
    throw new AppError(400, 'This health camp has reached its maximum patient capacity.');
  }

  const assign = await CampDoctor.findOne({
    camp_id: campId,
    doctor_id: doctorId,
    department_id: departmentId,
  })
    .populate({ path: 'doctor_id', populate: { path: 'user_id' } })
    .lean();

  if (!assign || !assign.doctor_id) {
    throw new AppError(400, 'Selected doctor is not assigned to this camp and department.');
  }
  if (assign.doctor_id.verification_status !== 'approved') {
    throw new AppError(400, 'Selected doctor is not verified for consultations.');
  }

  // Atomic slot reservation: only ONE concurrent caller can claim is_booked: false -> true
  const slot = await AppointmentSlot.findOneAndUpdate(
    { _id: slotId, doctor_id: doctorId, camp_id: campId, is_booked: false, is_blocked: false },
    { $set: { is_booked: true } },
    { new: true }
  );

  if (!slot) {
    const existingSlot = await AppointmentSlot.findById(slotId).lean();
    if (!existingSlot) throw new AppError(404, 'Appointment slot not found.');
    if (existingSlot.doctor_id.toString() !== doctorId || existingSlot.camp_id.toString() !== campId) {
      throw new AppError(400, 'Selected slot does not belong to the chosen doctor or health camp.');
    }
    if (existingSlot.is_blocked) throw new AppError(400, 'This time slot is currently unavailable.');
    throw new AppError(409, 'This appointment slot has already been booked. Please choose another slot.');
  }

  try {
    const av = await DoctorAvailability.findById(slot.availability_id).lean();
    if (!av || !av.is_active) {
      throw new AppError(400, 'This time slot is currently unavailable.');
    }
    if (slot.slot_date < todayStr()) {
      throw new AppError(400, 'Cannot book an appointment slot in the past.');
    }

    const dup = await Appointment.findOne({
      patient_id: patientId,
      appointment_date: slot.slot_date,
      start_time: slot.start_time,
      status: { $nin: ['Cancelled', 'Rejected'] },
    }).lean();
    if (dup) {
      throw new AppError(409, 'You already have an active appointment scheduled at this date and time.');
    }

    const tokenNumber = await nextCampToken(campId, slot.slot_date);
    const appointmentCode = await nextCode('seq_appointment_code', 'APT');

    const created = await Appointment.create({
      appointment_code: appointmentCode,
      patient_id: patientId,
      doctor_id: doctorId,
      camp_id: campId,
      department_id: departmentId,
      slot_id: slot._id,
      appointment_date: slot.slot_date,
      start_time: slot.start_time,
      end_time: slot.end_time,
      token_number: tokenNumber,
      status: 'Confirmed',
      reason: reason ? reason.trim() : null,
    });

    const pat = await Patient.findById(patientId).populate('user_id').lean();

    await createNotification({
      userId: pat.user_id._id,
      title: 'Appointment Confirmed',
      message: `Booking ${appointmentCode} at ${camp.name} with ${assign.doctor_id.user_id.full_name} is confirmed. Your Token Number is #${tokenNumber}.`,
      type: 'appointment',
      relatedEntityType: 'appointment',
      relatedEntityId: created._id,
    });

    await createNotification({
      userId: assign.doctor_id.user_id._id,
      title: 'New Patient Appointment',
      message: `${pat.user_id.full_name} (${pat.patient_code}) booked Token #${tokenNumber} at ${camp.name}.`,
      type: 'appointment',
      relatedEntityType: 'appointment',
      relatedEntityId: created._id,
    });

    await logAudit({
      userId: actor.id,
      userRole: actor.role,
      action: 'APPOINTMENT_BOOKED',
      entityType: 'appointment',
      entityId: created._id,
      details: {
        appointment_code: appointmentCode,
        patient_id: patientId,
        camp_id: campId,
        token_number: tokenNumber,
      },
      ipAddress,
    });

    return getAppointmentDetails(created._id);
  } catch (err) {
    // Release slot lock on any validation/insert failure
    await AppointmentSlot.updateOne({ _id: slot._id }, { $set: { is_booked: false } });
    throw err;
  }
}

async function listPatientAppointments(patientId) {
  const apts = await Appointment.find({ patient_id: patientId })
    .populate({ path: 'doctor_id', populate: { path: 'user_id' } })
    .populate('camp_id')
    .populate('department_id')
    .sort({ appointment_date: -1, start_time: -1 })
    .lean();

  const visits = await PatientVisit.find({ appointment_id: { $in: apts.map((a) => a._id) } })
    .select('_id appointment_id visit_code')
    .lean();
  const visitMap = Object.fromEntries(visits.map((v) => [v.appointment_id.toString(), v]));

  return apts.map((a) => {
    const v = visitMap[a._id.toString()];
    return {
      ...a,
      id: a._id.toString(),
      doctor_id: a.doctor_id?._id.toString(),
      doctor_code: a.doctor_id?.doctor_code,
      specialization: a.doctor_id?.specialization,
      doctor_name: a.doctor_id?.user_id?.full_name,
      camp_id: a.camp_id?._id.toString(),
      camp_code: a.camp_id?.camp_code,
      camp_name: a.camp_id?.name,
      camp_location: a.camp_id?.location,
      camp_status: a.camp_id?.status,
      department_name: a.department_id?.name,
      visit_id: v ? v._id.toString() : null,
      visit_code: v ? v.visit_code : null,
    };
  });
}

async function listAllAppointments(filters = {}) {
  const { campId, doctorId, status, date, search } = filters;
  const queryFilter = {};
  if (campId) queryFilter.camp_id = campId;
  if (doctorId) queryFilter.doctor_id = doctorId;
  if (status && status !== 'all') queryFilter.status = status;
  if (date) queryFilter.appointment_date = date;

  const apts = await Appointment.find(queryFilter)
    .populate({ path: 'patient_id', populate: { path: 'user_id' } })
    .populate({ path: 'doctor_id', populate: { path: 'user_id' } })
    .populate('camp_id')
    .populate('department_id')
    .sort({ appointment_date: -1, token_number: 1 })
    .lean();

  const [attList, visits] = await Promise.all([
    CampAttendance.find({ appointment_id: { $in: apts.map((a) => a._id) } }).lean(),
    PatientVisit.find({ appointment_id: { $in: apts.map((a) => a._id) } })
      .select('_id appointment_id visit_code')
      .lean(),
  ]);
  const attMap = Object.fromEntries(attList.map((a) => [a.appointment_id.toString(), a.status]));
  const visitMap = Object.fromEntries(visits.map((v) => [v.appointment_id.toString(), v]));

  let mapped = apts.map((a) => {
    const aid = a._id.toString();
    const v = visitMap[aid];
    return {
      ...a,
      id: aid,
      patient_id: a.patient_id?._id.toString(),
      patient_code: a.patient_id?.patient_code,
      patient_name: a.patient_id?.user_id?.full_name,
      patient_phone: a.patient_id?.user_id?.phone,
      doctor_id: a.doctor_id?._id.toString(),
      doctor_code: a.doctor_id?.doctor_code,
      specialization: a.doctor_id?.specialization,
      doctor_name: a.doctor_id?.user_id?.full_name,
      camp_id: a.camp_id?._id.toString(),
      camp_code: a.camp_id?.camp_code,
      camp_name: a.camp_id?.name,
      camp_location: a.camp_id?.location,
      department_name: a.department_id?.name,
      attendance_status: attMap[aid] || null,
      visit_id: v ? v._id.toString() : null,
      visit_code: v ? v.visit_code : null,
    };
  });

  if (search) {
    const q = search.trim().toLowerCase();
    mapped = mapped.filter(
      (a) =>
        a.appointment_code?.toLowerCase().includes(q) ||
        a.patient_code?.toLowerCase().includes(q) ||
        a.patient_name?.toLowerCase().includes(q) ||
        a.doctor_name?.toLowerCase().includes(q)
    );
  }

  return mapped;
}

const ALLOWED_TRANSITIONS = {
  Pending: ['Confirmed', 'Rejected', 'Cancelled'],
  Confirmed: ['In Progress', 'Cancelled', 'Rejected'],
  'In Progress': ['Completed'],
  Completed: [],
  Cancelled: [],
  Rejected: [],
};

async function updateAppointmentStatus(appointmentId, { status, reason = null }, actor, ipAddress) {
  const apt = await Appointment.findById(appointmentId)
    .populate('patient_id')
    .populate('camp_id');
  if (!apt) throw new AppError(404, 'Appointment not found.');

  if (actor.role === 'patient') {
    if (apt.patient_id._id.toString() !== actor.patient_id) {
      throw new AppError(403, 'You can only manage your own appointments.');
    }
    if (status !== 'Cancelled') {
      throw new AppError(403, 'Patients can only cancel their appointments.');
    }
  } else if (actor.role === 'doctor') {
    if (apt.doctor_id.toString() !== actor.doctor_id) {
      throw new AppError(403, 'You can only update appointments assigned to you.');
    }
  }

  const allowedNext = ALLOWED_TRANSITIONS[apt.status] || [];
  if (!allowedNext.includes(status)) {
    throw new AppError(400, `Cannot change appointment status from "${apt.status}" to "${status}".`);
  }

  const prevStatus = apt.status;
  apt.status = status;
  if (['Cancelled', 'Rejected'].includes(status) && reason) {
    apt.cancellation_reason = reason;
  }
  await apt.save();

  if (['Cancelled', 'Rejected'].includes(status)) {
    await AppointmentSlot.updateOne({ _id: apt.slot_id }, { $set: { is_booked: false } });
  }

  const notifTitle =
    status === 'Cancelled'
      ? 'Appointment Cancelled'
      : status === 'Rejected'
      ? 'Appointment Rejected'
      : status === 'Confirmed'
      ? 'Appointment Confirmed'
      : `Appointment ${status}`;

  await createNotification({
    userId: apt.patient_id.user_id,
    title: notifTitle,
    message: `Your appointment ${apt.appointment_code} at ${apt.camp_id.name} is now ${status}.${reason ? ` Reason: ${reason}` : ''}`,
    type: status === 'Cancelled' || status === 'Rejected' ? 'warning' : 'appointment',
    relatedEntityType: 'appointment',
    relatedEntityId: apt._id,
  });

  await logAudit({
    userId: actor.id,
    userRole: actor.role,
    action: 'APPOINTMENT_STATUS_UPDATED',
    entityType: 'appointment',
    entityId: apt._id,
    details: { from: prevStatus, to: status, reason },
    ipAddress,
  });

  return getAppointmentDetails(apt._id);
}

async function rescheduleAppointment(appointmentId, { new_slot_id, reason = 'Rescheduled' }, actor, ipAddress) {
  const oldApt = await Appointment.findById(appointmentId).populate('patient_id');
  if (!oldApt) throw new AppError(404, 'Appointment not found.');

  if (actor.role === 'patient' && oldApt.patient_id._id.toString() !== actor.patient_id) {
    throw new AppError(403, 'You can only reschedule your own appointments.');
  }
  if (!['Pending', 'Confirmed'].includes(oldApt.status)) {
    throw new AppError(400, `Only Pending or Confirmed appointments can be rescheduled (current: ${oldApt.status}).`);
  }

  const newSlot = await AppointmentSlot.findOneAndUpdate(
    { _id: new_slot_id, is_booked: false, is_blocked: false },
    { $set: { is_booked: true } },
    { new: true }
  );
  if (!newSlot) {
    throw new AppError(409, 'The selected new slot is not available.');
  }

  try {
    const camp = await HealthCamp.findById(newSlot.camp_id).lean();
    if (!camp || !['Upcoming', 'Ongoing'].includes(camp.status)) {
      throw new AppError(400, 'Target health camp is not open for bookings.');
    }
    if (new Date(camp.registration_deadline) < new Date()) {
      throw new AppError(400, 'Registration deadline for the target camp has passed.');
    }

    if (newSlot.camp_id.toString() !== oldApt.camp_id.toString()) {
      const activeCount = await Appointment.countDocuments({
        camp_id: newSlot.camp_id,
        status: { $nin: ['Cancelled', 'Rejected'] },
      });
      if (activeCount >= camp.max_capacity) {
        throw new AppError(400, 'Target health camp has reached maximum capacity.');
      }
    }

    oldApt.status = 'Cancelled';
    oldApt.cancellation_reason = `Rescheduled: ${reason}`;
    await oldApt.save();
    await AppointmentSlot.updateOne({ _id: oldApt.slot_id }, { $set: { is_booked: false } });

    const cd = await CampDoctor.findOne({ camp_id: newSlot.camp_id, doctor_id: newSlot.doctor_id }).lean();
    const deptId = cd?.department_id || oldApt.department_id;

    const nextToken = await nextCampToken(newSlot.camp_id.toString(), newSlot.slot_date);
    const newCode = await nextCode('seq_appointment_code', 'APT');

    const created = await Appointment.create({
      appointment_code: newCode,
      patient_id: oldApt.patient_id._id,
      doctor_id: newSlot.doctor_id,
      camp_id: newSlot.camp_id,
      department_id: deptId,
      slot_id: newSlot._id,
      appointment_date: newSlot.slot_date,
      start_time: newSlot.start_time,
      end_time: newSlot.end_time,
      token_number: nextToken,
      status: 'Confirmed',
      reason: oldApt.reason,
      rescheduled_from_id: oldApt._id,
    });

    await createNotification({
      userId: oldApt.patient_id.user_id,
      title: 'Appointment Rescheduled',
      message: `Appointment ${oldApt.appointment_code} has been rescheduled to ${newSlot.slot_date} at ${newSlot.start_time.slice(0, 5)} (${newCode}, Token #${nextToken}).`,
      type: 'appointment',
      relatedEntityType: 'appointment',
      relatedEntityId: created._id,
    });

    await logAudit({
      userId: actor.id,
      userRole: actor.role,
      action: 'APPOINTMENT_RESCHEDULED',
      entityType: 'appointment',
      entityId: created._id,
      details: { previous_id: oldApt._id, new_code: newCode, token_number: nextToken },
      ipAddress,
    });

    return getAppointmentDetails(created._id);
  } catch (err) {
    await AppointmentSlot.updateOne({ _id: newSlot._id }, { $set: { is_booked: false } });
    throw err;
  }
}

module.exports = {
  bookAppointment,
  listPatientAppointments,
  listAllAppointments,
  updateAppointmentStatus,
  rescheduleAppointment,
  getAppointmentDetails,
};

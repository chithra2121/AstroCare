const {
  Appointment,
  PatientVisit,
  VitalSign,
  Diagnosis,
  Prescription,
  PrescriptionItem,
  CampAttendance,
} = require('../models');
const AppError = require('../utils/AppError');
const { nextCode } = require('../utils/codeGenerator');
const { logAudit } = require('../utils/auditLogger');
const { createNotification } = require('../utils/notificationHelper');

async function getVisitByIdFull(visitId) {
  const pv = await PatientVisit.findById(visitId)
    .populate({ path: 'patient_id', populate: { path: 'user_id' } })
    .populate({ path: 'doctor_id', populate: { path: 'user_id' } })
    .populate('camp_id')
    .populate('department_id')
    .populate('appointment_id')
    .lean();
  if (!pv) return null;

  const [vs, diag, rx] = await Promise.all([
    VitalSign.findOne({ visit_id: pv._id }).lean(),
    Diagnosis.findOne({ visit_id: pv._id }).lean(),
    Prescription.findOne({ visit_id: pv._id }).lean(),
  ]);

  let prescription_items = [];
  if (rx) {
    const items = await PrescriptionItem.find({ prescription_id: rx._id })
      .populate('medicine_id')
      .sort({ created_at: 1 })
      .lean();
    prescription_items = items.map((i) => ({
      ...i,
      id: i._id.toString(),
      medicine_id: i.medicine_id?._id.toString() || null,
      unit_of_measurement: i.medicine_id?.unit_of_measurement || null,
    }));
  }

  return {
    ...pv,
    id: pv._id.toString(),
    appointment_id: pv.appointment_id?._id.toString(),
    patient_id: pv.patient_id?._id.toString(),
    patient_code: pv.patient_id?.patient_code,
    date_of_birth: pv.patient_id?.date_of_birth,
    gender: pv.patient_id?.gender,
    blood_group: pv.patient_id?.blood_group,
    allergies: pv.patient_id?.allergies,
    chronic_conditions: pv.patient_id?.chronic_conditions,
    patient_name: pv.patient_id?.user_id?.full_name,
    patient_email: pv.patient_id?.user_id?.email,
    patient_phone: pv.patient_id?.user_id?.phone,
    doctor_id: pv.doctor_id?._id.toString(),
    doctor_code: pv.doctor_id?.doctor_code,
    qualification: pv.doctor_id?.qualification,
    specialization: pv.doctor_id?.specialization,
    registration_number: pv.doctor_id?.registration_number,
    doctor_name: pv.doctor_id?.user_id?.full_name,
    camp_code: pv.camp_id?.camp_code,
    camp_name: pv.camp_id?.name,
    camp_location: pv.camp_id?.location,
    department_name: pv.department_id?.name,
    appointment_code: pv.appointment_id?.appointment_code,
    token_number: pv.appointment_id?.token_number,
    appointment_date: pv.appointment_id?.appointment_date,
    start_time: pv.appointment_id?.start_time,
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
    prescription_items,
  };
}

async function startConsultation(appointmentId, doctorUser, ipAddress) {
  const apt = await Appointment.findById(appointmentId);
  if (!apt) throw new AppError(404, 'Appointment not found.');

  if (apt.doctor_id.toString() !== doctorUser.doctor_id) {
    throw new AppError(403, 'You can only start consultations for your own appointments.');
  }
  if (['Cancelled', 'Rejected'].includes(apt.status)) {
    throw new AppError(400, `Cannot start consultation for a ${apt.status.toLowerCase()} appointment.`);
  }

  let visit = await PatientVisit.findOne({ appointment_id: appointmentId });
  if (visit) {
    return getVisitByIdFull(visit._id);
  }

  const visitCode = await nextCode('seq_visit_code', 'VIS');
  visit = await PatientVisit.create({
    visit_code: visitCode,
    appointment_id: apt._id,
    patient_id: apt.patient_id,
    doctor_id: apt.doctor_id,
    camp_id: apt.camp_id,
    department_id: apt.department_id,
    status: 'In Progress',
    created_by: doctorUser.id,
    updated_by: doctorUser.id,
  });

  if (apt.status !== 'Completed') {
    apt.status = 'In Progress';
    await apt.save();
  }

  await CampAttendance.updateOne(
    { appointment_id: apt._id },
    { $set: { status: 'In Consultation' } }
  );

  await logAudit({
    userId: doctorUser.id,
    userRole: doctorUser.role,
    action: 'CONSULTATION_STARTED',
    entityType: 'patient_visit',
    entityId: visit._id,
    details: { appointment_id: appointmentId, visit_code: visitCode },
    ipAddress,
  });

  return getVisitByIdFull(visit._id);
}

async function saveConsultation(appointmentId, payload, doctorUser, ipAddress) {
  const {
    symptoms = '',
    observations = '',
    doctor_notes = '',
    follow_up_date = null,
    follow_up_instructions = '',
    status = 'Completed',
    vitals = {},
    diagnosis = {},
    prescription = {},
  } = payload;

  if (!['In Progress', 'Completed'].includes(status)) {
    throw new AppError(400, 'Consultation status must be "In Progress" or "Completed".');
  }

  const apt = await Appointment.findById(appointmentId)
    .populate('patient_id')
    .populate('camp_id');
  if (!apt) throw new AppError(404, 'Appointment not found.');

  if (apt.doctor_id.toString() !== doctorUser.doctor_id) {
    throw new AppError(403, 'You are not authorized to record consultations for this appointment.');
  }
  if (['Cancelled', 'Rejected'].includes(apt.status)) {
    throw new AppError(400, `Cannot record consultation for a ${apt.status.toLowerCase()} appointment.`);
  }

  let visit = await PatientVisit.findOne({ appointment_id: appointmentId });
  if (visit) {
    visit.symptoms = symptoms;
    visit.observations = observations;
    visit.doctor_notes = doctor_notes;
    visit.follow_up_date = follow_up_date || null;
    visit.follow_up_instructions = follow_up_instructions;
    visit.status = status;
    visit.updated_by = doctorUser.id;
    await visit.save();
  } else {
    const visitCode = await nextCode('seq_visit_code', 'VIS');
    visit = await PatientVisit.create({
      visit_code: visitCode,
      appointment_id: apt._id,
      patient_id: apt.patient_id._id,
      doctor_id: apt.doctor_id,
      camp_id: apt.camp_id._id,
      department_id: apt.department_id,
      symptoms,
      observations,
      doctor_notes,
      follow_up_date: follow_up_date || null,
      follow_up_instructions,
      status,
      created_by: doctorUser.id,
      updated_by: doctorUser.id,
    });
  }

  const hasVitals =
    vitals &&
    (vitals.blood_pressure ||
      vitals.pulse_bpm ||
      vitals.temperature_f ||
      vitals.height_cm ||
      vitals.weight_kg ||
      vitals.oxygen_saturation);

  if (hasVitals) {
    await VitalSign.findOneAndUpdate(
      { visit_id: visit._id },
      {
        $set: {
          blood_pressure: vitals.blood_pressure || null,
          pulse_bpm: vitals.pulse_bpm ? parseInt(vitals.pulse_bpm, 10) : null,
          temperature_f: vitals.temperature_f ? parseFloat(vitals.temperature_f) : null,
          height_cm: vitals.height_cm ? parseFloat(vitals.height_cm) : null,
          weight_kg: vitals.weight_kg ? parseFloat(vitals.weight_kg) : null,
          oxygen_saturation: vitals.oxygen_saturation ? parseInt(vitals.oxygen_saturation, 10) : null,
          recorded_by: doctorUser.id,
          recorded_at: new Date(),
        },
      },
      { upsert: true, new: true }
    );
  }

  if (diagnosis && diagnosis.primary_diagnosis && diagnosis.primary_diagnosis.trim() !== '') {
    await Diagnosis.findOneAndUpdate(
      { visit_id: visit._id },
      {
        $set: {
          primary_diagnosis: diagnosis.primary_diagnosis.trim(),
          secondary_diagnosis: diagnosis.secondary_diagnosis || null,
          severity: diagnosis.severity || 'Moderate',
          icd_code: diagnosis.icd_code || null,
          clinical_summary: diagnosis.clinical_summary || null,
          created_by: doctorUser.id,
        },
      },
      { upsert: true, new: true }
    );
  }

  // Prescription (NEVER deducts medicine stock)
  const items = Array.isArray(prescription?.items)
    ? prescription.items.filter((i) => i.medicine_name && String(i.medicine_name).trim() !== '')
    : [];

  if (items.length > 0 || (prescription?.notes && prescription.notes.trim() !== '')) {
    let rx = await Prescription.findOne({ visit_id: visit._id });
    if (rx) {
      rx.notes = prescription.notes || '';
      await rx.save();

      const existingItems = await PrescriptionItem.find({ prescription_id: rx._id }).lean();
      const totalDispensed = existingItems.reduce((sum, i) => sum + (i.quantity_dispensed || 0), 0);
      if (totalDispensed === 0) {
        await PrescriptionItem.deleteMany({ prescription_id: rx._id });
        if (items.length > 0) {
          await PrescriptionItem.insertMany(
            items.map((item) => ({
              prescription_id: rx._id,
              medicine_id: item.medicine_id || null,
              medicine_name: item.medicine_name.trim(),
              dosage: item.dosage || 'As directed',
              frequency: item.frequency || 'Once daily',
              duration: item.duration || '5 days',
              quantity_prescribed: Math.max(1, parseInt(item.quantity_prescribed, 10) || 1),
              instructions: item.instructions || '',
            }))
          );
        }
      }
    } else {
      const rxCode = await nextCode('seq_prescription_code', 'RX');
      rx = await Prescription.create({
        prescription_code: rxCode,
        visit_id: visit._id,
        patient_id: apt.patient_id._id,
        doctor_id: apt.doctor_id,
        notes: prescription.notes || '',
        status: 'Issued',
      });
      if (items.length > 0) {
        await PrescriptionItem.insertMany(
          items.map((item) => ({
            prescription_id: rx._id,
            medicine_id: item.medicine_id || null,
            medicine_name: item.medicine_name.trim(),
            dosage: item.dosage || 'As directed',
            frequency: item.frequency || 'Once daily',
            duration: item.duration || '5 days',
            quantity_prescribed: Math.max(1, parseInt(item.quantity_prescribed, 10) || 1),
            instructions: item.instructions || '',
          }))
        );
      }
    }
  }

  apt.status = status === 'Completed' ? 'Completed' : 'In Progress';
  await apt.save();

  await CampAttendance.findOneAndUpdate(
    { appointment_id: apt._id },
    {
      $set: {
        camp_id: apt.camp_id._id,
        patient_id: apt.patient_id._id,
        checked_in_by: doctorUser.id,
        status: status === 'Completed' ? 'Completed' : 'In Consultation',
      },
    },
    { upsert: true }
  );

  if (status === 'Completed') {
    await createNotification({
      userId: apt.patient_id.user_id,
      title: 'Consultation Completed',
      message: `Your consultation at ${apt.camp_id.name} is complete. Your digital health record and prescription are now available.`,
      type: 'health_record',
      relatedEntityType: 'patient_visit',
      relatedEntityId: visit._id,
    });

    if (follow_up_date) {
      await createNotification({
        userId: apt.patient_id.user_id,
        title: 'Follow-up Scheduled',
        message: `Doctor recommended a follow-up visit on ${follow_up_date}. ${follow_up_instructions || ''}`.trim(),
        type: 'reminder',
        relatedEntityType: 'patient_visit',
        relatedEntityId: visit._id,
      });
    }
  }

  await logAudit({
    userId: doctorUser.id,
    userRole: doctorUser.role,
    action: status === 'Completed' ? 'CONSULTATION_COMPLETED' : 'CONSULTATION_SAVED',
    entityType: 'patient_visit',
    entityId: visit._id,
    details: { appointment_id: appointmentId, patient_id: apt.patient_id._id },
    ipAddress,
  });

  return getVisitByIdFull(visit._id);
}

async function listPatientVisits(patientId) {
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
    ? await PrescriptionItem.find({ prescription_id: { $in: rxIds } })
        .populate('medicine_id')
        .sort({ created_at: 1 })
        .lean()
    : [];

  const vitalsMap = Object.fromEntries(vitalsList.map((x) => [x.visit_id.toString(), x]));
  const diagMap = Object.fromEntries(diagList.map((x) => [x.visit_id.toString(), x]));
  const rxMap = Object.fromEntries(rxList.map((x) => [x.visit_id.toString(), x]));
  const itemsMap = {};
  for (const item of rxItems) {
    const rid = item.prescription_id.toString();
    if (!itemsMap[rid]) itemsMap[rid] = [];
    itemsMap[rid].push({
      ...item,
      id: item._id.toString(),
      medicine_id: item.medicine_id?._id.toString() || null,
      unit_of_measurement: item.medicine_id?.unit_of_measurement || null,
    });
  }

  return visits.map((v) => {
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
}

async function listDoctorConsultations(doctorId) {
  const visits = await PatientVisit.find({ doctor_id: doctorId })
    .populate({ path: 'patient_id', populate: { path: 'user_id' } })
    .populate('camp_id')
    .populate('department_id')
    .sort({ visit_date: -1 })
    .lean();

  const visitIds = visits.map((v) => v._id);
  const [diagList, rxList] = await Promise.all([
    Diagnosis.find({ visit_id: { $in: visitIds } }).lean(),
    Prescription.find({ visit_id: { $in: visitIds } }).lean(),
  ]);

  const rxIds = rxList.map((r) => r._id);
  const rxItems = rxIds.length
    ? await PrescriptionItem.find({ prescription_id: { $in: rxIds } }).sort({ created_at: 1 }).lean()
    : [];

  const diagMap = Object.fromEntries(diagList.map((x) => [x.visit_id.toString(), x]));
  const rxMap = Object.fromEntries(rxList.map((x) => [x.visit_id.toString(), x]));
  const itemsMap = {};
  for (const item of rxItems) {
    const rid = item.prescription_id.toString();
    if (!itemsMap[rid]) itemsMap[rid] = [];
    itemsMap[rid].push({ ...item, id: item._id.toString() });
  }

  return visits.map((v) => {
    const vid = v._id.toString();
    const diag = diagMap[vid];
    const rx = rxMap[vid];
    return {
      ...v,
      id: vid,
      appointment_id: v.appointment_id.toString(),
      patient_id: v.patient_id?._id.toString(),
      patient_code: v.patient_id?.patient_code,
      patient_name: v.patient_id?.user_id?.full_name,
      camp_name: v.camp_id?.name,
      department_name: v.department_id?.name,
      primary_diagnosis: diag?.primary_diagnosis || null,
      severity: diag?.severity || null,
      prescription_id: rx ? rx._id.toString() : null,
      prescription_code: rx?.prescription_code || null,
      prescription_status: rx?.status || null,
      prescription_items: rx ? itemsMap[rx._id.toString()] || [] : [],
    };
  });
}

async function listPendingPrescriptions() {
  const rxList = await Prescription.find({})
    .populate({ path: 'patient_id', populate: { path: 'user_id' } })
    .populate({ path: 'doctor_id', populate: { path: 'user_id' } })
    .populate({ path: 'visit_id', populate: { path: 'camp_id' } })
    .sort({ created_at: -1 })
    .lean();

  const rxIds = rxList.map((r) => r._id);
  const rxItems = rxIds.length
    ? await PrescriptionItem.find({ prescription_id: { $in: rxIds } })
        .populate('medicine_id')
        .sort({ created_at: 1 })
        .lean()
    : [];

  const itemsMap = {};
  for (const item of rxItems) {
    const rid = item.prescription_id.toString();
    if (!itemsMap[rid]) itemsMap[rid] = [];
    itemsMap[rid].push({
      ...item,
      id: item._id.toString(),
      medicine_id: item.medicine_id?._id.toString() || null,
      unit_of_measurement: item.medicine_id?.unit_of_measurement || null,
    });
  }

  const order = { Issued: 1, 'Partially Dispensed': 2, Dispensed: 3 };
  return rxList
    .map((r) => ({
      ...r,
      id: r._id.toString(),
      patient_id: r.patient_id?._id.toString(),
      patient_code: r.patient_id?.patient_code,
      patient_name: r.patient_id?.user_id?.full_name,
      patient_phone: r.patient_id?.user_id?.phone,
      doctor_name: r.doctor_id?.user_id?.full_name,
      specialization: r.doctor_id?.specialization,
      visit_id: r.visit_id?._id.toString(),
      visit_code: r.visit_id?.visit_code,
      visit_date: r.visit_id?.visit_date,
      camp_name: r.visit_id?.camp_id?.name,
      items: itemsMap[r._id.toString()] || [],
    }))
    .sort((a, b) => (order[a.status] || 4) - (order[b.status] || 4));
}

module.exports = {
  getVisitByIdFull,
  startConsultation,
  saveConsultation,
  listPatientVisits,
  listDoctorConsultations,
  listPendingPrescriptions,
};

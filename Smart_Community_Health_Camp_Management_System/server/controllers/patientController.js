const bcrypt = require('bcrypt');
const {
  User,
  Patient,
  Appointment,
  PatientVisit,
  Diagnosis,
  Prescription,
  PrescriptionItem,
  Notification,
} = require('../models');
const AppError = require('../utils/AppError');
const { nextCode } = require('../utils/codeGenerator');
const { logAudit } = require('../utils/auditLogger');
const { todayStr } = require('../utils/mongoFormat');
const { validateRequired, validateEmail, validatePhone } = require('../validators/commonValidators');

async function getPatientDashboard(req, res, next) {
  try {
    const patientId = req.user.patient_id;
    if (!patientId) throw new AppError(404, 'Patient profile not found.');

    const today = todayStr();

    const [pat, allApts, visits, prescriptions, unreadCount] = await Promise.all([
      Patient.findById(patientId).populate('user_id').lean(),
      Appointment.find({ patient_id: patientId })
        .populate('camp_id')
        .populate({ path: 'doctor_id', populate: { path: 'user_id' } })
        .populate('department_id')
        .lean(),
      PatientVisit.find({ patient_id: patientId })
        .populate('camp_id')
        .populate('department_id')
        .populate({ path: 'doctor_id', populate: { path: 'user_id' } })
        .sort({ visit_date: -1 })
        .limit(5)
        .lean(),
      Prescription.find({ patient_id: patientId })
        .populate({ path: 'doctor_id', populate: { path: 'user_id' } })
        .populate({ path: 'visit_id', populate: { path: 'camp_id' } })
        .sort({ created_at: -1 })
        .limit(5)
        .lean(),
      Notification.countDocuments({ user_id: req.user.id, is_read: false }),
    ]);

    const upcoming = allApts
      .filter((a) => a.appointment_date >= today && ['Pending', 'Confirmed', 'In Progress'].includes(a.status))
      .sort((a, b) =>
        a.appointment_date === b.appointment_date
          ? a.start_time.localeCompare(b.start_time)
          : a.appointment_date.localeCompare(b.appointment_date)
      )
      .slice(0, 3)
      .map((a) => ({
        ...a,
        id: a._id.toString(),
        camp_name: a.camp_id?.name,
        camp_location: a.camp_id?.location,
        doctor_name: a.doctor_id?.user_id?.full_name,
        specialization: a.doctor_id?.specialization,
        department_name: a.department_id?.name,
      }));

    const regCampMap = new Map();
    for (const a of allApts) {
      if (!['Cancelled', 'Rejected'].includes(a.status) && a.camp_id) {
        const cid = a.camp_id._id.toString();
        if (!regCampMap.has(cid)) {
          regCampMap.set(cid, {
            id: cid,
            camp_code: a.camp_id.camp_code,
            name: a.camp_id.name,
            location: a.camp_id.location,
            camp_date: a.camp_id.camp_date,
            status: a.camp_id.status,
          });
        }
      }
    }

    const diagList = visits.length
      ? await Diagnosis.find({ visit_id: { $in: visits.map((v) => v._id) } }).lean()
      : [];
    const diagMap = Object.fromEntries(diagList.map((d) => [d.visit_id.toString(), d.primary_diagnosis]));

    const formattedVisits = visits.map((v) => ({
      ...v,
      id: v._id.toString(),
      camp_name: v.camp_id?.name,
      department_name: v.department_id?.name,
      doctor_name: v.doctor_id?.user_id?.full_name,
      primary_diagnosis: diagMap[v._id.toString()] || null,
    }));

    const rxIds = prescriptions.map((r) => r._id);
    const rxItemCounts = rxIds.length
      ? await PrescriptionItem.aggregate([
          { $match: { prescription_id: { $in: rxIds } } },
          { $group: { _id: '$prescription_id', count: { $sum: 1 } } },
        ])
      : [];
    const countMap = Object.fromEntries(rxItemCounts.map((c) => [c._id.toString(), c.count]));

    const formattedRx = prescriptions.map((r) => ({
      ...r,
      id: r._id.toString(),
      doctor_name: r.doctor_id?.user_id?.full_name,
      visit_date: r.visit_id?.visit_date,
      camp_name: r.visit_id?.camp_id?.name,
      item_count: countMap[r._id.toString()] || 0,
    }));

    res.json({
      success: true,
      data: {
        patient: {
          ...pat,
          id: pat._id.toString(),
          full_name: pat.user_id?.full_name,
          email: pat.user_id?.email,
          phone: pat.user_id?.phone,
        },
        upcoming_appointments: upcoming,
        registered_camps: Array.from(regCampMap.values()),
        previous_visits: formattedVisits,
        recent_prescriptions: formattedRx,
        unread_notifications: unreadCount,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function searchPatients(req, res, next) {
  try {
    const q = req.query.search ? req.query.search.trim().toLowerCase() : null;
    const patients = await Patient.find({}).populate('user_id').sort({ created_at: -1 }).limit(150).lean();

    const [aptCounts, visitCounts] = await Promise.all([
      Appointment.aggregate([{ $group: { _id: '$patient_id', count: { $sum: 1 } } }]),
      PatientVisit.aggregate([{ $group: { _id: '$patient_id', count: { $sum: 1 } } }]),
    ]);
    const aptMap = Object.fromEntries(aptCounts.map((c) => [c._id.toString(), c.count]));
    const visitMap = Object.fromEntries(visitCounts.map((c) => [c._id.toString(), c.count]));

    let rows = patients
      .filter((p) => p.user_id)
      .map((p) => ({
        ...p,
        id: p._id.toString(),
        full_name: p.user_id.full_name,
        email: p.user_id.email,
        phone: p.user_id.phone,
        is_active: p.user_id.is_active,
        user_created_at: p.user_id.created_at,
        appointment_count: aptMap[p._id.toString()] || 0,
        visit_count: visitMap[p._id.toString()] || 0,
      }));

    if (q) {
      rows = rows.filter(
        (p) =>
          p.patient_code?.toLowerCase().includes(q) ||
          p.full_name?.toLowerCase().includes(q) ||
          p.email?.toLowerCase().includes(q) ||
          p.phone?.toLowerCase().includes(q)
      );
    }

    res.json({ success: true, data: rows.slice(0, 100) });
  } catch (err) {
    next(err);
  }
}

async function registerWalkInPatient(req, res, next) {
  try {
    validateRequired(['full_name', 'email', 'phone'], req.body);
    validateEmail(req.body.email);
    validatePhone(req.body.phone);

    const tempPassword = req.body.password || `WalkIn@${Math.floor(100000 + Math.random() * 900000)}`;
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    const user = await User.create({
      full_name: req.body.full_name.trim(),
      email: req.body.email.trim().toLowerCase(),
      phone: req.body.phone.trim(),
      password_hash: passwordHash,
      role: 'patient',
    });

    let pat;
    try {
      const patientCode = await nextCode('seq_patient_code', 'PAT');
      pat = await Patient.create({
        user_id: user._id,
        patient_code: patientCode,
        date_of_birth: req.body.date_of_birth || null,
        gender: req.body.gender || null,
        blood_group: req.body.blood_group || null,
        address: req.body.address || null,
        allergies: req.body.allergies || null,
      });
    } catch (err) {
      await User.deleteOne({ _id: user._id });
      throw err;
    }

    await logAudit({
      userId: req.user.id,
      userRole: req.user.role,
      action: 'WALK_IN_PATIENT_REGISTERED',
      entityType: 'patient',
      entityId: pat._id,
      details: { patient_code: pat.patient_code },
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      message: `Walk-in patient registered with Permanent ID ${pat.patient_code}.`,
      data: {
        ...pat.toJSON(),
        full_name: user.full_name,
        email: user.email,
        phone: user.phone,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPatientDashboard,
  searchPatients,
  registerWalkInPatient,
};

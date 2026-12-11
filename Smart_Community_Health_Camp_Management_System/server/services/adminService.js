const bcrypt = require('bcrypt');
const {
  User,
  Patient,
  Doctor,
  CampStaff,
  Department,
  HealthCamp,
  CampDoctor,
  Appointment,
  CampAttendance,
  PatientVisit,
  Prescription,
  Medicine,
  MedicineBatch,
  AuditLog,
  SystemSetting,
} = require('../models');
const config = require('../config/env');
const AppError = require('../utils/AppError');
const { nextCode } = require('../utils/codeGenerator');
const { logAudit } = require('../utils/auditLogger');
const { createNotification } = require('../utils/notificationHelper');
const { todayStr, startOfToday } = require('../utils/mongoFormat');

async function getNearExpiryDays() {
  try {
    const row = await SystemSetting.findOne({ setting_key: 'near_expiry_days' }).lean();
    if (row) {
      const val = parseInt(row.setting_value, 10);
      if (!Number.isNaN(val) && val > 0) return val;
    }
  } catch (_) {}
  return config.nearExpiryDays || 30;
}

async function getAdminDashboard() {
  const nearDays = await getNearExpiryDays();
  const today = todayStr();
  const todayDate = startOfToday();
  const nearLimit = new Date(todayDate);
  nearLimit.setUTCDate(nearLimit.getUTCDate() + nearDays);

  const [
    patients,
    doctors,
    camps,
    appointments,
    attendance,
    visits,
    departments,
    medicines,
    batches,
    recentActivity,
  ] = await Promise.all([
    Patient.find({}).select('created_at').lean(),
    Doctor.find({}).select('verification_status').lean(),
    HealthCamp.find({}).sort({ camp_date: 1 }).lean(),
    Appointment.find({}).select('camp_id appointment_date status').lean(),
    CampAttendance.find({}).select('camp_id status').lean(),
    PatientVisit.find({}).select('camp_id department_id status').lean(),
    Department.find({ is_active: true }).sort({ name: 1 }).lean(),
    Medicine.find({ is_active: true }).sort({ name: 1 }).lean(),
    MedicineBatch.find({}).lean(),
    AuditLog.find({}).populate('user_id').sort({ created_at: -1 }).limit(12).lean(),
  ]);

  const stockByMed = {};
  let nearExpiryCount = 0;
  for (const b of batches) {
    const exp = new Date(b.expiry_date);
    if (exp >= todayDate) {
      const mid = b.medicine_id.toString();
      stockByMed[mid] = (stockByMed[mid] || 0) + b.available_quantity;
      if (b.available_quantity > 0 && exp <= nearLimit) nearExpiryCount++;
    }
  }

  let lowStockCount = 0;
  const medStockChart = medicines.map((m) => {
    const avail = stockByMed[m._id.toString()] || 0;
    if (avail <= m.minimum_stock_level) lowStockCount++;
    return {
      name: m.name,
      min_level: m.minimum_stock_level,
      available: avail,
    };
  });

  const kpis = {
    total_patients: patients.length,
    total_doctors: doctors.length,
    approved_doctors: doctors.filter((d) => d.verification_status === 'approved').length,
    pending_doctors: doctors.filter((d) => d.verification_status === 'pending').length,
    upcoming_camps: camps.filter(
      (c) => ['Upcoming', 'Ongoing'].includes(c.status) && c.camp_date >= today
    ).length,
    today_appointments: appointments.filter(
      (a) => a.appointment_date === today && !['Cancelled', 'Rejected'].includes(a.status)
    ).length,
    completed_consultations: visits.filter((v) => v.status === 'Completed').length,
    low_stock_medicines: lowStockCount,
    near_expiry_medicines: nearExpiryCount,
    total_camp_registrations: appointments.filter((a) => !['Cancelled', 'Rejected'].includes(a.status)).length,
  };

  // Patient registration monthly chart
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const patBuckets = {};
  for (const p of patients) {
    const dt = new Date(p.created_at || Date.now());
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const label = `${monthNames[dt.getMonth()]} ${dt.getFullYear()}`;
    if (!patBuckets[key]) patBuckets[key] = { key, label, count: 0 };
    patBuckets[key].count++;
  }
  const patientRegistrationsChart = Object.values(patBuckets)
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(({ label, count }) => ({ label, count }));

  // Camp attendance chart
  const campAttendanceChart = camps.slice(0, 8).map((c) => {
    const cid = c._id.toString();
    return {
      name: c.name,
      capacity: c.max_capacity,
      registrations: appointments.filter(
        (a) => a.camp_id.toString() === cid && !['Cancelled', 'Rejected'].includes(a.status)
      ).length,
      attendance: attendance.filter((a) => a.camp_id.toString() === cid && a.status !== 'No Show').length,
      completed: visits.filter((v) => v.camp_id.toString() === cid && v.status === 'Completed').length,
    };
  });

  // Appointment statuses chart
  const statusMap = {};
  for (const a of appointments) {
    statusMap[a.status] = (statusMap[a.status] || 0) + 1;
  }
  const appointmentStatusesChart = Object.entries(statusMap)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  // Consultation completion by department
  const consultationCompletionChart = departments.map((dept) => {
    const did = dept._id.toString();
    return {
      department: dept.name,
      completed: visits.filter((v) => v.department_id.toString() === did && v.status === 'Completed').length,
      in_progress: visits.filter((v) => v.department_id.toString() === did && v.status === 'In Progress').length,
    };
  });

  return {
    kpis,
    charts: {
      patient_registrations: patientRegistrationsChart,
      camp_attendance: campAttendanceChart,
      appointment_statuses: appointmentStatusesChart,
      consultation_completion: consultationCompletionChart,
      medicine_stock: medStockChart,
    },
    recent_activity: recentActivity.map((act) => ({
      ...act,
      id: act._id.toString(),
      actor_name: act.user_id?.full_name || 'System',
    })),
  };
}

async function listPatientsAdmin() {
  const [patients, aptCounts, visitCounts] = await Promise.all([
    Patient.find({}).populate('user_id').sort({ created_at: -1 }).lean(),
    Appointment.aggregate([{ $group: { _id: '$patient_id', count: { $sum: 1 } } }]),
    PatientVisit.aggregate([{ $group: { _id: '$patient_id', count: { $sum: 1 } } }]),
  ]);
  const aptMap = Object.fromEntries(aptCounts.map((c) => [c._id.toString(), c.count]));
  const visitMap = Object.fromEntries(visitCounts.map((c) => [c._id.toString(), c.count]));

  return patients
    .filter((p) => p.user_id)
    .map((p) => ({
      ...p,
      id: p._id.toString(),
      full_name: p.user_id.full_name,
      email: p.user_id.email,
      phone: p.user_id.phone,
      is_active: p.user_id.is_active,
      last_login_at: p.user_id.last_login_at,
      registered_at: p.user_id.created_at,
      total_appointments: aptMap[p._id.toString()] || 0,
      total_visits: visitMap[p._id.toString()] || 0,
    }));
}

async function togglePatientStatus(patientId, isActive, adminUser, ipAddress) {
  const pat = await Patient.findById(patientId).lean();
  if (!pat) throw new AppError(404, 'Patient not found.');

  await User.updateOne({ _id: pat.user_id }, { $set: { is_active: Boolean(isActive) } });
  await logAudit({
    userId: adminUser.id,
    userRole: adminUser.role,
    action: isActive ? 'PATIENT_ACTIVATED' : 'PATIENT_DEACTIVATED',
    entityType: 'patient',
    entityId: patientId,
    ipAddress,
  });
  return { id: patientId, is_active: Boolean(isActive) };
}

async function listDoctorsAdmin(status = null) {
  const filter = status && status !== 'all' ? { verification_status: status } : {};
  const [docs, campCounts, consultCounts] = await Promise.all([
    Doctor.find(filter).populate('user_id').populate('verified_by').lean(),
    CampDoctor.aggregate([{ $group: { _id: '$doctor_id', count: { $sum: 1 } } }]),
    Appointment.aggregate([
      { $match: { status: 'Completed' } },
      { $group: { _id: '$doctor_id', count: { $sum: 1 } } },
    ]),
  ]);

  const campMap = Object.fromEntries(campCounts.map((c) => [c._id.toString(), c.count]));
  const consultMap = Object.fromEntries(consultCounts.map((c) => [c._id.toString(), c.count]));
  const order = { pending: 1, approved: 2, deactivated: 3, rejected: 4 };

  return docs
    .filter((d) => d.user_id)
    .map((d) => ({
      ...d,
      id: d._id.toString(),
      full_name: d.user_id.full_name,
      email: d.user_id.email,
      phone: d.user_id.phone,
      is_active: d.user_id.is_active,
      registered_at: d.user_id.created_at,
      verified_by_name: d.verified_by?.full_name || null,
      assigned_camps_count: campMap[d._id.toString()] || 0,
      completed_consultations: consultMap[d._id.toString()] || 0,
    }))
    .sort((a, b) => (order[a.verification_status] || 5) - (order[b.verification_status] || 5));
}

async function verifyDoctor(doctorId, { action, reason = '' }, adminUser, ipAddress) {
  const statusMap = {
    approve: 'approved',
    reject: 'rejected',
    deactivate: 'deactivated',
    reactivate: 'approved',
  };
  const nextStatus = statusMap[action];
  if (!nextStatus) {
    throw new AppError(400, 'Invalid action. Use approve, reject, deactivate, or reactivate.');
  }

  const doc = await Doctor.findById(doctorId);
  if (!doc) throw new AppError(404, 'Doctor not found.');

  doc.verification_status = nextStatus;
  doc.verified_by = adminUser.id;
  doc.verified_at = new Date();
  doc.rejection_reason = nextStatus === 'rejected' ? reason : null;
  await doc.save();

  const msgMap = {
    approved: 'Congratulations! Your doctor account has been verified and approved by the administrator.',
    rejected: `Your doctor verification was rejected.${reason ? ` Reason: ${reason}` : ''}`,
    deactivated: 'Your doctor account has been deactivated by the administrator.',
  };

  await createNotification({
    userId: doc.user_id,
    title: `Doctor Account ${nextStatus.charAt(0).toUpperCase() + nextStatus.slice(1)}`,
    message: msgMap[nextStatus],
    type: nextStatus === 'approved' ? 'info' : 'warning',
    relatedEntityType: 'doctor',
    relatedEntityId: doc._id,
  });

  await logAudit({
    userId: adminUser.id,
    userRole: adminUser.role,
    action: `DOCTOR_${action.toUpperCase()}`,
    entityType: 'doctor',
    entityId: doc._id,
    details: { verification_status: nextStatus, reason },
    ipAddress,
  });

  return { id: doctorId, verification_status: nextStatus };
}

async function listCampStaff() {
  const staff = await CampStaff.find({})
    .populate('user_id')
    .populate('assigned_camp_id')
    .sort({ created_at: -1 })
    .lean();

  return staff
    .filter((s) => s.user_id)
    .map((s) => ({
      ...s,
      id: s._id.toString(),
      full_name: s.user_id.full_name,
      email: s.user_id.email,
      phone: s.user_id.phone,
      is_active: s.user_id.is_active,
      last_login_at: s.user_id.last_login_at,
      registered_at: s.user_id.created_at,
      assigned_camp_id: s.assigned_camp_id?._id.toString() || null,
      assigned_camp_name: s.assigned_camp_id?.name || null,
    }));
}

async function createCampStaff(payload, adminUser, ipAddress) {
  const { full_name, email, phone, password, designation = 'Camp Coordinator', assigned_camp_id = null } = payload;
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await User.create({
    full_name: full_name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone.trim(),
    password_hash: passwordHash,
    role: 'camp_staff',
  });

  let cs;
  try {
    const staffCode = await nextCode('seq_staff_code', 'STF');
    cs = await CampStaff.create({
      user_id: user._id,
      staff_code: staffCode,
      designation: designation.trim(),
      assigned_camp_id: assigned_camp_id || null,
      created_by: adminUser.id,
    });
  } catch (err) {
    await User.deleteOne({ _id: user._id });
    throw err;
  }

  await logAudit({
    userId: adminUser.id,
    userRole: adminUser.role,
    action: 'CAMP_STAFF_CREATED',
    entityType: 'camp_staff',
    entityId: cs._id,
    details: { staff_code: cs.staff_code, email: user.email },
    ipAddress,
  });

  return {
    ...cs.toJSON(),
    full_name: user.full_name,
    email: user.email,
    phone: user.phone,
    is_active: true,
  };
}

async function updateCampStaff(staffId, payload, adminUser, ipAddress) {
  const { designation, assigned_camp_id, is_active } = payload;
  const staff = await CampStaff.findById(staffId);
  if (!staff) throw new AppError(404, 'Camp staff record not found.');

  if (designation) staff.designation = designation;
  if (assigned_camp_id !== undefined) staff.assigned_camp_id = assigned_camp_id || null;
  await staff.save();

  if (is_active !== undefined) {
    await User.updateOne({ _id: staff.user_id }, { $set: { is_active: Boolean(is_active) } });
  }

  await logAudit({
    userId: adminUser.id,
    userRole: adminUser.role,
    action: 'CAMP_STAFF_UPDATED',
    entityType: 'camp_staff',
    entityId: staffId,
    details: payload,
    ipAddress,
  });

  const populated = await CampStaff.findById(staffId).populate('user_id').populate('assigned_camp_id').lean();
  return {
    ...populated,
    id: populated._id.toString(),
    full_name: populated.user_id.full_name,
    email: populated.user_id.email,
    phone: populated.user_id.phone,
    is_active: populated.user_id.is_active,
    assigned_camp_name: populated.assigned_camp_id?.name || null,
  };
}

async function getReports() {
  const [camps, appointments, attendance, visits, prescriptions, logs] = await Promise.all([
    HealthCamp.find({}).sort({ camp_date: -1 }).lean(),
    Appointment.find({}).select('camp_id status').lean(),
    CampAttendance.find({}).select('camp_id status').lean(),
    PatientVisit.find({}).select('camp_id status').lean(),
    Prescription.find({}).select('visit_id').lean(),
    AuditLog.find({}).populate('user_id').sort({ created_at: -1 }).limit(100).lean(),
  ]);

  const visitToCamp = Object.fromEntries(visits.map((v) => [v._id.toString(), v.camp_id.toString()]));

  const campReports = camps.map((c) => {
    const cid = c._id.toString();
    return {
      id: cid,
      camp_code: c.camp_code,
      name: c.name,
      location: c.location,
      camp_date: c.camp_date,
      status: c.status,
      max_capacity: c.max_capacity,
      total_registrations: appointments.filter(
        (a) => a.camp_id.toString() === cid && !['Cancelled', 'Rejected'].includes(a.status)
      ).length,
      total_attendance: attendance.filter((a) => a.camp_id.toString() === cid && a.status !== 'No Show').length,
      completed_consultations: visits.filter((v) => v.camp_id.toString() === cid && v.status === 'Completed').length,
      prescriptions_issued: prescriptions.filter((p) => visitToCamp[p.visit_id.toString()] === cid).length,
    };
  });

  return {
    camp_reports: campReports,
    audit_logs: logs.map((l) => ({
      ...l,
      id: l._id.toString(),
      actor_name: l.user_id?.full_name || 'System',
      actor_email: l.user_id?.email || null,
    })),
  };
}

async function getSettings() {
  const rows = await SystemSetting.find({}).sort({ setting_key: 1 }).lean();
  return rows.map((r) => ({ ...r, id: r._id.toString() }));
}

async function updateSettings(settings, adminUser, ipAddress) {
  for (const [key, value] of Object.entries(settings)) {
    await SystemSetting.findOneAndUpdate(
      { setting_key: key },
      { $set: { setting_value: String(value), updated_by: adminUser.id, updated_at: new Date() } },
      { upsert: true }
    );
  }
  await logAudit({
    userId: adminUser.id,
    userRole: adminUser.role,
    action: 'SETTINGS_UPDATED',
    entityType: 'system_settings',
    details: settings,
    ipAddress,
  });
  return getSettings();
}

module.exports = {
  getAdminDashboard,
  listPatientsAdmin,
  togglePatientStatus,
  listDoctorsAdmin,
  verifyDoctor,
  listCampStaff,
  createCampStaff,
  updateCampStaff,
  getReports,
  getSettings,
  updateSettings,
};

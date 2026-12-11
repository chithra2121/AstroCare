const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { User, Patient, Doctor, CampStaff, HealthCamp } = require('../models');
const AppError = require('../utils/AppError');
const { nextCode } = require('../utils/codeGenerator');
const { logAudit } = require('../utils/auditLogger');
const { createNotification } = require('../utils/notificationHelper');

function signToken(user) {
  return jwt.sign(
    { userId: user.id, role: user.role },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

async function getFullUserProfile(userId) {
  const u = await User.findById(userId).lean();
  if (!u) return null;

  const [pat, doc, staff] = await Promise.all([
    u.role === 'patient' ? Patient.findOne({ user_id: u._id }).lean() : null,
    u.role === 'doctor' ? Doctor.findOne({ user_id: u._id }).lean() : null,
    u.role === 'camp_staff' ? CampStaff.findOne({ user_id: u._id }).lean() : null,
  ]);

  let assignedCampName = null;
  if (staff?.assigned_camp_id) {
    const camp = await HealthCamp.findById(staff.assigned_camp_id).select('name').lean();
    assignedCampName = camp?.name || null;
  }

  return {
    id: u._id.toString(),
    full_name: u.full_name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    is_active: u.is_active,
    last_login_at: u.last_login_at,
    created_at: u.created_at,
    patient_id: pat ? pat._id.toString() : null,
    patient_code: pat?.patient_code || null,
    date_of_birth: pat?.date_of_birth || null,
    gender: pat?.gender || null,
    blood_group: pat?.blood_group || null,
    address: pat?.address || null,
    emergency_contact_name: pat?.emergency_contact_name || null,
    emergency_contact_phone: pat?.emergency_contact_phone || null,
    allergies: pat?.allergies || null,
    chronic_conditions: pat?.chronic_conditions || null,
    doctor_id: doc ? doc._id.toString() : null,
    doctor_code: doc?.doctor_code || null,
    qualification: doc?.qualification || null,
    specialization: doc?.specialization || null,
    years_of_experience: doc?.years_of_experience ?? null,
    registration_number: doc?.registration_number || null,
    bio: doc?.bio || null,
    verification_status: doc?.verification_status || null,
    rejection_reason: doc?.rejection_reason || null,
    staff_id: staff ? staff._id.toString() : null,
    staff_code: staff?.staff_code || null,
    designation: staff?.designation || null,
    assigned_camp_id: staff?.assigned_camp_id ? staff.assigned_camp_id.toString() : null,
    assigned_camp_name: assignedCampName,
  };
}

async function registerPatient(payload, ipAddress) {
  const {
    full_name,
    email,
    phone,
    password,
    date_of_birth = null,
    gender = null,
    blood_group = null,
    address = null,
    emergency_contact_name = null,
    emergency_contact_phone = null,
    allergies = null,
    chronic_conditions = null,
  } = payload;

  const normalizedPassword = String(password).trim();
  const passwordHash = await bcrypt.hash(normalizedPassword, 10);

  const user = await User.create({
    full_name: full_name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone.trim(),
    password_hash: passwordHash,
    role: 'patient',
  });

  let patient;
  try {
    const patientCode = await nextCode('seq_patient_code', 'PAT');
    patient = await Patient.create({
      user_id: user._id,
      patient_code: patientCode,
      date_of_birth: date_of_birth || null,
      gender: gender || null,
      blood_group: blood_group || null,
      address: address || null,
      emergency_contact_name: emergency_contact_name || null,
      emergency_contact_phone: emergency_contact_phone || null,
      allergies: allergies || null,
      chronic_conditions: chronic_conditions || null,
    });
  } catch (err) {
    await User.deleteOne({ _id: user._id });
    throw err;
  }

  await createNotification({
    userId: user._id,
    title: 'Welcome to Smart Community Health Camp',
    message: `Your permanent Patient ID is ${patient.patient_code}. Keep it for all future camp visits and health records.`,
    type: 'info',
    relatedEntityType: 'patient',
    relatedEntityId: patient._id,
  });

  await logAudit({
    userId: user._id,
    userRole: 'patient',
    action: 'PATIENT_REGISTERED',
    entityType: 'patient',
    entityId: patient._id,
    details: { patient_code: patient.patient_code },
    ipAddress,
  });

  const userProfile = await getFullUserProfile(user._id);
  const token = signToken(userProfile);
  return { token, user: userProfile };
}

async function registerDoctor(payload, ipAddress) {
  const {
    full_name,
    email,
    phone,
    qualification,
    specialization,
    years_of_experience,
    registration_number,
    password,
    bio = null,
  } = payload;

  const existingReg = await Doctor.findOne({ registration_number: registration_number.trim() }).lean();
  if (existingReg) {
    throw new AppError(409, 'This medical registration number is already registered.');
  }

  const normalizedPassword = String(password).trim();
  const passwordHash = await bcrypt.hash(normalizedPassword, 10);
  const user = await User.create({
    full_name: full_name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone.trim(),
    password_hash: passwordHash,
    role: 'doctor',
  });

  let doctor;
  try {
    const doctorCode = await nextCode('seq_doctor_code', 'DOC');
    doctor = await Doctor.create({
      user_id: user._id,
      doctor_code: doctorCode,
      qualification: qualification.trim(),
      specialization: specialization.trim(),
      years_of_experience: parseInt(years_of_experience, 10) || 0,
      registration_number: registration_number.trim(),
      bio: bio || null,
      verification_status: 'pending',
    });
  } catch (err) {
    await User.deleteOne({ _id: user._id });
    throw err;
  }

  const admins = await User.find({ role: 'admin', is_active: true }).select('_id').lean();
  for (const admin of admins) {
    await createNotification({
      userId: admin._id,
      title: 'New Doctor Verification Request',
      message: `${full_name.trim()} (${specialization.trim()}) registered and awaits admin verification.`,
      type: 'admin',
      relatedEntityType: 'doctor',
      relatedEntityId: doctor._id,
    });
  }

  await createNotification({
    userId: user._id,
    title: 'Doctor Profile Submitted',
    message: `Your profile (${doctor.doctor_code}) is pending admin verification before clinical access is enabled.`,
    type: 'info',
    relatedEntityType: 'doctor',
    relatedEntityId: doctor._id,
  });

  await logAudit({
    userId: user._id,
    userRole: 'doctor',
    action: 'DOCTOR_REGISTERED',
    entityType: 'doctor',
    entityId: doctor._id,
    details: { doctor_code: doctor.doctor_code, registration_number },
    ipAddress,
  });

  const userProfile = await getFullUserProfile(user._id);
  const token = signToken(userProfile);
  return { token, user: userProfile };
}

async function registerAdmin(payload, ipAddress) {
  const { full_name, email, phone, password, admin_passcode } = payload;

  if (!admin_passcode || String(admin_passcode).trim() !== String(config.adminRegistrationKey)) {
    throw new AppError(403, 'Invalid admin authorization passcode. Only authorized personnel can register as Admin.');
  }

  const normalizedPassword = String(password).trim();
  const passwordHash = await bcrypt.hash(normalizedPassword, 10);
  const user = await User.create({
    full_name: full_name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone.trim(),
    password_hash: passwordHash,
    role: 'admin',
  });

  await createNotification({
    userId: user._id,
    title: 'Admin Account Created',
    message: `Welcome ${user.full_name}. Your administrator account is active.`,
    type: 'admin',
    relatedEntityType: 'user',
    relatedEntityId: user._id,
  });

  await logAudit({
    userId: user._id,
    userRole: 'admin',
    action: 'ADMIN_REGISTERED',
    entityType: 'user',
    entityId: user._id,
    details: { email: user.email },
    ipAddress,
  });

  const userProfile = await getFullUserProfile(user._id);
  const token = signToken(userProfile);
  return { token, user: userProfile };
}

async function loginUser({ email, password, expectedRole }, ipAddress) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const userRow = await User.findOne({ email: normalizedEmail });
  if (!userRow) {
    throw new AppError(401, 'No account exists with this email address. Register first or use the correct email.');
  }
  if (!userRow.is_active) {
    throw new AppError(403, 'This account has been deactivated. Please contact the administrator.');
  }

  const rawPassword = String(password);
  const normalizedPassword = rawPassword.trim();
  const match =
    (await bcrypt.compare(normalizedPassword, userRow.password_hash)) ||
    (normalizedPassword !== rawPassword && (await bcrypt.compare(rawPassword, userRow.password_hash)));
  if (!match) {
    throw new AppError(401, 'Incorrect password. Enter the password you used during registration.');
  }

  if (expectedRole && userRow.role !== expectedRole) {
    const labelMap = {
      patient: 'Patient',
      doctor: 'Doctor',
      camp_staff: 'Camp Staff',
      admin: 'Admin',
    };
    throw new AppError(
      403,
      `This account belongs to the ${labelMap[userRow.role] || userRow.role} portal. Please sign in through the ${labelMap[userRow.role] || userRow.role} login page.`
    );
  }

  userRow.last_login_at = new Date();
  await userRow.save();

  await logAudit({
    userId: userRow._id,
    userRole: userRow.role,
    action: 'USER_LOGIN',
    entityType: 'user',
    entityId: userRow._id,
    ipAddress,
  });

  const userProfile = await getFullUserProfile(userRow._id);
  const token = signToken(userProfile);
  return { token, user: userProfile };
}

async function updateOwnProfile(user, payload) {
  const userUpdate = {};
  if (payload.full_name) userUpdate.full_name = payload.full_name.trim();
  if (payload.phone) userUpdate.phone = payload.phone.trim();
  if (Object.keys(userUpdate).length > 0) {
    await User.updateOne({ _id: user.id }, { $set: userUpdate });
  }

  if (user.role === 'patient') {
    const patUpdate = {};
    for (const f of [
      'date_of_birth',
      'gender',
      'blood_group',
      'address',
      'emergency_contact_name',
      'emergency_contact_phone',
      'allergies',
      'chronic_conditions',
    ]) {
      if (payload[f] !== undefined) patUpdate[f] = payload[f] || null;
    }
    if (Object.keys(patUpdate).length > 0) {
      await Patient.updateOne({ user_id: user.id }, { $set: patUpdate });
    }
  } else if (user.role === 'doctor') {
    const docUpdate = {};
    if (payload.qualification) docUpdate.qualification = payload.qualification;
    if (payload.specialization) docUpdate.specialization = payload.specialization;
    if (payload.years_of_experience !== undefined && payload.years_of_experience !== '') {
      docUpdate.years_of_experience = parseInt(payload.years_of_experience, 10);
    }
    if (payload.bio !== undefined) docUpdate.bio = payload.bio;
    if (Object.keys(docUpdate).length > 0) {
      await Doctor.updateOne({ user_id: user.id }, { $set: docUpdate });
    }
  } else if (user.role === 'camp_staff' && payload.designation) {
    await CampStaff.updateOne({ user_id: user.id }, { $set: { designation: payload.designation } });
  }

  return getFullUserProfile(user.id);
}

module.exports = {
  registerPatient,
  registerDoctor,
  registerAdmin,
  loginUser,
  getFullUserProfile,
  updateOwnProfile,
};

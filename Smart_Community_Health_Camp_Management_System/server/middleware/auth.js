const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { User, Patient, Doctor, CampStaff } = require('../models');
const AppError = require('../utils/AppError');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError(401, 'Authentication required. Please log in.'));
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return next(new AppError(401, 'Authentication token missing.'));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, config.jwtSecret);
    } catch (err) {
      return next(new AppError(401, 'Session expired or invalid token. Please log in again.'));
    }

    const userDoc = await User.findById(decoded.userId).lean();
    if (!userDoc) {
      return next(new AppError(401, 'User account not found.'));
    }
    if (!userDoc.is_active) {
      return next(new AppError(403, 'Your account has been deactivated. Contact the administrator.'));
    }

    const [pat, doc, staff] = await Promise.all([
      userDoc.role === 'patient' ? Patient.findOne({ user_id: userDoc._id }).lean() : null,
      userDoc.role === 'doctor' ? Doctor.findOne({ user_id: userDoc._id }).lean() : null,
      userDoc.role === 'camp_staff' ? CampStaff.findOne({ user_id: userDoc._id }).lean() : null,
    ]);

    req.user = {
      id: userDoc._id.toString(),
      full_name: userDoc.full_name,
      email: userDoc.email,
      phone: userDoc.phone,
      role: userDoc.role,
      is_active: userDoc.is_active,
      patient_id: pat ? pat._id.toString() : null,
      patient_code: pat ? pat.patient_code : null,
      doctor_id: doc ? doc._id.toString() : null,
      doctor_code: doc ? doc.doctor_code : null,
      specialization: doc ? doc.specialization : null,
      verification_status: doc ? doc.verification_status : null,
      rejection_reason: doc ? doc.rejection_reason : null,
      staff_id: staff ? staff._id.toString() : null,
      staff_code: staff ? staff.staff_code : null,
      designation: staff ? staff.designation : null,
      assigned_camp_id: staff && staff.assigned_camp_id ? staff.assigned_camp_id.toString() : null,
    };

    next();
  } catch (err) {
    next(err);
  }
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'You do not have permission to access this resource.'));
    }
    next();
  };
}

function requireApprovedDoctor(req, res, next) {
  if (!req.user || req.user.role !== 'doctor') {
    return next(new AppError(403, 'Doctor access required.'));
  }
  if (req.user.verification_status !== 'approved') {
    const statusMap = {
      pending: 'Your doctor profile is awaiting administrator verification.',
      rejected: 'Your doctor verification was rejected by the administrator.',
      deactivated: 'Your doctor profile has been deactivated.',
    };
    return next(
      new AppError(
        403,
        statusMap[req.user.verification_status] || 'Doctor account is not approved for clinical access.'
      )
    );
  }
  next();
}

module.exports = {
  authenticate,
  authorize,
  requireApprovedDoctor,
};

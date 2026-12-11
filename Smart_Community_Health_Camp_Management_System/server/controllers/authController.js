const authService = require('../services/authService');
const { logAudit } = require('../utils/auditLogger');
const {
  validateRequired,
  validateEmail,
  validatePhone,
  validatePassword,
} = require('../validators/commonValidators');

async function registerPatient(req, res, next) {
  try {
    validateRequired(['full_name', 'email', 'phone', 'password', 'confirm_password'], req.body);
    validateEmail(req.body.email);
    validatePhone(req.body.phone);
    validatePassword(req.body.password, req.body.confirm_password);

    const result = await authService.registerPatient(req.body, req.ip);
    res.status(201).json({
      success: true,
      message: 'Patient registered successfully.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

async function registerDoctor(req, res, next) {
  try {
    validateRequired(
      [
        'full_name',
        'email',
        'phone',
        'qualification',
        'specialization',
        'years_of_experience',
        'registration_number',
        'password',
        'confirm_password',
      ],
      req.body
    );
    validateEmail(req.body.email);
    validatePhone(req.body.phone);
    validatePassword(req.body.password, req.body.confirm_password);

    const result = await authService.registerDoctor(req.body, req.ip);
    res.status(201).json({
      success: true,
      message: 'Doctor registration submitted. Pending administrator verification.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

async function registerAdmin(req, res, next) {
  try {
    validateRequired(
      ['full_name', 'email', 'phone', 'password', 'confirm_password', 'admin_passcode'],
      req.body
    );
    validateEmail(req.body.email);
    validatePhone(req.body.phone);
    validatePassword(req.body.password, req.body.confirm_password);

    const result = await authService.registerAdmin(req.body, req.ip);
    res.status(201).json({
      success: true,
      message: 'Administrator account registered successfully.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    validateRequired(['email', 'password'], req.body);
    validateEmail(req.body.email);

    const result = await authService.loginUser(req.body, req.ip);
    res.json({
      success: true,
      message: 'Login successful.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    await logAudit(null, {
      userId: req.user.id,
      userRole: req.user.role,
      action: 'USER_LOGOUT',
      entityType: 'user',
      entityId: req.user.id,
      ipAddress: req.ip,
    });
    res.json({ success: true, message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
}

async function getCurrentUser(req, res, next) {
  try {
    const profile = await authService.getFullUserProfile(req.user.id);
    res.json({ success: true, data: { user: profile } });
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    if (req.body.phone) validatePhone(req.body.phone);
    const updated = await authService.updateOwnProfile(req.user, req.body);
    res.json({ success: true, message: 'Profile updated successfully.', data: { user: updated } });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  registerPatient,
  registerDoctor,
  registerAdmin,
  login,
  logout,
  getCurrentUser,
  updateProfile,
};

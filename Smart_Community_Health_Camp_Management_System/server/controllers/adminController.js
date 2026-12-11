const adminService = require('../services/adminService');
const { validateRequired, validateEmail, validatePhone, validatePassword } = require('../validators/commonValidators');

async function getDashboard(req, res, next) {
  try {
    const data = await adminService.getAdminDashboard();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function listPatients(req, res, next) {
  try {
    const patients = await adminService.listPatientsAdmin();
    res.json({ success: true, data: patients });
  } catch (err) {
    next(err);
  }
}

async function togglePatientStatus(req, res, next) {
  try {
    const result = await adminService.togglePatientStatus(req.params.id, req.body.is_active, req.user, req.ip);
    res.json({ success: true, message: 'Patient account status updated.', data: result });
  } catch (err) {
    next(err);
  }
}

async function listDoctors(req, res, next) {
  try {
    const doctors = await adminService.listDoctorsAdmin(req.query.status);
    res.json({ success: true, data: doctors });
  } catch (err) {
    next(err);
  }
}

async function verifyDoctor(req, res, next) {
  try {
    validateRequired(['action'], req.body);
    const result = await adminService.verifyDoctor(req.params.id, req.body, req.user, req.ip);
    res.json({ success: true, message: `Doctor ${req.body.action} action completed.`, data: result });
  } catch (err) {
    next(err);
  }
}

async function listStaff(req, res, next) {
  try {
    const staff = await adminService.listCampStaff();
    res.json({ success: true, data: staff });
  } catch (err) {
    next(err);
  }
}

async function createStaff(req, res, next) {
  try {
    validateRequired(['full_name', 'email', 'phone', 'password'], req.body);
    validateEmail(req.body.email);
    validatePhone(req.body.phone);
    validatePassword(req.body.password);
    const staff = await adminService.createCampStaff(req.body, req.user, req.ip);
    res.status(201).json({ success: true, message: 'Camp staff account created.', data: staff });
  } catch (err) {
    next(err);
  }
}

async function updateStaff(req, res, next) {
  try {
    const staff = await adminService.updateCampStaff(req.params.id, req.body, req.user, req.ip);
    res.json({ success: true, message: 'Camp staff updated.', data: staff });
  } catch (err) {
    next(err);
  }
}

async function getReports(req, res, next) {
  try {
    const reports = await adminService.getReports();
    res.json({ success: true, data: reports });
  } catch (err) {
    next(err);
  }
}

async function getSettings(req, res, next) {
  try {
    const settings = await adminService.getSettings();
    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const settings = await adminService.updateSettings(req.body, req.user, req.ip);
    res.json({ success: true, message: 'System settings saved.', data: settings });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboard,
  listPatients,
  togglePatientStatus,
  listDoctors,
  verifyDoctor,
  listStaff,
  createStaff,
  updateStaff,
  getReports,
  getSettings,
  updateSettings,
};

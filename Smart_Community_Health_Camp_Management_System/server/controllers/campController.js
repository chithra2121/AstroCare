const campService = require('../services/campService');
const { validateRequired } = require('../validators/commonValidators');

async function listCamps(req, res, next) {
  try {
    const camps = await campService.listCamps(req.query);
    res.json({ success: true, data: camps });
  } catch (err) {
    next(err);
  }
}

async function getCampById(req, res, next) {
  try {
    const camp = await campService.getCampById(req.params.id);
    res.json({ success: true, data: camp });
  } catch (err) {
    next(err);
  }
}

async function createCamp(req, res, next) {
  try {
    validateRequired(
      ['name', 'location', 'camp_date', 'start_time', 'end_time', 'max_capacity', 'services_offered', 'registration_deadline'],
      req.body
    );
    const camp = await campService.createCamp(req.body, req.user, req.ip);
    res.status(201).json({ success: true, message: 'Health camp created successfully.', data: camp });
  } catch (err) {
    next(err);
  }
}

async function updateCamp(req, res, next) {
  try {
    const camp = await campService.updateCamp(req.params.id, req.body, req.user, req.ip);
    res.json({ success: true, message: 'Health camp updated successfully.', data: camp });
  } catch (err) {
    next(err);
  }
}

async function updateCampStatus(req, res, next) {
  try {
    validateRequired(['status'], req.body);
    const camp = await campService.updateCampStatus(req.params.id, req.body.status, req.user, req.ip);
    res.json({ success: true, message: 'Camp status updated.', data: camp });
  } catch (err) {
    next(err);
  }
}

async function getCampRegistrations(req, res, next) {
  try {
    const registrations = await campService.getCampRegistrations(req.params.id);
    res.json({ success: true, data: registrations });
  } catch (err) {
    next(err);
  }
}

async function checkInPatient(req, res, next) {
  try {
    validateRequired(['appointment_id'], req.body);
    const attendance = await campService.checkInAppointment(
      req.params.id,
      req.body.appointment_id,
      req.user,
      req.ip
    );
    res.json({ success: true, message: 'Patient checked in successfully.', data: attendance });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listCamps,
  getCampById,
  createCamp,
  updateCamp,
  updateCampStatus,
  getCampRegistrations,
  checkInPatient,
};

const doctorService = require('../services/doctorService');
const { validateRequired } = require('../validators/commonValidators');

async function listDoctors(req, res, next) {
  try {
    const doctors = await doctorService.listDoctors(req.query);
    res.json({ success: true, data: doctors });
  } catch (err) {
    next(err);
  }
}

async function getDashboard(req, res, next) {
  try {
    const dashboard = await doctorService.getDoctorDashboard(req.user);
    res.json({ success: true, data: dashboard });
  } catch (err) {
    next(err);
  }
}

async function listMyAvailability(req, res, next) {
  try {
    const rows = await doctorService.listMyAvailability(req.user.doctor_id);
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function createAvailability(req, res, next) {
  try {
    validateRequired(['camp_id', 'available_date', 'start_time', 'end_time'], req.body);
    const created = await doctorService.createAvailability(req.user.doctor_id, req.body, req.user, req.ip);
    res.status(201).json({
      success: true,
      message: `Availability added and ${created.slots_generated} appointment slots generated.`,
      data: created,
    });
  } catch (err) {
    next(err);
  }
}

async function deleteAvailability(req, res, next) {
  try {
    await doctorService.deleteAvailability(req.user.doctor_id, req.params.id, req.user, req.ip);
    res.json({ success: true, message: 'Availability removed successfully.' });
  } catch (err) {
    next(err);
  }
}

async function getAvailableSlots(req, res, next) {
  try {
    const slots = await doctorService.getAvailableSlots({
      doctorId: req.params.doctorId,
      campId: req.query.campId,
      date: req.query.date,
    });
    res.json({ success: true, data: slots });
  } catch (err) {
    next(err);
  }
}

async function getQueue(req, res, next) {
  try {
    const queue = await doctorService.getDoctorQueue(req.user.doctor_id, req.query);
    res.json({ success: true, data: queue });
  } catch (err) {
    next(err);
  }
}

async function getPatientHistory(req, res, next) {
  try {
    const history = await doctorService.getPatientMedicalHistory(req.params.patientId);
    res.json({ success: true, data: history });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listDoctors,
  getDashboard,
  listMyAvailability,
  createAvailability,
  deleteAvailability,
  getAvailableSlots,
  getQueue,
  getPatientHistory,
};

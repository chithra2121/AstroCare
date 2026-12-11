const visitService = require('../services/visitService');
const AppError = require('../utils/AppError');

async function startConsultation(req, res, next) {
  try {
    const visit = await visitService.startConsultation(req.params.appointmentId, req.user, req.ip);
    res.json({ success: true, message: 'Consultation started.', data: visit });
  } catch (err) {
    next(err);
  }
}

async function saveConsultation(req, res, next) {
  try {
    const visit = await visitService.saveConsultation(req.params.appointmentId, req.body, req.user, req.ip);
    res.json({
      success: true,
      message:
        visit.status === 'Completed'
          ? 'Consultation completed and saved to digital health records.'
          : 'Consultation draft saved.',
      data: visit,
    });
  } catch (err) {
    next(err);
  }
}

async function getMyVisits(req, res, next) {
  try {
    const visits = await visitService.listPatientVisits(req.user.patient_id);
    res.json({ success: true, data: visits });
  } catch (err) {
    next(err);
  }
}

async function getDoctorVisits(req, res, next) {
  try {
    const visits = await visitService.listDoctorConsultations(req.user.doctor_id);
    res.json({ success: true, data: visits });
  } catch (err) {
    next(err);
  }
}

async function getPendingPrescriptions(req, res, next) {
  try {
    const list = await visitService.listPendingPrescriptions();
    res.json({ success: true, data: list });
  } catch (err) {
    next(err);
  }
}

async function getVisitById(req, res, next) {
  try {
    const visit = await visitService.getVisitByIdFull(req.params.visitId);
    if (!visit) throw new AppError(404, 'Health record visit not found.');

    // Strict patient isolation
    if (req.user.role === 'patient' && visit.patient_id !== req.user.patient_id) {
      throw new AppError(403, 'You are not authorized to access another patient’s health record.');
    }

    res.json({ success: true, data: visit });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  startConsultation,
  saveConsultation,
  getMyVisits,
  getDoctorVisits,
  getPendingPrescriptions,
  getVisitById,
};

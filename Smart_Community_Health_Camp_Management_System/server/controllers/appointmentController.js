const appointmentService = require('../services/appointmentService');
const AppError = require('../utils/AppError');
const { validateRequired } = require('../validators/commonValidators');

async function createAppointment(req, res, next) {
  try {
    validateRequired(['camp_id', 'department_id', 'doctor_id', 'slot_id'], req.body);

    let patientId = req.user.patient_id;
    if (['admin', 'camp_staff'].includes(req.user.role)) {
      if (!req.body.patient_id) {
        throw new AppError(400, 'patient_id is required when booking on behalf of a patient.');
      }
      patientId = req.body.patient_id;
    } else if (!patientId) {
      throw new AppError(403, 'Only patients or authorized staff can book appointments.');
    }

    const appointment = await appointmentService.bookAppointment(
      {
        patientId,
        campId: req.body.camp_id,
        departmentId: req.body.department_id,
        doctorId: req.body.doctor_id,
        slotId: req.body.slot_id,
        reason: req.body.reason,
      },
      req.user,
      req.ip
    );

    res.status(201).json({
      success: true,
      message: `Appointment confirmed! Token #${appointment.token_number}`,
      data: appointment,
    });
  } catch (err) {
    next(err);
  }
}

async function getMyAppointments(req, res, next) {
  try {
    const appointments = await appointmentService.listPatientAppointments(req.user.patient_id);
    res.json({ success: true, data: appointments });
  } catch (err) {
    next(err);
  }
}

async function listAppointments(req, res, next) {
  try {
    const appointments = await appointmentService.listAllAppointments(req.query);
    res.json({ success: true, data: appointments });
  } catch (err) {
    next(err);
  }
}

async function updateStatus(req, res, next) {
  try {
    validateRequired(['status'], req.body);
    const updated = await appointmentService.updateAppointmentStatus(
      req.params.id,
      req.body,
      req.user,
      req.ip
    );
    res.json({
      success: true,
      message: `Appointment status updated to ${updated.status}.`,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

async function reschedule(req, res, next) {
  try {
    validateRequired(['new_slot_id'], req.body);
    const created = await appointmentService.rescheduleAppointment(
      req.params.id,
      req.body,
      req.user,
      req.ip
    );
    res.json({
      success: true,
      message: `Appointment rescheduled. New Token #${created.token_number}.`,
      data: created,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createAppointment,
  getMyAppointments,
  listAppointments,
  updateStatus,
  reschedule,
};

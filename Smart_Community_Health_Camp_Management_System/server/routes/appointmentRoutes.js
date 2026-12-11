const express = require('express');
const appointmentController = require('../controllers/appointmentController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/', authenticate, authorize('patient', 'admin', 'camp_staff'), appointmentController.createAppointment);
router.get('/my', authenticate, authorize('patient'), appointmentController.getMyAppointments);
router.get('/', authenticate, authorize('admin', 'camp_staff'), appointmentController.listAppointments);
router.patch('/:id/status', authenticate, appointmentController.updateStatus);
router.post('/:id/reschedule', authenticate, authorize('patient', 'admin', 'camp_staff'), appointmentController.reschedule);

module.exports = router;

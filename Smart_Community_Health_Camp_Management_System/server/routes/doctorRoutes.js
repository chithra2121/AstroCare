const express = require('express');
const doctorController = require('../controllers/doctorController');
const { authenticate, authorize, requireApprovedDoctor } = require('../middleware/auth');

const router = express.Router();

router.get('/', doctorController.listDoctors);
router.get('/dashboard', authenticate, authorize('doctor'), doctorController.getDashboard);
router.get('/availability', authenticate, authorize('doctor'), requireApprovedDoctor, doctorController.listMyAvailability);
router.post('/availability', authenticate, authorize('doctor'), requireApprovedDoctor, doctorController.createAvailability);
router.delete('/availability/:id', authenticate, authorize('doctor'), requireApprovedDoctor, doctorController.deleteAvailability);
router.get('/queue', authenticate, authorize('doctor'), requireApprovedDoctor, doctorController.getQueue);
router.get('/patients/:patientId/history', authenticate, authorize('doctor'), requireApprovedDoctor, doctorController.getPatientHistory);
router.get('/:doctorId/slots', authenticate, doctorController.getAvailableSlots);

module.exports = router;

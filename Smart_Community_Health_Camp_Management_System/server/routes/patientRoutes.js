const express = require('express');
const patientController = require('../controllers/patientController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/dashboard', authenticate, authorize('patient'), patientController.getPatientDashboard);
router.get('/', authenticate, authorize('admin', 'camp_staff', 'doctor'), patientController.searchPatients);
router.post('/walk-in', authenticate, authorize('admin', 'camp_staff'), patientController.registerWalkInPatient);

module.exports = router;

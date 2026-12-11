const express = require('express');
const visitController = require('../controllers/visitController');
const { authenticate, authorize, requireApprovedDoctor } = require('../middleware/auth');

const router = express.Router();

router.get('/my', authenticate, authorize('patient'), visitController.getMyVisits);
router.get('/doctor', authenticate, authorize('doctor'), requireApprovedDoctor, visitController.getDoctorVisits);
router.get('/prescriptions/queue', authenticate, authorize('admin', 'camp_staff'), visitController.getPendingPrescriptions);
router.post('/appointment/:appointmentId/start', authenticate, authorize('doctor'), requireApprovedDoctor, visitController.startConsultation);
router.post('/appointment/:appointmentId/consultation', authenticate, authorize('doctor'), requireApprovedDoctor, visitController.saveConsultation);
router.get('/:visitId', authenticate, visitController.getVisitById);

module.exports = router;

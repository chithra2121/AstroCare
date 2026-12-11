const express = require('express');
const campController = require('../controllers/campController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', campController.listCamps);
router.get('/:id', campController.getCampById);
router.post('/', authenticate, authorize('admin', 'camp_staff'), campController.createCamp);
router.put('/:id', authenticate, authorize('admin', 'camp_staff'), campController.updateCamp);
router.patch('/:id/status', authenticate, authorize('admin', 'camp_staff'), campController.updateCampStatus);
router.get('/:id/registrations', authenticate, authorize('admin', 'camp_staff'), campController.getCampRegistrations);
router.post('/:id/check-in', authenticate, authorize('admin', 'camp_staff'), campController.checkInPatient);

module.exports = router;

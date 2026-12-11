const express = require('express');
const adminController = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, authorize('admin'));

router.get('/dashboard', adminController.getDashboard);
router.get('/patients', adminController.listPatients);
router.patch('/patients/:id/status', adminController.togglePatientStatus);
router.get('/doctors', adminController.listDoctors);
router.patch('/doctors/:id/verify', adminController.verifyDoctor);
router.get('/staff', adminController.listStaff);
router.post('/staff', adminController.createStaff);
router.patch('/staff/:id', adminController.updateStaff);
router.get('/reports', adminController.getReports);
router.get('/settings', adminController.getSettings);
router.put('/settings', adminController.updateSettings);

module.exports = router;

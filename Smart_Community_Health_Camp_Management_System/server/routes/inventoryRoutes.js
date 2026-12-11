const express = require('express');
const inventoryController = require('../controllers/inventoryController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/dashboard', authenticate, authorize('admin', 'camp_staff'), inventoryController.getDashboard);
router.get('/medicines', authenticate, inventoryController.listMedicines);
router.post('/medicines', authenticate, authorize('admin', 'camp_staff'), inventoryController.createMedicine);
router.put('/medicines/:id', authenticate, authorize('admin', 'camp_staff'), inventoryController.updateMedicine);
router.get('/batches', authenticate, inventoryController.listBatches);
router.post('/batches', authenticate, authorize('admin', 'camp_staff'), inventoryController.addStockBatch);
router.post('/issue', authenticate, authorize('admin', 'camp_staff'), inventoryController.issueMedicine);
router.get('/transactions', authenticate, authorize('admin', 'camp_staff'), inventoryController.listTransactions);
router.get('/issuances', authenticate, authorize('admin', 'camp_staff'), inventoryController.listIssuances);
router.get('/alerts', authenticate, authorize('admin', 'camp_staff'), inventoryController.getAlerts);

module.exports = router;

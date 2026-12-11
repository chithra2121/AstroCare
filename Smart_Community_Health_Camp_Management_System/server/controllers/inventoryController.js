const inventoryService = require('../services/inventoryService');
const { validateRequired } = require('../validators/commonValidators');

async function getDashboard(req, res, next) {
  try {
    const data = await inventoryService.getInventoryDashboard();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function listMedicines(req, res, next) {
  try {
    const meds = await inventoryService.listMedicines();
    res.json({ success: true, data: meds });
  } catch (err) {
    next(err);
  }
}

async function createMedicine(req, res, next) {
  try {
    validateRequired(['name', 'category'], req.body);
    const med = await inventoryService.createMedicine(req.body, req.user, req.ip);
    res.status(201).json({ success: true, message: 'Medicine added to inventory.', data: med });
  } catch (err) {
    next(err);
  }
}

async function updateMedicine(req, res, next) {
  try {
    const med = await inventoryService.updateMedicine(req.params.id, req.body, req.user, req.ip);
    res.json({ success: true, message: 'Medicine details updated.', data: med });
  } catch (err) {
    next(err);
  }
}

async function listBatches(req, res, next) {
  try {
    const batches = await inventoryService.listBatches({
      medicineId: req.query.medicineId || null,
      onlyAvailable: req.query.onlyAvailable === 'true',
    });
    res.json({ success: true, data: batches });
  } catch (err) {
    next(err);
  }
}

async function addStockBatch(req, res, next) {
  try {
    validateRequired(['medicine_id', 'batch_number', 'quantity', 'expiry_date', 'supplier_name'], req.body);
    const batch = await inventoryService.addStockBatch(req.body, req.user, req.ip);
    res.status(201).json({ success: true, message: 'Stock added to batch.', data: batch });
  } catch (err) {
    next(err);
  }
}

async function issueMedicine(req, res, next) {
  try {
    validateRequired(['patient_id', 'batch_id', 'quantity_issued'], req.body);
    const issuance = await inventoryService.issueMedicine(req.body, req.user, req.ip);
    res.status(201).json({
      success: true,
      message: `Medicine issued (${issuance.issuance_code}). Stock updated.`,
      data: issuance,
    });
  } catch (err) {
    next(err);
  }
}

async function listTransactions(req, res, next) {
  try {
    const txs = await inventoryService.listTransactions();
    res.json({ success: true, data: txs });
  } catch (err) {
    next(err);
  }
}

async function listIssuances(req, res, next) {
  try {
    const rows = await inventoryService.listIssuances();
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function getAlerts(req, res, next) {
  try {
    const alerts = await inventoryService.getInventoryAlerts();
    res.json({ success: true, data: alerts });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboard,
  listMedicines,
  createMedicine,
  updateMedicine,
  listBatches,
  addStockBatch,
  issueMedicine,
  listTransactions,
  listIssuances,
  getAlerts,
};

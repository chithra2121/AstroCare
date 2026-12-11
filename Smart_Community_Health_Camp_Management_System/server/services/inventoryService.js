const {
  Medicine,
  MedicineBatch,
  MedicineTransaction,
  MedicineIssuance,
  Patient,
  Prescription,
  PrescriptionItem,
  SystemSetting,
} = require('../models');
const config = require('../config/env');
const AppError = require('../utils/AppError');
const { nextCode } = require('../utils/codeGenerator');
const { logAudit } = require('../utils/auditLogger');
const { notifyAdminsAndStaff } = require('../utils/notificationHelper');
const { startOfToday } = require('../utils/mongoFormat');

async function getNearExpiryDays() {
  try {
    const row = await SystemSetting.findOne({ setting_key: 'near_expiry_days' }).lean();
    if (row) {
      const val = parseInt(row.setting_value, 10);
      if (!Number.isNaN(val) && val > 0) return val;
    }
  } catch (_) {}
  return config.nearExpiryDays || 30;
}

async function getInventoryDashboard() {
  const nearDays = await getNearExpiryDays();
  const today = startOfToday();
  const nearLimit = new Date(today);
  nearLimit.setUTCDate(nearLimit.getUTCDate() + nearDays);

  const [meds, batches, stockIn, stockOut] = await Promise.all([
    Medicine.find({ is_active: true }).lean(),
    MedicineBatch.find({}).lean(),
    MedicineTransaction.find({ transaction_type: 'STOCK_IN' })
      .populate('medicine_id')
      .populate('batch_id')
      .populate('performed_by')
      .sort({ created_at: -1 })
      .limit(8)
      .lean(),
    MedicineTransaction.find({ transaction_type: 'STOCK_OUT' })
      .populate('medicine_id')
      .populate('batch_id')
      .populate('performed_by')
      .sort({ created_at: -1 })
      .limit(8)
      .lean(),
  ]);

  let totalAvailableStock = 0;
  let nearExpiryCount = 0;
  let expiredCount = 0;
  const stockByMed = {};

  for (const b of batches) {
    const exp = new Date(b.expiry_date);
    if (exp >= today) {
      totalAvailableStock += b.available_quantity;
      const mid = b.medicine_id.toString();
      stockByMed[mid] = (stockByMed[mid] || 0) + b.available_quantity;
      if (b.available_quantity > 0 && exp <= nearLimit) nearExpiryCount++;
    } else if (b.available_quantity > 0) {
      expiredCount++;
    }
  }

  let lowStockCount = 0;
  for (const m of meds) {
    const avail = stockByMed[m._id.toString()] || 0;
    if (avail <= m.minimum_stock_level) lowStockCount++;
  }

  const formatTx = (t) => ({
    ...t,
    id: t._id.toString(),
    medicine_name: t.medicine_id?.name,
    unit_of_measurement: t.medicine_id?.unit_of_measurement,
    batch_number: t.batch_id?.batch_number,
    performed_by_name: t.performed_by?.full_name || 'System',
  });

  return {
    near_expiry_days: nearDays,
    summary: {
      total_medicine_types: meds.length,
      total_available_stock: totalAvailableStock,
      low_stock_count: lowStockCount,
      near_expiry_count: nearExpiryCount,
      expired_count: expiredCount,
    },
    recent_stock_in: stockIn.map(formatTx),
    recent_stock_out: stockOut.map(formatTx),
  };
}

async function listMedicines() {
  const nearDays = await getNearExpiryDays();
  const today = startOfToday();
  const nearLimit = new Date(today);
  nearLimit.setUTCDate(nearLimit.getUTCDate() + nearDays);

  const [meds, batches] = await Promise.all([
    Medicine.find({ is_active: true }).sort({ name: 1 }).lean(),
    MedicineBatch.find({}).lean(),
  ]);

  const byMed = {};
  for (const b of batches) {
    const mid = b.medicine_id.toString();
    if (!byMed[mid]) byMed[mid] = [];
    byMed[mid].push(b);
  }

  return meds.map((m) => {
    const mBatches = byMed[m._id.toString()] || [];
    let availableStock = 0;
    let expiredStock = 0;
    let nearestExpiry = null;
    let hasExpiredBatch = false;
    let hasNearExpiryBatch = false;

    for (const b of mBatches) {
      const exp = new Date(b.expiry_date);
      if (exp >= today) {
        availableStock += b.available_quantity;
        if (b.available_quantity > 0) {
          if (!nearestExpiry || exp < new Date(nearestExpiry)) nearestExpiry = b.expiry_date;
          if (exp <= nearLimit) hasNearExpiryBatch = true;
        }
      } else {
        expiredStock += b.available_quantity;
        if (b.available_quantity > 0) hasExpiredBatch = true;
      }
    }

    const isLowStock = availableStock <= m.minimum_stock_level;
    let alert_status = 'normal';
    if (availableStock === 0 || hasExpiredBatch) alert_status = 'critical';
    else if (isLowStock || hasNearExpiryBatch) alert_status = 'warning';

    return {
      ...m,
      id: m._id.toString(),
      available_stock: availableStock,
      expired_stock: expiredStock,
      batch_count: mBatches.length,
      nearest_expiry_date: nearestExpiry,
      has_expired_batch: hasExpiredBatch,
      has_near_expiry_batch: hasNearExpiryBatch,
      is_low_stock: isLowStock,
      alert_status,
    };
  });
}

async function createMedicine(payload, actor, ipAddress) {
  const {
    name,
    category,
    unit_of_measurement = 'Tablets',
    minimum_stock_level = 20,
    description = '',
    initial_batch = null,
  } = payload;

  const medCode = await nextCode('seq_medicine_code', 'MED', false);
  const med = await Medicine.create({
    medicine_code: medCode,
    name: name.trim(),
    category: category.trim(),
    unit_of_measurement: unit_of_measurement.trim(),
    minimum_stock_level: Math.max(0, parseInt(minimum_stock_level, 10) || 0),
    description: description.trim(),
  });

  if (initial_batch && initial_batch.batch_number && initial_batch.available_quantity) {
    const qty = parseInt(initial_batch.available_quantity, 10);
    if (qty < 0) throw new AppError(400, 'Batch quantity cannot be negative.');
    const expDate = new Date(initial_batch.expiry_date);
    if (!initial_batch.expiry_date || Number.isNaN(expDate.getTime())) {
      throw new AppError(400, 'Please enter a valid batch expiry date.');
    }
    const batch = await MedicineBatch.create({
      medicine_id: med._id,
      batch_number: initial_batch.batch_number.trim(),
      initial_quantity: qty,
      available_quantity: qty,
      expiry_date: expDate,
      supplier_name: initial_batch.supplier_name.trim(),
      supplier_contact: initial_batch.supplier_contact || '',
    });
    await MedicineTransaction.create({
      medicine_id: med._id,
      batch_id: batch._id,
      transaction_type: 'STOCK_IN',
      quantity: qty,
      balance_after: qty,
      reference_type: 'INITIAL_STOCK',
      notes: 'Initial batch on medicine registration',
      performed_by: actor.id,
    });
  }

  await logAudit({
    userId: actor.id,
    userRole: actor.role,
    action: 'MEDICINE_CREATED',
    entityType: 'medicine',
    entityId: med._id,
    details: { medicine_code: medCode, name: med.name },
    ipAddress,
  });

  return med.toJSON();
}

async function updateMedicine(medicineId, payload, actor, ipAddress) {
  const update = {};
  if (payload.name) update.name = payload.name.trim();
  if (payload.category) update.category = payload.category.trim();
  if (payload.unit_of_measurement) update.unit_of_measurement = payload.unit_of_measurement.trim();
  if (payload.minimum_stock_level !== undefined) {
    update.minimum_stock_level = Math.max(0, parseInt(payload.minimum_stock_level, 10));
  }
  if (payload.description !== undefined) update.description = payload.description;

  const med = await Medicine.findByIdAndUpdate(medicineId, { $set: update }, { new: true });
  if (!med) throw new AppError(404, 'Medicine not found.');

  await logAudit({
    userId: actor.id,
    userRole: actor.role,
    action: 'MEDICINE_UPDATED',
    entityType: 'medicine',
    entityId: medicineId,
    ipAddress,
  });

  return med.toJSON();
}

async function listBatches({ medicineId = null, onlyAvailable = false } = {}) {
  const nearDays = await getNearExpiryDays();
  const today = startOfToday();
  const nearLimit = new Date(today);
  nearLimit.setUTCDate(nearLimit.getUTCDate() + nearDays);

  const filter = {};
  if (medicineId) filter.medicine_id = medicineId;
  if (onlyAvailable) {
    filter.available_quantity = { $gt: 0 };
    filter.expiry_date = { $gte: today };
  }

  const batches = await MedicineBatch.find(filter)
    .populate('medicine_id')
    .sort({ expiry_date: 1, created_at: -1 })
    .lean();

  return batches.map((b) => {
    const exp = new Date(b.expiry_date);
    return {
      ...b,
      id: b._id.toString(),
      medicine_id: b.medicine_id?._id.toString(),
      medicine_name: b.medicine_id?.name,
      medicine_code: b.medicine_id?.medicine_code,
      category: b.medicine_id?.category,
      unit_of_measurement: b.medicine_id?.unit_of_measurement,
      minimum_stock_level: b.medicine_id?.minimum_stock_level,
      is_expired: exp < today,
      is_near_expiry: exp >= today && exp <= nearLimit,
    };
  });
}

async function addStockBatch(payload, actor, ipAddress) {
  const {
    medicine_id,
    batch_number,
    quantity,
    expiry_date,
    supplier_name,
    supplier_contact = '',
    notes = 'Stock received',
  } = payload;

  const qty = parseInt(quantity, 10);
  if (Number.isNaN(qty) || qty <= 0) {
    throw new AppError(400, 'Stock quantity must be greater than zero.');
  }
  const expDate = new Date(expiry_date);
  if (!expiry_date || Number.isNaN(expDate.getTime())) {
    throw new AppError(400, 'Please enter a valid batch expiry date.');
  }

  const med = await Medicine.findById(medicine_id).lean();
  if (!med) throw new AppError(404, 'Medicine not found.');

  let batch = await MedicineBatch.findOne({ medicine_id, batch_number: batch_number.trim() });
  if (batch) {
    batch.initial_quantity += qty;
    batch.available_quantity += qty;
    batch.expiry_date = expDate;
    if (supplier_name) batch.supplier_name = supplier_name.trim();
    await batch.save();
  } else {
    batch = await MedicineBatch.create({
      medicine_id,
      batch_number: batch_number.trim(),
      initial_quantity: qty,
      available_quantity: qty,
      expiry_date: expDate,
      supplier_name: supplier_name.trim(),
      supplier_contact: supplier_contact.trim(),
    });
  }

  await MedicineTransaction.create({
    medicine_id,
    batch_id: batch._id,
    transaction_type: 'STOCK_IN',
    quantity: qty,
    balance_after: batch.available_quantity,
    reference_type: 'RESTOCK',
    notes,
    performed_by: actor.id,
  });

  await logAudit({
    userId: actor.id,
    userRole: actor.role,
    action: 'STOCK_ADDED',
    entityType: 'medicine_batch',
    entityId: batch._id,
    details: { medicine_id, batch_number: batch.batch_number, quantity: qty },
    ipAddress,
  });

  return batch.toJSON();
}

async function issueMedicine(payload, actor, ipAddress) {
  const {
    patient_id,
    visit_id = null,
    prescription_id = null,
    prescription_item_id = null,
    batch_id,
    quantity_issued,
    notes = '',
  } = payload;

  const qty = parseInt(quantity_issued, 10);
  if (Number.isNaN(qty) || qty <= 0) {
    throw new AppError(400, 'Issued quantity must be a positive integer.');
  }

  const pat = await Patient.findById(patient_id).populate('user_id').lean();
  if (!pat) throw new AppError(404, 'Patient not found.');

  const today = startOfToday();

  // Atomic conditional stock deduction: rejects expired batches AND negative stock races
  const batch = await MedicineBatch.findOneAndUpdate(
    {
      _id: batch_id,
      expiry_date: { $gte: today },
      available_quantity: { $gte: qty },
    },
    { $inc: { available_quantity: -qty } },
    { new: true }
  ).populate('medicine_id');

  if (!batch) {
    const existing = await MedicineBatch.findById(batch_id).populate('medicine_id').lean();
    if (!existing) throw new AppError(404, 'Medicine batch not found.');
    if (new Date(existing.expiry_date) < today) {
      throw new AppError(
        400,
        `Cannot dispense expired medicine batch (${existing.batch_number}, expired ${new Date(existing.expiry_date).toISOString().split('T')[0]}).`
      );
    }
    throw new AppError(
      400,
      `Insufficient stock in batch ${existing.batch_number}. Available: ${existing.available_quantity} ${existing.medicine_id?.unit_of_measurement || 'units'}.`
    );
  }

  const med = batch.medicine_id;
  const issuanceCode = await nextCode('seq_issuance_code', 'ISS');
  const issuance = await MedicineIssuance.create({
    issuance_code: issuanceCode,
    patient_id,
    visit_id: visit_id || null,
    prescription_id: prescription_id || null,
    prescription_item_id: prescription_item_id || null,
    medicine_id: med._id,
    batch_id: batch._id,
    quantity_issued: qty,
    issued_by: actor.id,
    notes,
  });

  await MedicineTransaction.create({
    medicine_id: med._id,
    batch_id: batch._id,
    transaction_type: 'STOCK_OUT',
    quantity: qty,
    balance_after: batch.available_quantity,
    reference_type: 'MEDICINE_ISSUANCE',
    reference_id: issuance._id,
    notes: `Issued ${qty} to ${pat.patient_code} (${pat.user_id?.full_name || ''})`,
    performed_by: actor.id,
  });

  if (prescription_item_id) {
    await PrescriptionItem.updateOne(
      { _id: prescription_item_id },
      { $inc: { quantity_dispensed: qty } }
    );
  }

  if (prescription_id) {
    const rxItems = await PrescriptionItem.find({ prescription_id }).lean();
    if (rxItems.length > 0) {
      const allFulfilled = rxItems.every((i) => i.quantity_dispensed >= i.quantity_prescribed);
      const anyDispensed = rxItems.some((i) => i.quantity_dispensed > 0);
      const newRxStatus = allFulfilled ? 'Dispensed' : anyDispensed ? 'Partially Dispensed' : 'Issued';
      await Prescription.updateOne({ _id: prescription_id }, { $set: { status: newRxStatus } });
    }
  }

  const validBatches = await MedicineBatch.find({
    medicine_id: med._id,
    expiry_date: { $gte: today },
  }).lean();
  const totalValid = validBatches.reduce((sum, b) => sum + b.available_quantity, 0);

  if (totalValid <= med.minimum_stock_level) {
    await notifyAdminsAndStaff({
      title: 'Low Medicine Stock Alert',
      message: `${med.name} stock is low (${totalValid} ${med.unit_of_measurement} remaining; minimum threshold is ${med.minimum_stock_level}).`,
      type: 'inventory',
      relatedEntityType: 'medicine',
      relatedEntityId: med._id,
    });
  }

  await logAudit({
    userId: actor.id,
    userRole: actor.role,
    action: 'MEDICINE_ISSUED',
    entityType: 'medicine_issuance',
    entityId: issuance._id,
    details: {
      issuance_code: issuanceCode,
      medicine_name: med.name,
      batch_number: batch.batch_number,
      quantity: qty,
      balance_after: batch.available_quantity,
    },
    ipAddress,
  });

  return issuance.toJSON();
}

async function listTransactions() {
  const txs = await MedicineTransaction.find({})
    .populate('medicine_id')
    .populate('batch_id')
    .populate('performed_by')
    .sort({ created_at: -1 })
    .limit(100)
    .lean();

  return txs.map((t) => ({
    ...t,
    id: t._id.toString(),
    medicine_name: t.medicine_id?.name,
    medicine_code: t.medicine_id?.medicine_code,
    unit_of_measurement: t.medicine_id?.unit_of_measurement,
    batch_number: t.batch_id?.batch_number,
    performed_by_name: t.performed_by?.full_name || 'System',
  }));
}

async function listIssuances() {
  const rows = await MedicineIssuance.find({})
    .populate({ path: 'patient_id', populate: { path: 'user_id' } })
    .populate('medicine_id')
    .populate('batch_id')
    .populate('issued_by')
    .populate('prescription_id')
    .sort({ issued_at: -1 })
    .limit(100)
    .lean();

  return rows.map((r) => ({
    ...r,
    id: r._id.toString(),
    patient_code: r.patient_id?.patient_code,
    patient_name: r.patient_id?.user_id?.full_name,
    medicine_name: r.medicine_id?.name,
    unit_of_measurement: r.medicine_id?.unit_of_measurement,
    batch_number: r.batch_id?.batch_number,
    issued_by_name: r.issued_by?.full_name,
    prescription_code: r.prescription_id?.prescription_code || null,
  }));
}

async function getInventoryAlerts() {
  const nearDays = await getNearExpiryDays();
  const today = startOfToday();
  const nearLimit = new Date(today);
  nearLimit.setUTCDate(nearLimit.getUTCDate() + nearDays);

  const [meds, batches] = await Promise.all([
    Medicine.find({ is_active: true }).lean(),
    MedicineBatch.find({}).populate('medicine_id').sort({ expiry_date: 1 }).lean(),
  ]);

  const stockByMed = {};
  const nearExpiry = [];
  const expired = [];

  for (const b of batches) {
    const exp = new Date(b.expiry_date);
    const formatted = {
      ...b,
      id: b._id.toString(),
      medicine_name: b.medicine_id?.name,
      medicine_code: b.medicine_id?.medicine_code,
      unit_of_measurement: b.medicine_id?.unit_of_measurement,
    };
    if (exp >= today) {
      const mid = b.medicine_id?._id.toString();
      if (mid) stockByMed[mid] = (stockByMed[mid] || 0) + b.available_quantity;
      if (b.available_quantity > 0 && exp <= nearLimit) nearExpiry.push(formatted);
    } else if (b.available_quantity > 0) {
      expired.push(formatted);
    }
  }

  const lowStock = meds
    .map((m) => ({
      id: m._id.toString(),
      medicine_code: m.medicine_code,
      name: m.name,
      category: m.category,
      unit_of_measurement: m.unit_of_measurement,
      minimum_stock_level: m.minimum_stock_level,
      available_stock: stockByMed[m._id.toString()] || 0,
    }))
    .filter((m) => m.available_stock <= m.minimum_stock_level)
    .sort((a, b) => a.available_stock - b.available_stock);

  return {
    near_expiry_days: nearDays,
    low_stock: lowStock,
    near_expiry: nearExpiry,
    expired,
  };
}

module.exports = {
  getInventoryDashboard,
  listMedicines,
  createMedicine,
  updateMedicine,
  listBatches,
  addStockBatch,
  issueMedicine,
  listTransactions,
  listIssuances,
  getInventoryAlerts,
};

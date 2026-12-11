const mongoose = require('mongoose');
const { applyCleanJson } = require('./schemaPlugin');

const medicineSchema = applyCleanJson(
  new mongoose.Schema(
    {
      medicine_code: { type: String, required: true, unique: true },
      name: { type: String, required: true, unique: true, trim: true },
      category: { type: String, required: true, trim: true },
      unit_of_measurement: { type: String, default: 'Tablets', trim: true },
      minimum_stock_level: { type: Number, default: 20, min: 0 },
      description: { type: String, default: '' },
      is_active: { type: Boolean, default: true },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
  )
);

const medicineBatchSchema = applyCleanJson(
  new mongoose.Schema(
    {
      medicine_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true, index: true },
      batch_number: { type: String, required: true, trim: true },
      initial_quantity: { type: Number, required: true, min: 0 },
      available_quantity: { type: Number, required: true, min: 0 },
      expiry_date: { type: Date, required: true, index: true },
      supplier_name: { type: String, required: true, trim: true },
      supplier_contact: { type: String, default: '' },
      received_date: { type: Date, default: Date.now },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
  )
);
medicineBatchSchema.index({ medicine_id: 1, batch_number: 1 }, { unique: true });

const medicineTransactionSchema = applyCleanJson(
  new mongoose.Schema(
    {
      medicine_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
      batch_id: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicineBatch', required: true },
      transaction_type: { type: String, enum: ['STOCK_IN', 'STOCK_OUT', 'ADJUSTMENT'], required: true },
      quantity: { type: Number, required: true, min: 1 },
      balance_after: { type: Number, required: true, min: 0 },
      reference_type: { type: String, default: null },
      reference_id: { type: mongoose.Schema.Types.ObjectId, default: null },
      notes: { type: String, default: '' },
      performed_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: false } }
  )
);

const medicineIssuanceSchema = applyCleanJson(
  new mongoose.Schema({
    issuance_code: { type: String, required: true, unique: true },
    patient_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    visit_id: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientVisit', default: null },
    prescription_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription', default: null },
    prescription_item_id: { type: mongoose.Schema.Types.ObjectId, ref: 'PrescriptionItem', default: null },
    medicine_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
    batch_id: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicineBatch', required: true },
    quantity_issued: { type: Number, required: true, min: 1 },
    issued_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    issued_at: { type: Date, default: Date.now },
    notes: { type: String, default: '' },
  })
);

module.exports = {
  Medicine: mongoose.model('Medicine', medicineSchema),
  MedicineBatch: mongoose.model('MedicineBatch', medicineBatchSchema),
  MedicineTransaction: mongoose.model('MedicineTransaction', medicineTransactionSchema),
  MedicineIssuance: mongoose.model('MedicineIssuance', medicineIssuanceSchema),
};

const mongoose = require('mongoose');
const { applyCleanJson } = require('./schemaPlugin');

const patientVisitSchema = applyCleanJson(
  new mongoose.Schema(
    {
      visit_code: { type: String, required: true, unique: true },
      appointment_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true, unique: true },
      patient_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
      doctor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
      camp_id: { type: mongoose.Schema.Types.ObjectId, ref: 'HealthCamp', required: true },
      department_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
      visit_date: { type: Date, default: Date.now, index: true },
      symptoms: { type: String, default: '' },
      observations: { type: String, default: '' },
      doctor_notes: { type: String, default: '' },
      follow_up_date: { type: String, default: null },
      follow_up_instructions: { type: String, default: '' },
      status: { type: String, enum: ['In Progress', 'Completed'], default: 'In Progress' },
      created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      updated_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
  )
);

const vitalSignSchema = applyCleanJson(
  new mongoose.Schema({
    visit_id: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientVisit', required: true, unique: true },
    blood_pressure: { type: String, default: null },
    pulse_bpm: { type: Number, default: null, min: 20, max: 300 },
    temperature_f: { type: Number, default: null, min: 80, max: 115 },
    height_cm: { type: Number, default: null, min: 30, max: 260 },
    weight_kg: { type: Number, default: null, min: 1, max: 400 },
    oxygen_saturation: { type: Number, default: null, min: 40, max: 100 },
    recorded_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    recorded_at: { type: Date, default: Date.now },
  })
);

const diagnosisSchema = applyCleanJson(
  new mongoose.Schema(
    {
      visit_id: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientVisit', required: true, index: true },
      primary_diagnosis: { type: String, required: true },
      secondary_diagnosis: { type: String, default: null },
      severity: { type: String, enum: ['Mild', 'Moderate', 'Severe', 'Critical'], default: 'Moderate' },
      icd_code: { type: String, default: null },
      clinical_summary: { type: String, default: null },
      created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
  )
);

const prescriptionSchema = applyCleanJson(
  new mongoose.Schema(
    {
      prescription_code: { type: String, required: true, unique: true },
      visit_id: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientVisit', required: true, unique: true },
      patient_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
      doctor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
      notes: { type: String, default: '' },
      status: { type: String, enum: ['Issued', 'Partially Dispensed', 'Dispensed'], default: 'Issued' },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
  )
);

const prescriptionItemSchema = applyCleanJson(
  new mongoose.Schema(
    {
      prescription_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription', required: true, index: true },
      medicine_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', default: null },
      medicine_name: { type: String, required: true },
      dosage: { type: String, required: true },
      frequency: { type: String, required: true },
      duration: { type: String, required: true },
      quantity_prescribed: { type: Number, required: true, min: 1 },
      quantity_dispensed: { type: Number, default: 0, min: 0 },
      instructions: { type: String, default: '' },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: false } }
  )
);

module.exports = {
  PatientVisit: mongoose.model('PatientVisit', patientVisitSchema),
  VitalSign: mongoose.model('VitalSign', vitalSignSchema),
  Diagnosis: mongoose.model('Diagnosis', diagnosisSchema),
  Prescription: mongoose.model('Prescription', prescriptionSchema),
  PrescriptionItem: mongoose.model('PrescriptionItem', prescriptionItemSchema),
};

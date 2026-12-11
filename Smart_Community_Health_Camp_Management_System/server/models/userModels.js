const mongoose = require('mongoose');
const { applyCleanJson } = require('./schemaPlugin');

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 1000 },
});

const userSchema = applyCleanJson(
  new mongoose.Schema(
    {
      full_name: { type: String, required: true, trim: true },
      email: { type: String, required: true, unique: true, lowercase: true, trim: true },
      phone: { type: String, required: true, unique: true, trim: true },
      password_hash: { type: String, required: true },
      role: {
        type: String,
        required: true,
        enum: ['patient', 'doctor', 'camp_staff', 'admin'],
        index: true,
      },
      is_active: { type: Boolean, default: true },
      last_login_at: { type: Date, default: null },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
  )
);

const patientSchema = applyCleanJson(
  new mongoose.Schema(
    {
      user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
      patient_code: { type: String, required: true, unique: true },
      date_of_birth: { type: String, default: null },
      gender: {
        type: String,
        enum: ['Male', 'Female', 'Other', 'Prefer not to say', null, ''],
        default: null,
      },
      blood_group: { type: String, default: null },
      address: { type: String, default: null },
      emergency_contact_name: { type: String, default: null },
      emergency_contact_phone: { type: String, default: null },
      allergies: { type: String, default: null },
      chronic_conditions: { type: String, default: null },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
  )
);

const doctorSchema = applyCleanJson(
  new mongoose.Schema(
    {
      user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
      doctor_code: { type: String, required: true, unique: true },
      qualification: { type: String, required: true, trim: true },
      specialization: { type: String, required: true, trim: true },
      years_of_experience: { type: Number, default: 0, min: 0 },
      registration_number: { type: String, required: true, unique: true, trim: true },
      bio: { type: String, default: null },
      verification_status: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'deactivated'],
        default: 'pending',
        index: true,
      },
      verified_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      verified_at: { type: Date, default: null },
      rejection_reason: { type: String, default: null },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
  )
);

const campStaffSchema = applyCleanJson(
  new mongoose.Schema(
    {
      user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
      staff_code: { type: String, required: true, unique: true },
      designation: { type: String, default: 'Camp Coordinator', trim: true },
      assigned_camp_id: { type: mongoose.Schema.Types.ObjectId, ref: 'HealthCamp', default: null },
      created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
  )
);

module.exports = {
  Counter: mongoose.model('Counter', counterSchema),
  User: mongoose.model('User', userSchema),
  Patient: mongoose.model('Patient', patientSchema),
  Doctor: mongoose.model('Doctor', doctorSchema),
  CampStaff: mongoose.model('CampStaff', campStaffSchema),
};

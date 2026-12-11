const mongoose = require('mongoose');
const { applyCleanJson } = require('./schemaPlugin');

const departmentSchema = applyCleanJson(
  new mongoose.Schema(
    {
      name: { type: String, required: true, unique: true, trim: true },
      code: { type: String, required: true, unique: true, uppercase: true, trim: true },
      description: { type: String, default: '' },
      is_active: { type: Boolean, default: true },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
  )
);

const healthCampSchema = applyCleanJson(
  new mongoose.Schema(
    {
      camp_code: { type: String, required: true, unique: true },
      name: { type: String, required: true, trim: true },
      location: { type: String, required: true, trim: true },
      address: { type: String, default: '' },
      camp_date: { type: String, required: true, index: true }, // YYYY-MM-DD
      start_time: { type: String, required: true }, // HH:MM:SS
      end_time: { type: String, required: true },
      max_capacity: { type: Number, required: true, min: 1 },
      services_offered: { type: String, required: true },
      registration_deadline: { type: Date, required: true },
      description: { type: String, default: '' },
      status: {
        type: String,
        enum: ['Upcoming', 'Ongoing', 'Completed', 'Cancelled'],
        default: 'Upcoming',
        index: true,
      },
      created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
  )
);

const campDepartmentSchema = applyCleanJson(
  new mongoose.Schema(
    {
      camp_id: { type: mongoose.Schema.Types.ObjectId, ref: 'HealthCamp', required: true },
      department_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
  )
);
campDepartmentSchema.index({ camp_id: 1, department_id: 1 }, { unique: true });

const campDoctorSchema = applyCleanJson(
  new mongoose.Schema(
    {
      camp_id: { type: mongoose.Schema.Types.ObjectId, ref: 'HealthCamp', required: true },
      doctor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
      department_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
      assigned_at: { type: Date, default: Date.now },
    },
    { timestamps: false }
  )
);
campDoctorSchema.index({ camp_id: 1, doctor_id: 1 }, { unique: true });

const doctorAvailabilitySchema = applyCleanJson(
  new mongoose.Schema(
    {
      doctor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
      camp_id: { type: mongoose.Schema.Types.ObjectId, ref: 'HealthCamp', required: true },
      available_date: { type: String, required: true, index: true }, // YYYY-MM-DD
      start_time: { type: String, required: true },
      end_time: { type: String, required: true },
      slot_duration_minutes: { type: Number, default: 15, min: 5, max: 120 },
      break_start_time: { type: String, default: null },
      break_end_time: { type: String, default: null },
      is_active: { type: Boolean, default: true },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
  )
);

const appointmentSlotSchema = applyCleanJson(
  new mongoose.Schema(
    {
      availability_id: { type: mongoose.Schema.Types.ObjectId, ref: 'DoctorAvailability', required: true, index: true },
      doctor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
      camp_id: { type: mongoose.Schema.Types.ObjectId, ref: 'HealthCamp', required: true },
      slot_date: { type: String, required: true }, // YYYY-MM-DD
      start_time: { type: String, required: true },
      end_time: { type: String, required: true },
      is_booked: { type: Boolean, default: false },
      is_blocked: { type: Boolean, default: false },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
  )
);
appointmentSlotSchema.index({ doctor_id: 1, camp_id: 1, slot_date: 1, start_time: 1 }, { unique: true });

const appointmentSchema = applyCleanJson(
  new mongoose.Schema(
    {
      appointment_code: { type: String, required: true, unique: true },
      patient_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
      doctor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
      camp_id: { type: mongoose.Schema.Types.ObjectId, ref: 'HealthCamp', required: true, index: true },
      department_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
      slot_id: { type: mongoose.Schema.Types.ObjectId, ref: 'AppointmentSlot', required: true },
      appointment_date: { type: String, required: true, index: true },
      start_time: { type: String, required: true },
      end_time: { type: String, required: true },
      token_number: { type: Number, required: true, min: 1 },
      status: {
        type: String,
        enum: ['Pending', 'Confirmed', 'Rejected', 'In Progress', 'Completed', 'Cancelled'],
        default: 'Confirmed',
        index: true,
      },
      reason: { type: String, default: null },
      cancellation_reason: { type: String, default: null },
      rescheduled_from_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', default: null },
      checked_in: { type: Boolean, default: false },
      checked_in_at: { type: Date, default: null },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
  )
);
appointmentSchema.index({ camp_id: 1, appointment_date: 1, token_number: 1 }, { unique: true });
appointmentSchema.index(
  { slot_id: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ['Pending', 'Confirmed', 'In Progress', 'Completed'] } } }
);
appointmentSchema.index(
  { patient_id: 1, appointment_date: 1, start_time: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ['Pending', 'Confirmed', 'In Progress', 'Completed'] } } }
);

const campAttendanceSchema = applyCleanJson(
  new mongoose.Schema(
    {
      camp_id: { type: mongoose.Schema.Types.ObjectId, ref: 'HealthCamp', required: true },
      patient_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
      appointment_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true, unique: true },
      checked_in_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      check_in_time: { type: Date, default: Date.now },
      status: {
        type: String,
        enum: ['Checked In', 'In Consultation', 'Completed', 'No Show'],
        default: 'Checked In',
      },
      notes: { type: String, default: null },
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
  )
);

module.exports = {
  Department: mongoose.model('Department', departmentSchema),
  HealthCamp: mongoose.model('HealthCamp', healthCampSchema),
  CampDepartment: mongoose.model('CampDepartment', campDepartmentSchema),
  CampDoctor: mongoose.model('CampDoctor', campDoctorSchema),
  DoctorAvailability: mongoose.model('DoctorAvailability', doctorAvailabilitySchema),
  AppointmentSlot: mongoose.model('AppointmentSlot', appointmentSlotSchema),
  Appointment: mongoose.model('Appointment', appointmentSchema),
  CampAttendance: mongoose.model('CampAttendance', campAttendanceSchema),
};

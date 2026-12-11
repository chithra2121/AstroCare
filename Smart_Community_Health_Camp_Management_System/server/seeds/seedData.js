const bcrypt = require('bcrypt');
const { connectDB, disconnectDB } = require('../db');
const {
  User,
  Patient,
  Doctor,
  CampStaff,
  Department,
  HealthCamp,
  CampDepartment,
  CampDoctor,
  DoctorAvailability,
  AppointmentSlot,
  Appointment,
  CampAttendance,
  PatientVisit,
  VitalSign,
  Diagnosis,
  Prescription,
  PrescriptionItem,
  Medicine,
  MedicineBatch,
  MedicineTransaction,
  MedicineIssuance,
  Notification,
  AuditLog,
  SystemSetting,
} = require('../models');
const { nextCode, nextCampToken } = require('../utils/codeGenerator');

function timeToMinutes(t) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(mins) {
  const h = String(Math.floor(mins / 60)).padStart(2, '0');
  const m = String(mins % 60).padStart(2, '0');
  return `${h}:${m}:00`;
}

function offsetDateStr(offsetDays) {
  const dt = new Date();
  dt.setDate(dt.getDate() + offsetDays);
  return dt.toISOString().split('T')[0];
}

function offsetDateObj(offsetDays) {
  const dt = new Date();
  dt.setDate(dt.getDate() + offsetDays);
  dt.setUTCHours(0, 0, 0, 0);
  return dt;
}

async function generateSlotsForAvailability(availability) {
  const start = timeToMinutes(availability.start_time);
  const end = timeToMinutes(availability.end_time);
  const duration = availability.slot_duration_minutes;
  const breakStart = availability.break_start_time ? timeToMinutes(availability.break_start_time) : null;
  const breakEnd = availability.break_end_time ? timeToMinutes(availability.break_end_time) : null;

  const slots = [];
  for (let cur = start; cur + duration <= end; cur += duration) {
    const slotEnd = cur + duration;
    if (breakStart !== null && breakEnd !== null) {
      if (cur < breakEnd && slotEnd > breakStart) continue;
    }
    const slot = await AppointmentSlot.create({
      availability_id: availability._id,
      doctor_id: availability.doctor_id,
      camp_id: availability.camp_id,
      slot_date: availability.available_date,
      start_time: minutesToTime(cur),
      end_time: minutesToTime(slotEnd),
    });
    slots.push(slot);
  }
  return slots;
}

async function seed() {
  try {
    await connectDB();
    const existingUsers = await User.countDocuments();
    if (existingUsers > 0) {
      console.log('MongoDB database already contains data. Skipping seed to prevent duplicates.');
      return;
    }

    console.log('Seeding Smart Community Health Camp MongoDB database...');
    const saltRounds = 10;
    const [adminHash, staffHash, doctorHash, patientHash] = await Promise.all([
      bcrypt.hash('Admin@1234', saltRounds),
      bcrypt.hash('Staff@1234', saltRounds),
      bcrypt.hash('Doctor@1234', saltRounds),
      bcrypt.hash('Patient@1234', saltRounds),
    ]);

    // 1. Admin
    const adminUser = await User.create({
      full_name: 'System Administrator',
      email: 'admin@healthcamp.local',
      phone: '9000000001',
      password_hash: adminHash,
      role: 'admin',
    });

    await SystemSetting.insertMany([
      {
        setting_key: 'near_expiry_days',
        setting_value: '30',
        description: 'Number of days before expiry to trigger near-expiry warnings',
        updated_by: adminUser._id,
      },
      {
        setting_key: 'default_slot_duration',
        setting_value: '15',
        description: 'Default consultation slot duration in minutes',
        updated_by: adminUser._id,
      },
      {
        setting_key: 'allow_same_day_cancellation',
        setting_value: 'true',
        description: 'Allow patients to cancel same-day pending or confirmed appointments',
        updated_by: adminUser._id,
      },
    ]);

    // 2. Departments
    const deptData = [
      ['General Medicine', 'GEN', 'Primary health checkups, fever, infections, chronic disease screening'],
      ['Pediatrics', 'PED', 'Child healthcare, growth monitoring, immunization guidance'],
      ['Cardiology', 'CAR', 'Blood pressure, ECG screening, cardiovascular risk assessment'],
      ['Ophthalmology', 'OPH', 'Vision screening, cataract detection, eye health consultations'],
      ['Orthopedics', 'ORT', 'Joint pain, posture, mobility and bone health'],
      ['Dermatology', 'DER', 'Skin conditions, allergies, fungal infections'],
      ['Dental Care', 'DEN', 'Oral hygiene checkups, dental pain screening'],
    ];
    const deptIds = {};
    for (const [name, code, description] of deptData) {
      const dept = await Department.create({ name, code, description });
      deptIds[code] = dept._id;
    }

    // 3. Doctors
    const doctorsSeed = [
      {
        name: 'Dr. Aarav Mehta',
        email: 'doctor1@healthcamp.local',
        phone: '9000000101',
        qual: 'MBBS, MD (General Medicine)',
        spec: 'General Medicine',
        exp: 11,
        reg: 'MCI-2015-44821',
        status: 'approved',
        bio: 'Community health physician specializing in preventive primary care and chronic condition management.',
      },
      {
        name: 'Dr. Priya Nair',
        email: 'doctor2@healthcamp.local',
        phone: '9000000102',
        qual: 'MBBS, MD (Pediatrics)',
        spec: 'Pediatrics',
        exp: 8,
        reg: 'MCI-2018-59102',
        status: 'approved',
        bio: 'Pediatrician dedicated to community child nutrition, immunization, and adolescent wellness.',
      },
      {
        name: 'Dr. Rohan Kapoor',
        email: 'doctor3@healthcamp.local',
        phone: '9000000103',
        qual: 'MBBS, MD, DM (Cardiology)',
        spec: 'Cardiology',
        exp: 14,
        reg: 'MCI-2012-33019',
        status: 'approved',
        bio: 'Preventive cardiologist leading hypertension and diabetes screening outreach camps.',
      },
      {
        name: 'Dr. Sneha Kulkarni',
        email: 'doctor4@healthcamp.local',
        phone: '9000000104',
        qual: 'MBBS, MS (Ophthalmology)',
        spec: 'Ophthalmology',
        exp: 5,
        reg: 'MCI-2021-77412',
        status: 'pending',
        bio: 'Ophthalmologist focused on rural vision screening and cataract prevention.',
      },
    ];

    const doctorRecords = [];
    for (const d of doctorsSeed) {
      const u = await User.create({
        full_name: d.name,
        email: d.email,
        phone: d.phone,
        password_hash: doctorHash,
        role: 'doctor',
      });
      const doctorCode = await nextCode('seq_doctor_code', 'DOC');
      const doc = await Doctor.create({
        user_id: u._id,
        doctor_code: doctorCode,
        qualification: d.qual,
        specialization: d.spec,
        years_of_experience: d.exp,
        registration_number: d.reg,
        bio: d.bio,
        verification_status: d.status,
        verified_by: d.status === 'approved' ? adminUser._id : null,
        verified_at: d.status === 'approved' ? new Date() : null,
      });
      doctorRecords.push(doc);
    }

    // 4. Health Camps
    const campsSeed = [
      {
        name: 'Community Wellness & General Health Camp',
        location: 'Ward 12 Community Center, Bengaluru',
        address: '42 Main Civic Road, Ward 12, Bengaluru',
        dateOffset: 0,
        start: '09:00:00',
        end: '16:00:00',
        cap: 80,
        services: 'General Checkup, Blood Pressure, Blood Sugar, Pediatric Screening, Free Essential Medicines',
        deadlineOffset: 1,
        desc: 'Full-day multi-specialty community health outreach camp providing free consultations and essential medicines.',
        status: 'Ongoing',
        depts: ['GEN', 'PED', 'CAR'],
      },
      {
        name: 'East Zone Cardiac & Vision Outreach Camp',
        location: 'Indiranagar Civic Hall, East Zone',
        address: '18 100 Feet Road, East Zone',
        dateOffset: 3,
        start: '09:00:00',
        end: '15:00:00',
        cap: 60,
        services: 'ECG Screening, Hypertension Check, Vision Screening, General Medicine',
        deadlineOffset: 2,
        desc: 'Preventive cardiac and general wellness camp with senior specialists.',
        status: 'Upcoming',
        depts: ['CAR', 'GEN', 'OPH'],
      },
      {
        name: 'North Maternal & Child Care Drive',
        location: 'Yelahanka Public School Ground',
        address: 'Sector B, Yelahanka New Town',
        dateOffset: 7,
        start: '09:30:00',
        end: '15:30:00',
        cap: 50,
        services: 'Pediatric Growth Checkup, Nutrition Counseling, Dental Screening, General Checkup',
        deadlineOffset: 6,
        desc: 'Dedicated pediatric and family preventive health camp.',
        status: 'Upcoming',
        depts: ['PED', 'GEN', 'DEN'],
      },
      {
        name: 'Central Park Preventive Health Camp',
        location: 'Central Park Pavilion',
        address: '10 Park Avenue, Central District',
        dateOffset: -10,
        start: '09:00:00',
        end: '16:00:00',
        cap: 100,
        services: 'General Medicine, Cardiac Screening, Essential Pharmacy',
        deadlineOffset: -11,
        desc: 'Completed community preventive camp.',
        status: 'Completed',
        depts: ['GEN', 'CAR'],
      },
    ];

    const campRecords = [];
    for (const c of campsSeed) {
      const campCode = await nextCode('seq_camp_code', 'CMP');
      const deadline = new Date();
      deadline.setDate(deadline.getDate() + c.deadlineOffset);
      deadline.setHours(23, 59, 0, 0);

      const camp = await HealthCamp.create({
        camp_code: campCode,
        name: c.name,
        location: c.location,
        address: c.address,
        camp_date: offsetDateStr(c.dateOffset),
        start_time: c.start,
        end_time: c.end,
        max_capacity: c.cap,
        services_offered: c.services,
        registration_deadline: deadline,
        description: c.desc,
        status: c.status,
        created_by: adminUser._id,
      });
      campRecords.push(camp);

      for (const dCode of c.depts) {
        await CampDepartment.create({ camp_id: camp._id, department_id: deptIds[dCode] });
      }
    }

    await CampDoctor.insertMany([
      { camp_id: campRecords[0]._id, doctor_id: doctorRecords[0]._id, department_id: deptIds.GEN },
      { camp_id: campRecords[0]._id, doctor_id: doctorRecords[1]._id, department_id: deptIds.PED },
      { camp_id: campRecords[0]._id, doctor_id: doctorRecords[2]._id, department_id: deptIds.CAR },
      { camp_id: campRecords[1]._id, doctor_id: doctorRecords[0]._id, department_id: deptIds.GEN },
      { camp_id: campRecords[1]._id, doctor_id: doctorRecords[2]._id, department_id: deptIds.CAR },
      { camp_id: campRecords[2]._id, doctor_id: doctorRecords[1]._id, department_id: deptIds.PED },
      { camp_id: campRecords[2]._id, doctor_id: doctorRecords[0]._id, department_id: deptIds.GEN },
      { camp_id: campRecords[3]._id, doctor_id: doctorRecords[0]._id, department_id: deptIds.GEN },
      { camp_id: campRecords[3]._id, doctor_id: doctorRecords[2]._id, department_id: deptIds.CAR },
    ]);

    // 5. Camp Staff
    let primaryStaffUserId = null;
    for (const s of [
      { name: 'Kavitha Rao', email: 'staff@healthcamp.local', phone: '9000000201', desig: 'Lead Camp Coordinator' },
      { name: 'Suresh Babu', email: 'staff2@healthcamp.local', phone: '9000000202', desig: 'Pharmacy & Queue Officer' },
    ]) {
      const u = await User.create({
        full_name: s.name,
        email: s.email,
        phone: s.phone,
        password_hash: staffHash,
        role: 'camp_staff',
      });
      if (!primaryStaffUserId) primaryStaffUserId = u._id;
      const staffCode = await nextCode('seq_staff_code', 'STF');
      await CampStaff.create({
        user_id: u._id,
        staff_code: staffCode,
        designation: s.desig,
        assigned_camp_id: campRecords[0]._id,
        created_by: adminUser._id,
      });
    }

    // 6. Patients
    const patientsSeed = [
      {
        name: 'Ananya Sharma',
        email: 'patient1@healthcamp.local',
        phone: '9000000301',
        dob: '1995-04-12',
        gender: 'Female',
        blood: 'O+',
        address: '14 Lotus Street, Ward 12',
        ecName: 'Rajesh Sharma',
        ecPhone: '9880000301',
        allergies: 'Penicillin',
        chronic: 'Mild Asthma',
      },
      {
        name: 'Vikram Rao',
        email: 'patient2@healthcamp.local',
        phone: '9000000302',
        dob: '1982-11-23',
        gender: 'Male',
        blood: 'B+',
        address: '88 Lakeview Road, East Zone',
        ecName: 'Lakshmi Rao',
        ecPhone: '9880000302',
        allergies: 'None',
        chronic: 'Hypertension',
      },
      {
        name: 'Meera Iyer',
        email: 'patient3@healthcamp.local',
        phone: '9000000303',
        dob: '2016-07-05',
        gender: 'Female',
        blood: 'A+',
        address: '21 Temple View, North Layout',
        ecName: 'Karthik Iyer',
        ecPhone: '9880000303',
        allergies: 'Sulfa drugs',
        chronic: 'None',
      },
    ];

    const patientRecords = [];
    for (const p of patientsSeed) {
      const u = await User.create({
        full_name: p.name,
        email: p.email,
        phone: p.phone,
        password_hash: patientHash,
        role: 'patient',
      });
      const patCode = await nextCode('seq_patient_code', 'PAT');
      const pat = await Patient.create({
        user_id: u._id,
        patient_code: patCode,
        date_of_birth: p.dob,
        gender: p.gender,
        blood_group: p.blood,
        address: p.address,
        emergency_contact_name: p.ecName,
        emergency_contact_phone: p.ecPhone,
        allergies: p.allergies,
        chronic_conditions: p.chronic,
      });
      patientRecords.push(pat);
    }

    // 7. Doctor Availability & Slots
    const availConfigs = [
      { doc: doctorRecords[0], camp: campRecords[0], date: offsetDateStr(0), start: '09:00:00', end: '13:00:00', dur: 20, bStart: '11:00:00', bEnd: '11:20:00' },
      { doc: doctorRecords[1], camp: campRecords[0], date: offsetDateStr(0), start: '09:30:00', end: '13:30:00', dur: 20, bStart: '11:30:00', bEnd: '11:50:00' },
      { doc: doctorRecords[2], camp: campRecords[0], date: offsetDateStr(0), start: '10:00:00', end: '14:00:00', dur: 30, bStart: '12:00:00', bEnd: '12:30:00' },
      { doc: doctorRecords[0], camp: campRecords[1], date: offsetDateStr(3), start: '09:00:00', end: '13:00:00', dur: 20, bStart: '11:00:00', bEnd: '11:20:00' },
      { doc: doctorRecords[2], camp: campRecords[1], date: offsetDateStr(3), start: '09:30:00', end: '14:30:00', dur: 30, bStart: '12:00:00', bEnd: '12:30:00' },
      { doc: doctorRecords[1], camp: campRecords[2], date: offsetDateStr(7), start: '09:30:00', end: '13:30:00', dur: 20, bStart: null, bEnd: null },
      { doc: doctorRecords[0], camp: campRecords[2], date: offsetDateStr(7), start: '10:00:00', end: '15:00:00', dur: 20, bStart: '12:40:00', bEnd: '13:00:00' },
      { doc: doctorRecords[0], camp: campRecords[3], date: offsetDateStr(-10), start: '09:00:00', end: '12:00:00', dur: 20, bStart: null, bEnd: null },
    ];

    const slotsByCampDoc = {};
    for (const ac of availConfigs) {
      const av = await DoctorAvailability.create({
        doctor_id: ac.doc._id,
        camp_id: ac.camp._id,
        available_date: ac.date,
        start_time: ac.start,
        end_time: ac.end,
        slot_duration_minutes: ac.dur,
        break_start_time: ac.bStart,
        break_end_time: ac.bEnd,
      });
      const generated = await generateSlotsForAvailability(av);
      slotsByCampDoc[`${ac.camp._id}:${ac.doc._id}`] = generated;
    }

    // 8. Medicines & Batches
    const medsSeed = [
      { name: 'Paracetamol 500mg', cat: 'Analgesic & Antipyretic', unit: 'Tablets', min: 100, desc: 'Fever and mild-to-moderate pain relief' },
      { name: 'Amoxicillin 500mg', cat: 'Antibiotic', unit: 'Capsules', min: 60, desc: 'Broad-spectrum bacterial infection treatment' },
      { name: 'Amlodipine 5mg', cat: 'Antihypertensive', unit: 'Tablets', min: 50, desc: 'Blood pressure management' },
      { name: 'Metformin 500mg', cat: 'Antidiabetic', unit: 'Tablets', min: 80, desc: 'Type 2 diabetes glycemic control' },
      { name: 'ORS Rehydration Salts', cat: 'Electrolytes', unit: 'Sachets', min: 40, desc: 'Oral rehydration therapy' },
      { name: 'Cetirizine 10mg', cat: 'Antihistamine', unit: 'Tablets', min: 50, desc: 'Allergy and rhinitis relief' },
    ];

    const medRecords = [];
    for (const m of medsSeed) {
      const medCode = await nextCode('seq_medicine_code', 'MED', false);
      const med = await Medicine.create({
        medicine_code: medCode,
        name: m.name,
        category: m.cat,
        unit_of_measurement: m.unit,
        minimum_stock_level: m.min,
        description: m.desc,
      });
      medRecords.push(med);
    }

    const batchesSeed = [
      { med: medRecords[0], batch: 'PCM-2026-A1', init: 500, avail: 480, expOffset: 240, supplier: 'MedLife Pharma Ltd', contact: '080-4112233' },
      { med: medRecords[0], batch: 'PCM-2025-X9', init: 120, avail: 45, expOffset: 14, supplier: 'MedLife Pharma Ltd', contact: '080-4112233' },
      { med: medRecords[1], batch: 'AMX-2026-B2', init: 100, avail: 35, expOffset: 180, supplier: 'Apex Remedies', contact: '080-2233445' },
      { med: medRecords[2], batch: 'AML-2026-C1', init: 250, avail: 220, expOffset: 300, supplier: 'CardioCare Labs', contact: '080-3344556' },
      { med: medRecords[3], batch: 'MET-2026-D4', init: 150, avail: 55, expOffset: 20, supplier: 'Apex Remedies', contact: '080-2233445' },
      { med: medRecords[4], batch: 'ORS-2024-EXP', init: 80, avail: 30, expOffset: -15, supplier: 'HealthFirst Supply', contact: '080-9988776' },
      { med: medRecords[4], batch: 'ORS-2026-E1', init: 200, avail: 190, expOffset: 260, supplier: 'HealthFirst Supply', contact: '080-9988776' },
      { med: medRecords[5], batch: 'CET-2026-F1', init: 300, avail: 280, expOffset: 320, supplier: 'MedLife Pharma Ltd', contact: '080-4112233' },
    ];

    const batchRecords = [];
    for (const b of batchesSeed) {
      const batch = await MedicineBatch.create({
        medicine_id: b.med._id,
        batch_number: b.batch,
        initial_quantity: b.init,
        available_quantity: b.avail,
        expiry_date: offsetDateObj(b.expOffset),
        supplier_name: b.supplier,
        supplier_contact: b.contact,
      });
      batchRecords.push(batch);
      await MedicineTransaction.create({
        medicine_id: b.med._id,
        batch_id: batch._id,
        transaction_type: 'STOCK_IN',
        quantity: b.init,
        balance_after: b.init,
        reference_type: 'INITIAL_STOCK',
        notes: 'Initial batch stock received',
        performed_by: adminUser._id,
      });
    }

    // 9. Historical Completed Visit
    const pastSlot = slotsByCampDoc[`${campRecords[3]._id}:${doctorRecords[0]._id}`][0];
    pastSlot.is_booked = true;
    await pastSlot.save();

    const pastToken = await nextCampToken(campRecords[3]._id.toString(), pastSlot.slot_date);
    const pastApt = await Appointment.create({
      appointment_code: await nextCode('seq_appointment_code', 'APT'),
      patient_id: patientRecords[0]._id,
      doctor_id: doctorRecords[0]._id,
      camp_id: campRecords[3]._id,
      department_id: deptIds.GEN,
      slot_id: pastSlot._id,
      appointment_date: pastSlot.slot_date,
      start_time: pastSlot.start_time,
      end_time: pastSlot.end_time,
      token_number: pastToken,
      status: 'Completed',
      reason: 'Routine fever and cough checkup',
      checked_in: true,
      checked_in_at: new Date(Date.now() - 10 * 86400000),
    });

    await CampAttendance.create({
      camp_id: campRecords[3]._id,
      patient_id: patientRecords[0]._id,
      appointment_id: pastApt._id,
      checked_in_by: primaryStaffUserId,
      check_in_time: new Date(Date.now() - 10 * 86400000),
      status: 'Completed',
    });

    const pastVisit = await PatientVisit.create({
      visit_code: await nextCode('seq_visit_code', 'VIS'),
      appointment_id: pastApt._id,
      patient_id: patientRecords[0]._id,
      doctor_id: doctorRecords[0]._id,
      camp_id: campRecords[3]._id,
      department_id: deptIds.GEN,
      visit_date: new Date(Date.now() - 10 * 86400000),
      symptoms: 'Low-grade fever, dry cough, mild fatigue for 3 days',
      observations: 'Throat mildly congested, lungs clear on auscultation',
      doctor_notes: 'Advised hydration, rest, and symptomatic antipyretic course. Avoid cold beverages.',
      follow_up_date: offsetDateStr(4),
      follow_up_instructions: 'Return for review if fever persists beyond 5 days.',
      status: 'Completed',
      created_by: doctorRecords[0].user_id,
      updated_by: doctorRecords[0].user_id,
    });

    await VitalSign.create({
      visit_id: pastVisit._id,
      blood_pressure: '118/76',
      pulse_bpm: 82,
      temperature_f: 100.4,
      height_cm: 162,
      weight_kg: 56.5,
      oxygen_saturation: 98,
      recorded_by: doctorRecords[0].user_id,
    });

    await Diagnosis.create({
      visit_id: pastVisit._id,
      primary_diagnosis: 'Acute Upper Respiratory Tract Infection',
      secondary_diagnosis: 'Mild Viral Pyrexia',
      severity: 'Mild',
      icd_code: 'J06.9',
      clinical_summary: 'Uncomplicated viral URI; conservative management.',
      created_by: doctorRecords[0].user_id,
    });

    const pastRx = await Prescription.create({
      prescription_code: await nextCode('seq_prescription_code', 'RX'),
      visit_id: pastVisit._id,
      patient_id: patientRecords[0]._id,
      doctor_id: doctorRecords[0]._id,
      notes: 'Take after meals with warm water.',
      status: 'Dispensed',
    });

    const rxItem1 = await PrescriptionItem.create({
      prescription_id: pastRx._id,
      medicine_id: medRecords[0]._id,
      medicine_name: medRecords[0].name,
      dosage: '500 mg',
      frequency: 'Twice daily (SOS for fever)',
      duration: '5 days',
      quantity_prescribed: 10,
      quantity_dispensed: 10,
      instructions: 'Take after food',
    });

    await PrescriptionItem.create({
      prescription_id: pastRx._id,
      medicine_id: medRecords[5]._id,
      medicine_name: medRecords[5].name,
      dosage: '10 mg',
      frequency: 'Once nightly',
      duration: '5 days',
      quantity_prescribed: 5,
      quantity_dispensed: 5,
      instructions: 'Take before sleep',
    });

    await MedicineIssuance.create({
      issuance_code: await nextCode('seq_issuance_code', 'ISS'),
      patient_id: patientRecords[0]._id,
      visit_id: pastVisit._id,
      prescription_id: pastRx._id,
      prescription_item_id: rxItem1._id,
      medicine_id: medRecords[0]._id,
      batch_id: batchRecords[0]._id,
      quantity_issued: 10,
      issued_by: primaryStaffUserId,
      notes: 'Dispensed at Central Park camp pharmacy',
    });

    await MedicineTransaction.create({
      medicine_id: medRecords[0]._id,
      batch_id: batchRecords[0]._id,
      transaction_type: 'STOCK_OUT',
      quantity: 10,
      balance_after: 480,
      reference_type: 'MEDICINE_ISSUANCE',
      reference_id: pastRx._id,
      notes: `Dispensed to ${patientRecords[0].patient_code}`,
      performed_by: primaryStaffUserId,
    });

    // 10. Today's Live Queue Appointments in Camp 0
    const todayDoc0Slot = slotsByCampDoc[`${campRecords[0]._id}:${doctorRecords[0]._id}`][0];
    const todayDoc2Slot = slotsByCampDoc[`${campRecords[0]._id}:${doctorRecords[2]._id}`][0];
    const todayDoc1Slot = slotsByCampDoc[`${campRecords[0]._id}:${doctorRecords[1]._id}`][0];

    todayDoc0Slot.is_booked = true;
    todayDoc2Slot.is_booked = true;
    todayDoc1Slot.is_booked = true;
    await Promise.all([todayDoc0Slot.save(), todayDoc2Slot.save(), todayDoc1Slot.save()]);

    const apt2 = await Appointment.create({
      appointment_code: await nextCode('seq_appointment_code', 'APT'),
      patient_id: patientRecords[0]._id,
      doctor_id: doctorRecords[0]._id,
      camp_id: campRecords[0]._id,
      department_id: deptIds.GEN,
      slot_id: todayDoc0Slot._id,
      appointment_date: todayDoc0Slot.slot_date,
      start_time: todayDoc0Slot.start_time,
      end_time: todayDoc0Slot.end_time,
      token_number: await nextCampToken(campRecords[0]._id.toString(), todayDoc0Slot.slot_date),
      status: 'Confirmed',
      reason: 'Follow-up check and mild headache',
      checked_in: true,
      checked_in_at: new Date(),
    });
    await CampAttendance.create({
      camp_id: campRecords[0]._id,
      patient_id: patientRecords[0]._id,
      appointment_id: apt2._id,
      checked_in_by: primaryStaffUserId,
      status: 'Checked In',
    });

    await Appointment.create({
      appointment_code: await nextCode('seq_appointment_code', 'APT'),
      patient_id: patientRecords[1]._id,
      doctor_id: doctorRecords[2]._id,
      camp_id: campRecords[0]._id,
      department_id: deptIds.CAR,
      slot_id: todayDoc2Slot._id,
      appointment_date: todayDoc2Slot.slot_date,
      start_time: todayDoc2Slot.start_time,
      end_time: todayDoc2Slot.end_time,
      token_number: await nextCampToken(campRecords[0]._id.toString(), todayDoc2Slot.slot_date),
      status: 'Confirmed',
      reason: 'Routine blood pressure & cardiac review',
      checked_in: false,
    });

    const apt4 = await Appointment.create({
      appointment_code: await nextCode('seq_appointment_code', 'APT'),
      patient_id: patientRecords[2]._id,
      doctor_id: doctorRecords[1]._id,
      camp_id: campRecords[0]._id,
      department_id: deptIds.PED,
      slot_id: todayDoc1Slot._id,
      appointment_date: todayDoc1Slot.slot_date,
      start_time: todayDoc1Slot.start_time,
      end_time: todayDoc1Slot.end_time,
      token_number: await nextCampToken(campRecords[0]._id.toString(), todayDoc1Slot.slot_date),
      status: 'Confirmed',
      reason: 'Annual pediatric wellness & growth checkup',
      checked_in: true,
      checked_in_at: new Date(),
    });
    await CampAttendance.create({
      camp_id: campRecords[0]._id,
      patient_id: patientRecords[2]._id,
      appointment_id: apt4._id,
      checked_in_by: primaryStaffUserId,
      status: 'Checked In',
    });

    // 11. Notifications & Audit Log
    await Notification.insertMany([
      {
        user_id: patientRecords[0].user_id,
        title: 'Appointment Confirmed',
        message: 'Your appointment at Community Wellness & General Health Camp is confirmed with Token #1.',
        type: 'appointment',
        related_entity_type: 'appointment',
        related_entity_id: apt2._id,
      },
      {
        user_id: patientRecords[0].user_id,
        title: 'Follow-up Reminder',
        message: 'You have an upcoming follow-up date scheduled from your Central Park visit.',
        type: 'reminder',
        related_entity_type: 'visit',
        related_entity_id: pastVisit._id,
      },
      {
        user_id: adminUser._id,
        title: 'Doctor Verification Pending',
        message: 'Dr. Sneha Kulkarni has registered and is awaiting admin verification.',
        type: 'admin',
        related_entity_type: 'doctor',
        related_entity_id: doctorRecords[3]._id,
      },
      {
        user_id: adminUser._id,
        title: 'Low Stock & Expiry Alert',
        message: 'Amoxicillin 500mg is below minimum stock level, and ORS batch ORS-2024-EXP has expired.',
        type: 'inventory',
        related_entity_type: 'medicine',
        related_entity_id: medRecords[1]._id,
      },
    ]);

    await AuditLog.create({
      user_id: adminUser._id,
      user_role: 'admin',
      action: 'SYSTEM_SEED',
      entity_type: 'system',
      details: { message: 'Initial development MongoDB seed completed' },
    });

    console.log('MongoDB seed data inserted successfully.');
  } catch (err) {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

seed();

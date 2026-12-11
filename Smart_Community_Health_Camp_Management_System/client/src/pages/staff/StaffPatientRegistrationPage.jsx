import { useState, useEffect } from 'react';
import { UserPlus, CalendarDays, CheckCircle2 } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { PageHeader, AlertBanner } from '../../components/common/UI';

export default function StaffPatientRegistrationPage() {
  const [camps, setCamps] = useState([]);
  const [patients, setPatients] = useState([]);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    date_of_birth: '',
    gender: '',
    blood_group: '',
    address: '',
    allergies: '',
  });
  const [savingPat, setSavingPat] = useState(false);
  const [createdPatient, setCreatedPatient] = useState(null);

  // Quick desk appointment booking
  const [bookForm, setBookForm] = useState({
    patient_id: '',
    camp_id: '',
    department_id: '',
    doctor_id: '',
    slot_id: '',
    reason: '',
  });
  const [slots, setSlots] = useState([]);
  const [booking, setBooking] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadRefs = async () => {
    try {
      const [campsRes, patsRes] = await Promise.all([api.get('/camps'), api.get('/patients')]);
      setCamps((campsRes.data.data || []).filter((c) => c.is_registration_open));
      setPatients(patsRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadRefs();
  }, []);

  const handleRegisterPatient = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSavingPat(true);
    try {
      const res = await api.post('/patients/walk-in', form);
      const pat = res.data.data;
      setCreatedPatient(pat);
      setSuccess(res.data.message);
      setBookForm((b) => ({ ...b, patient_id: pat.id }));
      setForm({
        full_name: '',
        email: '',
        phone: '',
        date_of_birth: '',
        gender: '',
        blood_group: '',
        address: '',
        allergies: '',
      });
      loadRefs();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSavingPat(false);
    }
  };

  const selectedCamp = camps.find((c) => c.id === bookForm.camp_id);
  const matchingDoctors =
    selectedCamp?.doctors?.filter((d) => !bookForm.department_id || d.department_id === bookForm.department_id) || [];

  const loadSlots = async (doctorId, campId) => {
    if (!doctorId || !campId) {
      setSlots([]);
      return;
    }
    try {
      const res = await api.get(`/doctors/${doctorId}/slots`, { params: { campId } });
      setSlots(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDeskBooking = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setBooking(true);
    try {
      const res = await api.post('/appointments', bookForm);
      setSuccess(res.data.message);
      setBookForm({
        patient_id: '',
        camp_id: '',
        department_id: '',
        doctor_id: '',
        slot_id: '',
        reason: '',
      });
      setSlots([]);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBooking(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Camp Desk Patient Registration"
        subtitle="Register walk-in patients with a Permanent Patient ID and issue camp tokens."
        icon={UserPlus}
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Walk-in Patient Form */}
        <form onSubmit={handleRegisterPatient} className="card p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-teal-400" />
            1. Register New Patient
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-300 mb-1">Full Name *</label>
              <input
                className="input-field"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Email *</label>
              <input
                type="email"
                className="input-field"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Phone *</label>
              <input
                className="input-field"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Date of Birth</label>
              <input
                type="date"
                className="input-field"
                value={form.date_of_birth}
                onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Gender</label>
              <select
                className="input-field"
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <option value="">Select</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Blood Group</label>
              <input
                className="input-field"
                placeholder="e.g. B+"
                value={form.blood_group}
                onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Allergies</label>
              <input
                className="input-field"
                value={form.allergies}
                onChange={(e) => setForm({ ...form, allergies: e.target.value })}
              />
            </div>
          </div>

          <button type="submit" disabled={savingPat} className="btn-primary w-full">
            {savingPat ? 'Registering...' : 'Register Patient & Generate Permanent ID'}
          </button>

          {createdPatient && (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-xs flex items-center gap-2.5 text-emerald-200">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <div>
                Registered <strong>{createdPatient.full_name}</strong> · Permanent ID:{' '}
                <strong className="font-mono">{createdPatient.patient_code}</strong>
              </div>
            </div>
          )}
        </form>

        {/* Desk Appointment Booking */}
        <form onSubmit={handleDeskBooking} className="card p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-sky-400" />
            2. Book Camp Slot & Token
          </h2>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Patient *</label>
            <select
              className="input-field"
              value={bookForm.patient_id}
              onChange={(e) => setBookForm({ ...bookForm, patient_id: e.target.value })}
              required
            >
              <option value="">Select registered patient</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} ({p.patient_code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Open Health Camp *</label>
            <select
              className="input-field"
              value={bookForm.camp_id}
              onChange={(e) => {
                setBookForm({ ...bookForm, camp_id: e.target.value, department_id: '', doctor_id: '', slot_id: '' });
                setSlots([]);
              }}
              required
            >
              <option value="">Select open camp</option>
              {camps.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (Avail: {c.remaining_capacity})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Department *</label>
              <select
                className="input-field"
                value={bookForm.department_id}
                onChange={(e) => {
                  setBookForm({ ...bookForm, department_id: e.target.value, doctor_id: '', slot_id: '' });
                  setSlots([]);
                }}
                required
              >
                <option value="">Select department</option>
                {selectedCamp?.departments?.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Doctor *</label>
              <select
                className="input-field"
                value={bookForm.doctor_id}
                onChange={(e) => {
                  const docId = e.target.value;
                  setBookForm({ ...bookForm, doctor_id: docId, slot_id: '' });
                  loadSlots(docId, bookForm.camp_id);
                }}
                required
              >
                <option value="">Select doctor</option>
                {matchingDoctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.full_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Available Time Slot *</label>
            <select
              className="input-field"
              value={bookForm.slot_id}
              onChange={(e) => setBookForm({ ...bookForm, slot_id: e.target.value })}
              required
            >
              <option value="">Select slot</option>
              {slots.map((s) => (
                <option key={s.id} value={s.id}>
                  {String(s.slot_date).split('T')[0]} · {String(s.start_time).slice(0, 5)} –{' '}
                  {String(s.end_time).slice(0, 5)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Visit Reason</label>
            <input
              className="input-field"
              placeholder="Optional chief complaint"
              value={bookForm.reason}
              onChange={(e) => setBookForm({ ...bookForm, reason: e.target.value })}
            />
          </div>

          <button type="submit" disabled={booking} className="btn-primary w-full">
            {booking ? 'Booking...' : 'Book Slot & Generate Token'}
          </button>
        </form>
      </div>
    </div>
  );
}

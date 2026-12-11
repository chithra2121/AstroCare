import { useState, useEffect } from 'react';
import {
  Hospital,
  Plus,
  Edit3,
  Users,
  MapPin,
  CalendarDays,
  CheckCircle2,
  Eye,
} from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import {
  PageHeader,
  StatusBadge,
  AlertBanner,
  LoadingSpinner,
  Modal,
} from '../../components/common/UI';

const emptyCampForm = () => ({
  name: '',
  location: '',
  address: '',
  camp_date: '',
  start_time: '09:00',
  end_time: '16:00',
  max_capacity: 60,
  services_offered: '',
  deadline_date: '',
  deadline_time: '23:59',
  description: '',
  status: 'Upcoming',
  department_ids: [],
  doctor_assignments: [],
});

function toLocalDateStr(dt) {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toLocalTimeStr(dt) {
  const h = String(dt.getHours()).padStart(2, '0');
  const m = String(dt.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export default function CampManagementPage({ title = 'Camp Management' }) {
  const [camps, setCamps] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [approvedDoctors, setApprovedDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyCampForm());
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);

  // Registrations Modal
  const [regCamp, setRegCamp] = useState(null);
  const [registrations, setRegistrations] = useState([]);
  const [regLoading, setRegLoading] = useState(false);

  const loadData = async () => {
    try {
      const [campsRes, deptsRes, docsRes] = await Promise.all([
        api.get('/camps'),
        api.get('/departments'),
        api.get('/doctors', { params: { status: 'approved' } }),
      ]);
      setCamps(campsRes.data.data || []);
      setDepartments(deptsRes.data.data || []);
      setApprovedDoctors(docsRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setModalError('');
    setForm(emptyCampForm());
    setModalOpen(true);
  };

  const openEditModal = (camp) => {
    setEditingId(camp.id);
    setModalError('');
    const dlObj = camp.registration_deadline ? new Date(camp.registration_deadline) : null;
    const validDl = dlObj && !Number.isNaN(dlObj.getTime());
    setForm({
      name: camp.name,
      location: camp.location,
      address: camp.address || '',
      camp_date: String(camp.camp_date).split('T')[0],
      start_time: String(camp.start_time).slice(0, 5),
      end_time: String(camp.end_time).slice(0, 5),
      max_capacity: camp.max_capacity,
      services_offered: camp.services_offered,
      deadline_date: validDl ? toLocalDateStr(dlObj) : String(camp.camp_date).split('T')[0],
      deadline_time: validDl ? toLocalTimeStr(dlObj) : '23:59',
      description: camp.description || '',
      status: camp.status,
      department_ids: (camp.departments || []).map((d) => d.id),
      doctor_assignments: (camp.doctors || []).map((d) => ({
        doctor_id: d.id,
        department_id: d.department_id,
      })),
    });
    setModalOpen(true);
  };

  const toggleDept = (deptId) => {
    setForm((prev) => {
      const exists = prev.department_ids.includes(deptId);
      return {
        ...prev,
        department_ids: exists
          ? prev.department_ids.filter((id) => id !== deptId)
          : [...prev.department_ids, deptId],
      };
    });
  };

  const toggleDoctorAssign = (doctorId, defaultDeptId) => {
    setForm((prev) => {
      const exists = prev.doctor_assignments.some((a) => a.doctor_id === doctorId);
      if (exists) {
        return {
          ...prev,
          doctor_assignments: prev.doctor_assignments.filter((a) => a.doctor_id !== doctorId),
        };
      }
      return {
        ...prev,
        doctor_assignments: [
          ...prev.doctor_assignments,
          { doctor_id: doctorId, department_id: defaultDeptId || departments[0]?.id || '' },
        ],
      };
    });
  };

  const updateDoctorDept = (doctorId, deptId) => {
    setForm((prev) => ({
      ...prev,
      doctor_assignments: prev.doctor_assignments.map((a) =>
        a.doctor_id === doctorId ? { ...a, department_id: deptId } : a
      ),
    }));
  };

  const handleSaveCamp = async (e) => {
    e.preventDefault();
    setError('');
    setModalError('');
    setSuccess('');

    const dlDateStr = form.deadline_date || form.camp_date;
    const dlTimeStr = form.deadline_time || '23:59';
    const parsedDeadline = new Date(`${dlDateStr}T${dlTimeStr}:00`);
    if (!dlDateStr || Number.isNaN(parsedDeadline.getTime())) {
      setModalError('Please select a valid Registration Deadline date and time.');
      return;
    }

    setSaving(true);
    try {
      const { deadline_date, deadline_time, ...rest } = form;
      const payload = {
        ...rest,
        registration_deadline: parsedDeadline.toISOString(),
      };
      if (editingId) {
        await api.put(`/camps/${editingId}`, payload);
        setSuccess('Health camp updated successfully.');
      } else {
        await api.post('/camps', payload);
        setSuccess('Health camp created successfully.');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      setModalError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (campId, status) => {
    setError('');
    setSuccess('');
    try {
      await api.patch(`/camps/${campId}/status`, { status });
      setSuccess(`Camp status updated to ${status}.`);
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const viewRegistrations = async (camp) => {
    setRegCamp(camp);
    setRegLoading(true);
    try {
      const res = await api.get(`/camps/${camp.id}/registrations`);
      setRegistrations(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setRegLoading(false);
    }
  };

  const handleCheckIn = async (campId, appointmentId) => {
    try {
      await api.post(`/camps/${campId}/check-in`, { appointment_id: appointmentId });
      setSuccess('Patient checked in.');
      if (regCamp) viewRegistrations(regCamp);
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading health camps..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        subtitle="Create, configure, and monitor community health camps, capacity, and attendance."
        icon={Hospital}
        actions={
          <button onClick={openCreateModal} className="btn-primary">
            <Plus className="w-4 h-4" /> Create Health Camp
          </button>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {camps.map((camp) => (
          <div key={camp.id} className="card p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-xs text-teal-400">{camp.camp_code}</span>
                <h3 className="text-lg font-bold text-slate-100 mt-0.5">{camp.name}</h3>
                <p className="text-xs text-slate-400 flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-teal-400" /> {camp.location}
                </p>
              </div>
              <StatusBadge status={camp.status} />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="rounded-lg bg-[#091224] border border-slate-800 p-2.5">
                <p className="text-slate-400">Registrations</p>
                <p className="text-base font-bold text-teal-300 mt-0.5">
                  {camp.total_registrations} / {camp.max_capacity}
                </p>
              </div>
              <div className="rounded-lg bg-[#091224] border border-slate-800 p-2.5">
                <p className="text-slate-400">Remaining</p>
                <p className="text-base font-bold text-sky-300 mt-0.5">{camp.remaining_capacity}</p>
              </div>
              <div className="rounded-lg bg-[#091224] border border-slate-800 p-2.5">
                <p className="text-slate-400">Attendance</p>
                <p className="text-base font-bold text-emerald-300 mt-0.5">{camp.total_attendance}</p>
              </div>
              <div className="rounded-lg bg-[#091224] border border-slate-800 p-2.5">
                <p className="text-slate-400">Completed</p>
                <p className="text-base font-bold text-slate-100 mt-0.5">{camp.completed_consultations}</p>
              </div>
            </div>

            <div className="text-xs text-slate-300 flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-sky-400" />
                {String(camp.camp_date).split('T')[0]} ({String(camp.start_time).slice(0, 5)} –{' '}
                {String(camp.end_time).slice(0, 5)})
              </span>
              <span className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-teal-400" />
                {camp.doctors?.length || 0} Doctors · {camp.departments?.length || 0} Depts
              </span>
            </div>

            <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <select
                  className="input-field py-1.5 px-2.5 text-xs w-auto"
                  value={camp.status}
                  onChange={(e) => handleStatusChange(camp.id, e.target.value)}
                >
                  <option value="Upcoming">Upcoming</option>
                  <option value="Ongoing">Ongoing</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button onClick={() => viewRegistrations(camp)} className="btn-secondary py-1.5 px-3 text-xs">
                  <Eye className="w-3.5 h-3.5" /> Registrations
                </button>
                <button onClick={() => openEditModal(camp)} className="btn-primary py-1.5 px-3 text-xs">
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create/Edit Camp Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Health Camp' : 'Create New Health Camp'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveCamp} className="space-y-4">
          <AlertBanner type="error" message={modalError} onClose={() => setModalError('')} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1">Camp Name *</label>
              <input
                className="input-field"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Location *</label>
              <input
                className="input-field"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Address</label>
              <input
                className="input-field"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Camp Date *</label>
              <input
                type="date"
                className="input-field"
                value={form.camp_date}
                onChange={(e) => {
                  const val = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    camp_date: val,
                    deadline_date: prev.deadline_date || val,
                  }));
                }}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Start Time *</label>
                <input
                  type="time"
                  className="input-field"
                  value={form.start_time}
                  onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">End Time *</label>
                <input
                  type="time"
                  className="input-field"
                  value={form.end_time}
                  onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Maximum Patient Capacity *</label>
              <input
                type="number"
                min="1"
                className="input-field"
                value={form.max_capacity}
                onChange={(e) => setForm({ ...form, max_capacity: Number(e.target.value) })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Deadline Date *</label>
                <input
                  type="date"
                  className="input-field"
                  value={form.deadline_date}
                  onChange={(e) => setForm({ ...form, deadline_date: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Deadline Time *</label>
                <input
                  type="time"
                  className="input-field"
                  value={form.deadline_time}
                  onChange={(e) => setForm({ ...form, deadline_time: e.target.value })}
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Camp Status</label>
              <select
                className="input-field"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="Upcoming">Upcoming</option>
                <option value="Ongoing">Ongoing</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Services Offered *</label>
              <input
                className="input-field"
                placeholder="Checkups, ECG, Free Medicines..."
                value={form.services_offered}
                onChange={(e) => setForm({ ...form, services_offered: e.target.value })}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1">Description</label>
              <textarea
                rows={2}
                className="input-field"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
          </div>

          {/* Assign Departments */}
          <div>
            <p className="text-xs font-medium text-slate-300 mb-2">Available Departments</p>
            <div className="flex flex-wrap gap-2">
              {departments.map((d) => {
                const selected = form.department_ids.includes(d.id);
                return (
                  <button
                    type="button"
                    key={d.id}
                    onClick={() => toggleDept(d.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                      selected
                        ? 'bg-teal-500/20 text-teal-200 border-teal-500/50'
                        : 'bg-[#091224] text-slate-400 border-slate-800'
                    }`}
                  >
                    {d.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Assign Participating Approved Doctors */}
          <div>
            <p className="text-xs font-medium text-slate-300 mb-2">Assign Approved Doctors</p>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {approvedDoctors.map((doc) => {
                const assign = form.doctor_assignments.find((a) => a.doctor_id === doc.id);
                const matchingDept = departments.find((d) =>
                  d.name.toLowerCase().includes(doc.specialization.toLowerCase())
                );
                return (
                  <div
                    key={doc.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-[#091224] border border-slate-800 p-2.5 text-xs"
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(assign)}
                        onChange={() => toggleDoctorAssign(doc.id, matchingDept?.id)}
                        className="rounded border-slate-700 bg-slate-900 text-teal-500"
                      />
                      <span className="text-slate-100 font-medium">{doc.full_name}</span>
                      <span className="text-slate-400">({doc.specialization})</span>
                    </label>
                    {assign && (
                      <select
                        className="input-field py-1 px-2 text-xs w-auto"
                        value={assign.department_id}
                        onChange={(e) => updateDoctorDept(doc.id, e.target.value)}
                      >
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary w-full">
            {saving ? 'Saving Camp...' : editingId ? 'Save Changes' : 'Create Health Camp'}
          </button>
        </form>
      </Modal>

      {/* Registrations & Attendance Modal */}
      <Modal
        open={Boolean(regCamp)}
        onClose={() => setRegCamp(null)}
        title={`Registrations & Attendance — ${regCamp?.name || ''}`}
        maxWidth="max-w-4xl"
      >
        {regLoading ? (
          <LoadingSpinner label="Loading registrations..." />
        ) : registrations.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">No patient registrations for this camp yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800">
                  <th className="py-2 pr-3">Token</th>
                  <th className="py-2 pr-3">Patient</th>
                  <th className="py-2 pr-3">Doctor & Dept</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Attendance</th>
                  <th className="py-2 text-right">Check-In</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {registrations.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-3 font-bold text-teal-400">#{r.token_number}</td>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-slate-100">{r.patient_name}</p>
                      <p className="text-slate-400">{r.patient_code} · {r.patient_phone}</p>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">
                      {r.doctor_name} ({r.department_name})
                    </td>
                    <td className="py-2.5 pr-3"><StatusBadge status={r.status} /></td>
                    <td className="py-2.5 pr-3">
                      {r.attendance_status ? (
                        <StatusBadge status={r.attendance_status} />
                      ) : (
                        <span className="text-slate-500">Not checked in</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      {!r.checked_in && !['Cancelled', 'Rejected'].includes(r.status) ? (
                        <button
                          onClick={() => handleCheckIn(regCamp.id, r.id)}
                          className="btn-primary py-1 px-2.5 text-xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Check In
                        </button>
                      ) : (
                        <span className="text-emerald-400">{r.checked_in ? 'Verified' : '—'}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
}

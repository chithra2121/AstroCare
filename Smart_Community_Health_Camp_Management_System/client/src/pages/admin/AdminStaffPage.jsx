import { useState, useEffect } from 'react';
import { Users, Plus, Power } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { PageHeader, StatusBadge, AlertBanner, LoadingSpinner, Modal } from '../../components/common/UI';

export default function AdminStaffPage() {
  const [staff, setStaff] = useState([]);
  const [camps, setCamps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [open, setOpen] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    designation: 'Camp Coordinator',
    assigned_camp_id: '',
  });

  const loadData = async () => {
    try {
      const [staffRes, campsRes] = await Promise.all([api.get('/admin/staff'), api.get('/camps')]);
      setStaff(staffRes.data.data || []);
      setCamps(campsRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.post('/admin/staff', form);
      setSuccess('Camp staff account created.');
      setOpen(false);
      setForm({
        full_name: '',
        email: '',
        phone: '',
        password: '',
        designation: 'Camp Coordinator',
        assigned_camp_id: '',
      });
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const toggleStaffStatus = async (s) => {
    try {
      await api.patch(`/admin/staff/${s.id}`, { is_active: !s.is_active });
      setSuccess(`Staff ${s.staff_code} ${!s.is_active ? 'activated' : 'deactivated'}.`);
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const assignCamp = async (s, campId) => {
    try {
      await api.patch(`/admin/staff/${s.id}`, { assigned_camp_id: campId || null });
      setSuccess(`Updated camp assignment for ${s.full_name}.`);
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading camp staff..." />;

  return (
    <div>
      <PageHeader
        title="Camp Staff Management"
        subtitle="Create restricted camp staff accounts and assign them to health camps."
        icon={Users}
        actions={
          <button onClick={() => setOpen(true)} className="btn-primary text-xs">
            <Plus className="w-4 h-4" /> Add Camp Staff
          </button>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="text-xs uppercase text-slate-400 bg-[#091224] border-b border-slate-800">
                <th className="px-4 py-3">Staff ID</th>
                <th className="px-4 py-3">Name & Contact</th>
                <th className="px-4 py-3">Designation</th>
                <th className="px-4 py-3">Assigned Camp</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {staff.map((s) => (
                <tr key={s.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3.5 font-mono text-xs text-teal-300">{s.staff_code}</td>
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-slate-100">{s.full_name}</p>
                    <p className="text-xs text-slate-400">{s.email} · {s.phone}</p>
                  </td>
                  <td className="px-4 py-3.5 text-slate-300">{s.designation}</td>
                  <td className="px-4 py-3.5">
                    <select
                      className="input-field py-1.5 px-2.5 text-xs"
                      value={s.assigned_camp_id || ''}
                      onChange={(e) => assignCamp(s, e.target.value)}
                    >
                      <option value="">All / Unassigned</option>
                      {camps.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={s.is_active ? 'approved' : 'deactivated'} />
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <button onClick={() => toggleStaffStatus(s)} className="btn-secondary py-1.5 px-3 text-xs">
                      <Power className="w-3.5 h-3.5" /> {s.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Camp Staff Account">
        <form onSubmit={handleCreate} className="space-y-4">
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
              <label className="block text-xs text-slate-300 mb-1">Designation *</label>
              <input
                className="input-field"
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Assigned Camp</label>
              <select
                className="input-field"
                value={form.assigned_camp_id}
                onChange={(e) => setForm({ ...form, assigned_camp_id: e.target.value })}
              >
                <option value="">Unassigned</option>
                {camps.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-300 mb-1">Initial Password *</label>
              <input
                type="password"
                className="input-field"
                placeholder="Min. 6 characters"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
            </div>
          </div>
          <button type="submit" className="btn-primary w-full">
            Create Camp Staff Account
          </button>
        </form>
      </Modal>
    </div>
  );
}

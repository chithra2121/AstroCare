import { useState, useEffect } from 'react';
import { Building2, Plus, Power } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { PageHeader, StatusBadge, AlertBanner, LoadingSpinner, Modal } from '../../components/common/UI';

export default function AdminDepartmentsPage() {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', description: '' });

  const loadDepartments = async () => {
    try {
      const res = await api.get('/departments', { params: { includeInactive: true } });
      setDepartments(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepartments();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.post('/departments', form);
      setSuccess('Department created successfully.');
      setOpen(false);
      setForm({ name: '', code: '', description: '' });
      loadDepartments();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const toggleActive = async (dept) => {
    try {
      await api.put(`/departments/${dept.id}`, { is_active: !dept.is_active });
      setSuccess(`Department ${dept.name} ${!dept.is_active ? 'activated' : 'deactivated'}.`);
      loadDepartments();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading departments..." />;

  return (
    <div>
      <PageHeader
        title="Departments"
        subtitle="Manage medical specialties available across community health camps."
        icon={Building2}
        actions={
          <button onClick={() => setOpen(true)} className="btn-primary text-xs">
            <Plus className="w-4 h-4" /> Add Department
          </button>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {departments.map((d) => (
          <div key={d.id} className="card p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-teal-400">{d.code}</span>
                <StatusBadge status={d.is_active ? 'approved' : 'deactivated'} />
              </div>
              <h3 className="text-base font-bold text-slate-100 mt-1">{d.name}</h3>
              <p className="text-xs text-slate-400 mt-1">{d.description || 'No description provided.'}</p>
            </div>
            <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-400">{d.camp_count} camp assignments</span>
              <button onClick={() => toggleActive(d)} className="btn-secondary py-1 px-2.5 text-xs">
                <Power className="w-3.5 h-3.5" /> {d.is_active ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Medical Department">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs text-slate-300 mb-1">Department Name *</label>
            <input
              className="input-field"
              placeholder="e.g. ENT"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Short Code *</label>
            <input
              className="input-field"
              placeholder="e.g. ENT"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Description</label>
            <textarea
              rows={2}
              className="input-field"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <button type="submit" className="btn-primary w-full">
            Create Department
          </button>
        </form>
      </Modal>
    </div>
  );
}

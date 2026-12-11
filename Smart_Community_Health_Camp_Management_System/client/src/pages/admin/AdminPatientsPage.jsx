import { useState, useEffect } from 'react';
import { UserRound, Search, Power } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { PageHeader, StatusBadge, AlertBanner, LoadingSpinner } from '../../components/common/UI';

export default function AdminPatientsPage() {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadPatients = async () => {
    try {
      const res = await api.get('/admin/patients');
      setPatients(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPatients();
  }, []);

  const toggleStatus = async (patient) => {
    try {
      await api.patch(`/admin/patients/${patient.id}/status`, { is_active: !patient.is_active });
      setSuccess(`Patient ${patient.patient_code} ${!patient.is_active ? 'activated' : 'deactivated'}.`);
      loadPatients();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const filtered = patients.filter(
    (p) =>
      p.full_name.toLowerCase().includes(search.toLowerCase()) ||
      p.patient_code.toLowerCase().includes(search.toLowerCase()) ||
      p.email.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <LoadingSpinner label="Loading registered patients..." />;

  return (
    <div>
      <PageHeader
        title="Patient Management"
        subtitle="View all registered patients, permanent Patient IDs, and account status."
        icon={UserRound}
      />
      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="card p-4 mb-5">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            className="input-field pl-9"
            placeholder="Search by Patient ID, name, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="text-xs uppercase text-slate-400 bg-[#091224] border-b border-slate-800">
                <th className="px-4 py-3">Patient ID</th>
                <th className="px-4 py-3">Name & Contact</th>
                <th className="px-4 py-3">Demographics</th>
                <th className="px-4 py-3">Appointments / Visits</th>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3.5 font-mono text-xs text-teal-300">{p.patient_code}</td>
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-slate-100">{p.full_name}</p>
                    <p className="text-xs text-slate-400">{p.email} · {p.phone}</p>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-300">
                    {p.gender || '—'} · Blood: {p.blood_group || '—'}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-300">
                    {p.total_appointments} bookings · {p.total_visits} visits
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={p.is_active ? 'approved' : 'deactivated'} />
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <button onClick={() => toggleStatus(p)} className="btn-secondary py-1.5 px-3 text-xs">
                      <Power className="w-3.5 h-3.5" /> {p.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

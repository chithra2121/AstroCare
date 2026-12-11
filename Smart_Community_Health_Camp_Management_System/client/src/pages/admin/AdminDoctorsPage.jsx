import { useState, useEffect } from 'react';
import { Stethoscope, CheckCircle2, XCircle, Power } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { PageHeader, StatusBadge, AlertBanner, LoadingSpinner } from '../../components/common/UI';

export default function AdminDoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadDoctors = async () => {
    try {
      const res = await api.get('/admin/doctors', { params: { status: statusFilter } });
      setDoctors(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDoctors();
  }, [statusFilter]);

  const handleAction = async (doc, action) => {
    let reason = '';
    if (action === 'reject') {
      reason = window.prompt(`Enter rejection reason for ${doc.full_name}:`) || 'Verification criteria not met';
    }
    setError('');
    setSuccess('');
    try {
      await api.patch(`/admin/doctors/${doc.id}/verify`, { action, reason });
      setSuccess(`Doctor ${doc.full_name} updated (${action}).`);
      loadDoctors();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading doctors..." />;

  return (
    <div>
      <PageHeader
        title="Doctor Verification & Management"
        subtitle="Verify medical credentials and approve, reject, or deactivate doctor accounts."
        icon={Stethoscope}
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="flex flex-wrap gap-2 mb-5">
        {['all', 'pending', 'approved', 'rejected', 'deactivated'].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border capitalize ${
              statusFilter === st
                ? 'bg-teal-500/15 text-teal-300 border-teal-500/40'
                : 'bg-slate-900 text-slate-400 border-slate-800'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="text-xs uppercase text-slate-400 bg-[#091224] border-b border-slate-800">
                <th className="px-4 py-3">Doctor</th>
                <th className="px-4 py-3">Credentials</th>
                <th className="px-4 py-3">Reg. Number</th>
                <th className="px-4 py-3">Activity</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Verification Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {doctors.map((d) => (
                <tr key={d.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-slate-100">{d.full_name}</p>
                    <p className="text-xs text-slate-400">{d.doctor_code} · {d.email}</p>
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    <p className="text-slate-200">{d.qualification}</p>
                    <p className="text-sky-300">{d.specialization} · {d.years_of_experience} yrs exp</p>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-300">{d.registration_number}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-300">
                    {d.assigned_camps_count} camps · {d.completed_consultations} visits
                  </td>
                  <td className="px-4 py-3.5"><StatusBadge status={d.verification_status} /></td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      {d.verification_status === 'pending' && (
                        <>
                          <button onClick={() => handleAction(d, 'approve')} className="btn-primary py-1.5 px-2.5 text-xs">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button onClick={() => handleAction(d, 'reject')} className="btn-danger py-1.5 px-2.5 text-xs">
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </>
                      )}
                      {d.verification_status === 'approved' && (
                        <button onClick={() => handleAction(d, 'deactivate')} className="btn-danger py-1.5 px-2.5 text-xs">
                          <Power className="w-3.5 h-3.5" /> Deactivate
                        </button>
                      )}
                      {['deactivated', 'rejected'].includes(d.verification_status) && (
                        <button onClick={() => handleAction(d, 'reactivate')} className="btn-secondary py-1.5 px-2.5 text-xs">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Reactivate
                        </button>
                      )}
                    </div>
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

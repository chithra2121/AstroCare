import { useState, useEffect } from 'react';
import { BarChart3, Printer } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { PageHeader, StatusBadge, AlertBanner, LoadingSpinner } from '../../components/common/UI';

export default function AdminReportsPage() {
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get('/admin/reports');
        setReports(res.data.data);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <LoadingSpinner label="Generating reports..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Health Camp Reports & Audit Trail"
        subtitle="Operational metrics across camps and security audit logs."
        icon={BarChart3}
        actions={
          <button onClick={() => window.print()} className="no-print btn-secondary text-xs">
            <Printer className="w-4 h-4" /> Print Report
          </button>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <div className="card print-area p-6">
        <h2 className="text-base font-semibold text-slate-100 mb-4">Camp Performance Summary</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="text-xs uppercase text-slate-400 border-b border-slate-800">
                <th className="py-2.5 pr-4">Code</th>
                <th className="py-2.5 pr-4">Camp Name</th>
                <th className="py-2.5 pr-4">Date</th>
                <th className="py-2.5 pr-4">Capacity</th>
                <th className="py-2.5 pr-4">Registrations</th>
                <th className="py-2.5 pr-4">Attendance</th>
                <th className="py-2.5 pr-4">Consultations</th>
                <th className="py-2.5 pr-4">Rx Issued</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {(reports?.camp_reports || []).map((c) => (
                <tr key={c.id}>
                  <td className="py-3 pr-4 font-mono text-xs text-teal-300">{c.camp_code}</td>
                  <td className="py-3 pr-4 font-medium text-slate-100">{c.name}</td>
                  <td className="py-3 pr-4 text-slate-300">{String(c.camp_date).split('T')[0]}</td>
                  <td className="py-3 pr-4 text-slate-300">{c.max_capacity}</td>
                  <td className="py-3 pr-4 text-teal-300 font-semibold">{c.total_registrations}</td>
                  <td className="py-3 pr-4 text-sky-300 font-semibold">{c.total_attendance}</td>
                  <td className="py-3 pr-4 text-emerald-300 font-semibold">{c.completed_consultations}</td>
                  <td className="py-3 pr-4 text-slate-200">{c.prescriptions_issued}</td>
                  <td className="py-3"><StatusBadge status={c.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="no-print card p-6">
        <h2 className="text-base font-semibold text-slate-100 mb-4">Security & Activity Audit Log</h2>
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="uppercase text-slate-400 border-b border-slate-800">
                <th className="py-2 pr-4">Timestamp</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Actor</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Entity</th>
                <th className="py-2">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {(reports?.audit_logs || []).map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 pr-4 text-slate-400">{new Date(log.created_at).toLocaleString()}</td>
                  <td className="py-2.5 pr-4 font-mono text-teal-300">{log.action}</td>
                  <td className="py-2.5 pr-4 text-slate-200">{log.actor_name || 'System'}</td>
                  <td className="py-2.5 pr-4 text-slate-400">{log.user_role || '—'}</td>
                  <td className="py-2.5 pr-4 text-slate-300">{log.entity_type}</td>
                  <td className="py-2.5 text-slate-400 font-mono truncate max-w-xs">
                    {log.details ? JSON.stringify(log.details) : '—'}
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

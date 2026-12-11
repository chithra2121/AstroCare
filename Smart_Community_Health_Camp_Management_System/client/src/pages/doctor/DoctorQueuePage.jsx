import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ListOrdered, RefreshCw, Play, Eye } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { PageHeader, StatusBadge, AlertBanner, LoadingSpinner, EmptyState } from '../../components/common/UI';

export default function DoctorQueuePage() {
  const navigate = useNavigate();
  const [queue, setQueue] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadQueue = useCallback(async () => {
    try {
      const res = await api.get('/doctors/queue', { params: { status: filter } });
      setQueue(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadQueue();
    const timer = setInterval(loadQueue, 15000);
    return () => clearInterval(timer);
  }, [loadQueue]);

  const handleStart = async (appointmentId) => {
    try {
      await api.post(`/visits/appointment/${appointmentId}/start`);
      navigate(`/doctor/consultations/${appointmentId}`);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Today's Patient Queue"
        subtitle="Auto-refreshing live queue ordered by camp token number."
        icon={ListOrdered}
        actions={
          <button onClick={loadQueue} className="btn-secondary text-xs">
            <RefreshCw className="w-4 h-4" /> Refresh Queue
          </button>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <div className="flex flex-wrap gap-2 mb-5">
        {[
          { key: 'all', label: 'All' },
          { key: 'waiting', label: 'Waiting' },
          { key: 'In Progress', label: 'In Progress' },
          { key: 'Completed', label: 'Completed' },
          { key: 'Cancelled', label: 'Cancelled' },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              filter === f.key
                ? 'bg-teal-500/15 text-teal-300 border-teal-500/40'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading today's queue..." />
      ) : queue.length === 0 ? (
        <EmptyState
          icon={ListOrdered}
          title="No patients in this queue view"
          description="Try switching the queue filter or wait for camp check-ins."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-xs uppercase text-slate-400 bg-[#091224] border-b border-slate-800">
                  <th className="px-4 py-3">Token</th>
                  <th className="px-4 py-3">Patient ID</th>
                  <th className="px-4 py-3">Patient Name</th>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Check-In</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {queue.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3.5 font-bold text-teal-400 text-base">#{q.token_number}</td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-300">{q.patient_code}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-100">{q.patient_name}</p>
                      <p className="text-xs text-slate-400">{q.reason || 'General checkup'}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-300">{String(q.start_time).slice(0, 5)}</td>
                    <td className="px-4 py-3.5 text-slate-300">{q.department_name}</td>
                    <td className="px-4 py-3.5">
                      <span className={`text-xs font-medium ${q.checked_in ? 'text-emerald-400' : 'text-slate-500'}`}>
                        {q.checked_in ? 'Checked In' : 'Not Checked In'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={q.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {['Confirmed', 'Pending'].includes(q.status) ? (
                        <button onClick={() => handleStart(q.id)} className="btn-primary py-1.5 px-3 text-xs">
                          <Play className="w-3.5 h-3.5" /> Start Consultation
                        </button>
                      ) : q.status === 'In Progress' ? (
                        <button
                          onClick={() => navigate(`/doctor/consultations/${q.id}`)}
                          className="btn-primary py-1.5 px-3 text-xs"
                        >
                          Resume Consultation
                        </button>
                      ) : q.status === 'Completed' ? (
                        <button
                          onClick={() => navigate(`/doctor/consultations/${q.id}`)}
                          className="btn-secondary py-1.5 px-3 text-xs"
                        >
                          <Eye className="w-3.5 h-3.5" /> View Record
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

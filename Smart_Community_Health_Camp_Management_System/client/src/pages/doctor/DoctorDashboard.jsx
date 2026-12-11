import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Stethoscope,
  CalendarDays,
  Users,
  Clock,
  CheckCircle2,
  ListOrdered,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { StatCard, StatusBadge, AlertBanner, LoadingSpinner } from '../../components/common/UI';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get('/doctors/dashboard');
        setData(res.data.data);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <LoadingSpinner label="Loading doctor dashboard..." />;

  const isApproved = data?.verification_status === 'approved';

  return (
    <div className="space-y-6">
      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {/* Header */}
      <div className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-sky-500/30">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-400">Doctor Dashboard</span>
            <StatusBadge status={data?.verification_status || user?.verification_status} />
          </div>
          <h1 className="text-2xl font-bold text-slate-100 mt-1">{user?.full_name}</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {user?.qualification} · {user?.specialization} · Reg: {user?.registration_number}
          </p>
        </div>

        {isApproved && (
          <div className="flex flex-wrap gap-2">
            <Link to="/doctor/availability" className="btn-secondary text-xs">
              <Clock className="w-4 h-4" /> Manage Availability
            </Link>
            <Link to="/doctor/queue" className="btn-primary text-xs">
              <ListOrdered className="w-4 h-4" /> Today's Queue
            </Link>
          </div>
        )}
      </div>

      {!isApproved && (
        <div className="card p-6 border-amber-500/40 bg-amber-500/5 flex items-start gap-4">
          <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-semibold text-amber-200">
              Account Verification Status: {String(data?.verification_status).toUpperCase()}
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              {data?.verification_status === 'pending'
                ? 'Your doctor registration is awaiting administrator verification. Once approved, you can manage camp availability, access patient records, and conduct consultations.'
                : data?.verification_status === 'rejected'
                ? `Your verification request was rejected.${data?.rejection_reason ? ` Reason: ${data.rejection_reason}` : ''}`
                : 'Your doctor account is currently deactivated. Contact the administrator for assistance.'}
            </p>
          </div>
        </div>
      )}

      {isApproved && (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Today's Appointments"
              value={data?.stats?.today_appointments || 0}
              subtitle="Scheduled for today"
              icon={CalendarDays}
              accent="teal"
            />
            <StatCard
              title="Total Scheduled"
              value={data?.stats?.total_scheduled || 0}
              subtitle="Upcoming patients"
              icon={Users}
              accent="blue"
            />
            <StatCard
              title="Pending Consultations"
              value={data?.stats?.pending_consultations || 0}
              subtitle="Awaiting completion"
              icon={Clock}
              accent="amber"
            />
            <StatCard
              title="Completed Consultations"
              value={data?.stats?.completed_consultations || 0}
              subtitle="Total records saved"
              icon={CheckCircle2}
              accent="green"
            />
          </div>

          {/* Today's Queue & Upcoming Appointments */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                  <ListOrdered className="w-5 h-5 text-teal-400" />
                  Today's Patient Queue
                </h2>
                <Link to="/doctor/queue" className="text-xs text-teal-400 hover:text-teal-300">
                  Open Queue
                </Link>
              </div>

              {data?.today_queue?.length > 0 ? (
                <div className="space-y-3">
                  {data.today_queue.slice(0, 6).map((q) => (
                    <div
                      key={q.id}
                      className="rounded-xl bg-[#091224] border border-slate-800 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-lg bg-teal-500/15 border border-teal-500/30 text-teal-300 font-bold text-sm flex items-center justify-center shrink-0">
                          #{q.token_number}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-100 truncate">{q.patient_name}</p>
                          <p className="text-xs text-slate-400 truncate">
                            {q.patient_code} · {String(q.start_time).slice(0, 5)} · {q.camp_name}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge status={q.status} />
                        {['Confirmed', 'In Progress'].includes(q.status) && (
                          <button
                            onClick={() => navigate(`/doctor/consultations/${q.id}`)}
                            className="btn-primary py-1.5 px-2.5 text-xs"
                          >
                            Consult <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center py-8 text-sm text-slate-400">No patients queued for today.</p>
              )}
            </div>

            <div className="card p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                  <Stethoscope className="w-5 h-5 text-sky-400" />
                  Upcoming Appointments
                </h2>
                <Link to="/doctor/schedule" className="text-xs text-teal-400 hover:text-teal-300">
                  View Schedule
                </Link>
              </div>

              {data?.upcoming_appointments?.length > 0 ? (
                <div className="space-y-3">
                  {data.upcoming_appointments.slice(0, 6).map((apt) => (
                    <div
                      key={apt.id}
                      className="rounded-xl bg-[#091224] border border-slate-800 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-100">
                          {apt.patient_name} <span className="text-xs text-slate-400">({apt.patient_code})</span>
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {String(apt.appointment_date).split('T')[0]} · {String(apt.start_time).slice(0, 5)} ·{' '}
                          {apt.camp_name}
                        </p>
                      </div>
                      <StatusBadge status={apt.status} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center py-8 text-sm text-slate-400">No upcoming appointments.</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

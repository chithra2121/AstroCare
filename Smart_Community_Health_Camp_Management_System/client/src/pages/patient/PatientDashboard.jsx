import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  UserRound,
  CalendarDays,
  Hospital,
  FileHeart,
  Pill,
  Bell,
  ArrowRight,
  Clock,
  MapPin,
} from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { StatCard, StatusBadge, AlertBanner, LoadingSpinner } from '../../components/common/UI';

export default function PatientDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get('/patients/dashboard');
        setData(res.data.data);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <LoadingSpinner label="Loading patient dashboard..." />;

  const nextApt = data?.upcoming_appointments?.[0] || null;

  return (
    <div className="space-y-6">
      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {/* Welcome & Permanent Patient ID Banner */}
      <div className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-teal-500/30">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-400">Patient Dashboard</p>
          <h1 className="text-2xl font-bold text-slate-100 mt-1">
            Welcome back, {user?.full_name}
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Use your permanent Patient ID across all community health camps and consultations.
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-2">
          <div className="px-4 py-2.5 rounded-xl bg-teal-500/10 border border-teal-500/30 text-right">
            <p className="text-[11px] uppercase tracking-wider text-teal-300">Permanent Patient ID</p>
            <p className="text-lg font-bold text-teal-200 tracking-wide">
              {data?.patient?.patient_code || user?.patient_code}
            </p>
          </div>
          <Link to="/patient/camps" className="btn-primary text-xs py-2">
            Explore Health Camps <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Upcoming Appointments"
          value={data?.upcoming_appointments?.length || 0}
          subtitle={nextApt ? `Next: Token #${nextApt.token_number}` : 'No upcoming booking'}
          icon={CalendarDays}
          accent="teal"
        />
        <StatCard
          title="Registered Camps"
          value={data?.registered_camps?.length || 0}
          subtitle="Total camps joined"
          icon={Hospital}
          accent="blue"
        />
        <StatCard
          title="Previous Visits"
          value={data?.previous_visits?.length || 0}
          subtitle="Completed consultations"
          icon={FileHeart}
          accent="green"
        />
        <StatCard
          title="Notifications"
          value={data?.unread_notifications || 0}
          subtitle="Unread updates"
          icon={Bell}
          accent="amber"
        />
      </div>

      {/* Next Appointment & Recent Prescriptions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-teal-400" />
              Upcoming Appointment
            </h2>
            <Link to="/patient/appointments" className="text-xs text-teal-400 hover:text-teal-300">
              View all
            </Link>
          </div>

          {nextApt ? (
            <div className="rounded-xl bg-[#091224] border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-teal-300">{nextApt.appointment_code}</span>
                <StatusBadge status={nextApt.status} />
              </div>
              <div>
                <h3 className="font-semibold text-slate-100">{nextApt.camp_name}</h3>
                <p className="text-xs text-slate-400 flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5" /> {nextApt.camp_location}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800 text-xs">
                <div>
                  <p className="text-slate-400">Doctor & Dept</p>
                  <p className="text-slate-200 font-medium mt-0.5">{nextApt.doctor_name}</p>
                  <p className="text-slate-400">{nextApt.department_name}</p>
                </div>
                <div>
                  <p className="text-slate-400">Date, Time & Token</p>
                  <p className="text-slate-200 font-medium mt-0.5 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-teal-400" />
                    {String(nextApt.appointment_date).split('T')[0]} · {String(nextApt.start_time).slice(0, 5)}
                  </p>
                  <p className="text-teal-300 font-semibold mt-0.5">Token #{nextApt.token_number}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-slate-400 text-sm">
              No upcoming appointments.{' '}
              <Link to="/patient/camps" className="text-teal-400 hover:underline">
                Browse open health camps
              </Link>
              .
            </div>
          )}
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              <Pill className="w-5 h-5 text-sky-400" />
              Recent Prescriptions
            </h2>
            <Link to="/patient/prescriptions" className="text-xs text-teal-400 hover:text-teal-300">
              View all
            </Link>
          </div>

          {data?.recent_prescriptions?.length > 0 ? (
            <div className="space-y-3">
              {data.recent_prescriptions.map((rx) => (
                <div key={rx.id} className="rounded-xl bg-[#091224] border border-slate-800 p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-100">
                      {rx.prescription_code} · {rx.doctor_name}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {rx.camp_name} · {rx.item_count} medicine{rx.item_count === 1 ? '' : 's'}
                    </p>
                  </div>
                  <StatusBadge status={rx.status} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center py-8 text-slate-400 text-sm">No prescriptions issued yet.</p>
          )}
        </div>
      </div>

      {/* Recent Previous Visits */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
            <UserRound className="w-5 h-5 text-emerald-400" />
            Recent Visits Summary
          </h2>
          <Link to="/patient/visits" className="text-xs text-teal-400 hover:text-teal-300">
            Full visit history
          </Link>
        </div>

        {data?.previous_visits?.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-xs uppercase text-slate-400 border-b border-slate-800">
                  <th className="py-2.5 pr-4">Visit ID</th>
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Camp</th>
                  <th className="py-2.5 pr-4">Doctor</th>
                  <th className="py-2.5 pr-4">Diagnosis</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {data.previous_visits.map((v) => (
                  <tr key={v.id}>
                    <td className="py-3 pr-4 font-mono text-xs text-teal-300">{v.visit_code}</td>
                    <td className="py-3 pr-4 text-slate-300">{new Date(v.visit_date).toLocaleDateString()}</td>
                    <td className="py-3 pr-4 text-slate-200">{v.camp_name}</td>
                    <td className="py-3 pr-4 text-slate-300">{v.doctor_name}</td>
                    <td className="py-3 pr-4 text-slate-300">{v.primary_diagnosis || 'Recorded'}</td>
                    <td className="py-3"><StatusBadge status={v.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-slate-400 text-sm text-center py-6">No consultation visits recorded yet.</p>
        )}
      </div>
    </div>
  );
}

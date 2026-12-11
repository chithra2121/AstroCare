import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  Hospital,
  UserPlus,
  ListOrdered,
  Pill,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { StatCard, StatusBadge, AlertBanner, LoadingSpinner } from '../../components/common/UI';

export default function StaffDashboard() {
  const { user } = useAuth();
  const [camps, setCamps] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [pendingRx, setPendingRx] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const [campsRes, aptsRes, rxRes] = await Promise.all([
          api.get('/camps'),
          api.get('/appointments'),
          api.get('/visits/prescriptions/queue'),
        ]);
        setCamps(campsRes.data.data || []);
        setAppointments(aptsRes.data.data || []);
        setPendingRx(rxRes.data.data || []);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <LoadingSpinner label="Loading camp staff dashboard..." />;

  const activeCamps = camps.filter((c) => ['Ongoing', 'Upcoming'].includes(c.status));
  const waitingCheckIn = appointments.filter((a) => !a.checked_in && ['Confirmed', 'Pending'].includes(a.status));
  const unfulfilledRx = pendingRx.filter((r) => r.status !== 'Dispensed');

  return (
    <div className="space-y-6">
      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <div className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-amber-500/30">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">Camp Staff Operations</p>
          <h1 className="text-2xl font-bold text-slate-100 mt-1">{user?.full_name}</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {user?.designation || 'Camp Coordinator'} · {user?.staff_code}
            {user?.assigned_camp_name ? ` · Assigned: ${user.assigned_camp_name}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/staff/register-patient" className="btn-secondary text-xs">
            <UserPlus className="w-4 h-4" /> Register Walk-In
          </Link>
          <Link to="/staff/medicine-issuance" className="btn-primary text-xs">
            <Pill className="w-4 h-4" /> Issue Medicine
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Active & Upcoming Camps" value={activeCamps.length} icon={Hospital} accent="teal" />
        <StatCard title="Awaiting Check-In" value={waitingCheckIn.length} icon={CheckCircle2} accent="amber" />
        <StatCard title="Total Appointments" value={appointments.length} icon={ListOrdered} accent="blue" />
        <StatCard title="Prescriptions to Dispense" value={unfulfilledRx.length} icon={Pill} accent="green" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-teal-400" />
              Active Health Camps
            </h2>
            <Link to="/staff/camps" className="text-xs text-teal-400 hover:text-teal-300">
              Manage Camps
            </Link>
          </div>
          <div className="space-y-3">
            {activeCamps.slice(0, 4).map((c) => (
              <div key={c.id} className="rounded-xl bg-[#091224] border border-slate-800 p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-100">{c.name}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {String(c.camp_date).split('T')[0]} · Registrations: {c.total_registrations}/{c.max_capacity}
                  </p>
                </div>
                <StatusBadge status={c.status} />
              </div>
            ))}
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              <Pill className="w-5 h-5 text-emerald-400" />
              Pending Pharmacy Prescriptions
            </h2>
            <Link to="/staff/medicine-issuance" className="text-xs text-teal-400 hover:text-teal-300 flex items-center gap-1">
              Dispense <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {unfulfilledRx.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">All issued prescriptions have been dispensed.</p>
          ) : (
            <div className="space-y-3">
              {unfulfilledRx.slice(0, 5).map((rx) => (
                <div key={rx.id} className="rounded-xl bg-[#091224] border border-slate-800 p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-100">
                      {rx.prescription_code} · {rx.patient_name}
                    </p>
                    <p className="text-xs text-slate-400">
                      {rx.patient_code} · {rx.items?.length || 0} item(s)
                    </p>
                  </div>
                  <StatusBadge status={rx.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

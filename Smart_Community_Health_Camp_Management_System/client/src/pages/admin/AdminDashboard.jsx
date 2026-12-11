import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  UserRound,
  Stethoscope,
  Hospital,
  CalendarDays,
  CheckCircle2,
  AlertTriangle,
  Pill,
  Users,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from 'recharts';
import api, { getErrorMessage } from '../../services/api';
import { StatCard, AlertBanner, LoadingSpinner } from '../../components/common/UI';

const PIE_COLORS = ['#14b8a6', '#10b981', '#38bdf8', '#f59e0b', '#f43f5e', '#94a3b8'];

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get('/admin/dashboard');
        setData(res.data.data);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <LoadingSpinner label="Loading analytics from PostgreSQL..." />;

  const k = data?.kpis || {};
  const charts = data?.charts || {};

  return (
    <div className="space-y-6">
      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {/* Header */}
      <div className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-emerald-500/30">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Administrator Overview
            </p>
            <h1 className="text-2xl font-bold text-slate-100">System Analytics & Operations</h1>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {k.pending_doctors > 0 && (
            <Link to="/admin/doctors" className="btn-secondary text-xs border-amber-500/40 text-amber-300">
              {k.pending_doctors} Pending Doctor Verification
            </Link>
          )}
          <Link to="/admin/camps" className="btn-primary text-xs">
            Manage Health Camps
          </Link>
        </div>
      </div>

      {/* 8 Required Dashboard KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Registered Patients"
          value={k.total_patients ?? 0}
          icon={UserRound}
          accent="teal"
        />
        <StatCard
          title="Total Doctors"
          value={k.total_doctors ?? 0}
          subtitle={`${k.approved_doctors ?? 0} approved · ${k.pending_doctors ?? 0} pending`}
          icon={Stethoscope}
          accent="blue"
        />
        <StatCard
          title="Upcoming Health Camps"
          value={k.upcoming_camps ?? 0}
          icon={Hospital}
          accent="teal"
        />
        <StatCard
          title="Today's Appointments"
          value={k.today_appointments ?? 0}
          icon={CalendarDays}
          accent="blue"
        />
        <StatCard
          title="Completed Consultations"
          value={k.completed_consultations ?? 0}
          icon={CheckCircle2}
          accent="green"
        />
        <StatCard
          title="Low-Stock Medicines"
          value={k.low_stock_medicines ?? 0}
          icon={Pill}
          accent="amber"
        />
        <StatCard
          title="Medicines Nearing Expiry"
          value={k.near_expiry_medicines ?? 0}
          icon={AlertTriangle}
          accent="red"
        />
        <StatCard
          title="Total Camp Registrations"
          value={k.total_camp_registrations ?? 0}
          icon={Users}
          accent="green"
        />
      </div>

      {/* Recharts Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Camp Attendance & Capacity */}
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-slate-100 mb-4">
            Health Camp Registrations vs Attendance & Capacity
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.camp_attendance || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f1c34', borderColor: '#1e293b', color: '#f1f5f9' }}
                />
                <Legend />
                <Bar dataKey="capacity" name="Capacity" fill="#334155" radius={[4, 4, 0, 0]} />
                <Bar dataKey="registrations" name="Registrations" fill="#14b8a6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="attendance" name="Attendance" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Appointment Status Breakdown */}
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-slate-100 mb-4">Appointment Status Distribution</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.appointment_statuses || []}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label
                >
                  {(charts.appointment_statuses || []).map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f1c34', borderColor: '#1e293b', color: '#f1f5f9' }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Consultation Completion by Department */}
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-slate-100 mb-4">
            Consultation Completion by Department
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.consultation_completion || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="department" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f1c34', borderColor: '#1e293b', color: '#f1f5f9' }}
                />
                <Legend />
                <Bar dataKey="completed" name="Completed" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="in_progress" name="In Progress" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Medicine Stock Statistics */}
        <div className="card p-5">
          <h2 className="text-sm font-semibold text-slate-100 mb-4">
            Medicine Stock Levels vs Minimum Threshold
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.medicine_stock || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f1c34', borderColor: '#1e293b', color: '#f1f5f9' }}
                />
                <Legend />
                <Bar dataKey="available" name="Available Stock" fill="#14b8a6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="min_level" name="Min Threshold" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Patient Registration Statistics */}
        <div className="card p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-100 mb-4">Patient Registration Trend</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.patient_registrations || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f1c34', borderColor: '#1e293b', color: '#f1f5f9' }}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="count"
                  name="Registered Patients"
                  stroke="#14b8a6"
                  fill="#14b8a6"
                  fillOpacity={0.2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent System Activity */}
      <div className="card p-6">
        <h2 className="text-base font-semibold text-slate-100 mb-4">Recent System Activity</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="uppercase text-slate-400 border-b border-slate-800">
                <th className="py-2 pr-4">Time</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Actor</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {(data?.recent_activity || []).map((act) => (
                <tr key={act.id}>
                  <td className="py-2.5 pr-4 text-slate-400">{new Date(act.created_at).toLocaleString()}</td>
                  <td className="py-2.5 pr-4 font-mono text-teal-300">{act.action}</td>
                  <td className="py-2.5 pr-4 text-slate-200">{act.actor_name || 'System'}</td>
                  <td className="py-2.5 pr-4 text-slate-400">{act.user_role || '—'}</td>
                  <td className="py-2.5 text-slate-300">{act.entity_type}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

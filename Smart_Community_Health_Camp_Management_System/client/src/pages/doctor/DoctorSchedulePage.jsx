import { useState, useEffect } from 'react';
import { CalendarDays, MapPin, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../../services/api';
import { PageHeader, StatusBadge, AlertBanner, LoadingSpinner, EmptyState } from '../../components/common/UI';

export default function DoctorSchedulePage() {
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

  if (loading) return <LoadingSpinner label="Loading your camp schedule..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Schedule"
        subtitle="Assigned health camps and upcoming scheduled patient appointments."
        icon={CalendarDays}
      />
      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {/* Assigned Camps */}
      <div className="card p-6">
        <h2 className="text-base font-semibold text-slate-100 mb-4">Assigned Health Camps</h2>
        {data?.assigned_camps?.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.assigned_camps.map((c) => (
              <div key={c.id} className="rounded-xl bg-[#091224] border border-slate-800 p-4 flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-mono text-teal-400">{c.camp_code}</span>
                  <h3 className="font-semibold text-slate-100 mt-0.5">{c.name}</h3>
                  <p className="text-xs text-slate-400 flex items-center gap-1 mt-1">
                    <MapPin className="w-3.5 h-3.5" /> {c.location}
                  </p>
                  <p className="text-xs text-slate-300 mt-1">
                    {String(c.camp_date).split('T')[0]} · {String(c.start_time).slice(0, 5)} – {String(c.end_time).slice(0, 5)} ·{' '}
                    <span className="text-sky-300">{c.department_name}</span>
                  </p>
                </div>
                <StatusBadge status={c.status} />
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400">You have not been assigned to any health camps yet.</p>
        )}
      </div>

      {/* Upcoming Appointments */}
      <div className="card p-6">
        <h2 className="text-base font-semibold text-slate-100 mb-4">Upcoming Appointments</h2>
        {data?.upcoming_appointments?.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-xs uppercase text-slate-400 border-b border-slate-800">
                  <th className="py-2.5 pr-4">Token</th>
                  <th className="py-2.5 pr-4">Patient</th>
                  <th className="py-2.5 pr-4">Camp</th>
                  <th className="py-2.5 pr-4">Date & Time</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {data.upcoming_appointments.map((apt) => (
                  <tr key={apt.id}>
                    <td className="py-3 pr-4 font-bold text-teal-400">#{apt.token_number}</td>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-100">{apt.patient_name}</p>
                      <p className="text-xs text-slate-400">{apt.patient_code}</p>
                    </td>
                    <td className="py-3 pr-4 text-slate-300">{apt.camp_name}</td>
                    <td className="py-3 pr-4 text-slate-300">
                      {String(apt.appointment_date).split('T')[0]} · {String(apt.start_time).slice(0, 5)}
                    </td>
                    <td className="py-3 pr-4"><StatusBadge status={apt.status} /></td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => navigate(`/doctor/consultations/${apt.id}`)}
                        className="btn-primary py-1.5 px-3 text-xs"
                      >
                        Open <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={CalendarDays} title="No upcoming appointments" description="Upcoming scheduled consultations will appear here." />
        )}
      </div>
    </div>
  );
}

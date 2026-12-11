import { useState, useEffect, useCallback } from 'react';
import { ListOrdered, CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import {
  PageHeader,
  StatusBadge,
  AlertBanner,
  LoadingSpinner,
  EmptyState,
  Modal,
} from '../../components/common/UI';

export default function QueueMonitoringPage({ mode = 'queue' }) {
  const [appointments, setAppointments] = useState([]);
  const [camps, setCamps] = useState([]);
  const [campId, setCampId] = useState('');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Reschedule modal
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selectedSlotId, setSelectedSlotId] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [aptsRes, campsRes] = await Promise.all([
        api.get('/appointments', { params: { campId, status, search } }),
        api.get('/camps'),
      ]);
      setAppointments(aptsRes.data.data || []);
      setCamps(campsRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [campId, status, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCheckIn = async (apt) => {
    setError('');
    setSuccess('');
    try {
      await api.post(`/camps/${apt.camp_id}/check-in`, { appointment_id: apt.id });
      setSuccess(`Patient ${apt.patient_name} (Token #${apt.token_number}) checked in.`);
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleCancel = async (apt) => {
    if (!window.confirm(`Cancel appointment ${apt.appointment_code}?`)) return;
    try {
      await api.patch(`/appointments/${apt.id}/status`, { status: 'Cancelled', reason: 'Cancelled by staff/admin' });
      setSuccess(`Appointment ${apt.appointment_code} cancelled.`);
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const openReschedule = async (apt) => {
    setRescheduleTarget(apt);
    setSelectedSlotId('');
    try {
      const res = await api.get(`/doctors/${apt.doctor_id}/slots`, { params: { campId: apt.camp_id } });
      setSlots(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
      setRescheduleTarget(null);
    }
  };

  const confirmReschedule = async () => {
    try {
      const res = await api.post(`/appointments/${rescheduleTarget.id}/reschedule`, {
        new_slot_id: selectedSlotId,
        reason: 'Staff assisted reschedule',
      });
      setSuccess(res.data.message);
      setRescheduleTarget(null);
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const title =
    mode === 'attendance'
      ? 'Camp Attendance & Check-In'
      : mode === 'appointments'
      ? 'All Appointments'
      : 'Patient Queue Monitoring';

  return (
    <div>
      <PageHeader
        title={title}
        subtitle="Verify patient arrivals, monitor camp tokens, and manage waiting queues."
        icon={ListOrdered}
        actions={
          <button onClick={loadData} className="btn-secondary text-xs">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="card p-4 mb-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          className="input-field"
          placeholder="Search patient, code, or doctor..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input-field" value={campId} onChange={(e) => setCampId(e.target.value)}>
          <option value="">All Health Camps</option>
          {camps.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({String(c.camp_date).split('T')[0]})
            </option>
          ))}
        </select>
        <select className="input-field" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="Confirmed">Confirmed</option>
          <option value="Pending">Pending</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading queue..." />
      ) : appointments.length === 0 ? (
        <EmptyState icon={ListOrdered} title="No matching appointments" description="Adjust filters or register patients for a camp." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-xs uppercase text-slate-400 bg-[#091224] border-b border-slate-800">
                  <th className="px-4 py-3">Token</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Camp & Date</th>
                  <th className="px-4 py-3">Doctor & Dept</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Check-In</th>
                  <th className="px-4 py-3 text-right">Operations</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {appointments.map((apt) => (
                  <tr key={apt.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3.5 font-bold text-teal-400">#{apt.token_number}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-100">{apt.patient_name}</p>
                      <p className="text-xs text-slate-400">
                        {apt.patient_code} · {apt.appointment_code}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-300">
                      <p className="text-sm text-slate-200">{apt.camp_name}</p>
                      <p>{String(apt.appointment_date).split('T')[0]} · {String(apt.start_time).slice(0, 5)}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p className="text-sm text-slate-200">{apt.doctor_name}</p>
                      <p className="text-slate-400">{apt.department_name}</p>
                    </td>
                    <td className="px-4 py-3.5"><StatusBadge status={apt.status} /></td>
                    <td className="px-4 py-3.5">
                      {apt.checked_in ? (
                        <span className="text-xs font-semibold text-emerald-400">Checked In</span>
                      ) : (
                        <span className="text-xs text-slate-500">Waiting</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {!apt.checked_in && ['Pending', 'Confirmed'].includes(apt.status) && (
                          <button onClick={() => handleCheckIn(apt)} className="btn-primary py-1 px-2.5 text-xs">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Check In
                          </button>
                        )}
                        {['Pending', 'Confirmed'].includes(apt.status) && (
                          <>
                            <button onClick={() => openReschedule(apt)} className="btn-secondary py-1 px-2.5 text-xs">
                              Reschedule
                            </button>
                            <button onClick={() => handleCancel(apt)} className="btn-danger py-1 px-2 text-xs">
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title={`Reschedule ${rescheduleTarget?.appointment_code || ''}`}
      >
        {slots.length === 0 ? (
          <p className="text-sm text-amber-300">No alternative slots available.</p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto">
              {slots.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelectedSlotId(s.id)}
                  className={`p-3 rounded-lg border text-left ${
                    selectedSlotId === s.id
                      ? 'border-teal-500 bg-teal-500/15'
                      : 'border-slate-800 bg-[#091224]'
                  }`}
                >
                  <p className="text-xs text-slate-400">{String(s.slot_date).split('T')[0]}</p>
                  <p className="text-sm font-semibold text-teal-300">{String(s.start_time).slice(0, 5)}</p>
                </button>
              ))}
            </div>
            <button disabled={!selectedSlotId} onClick={confirmReschedule} className="btn-primary w-full">
              Confirm Reschedule
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}

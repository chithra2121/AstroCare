import { useState, useEffect } from 'react';
import { CalendarDays, XCircle, RefreshCw } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import {
  PageHeader,
  StatusBadge,
  AlertBanner,
  LoadingSpinner,
  EmptyState,
  Modal,
} from '../../components/common/UI';

export default function PatientAppointmentsPage() {
  const [appointments, setAppointments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Reschedule modal
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAppointments = async () => {
    try {
      const res = await api.get('/appointments/my');
      setAppointments(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAppointments();
  }, []);

  const handleCancel = async (apt) => {
    if (!window.confirm(`Cancel appointment ${apt.appointment_code}?`)) return;
    setError('');
    setSuccess('');
    try {
      await api.patch(`/appointments/${apt.id}/status`, {
        status: 'Cancelled',
        reason: 'Cancelled by patient',
      });
      setSuccess(`Appointment ${apt.appointment_code} has been cancelled.`);
      loadAppointments();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const openReschedule = async (apt) => {
    setRescheduleTarget(apt);
    setSelectedSlotId('');
    setSlotsLoading(true);
    try {
      const res = await api.get(`/doctors/${apt.doctor_id}/slots`, {
        params: { campId: apt.camp_id },
      });
      setSlots(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
      setRescheduleTarget(null);
    } finally {
      setSlotsLoading(false);
    }
  };

  const confirmReschedule = async () => {
    if (!selectedSlotId) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await api.post(`/appointments/${rescheduleTarget.id}/reschedule`, {
        new_slot_id: selectedSlotId,
        reason: 'Patient requested reschedule',
      });
      setSuccess(res.data.message);
      setRescheduleTarget(null);
      loadAppointments();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const filtered =
    statusFilter === 'all'
      ? appointments
      : appointments.filter((a) => a.status === statusFilter);

  if (loading) return <LoadingSpinner label="Loading your appointments..." />;

  return (
    <div>
      <PageHeader
        title="My Appointments"
        subtitle="View your bookings, camp token numbers, or manage upcoming visits."
        icon={CalendarDays}
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="flex flex-wrap gap-2 mb-5">
        {['all', 'Pending', 'Confirmed', 'In Progress', 'Completed', 'Cancelled', 'Rejected'].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              statusFilter === st
                ? 'bg-teal-500/15 text-teal-300 border-teal-500/40'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            {st === 'all' ? 'All' : st}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No appointments found"
          description="Explore open health camps to book your first consultation slot."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-xs uppercase text-slate-400 bg-[#091224] border-b border-slate-800">
                  <th className="px-4 py-3">Appointment ID</th>
                  <th className="px-4 py-3">Health Camp</th>
                  <th className="px-4 py-3">Doctor & Dept</th>
                  <th className="px-4 py-3">Date & Time</th>
                  <th className="px-4 py-3">Token</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((apt) => (
                  <tr key={apt.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3.5 font-mono text-xs text-teal-300">{apt.appointment_code}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-100">{apt.camp_name}</p>
                      <p className="text-xs text-slate-400">{apt.camp_location}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-slate-200">{apt.doctor_name}</p>
                      <p className="text-xs text-slate-400">{apt.department_name}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-300">
                      <p>{String(apt.appointment_date).split('T')[0]}</p>
                      <p className="text-xs text-slate-400">
                        {String(apt.start_time).slice(0, 5)} – {String(apt.end_time).slice(0, 5)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-bold text-teal-400">#{apt.token_number}</td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={apt.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {['Pending', 'Confirmed'].includes(apt.status) ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => openReschedule(apt)}
                            className="btn-secondary py-1.5 px-2.5 text-xs"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Reschedule
                          </button>
                          <button
                            onClick={() => handleCancel(apt)}
                            className="btn-danger py-1.5 px-2.5 text-xs"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Cancel
                          </button>
                        </div>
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

      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title={`Reschedule ${rescheduleTarget?.appointment_code || ''}`}
      >
        {slotsLoading ? (
          <LoadingSpinner label="Loading available slots..." />
        ) : slots.length === 0 ? (
          <p className="text-sm text-amber-300">No alternative slots are currently available for this doctor/camp.</p>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-300">
              Select a new available slot with <strong>{rescheduleTarget?.doctor_name}</strong>:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto">
              {slots.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelectedSlotId(s.id)}
                  className={`p-3 rounded-lg border text-left ${
                    selectedSlotId === s.id
                      ? 'border-teal-500 bg-teal-500/15'
                      : 'border-slate-800 bg-[#091224] hover:border-slate-600'
                  }`}
                >
                  <p className="text-xs text-slate-400">{String(s.slot_date).split('T')[0]}</p>
                  <p className="text-sm font-semibold text-teal-300">{String(s.start_time).slice(0, 5)}</p>
                </button>
              ))}
            </div>
            <button
              disabled={!selectedSlotId || submitting}
              onClick={confirmReschedule}
              className="btn-primary w-full"
            >
              {submitting ? 'Rescheduling...' : 'Confirm Reschedule'}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}

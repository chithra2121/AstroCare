import { useState, useEffect } from 'react';
import { Clock, Plus, Trash2, CalendarDays } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { PageHeader, AlertBanner, LoadingSpinner, EmptyState } from '../../components/common/UI';

export default function DoctorAvailabilityPage() {
  const [availabilities, setAvailabilities] = useState([]);
  const [camps, setCamps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    camp_id: '',
    available_date: '',
    start_time: '09:00',
    end_time: '13:00',
    slot_duration_minutes: 15,
    break_start_time: '',
    break_end_time: '',
  });

  const loadData = async () => {
    try {
      const [avRes, dashRes] = await Promise.all([
        api.get('/doctors/availability'),
        api.get('/doctors/dashboard'),
      ]);
      setAvailabilities(avRes.data.data || []);
      setCamps(dashRes.data.data.assigned_camps || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCampChange = (campId) => {
    const camp = camps.find((c) => c.id === campId);
    setForm((prev) => ({
      ...prev,
      camp_id: campId,
      available_date: camp ? String(camp.camp_date).split('T')[0] : prev.available_date,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await api.post('/doctors/availability', {
        ...form,
        break_start_time: form.break_start_time || null,
        break_end_time: form.break_end_time || null,
      });
      setSuccess(res.data.message);
      setForm({
        camp_id: '',
        available_date: '',
        start_time: '09:00',
        end_time: '13:00',
        slot_duration_minutes: 15,
        break_start_time: '',
        break_end_time: '',
      });
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this availability schedule and its unbooked slots?')) return;
    setError('');
    setSuccess('');
    try {
      await api.delete(`/doctors/availability/${id}`);
      setSuccess('Availability removed.');
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading availability..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Availability"
        subtitle="Configure camp dates, consultation hours, breaks, and auto-generate appointment slots."
        icon={Clock}
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      {/* Add Availability Form */}
      <form onSubmit={handleSubmit} className="card p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
          <Plus className="w-4 h-4 text-teal-400" />
          Add Availability Schedule
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Assigned Health Camp *</label>
            <select
              className="input-field"
              value={form.camp_id}
              onChange={(e) => handleCampChange(e.target.value)}
              required
            >
              <option value="">Select camp</option>
              {camps.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({String(c.camp_date).split('T')[0]})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Available Date *</label>
            <input
              type="date"
              className="input-field"
              value={form.available_date}
              onChange={(e) => setForm({ ...form, available_date: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Slot Duration (Minutes) *</label>
            <select
              className="input-field"
              value={form.slot_duration_minutes}
              onChange={(e) => setForm({ ...form, slot_duration_minutes: Number(e.target.value) })}
            >
              <option value={10}>10 mins</option>
              <option value={15}>15 mins</option>
              <option value={20}>20 mins</option>
              <option value={30}>30 mins</option>
              <option value={45}>45 mins</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Start Time *</label>
            <input
              type="time"
              className="input-field"
              value={form.start_time}
              onChange={(e) => setForm({ ...form, start_time: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">End Time *</label>
            <input
              type="time"
              className="input-field"
              value={form.end_time}
              onChange={(e) => setForm({ ...form, end_time: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Break Start</label>
              <input
                type="time"
                className="input-field"
                value={form.break_start_time}
                onChange={(e) => setForm({ ...form, break_start_time: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Break End</label>
              <input
                type="time"
                className="input-field"
                value={form.break_end_time}
                onChange={(e) => setForm({ ...form, break_end_time: e.target.value })}
              />
            </div>
          </div>
        </div>

        <button type="submit" disabled={submitting} className="btn-primary">
          <Plus className="w-4 h-4" />
          {submitting ? 'Generating Slots...' : 'Save Availability & Generate Slots'}
        </button>
      </form>

      {/* Existing Schedules */}
      {availabilities.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No availability configured"
          description="Add your availability for an assigned health camp so patients can book slots."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-xs uppercase text-slate-400 bg-[#091224] border-b border-slate-800">
                  <th className="px-4 py-3">Health Camp</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Hours</th>
                  <th className="px-4 py-3">Break</th>
                  <th className="px-4 py-3">Slot Length</th>
                  <th className="px-4 py-3">Slots (Avail / Total)</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {availabilities.map((av) => (
                  <tr key={av.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-100">{av.camp_name}</p>
                      <p className="text-xs text-slate-400">{av.camp_location}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-300">{String(av.available_date).split('T')[0]}</td>
                    <td className="px-4 py-3.5 text-slate-300">
                      {String(av.start_time).slice(0, 5)} – {String(av.end_time).slice(0, 5)}
                    </td>
                    <td className="px-4 py-3.5 text-slate-400">
                      {av.break_start_time
                        ? `${String(av.break_start_time).slice(0, 5)} – ${String(av.break_end_time).slice(0, 5)}`
                        : 'None'}
                    </td>
                    <td className="px-4 py-3.5 text-slate-300">{av.slot_duration_minutes} min</td>
                    <td className="px-4 py-3.5">
                      <span className="text-teal-300 font-semibold">{av.available_slots}</span>
                      <span className="text-slate-400"> / {av.total_slots} ({av.booked_slots} booked)</span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        onClick={() => handleDelete(av.id)}
                        disabled={av.booked_slots > 0}
                        title={av.booked_slots > 0 ? 'Cannot remove while slots are booked' : 'Delete availability'}
                        className="btn-danger py-1.5 px-2.5 text-xs"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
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

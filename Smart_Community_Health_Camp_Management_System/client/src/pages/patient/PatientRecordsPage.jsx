import { useState, useEffect } from 'react';
import { FileHeart, History, Pill, Printer, Eye } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  PageHeader,
  StatusBadge,
  AlertBanner,
  LoadingSpinner,
  EmptyState,
  Modal,
} from '../../components/common/UI';

export default function PatientRecordsPage({ mode = 'records' }) {
  const { user } = useAuth();
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedVisit, setSelectedVisit] = useState(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get('/visits/my');
        setVisits(res.data.data || []);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const metaMap = {
    records: {
      title: 'My Digital Health Records',
      subtitle: `Permanent Patient ID: ${user?.patient_code || ''} · Read-only verified medical history.`,
      icon: FileHeart,
    },
    visits: {
      title: 'Previous Visits',
      subtitle: 'Chronological consultation history across all community health camps.',
      icon: History,
    },
    prescriptions: {
      title: 'My Prescriptions',
      subtitle: 'View and print doctor-issued prescriptions.',
      icon: Pill,
    },
  };
  const meta = metaMap[mode] || metaMap.records;

  const filteredVisits =
    mode === 'prescriptions' ? visits.filter((v) => v.prescription_id) : visits;

  if (loading) return <LoadingSpinner label="Loading medical records..." />;

  return (
    <div>
      <PageHeader
        title={meta.title}
        subtitle={meta.subtitle}
        icon={meta.icon}
        actions={
          filteredVisits.length > 0 && (
            <button onClick={() => window.print()} className="no-print btn-secondary">
              <Printer className="w-4 h-4" /> Print Records
            </button>
          )
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {filteredVisits.length === 0 ? (
        <EmptyState
          icon={meta.icon}
          title={mode === 'prescriptions' ? 'No prescriptions found' : 'No consultation records yet'}
          description="Your digital health records and prescriptions will appear here once a doctor completes your consultation."
        />
      ) : (
        <div className="space-y-4">
          {filteredVisits.map((v) => (
            <div key={v.id} className="card print-area p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-teal-400">{v.visit_code}</span>
                    {v.prescription_code && (
                      <span className="font-mono text-xs text-sky-400">· {v.prescription_code}</span>
                    )}
                    <StatusBadge status={v.status} />
                  </div>
                  <h3 className="text-lg font-bold text-slate-100 mt-1">
                    {v.camp_name} — {v.department_name}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Visit Date: {new Date(v.visit_date).toLocaleString()} · Consulting Doctor: {v.doctor_name} (
                    {v.specialization})
                  </p>
                </div>
                <button
                  onClick={() => setSelectedVisit(v)}
                  className="no-print btn-secondary text-xs py-2 shrink-0"
                >
                  <Eye className="w-4 h-4" /> Full Consultation View
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div className="rounded-xl bg-[#091224] border border-slate-800 p-4">
                  <p className="text-xs uppercase tracking-wider text-slate-400 mb-1.5">Symptoms & Diagnosis</p>
                  <p className="text-slate-200 font-medium">{v.primary_diagnosis || 'Pending diagnosis'}</p>
                  {v.symptoms && <p className="text-xs text-slate-400 mt-1.5">Symptoms: {v.symptoms}</p>}
                  {v.doctor_notes && <p className="text-xs text-slate-400 mt-1">Notes: {v.doctor_notes}</p>}
                </div>

                <div className="rounded-xl bg-[#091224] border border-slate-800 p-4">
                  <p className="text-xs uppercase tracking-wider text-slate-400 mb-1.5">Vital Signs</p>
                  <div className="grid grid-cols-2 gap-y-1 text-xs text-slate-300">
                    <span>BP: {v.blood_pressure || '—'}</span>
                    <span>Pulse: {v.pulse_bpm ? `${v.pulse_bpm} bpm` : '—'}</span>
                    <span>Temp: {v.temperature_f ? `${v.temperature_f} °F` : '—'}</span>
                    <span>SpO2: {v.oxygen_saturation ? `${v.oxygen_saturation}%` : '—'}</span>
                    <span>Height: {v.height_cm ? `${v.height_cm} cm` : '—'}</span>
                    <span>Weight: {v.weight_kg ? `${v.weight_kg} kg` : '—'}</span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#091224] border border-slate-800 p-4">
                  <p className="text-xs uppercase tracking-wider text-slate-400 mb-1.5">Follow-Up</p>
                  <p className="text-slate-200 font-medium">
                    {v.follow_up_date ? String(v.follow_up_date).split('T')[0] : 'No follow-up date set'}
                  </p>
                  {v.follow_up_instructions && (
                    <p className="text-xs text-slate-400 mt-1.5">{v.follow_up_instructions}</p>
                  )}
                </div>
              </div>

              {v.prescription_items?.length > 0 && (
                <div className="rounded-xl bg-[#091224] border border-slate-800 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs uppercase tracking-wider text-teal-300 font-semibold">
                      Prescription ({v.prescription_code})
                    </p>
                    {v.prescription_status && <StatusBadge status={v.prescription_status} />}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="text-slate-400 border-b border-slate-800">
                          <th className="py-1.5 pr-3">Medicine</th>
                          <th className="py-1.5 pr-3">Dosage</th>
                          <th className="py-1.5 pr-3">Frequency</th>
                          <th className="py-1.5 pr-3">Duration</th>
                          <th className="py-1.5 pr-3">Qty</th>
                          <th className="py-1.5">Instructions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/50">
                        {v.prescription_items.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2 pr-3 font-medium text-slate-200">{item.medicine_name}</td>
                            <td className="py-2 pr-3 text-slate-300">{item.dosage}</td>
                            <td className="py-2 pr-3 text-slate-300">{item.frequency}</td>
                            <td className="py-2 pr-3 text-slate-300">{item.duration}</td>
                            <td className="py-2 pr-3 text-slate-300">{item.quantity_prescribed}</td>
                            <td className="py-2 text-slate-400">{item.instructions || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selectedVisit)}
        onClose={() => setSelectedVisit(null)}
        title={`Digital Health Record — ${selectedVisit?.visit_code || ''}`}
        maxWidth="max-w-3xl"
      >
        {selectedVisit && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <p className="text-xs text-slate-400">Permanent Patient ID</p>
                <p className="font-mono font-bold text-teal-300">{user?.patient_code}</p>
              </div>
              <button onClick={() => window.print()} className="no-print btn-secondary text-xs py-1.5">
                <Printer className="w-4 h-4" /> Print Record
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <p><span className="text-slate-400">Camp:</span> {selectedVisit.camp_name}</p>
              <p><span className="text-slate-400">Doctor:</span> {selectedVisit.doctor_name}</p>
              <p><span className="text-slate-400">Department:</span> {selectedVisit.department_name}</p>
              <p><span className="text-slate-400">Visit Date:</span> {new Date(selectedVisit.visit_date).toLocaleString()}</p>
            </div>
            <div className="rounded-lg bg-[#091224] border border-slate-800 p-4 space-y-2">
              <p><strong className="text-slate-300">Symptoms:</strong> {selectedVisit.symptoms || '—'}</p>
              <p><strong className="text-slate-300">Observations:</strong> {selectedVisit.observations || '—'}</p>
              <p><strong className="text-slate-300">Diagnosis:</strong> {selectedVisit.primary_diagnosis || '—'}</p>
              <p><strong className="text-slate-300">Doctor Notes:</strong> {selectedVisit.doctor_notes || '—'}</p>
              <p>
                <strong className="text-slate-300">Follow-up:</strong>{' '}
                {selectedVisit.follow_up_date ? String(selectedVisit.follow_up_date).split('T')[0] : 'None'}{' '}
                {selectedVisit.follow_up_instructions ? `— ${selectedVisit.follow_up_instructions}` : ''}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Stethoscope,
  FileHeart,
  Pill,
  Plus,
  Trash2,
  Printer,
  CheckCircle2,
  Save,
  ArrowLeft,
} from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import {
  PageHeader,
  StatusBadge,
  AlertBanner,
  LoadingSpinner,
  EmptyState,
} from '../../components/common/UI';

const emptyRxRow = () => ({
  medicine_id: '',
  medicine_name: '',
  dosage: '',
  frequency: '',
  duration: '',
  quantity_prescribed: 1,
  instructions: '',
});

export default function DoctorConsultationPage() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();

  // List mode state
  const [consultations, setConsultations] = useState([]);
  const [todayQueue, setTodayQueue] = useState([]);

  // Workspace mode state
  const [appointment, setAppointment] = useState(null);
  const [history, setHistory] = useState(null);
  const [medicines, setMedicines] = useState([]);

  const [symptoms, setSymptoms] = useState('');
  const [observations, setObservations] = useState('');
  const [doctorNotes, setDoctorNotes] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpInstructions, setFollowUpInstructions] = useState('');

  const [vitals, setVitals] = useState({
    blood_pressure: '',
    pulse_bpm: '',
    temperature_f: '',
    height_cm: '',
    weight_kg: '',
    oxygen_saturation: '',
  });

  const [diagnosis, setDiagnosis] = useState({
    primary_diagnosis: '',
    secondary_diagnosis: '',
    severity: 'Moderate',
    icd_code: '',
    clinical_summary: '',
  });

  const [rxNotes, setRxNotes] = useState('');
  const [rxItems, setRxItems] = useState([emptyRxRow()]);
  const [prescriptionCode, setPrescriptionCode] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError('');
      try {
        if (!appointmentId) {
          const [visRes, qRes] = await Promise.all([
            api.get('/visits/doctor'),
            api.get('/doctors/queue', { params: { status: 'all' } }),
          ]);
          setConsultations(visRes.data.data || []);
          setTodayQueue(qRes.data.data || []);
          return;
        }

        // Load queue or upcoming appointments to find this appointment's patient_id & details, plus medicines
        const [dashRes, medsRes, visRes] = await Promise.all([
          api.get('/doctors/dashboard'),
          api.get('/inventory/medicines'),
          api.get('/visits/doctor'),
        ]);

        setMedicines(medsRes.data.data || []);

        const allApts = [
          ...(dashRes.data.data.today_queue || []),
          ...(dashRes.data.data.upcoming_appointments || []),
        ];
        const apt = allApts.find((a) => a.id === appointmentId) || null;
        const existingVisit = (visRes.data.data || []).find((v) => v.appointment_id === appointmentId);

        let targetPatientId = apt?.patient_id || existingVisit?.patient_id;
        if (!targetPatientId) {
          // Try fetching visit directly if visit_id matches
          const qAll = await api.get('/doctors/queue', { params: { status: 'all' } });
          const found = (qAll.data.data || []).find((a) => a.id === appointmentId);
          targetPatientId = found?.patient_id;
          if (found) setAppointment(found);
        } else {
          setAppointment(apt || existingVisit);
        }

        if (targetPatientId) {
          const histRes = await api.get(`/doctors/patients/${targetPatientId}/history`);
          setHistory(histRes.data.data);

          const matchedVisit = (histRes.data.data.visits || []).find(
            (v) => v.appointment_id === appointmentId
          );
          if (matchedVisit) {
            setSymptoms(matchedVisit.symptoms || '');
            setObservations(matchedVisit.observations || '');
            setDoctorNotes(matchedVisit.doctor_notes || '');
            setFollowUpDate(
              matchedVisit.follow_up_date ? String(matchedVisit.follow_up_date).split('T')[0] : ''
            );
            setFollowUpInstructions(matchedVisit.follow_up_instructions || '');
            setVitals({
              blood_pressure: matchedVisit.blood_pressure || '',
              pulse_bpm: matchedVisit.pulse_bpm || '',
              temperature_f: matchedVisit.temperature_f || '',
              height_cm: matchedVisit.height_cm || '',
              weight_kg: matchedVisit.weight_kg || '',
              oxygen_saturation: matchedVisit.oxygen_saturation || '',
            });
            setDiagnosis({
              primary_diagnosis: matchedVisit.primary_diagnosis || '',
              secondary_diagnosis: matchedVisit.secondary_diagnosis || '',
              severity: matchedVisit.severity || 'Moderate',
              icd_code: matchedVisit.icd_code || '',
              clinical_summary: matchedVisit.clinical_summary || '',
            });
            setRxNotes(matchedVisit.prescription_notes || '');
            setPrescriptionCode(matchedVisit.prescription_code || null);
            if (matchedVisit.prescription_items?.length > 0) {
              setRxItems(
                matchedVisit.prescription_items.map((item) => ({
                  medicine_id: item.medicine_id || '',
                  medicine_name: item.medicine_name,
                  dosage: item.dosage,
                  frequency: item.frequency,
                  duration: item.duration,
                  quantity_prescribed: item.quantity_prescribed,
                  instructions: item.instructions || '',
                }))
              );
            }
          }
        }
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [appointmentId]);

  const handleMedicineSelect = (idx, medId) => {
    const med = medicines.find((m) => m.id === medId);
    setRxItems((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              medicine_id: medId,
              medicine_name: med ? med.name : row.medicine_name,
            }
          : row
      )
    );
  };

  const updateRxField = (idx, field, value) => {
    setRxItems((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const handleSave = async (targetStatus) => {
    setError('');
    setSuccess('');
    if (targetStatus === 'Completed' && !diagnosis.primary_diagnosis.trim()) {
      setError('Please enter a primary diagnosis before completing the consultation.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.post(`/visits/appointment/${appointmentId}/consultation`, {
        symptoms,
        observations,
        doctor_notes: doctorNotes,
        follow_up_date: followUpDate || null,
        follow_up_instructions: followUpInstructions,
        status: targetStatus,
        vitals,
        diagnosis,
        prescription: {
          notes: rxNotes,
          items: rxItems.filter((i) => i.medicine_name.trim() !== ''),
        },
      });
      setPrescriptionCode(res.data.data.prescription_code || prescriptionCode);
      setSuccess(res.data.message);

      if (history?.patient?.id) {
        const histRes = await api.get(`/doctors/patients/${history.patient.id}/history`);
        setHistory(histRes.data.data);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading consultation workspace..." />;

  // List view when no appointmentId selected
  if (!appointmentId) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Consultations"
          subtitle="Select an appointment from today's queue or review your completed consultations."
          icon={Stethoscope}
        />
        <AlertBanner type="error" message={error} onClose={() => setError('')} />

        {todayQueue.length > 0 && (
          <div className="card p-6">
            <h2 className="text-base font-semibold text-slate-100 mb-4">Today's Queue</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {todayQueue.map((q) => (
                <div key={q.id} className="rounded-xl bg-[#091224] border border-slate-800 p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-100">
                      Token #{q.token_number} · {q.patient_name}
                    </p>
                    <p className="text-xs text-slate-400">
                      {q.patient_code} · {String(q.start_time).slice(0, 5)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={q.status} />
                    {!['Cancelled', 'Rejected'].includes(q.status) && (
                      <button
                        onClick={() => navigate(`/doctor/consultations/${q.id}`)}
                        className="btn-primary py-1.5 px-3 text-xs"
                      >
                        Open
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="card p-6">
          <h2 className="text-base font-semibold text-slate-100 mb-4">Consultation History</h2>
          {consultations.length === 0 ? (
            <EmptyState icon={Stethoscope} title="No consultations recorded yet" description="Consultations you complete will appear here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="text-xs uppercase text-slate-400 border-b border-slate-800">
                    <th className="py-2.5 pr-4">Visit ID</th>
                    <th className="py-2.5 pr-4">Patient</th>
                    <th className="py-2.5 pr-4">Camp</th>
                    <th className="py-2.5 pr-4">Diagnosis</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {consultations.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 pr-4 font-mono text-xs text-teal-300">{c.visit_code}</td>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-100">{c.patient_name}</p>
                        <p className="text-xs text-slate-400">{c.patient_code}</p>
                      </td>
                      <td className="py-3 pr-4 text-slate-300">{c.camp_name}</td>
                      <td className="py-3 pr-4 text-slate-300">{c.primary_diagnosis || '—'}</td>
                      <td className="py-3 pr-4"><StatusBadge status={c.status} /></td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => navigate(`/doctor/consultations/${c.appointment_id}`)}
                          className="btn-secondary py-1.5 px-3 text-xs"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  const patient = history?.patient;
  const previousVisits = (history?.visits || []).filter((v) => v.appointment_id !== appointmentId);

  return (
    <div className="space-y-6">
      <div className="no-print flex items-center justify-between gap-3">
        <button onClick={() => navigate('/doctor/queue')} className="btn-secondary text-xs py-2">
          <ArrowLeft className="w-4 h-4" /> Back to Queue
        </button>
        <button onClick={() => window.print()} className="btn-secondary text-xs py-2">
          <Printer className="w-4 h-4" /> Print Prescription / Record
        </button>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      {/* Patient Banner */}
      {patient && (
        <div className="card print-area p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-teal-500/30">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-teal-400">{patient.patient_code}</span>
              {appointment?.token_number && (
                <span className="text-xs font-semibold text-sky-300">· Token #{appointment.token_number}</span>
              )}
            </div>
            <h1 className="text-xl font-bold text-slate-100 mt-0.5">{patient.full_name}</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              {patient.gender || 'N/A'} · Blood Group: {patient.blood_group || 'N/A'} · Phone: {patient.phone}
            </p>
          </div>
          <div className="text-xs space-y-1 bg-[#091224] border border-slate-800 rounded-xl p-3 max-w-sm">
            <p className="text-amber-300">
              <strong>Allergies:</strong> {patient.allergies || 'None reported'}
            </p>
            <p className="text-slate-300">
              <strong>Chronic Conditions:</strong> {patient.chronic_conditions || 'None reported'}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left/Main Consultation & Prescription Form */}
        <div className="xl:col-span-2 space-y-6">
          {/* Vital Signs */}
          <div className="card p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-100">Vital Signs</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Blood Pressure</label>
                <input
                  className="input-field"
                  placeholder="120/80"
                  value={vitals.blood_pressure}
                  onChange={(e) => setVitals({ ...vitals, blood_pressure: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Pulse (bpm)</label>
                <input
                  type="number"
                  className="input-field"
                  placeholder="76"
                  value={vitals.pulse_bpm}
                  onChange={(e) => setVitals({ ...vitals, pulse_bpm: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Temp (°F)</label>
                <input
                  type="number"
                  step="0.1"
                  className="input-field"
                  placeholder="98.6"
                  value={vitals.temperature_f}
                  onChange={(e) => setVitals({ ...vitals, temperature_f: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Height (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  className="input-field"
                  placeholder="168"
                  value={vitals.height_cm}
                  onChange={(e) => setVitals({ ...vitals, height_cm: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  className="input-field"
                  placeholder="64"
                  value={vitals.weight_kg}
                  onChange={(e) => setVitals({ ...vitals, weight_kg: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">SpO2 (%)</label>
                <input
                  type="number"
                  className="input-field"
                  placeholder="98"
                  value={vitals.oxygen_saturation}
                  onChange={(e) => setVitals({ ...vitals, oxygen_saturation: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Clinical Notes & Diagnosis */}
          <div className="card p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-100">Clinical Evaluation & Diagnosis</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-300 mb-1">Symptoms</label>
                <textarea
                  rows={2}
                  className="input-field"
                  placeholder="Patient reported symptoms..."
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-300 mb-1">Observations</label>
                <textarea
                  rows={2}
                  className="input-field"
                  placeholder="Physical examination observations..."
                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Primary Diagnosis *</label>
                <input
                  className="input-field"
                  placeholder="e.g. Viral Pharyngitis"
                  value={diagnosis.primary_diagnosis}
                  onChange={(e) => setDiagnosis({ ...diagnosis, primary_diagnosis: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Severity</label>
                  <select
                    className="input-field"
                    value={diagnosis.severity}
                    onChange={(e) => setDiagnosis({ ...diagnosis, severity: e.target.value })}
                  >
                    <option value="Mild">Mild</option>
                    <option value="Moderate">Moderate</option>
                    <option value="Severe">Severe</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">ICD Code</label>
                  <input
                    className="input-field"
                    placeholder="e.g. J02.9"
                    value={diagnosis.icd_code}
                    onChange={(e) => setDiagnosis({ ...diagnosis, icd_code: e.target.value })}
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-300 mb-1">Doctor's Notes</label>
                <textarea
                  rows={2}
                  className="input-field"
                  placeholder="Clinical advice and lifestyle notes..."
                  value={doctorNotes}
                  onChange={(e) => setDoctorNotes(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Follow-up Date</label>
                <input
                  type="date"
                  className="input-field"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Follow-up Instructions</label>
                <input
                  className="input-field"
                  placeholder="When and why to return..."
                  value={followUpInstructions}
                  onChange={(e) => setFollowUpInstructions(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Prescription Builder */}
          <div className="card print-area p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                  <Pill className="w-5 h-5 text-teal-400" />
                  Prescription {prescriptionCode ? `(${prescriptionCode})` : ''}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Saving a prescription does not deduct inventory until issued by authorized camp pharmacy staff.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRxItems((prev) => [...prev, emptyRxRow()])}
                className="no-print btn-secondary text-xs py-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add Medicine
              </button>
            </div>

            <div className="space-y-3">
              {rxItems.map((row, idx) => (
                <div key={idx} className="rounded-xl bg-[#091224] border border-slate-800 p-3.5 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Select from Inventory</label>
                      <select
                        className="input-field py-2 text-xs"
                        value={row.medicine_id}
                        onChange={(e) => handleMedicineSelect(idx, e.target.value)}
                      >
                        <option value="">-- Custom / Select Medicine --</option>
                        {medicines.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} (Avail: {m.available_stock} {m.unit_of_measurement})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Medicine Name *</label>
                      <input
                        className="input-field py-2 text-xs"
                        placeholder="Medicine name"
                        value={row.medicine_name}
                        onChange={(e) => updateRxField(idx, 'medicine_name', e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <input
                      className="input-field py-2 text-xs"
                      placeholder="Dosage (500 mg)"
                      value={row.dosage}
                      onChange={(e) => updateRxField(idx, 'dosage', e.target.value)}
                    />
                    <input
                      className="input-field py-2 text-xs"
                      placeholder="Frequency (1-0-1)"
                      value={row.frequency}
                      onChange={(e) => updateRxField(idx, 'frequency', e.target.value)}
                    />
                    <input
                      className="input-field py-2 text-xs"
                      placeholder="Duration (5 days)"
                      value={row.duration}
                      onChange={(e) => updateRxField(idx, 'duration', e.target.value)}
                    />
                    <input
                      type="number"
                      min="1"
                      className="input-field py-2 text-xs"
                      placeholder="Qty"
                      value={row.quantity_prescribed}
                      onChange={(e) => updateRxField(idx, 'quantity_prescribed', e.target.value)}
                    />
                    <div className="flex gap-1.5">
                      <input
                        className="input-field py-2 text-xs"
                        placeholder="Instructions"
                        value={row.instructions}
                        onChange={(e) => updateRxField(idx, 'instructions', e.target.value)}
                      />
                      {rxItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setRxItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="no-print p-2 rounded-lg bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Prescription General Notes</label>
              <input
                className="input-field"
                placeholder="Dietary or medication instructions..."
                value={rxNotes}
                onChange={(e) => setRxNotes(e.target.value)}
              />
            </div>

            <div className="no-print flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('In Progress')}
                className="btn-secondary"
              >
                <Save className="w-4 h-4" /> Save Draft (In Progress)
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('Completed')}
                className="btn-primary"
              >
                <CheckCircle2 className="w-4 h-4" /> Complete Consultation
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel: Patient Medical History */}
        <div className="no-print card p-6 h-fit space-y-4">
          <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
            <FileHeart className="w-5 h-5 text-rose-400" />
            Patient Medical History
          </h2>

          {previousVisits.length === 0 ? (
            <p className="text-xs text-slate-400">No previous consultations on record for this patient.</p>
          ) : (
            <div className="space-y-3 max-h-[700px] overflow-y-auto pr-1">
              {previousVisits.map((pv) => (
                <div key={pv.id} className="rounded-xl bg-[#091224] border border-slate-800 p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-teal-400">{pv.visit_code}</span>
                    <span className="text-slate-400">{new Date(pv.visit_date).toLocaleDateString()}</span>
                  </div>
                  <p className="font-semibold text-slate-100">{pv.primary_diagnosis || 'General Visit'}</p>
                  <p className="text-slate-400">
                    {pv.camp_name} · {pv.doctor_name}
                  </p>
                  {pv.symptoms && <p className="text-slate-300">Symptoms: {pv.symptoms}</p>}
                  {pv.doctor_notes && <p className="text-slate-400">Notes: {pv.doctor_notes}</p>}
                  {pv.prescription_items?.length > 0 && (
                    <div className="pt-1 border-t border-slate-800">
                      <p className="text-sky-300 font-medium">Rx: {pv.prescription_items.map((i) => i.medicine_name).join(', ')}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

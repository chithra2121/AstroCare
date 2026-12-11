import { useState, useEffect } from 'react';
import { FileHeart, Search } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { PageHeader, StatusBadge, AlertBanner, LoadingSpinner } from '../../components/common/UI';

export default function DoctorPatientHistoryPage() {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedHistory, setSelectedHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [histLoading, setHistLoading] = useState(false);
  const [error, setError] = useState('');

  const loadPatients = async (q = '') => {
    setLoading(true);
    try {
      const res = await api.get('/patients', { params: { search: q } });
      setPatients(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPatients();
  }, []);

  const viewHistory = async (patientId) => {
    setHistLoading(true);
    setError('');
    try {
      const res = await api.get(`/doctors/patients/${patientId}/history`);
      setSelectedHistory(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setHistLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Patient Medical History"
        subtitle="Search registered patients and review chronological consultation records."
        icon={FileHeart}
      />
      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-5 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadPatients(search);
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                className="input-field pl-9 py-2 text-xs"
                placeholder="Search name, Patient ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary py-2 px-3 text-xs">
              Search
            </button>
          </form>

          {loading ? (
            <LoadingSpinner label="Searching..." />
          ) : (
            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {patients.map((p) => (
                <button
                  key={p.id}
                  onClick={() => viewHistory(p.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    selectedHistory?.patient?.id === p.id
                      ? 'border-teal-500 bg-teal-500/10'
                      : 'border-slate-800 bg-[#091224] hover:border-slate-700'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-100">{p.full_name}</p>
                  <p className="text-xs text-teal-400 font-mono">{p.patient_code}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {p.visit_count} visit{p.visit_count === 1 ? '' : 's'} · {p.phone}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card p-6 lg:col-span-2">
          {histLoading ? (
            <LoadingSpinner label="Loading medical history..." />
          ) : !selectedHistory ? (
            <p className="text-sm text-slate-400 text-center py-16">
              Select a patient on the left to inspect their medical history.
            </p>
          ) : (
            <div className="space-y-5">
              <div className="border-b border-slate-800 pb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-xs text-teal-400">{selectedHistory.patient.patient_code}</span>
                  <h2 className="text-xl font-bold text-slate-100">{selectedHistory.patient.full_name}</h2>
                  <p className="text-xs text-slate-400">
                    Blood Group: {selectedHistory.patient.blood_group || 'N/A'} · Allergies:{' '}
                    {selectedHistory.patient.allergies || 'None'}
                  </p>
                </div>
              </div>

              {selectedHistory.visits.length === 0 ? (
                <p className="text-sm text-slate-400 py-8 text-center">No visits recorded for this patient yet.</p>
              ) : (
                <div className="space-y-4">
                  {selectedHistory.visits.map((v) => (
                    <div key={v.id} className="rounded-xl bg-[#091224] border border-slate-800 p-4 space-y-2 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs text-teal-400">
                          {v.visit_code} · {new Date(v.visit_date).toLocaleDateString()}
                        </span>
                        <StatusBadge status={v.status} />
                      </div>
                      <p className="font-semibold text-slate-100">
                        {v.primary_diagnosis || 'General Consultation'} ({v.department_name})
                      </p>
                      <p className="text-xs text-slate-400">
                        Camp: {v.camp_name} · Consulting Doctor: {v.doctor_name}
                      </p>
                      {v.symptoms && <p className="text-xs text-slate-300">Symptoms: {v.symptoms}</p>}
                      {v.doctor_notes && <p className="text-xs text-slate-300">Notes: {v.doctor_notes}</p>}
                      {v.prescription_items?.length > 0 && (
                        <div className="pt-2 border-t border-slate-800 text-xs">
                          <p className="text-teal-300 font-medium mb-1">Prescribed Medicines:</p>
                          <ul className="list-disc list-inside text-slate-300 space-y-0.5">
                            {v.prescription_items.map((item) => (
                              <li key={item.id}>
                                {item.medicine_name} — {item.dosage}, {item.frequency} ({item.duration})
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

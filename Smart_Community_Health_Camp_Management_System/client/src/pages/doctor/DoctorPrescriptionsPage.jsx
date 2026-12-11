import { useState, useEffect } from 'react';
import { FileText, Printer } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { PageHeader, StatusBadge, AlertBanner, LoadingSpinner, EmptyState } from '../../components/common/UI';

export default function DoctorPrescriptionsPage() {
  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get('/visits/doctor');
        setVisits((res.data.data || []).filter((v) => v.prescription_id));
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <LoadingSpinner label="Loading prescriptions..." />;

  return (
    <div>
      <PageHeader
        title="Prescriptions Issued"
        subtitle="Review and print digital prescriptions generated during your consultations."
        icon={FileText}
        actions={
          visits.length > 0 && (
            <button onClick={() => window.print()} className="no-print btn-secondary text-xs">
              <Printer className="w-4 h-4" /> Print All
            </button>
          )
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {visits.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No prescriptions issued yet"
          description="Prescriptions you create during consultations will appear here."
        />
      ) : (
        <div className="space-y-4">
          {visits.map((v) => (
            <div key={v.id} className="card print-area p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-xs text-teal-400">{v.prescription_code}</span>
                  <h3 className="text-base font-bold text-slate-100">
                    {v.patient_name} <span className="text-xs text-slate-400">({v.patient_code})</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    {v.camp_name} · {new Date(v.visit_date).toLocaleDateString()} · Diagnosis:{' '}
                    {v.primary_diagnosis || '—'}
                  </p>
                </div>
                <StatusBadge status={v.prescription_status} />
              </div>

              <div className="overflow-x-auto rounded-lg bg-[#091224] border border-slate-800 p-3">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-800">
                      <th className="py-1.5 pr-3">Medicine</th>
                      <th className="py-1.5 pr-3">Dosage</th>
                      <th className="py-1.5 pr-3">Frequency</th>
                      <th className="py-1.5 pr-3">Duration</th>
                      <th className="py-1.5 pr-3">Prescribed</th>
                      <th className="py-1.5">Dispensed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {v.prescription_items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2 pr-3 font-medium text-slate-100">{item.medicine_name}</td>
                        <td className="py-2 pr-3 text-slate-300">{item.dosage}</td>
                        <td className="py-2 pr-3 text-slate-300">{item.frequency}</td>
                        <td className="py-2 pr-3 text-slate-300">{item.duration}</td>
                        <td className="py-2 pr-3 text-slate-300">{item.quantity_prescribed}</td>
                        <td className="py-2 text-teal-300">{item.quantity_dispensed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

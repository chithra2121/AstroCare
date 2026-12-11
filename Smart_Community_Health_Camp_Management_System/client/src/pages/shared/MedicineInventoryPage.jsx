import { useState, useEffect } from 'react';
import {
  Pill,
  Plus,
  PackagePlus,
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Send,
} from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import {
  PageHeader,
  StatCard,
  StatusBadge,
  AlertBanner,
  LoadingSpinner,
  Modal,
} from '../../components/common/UI';

export default function MedicineInventoryPage({ defaultTab = 'overview' }) {
  const [tab, setTab] = useState(defaultTab);
  const [dashboard, setDashboard] = useState(null);
  const [medicines, setMedicines] = useState([]);
  const [batches, setBatches] = useState([]);
  const [alerts, setAlerts] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [issuances, setIssuances] = useState([]);
  const [pendingRx, setPendingRx] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Modals
  const [addMedOpen, setAddMedOpen] = useState(false);
  const [medForm, setMedForm] = useState({
    name: '',
    category: '',
    unit_of_measurement: 'Tablets',
    minimum_stock_level: 30,
    description: '',
    batch_number: '',
    available_quantity: '',
    expiry_date: '',
    supplier_name: '',
  });

  const [addBatchOpen, setAddBatchOpen] = useState(false);
  const [batchForm, setBatchForm] = useState({
    medicine_id: '',
    batch_number: '',
    quantity: '',
    expiry_date: '',
    supplier_name: '',
    supplier_contact: '',
    notes: 'Restock received',
  });

  // Issue Medicine Form
  const [issueForm, setIssueForm] = useState({
    patient_id: '',
    prescription_id: '',
    prescription_item_id: '',
    visit_id: '',
    batch_id: '',
    quantity_issued: 1,
    notes: '',
  });
  const [issuing, setIssuing] = useState(false);

  const loadAll = async () => {
    try {
      const [dashRes, medsRes, batchRes, alertRes, txRes, issRes, rxRes, patRes] = await Promise.all([
        api.get('/inventory/dashboard'),
        api.get('/inventory/medicines'),
        api.get('/inventory/batches'),
        api.get('/inventory/alerts'),
        api.get('/inventory/transactions'),
        api.get('/inventory/issuances'),
        api.get('/visits/prescriptions/queue'),
        api.get('/patients'),
      ]);
      setDashboard(dashRes.data.data);
      setMedicines(medsRes.data.data || []);
      setBatches(batchRes.data.data || []);
      setAlerts(alertRes.data.data);
      setTransactions(txRes.data.data || []);
      setIssuances(issRes.data.data || []);
      setPendingRx(rxRes.data.data || []);
      setPatients(patRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAddMedicine = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const payload = {
        name: medForm.name,
        category: medForm.category,
        unit_of_measurement: medForm.unit_of_measurement,
        minimum_stock_level: Number(medForm.minimum_stock_level),
        description: medForm.description,
        initial_batch:
          medForm.batch_number && medForm.available_quantity
            ? {
                batch_number: medForm.batch_number,
                available_quantity: Number(medForm.available_quantity),
                expiry_date: medForm.expiry_date,
                supplier_name: medForm.supplier_name,
              }
            : null,
      };
      await api.post('/inventory/medicines', payload);
      setSuccess('Medicine registered in inventory.');
      setAddMedOpen(false);
      setMedForm({
        name: '',
        category: '',
        unit_of_measurement: 'Tablets',
        minimum_stock_level: 30,
        description: '',
        batch_number: '',
        available_quantity: '',
        expiry_date: '',
        supplier_name: '',
      });
      loadAll();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleAddBatch = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.post('/inventory/batches', {
        ...batchForm,
        quantity: Number(batchForm.quantity),
      });
      setSuccess('Batch stock added successfully.');
      setAddBatchOpen(false);
      setBatchForm({
        medicine_id: '',
        batch_number: '',
        quantity: '',
        expiry_date: '',
        supplier_name: '',
        supplier_contact: '',
        notes: 'Restock received',
      });
      loadAll();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleSelectPrescription = (rxId) => {
    const rx = pendingRx.find((r) => r.id === rxId);
    if (!rx) {
      setIssueForm((f) => ({ ...f, prescription_id: '', prescription_item_id: '', visit_id: '' }));
      return;
    }
    const firstItem = rx.items?.[0];
    setIssueForm((f) => ({
      ...f,
      patient_id: rx.patient_id,
      visit_id: rx.visit_id,
      prescription_id: rx.id,
      prescription_item_id: firstItem?.id || '',
      quantity_issued: firstItem ? Math.max(1, firstItem.quantity_prescribed - firstItem.quantity_dispensed) : 1,
    }));
  };

  const handleIssueMedicine = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setIssuing(true);
    try {
      const res = await api.post('/inventory/issue', {
        ...issueForm,
        quantity_issued: Number(issueForm.quantity_issued),
      });
      setSuccess(res.data.message);
      setIssueForm({
        patient_id: '',
        prescription_id: '',
        prescription_item_id: '',
        visit_id: '',
        batch_id: '',
        quantity_issued: 1,
        notes: '',
      });
      loadAll();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIssuing(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading medicine inventory..." />;

  const validBatches = batches.filter((b) => !b.is_expired && b.available_quantity > 0);
  const selectedRxObj = pendingRx.find((r) => r.id === issueForm.prescription_id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Medicine Inventory & Pharmacy"
        subtitle="Manage medicine catalog, batches, expiry alerts, and prescription-linked issuance."
        icon={Pill}
        actions={
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setAddBatchOpen(true)} className="btn-secondary text-xs">
              <PackagePlus className="w-4 h-4" /> Add Stock Batch
            </button>
            <button onClick={() => setAddMedOpen(true)} className="btn-primary text-xs">
              <Plus className="w-4 h-4" /> Add Medicine
            </button>
          </div>
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Medicine Types"
          value={dashboard?.summary?.total_medicine_types || 0}
          icon={Pill}
          accent="teal"
        />
        <StatCard
          title="Available Stock"
          value={dashboard?.summary?.total_available_stock || 0}
          subtitle="Non-expired units"
          icon={ArrowUpCircle}
          accent="blue"
        />
        <StatCard
          title="Low Stock"
          value={dashboard?.summary?.low_stock_count || 0}
          subtitle="At or below min"
          icon={AlertTriangle}
          accent="amber"
        />
        <StatCard
          title="Near Expiry"
          value={dashboard?.summary?.near_expiry_count || 0}
          subtitle={`Within ${dashboard?.near_expiry_days || 30} days`}
          icon={AlertTriangle}
          accent="amber"
        />
        <StatCard
          title="Expired Batches"
          value={dashboard?.summary?.expired_count || 0}
          subtitle="Blocked from issue"
          icon={ArrowDownCircle}
          accent="red"
        />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'overview', label: 'Medicines & Stock' },
          { key: 'issue', label: 'Issue / Dispense Medicine' },
          { key: 'batches', label: 'Batch Details' },
          { key: 'alerts', label: 'Alerts' },
          { key: 'history', label: 'Stock History' },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              tab === t.key
                ? 'bg-teal-500/15 text-teal-300 border-teal-500/40'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab: Medicines */}
      {tab === 'overview' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-xs uppercase text-slate-400 bg-[#091224] border-b border-slate-800">
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Medicine</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Available</th>
                  <th className="px-4 py-3">Min Level</th>
                  <th className="px-4 py-3">Batches</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {medicines.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3.5 font-mono text-xs text-teal-300">{m.medicine_code}</td>
                    <td className="px-4 py-3.5 font-medium text-slate-100">{m.name}</td>
                    <td className="px-4 py-3.5 text-slate-300">{m.category}</td>
                    <td className="px-4 py-3.5 font-semibold text-slate-100">
                      {m.available_stock} {m.unit_of_measurement}
                    </td>
                    <td className="px-4 py-3.5 text-slate-400">{m.minimum_stock_level}</td>
                    <td className="px-4 py-3.5 text-slate-300">{m.batch_count}</td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={m.alert_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Issue Medicine */}
      {tab === 'issue' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleIssueMedicine} className="card p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              <Send className="w-4 h-4 text-teal-400" />
              Dispense Medicine to Patient
            </h2>
            <p className="text-xs text-slate-400">
              Stock is deducted atomically from the selected valid batch. Expired or insufficient batches are blocked.
            </p>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Link Prescription (Optional)
              </label>
              <select
                className="input-field"
                value={issueForm.prescription_id}
                onChange={(e) => handleSelectPrescription(e.target.value)}
              >
                <option value="">-- Direct / Select Pending Prescription --</option>
                {pendingRx
                  .filter((r) => r.status !== 'Dispensed')
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.prescription_code} — {r.patient_name} ({r.patient_code}) [{r.status}]
                    </option>
                  ))}
              </select>
            </div>

            {selectedRxObj?.items?.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Prescription Item</label>
                <select
                  className="input-field"
                  value={issueForm.prescription_item_id}
                  onChange={(e) => setIssueForm({ ...issueForm, prescription_item_id: e.target.value })}
                >
                  {selectedRxObj.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.medicine_name} (Prescribed: {item.quantity_prescribed}, Dispensed: {item.quantity_dispensed})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Patient *</label>
              <select
                className="input-field"
                value={issueForm.patient_id}
                onChange={(e) => setIssueForm({ ...issueForm, patient_id: e.target.value })}
                required
              >
                <option value="">Select patient</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.patient_code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Medicine Batch (Non-Expired) *</label>
              <select
                className="input-field"
                value={issueForm.batch_id}
                onChange={(e) => setIssueForm({ ...issueForm, batch_id: e.target.value })}
                required
              >
                <option value="">Select valid batch</option>
                {validBatches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.medicine_name} · Batch {b.batch_number} (Avail: {b.available_quantity}, Exp:{' '}
                    {String(b.expiry_date).split('T')[0]})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Quantity to Issue *</label>
                <input
                  type="number"
                  min="1"
                  className="input-field"
                  value={issueForm.quantity_issued}
                  onChange={(e) => setIssueForm({ ...issueForm, quantity_issued: Number(e.target.value) })}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Issuance Notes</label>
                <input
                  className="input-field"
                  placeholder="Optional remarks"
                  value={issueForm.notes}
                  onChange={(e) => setIssueForm({ ...issueForm, notes: e.target.value })}
                />
              </div>
            </div>

            <button type="submit" disabled={issuing} className="btn-primary w-full">
              {issuing ? 'Issuing Medicine...' : 'Confirm & Issue Medicine'}
            </button>
          </form>

          <div className="card p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-100">Recent Medicine Issuances</h2>
            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {issuances.length === 0 ? (
                <p className="text-sm text-slate-400">No issuance records yet.</p>
              ) : (
                issuances.map((iss) => (
                  <div key={iss.id} className="rounded-xl bg-[#091224] border border-slate-800 p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-teal-400">{iss.issuance_code}</span>
                      <span className="text-slate-400">{new Date(iss.issued_at).toLocaleString()}</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-100 mt-1">
                      {iss.medicine_name} × {iss.quantity_issued} {iss.unit_of_measurement}
                    </p>
                    <p className="text-slate-400 mt-0.5">
                      Patient: {iss.patient_name} ({iss.patient_code}) · Batch: {iss.batch_number}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Batches */}
      {tab === 'batches' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-xs uppercase text-slate-400 bg-[#091224] border-b border-slate-800">
                  <th className="px-4 py-3">Medicine</th>
                  <th className="px-4 py-3">Batch #</th>
                  <th className="px-4 py-3">Available / Initial</th>
                  <th className="px-4 py-3">Expiry Date</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Condition</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {batches.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3.5 font-medium text-slate-100">{b.medicine_name}</td>
                    <td className="px-4 py-3.5 font-mono text-xs text-teal-300">{b.batch_number}</td>
                    <td className="px-4 py-3.5 text-slate-200">
                      {b.available_quantity} / {b.initial_quantity} {b.unit_of_measurement}
                    </td>
                    <td className="px-4 py-3.5 text-slate-300">{String(b.expiry_date).split('T')[0]}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-400">
                      {b.supplier_name} {b.supplier_contact ? `(${b.supplier_contact})` : ''}
                    </td>
                    <td className="px-4 py-3.5">
                      {b.is_expired ? (
                        <StatusBadge status="critical" />
                      ) : b.is_near_expiry ? (
                        <StatusBadge status="warning" />
                      ) : (
                        <StatusBadge status="normal" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Alerts */}
      {tab === 'alerts' && alerts && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="card p-5 border-amber-500/30 space-y-3">
            <h3 className="text-sm font-bold text-amber-300">Low Stock Medicines ({alerts.low_stock.length})</h3>
            {alerts.low_stock.map((m) => (
              <div key={m.id} className="rounded-lg bg-[#091224] border border-slate-800 p-3 text-xs">
                <p className="font-semibold text-slate-100">{m.name}</p>
                <p className="text-amber-300 mt-0.5">
                  Available: {m.available_stock} (Min: {m.minimum_stock_level})
                </p>
              </div>
            ))}
          </div>

          <div className="card p-5 border-amber-500/30 space-y-3">
            <h3 className="text-sm font-bold text-amber-300">
              Near Expiry ≤ {alerts.near_expiry_days}d ({alerts.near_expiry.length})
            </h3>
            {alerts.near_expiry.map((b) => (
              <div key={b.id} className="rounded-lg bg-[#091224] border border-slate-800 p-3 text-xs">
                <p className="font-semibold text-slate-100">{b.medicine_name}</p>
                <p className="text-slate-400">Batch: {b.batch_number} · Qty: {b.available_quantity}</p>
                <p className="text-amber-300 mt-0.5">Expires: {String(b.expiry_date).split('T')[0]}</p>
              </div>
            ))}
          </div>

          <div className="card p-5 border-rose-500/30 space-y-3">
            <h3 className="text-sm font-bold text-rose-300">Expired Batches ({alerts.expired.length})</h3>
            {alerts.expired.map((b) => (
              <div key={b.id} className="rounded-lg bg-[#091224] border border-slate-800 p-3 text-xs">
                <p className="font-semibold text-slate-100">{b.medicine_name}</p>
                <p className="text-slate-400">Batch: {b.batch_number} · Qty: {b.available_quantity}</p>
                <p className="text-rose-300 mt-0.5">Expired: {String(b.expiry_date).split('T')[0]}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: History */}
      {tab === 'history' && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="uppercase text-slate-400 bg-[#091224] border-b border-slate-800">
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Medicine & Batch</th>
                  <th className="px-4 py-3">Qty</th>
                  <th className="px-4 py-3">Balance After</th>
                  <th className="px-4 py-3">Notes / Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="px-4 py-3 text-slate-400">{new Date(tx.created_at).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded font-semibold ${
                          tx.transaction_type === 'STOCK_IN'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {tx.transaction_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-200">
                      {tx.medicine_name} ({tx.batch_number})
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-100">{tx.quantity}</td>
                    <td className="px-4 py-3 text-teal-300">{tx.balance_after}</td>
                    <td className="px-4 py-3 text-slate-400">
                      {tx.notes} · {tx.performed_by_name || 'System'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Medicine Modal */}
      <Modal open={addMedOpen} onClose={() => setAddMedOpen(false)} title="Add New Medicine">
        <form onSubmit={handleAddMedicine} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-300 mb-1">Medicine Name *</label>
              <input
                className="input-field"
                value={medForm.name}
                onChange={(e) => setMedForm({ ...medForm, name: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Category *</label>
              <input
                className="input-field"
                placeholder="e.g. Antibiotic"
                value={medForm.category}
                onChange={(e) => setMedForm({ ...medForm, category: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Unit *</label>
              <input
                className="input-field"
                value={medForm.unit_of_measurement}
                onChange={(e) => setMedForm({ ...medForm, unit_of_measurement: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Minimum Stock Level *</label>
              <input
                type="number"
                min="0"
                className="input-field"
                value={medForm.minimum_stock_level}
                onChange={(e) => setMedForm({ ...medForm, minimum_stock_level: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Description</label>
              <input
                className="input-field"
                value={medForm.description}
                onChange={(e) => setMedForm({ ...medForm, description: e.target.value })}
              />
            </div>
          </div>

          <div className="border-t border-slate-800 pt-3">
            <p className="text-xs font-semibold text-teal-300 mb-2">Initial Batch (Optional)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                className="input-field"
                placeholder="Batch Number"
                value={medForm.batch_number}
                onChange={(e) => setMedForm({ ...medForm, batch_number: e.target.value })}
              />
              <input
                type="number"
                min="1"
                className="input-field"
                placeholder="Quantity"
                value={medForm.available_quantity}
                onChange={(e) => setMedForm({ ...medForm, available_quantity: e.target.value })}
              />
              <input
                type="date"
                className="input-field"
                value={medForm.expiry_date}
                onChange={(e) => setMedForm({ ...medForm, expiry_date: e.target.value })}
              />
              <input
                className="input-field"
                placeholder="Supplier Name"
                value={medForm.supplier_name}
                onChange={(e) => setMedForm({ ...medForm, supplier_name: e.target.value })}
              />
            </div>
          </div>

          <button type="submit" className="btn-primary w-full">
            Save Medicine
          </button>
        </form>
      </Modal>

      {/* Add Stock Batch Modal */}
      <Modal open={addBatchOpen} onClose={() => setAddBatchOpen(false)} title="Add Stock Batch">
        <form onSubmit={handleAddBatch} className="space-y-4">
          <div>
            <label className="block text-xs text-slate-300 mb-1">Medicine *</label>
            <select
              className="input-field"
              value={batchForm.medicine_id}
              onChange={(e) => setBatchForm({ ...batchForm, medicine_id: e.target.value })}
              required
            >
              <option value="">Select medicine</option>
              {medicines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.medicine_code})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Batch Number *</label>
              <input
                className="input-field"
                value={batchForm.batch_number}
                onChange={(e) => setBatchForm({ ...batchForm, batch_number: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Quantity *</label>
              <input
                type="number"
                min="1"
                className="input-field"
                value={batchForm.quantity}
                onChange={(e) => setBatchForm({ ...batchForm, quantity: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Expiry Date *</label>
              <input
                type="date"
                className="input-field"
                value={batchForm.expiry_date}
                onChange={(e) => setBatchForm({ ...batchForm, expiry_date: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Supplier Name *</label>
              <input
                className="input-field"
                value={batchForm.supplier_name}
                onChange={(e) => setBatchForm({ ...batchForm, supplier_name: e.target.value })}
                required
              />
            </div>
          </div>
          <button type="submit" className="btn-primary w-full">
            Add Stock
          </button>
        </form>
      </Modal>
    </div>
  );
}

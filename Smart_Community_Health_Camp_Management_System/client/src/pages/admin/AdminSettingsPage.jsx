import { useState, useEffect } from 'react';
import { Settings, Save } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { PageHeader, AlertBanner, LoadingSpinner } from '../../components/common/UI';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState({
    near_expiry_days: '30',
    default_slot_duration: '15',
    allow_same_day_cancellation: 'true',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get('/admin/settings');
        const map = {};
        for (const row of res.data.data || []) {
          map[row.setting_key] = row.setting_value;
        }
        setSettings((prev) => ({ ...prev, ...map }));
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      await api.put('/admin/settings', settings);
      setSuccess('System configuration thresholds saved to PostgreSQL.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading system settings..." />;

  return (
    <div>
      <PageHeader
        title="System Settings"
        subtitle="Configure inventory alert thresholds and camp operational defaults."
        icon={Settings}
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <form onSubmit={handleSubmit} className="card p-6 max-w-xl space-y-5">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Near-Expiry Medicine Warning Threshold (Days)
          </label>
          <input
            type="number"
            min="1"
            max="365"
            className="input-field"
            value={settings.near_expiry_days}
            onChange={(e) => setSettings({ ...settings, near_expiry_days: e.target.value })}
            required
          />
          <p className="text-xs text-slate-400 mt-1">
            Medicine batches expiring within this number of days trigger Amber near-expiry warnings.
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Default Appointment Slot Duration (Minutes)
          </label>
          <input
            type="number"
            min="5"
            max="120"
            className="input-field"
            value={settings.default_slot_duration}
            onChange={(e) => setSettings({ ...settings, default_slot_duration: e.target.value })}
            required
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Allow Same-Day Appointment Cancellation
          </label>
          <select
            className="input-field"
            value={settings.allow_same_day_cancellation}
            onChange={(e) => setSettings({ ...settings, allow_same_day_cancellation: e.target.value })}
          >
            <option value="true">Enabled</option>
            <option value="false">Disabled</option>
          </select>
        </div>

        <button type="submit" disabled={saving} className="btn-primary">
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>
    </div>
  );
}

import { useState } from 'react';
import { UserRound, Save } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, AlertBanner, StatusBadge } from '../../components/common/UI';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    date_of_birth: user?.date_of_birth ? String(user.date_of_birth).split('T')[0] : '',
    gender: user?.gender || '',
    blood_group: user?.blood_group || '',
    address: user?.address || '',
    emergency_contact_name: user?.emergency_contact_name || '',
    emergency_contact_phone: user?.emergency_contact_phone || '',
    allergies: user?.allergies || '',
    chronic_conditions: user?.chronic_conditions || '',
    qualification: user?.qualification || '',
    specialization: user?.specialization || '',
    years_of_experience: user?.years_of_experience ?? '',
    bio: user?.bio || '',
    designation: user?.designation || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      await api.put('/auth/profile', form);
      await refreshUser();
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="My Profile"
        subtitle="Manage your personal and portal account information."
        icon={UserRound}
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card p-6 space-y-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">Account Identifier</p>
            <p className="text-lg font-bold text-teal-400 mt-1">
              {user?.patient_code || user?.doctor_code || user?.staff_code || 'ADMIN'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Email</p>
            <p className="text-sm text-slate-200">{user?.email}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Role</p>
            <p className="text-sm font-medium text-slate-200 capitalize">{user?.role?.replace('_', ' ')}</p>
          </div>
          {user?.role === 'doctor' && (
            <div>
              <p className="text-xs text-slate-400 mb-1">Verification Status</p>
              <StatusBadge status={user.verification_status} />
            </div>
          )}
          {user?.assigned_camp_name && (
            <div>
              <p className="text-xs text-slate-400">Assigned Camp</p>
              <p className="text-sm text-slate-200">{user.assigned_camp_name}</p>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="card p-6 lg:col-span-2 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
              <input name="full_name" className="input-field" value={form.full_name} onChange={handleChange} required />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Phone Number</label>
              <input name="phone" className="input-field" value={form.phone} onChange={handleChange} required />
            </div>

            {user?.role === 'patient' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Date of Birth</label>
                  <input type="date" name="date_of_birth" className="input-field" value={form.date_of_birth} onChange={handleChange} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Gender</label>
                  <select name="gender" className="input-field" value={form.gender} onChange={handleChange}>
                    <option value="">Select</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Blood Group</label>
                  <input name="blood_group" className="input-field" placeholder="e.g. O+" value={form.blood_group} onChange={handleChange} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Address</label>
                  <input name="address" className="input-field" value={form.address} onChange={handleChange} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Emergency Contact Name</label>
                  <input name="emergency_contact_name" className="input-field" value={form.emergency_contact_name} onChange={handleChange} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Emergency Contact Phone</label>
                  <input name="emergency_contact_phone" className="input-field" value={form.emergency_contact_phone} onChange={handleChange} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Known Allergies</label>
                  <input name="allergies" className="input-field" value={form.allergies} onChange={handleChange} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Chronic Conditions</label>
                  <input name="chronic_conditions" className="input-field" value={form.chronic_conditions} onChange={handleChange} />
                </div>
              </>
            )}

            {user?.role === 'doctor' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Qualification</label>
                  <input name="qualification" className="input-field" value={form.qualification} onChange={handleChange} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Specialization</label>
                  <input name="specialization" className="input-field" value={form.specialization} onChange={handleChange} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Years of Experience</label>
                  <input type="number" name="years_of_experience" className="input-field" value={form.years_of_experience} onChange={handleChange} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Bio</label>
                  <textarea rows={3} name="bio" className="input-field" value={form.bio} onChange={handleChange} />
                </div>
              </>
            )}

            {user?.role === 'camp_staff' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Designation</label>
                <input name="designation" className="input-field" value={form.designation} onChange={handleChange} />
              </div>
            )}
          </div>

          <div className="pt-2">
            <button type="submit" disabled={saving} className="btn-primary">
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

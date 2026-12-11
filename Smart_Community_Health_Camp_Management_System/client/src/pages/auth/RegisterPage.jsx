import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { UserRound, Stethoscope, ShieldCheck, ArrowLeft, UserPlus, KeyRound } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { AlertBanner } from '../../components/common/UI';

export default function RegisterPage() {
  const { role = 'patient' } = useParams();
  const isDoctor = role === 'doctor';
  const isAdmin = role === 'admin';
  const { setSession } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
    // Patient optional
    date_of_birth: '',
    gender: '',
    blood_group: '',
    // Doctor required
    qualification: '',
    specialization: '',
    years_of_experience: '',
    registration_number: '',
    // Admin required
    admin_passcode: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (form.password !== form.confirm_password) {
      setError('Password and confirm password do not match.');
      return;
    }
    if (isAdmin && !form.admin_passcode.trim()) {
      setError('Admin authorization passcode is required.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isAdmin
        ? '/auth/register/admin'
        : isDoctor
        ? '/auth/register/doctor'
        : '/auth/register/patient';
      const res = await api.post(endpoint, form);
      setSession(res.data.data);
      const target = isAdmin
        ? '/admin/dashboard'
        : isDoctor
        ? '/doctor/dashboard'
        : '/patient/dashboard';
      navigate(target, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Registration failed. Please verify your details.'));
    } finally {
      setSubmitting(false);
    }
  };

  const RoleIcon = isAdmin ? ShieldCheck : isDoctor ? Stethoscope : UserRound;
  const pageTitle = isAdmin
    ? 'Administrator Registration'
    : isDoctor
    ? 'Doctor Registration'
    : 'Patient Registration';
  const pageSubtitle = isAdmin
    ? 'Restricted registration: requires the authorized Admin Passcode.'
    : isDoctor
    ? 'Submit your medical credentials for administrator verification.'
    : 'Create your account to receive a permanent unique Patient ID.';
  const loginRole = isAdmin ? 'admin' : isDoctor ? 'doctor' : 'patient';

  return (
    <div className="min-h-screen bg-[#060d1b] flex items-center justify-center p-4 py-10">
      <div className="w-full max-w-xl">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-teal-300 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Role Selection
        </Link>

        <div className="card p-7">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-400">
              <RoleIcon className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-100">{pageTitle}</h1>
              <p className="text-xs text-slate-400 mt-0.5">{pageSubtitle}</p>
            </div>
          </div>

          <AlertBanner type="error" message={error} onClose={() => setError('')} />

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {isAdmin && (
                <div className="sm:col-span-2 rounded-xl bg-amber-500/5 border border-amber-500/30 p-4">
                  <label className="block text-xs font-semibold text-amber-300 mb-1.5 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" />
                    Admin Authorization Passcode *
                  </label>
                  <input
                    type="password"
                    name="admin_passcode"
                    className="input-field"
                    placeholder="Enter secret admin authorization passcode"
                    value={form.admin_passcode}
                    onChange={handleChange}
                    required
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Only authorized administrators who possess the admin passcode can create an Admin account.
                  </p>
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name *</label>
                <input
                  name="full_name"
                  className="input-field"
                  placeholder={isDoctor ? 'Dr. Full Name' : 'Enter your full name'}
                  value={form.full_name}
                  onChange={handleChange}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address *</label>
                <input
                  type="email"
                  name="email"
                  className="input-field"
                  placeholder="name@example.com"
                  value={form.email}
                  onChange={handleChange}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Phone Number *</label>
                <input
                  name="phone"
                  className="input-field"
                  placeholder="10-digit phone number"
                  value={form.phone}
                  onChange={handleChange}
                  required
                />
              </div>

              {isDoctor && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Medical Qualification *</label>
                    <input
                      name="qualification"
                      className="input-field"
                      placeholder="e.g. MBBS, MD"
                      value={form.qualification}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Specialization *</label>
                    <input
                      name="specialization"
                      className="input-field"
                      placeholder="e.g. General Medicine"
                      value={form.specialization}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Years of Experience *</label>
                    <input
                      type="number"
                      min="0"
                      name="years_of_experience"
                      className="input-field"
                      placeholder="e.g. 5"
                      value={form.years_of_experience}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Registration Number *</label>
                    <input
                      name="registration_number"
                      className="input-field"
                      placeholder="Medical council reg. no."
                      value={form.registration_number}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </>
              )}

              {!isDoctor && !isAdmin && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Date of Birth</label>
                    <input
                      type="date"
                      name="date_of_birth"
                      className="input-field"
                      value={form.date_of_birth}
                      onChange={handleChange}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Gender</label>
                    <select name="gender" className="input-field" value={form.gender} onChange={handleChange}>
                      <option value="">Select gender</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other">Other</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Password *</label>
                <input
                  type="password"
                  name="password"
                  className="input-field"
                  placeholder="Min. 6 characters"
                  value={form.password}
                  onChange={handleChange}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Confirm Password *</label>
                <input
                  type="password"
                  name="confirm_password"
                  className="input-field"
                  placeholder="Re-enter password"
                  value={form.confirm_password}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full mt-2">
              <UserPlus className="w-4 h-4" />
              {submitting
                ? 'Creating account...'
                : isAdmin
                ? 'Register as Administrator'
                : isDoctor
                ? 'Submit Doctor Application'
                : 'Register as Patient'}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-400">
            Already registered?{' '}
            <Link to={`/login/${loginRole}`} className="text-teal-400 hover:text-teal-300 font-medium">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

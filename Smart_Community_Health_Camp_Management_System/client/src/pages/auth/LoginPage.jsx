import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  UserRound,
  Stethoscope,
  ShieldCheck,
  ClipboardList,
  ArrowLeft,
  LogIn,
  Eye,
  EyeOff,
} from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { AlertBanner } from '../../components/common/UI';

const ROLE_CONFIG = {
  patient: {
    expectedRole: 'patient',
    title: 'Patient Portal Login',
    subtitle: 'Access your appointments, tokens, and digital health records.',
    icon: UserRound,
    registerLink: '/register/patient',
    redirect: '/patient/dashboard',
  },
  doctor: {
    expectedRole: 'doctor',
    title: 'Doctor Portal Login',
    subtitle: 'Manage availability, live patient queues, and consultations.',
    icon: Stethoscope,
    registerLink: '/register/doctor',
    redirect: '/doctor/dashboard',
  },
  staff: {
    expectedRole: 'camp_staff',
    title: 'Camp Staff Portal Login',
    subtitle: 'Manage camp check-ins, walk-in registration, queues, and pharmacy.',
    icon: ClipboardList,
    registerLink: null,
    redirect: '/staff/dashboard',
  },
  admin: {
    expectedRole: 'admin',
    title: 'Administrator Portal Login',
    subtitle: 'Manage health camps, doctor verifications, staff, and inventory.',
    icon: ShieldCheck,
    registerLink: '/register/admin',
    redirect: '/admin/dashboard',
  },
};

export default function LoginPage() {
  const { role = 'patient' } = useParams();
  const cfg = ROLE_CONFIG[role] || ROLE_CONFIG.patient;
  const Icon = cfg.icon;

  const { setSession } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setEmail('');
    setPassword('');
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/auth/login', {
        email: email.trim(),
        password: password.trim(),
        expectedRole: cfg.expectedRole,
      });
      setSession(res.data.data);
      navigate(cfg.redirect, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid login credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060d1b] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-teal-300 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Role Selection
        </Link>

        <div className="card p-7">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-400">
              <Icon className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-100">{cfg.title}</h1>
              <p className="text-xs text-slate-400 mt-0.5">{cfg.subtitle}</p>
            </div>
          </div>

          <AlertBanner type="error" message={error} onClose={() => setError('')} />

          <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
              <input
                type="email"
                name="login-email"
                className="input-field"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="off"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="login-password"
                  className="input-field pr-10"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="off"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full mt-2">
              <LogIn className="w-4 h-4" />
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {cfg.registerLink && (
            <p className="mt-5 text-center text-sm text-slate-400">
              New to the platform?{' '}
              <Link to={cfg.registerLink} className="text-teal-400 hover:text-teal-300 font-medium">
                Create an account
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

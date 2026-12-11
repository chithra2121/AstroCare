import { Link } from 'react-router-dom';
import {
  UserRound,
  Stethoscope,
  ShieldCheck,
  HeartPulse,
  Hospital,
  CalendarDays,
  FileHeart,
  Pill,
  ArrowRight,
  ClipboardList,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const ROLE_CARDS = [
  {
    key: 'patient',
    title: 'PATIENT',
    icon: UserRound,
    description:
      'Register once for a permanent Patient ID, explore upcoming health camps, book doctor slots, and access your digital health records.',
    loginPath: '/login/patient',
    registerPath: '/register/patient',
    accent: 'border-teal-500/30 hover:border-teal-400/70',
    iconClass: 'bg-teal-500/15 text-teal-400 border-teal-500/30',
    btnClass: 'bg-teal-500 hover:bg-teal-400 text-slate-950',
  },
  {
    key: 'doctor',
    title: 'DOCTOR',
    icon: Stethoscope,
    description:
      'Manage camp availability slots, review verified patient medical history, run live consultations, and issue digital prescriptions.',
    loginPath: '/login/doctor',
    registerPath: '/register/doctor',
    accent: 'border-sky-500/30 hover:border-sky-400/70',
    iconClass: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    btnClass: 'bg-sky-500 hover:bg-sky-400 text-slate-950',
  },
  {
    key: 'admin',
    title: 'ADMIN',
    icon: ShieldCheck,
    description:
      'Verify doctors, create and manage health camps, oversee camp staff and medicine inventory, and inspect live analytics.',
    loginPath: '/login/admin',
    registerPath: '/register/admin',
    accent: 'border-emerald-500/30 hover:border-emerald-400/70',
    iconClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    btnClass: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
  },
];

export default function LandingPage() {
  const { user } = useAuth();

  const dashboardHome = user
    ? user.role === 'camp_staff'
      ? '/staff/dashboard'
      : `/${user.role}/dashboard`
    : null;

  return (
    <div className="min-h-screen bg-[#060d1b] text-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800/80 bg-[#091224]/80 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400">
              <HeartPulse className="w-5 h-5" />
            </div>
            <span className="font-bold text-slate-100 tracking-tight">Smart Health Camp</span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/login/staff"
              className="inline-flex items-center gap-2 text-xs sm:text-sm text-slate-300 hover:text-teal-300 px-3 py-1.5 rounded-lg border border-slate-800 hover:border-teal-500/40 transition-colors"
            >
              <ClipboardList className="w-4 h-4" />
              Camp Staff Portal
            </Link>
            {dashboardHome && (
              <Link to={dashboardHome} className="btn-primary text-xs sm:text-sm py-2">
                Go to Dashboard <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 flex flex-col justify-center">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-500/10 border border-teal-500/25 text-teal-300 text-xs font-medium mb-5">
            <Hospital className="w-3.5 h-3.5" />
            Unified Community Healthcare & Camp Operations Platform
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-100 tracking-tight leading-tight">
            Smart Community Health Camp Management System
          </h1>
          <p className="mt-4 text-base sm:text-lg text-slate-400 leading-relaxed">
            Connecting Communities, Healthcare Professionals and Essential Medical Services.
          </p>
        </div>

        {/* 3 Large Selectable Role Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-14">
          {ROLE_CARDS.map((role) => {
            const Icon = role.icon;
            return (
              <div
                key={role.key}
                className={`card p-7 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:bg-[#13223e] ${role.accent}`}
              >
                <div>
                  <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center mb-5 ${role.iconClass}`}>
                    <Icon className="w-7 h-7" />
                  </div>
                  <h2 className="text-xl font-bold text-slate-100 tracking-wide">{role.title}</h2>
                  <p className="mt-3 text-sm text-slate-400 leading-relaxed">{role.description}</p>
                </div>

                <div className="mt-7 flex flex-col sm:flex-row gap-2.5">
                  <Link
                    to={role.loginPath}
                    className={`flex-1 inline-flex items-center justify-center gap-2 rounded-lg font-semibold px-4 py-2.5 text-sm transition-colors ${role.btnClass}`}
                  >
                    Login <ArrowRight className="w-4 h-4" />
                  </Link>
                  {role.registerPath && (
                    <Link to={role.registerPath} className="btn-secondary flex-1">
                      Register
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Platform Capabilities Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: Hospital, label: 'Health Camp Operations', sub: 'Capacity, departments & live check-in' },
            { icon: CalendarDays, label: 'Atomic Slot Booking', sub: 'Zero double-booking & unique tokens' },
            { icon: FileHeart, label: 'Digital Health Records', sub: 'Permanent Patient ID & visit history' },
            { icon: Pill, label: 'Medicine Inventory', sub: 'Batch tracking, expiry & stock alerts' },
          ].map((feat) => {
            const FIcon = feat.icon;
            return (
              <div key={feat.label} className="rounded-xl bg-[#0a1428] border border-slate-800/80 p-4 flex items-start gap-3">
                <FIcon className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-slate-200">{feat.label}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{feat.sub}</p>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}

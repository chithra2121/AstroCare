import { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  UserRound,
  Stethoscope,
  ShieldCheck,
  CalendarDays,
  FileHeart,
  Pill,
  Hospital,
  ListOrdered,
  Bell,
  Settings,
  LayoutDashboard,
  Clock,
  ClipboardList,
  History,
  FileText,
  UserPlus,
  CheckSquare,
  Building2,
  BarChart3,
  Users,
  LogOut,
  Menu,
  X,
  HeartPulse,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

const ROLE_NAV = {
  patient: [
    { label: 'Dashboard', to: '/patient/dashboard', icon: LayoutDashboard },
    { label: 'Explore Health Camps', to: '/patient/camps', icon: Hospital },
    { label: 'My Appointments', to: '/patient/appointments', icon: CalendarDays },
    { label: 'My Health Records', to: '/patient/records', icon: FileHeart },
    { label: 'Previous Visits', to: '/patient/visits', icon: History },
    { label: 'Prescriptions', to: '/patient/prescriptions', icon: Pill },
    { label: 'Notifications', to: '/patient/notifications', icon: Bell, badge: true },
    { label: 'Profile', to: '/patient/profile', icon: UserRound },
  ],
  doctor: [
    { label: 'Dashboard', to: '/doctor/dashboard', icon: LayoutDashboard },
    { label: 'My Schedule', to: '/doctor/schedule', icon: CalendarDays },
    { label: 'My Availability', to: '/doctor/availability', icon: Clock },
    { label: "Today's Queue", to: '/doctor/queue', icon: ListOrdered },
    { label: 'Patient History', to: '/doctor/history', icon: FileHeart },
    { label: 'Consultations', to: '/doctor/consultations', icon: Stethoscope },
    { label: 'Prescriptions', to: '/doctor/prescriptions', icon: FileText },
    { label: 'Notifications', to: '/doctor/notifications', icon: Bell, badge: true },
    { label: 'Profile', to: '/doctor/profile', icon: UserRound },
  ],
  camp_staff: [
    { label: 'Dashboard', to: '/staff/dashboard', icon: LayoutDashboard },
    { label: 'Camp Operations', to: '/staff/camps', icon: Hospital },
    { label: 'Patient Registration', to: '/staff/register-patient', icon: UserPlus },
    { label: 'Patient Queue', to: '/staff/queue', icon: ListOrdered },
    { label: 'Attendance', to: '/staff/attendance', icon: CheckSquare },
    { label: 'Medicine Issuance', to: '/staff/medicine-issuance', icon: Pill },
    { label: 'Notifications', to: '/staff/notifications', icon: Bell, badge: true },
    { label: 'Profile', to: '/staff/profile', icon: UserRound },
  ],
  admin: [
    { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Patients', to: '/admin/patients', icon: UserRound },
    { label: 'Doctors', to: '/admin/doctors', icon: Stethoscope },
    { label: 'Camp Management', to: '/admin/camps', icon: Hospital },
    { label: 'Departments', to: '/admin/departments', icon: Building2 },
    { label: 'Appointments', to: '/admin/appointments', icon: CalendarDays },
    { label: 'Queue Monitoring', to: '/admin/queue', icon: ListOrdered },
    { label: 'Medicine Inventory', to: '/admin/inventory', icon: Pill },
    { label: 'Notifications', to: '/admin/notifications', icon: Bell, badge: true },
    { label: 'Reports', to: '/admin/reports', icon: BarChart3 },
    { label: 'Staff Management', to: '/admin/staff', icon: Users },
    { label: 'Settings', to: '/admin/settings', icon: Settings },
  ],
};

const ROLE_META = {
  patient: { label: 'Patient Portal', icon: UserRound, badgeColor: 'text-teal-300 bg-teal-500/10 border-teal-500/30' },
  doctor: { label: 'Doctor Portal', icon: Stethoscope, badgeColor: 'text-sky-300 bg-sky-500/10 border-sky-500/30' },
  camp_staff: { label: 'Camp Staff Portal', icon: ClipboardList, badgeColor: 'text-amber-300 bg-amber-500/10 border-amber-500/30' },
  admin: { label: 'Admin Portal', icon: ShieldCheck, badgeColor: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30' },
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const navItems = ROLE_NAV[user?.role] || [];
  const meta = ROLE_META[user?.role] || ROLE_META.patient;
  const RoleIcon = meta.icon;

  useEffect(() => {
    let active = true;
    async function loadUnread() {
      try {
        const res = await api.get('/notifications');
        if (active) setUnreadCount(res.data.data.unread_count || 0);
      } catch {
        // ignore polling error
      }
    }
    loadUnread();
    const timer = setInterval(loadUnread, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const notifPath =
    user?.role === 'camp_staff' ? '/staff/notifications' : `/${user?.role || 'patient'}/notifications`;

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="px-5 py-5 border-b border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400">
            <HeartPulse className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-100 leading-tight">HealthCamp</p>
            <p className="text-[11px] text-slate-400">Management System</p>
          </div>
        </div>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-100"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Role Card */}
      <div className="px-4 py-3 border-b border-slate-800/60">
        <div className="rounded-xl bg-[#091224] border border-slate-800 px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border ${meta.badgeColor}`}>
              <RoleIcon className="w-3.5 h-3.5" />
              {meta.label}
            </span>
          </div>
          <p className="mt-2 text-sm font-semibold text-slate-100 truncate">{user?.full_name}</p>
          <p className="text-xs text-slate-400 truncate">
            {user?.patient_code || user?.doctor_code || user?.staff_code || user?.email}
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-500/15 text-teal-300 border border-teal-500/30'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-slate-100 border border-transparent'
                }`
              }
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge && unreadCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-teal-500 text-slate-950">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Logout */}
      <div className="p-3 border-t border-slate-800/80">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-rose-300 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#060d1b] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 bg-[#0c162c] border-r border-slate-800/80 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-[#0c162c] border-r border-slate-800 h-full z-10">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="no-print h-16 bg-[#091224]/90 backdrop-blur border-b border-slate-800/80 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-300 hover:bg-slate-800"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium text-slate-400 hidden sm:inline">
              Smart Community Health Camp Management System
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(notifPath)}
              className="relative p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-teal-300 hover:border-teal-500/40 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-teal-500 text-slate-950 text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

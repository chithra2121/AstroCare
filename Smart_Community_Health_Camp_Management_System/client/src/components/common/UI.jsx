import { AlertCircle, CheckCircle2, Info, Loader2, AlertTriangle, X } from 'lucide-react';

export function StatusBadge({ status }) {
  const map = {
    Confirmed: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
    Completed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    approved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    Ongoing: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    Dispensed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    normal: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    'Checked In': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    Upcoming: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    'In Progress': 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    'In Consultation': 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    Issued: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    Pending: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    pending: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    'Partially Dispensed': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    warning: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    Cancelled: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    Rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    deactivated: 'bg-slate-700/60 text-slate-300 border-slate-600',
    critical: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  };

  const cls = map[status] || 'bg-slate-800 text-slate-300 border-slate-700';
  const label = typeof status === 'string' ? status.charAt(0).toUpperCase() + status.slice(1) : status;

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {label}
    </span>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'teal' }) {
  const accents = {
    teal: 'bg-teal-500/10 text-teal-400 border-teal-500/20',
    blue: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
    green: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    amber: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    red: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  };

  return (
    <div className="card p-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{title}</p>
        <p className="mt-2 text-2xl font-bold text-slate-100 truncate">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-slate-400 truncate">{subtitle}</p>}
      </div>
      {Icon && (
        <div className={`p-3 rounded-xl border shrink-0 ${accents[accent] || accents.teal}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle, icon: Icon, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div className="flex items-center gap-3">
        {Icon && (
          <div className="p-2.5 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-400">
            <Icon className="w-6 h-6" />
          </div>
        )}
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100">{title}</h1>
          {subtitle && <p className="text-sm text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function AlertBanner({ type = 'info', message, onClose }) {
  if (!message) return null;
  const styles = {
    error: 'bg-rose-500/10 border-rose-500/30 text-rose-200',
    success: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200',
    warning: 'bg-amber-500/10 border-amber-500/30 text-amber-200',
    info: 'bg-sky-500/10 border-sky-500/30 text-sky-200',
  };
  const icons = {
    error: AlertCircle,
    success: CheckCircle2,
    warning: AlertTriangle,
    info: Info,
  };
  const IconComp = icons[type] || Info;

  return (
    <div className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm mb-4 ${styles[type] || styles.info}`}>
      <div className="flex items-start gap-2.5">
        <IconComp className="w-4 h-4 mt-0.5 shrink-0" />
        <span>{message}</span>
      </div>
      {onClose && (
        <button onClick={onClose} className="opacity-70 hover:opacity-100">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function LoadingSpinner({ label = 'Loading data...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-400 gap-3">
      <Loader2 className="w-8 h-8 animate-spin text-teal-400" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="card p-10 text-center flex flex-col items-center justify-center">
      {Icon && (
        <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700 text-slate-400 mb-3">
          <Icon className="w-7 h-7" />
        </div>
      )}
      <h3 className="text-base font-semibold text-slate-200">{title}</h3>
      {description && <p className="text-sm text-slate-400 mt-1 max-w-md">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-2xl' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className={`card w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <h3 className="text-lg font-semibold text-slate-100">{title}</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

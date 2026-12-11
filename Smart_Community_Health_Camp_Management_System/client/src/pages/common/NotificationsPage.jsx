import { useState, useEffect } from 'react';
import { Bell, CheckCheck, Check } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { PageHeader, AlertBanner, LoadingSpinner, EmptyState } from '../../components/common/UI';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.data.notifications || []);
      setUnreadCount(res.data.data.unread_count || 0);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading notifications..." />;

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle={`You have ${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}.`}
        icon={Bell}
        actions={
          unreadCount > 0 && (
            <button onClick={markAllRead} className="btn-secondary">
              <CheckCheck className="w-4 h-4 text-teal-400" />
              Mark All as Read
            </button>
          )
        }
      />

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="Updates about appointments, health camps, follow-ups, and alerts will appear here."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`card p-4 flex items-start justify-between gap-4 transition-colors ${
                n.is_read ? 'opacity-75' : 'border-teal-500/40 bg-[#12203b]'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {!n.is_read && <span className="w-2 h-2 rounded-full bg-teal-400 shrink-0" />}
                  <h3 className="text-sm font-semibold text-slate-100">{n.title}</h3>
                  <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                    {n.type}
                  </span>
                </div>
                <p className="text-sm text-slate-300 mt-1">{n.message}</p>
                <p className="text-xs text-slate-500 mt-1.5">
                  {new Date(n.created_at).toLocaleString()}
                </p>
              </div>
              {!n.is_read && (
                <button
                  onClick={() => markRead(n.id)}
                  className="btn-secondary py-1.5 px-3 text-xs shrink-0"
                >
                  <Check className="w-3.5 h-3.5" /> Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

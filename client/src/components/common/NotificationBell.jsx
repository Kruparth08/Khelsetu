import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { notificationService } from '../../services/phase13_14_15Service';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState([]);

  const refresh = useCallback(async () => {
    try {
      const res = await notificationService.list({ limit: 5 });
      setUnreadCount(res.data?.unreadCount || 0);
      setItems(res.data?.notifications || []);
    } catch {
      // Ignore quietly when unauthenticated or transient network issue
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 45000);
    return () => clearInterval(timer);
  }, [refresh]);

  async function markAll() {
    await notificationService.markAllRead();
    await refresh();
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) refresh();
        }}
        className="relative inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
        title="Notifications & Support"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
          <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="text-xs font-bold text-slate-900">
              Notifications ({unreadCount} unread)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAll}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
              >
                <CheckCheck className="h-3 w-3" />
                Mark all read
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">No notifications yet.</p>
          ) : (
            <div className="max-h-64 space-y-2 overflow-y-auto text-xs">
              {items.map((n) => (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!n.isRead) notificationService.markRead(n.id).then(refresh);
                  }}
                  className={`cursor-pointer rounded-lg border p-2 ${
                    n.isRead ? 'border-slate-100 bg-white' : 'border-emerald-200 bg-emerald-50/40'
                  }`}
                >
                  <p className="font-semibold text-slate-900">{n.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">{n.message}</p>
                </div>
              ))}
            </div>
          )}
          <div className="mt-2 border-t border-slate-100 pt-2 text-center">
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              Open Notification Center &amp; Support Tickets →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

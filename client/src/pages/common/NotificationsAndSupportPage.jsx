import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, LifeBuoy, Mail, RefreshCw, Sliders } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../../contexts/AuthContext';
import { notificationService, supportService } from '../../services/phase13_14_15Service';
import { publicService } from '../../services/publicService';

export function NotificationsAndSupportPage() {
  const { primaryRole } = useAuth();
  const canRespond = primaryRole === 'Admin' || primaryRole === 'Organizer';

  const [tab, setTab] = useState('inbox');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [inbox, setInbox] = useState({ notifications: [], unreadCount: 0, pagination: {} });
  const [prefs, setPrefs] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [events, setEvents] = useState([]);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [ticketForm, setTicketForm] = useState({
    assignedRole: 'Admin',
    eventId: '',
    subject: '',
    message: '',
  });
  const [replyState, setReplyState] = useState({});

  const loadAll = useCallback(async () => {
    try {
      const [nRes, pRes, tRes, evRes] = await Promise.all([
        notificationService.list({ unreadOnly, limit: 50 }),
        notificationService.getPreferences(),
        supportService.listTickets(),
        publicService.listEvents({ limit: 50 }).catch(() => ({ data: { events: [] } })),
      ]);
      setInbox(nRes.data || { notifications: [], unreadCount: 0 });
      setPrefs(pRes.data?.preferences || null);
      setTickets(tRes.data?.tickets || []);
      setEvents(evRes.data?.events || []);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }, [unreadOnly]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function savePrefs(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await notificationService.updatePreferences({
        inAppEnabled: prefs.inAppEnabled,
        emailEnabled: prefs.emailEnabled,
        registrationUpdates: prefs.registrationUpdates,
        paymentUpdates: prefs.paymentUpdates,
        eventUpdates: prefs.eventUpdates,
        volunteerUpdates: prefs.volunteerUpdates,
        certificateUpdates: prefs.certificateUpdates,
        announcementsEnabled: prefs.announcementsEnabled,
      });
      setMsg({ type: 'success', text: 'Notification preferences saved.' });
      await loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function submitTicket(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await supportService.createTicket({
        assignedRole: ticketForm.assignedRole,
        eventId: ticketForm.eventId ? Number(ticketForm.eventId) : null,
        subject: ticketForm.subject,
        message: ticketForm.message,
      });
      setTicketForm({ assignedRole: 'Admin', eventId: '', subject: '', message: '' });
      setMsg({ type: 'success', text: res.message || 'Support ticket submitted.' });
      await loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function sendTicketResponse(ticketId) {
    const draft = replyState[ticketId] || {};
    if (!draft.responseNotes) return;
    setMsg({ type: '', text: '' });
    try {
      await supportService.respondTicket(ticketId, {
        status: draft.status || 'Resolved',
        responseNotes: draft.responseNotes,
      });
      setMsg({ type: 'success', text: 'Response sent and requester notified.' });
      await loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Notifications &amp; Support Center</h1>
          <p className="text-xs text-slate-500">
            In-app notification history, email delivery status, notification preferences, and support tickets
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            ['inbox', `Inbox (${inbox.unreadCount || 0})`, Bell],
            ['preferences', 'Preferences', Sliders],
            ['support', `Support Tickets (${tickets.length})`, LifeBuoy],
          ].map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === key
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {msg.text && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            msg.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      {tab === 'inbox' && (
        <Card
          title="Notification History"
          action={
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={unreadOnly}
                  onChange={(e) => setUnreadOnly(e.target.checked)}
                />
                Unread Only
              </label>
              <button
                type="button"
                onClick={() => notificationService.markAllRead().then(loadAll)}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark All Read
              </button>
            </div>
          }
        >
          {(inbox.notifications || []).length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">No notifications in your inbox.</p>
          ) : (
            <div className="space-y-3 text-xs">
              {inbox.notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-3.5 ${
                    n.isRead ? 'border-slate-200 bg-white' : 'border-emerald-300 bg-emerald-50/40'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-sm text-slate-900">{n.title}</strong>
                        <StatusPill variant="info" label={n.triggerType} />
                        <StatusPill
                          variant={
                            n.emailStatus === 'Delivered'
                              ? 'success'
                              : n.emailStatus === 'Failed'
                                ? 'error'
                                : 'neutral'
                          }
                          label={`Email: ${n.emailStatus}`}
                        />
                      </div>
                      <p className="mt-1 text-slate-600">{n.message}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {new Date(n.createdAt).toLocaleString()}
                        {n.eventTitle ? ` · Event: ${n.eventTitle}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {!n.isRead && (
                        <button
                          type="button"
                          onClick={() => notificationService.markRead(n.id).then(loadAll)}
                          className="rounded border border-slate-300 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Mark Read
                        </button>
                      )}
                      {n.sendEmail && n.emailStatus !== 'Delivered' && (
                        <button
                          type="button"
                          onClick={() =>
                            notificationService
                              .retryEmail(n.id)
                              .then((r) => {
                                setMsg({ type: 'success', text: r.message });
                                return loadAll();
                              })
                              .catch((err) => setMsg({ type: 'error', text: err.message }))
                          }
                          className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Retry Email
                        </button>
                      )}
                      {n.linkUrl && (
                        <Link
                          to={n.linkUrl}
                          className="rounded bg-slate-900 px-2.5 py-1 font-semibold text-white"
                        >
                          Open
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'preferences' && prefs && (
        <Card title="14.2 Channel & Trigger Notification Preferences" action={<Mail className="h-4 w-4 text-emerald-600" />}>
          <form onSubmit={savePrefs} className="grid gap-3 text-xs sm:grid-cols-2">
            {[
              ['inAppEnabled', 'Enable In-App Notifications'],
              ['emailEnabled', 'Enable Email Notifications'],
              ['registrationUpdates', 'Registration Submissions & Confirmations'],
              ['paymentUpdates', 'Payment Receipts & Refund Status Updates'],
              ['eventUpdates', 'Event Approvals, Venue/Schedule Changes & Cancellations'],
              ['volunteerUpdates', 'Volunteer Shift Assignments & Task Updates'],
              ['certificateUpdates', 'Certificate Issuance & Reissues'],
              ['announcementsEnabled', 'Event Announcements & Organizer Bulk Messages'],
            ].map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-3"
              >
                <span className="font-semibold text-slate-800">{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(prefs[key])}
                  onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                />
              </label>
            ))}
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white"
              >
                Save Preferences
              </button>
            </div>
          </form>
        </Card>
      )}

      {tab === 'support' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="14.3 Open Support Request / Contact Organizer or Admin">
            <form onSubmit={submitTicket} className="space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={ticketForm.assignedRole}
                  onChange={(e) => setTicketForm((p) => ({ ...p, assignedRole: e.target.value }))}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="Admin">Route to Platform Admin</option>
                  <option value="Organizer">Route to Event Organizer</option>
                </select>
                <select
                  value={ticketForm.eventId}
                  onChange={(e) => setTicketForm((p) => ({ ...p, eventId: e.target.value }))}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">General Platform (No Specific Event)</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                required
                placeholder="Ticket Subject"
                value={ticketForm.subject}
                onChange={(e) => setTicketForm((p) => ({ ...p, subject: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={4}
                required
                placeholder="Describe your question, registration issue, or organizer inquiry..."
                value={ticketForm.message}
                onChange={(e) => setTicketForm((p) => ({ ...p, message: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white"
              >
                Submit Support Ticket
              </button>
            </form>
          </Card>

          <Card title={`Tracked Tickets (${tickets.length})`}>
            {tickets.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">No support tickets logged yet.</p>
            ) : (
              <div className="space-y-3 text-xs">
                {tickets.map((t) => (
                  <div key={t.id} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-indigo-700">
                        {t.ticketCode || `#${t.id}`} · {t.assignedRole}
                      </span>
                      <StatusPill
                        variant={
                          t.status === 'Resolved'
                            ? 'success'
                            : t.status === 'InReview'
                              ? 'warning'
                              : 'info'
                        }
                        label={t.status}
                      />
                    </div>
                    <p className="mt-1 font-bold text-slate-900">{t.subject}</p>
                    {t.eventTitle && (
                      <p className="text-[11px] text-emerald-700">Event: {t.eventTitle}</p>
                    )}
                    <p className="mt-1 text-slate-600">{t.message}</p>
                    {t.responseNotes && (
                      <div className="mt-2 rounded-lg bg-slate-50 p-2 text-slate-800">
                        <strong>Response ({t.respondedBy || 'Support'}):</strong> {t.responseNotes}
                      </div>
                    )}
                    {canRespond && t.status !== 'Resolved' && (
                      <div className="mt-2 flex flex-wrap gap-2 border-t border-slate-100 pt-2">
                        <select
                          value={replyState[t.id]?.status || 'Resolved'}
                          onChange={(e) =>
                            setReplyState((p) => ({
                              ...p,
                              [t.id]: { ...p[t.id], status: e.target.value },
                            }))
                          }
                          className="rounded border border-slate-300 px-2 py-1 text-[11px]"
                        >
                          <option value="InReview">InReview</option>
                          <option value="Resolved">Resolved</option>
                        </select>
                        <input
                          type="text"
                          placeholder="Write reply note..."
                          value={replyState[t.id]?.responseNotes || ''}
                          onChange={(e) =>
                            setReplyState((p) => ({
                              ...p,
                              [t.id]: { ...p[t.id], responseNotes: e.target.value },
                            }))
                          }
                          className="flex-1 rounded border border-slate-300 px-2 py-1 text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => sendTicketResponse(t.id)}
                          className="rounded bg-slate-900 px-2.5 py-1 font-semibold text-white"
                        >
                          Reply
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

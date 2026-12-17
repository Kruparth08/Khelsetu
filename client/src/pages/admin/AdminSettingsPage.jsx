import { useEffect, useState } from 'react';
import { MessageSquare, Settings, Sliders } from 'lucide-react';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { adminService } from '../../services/adminService';

export function AdminSettingsPage() {
  const [tab, setTab] = useState('feedback');
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [feedbacks, setFeedbacks] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [replyDrafts, setReplyDrafts] = useState({});

  const [settingsBundle, setSettingsBundle] = useState(null);
  const [settingsForm, setSettingsForm] = useState({
    platformName: 'KhelSetu',
    tagline: '',
    supportEmail: 'support@khelsetu.in',
    supportPhone: '',
    address: '',
    emailSenderName: 'KhelSetu Events',
    emailSenderAddress: 'noreply@khelsetu.in',
    paymentGatewayMode: 'test',
    defaultPlatformFeePercent: 5,
  });

  async function loadAll() {
    try {
      const [fbRes, inqRes, setRes] = await Promise.all([
        adminService.listFeedbacks(),
        adminService.listInquiries(),
        adminService.getSettings(),
      ]);
      setFeedbacks(fbRes.data?.feedbacks || []);
      setInquiries(inqRes.data?.inquiries || []);
      const bundle = setRes.data;
      setSettingsBundle(bundle);
      if (bundle?.settings) {
        setSettingsForm({
          platformName: bundle.settings.platformName || 'KhelSetu',
          tagline: bundle.settings.tagline || '',
          supportEmail: bundle.settings.supportEmail || 'support@khelsetu.in',
          supportPhone: bundle.settings.supportPhone || '',
          address: bundle.settings.address || '',
          emailSenderName: bundle.settings.emailSenderName || 'KhelSetu Events',
          emailSenderAddress: bundle.settings.emailSenderAddress || 'noreply@khelsetu.in',
          paymentGatewayMode: bundle.settings.paymentGatewayMode || 'test',
          defaultPlatformFeePercent: bundle.settings.defaultPlatformFeePercent ?? 5,
        });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function moderate(id, payload) {
    setMsg({ type: '', text: '' });
    try {
      await adminService.moderateFeedback(id, payload);
      setMsg({ type: 'success', text: 'Feedback updated.' });
      await loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function savePlatformSettings(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await adminService.updateSettings({
        ...settingsForm,
        defaultPlatformFeePercent: Number(settingsForm.defaultPlatformFeePercent),
      });
      setMsg({ type: 'success', text: 'Platform configuration saved.' });
      await loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'feedback', label: 'Feedback Moderation', icon: MessageSquare },
          { key: 'inquiries', label: 'Contact Inquiries', icon: Sliders },
          { key: 'settings', label: 'Platform, Templates & Gateway', icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
                tab === item.key
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {msg.text && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-sm ${
            msg.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      {tab === 'feedback' && (
        <Card
          title="Event Feedback & Review Moderation"
          subtitle="Approve reviews for public homepage display, hide inappropriate comments, or post official replies"
        >
          <div className="space-y-3">
            {feedbacks.map((fb) => (
              <div key={fb.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="text-sm text-slate-900">{fb.authorName}</strong>{' '}
                    <span className="text-slate-500">
                      ({fb.authorRoleLabel || 'Participant'}) · Rating: {fb.rating}/5
                    </span>
                    {fb.event && (
                      <p className="text-[11px] text-emerald-700">Event: {fb.event.title}</p>
                    )}
                  </div>
                  <div className="flex gap-1.5">
                    <StatusPill
                      variant={fb.isHidden ? 'error' : fb.isApproved ? 'success' : 'warning'}
                      label={fb.isHidden ? 'Hidden' : fb.isApproved ? 'Approved' : 'Pending'}
                    />
                  </div>
                </div>
                <p className="mt-2 text-sm text-slate-700">{fb.comment}</p>
                {fb.adminReply && (
                  <p className="mt-2 rounded-lg bg-slate-50 p-2 text-slate-700">
                    <strong>Admin Reply:</strong> {fb.adminReply}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      moderate(fb.id, { isApproved: !fb.isApproved, isHidden: false })
                    }
                    className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800"
                  >
                    {fb.isApproved ? 'Revoke Approval' : 'Approve & Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => moderate(fb.id, { isHidden: !fb.isHidden })}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700"
                  >
                    {fb.isHidden ? 'Unhide' : 'Hide Review'}
                  </button>
                  <input
                    type="text"
                    placeholder="Write official reply..."
                    value={replyDrafts[fb.id] ?? fb.adminReply ?? ''}
                    onChange={(e) =>
                      setReplyDrafts((p) => ({ ...p, [fb.id]: e.target.value }))
                    }
                    className="min-w-[200px] flex-1 rounded-lg border border-slate-300 px-2.5 py-1"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      moderate(fb.id, { adminReply: replyDrafts[fb.id] ?? fb.adminReply ?? '' })
                    }
                    className="rounded-lg bg-slate-900 px-3 py-1 font-semibold text-white"
                  >
                    Save Reply
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'inquiries' && (
        <Card title="Public Contact Inquiries" subtitle="Track visitor and organizer questions">
          {inquiries.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No inquiries yet.</p>
          ) : (
            <div className="space-y-3">
              {inquiries.map((inq) => (
                <div key={inq.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="text-sm text-slate-900">{inq.subject}</strong>
                      <p className="text-slate-500">
                        From {inq.name} ({inq.email})
                      </p>
                    </div>
                    <select
                      value={inq.status}
                      onChange={(e) =>
                        adminService.updateInquiryStatus(inq.id, e.target.value).then(loadAll)
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium"
                    >
                      <option value="New">New</option>
                      <option value="InReview">InReview</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>
                  <p className="mt-2 text-sm text-slate-700">{inq.message}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'settings' && (
        <div className="space-y-6">
          <Card title="Platform, Email & Payment Settings">
            <form onSubmit={savePlatformSettings} className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Platform Name</label>
                <input
                  type="text"
                  value={settingsForm.platformName}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, platformName: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Support Email</label>
                <input
                  type="email"
                  value={settingsForm.supportEmail}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, supportEmail: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Email Sender Name
                </label>
                <input
                  type="text"
                  value={settingsForm.emailSenderName}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, emailSenderName: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Email Sender Address
                </label>
                <input
                  type="email"
                  value={settingsForm.emailSenderAddress}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, emailSenderAddress: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Payment Gateway Mode
                </label>
                <select
                  value={settingsForm.paymentGatewayMode}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, paymentGatewayMode: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="test">Test / Sandbox</option>
                  <option value="live">Live Production</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Default Platform Fee (%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={50}
                  value={settingsForm.defaultPlatformFeePercent}
                  onChange={(e) =>
                    setSettingsForm((p) => ({
                      ...p,
                      defaultPlatformFeePercent: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Save Settings
                </button>
              </div>
            </form>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Certificate Templates">
              <div className="space-y-2 text-xs">
                {(settingsBundle?.certificateTemplates || []).map((t) => (
                  <div key={t.id} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center justify-between">
                      <strong className="text-slate-900">{t.name}</strong>
                      <StatusPill variant="info" label={t.type} />
                    </div>
                    <p className="mt-1 text-slate-600">{t.bodyTemplate}</p>
                  </div>
                ))}
              </div>
            </Card>

            <Card title="Notification Templates">
              <div className="space-y-2 text-xs">
                {(settingsBundle?.notificationTemplates || []).map((t) => (
                  <div key={t.id} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center justify-between">
                      <strong className="text-slate-900">{t.name}</strong>
                      <StatusPill variant="info" label={t.code} />
                    </div>
                    <p className="mt-1 text-slate-600">{t.subject}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Megaphone,
  Save,
  Users,
} from 'lucide-react';
import { useParams } from 'react-router-dom';
import { EventBibAttendanceWorkspace } from '../../components/events/EventBibAttendanceWorkspace';
import { EventBudgetWorkspace } from '../../components/events/EventBudgetWorkspace';
import { EventMediaSponsorWorkspace } from '../../components/events/EventMediaSponsorWorkspace';
import { EventOperationsWorkspace } from '../../components/events/EventOperationsWorkspace';
import { EventResultsCertificatesWorkspace } from '../../components/events/EventResultsCertificatesWorkspace';
import { OrganizerVolunteersTab } from '../../components/events/OrganizerVolunteersTab';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { createBudgetApi } from '../../services/phase13_14_15Service';
import { organizerService } from '../../services/organizerService';

export function OrganizerEventManagePage() {
  const { id } = useParams();
  const [tab, setTab] = useState('details');
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [participantSearch, setParticipantSearch] = useState('');
  const [editForm, setEditForm] = useState({
    maxCapacity: 100,
    waitlistEnabled: false,
    rules: '',
    requiredDocuments: '',
    cancellationPolicy: '',
    registrationFee: 0,
  });

  const [annForm, setAnnForm] = useState({
    title: '',
    message: '',
    audience: 'All',
    sendEmail: true,
  });
  const [fieldForm, setFieldForm] = useState({
    label: '',
    fieldKey: '',
    fieldType: 'text',
    options: '',
    isRequired: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await organizerService.getEventWorkspace(id, {
        search: participantSearch,
      });
      setWorkspace(res.data);
      const ev = res.data?.event;
      if (ev) {
        setEditForm({
          maxCapacity: ev.maxCapacity,
          waitlistEnabled: Boolean(ev.waitlistEnabled),
          rules: ev.rules || '',
          requiredDocuments: ev.requiredDocuments || '',
          cancellationPolicy: ev.cancellationPolicy || '',
          registrationFee: ev.registrationFee ?? 0,
        });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [id, participantSearch]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveManagedDetails(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await organizerService.updateManagedEvent(id, {
        maxCapacity: Number(editForm.maxCapacity),
        waitlistEnabled: Boolean(editForm.waitlistEnabled),
        rules: editForm.rules,
        requiredDocuments: editForm.requiredDocuments,
        cancellationPolicy: editForm.cancellationPolicy,
        registrationFee: Number(editForm.registrationFee),
      });
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function sendAnnouncement(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const bulkApi = createBudgetApi('/api/organizer');
      const res = await bulkApi.sendBulkMessage(id, {
        title: annForm.title,
        message: annForm.message,
        audience: annForm.audience,
        sendEmail: Boolean(annForm.sendEmail),
      });
      setAnnForm({ title: '', message: '', audience: 'All', sendEmail: true });
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  function downloadSummaryCsv() {
    if (!workspace) return;
    const rows = [
      ['Code', 'Participant', 'Email', 'Status', 'Attendance', 'BIB', 'Fee'],
      ...workspace.registrations.map((r) => [
        r.registrationCode,
        r.participant.name,
        r.participant.email,
        r.status,
        r.attendanceStatus,
        r.bibNumber || '',
        r.feeAmount,
      ]),
    ];
    const csv = rows.map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `event-${id}-summary.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading && !workspace) {
    return <p className="py-12 text-center text-sm text-slate-500">Loading event workspace...</p>;
  }

  const ev = workspace?.event;
  if (!ev) {
    return <p className="py-12 text-center text-sm text-rose-600">{msg.text || 'Event not found'}</p>;
  }

  return (
    <div className="space-y-6">
      <Card
        title={ev.title}
        subtitle={`${ev.category?.name || ''} · ${ev.venue?.city || 'TBD'} · ${ev.registeredCount}/${ev.maxCapacity} registered`}
        action={
          <div className="flex flex-wrap gap-2">
            <StatusPill
              variant={ev.approvalStatus === 'Approved' ? 'success' : 'warning'}
              label={ev.approvalStatus}
            />
            <StatusPill
              variant={ev.publicationStatus === 'Published' ? 'success' : 'neutral'}
              label={ev.publicationStatus}
            />
          </div>
        }
      >
        <div className="flex flex-wrap gap-2">
          {[
            ['details', 'Details & Re-Approval'],
            ['approvals', `Approvals (${ev.approvals?.length || 0})`],
            ['participants', `Participants (${workspace.registrations.length})`],
            ['bibs', 'BIBs & QR Check-In'],
            ['operations', 'Schedule, Fixtures & Ops'],
            ['results', 'Results & Certs'],
            ['media', 'Sponsors & Gallery'],
            ['budget', 'Budget & Expenses'],
            ['volunteers', `Volunteers (${workspace.volunteers.length})`],
            ['announcements', `Announcements (${ev.announcements?.length || 0})`],
            ['finance', 'Payments, Refunds & Budget'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === key
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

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

      {tab === 'details' && (
        <Card title="Edit Permitted Event Fields">
          {ev.approvalStatus === 'Approved' && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Updating capacity, rules, or required documents keeps approval intact. Modifying{' '}
                <strong>registration fee</strong>, venue, dates, or eligibility on an approved event
                automatically triggers Admin re-approval.
              </span>
            </div>
          )}
          <form onSubmit={saveManagedDetails} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Max Capacity (min {ev.registeredCount})
                </label>
                <input
                  type="number"
                  min={ev.registeredCount}
                  value={editForm.maxCapacity}
                  onChange={(e) => setEditForm((p) => ({ ...p, maxCapacity: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Registration Fee (INR — triggers re-approval if changed)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editForm.registrationFee}
                  onChange={(e) => setEditForm((p) => ({ ...p, registrationFee: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={editForm.waitlistEnabled}
                onChange={(e) => setEditForm((p) => ({ ...p, waitlistEnabled: e.target.checked }))}
              />
              Allow Waitlist registrations when event capacity is full
            </label>
            <div>
              <label className="block text-xs font-medium text-slate-700">Rules</label>
              <textarea
                rows={3}
                value={editForm.rules}
                onChange={(e) => setEditForm((p) => ({ ...p, rules: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Required Documents</label>
                <input
                  type="text"
                  value={editForm.requiredDocuments}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, requiredDocuments: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Cancellation Policy</label>
                <input
                  type="text"
                  value={editForm.cancellationPolicy}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, cancellationPolicy: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Save className="h-4 w-4" />
              Save Changes
            </button>
          </form>
        </Card>
      )}

      {tab === 'details' && (
        <Card
          title="Custom Registration Form Fields"
          subtitle="Configure additional participant questions shown during event checkout"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await organizerService.addRegistrationField(id, {
                  label: fieldForm.label,
                  fieldKey: fieldForm.fieldKey,
                  fieldType: fieldForm.fieldType,
                  options: fieldForm.options
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                  isRequired: fieldForm.isRequired,
                });
                setFieldForm({
                  label: '',
                  fieldKey: '',
                  fieldType: 'text',
                  options: '',
                  isRequired: false,
                });
                setMsg({ type: 'success', text: 'Custom registration field added.' });
                await load();
              } catch (err) {
                setMsg({ type: 'error', text: err.message });
              }
            }}
            className="mb-4 grid gap-3 sm:grid-cols-6"
          >
            <input
              type="text"
              required
              placeholder="Field Label"
              value={fieldForm.label}
              onChange={(e) => setFieldForm((p) => ({ ...p, label: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              required
              placeholder="key_name"
              value={fieldForm.fieldKey}
              onChange={(e) => setFieldForm((p) => ({ ...p, fieldKey: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
            />
            <select
              value={fieldForm.fieldType}
              onChange={(e) => setFieldForm((p) => ({ ...p, fieldType: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="text">Text</option>
              <option value="number">Number</option>
              <option value="select">Select</option>
            </select>
            <input
              type="text"
              placeholder="Options (comma-sep)"
              value={fieldForm.options}
              onChange={(e) => setFieldForm((p) => ({ ...p, options: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <label className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={fieldForm.isRequired}
                onChange={(e) => setFieldForm((p) => ({ ...p, isRequired: e.target.checked }))}
              />
              Required
            </label>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Add Field
            </button>
          </form>
          <div className="space-y-1.5 text-xs">
            {(ev.registrationFields || []).map((rf) => (
              <div key={rf.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                <span>
                  <strong>{rf.label}</strong> ({rf.fieldType}) · <code>{rf.fieldKey}</code>
                </span>
                <button
                  type="button"
                  onClick={() => organizerService.removeRegistrationField(id, rf.id).then(load)}
                  className="text-rose-600 hover:underline"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'approvals' && (
        <Card title="Approval History & Reviewer Remarks">
          {(ev.approvals || []).length === 0 ? (
            <p className="text-xs text-slate-500">No approval actions logged yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {ev.approvals.map((a) => (
                <li key={a.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between">
                    <StatusPill variant="info" label={a.decision} />
                    <span className="text-slate-400">
                      {new Date(a.createdAt).toLocaleString()}
                    </span>
                  </div>
                  {a.remarks && <p className="mt-1.5 text-slate-700">{a.remarks}</p>}
                  {a.reviewer && (
                    <p className="mt-0.5 text-[11px] text-slate-500">Reviewer: {a.reviewer.name}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'participants' && (
        <Card
          title="Registered Participants"
          action={
            <button
              type="button"
              onClick={downloadSummaryCsv}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          }
        >
          <div className="mb-3 flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={participantSearch}
              onChange={(e) => setParticipantSearch(e.target.value)}
              placeholder="Filter by code, name, or email..."
              className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          {workspace.registrations.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">No registrations yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 font-semibold text-slate-500 uppercase">
                    <th className="py-2 pr-3">Code</th>
                    <th className="py-2 pr-3">Participant</th>
                    <th className="py-2 pr-3">BIB</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Attendance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {workspace.registrations.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2 pr-3 font-mono">{r.registrationCode}</td>
                      <td className="py-2 pr-3">
                        <p className="font-semibold text-slate-900">{r.participant.name}</p>
                        <p className="text-slate-500">{r.participant.email}</p>
                        {r.team && (
                          <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">
                            Team: {r.team.teamName}
                            {r.teamRegistration?.members?.length
                              ? ` (${r.teamRegistration.members.length} members)`
                              : ''}
                          </p>
                        )}
                      </td>
                      <td className="py-2 pr-3">{r.bibNumber || '—'}</td>
                      <td className="py-2 pr-3">
                        <span>{r.status}</span>
                        {r.status === 'Waitlisted' && (
                          <button
                            type="button"
                            onClick={() =>
                              organizerService
                                .promoteWaitlist(id, r.id)
                                .then((res) => {
                                  setMsg({ type: 'success', text: res.message });
                                  return load();
                                })
                                .catch((err) => setMsg({ type: 'error', text: err.message }))
                            }
                            className="ml-2 rounded bg-sky-600 px-2 py-0.5 text-[11px] font-semibold text-white"
                          >
                            Promote
                          </button>
                        )}
                      </td>
                      <td className="py-2">{r.attendanceStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'volunteers' && (
        <OrganizerVolunteersTab
          eventId={id}
          volunteers={workspace.volunteers}
          onRefresh={load}
          setMsg={setMsg}
        />
      )}

      {tab === 'announcements' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Send Event Announcement" action={<Megaphone className="h-4 w-4 text-emerald-600" />}>
            <form onSubmit={sendAnnouncement} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Announcement Title"
                value={annForm.title}
                onChange={(e) => setAnnForm((p) => ({ ...p, title: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={annForm.audience}
                onChange={(e) => setAnnForm((p) => ({ ...p, audience: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="All">All Participants &amp; Volunteers</option>
                <option value="Participants">Participants Only</option>
                <option value="Volunteers">Volunteers Only</option>
                <option value="CheckedIn">Checked-In Participants Only</option>
              </select>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(annForm.sendEmail)}
                  onChange={(e) => setAnnForm((p) => ({ ...p, sendEmail: e.target.checked }))}
                />
                Also deliver email notification to recipients (respecting user preferences)
              </label>
              <textarea
                rows={4}
                required
                placeholder="Message details..."
                value={annForm.message}
                onChange={(e) => setAnnForm((p) => ({ ...p, message: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Broadcast Announcement
              </button>
            </form>
          </Card>

          <Card title="Sent Announcements">
            <div className="space-y-2.5 text-xs">
              {(ev.announcements || []).map((an) => (
                <div key={an.id} className="rounded-xl border p-3">
                  <div className="flex justify-between">
                    <strong className="text-slate-900">{an.title}</strong>
                    <StatusPill variant="info" label={an.audience} />
                  </div>
                  <p className="mt-1 text-slate-600">{an.message}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'finance' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-4">
            <Card title="Registration Income">
              <p className="text-xl font-bold text-slate-900">
                ₹{workspace.financialReport.registrationRevenue.toLocaleString('en-IN')}
              </p>
            </Card>
            <Card title="Sponsorship Income">
              <p className="text-xl font-bold text-slate-900">
                ₹{workspace.financialReport.sponsorshipRevenue.toLocaleString('en-IN')}
              </p>
            </Card>
            <Card title="Actual Expenses">
              <p className="text-xl font-bold text-slate-900">
                ₹{workspace.financialReport.actualExpenses.toLocaleString('en-IN')}
              </p>
            </Card>
            <Card title="Net Balance">
              <p className="text-xl font-bold text-emerald-700">
                ₹{workspace.financialReport.netBalance.toLocaleString('en-IN')}
              </p>
            </Card>
          </div>

          <Card title={`Refund Requests (${workspace.refunds.length})`}>
            {workspace.refunds.length === 0 ? (
              <p className="text-xs text-slate-500">No refund requests submitted for this event.</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {workspace.refunds.map((rf) => (
                  <div key={rf.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
                    <div>
                      <p className="font-bold text-slate-900">
                        {rf.userName} · ₹{rf.amount.toLocaleString('en-IN')}
                      </p>
                      <p className="text-slate-500">{rf.reason || 'No reason provided'}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusPill variant="info" label={rf.status} />
                      {rf.status === 'Requested' && (
                        <>
                          <button
                            type="button"
                            onClick={() => organizerService.decideRefund(id, rf.id, 'Approved').then(load)}
                            className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => organizerService.decideRefund(id, rf.id, 'Rejected').then(load)}
                            className="rounded bg-rose-600 px-2.5 py-1 font-semibold text-white"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'bibs' && (
        <EventBibAttendanceWorkspace basePrefix="/api/organizer" eventId={id} />
      )}

      {tab === 'operations' && (
        <EventOperationsWorkspace basePrefix="/api/organizer" eventId={id} />
      )}

      {tab === 'results' && (
        <EventResultsCertificatesWorkspace basePrefix="/api/organizer" eventId={id} />
      )}

      {tab === 'media' && (
        <EventMediaSponsorWorkspace basePrefix="/api/organizer" eventId={id} />
      )}

      {tab === 'budget' && (
        <EventBudgetWorkspace basePrefix="/api/organizer" eventId={id} />
      )}
    </div>
  );
}

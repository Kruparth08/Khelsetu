import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileText,
  Trash2,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { organizerService } from '../../services/organizerService';

const APPROVAL_TONE = {
  Approved: 'success',
  Pending: 'warning',
  ChangesRequested: 'info',
  Rejected: 'error',
  Draft: 'neutral',
};

export function OrganizerDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState({ type: '', text: '' });
  const [draftToDelete, setDraftToDelete] = useState(null);
  const [deletingDraft, setDeletingDraft] = useState(false);

  const loadOverview = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const res = await organizerService.getOverview();
      setData(res.data || null);
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to load organizer dashboard.' });
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function handleConfirmDeleteDraft() {
    if (!draftToDelete) return;
    setDeletingDraft(true);
    setNotice({ type: '', text: '' });
    const target = draftToDelete;
    try {
      const res = await organizerService.deleteDraft(target.id);
      setData((prev) => {
        if (!prev) return prev;
        const nextPerformance = (prev.eventPerformance || []).filter((ev) => ev.id !== target.id);
        const prevMetrics = prev.metrics || {};
        const prevByApproval = prevMetrics.byApproval || {};
        return {
          ...prev,
          metrics: {
            ...prevMetrics,
            totalEvents: Math.max(0, Number(prevMetrics.totalEvents || 0) - 1),
            byApproval: {
              ...prevByApproval,
              Draft: Math.max(0, Number(prevByApproval.Draft || 0) - 1),
            },
          },
          eventPerformance: nextPerformance,
        };
      });
      setDraftToDelete(null);
      setNotice({
        type: 'success',
        text: res.message || `Draft event "${target.title}" deleted successfully.`,
      });
      await loadOverview({ silent: true });
    } catch (err) {
      setDraftToDelete(null);
      setNotice({
        type: 'error',
        text: err.message || 'Failed to delete draft event.',
      });
    } finally {
      setDeletingDraft(false);
    }
  }

  const m = data?.metrics || {};
  const byApp = m.byApproval || {};
  const byExec = m.byExecution || {};
  const draftEvents = (data?.eventPerformance || []).filter(
    (ev) => ev.approvalStatus === 'Draft' && ev.publicationStatus === 'Unpublished'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {data?.profile?.organizationName || 'Organizer Dashboard'}
          </h1>
          <p className="text-sm text-slate-500">
            Track event requests, registrations, revenue, and volunteer operations
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusPill
            variant={data?.profile?.isApproved ? 'success' : 'warning'}
            label={data?.profile?.isApproved ? 'Verified Organizer' : 'Verification Pending'}
          />
          <Link
            to="/organizer/events/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <CalendarPlus className="h-4 w-4" />
            Create Event Wizard
          </Link>
        </div>
      </div>

      {notice.text && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            notice.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* 5.2 KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card title="Events by Approval" action={<ClipboardList className="h-4 w-4 text-emerald-600" />}>
          <p className="text-2xl font-bold text-slate-900">
            {loading ? '—' : m.totalEvents ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Draft: {byApp.Draft ?? 0} · Submitted: {byApp.Pending ?? 0} · Changes:{' '}
            {byApp.ChangesRequested ?? 0} · Approved: {byApp.Approved ?? 0}
          </p>
        </Card>

        <Card title="Published & Schedule" action={<CheckCircle2 className="h-4 w-4 text-emerald-600" />}>
          <p className="text-2xl font-bold text-slate-900">
            {loading ? '—' : m.publishedEvents ?? 0} Published
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Upcoming: {byExec.Upcoming ?? 0} · Ongoing: {byExec.Ongoing ?? 0} · Completed:{' '}
            {byExec.Completed ?? 0}
          </p>
        </Card>

        <Card title="Registrations & Volunteers" action={<Users className="h-4 w-4 text-sky-600" />}>
          <p className="text-2xl font-bold text-slate-900">
            {loading ? '—' : m.totalRegistrations ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Volunteer Assignments: {m.volunteerAssignments ?? 0}
          </p>
        </Card>

        <Card title="Registration Revenue" action={<CreditCard className="h-4 w-4 text-emerald-600" />}>
          <p className="text-2xl font-bold text-slate-900">
            ₹{loading ? '—' : Number(m.totalRevenue || 0).toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Paid: {m.paymentCounts?.Success ?? 0} · Pending: {m.paymentCounts?.Pending ?? 0}
          </p>
        </Card>
      </div>

      {/* Draft Events */}
      <Card
        title="Draft Events"
        subtitle="Continue working on unpublished drafts or permanently delete unwanted drafts"
        action={
          <Link
            to="/organizer/events?approvalStatus=Draft"
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            View All Drafts →
          </Link>
        }
      >
        {loading ? (
          <p className="py-6 text-center text-sm text-slate-500">Loading draft events...</p>
        ) : draftEvents.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center">
            <FileText className="mb-2 h-6 w-6 text-slate-400" />
            <p className="text-sm font-medium text-slate-700">No draft events right now.</p>
            <p className="mt-1 text-xs text-slate-500">
              Start a new event draft whenever you are ready to plan your next tournament.
            </p>
            <Link
              to="/organizer/events/new"
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              Create Draft Event
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {draftEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-emerald-200 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{ev.title}</h3>
                    <StatusPill variant="neutral" label="Draft" />
                    <StatusPill variant="neutral" label="Unpublished" />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {ev.category || 'Sports'} · {ev.city || 'Venue pending'} ·{' '}
                    {new Date(ev.startDate).toLocaleDateString('en-IN')} · Capacity{' '}
                    {ev.maxCapacity}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <Link
                    to={`/organizer/events/${ev.id}/edit`}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Edit Draft
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDraftToDelete(ev)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 font-semibold text-rose-700 transition hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Event Performance Summaries */}
      <Card
        title="Event Performance Summaries"
        subtitle="Manage post-approval operations or continue draft wizard submissions"
      >
        {(data?.eventPerformance || []).length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            No events created yet.{' '}
            <Link to="/organizer/events/new" className="font-semibold text-emerald-700 hover:underline">
              Launch the 9-Step Event Wizard →
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 font-semibold text-slate-500 uppercase">
                  <th className="py-2.5 pr-4">Event</th>
                  <th className="py-2.5 pr-4">Approval</th>
                  <th className="py-2.5 pr-4">Visibility</th>
                  <th className="py-2.5 pr-4">Registrations</th>
                  <th className="py-2.5 pr-4">Volunteers</th>
                  <th className="py-2.5">Workspace</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.eventPerformance.map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-3 pr-4">
                      <p className="text-sm font-semibold text-slate-900">{ev.title}</p>
                      <p className="text-slate-500">
                        {ev.category} · {ev.city || 'TBD'} ·{' '}
                        {new Date(ev.startDate).toLocaleDateString('en-IN')}
                      </p>
                    </td>
                    <td className="py-3 pr-4">
                      <StatusPill
                        variant={APPROVAL_TONE[ev.approvalStatus] || 'neutral'}
                        label={ev.approvalStatus}
                      />
                    </td>
                    <td className="py-3 pr-4">
                      <StatusPill
                        variant={ev.publicationStatus === 'Published' ? 'success' : 'neutral'}
                        label={`${ev.publicationStatus} (${ev.executionStatus})`}
                      />
                    </td>
                    <td className="py-3 pr-4 font-medium text-slate-700">
                      {ev.registeredCount}/{ev.maxCapacity}
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{ev.volunteerCount}</td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-2">
                        {['Draft', 'ChangesRequested', 'Rejected'].includes(ev.approvalStatus) && (
                          <Link
                            to={`/organizer/events/${ev.id}/edit`}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Edit Draft
                          </Link>
                        )}
                        {ev.approvalStatus === 'Draft' && ev.publicationStatus === 'Unpublished' && (
                          <button
                            type="button"
                            onClick={() => setDraftToDelete(ev)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        )}
                        <Link
                          to={`/organizer/events/${ev.id}/manage`}
                          className="rounded-lg bg-slate-900 px-2.5 py-1 font-semibold text-white hover:bg-slate-800"
                        >
                          Manage
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Recent Activity */}
      <Card
        title="Recent Organizer Activity"
        action={<Activity className="h-4 w-4 text-emerald-600" />}
      >
        {(data?.recentActivity || []).length === 0 ? (
          <p className="py-4 text-xs text-slate-500">No recent activity logged yet.</p>
        ) : (
          <ul className="space-y-2 text-xs">
            {data.recentActivity.map((log) => (
              <li
                key={log.id}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
              >
                <span className="font-medium text-slate-800">{log.action}</span>
                <span className="text-slate-500">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(draftToDelete)}
        title="Delete Draft Event"
        itemLabel={draftToDelete?.title}
        message="Are you sure you want to permanently delete this draft event? This action cannot be undone."
        cancelLabel="Cancel"
        confirmLabel="Delete"
        loading={deletingDraft}
        onCancel={() => {
          if (!deletingDraft) setDraftToDelete(null);
        }}
        onConfirm={handleConfirmDeleteDraft}
      />
    </div>
  );
}

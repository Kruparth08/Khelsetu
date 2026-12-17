import { useEffect, useState } from 'react';
import {
  Activity,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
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
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    organizerService
      .getOverview()
      .then((res) => {
        if (active) setData(res.data || null);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const m = data?.metrics || {};
  const byApp = m.byApproval || {};
  const byExec = m.byExecution || {};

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

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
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
                      <div className="flex gap-2">
                        {['Draft', 'ChangesRequested', 'Rejected'].includes(ev.approvalStatus) && (
                          <Link
                            to={`/organizer/events/${ev.id}/edit`}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Edit Draft
                          </Link>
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
    </div>
  );
}

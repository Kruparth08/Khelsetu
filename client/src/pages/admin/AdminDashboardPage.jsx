import { useEffect, useState } from 'react';
import {
  Activity,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { adminService } from '../../services/adminService';

export function AdminDashboardPage() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    adminService
      .getOverview()
      .then((res) => {
        if (active) setOverview(res.data || null);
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

  const users = overview?.users || {};
  const events = overview?.events || {};
  const regs = overview?.registrations || {};
  const payments = overview?.payments || {};
  const monthly = overview?.charts?.monthly || [];
  const sportDist = overview?.charts?.sportDistribution || [];

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card title="Users & Roles" action={<Users className="h-4 w-4 text-indigo-600" />}>
          <p className="text-2xl font-bold text-slate-900">
            {loading ? '—' : users.totalUsers ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Org: {users.byRole?.Organizer ?? 0} · Part: {users.byRole?.Participant ?? 0} · Vol:{' '}
            {users.byRole?.Volunteer ?? 0}
          </p>
        </Card>

        <Card
          title="Events Lifecycle"
          action={<CalendarClock className="h-4 w-4 text-indigo-600" />}
        >
          <p className="text-2xl font-bold text-slate-900">
            {loading ? '—' : events.totalEvents ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Pending Review: <strong className="text-amber-700">{events.pendingApprovals ?? 0}</strong>{' '}
            · Upcoming: {events.byExecution?.Upcoming ?? 0} · Completed:{' '}
            {events.byExecution?.Completed ?? 0}
          </p>
        </Card>

        <Card
          title="Registrations & Check-In"
          action={<CheckCircle2 className="h-4 w-4 text-emerald-600" />}
        >
          <p className="text-2xl font-bold text-slate-900">
            {loading ? '—' : regs.total ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Checked In: {regs.checkedIn ?? 0} · Cancelled Events: {events.byExecution?.Cancelled ?? 0}
          </p>
        </Card>

        <Card
          title="Payments & Refunds"
          action={<CreditCard className="h-4 w-4 text-emerald-600" />}
        >
          <p className="text-2xl font-bold text-slate-900">
            ₹{loading ? '—' : Number(payments.totalRevenue || 0).toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Ok: {payments.byStatus?.Success ?? 0} · Pending: {payments.byStatus?.Pending ?? 0} ·
            Refunds Req: {payments.refundRequestsCount ?? 0}
          </p>
        </Card>
      </div>

      {/* Quick Admin Actions */}
      <Card
        title="Administration Shortcuts"
        subtitle="Jump directly to approvals, categories, content moderation, and user RBAC"
        action={<ShieldCheck className="h-5 w-5 text-indigo-600" />}
      >
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/admin/events"
            className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Event Approvals ({events.pendingApprovals ?? 0})
          </Link>
          <Link
            to="/admin/users"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Users &amp; RBAC
          </Link>
          <Link
            to="/admin/categories"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Sports Categories
          </Link>
          <Link
            to="/admin/content"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Sponsors, Gallery &amp; Blogs
          </Link>
          <Link
            to="/admin/settings"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Feedback &amp; Settings
          </Link>
        </div>
      </Card>

      {/* Recharts Analytics */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Monthly Events, Registrations & Revenue"
          subtitle="Last 6 months platform trend"
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="events" name="Events Created" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                <Bar
                  dataKey="registrations"
                  name="Registrations"
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title="Events by Sport Category"
          subtitle="Distribution across active disciplines"
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sportDist} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="events" name="Events" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Recent Platform Activity */}
      <Card
        title="Recent Platform Activity"
        subtitle="Latest administrative & security events from audit_logs"
        action={<Activity className="h-5 w-5 text-indigo-600" />}
      >
        {(overview?.recentActivity || []).length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">No recent activity recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[580px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 font-semibold text-slate-500 uppercase">
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Actor</th>
                  <th className="py-2">Entity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.recentActivity.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3 whitespace-nowrap text-slate-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2 pr-3">
                      <StatusPill variant="info" label={log.action} />
                    </td>
                    <td className="py-2 pr-3 text-slate-700">
                      {log.actor?.fullName || 'System / Visitor'}
                    </td>
                    <td className="py-2 text-slate-600">
                      {log.entityType} #{log.entityId || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

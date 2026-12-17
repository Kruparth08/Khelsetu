import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, FileText, Printer, RefreshCw } from 'lucide-react';
import { StatusPill } from '../common/StatusPill';
import { Card } from '../ui/Card';
import { createReportsApi } from '../../services/phase13_14_15Service';

const ADMIN_REPORT_TYPES = [
  { value: 'user_role', label: '1. User & Role Report' },
  { value: 'organizer', label: '2. Organizer Report' },
  { value: 'event', label: '3. Event Report' },
  { value: 'participant_registration', label: '4. Participant & Registration Report' },
  { value: 'volunteer_attendance', label: '5. Volunteer & Attendance Report' },
  { value: 'payment_refund', label: '6. Payment & Refund Report' },
  { value: 'sponsorship', label: '7. Sponsorship Report' },
  { value: 'event_revenue', label: '8. Event Revenue Report' },
  { value: 'event_performance', label: '9. Event Performance Report' },
];

const ORGANIZER_REPORT_TYPES = [
  { value: 'event_summary', label: '1. Event Summary Report' },
  { value: 'registration_participant', label: '2. Registration & Participant Report' },
  { value: 'attendance', label: '3. Attendance Report' },
  { value: 'volunteer', label: '4. Volunteer Report' },
  { value: 'payment_summary', label: '5. Payment Summary' },
  { value: 'budget_expense', label: '6. Budget & Expense Report' },
  { value: 'sponsorship', label: '7. Sponsorship Report' },
  { value: 'results', label: '8. Results Report' },
  { value: 'feedback_rating', label: '9. Feedback & Rating Report' },
];

export function ReportsAnalyticsWorkspace({ role = 'organizer' }) {
  const api = useMemo(() => createReportsApi(role), [role]);
  const reportOptions = role === 'admin' ? ADMIN_REPORT_TYPES : ORGANIZER_REPORT_TYPES;

  const [filters, setFilters] = useState({
    reportType: reportOptions[0].value,
    startDate: '',
    endDate: '',
    eventId: '',
    sport: '',
    city: '',
    status: '',
    page: 1,
    limit: 20,
  });

  const [analytics, setAnalytics] = useState(null);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [anRes, repRes] = await Promise.all([
        api.getAnalytics(filters),
        api.getReport(filters),
      ]);
      setAnalytics(anRes.data || null);
      setReport(repRes.data?.report || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [api, filters]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {role === 'admin' ? 'Admin' : 'Organizer'} Reports &amp; Analytics
          </h1>
          <p className="text-xs text-slate-500">
            Filterable operational analytics and exportable PDF, CSV, and print-ready reports
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={api.exportUrl(filters, 'csv')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
          <a
            href={api.exportUrl(filters, 'pdf')}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <FileText className="h-3.5 w-3.5" />
            Download PDF
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Report
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <Card title="Report Type & Filters" className="print:hidden">
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
          <div className="sm:col-span-2">
            <label className="font-semibold text-slate-700">Report Type</label>
            <select
              value={filters.reportType}
              onChange={(e) =>
                setFilters((p) => ({ ...p, reportType: e.target.value, page: 1 }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
            >
              {reportOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700">Event</label>
            <select
              value={filters.eventId}
              onChange={(e) => setFilters((p) => ({ ...p, eventId: e.target.value, page: 1 }))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="">All Events</option>
              {(analytics?.filterOptions?.events || []).map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700">From Date</label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value, page: 1 }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-700">To Date</label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value, page: 1 }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-700">Sport / City</label>
            <div className="mt-1 flex gap-1">
              <input
                type="text"
                placeholder="Sport"
                value={filters.sport}
                onChange={(e) => setFilters((p) => ({ ...p, sport: e.target.value, page: 1 }))}
                className="w-1/2 rounded-lg border border-slate-300 px-2 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="City"
                value={filters.city}
                onChange={(e) => setFilters((p) => ({ ...p, city: e.target.value, page: 1 }))}
                className="w-1/2 rounded-lg border border-slate-300 px-2 py-2 text-xs"
              />
            </div>
          </div>
        </div>
      </Card>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Analytics KPIs & Charts */}
      {analytics && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card title="Attendance Rate">
            <p className="text-2xl font-bold text-emerald-700">
              {analytics.attendanceAndCompletionRates?.attendanceRatePct || 0}%
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {analytics.attendanceAndCompletionRates?.checkedInCount || 0} checked in /{' '}
              {analytics.attendanceAndCompletionRates?.totalActiveRegistrations || 0} active
            </p>
          </Card>
          <Card title="Event Completion Rate">
            <p className="text-2xl font-bold text-slate-900">
              {analytics.attendanceAndCompletionRates?.eventCompletionRatePct || 0}%
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {analytics.attendanceAndCompletionRates?.completedEvents || 0} completed /{' '}
              {analytics.attendanceAndCompletionRates?.totalEvents || 0} events
            </p>
          </Card>
          <Card title="Volunteer Assignments">
            <p className="text-2xl font-bold text-indigo-700">
              {analytics.volunteerDistribution?.totalAssignments || 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {(analytics.volunteerDistribution?.byDepartment || [])
                .slice(0, 2)
                .map((d) => `${d.department}: ${d.count}`)
                .join(' · ') || 'No assignments'}
            </p>
          </Card>
          <Card title="Average Event Rating">
            <p className="text-2xl font-bold text-amber-600">
              {analytics.averageEventRating?.overallAverage || 0} / 5
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Across {analytics.averageEventRating?.totalReviews || 0} participant review(s)
            </p>
          </Card>
        </div>
      )}

      {analytics && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card title="Registrations by Sport" action={<BarChart3 className="h-4 w-4 text-emerald-600" />}>
            <div className="space-y-2 text-xs">
              {(analytics.registrationsBySport || []).length === 0 ? (
                <p className="text-slate-500">No registration volume yet.</p>
              ) : (
                analytics.registrationsBySport.map((s) => (
                  <div key={s.sport} className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">{s.sport}</span>
                    <StatusPill variant="success" label={`${s.count} reg(s)`} />
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card title="Events by Location & Status">
            <div className="space-y-2 text-xs">
              {(analytics.eventsByLocationAndStatus || []).map((loc) => (
                <div key={loc.city} className="flex items-center justify-between rounded bg-slate-50 px-2.5 py-1.5">
                  <span className="font-semibold text-slate-900">{loc.city}</span>
                  <span className="text-slate-600">
                    Total {loc.total} (U:{loc.upcoming} · O:{loc.ongoing} · C:{loc.completed})
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Age & Gender Participation">
            <div className="space-y-2 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {(analytics.participationByAgeAndDivision?.genderDivisions || []).map((g) => (
                  <StatusPill key={g.label} variant="info" label={`${g.label}: ${g.count}`} />
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {(analytics.participationByAgeAndDivision?.ageGroups || []).map((a) => (
                  <div key={a.label} className="rounded bg-slate-50 px-2 py-1 text-center">
                    <p className="font-bold text-slate-900">{a.count}</p>
                    <p className="text-[10px] text-slate-500">{a.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Paginated Report Table */}
      {report && (
        <Card
          title={report.title}
          subtitle={`Generated: ${new Date(report.generatedAt).toLocaleString()} · Filters: ${
            Object.entries(report.filtersApplied || {})
              .filter(([, v]) => Boolean(v))
              .map(([k, v]) => `${k}=${v}`)
              .join(', ') || 'None'
          }`}
          action={
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 print:hidden"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          }
        >
          {(report.kpis || []).length > 0 && (
            <div className="mb-4 flex flex-wrap gap-3">
              {report.kpis.map((k) => (
                <div key={k.label} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                  <span className="text-slate-500">{k.label}: </span>
                  <strong className="text-slate-900">{k.value}</strong>
                </div>
              ))}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  {report.columns.map((col) => (
                    <th key={col.key} className="py-2 pr-3">
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={report.columns.length}
                      className="py-6 text-center text-slate-500"
                    >
                      No records match these filters.
                    </td>
                  </tr>
                ) : (
                  report.rows.map((row, idx) => (
                    <tr key={idx} className="border-b border-slate-100">
                      {report.columns.map((col) => (
                        <td key={col.key} className="py-2.5 pr-3 text-slate-800">
                          {row[col.key] ?? '—'}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {report.pagination?.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-xs text-slate-600 print:hidden">
              <span>
                Page {report.pagination.page} of {report.pagination.totalPages} ({report.pagination.total}{' '}
                total rows)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={report.pagination.page <= 1}
                  onClick={() => setFilters((p) => ({ ...p, page: Math.max(1, p.page - 1) }))}
                  className="rounded border px-3 py-1 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={report.pagination.page >= report.pagination.totalPages}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
                  className="rounded border px-3 py-1 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

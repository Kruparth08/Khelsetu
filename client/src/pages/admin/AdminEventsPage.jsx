import { useCallback, useEffect, useState } from 'react';
import { Award, CalendarCheck2, CheckCircle, Eye, QrCode, Star, X, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { adminService } from '../../services/adminService';

const APPROVAL_TONE = {
  Approved: 'success',
  Pending: 'warning',
  ChangesRequested: 'info',
  Rejected: 'error',
  Draft: 'neutral',
};

export function AdminEventsPage() {
  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState({
    search: '',
    categoryId: '',
    approvalStatus: '',
    publicationStatus: '',
    executionStatus: '',
  });
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [detail, setDetail] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [cancelReason, setCancelReason] = useState('');

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminService.listEvents(filters);
      setEvents(res.data?.events || []);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    adminService
      .listCategories()
      .then((res) => setCategories(res.data?.categories || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  async function openEvent(id) {
    setFeedback({ type: '', text: '' });
    try {
      const res = await adminService.getEventDetails(id);
      setDetail(res.data?.event || null);
      setRemarks('');
      setCancelReason('');
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleReview(decision, publishNow = false) {
    if (!detail) return;
    setFeedback({ type: '', text: '' });
    try {
      const res = await adminService.reviewEvent(detail.id, {
        decision,
        remarks,
        publishNow,
      });
      setDetail(res.data?.event);
      setFeedback({ type: 'success', text: res.message });
      await loadEvents();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleVisibility(payload) {
    if (!detail) return;
    try {
      const res = await adminService.updateEventVisibility(detail.id, payload);
      setDetail(res.data?.event);
      setFeedback({ type: 'success', text: res.message });
      await loadEvents();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  async function handleCancelEvent() {
    if (!detail) return;
    try {
      const res = await adminService.cancelEvent(detail.id, { reason: cancelReason });
      setDetail(res.data?.event);
      setCancelReason('');
      setFeedback({ type: 'success', text: res.message });
      await loadEvents();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  }

  return (
    <div className="space-y-6">
      <Card
        title="Event Administration & Approval Queue"
        subtitle="Review submissions, manage publish/feature state, inspect budgets & payments, or cancel events"
        action={<CalendarCheck2 className="h-5 w-5 text-indigo-600" />}
      >
        <div className="mb-4 grid gap-3 sm:grid-cols-5">
          <input
            type="text"
            placeholder="Search event title..."
            value={filters.search}
            onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
          />
          <select
            value={filters.categoryId}
            onChange={(e) => setFilters((p) => ({ ...p, categoryId: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={filters.approvalStatus}
            onChange={(e) => setFilters((p) => ({ ...p, approvalStatus: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Approvals</option>
            {['Draft', 'Pending', 'Approved', 'ChangesRequested', 'Rejected'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={filters.executionStatus}
            onChange={(e) => setFilters((p) => ({ ...p, executionStatus: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Execution States</option>
            {['Upcoming', 'Ongoing', 'Completed', 'Cancelled'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {feedback.text && (
          <div
            className={`mb-4 rounded-lg border px-3 py-2 text-sm ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading events...</p>
        ) : events.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">No events matched.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                  <th className="py-2.5 pr-4">Event &amp; Organizer</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 pr-4">Approval</th>
                  <th className="py-2.5 pr-4">Visibility</th>
                  <th className="py-2.5 pr-4">Slots</th>
                  <th className="py-2.5">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900">{ev.title}</p>
                      <p className="text-xs text-slate-500">
                        {ev.organizer.name} · {ev.venue?.city || 'TBD'} ·{' '}
                        {new Date(ev.startDate).toLocaleDateString('en-IN')}
                      </p>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-700">{ev.category?.name}</td>
                    <td className="py-3 pr-4">
                      <StatusPill
                        variant={APPROVAL_TONE[ev.approvalStatus] || 'neutral'}
                        label={ev.approvalStatus}
                      />
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      <div className="flex flex-wrap gap-1">
                        <StatusPill
                          variant={ev.publicationStatus === 'Published' ? 'success' : 'neutral'}
                          label={ev.publicationStatus}
                        />
                        {ev.isFeatured && <StatusPill variant="info" label="Featured" />}
                        {ev.executionStatus === 'Cancelled' && (
                          <StatusPill variant="error" label="Cancelled" />
                        )}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600">
                      {ev.registeredCount}/{ev.maxCapacity}
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEvent(ev.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Review
                        </button>
                        <Link
                          to={`/admin/events/${ev.id}/bibs`}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          BIBs &amp; Check-In
                        </Link>
                        <Link
                          to={`/admin/events/${ev.id}/operations`}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <CalendarCheck2 className="h-3.5 w-3.5" />
                          Ops &amp; Bracket
                        </Link>
                        <Link
                          to={`/admin/events/${ev.id}/results-media`}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          <Award className="h-3.5 w-3.5" />
                          Results &amp; Gallery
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

      {detail && (
        <Card
          title={`Review Event: ${detail.title}`}
          subtitle={`Organizer: ${detail.organizer.name} (${detail.organizer.email})`}
          action={
            <button
              type="button"
              onClick={() => setDetail(null)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          }
        >
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Approval & Lifecycle Controls */}
            <div className="space-y-4">
              <div className="rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-700">
                <p>
                  <strong>Venue:</strong> {detail.venue?.name}, {detail.venue?.city}
                </p>
                <p className="mt-1">
                  <strong>Required Docs:</strong> {detail.requiredDocuments || 'None specified'}
                </p>
                <p className="mt-1">
                  <strong>Format:</strong> {detail.participationType}
                  {detail.participationType !== 'Individual' &&
                  (detail.teamSize || detail.minTeamSize)
                    ? ` (Team Size: ${
                        detail.minTeamSize &&
                        detail.maxTeamSize &&
                        detail.minTeamSize !== detail.maxTeamSize
                          ? `${detail.minTeamSize}–${detail.maxTeamSize}`
                          : detail.teamSize || detail.minTeamSize
                      } players)`
                    : ''}
                </p>
                <p className="mt-1">
                  <strong>Fee:</strong>{' '}
                  {detail.isFree ? 'Free' : `₹${detail.registrationFee} (+₹${detail.platformCharge})`}
                </p>
                {detail.cancellationReason && (
                  <p className="mt-2 font-semibold text-rose-700">
                    Cancellation Reason: {detail.cancellationReason}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Reviewer Decision Remarks
                </label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional remarks stored in event_approvals..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleReview('Approved', true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle className="h-3.5 w-3.5" />
                    Approve &amp; Publish
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReview('Approved', false)}
                    className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800"
                  >
                    Approve Only
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReview('ChangesRequested', false)}
                    className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"
                  >
                    Request Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReview('Rejected', false)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() =>
                    handleVisibility({
                      publicationStatus:
                        detail.publicationStatus === 'Published' ? 'Unpublished' : 'Published',
                    })
                  }
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {detail.publicationStatus === 'Published' ? 'Unpublish Event' : 'Publish Event'}
                </button>
                <button
                  type="button"
                  onClick={() => handleVisibility({ isFeatured: !detail.isFeatured })}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Star className="h-3.5 w-3.5 text-amber-500" />
                  {detail.isFeatured ? 'Unfeature' : 'Feature on Homepage'}
                </button>
              </div>

              {detail.executionStatus !== 'Cancelled' && (
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <label className="block text-xs font-semibold text-rose-700">
                    Controlled Event Cancellation
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Mandatory reason (min 5 chars)..."
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleCancelEvent}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      Cancel Event
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Budget, Payments, Registrations & Approval History */}
            <div className="space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-bold text-slate-500 uppercase">Budget Summary</p>
                  {detail.budget ? (
                    <div className="mt-1 space-y-0.5 text-slate-700">
                      <p>Target: ₹{detail.budget.targetBudget.toLocaleString('en-IN')}</p>
                      <p>Est. Rev: ₹{detail.budget.estimatedRevenue.toLocaleString('en-IN')}</p>
                      <p>Actual Exp: ₹{detail.budget.actualExpenses.toLocaleString('en-IN')}</p>
                    </div>
                  ) : (
                    <p className="mt-1 text-slate-400">No budget attached yet.</p>
                  )}
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-bold text-slate-500 uppercase">Payments &amp; Roster</p>
                  <p className="mt-1 text-slate-700">
                    Collected: ₹{detail.paymentSummary.totalRevenue.toLocaleString('en-IN')}
                  </p>
                  <p className="text-slate-700">
                    Registrations shown: {detail.registrations.length}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-1.5 font-bold text-slate-500 uppercase">
                  Approval &amp; Audit History ({detail.approvals.length})
                </p>
                {detail.approvals.length === 0 ? (
                  <p className="text-slate-400">No review decisions recorded yet.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {detail.approvals.map((a) => (
                      <li key={a.id} className="rounded-lg border border-slate-200 p-2.5">
                        <div className="flex items-center justify-between">
                          <StatusPill
                            variant={APPROVAL_TONE[a.decision] || 'neutral'}
                            label={a.decision}
                          />
                          <span className="text-slate-400">
                            {new Date(a.createdAt).toLocaleString()}
                          </span>
                        </div>
                        {a.remarks && <p className="mt-1 text-slate-700">{a.remarks}</p>}
                        {a.reviewer && (
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Reviewer: {a.reviewer.name}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}

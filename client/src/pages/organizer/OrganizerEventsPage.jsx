import { useCallback, useEffect, useState } from 'react';
import { CalendarPlus, FileText, Send, Trash2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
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

export function OrganizerEventsPage() {
  const [searchParams] = useSearchParams();
  const [events, setEvents] = useState([]);
  const [filterStatus, setFilterStatus] = useState(() => searchParams.get('approvalStatus') || '');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [draftToDelete, setDraftToDelete] = useState(null);
  const [deletingDraft, setDeletingDraft] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await organizerService.listEvents({
        approvalStatus: filterStatus,
        search,
      });
      setEvents(res.data?.events || []);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [filterStatus, search]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmitEvent(id) {
    setMsg({ type: '', text: '' });
    try {
      const res = await organizerService.submitEvent(id);
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleConfirmDeleteDraft() {
    if (!draftToDelete) return;
    setDeletingDraft(true);
    setMsg({ type: '', text: '' });
    const target = draftToDelete;
    try {
      const res = await organizerService.deleteDraft(target.id);
      setEvents((prev) => prev.filter((item) => item.id !== target.id));
      setDraftToDelete(null);
      setMsg({
        type: 'success',
        text: res.message || `Draft event "${target.title}" deleted successfully.`,
      });
      await load();
    } catch (err) {
      setDraftToDelete(null);
      setMsg({
        type: 'error',
        text: err.message || 'Failed to delete draft event.',
      });
    } finally {
      setDeletingDraft(false);
    }
  }

  return (
    <Card
      title="My Events & Approval Queue"
      subtitle="Track drafts, admin review remarks, and approved event workspaces"
      action={
        <Link
          to="/organizer/events/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <CalendarPlus className="h-4 w-4" />
          New Event
        </Link>
      }
    >
      <div className="mb-4 flex flex-wrap gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search my events..."
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Approval States</option>
          {['Draft', 'Pending', 'ChangesRequested', 'Approved', 'Rejected'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {msg.text && (
        <div
          className={`mb-4 rounded-lg border px-3 py-2 text-sm ${
            msg.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      {loading ? (
        <p className="py-8 text-center text-sm text-slate-500">Loading your events...</p>
      ) : events.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center">
          <FileText className="mb-2 h-6 w-6 text-slate-400" />
          <p className="text-sm font-medium text-slate-700">
            {filterStatus === 'Draft' ? 'No draft events found.' : 'No events found.'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {filterStatus === 'Draft'
              ? 'You have no saved draft events at the moment.'
              : 'Try adjusting your filters or create a new event draft.'}
          </p>
          <Link
            to="/organizer/events/new"
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Create New Draft
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((ev) => {
            const latestReview = ev.approvals?.[0];
            const canEditDraft = ['Draft', 'ChangesRequested', 'Rejected'].includes(
              ev.approvalStatus
            );
            const canDeleteDraft =
              ev.approvalStatus === 'Draft' && ev.publicationStatus === 'Unpublished';
            return (
              <div
                key={ev.id}
                className="rounded-xl border border-slate-200 p-4 transition hover:border-emerald-200"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-slate-900">{ev.title}</h3>
                      <StatusPill
                        variant={APPROVAL_TONE[ev.approvalStatus] || 'neutral'}
                        label={ev.approvalStatus}
                      />
                      <StatusPill
                        variant={ev.publicationStatus === 'Published' ? 'success' : 'neutral'}
                        label={ev.publicationStatus}
                      />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {ev.category?.name} · {ev.venue?.city || 'Venue pending'} ·{' '}
                      {new Date(ev.startDate).toLocaleDateString('en-IN')} · Wizard{' '}
                      {ev.wizardProgress?.percent}% complete
                    </p>
                    {latestReview?.remarks && (
                      <p className="mt-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-700">
                        <strong>Latest Review Note:</strong> {latestReview.remarks}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2 text-xs">
                    {canEditDraft && (
                      <>
                        <Link
                          to={`/organizer/events/${ev.id}/edit`}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Edit in Wizard
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleSubmitEvent(ev.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Submit
                        </button>
                      </>
                    )}
                    {canDeleteDraft && (
                      <button
                        type="button"
                        onClick={() => setDraftToDelete(ev)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 font-semibold text-rose-700 transition hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                    <Link
                      to={`/organizer/events/${ev.id}/manage`}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
                    >
                      Manage
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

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
    </Card>
  );
}

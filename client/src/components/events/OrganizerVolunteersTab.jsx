import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  History,
  Search,
  Star,
  UserCheck,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import { StatusPill } from '../common/StatusPill';
import { Card } from '../ui/Card';
import { organizerService } from '../../services/organizerService';

const PRESET_TASKS = [
  'Registration Desk',
  'Participant Verification',
  'BIB Distribution',
  'Crowd Guidance',
  'Ground Support',
  'Water Distribution',
  'Scoreboard Support',
  'Photography Assistance',
];

const VOL_STATUS_TONE = {
  Applied: 'warning',
  Invited: 'info',
  Assigned: 'info',
  Accepted: 'success',
  InProgress: 'success',
  Completed: 'success',
  Declined: 'error',
  Rejected: 'error',
  Cancelled: 'error',
  Reassigned: 'neutral',
};

export function OrganizerVolunteersTab({ eventId, volunteers, onRefresh, setMsg }) {
  const [directory, setDirectory] = useState([]);
  const [dirFilters, setDirFilters] = useState({ search: '', skill: '', availability: '' });
  const [assignForm, setAssignForm] = useState({
    volunteerEmail: '',
    mode: 'Assign',
    roleTitle: '',
    department: '',
    shiftTime: '',
    reportingLocation: '',
    reportingTime: '',
  });
  const [taskDrafts, setTaskDrafts] = useState({});
  const [reassignDrafts, setReassignDrafts] = useState({});
  const [ratingDrafts, setRatingDrafts] = useState({});
  const [historyPanel, setHistoryPanel] = useState(null);

  const loadDirectory = useCallback(async () => {
    try {
      const res = await organizerService.browseVolunteerDirectory(dirFilters);
      setDirectory(res.data?.volunteers || []);
    } catch {
      // non-fatal directory load
    }
  }, [dirFilters]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  async function submitAssignOrInvite(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await organizerService.assignVolunteer(eventId, {
        ...assignForm,
        reportingTime: assignForm.reportingTime
          ? new Date(assignForm.reportingTime).toISOString()
          : null,
      });
      setAssignForm({
        volunteerEmail: '',
        mode: 'Assign',
        roleTitle: '',
        department: '',
        shiftTime: '',
        reportingLocation: '',
        reportingTime: '',
      });
      setMsg({
        type: 'success',
        text:
          assignForm.mode === 'Invite'
            ? 'Volunteer invitation dispatched.'
            : 'Volunteer assigned to event.',
      });
      await onRefresh();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function updateAssignment(assignmentId, payload, successText = 'Assignment updated.') {
    setMsg({ type: '', text: '' });
    try {
      await organizerService.updateVolunteerAssignment(eventId, assignmentId, payload);
      setMsg({ type: 'success', text: successText });
      await onRefresh();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function addTask(assignmentId, e) {
    e.preventDefault();
    const draft = taskDrafts[assignmentId] || {};
    if (!draft.title) return;
    setMsg({ type: '', text: '' });
    try {
      await organizerService.createVolunteerTask(eventId, assignmentId, {
        title: draft.title,
        category: draft.category || draft.title,
        location: draft.location || null,
        dueTime: draft.dueTime || null,
      });
      setTaskDrafts((p) => ({ ...p, [assignmentId]: { title: '', location: '', dueTime: '' } }));
      setMsg({ type: 'success', text: 'Task assigned to volunteer.' });
      await onRefresh();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function openHistory(volunteerId) {
    try {
      const res = await organizerService.getVolunteerHistory(volunteerId);
      setHistoryPanel(res.data || null);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Browse & Filter Volunteer Directory (9.2) */}
        <Card
          title="Volunteer Directory (Skills & Availability)"
          subtitle="Browse active volunteers and prefill an invite or direct shift assignment"
          action={<Search className="h-4 w-4 text-emerald-600" />}
        >
          <div className="mb-3 grid gap-2 sm:grid-cols-3 text-xs">
            <input
              type="text"
              placeholder="Name, email or city..."
              value={dirFilters.search}
              onChange={(e) => setDirFilters((p) => ({ ...p, search: e.target.value }))}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
            <input
              type="text"
              placeholder="Filter skill (e.g. First Aid)"
              value={dirFilters.skill}
              onChange={(e) => setDirFilters((p) => ({ ...p, skill: e.target.value }))}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
            <input
              type="text"
              placeholder="Availability / shift..."
              value={dirFilters.availability}
              onChange={(e) => setDirFilters((p) => ({ ...p, availability: e.target.value }))}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
          <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
            {directory.length === 0 ? (
              <p className="py-4 text-center text-slate-500">No matching volunteers found.</p>
            ) : (
              directory.map((vol) => (
                <div
                  key={vol.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {vol.name}{' '}
                      {vol.avgRating !== null && (
                        <span className="ml-1 inline-flex items-center gap-0.5 text-amber-600">
                          <Star className="h-3 w-3 fill-amber-400" /> {vol.avgRating}
                        </span>
                      )}
                    </p>
                    <p className="text-slate-500">
                      {vol.email} · Shifts completed: {vol.completedCount}/{vol.totalAssignments}
                    </p>
                    {vol.skills && <p className="text-[11px] text-slate-600">Skills: {vol.skills}</p>}
                    {vol.availability && (
                      <p className="text-[11px] text-slate-500">Avail: {vol.availability}</p>
                    )}
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => openHistory(vol.id)}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <History className="h-3 w-3" /> History
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setAssignForm((p) => ({
                          ...p,
                          volunteerEmail: vol.email,
                          roleTitle: p.roleTitle || vol.preferredRole || 'Event Volunteer',
                        }))
                      }
                      className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                    >
                      Select
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Invite / Assign Volunteer Form */}
        <Card
          title="Invite or Assign Volunteer to Event"
          action={<UserPlus className="h-4 w-4 text-emerald-600" />}
        >
          <form onSubmit={submitAssignOrInvite} className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="email"
                required
                placeholder="Volunteer email"
                value={assignForm.volunteerEmail}
                onChange={(e) => setAssignForm((p) => ({ ...p, volunteerEmail: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 sm:col-span-2"
              />
              <select
                value={assignForm.mode}
                onChange={(e) => setAssignForm((p) => ({ ...p, mode: e.target.value }))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold"
              >
                <option value="Assign">Direct Assign</option>
                <option value="Invite">Send Invite</option>
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Role Title (e.g. BIB Desk Lead)"
                value={assignForm.roleTitle}
                onChange={(e) => setAssignForm((p) => ({ ...p, roleTitle: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
              <input
                type="text"
                placeholder="Department (e.g. Check-In & Expo)"
                value={assignForm.department}
                onChange={(e) => setAssignForm((p) => ({ ...p, department: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
              <input
                type="text"
                placeholder="Shift Time (05:00 AM - 10:00 AM)"
                value={assignForm.shiftTime}
                onChange={(e) => setAssignForm((p) => ({ ...p, shiftTime: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
              <input
                type="text"
                placeholder="Reporting Location (Gate 1 Pavilion)"
                value={assignForm.reportingLocation}
                onChange={(e) =>
                  setAssignForm((p) => ({ ...p, reportingLocation: e.target.value }))
                }
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600">Reporting Date &amp; Time</label>
              <input
                type="datetime-local"
                value={assignForm.reportingTime}
                onChange={(e) => setAssignForm((p) => ({ ...p, reportingTime: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              {assignForm.mode === 'Invite' ? 'Send Invitation' : 'Assign Volunteer'}
            </button>
          </form>
        </Card>
      </div>

      {/* Volunteer History Drawer */}
      {historyPanel && (
        <Card
          title={`Volunteer History & Performance: ${historyPanel.volunteer?.name}`}
          subtitle={`${historyPanel.summary?.completedEvents}/${historyPanel.summary?.totalEvents} completed · Checked in ${historyPanel.summary?.checkedInShifts} shifts · Avg Rating ${historyPanel.summary?.averageRating ?? 'N/A'}`}
          action={
            <button
              type="button"
              onClick={() => setHistoryPanel(null)}
              className="rounded border p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          }
        >
          <div className="space-y-2 text-xs">
            {(historyPanel.assignments || []).map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3">
                <div>
                  <strong>{a.event?.title}</strong> — {a.roleTitle}
                  <p className="text-slate-500">
                    {a.shiftTime || 'Flexible'} · Check-in:{' '}
                    {a.checkedInAt ? new Date(a.checkedInAt).toLocaleString() : 'Not checked in'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {a.performanceRating && (
                    <span className="font-bold text-amber-600">★ {a.performanceRating}/5</span>
                  )}
                  <StatusPill variant={VOL_STATUS_TONE[a.status] || 'neutral'} label={a.status} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Event Applications, Assigned Volunteers & Tasks */}
      <Card
        title={`Event Volunteers & Applications (${volunteers.length})`}
        action={<UserCheck className="h-4 w-4 text-emerald-600" />}
      >
        {volunteers.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No volunteer applications or assignments yet.
          </p>
        ) : (
          <div className="space-y-4 text-xs">
            {volunteers.map((v) => {
              const td = taskDrafts[v.id] || { title: '', location: '', dueTime: '' };
              const rd = ratingDrafts[v.id] || {
                performanceRating: v.performanceRating ?? 5,
                performanceNotes: v.performanceNotes ?? '',
              };
              const otherVols = volunteers.filter((ov) => ov.id !== v.id);

              return (
                <div key={v.id} className="rounded-2xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-slate-900">{v.volunteer.name}</p>
                        <StatusPill variant={VOL_STATUS_TONE[v.status] || 'neutral'} label={v.status} />
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {v.source}
                        </span>
                      </div>
                      <p className="mt-0.5 text-slate-600">
                        {v.roleTitle} {v.department ? `· ${v.department}` : ''}{' '}
                        {v.shiftTime ? `· ${v.shiftTime}` : ''}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {v.volunteer.email} · Report: {v.reportingLocation || 'TBD'}{' '}
                        {v.checkedInAt
                          ? `· In: ${new Date(v.checkedInAt).toLocaleTimeString()}`
                          : ''}
                        {v.checkedOutAt
                          ? ` · Out: ${new Date(v.checkedOutAt).toLocaleTimeString()}`
                          : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {v.status === 'Applied' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              updateAssignment(
                                v.id,
                                { status: 'Assigned', decisionRemarks: 'Application approved by organizer.' },
                                'Volunteer application approved.'
                              )
                            }
                            className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateAssignment(
                                v.id,
                                { status: 'Rejected', decisionRemarks: 'Slots filled for requested shift.' },
                                'Application rejected.'
                              )
                            }
                            className="inline-flex items-center gap-1 rounded bg-rose-600 px-2.5 py-1 font-semibold text-white"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </>
                      )}
                      <select
                        value={v.status}
                        onChange={(e) => updateAssignment(v.id, { status: e.target.value })}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        {[
                          'Applied',
                          'Invited',
                          'Assigned',
                          'Accepted',
                          'InProgress',
                          'Completed',
                          'Declined',
                          'Rejected',
                          'Cancelled',
                          'Reassigned',
                        ].map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => openHistory(v.volunteer.id)}
                        className="rounded border border-slate-300 px-2 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        History
                      </button>
                    </div>
                  </div>

                  {/* Performance Rating (9.2) */}
                  <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-2.5">
                    <span className="font-semibold text-slate-700">Performance:</span>
                    <select
                      value={rd.performanceRating}
                      onChange={(e) =>
                        setRatingDrafts((p) => ({
                          ...p,
                          [v.id]: { ...rd, performanceRating: Number(e.target.value) },
                        }))
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-1"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} Stars
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="Performance notes..."
                      value={rd.performanceNotes}
                      onChange={(e) =>
                        setRatingDrafts((p) => ({
                          ...p,
                          [v.id]: { ...rd, performanceNotes: e.target.value },
                        }))
                      }
                      className="flex-1 min-w-44 rounded border border-slate-300 bg-white px-2.5 py-1"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateAssignment(
                          v.id,
                          {
                            performanceRating: rd.performanceRating,
                            performanceNotes: rd.performanceNotes,
                          },
                          'Volunteer performance saved.'
                        )
                      }
                      className="rounded bg-slate-900 px-2.5 py-1 font-semibold text-white"
                    >
                      Save Review
                    </button>
                  </div>

                  {/* Tasks & Reassignment (9.2 / 9.4) */}
                  <div className="border-t border-slate-100 pt-3 space-y-2">
                    <p className="flex items-center gap-1.5 font-semibold text-slate-700">
                      <ClipboardList className="h-3.5 w-3.5 text-emerald-600" /> Assigned Tasks (
                      {(v.tasks || []).length})
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {PRESET_TASKS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            setTaskDrafts((p) => ({
                              ...p,
                              [v.id]: { ...td, title: preset, category: preset },
                            }))
                          }
                          className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-700"
                        >
                          + {preset}
                        </button>
                      ))}
                    </div>

                    <form onSubmit={(e) => addTask(v.id, e)} className="grid gap-2 sm:grid-cols-4">
                      <input
                        type="text"
                        placeholder="Task title..."
                        value={td.title || ''}
                        onChange={(e) =>
                          setTaskDrafts((p) => ({ ...p, [v.id]: { ...td, title: e.target.value } }))
                        }
                        className="rounded border border-slate-300 px-2.5 py-1 sm:col-span-2"
                      />
                      <input
                        type="text"
                        placeholder="Zone / Location"
                        value={td.location || ''}
                        onChange={(e) =>
                          setTaskDrafts((p) => ({
                            ...p,
                            [v.id]: { ...td, location: e.target.value },
                          }))
                        }
                        className="rounded border border-slate-300 px-2.5 py-1"
                      />
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          placeholder="Due window"
                          value={td.dueTime || ''}
                          onChange={(e) =>
                            setTaskDrafts((p) => ({
                              ...p,
                              [v.id]: { ...td, dueTime: e.target.value },
                            }))
                          }
                          className="w-full rounded border border-slate-300 px-2 py-1"
                        />
                        <button
                          type="submit"
                          className="shrink-0 rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                        >
                          Add
                        </button>
                      </div>
                    </form>

                    {(v.tasks || []).length > 0 && (
                      <div className="space-y-1.5">
                        {v.tasks.map((t) => (
                          <div
                            key={t.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"
                          >
                            <div>
                              <span className="font-semibold text-slate-900">{t.title}</span>
                              {t.location && <span className="text-slate-500"> · {t.location}</span>}
                              {t.dueTime && <span className="text-slate-400"> · {t.dueTime}</span>}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <StatusPill
                                variant={t.status === 'Completed' ? 'success' : 'info'}
                                label={t.status}
                              />
                              {otherVols.length > 0 &&
                                !['Cancelled', 'Reassigned'].includes(t.status) && (
                                  <div className="flex items-center gap-1">
                                    <select
                                      value={reassignDrafts[t.id] || ''}
                                      onChange={(e) =>
                                        setReassignDrafts((p) => ({ ...p, [t.id]: e.target.value }))
                                      }
                                      className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px]"
                                    >
                                      <option value="">Reassign to...</option>
                                      {otherVols.map((ov) => (
                                        <option key={ov.id} value={ov.id}>
                                          {ov.volunteer.name}
                                        </option>
                                      ))}
                                    </select>
                                    {reassignDrafts[t.id] && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          organizerService
                                            .updateVolunteerTask(eventId, t.id, {
                                              reassignToAssignmentId: Number(reassignDrafts[t.id]),
                                            })
                                            .then(onRefresh)
                                            .catch((err) =>
                                              setMsg({ type: 'error', text: err.message })
                                            )
                                        }
                                        className="rounded bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white"
                                      >
                                        Move
                                      </button>
                                    )}
                                  </div>
                                )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

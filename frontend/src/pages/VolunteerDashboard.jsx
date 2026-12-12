import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import { Alert, EmptyState, FieldError, Modal, StatCard, StatusBadge } from '../components/UI.jsx';
import { DUMMY_EVENTS } from '../data/dummyEvents.js';
import { notifyEventsUpdated, subscribeEventsUpdated } from '../utils/eventSync.js';
import { validateRequiredText } from '../utils/validation.js';

export default function VolunteerDashboard({ activeTab, dbOnly = false }) {
  const [availableEvents, setAvailableEvents] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [scheduleEventName, setScheduleEventName] = useState('');
  const [feedbackEventId, setFeedbackEventId] = useState(null);
  const [feedbackForm, setFeedbackForm] = useState({ rating: 5, comments: '' });
  const [feedbackErrors, setFeedbackErrors] = useState({});
  const [alert, setAlert] = useState({ type: '', message: '' });

  async function loadData() {
    try {
      const [availRes, assignRes] = await Promise.all([
        apiRequest('/api/volunteers/available-events'),
        apiRequest('/api/volunteers/my-assignments'),
      ]);
      setAvailableEvents(availRes.data);
      setAssignments(assignRes.data);
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  }

  useEffect(() => {
    loadData();
  }, [activeTab]);

  useEffect(() => {
    return subscribeEventsUpdated(loadData);
  }, []);

  async function handleRequestJoin(eventId) {
    try {
      const res = await apiRequest(`/api/events/${eventId}/volunteers`, {
        method: 'POST',
        body: JSON.stringify({ role_label: 'Event Volunteer' }),
      });
      setAlert({ type: 'success', message: res.message });
      notifyEventsUpdated();
      loadData();
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  }

  async function handleMarkAttendance(assignmentId) {
    try {
      await apiRequest(`/api/event-volunteers/${assignmentId}/attendance`, {
        method: 'POST',
        body: JSON.stringify({ status: 'Present' }),
      });
      setAlert({ type: 'success', message: 'Attendance marked for today!' });
      loadData();
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  }

  async function openSchedules(ev) {
    setScheduleEventName(ev.event_name);
    try {
      const res = await apiRequest(`/api/events/${ev.event_id}/schedules`);
      setSchedules(res.data);
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  }

  async function handleSubmitFeedback(e) {
    e.preventDefault();
    const errs = {};
    const ratingNum = Number(feedbackForm.rating);
    if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      errs.rating = 'Rating must be between 1 and 5.';
    }
    const commentErr = validateRequiredText(feedbackForm.comments, 'Feedback comment', { min: 3, max: 2000 });
    if (commentErr) errs.comments = commentErr;
    if (Object.keys(errs).length > 0) {
      setFeedbackErrors(errs);
      return;
    }
    setFeedbackErrors({});
    try {
      await apiRequest(`/api/events/${feedbackEventId}/feedback`, {
        method: 'POST',
        body: JSON.stringify({ rating: ratingNum, comments: feedbackForm.comments.trim() }),
      });
      setAlert({ type: 'success', message: 'Volunteer feedback submitted!' });
      setFeedbackEventId(null);
      setFeedbackForm({ rating: 5, comments: '' });
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  }

  const usingDummy = !dbOnly && availableEvents.length === 0;
  const displayOpportunities = usingDummy ? DUMMY_EVENTS : availableEvents;

  return (
    <div className="space-y-6">
      {alert.message && (
        <Alert type={alert.type} message={alert.message} onClose={() => setAlert({ type: '', message: '' })} />
      )}

      {activeTab === 'dashboard' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard label="Available Opportunities" value={displayOpportunities.length} subtext={usingDummy ? 'Sample preview' : 'Open events'} />
          <StatCard label="My Assignments" value={assignments.length} accent="sky" subtext="Total requests & roles" />
          <StatCard
            label="Approved Roles"
            value={assignments.filter((a) => a.request_status === 'Approved' || a.request_status === 'Completed').length}
            accent="emerald"
            subtext="Active assignments"
          />
        </div>
      )}

      {(activeTab === 'dashboard' || activeTab === 'available') && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-foreground">Available Volunteer Opportunities</h2>
            {usingDummy && (
              <span className="rounded-full border border-amber-200 bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-accent-foreground">
                Sample Preview Data
              </span>
            )}
          </div>
          {displayOpportunities.length === 0 ? (
            <EmptyState
              title="No open volunteer events"
              description={dbOnly ? 'Approved Upcoming or Ongoing events added by Admin or Organizers will appear here.' : undefined}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {displayOpportunities.map((ev) => (
                <div key={ev.event_id} className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-bold text-card-foreground">{ev.event_name}</h3>
                      <p className="text-xs text-muted-foreground">{ev.cat_name} • {ev.venue}, {ev.city}</p>
                      <p className="text-xs text-muted-foreground">{new Date(ev.start_date).toLocaleDateString()}</p>
                    </div>
                    {ev.request_status ? <StatusBadge status={ev.request_status} /> : <StatusBadge status={ev.status} />}
                  </div>
                  <div className="flex gap-2">
                    {ev.is_demo ? (
                      <span className="rounded-xl border border-amber-200 bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground">
                        Preview Event
                      </span>
                    ) : (
                      <>
                        {!ev.volunteer_assignment_id && (
                          <button
                            onClick={() => handleRequestJoin(ev.event_id)}
                            className="rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                          >
                            Request to Join
                          </button>
                        )}
                        <button
                          onClick={() => openSchedules(ev)}
                          className="rounded-xl border border-border px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                        >
                          View Schedule
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {(activeTab === 'dashboard' || activeTab === 'assignments') && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">My Assigned Events, Tasks &amp; Attendance</h2>
          {assignments.length === 0 ? (
            <EmptyState title="No volunteer assignments yet" description="Request to join an event above." />
          ) : (
            <div className="space-y-3">
              {assignments.map((a) => (
                <div key={a.volunteer_assignment_id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-slate-900">{a.event_name}</h3>
                      <p className="text-xs text-slate-600">
                        Role: {a.role_label} {a.task_title ? `• Task: ${a.task_title}` : ''}
                      </p>
                      {a.task_description && <p className="mt-1 text-xs text-slate-500">{a.task_description}</p>}
                    </div>
                    <StatusBadge status={a.request_status} />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {a.request_status === 'Approved' && (
                      <button
                        onClick={() => handleMarkAttendance(a.volunteer_assignment_id)}
                        className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white"
                      >
                        Mark Attendance (Today)
                      </button>
                    )}
                    <button
                      onClick={() => openSchedules(a)}
                      className="rounded-xl border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      Event Schedule
                    </button>
                    <button
                      onClick={() => setFeedbackEventId(a.event_id)}
                      className="rounded-xl bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-700"
                    >
                      Submit Feedback
                    </button>
                  </div>

                  {(a.attendance_history || []).length > 0 && (
                    <div className="border-t border-slate-100 pt-2">
                      <p className="mb-1 text-xs font-semibold text-slate-500">Attendance History</p>
                      <div className="flex flex-wrap gap-2">
                        {a.attendance_history.map((att) => (
                          <span key={att.attendance_id} className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                            {new Date(att.attendance_date).toLocaleDateString()}: {att.status}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal open={Boolean(scheduleEventName)} title={`Schedule — ${scheduleEventName}`} onClose={() => setScheduleEventName('')}>
        {schedules.length === 0 ? (
          <EmptyState title="No schedule items published yet" />
        ) : (
          <div className="space-y-2">
            {schedules.map((s) => (
              <div key={s.schedule_id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <p className="font-bold text-slate-900">{s.title}</p>
                <p className="text-slate-600">{new Date(s.start_time).toLocaleString()} – {new Date(s.end_time).toLocaleString()}</p>
                {s.location && <p className="text-slate-500">Location: {s.location}</p>}
              </div>
            ))}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(feedbackEventId)}
        title="Submit Volunteer Feedback"
        onClose={() => {
          setFeedbackEventId(null);
          setFeedbackErrors({});
        }}
      >
        <form noValidate onSubmit={handleSubmitFeedback} className="space-y-4">
          <div>
            <select value={feedbackForm.rating} onChange={(e) => setFeedbackForm({ ...feedbackForm, rating: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900">
              {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} Stars</option>)}
            </select>
            <FieldError error={feedbackErrors.rating} />
          </div>
          <div>
            <textarea
              required
              maxLength={2000}
              placeholder="Feedback..."
              value={feedbackForm.comments}
              onChange={(e) => {
                setFeedbackForm({ ...feedbackForm, comments: e.target.value });
                if (feedbackErrors.comments) setFeedbackErrors((p) => ({ ...p, comments: '' }));
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              rows={3}
            />
            <FieldError error={feedbackErrors.comments} />
          </div>
          <button type="submit" className="w-full rounded-xl bg-orange-600 py-2.5 text-sm font-bold text-white">
            Submit
          </button>
        </form>
      </Modal>
    </div>
  );
}

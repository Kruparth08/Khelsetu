import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Alert, EmptyState, FieldError, Modal, StatCard, StatusBadge } from '../components/UI.jsx';
import { DUMMY_EVENTS } from '../data/dummyEvents.js';
import { notifyEventsUpdated, subscribeEventsUpdated } from '../utils/eventSync.js';
import { validateOptionalText, validatePhone, validateRequiredText } from '../utils/validation.js';

const INPUT_CLS =
  'w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder-muted-foreground focus:border-primary focus:outline-none';

export default function ParticipantDashboard({ activeTab, dbOnly = false, onRequireAuth }) {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [myRegistrations, setMyRegistrations] = useState([]);
  const [myPayments, setMyPayments] = useState([]);
  const [myCertificates, setMyCertificates] = useState([]);

  const [filters, setFilters] = useState({
    search: '',
    category_id: '',
    city: '',
    date: '',
    max_fee: '',
    status: '',
  });

  const [detailEvent, setDetailEvent] = useState(null);
  const [detailSchedules, setDetailSchedules] = useState([]);
  const [detailResults, setDetailResults] = useState([]);
  const [detailGallery, setDetailGallery] = useState([]);
  const [detailFeedback, setDetailFeedback] = useState([]);

  const [payModalReg, setPayModalReg] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [feedbackModalEventId, setFeedbackModalEventId] = useState(null);
  const [feedbackForm, setFeedbackForm] = useState({ rating: 5, comments: '' });
  const [feedbackErrors, setFeedbackErrors] = useState({});
  const [regForm, setRegForm] = useState({ team_name: '', emergency_contact: '' });
  const [regErrors, setRegErrors] = useState({});
  const [alert, setAlert] = useState({ type: '', message: '' });

  async function loadEvents(overrideFilters) {
    const activeFilters = overrideFilters || filters;
    if (activeFilters.max_fee !== '' && (Number.isNaN(Number(activeFilters.max_fee)) || Number(activeFilters.max_fee) < 0)) {
      setAlert({ type: 'error', message: 'Max fee filter must be 0 or greater.' });
      return;
    }
    try {
      const qs = new URLSearchParams();
      Object.entries(activeFilters).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) qs.set(k, v);
      });
      const [evRes, catRes] = await Promise.all([
        apiRequest(`/api/events?${qs.toString()}`),
        apiRequest('/api/event-categories'),
      ]);
      setEvents(evRes.data);
      setCategories(catRes.data);
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  }

  async function loadMyData() {
    if (!user) return;
    try {
      const [regRes, payRes, certRes] = await Promise.all([
        apiRequest('/api/event-registrations/my'),
        apiRequest('/api/event-payments/my'),
        apiRequest('/api/certificates/my'),
      ]);
      setMyRegistrations(regRes.data);
      setMyPayments(payRes.data);
      setMyCertificates(certRes.data);
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  }

  useEffect(() => {
    loadEvents();
    loadMyData();
  }, [activeTab, user]);

  useEffect(() => {
    return subscribeEventsUpdated(() => {
      loadEvents();
      loadMyData();
    });
  }, [user, filters]);

  function handleCategoryPill(catId) {
    const next = { ...filters, category_id: catId };
    setFilters(next);
    loadEvents(next);
  }

  async function openEventDetails(ev) {
    setDetailEvent(ev);
    setRegForm({ team_name: '', emergency_contact: '' });
    setRegErrors({});
    if (ev.is_demo) {
      setDetailSchedules([]);
      setDetailResults([]);
      setDetailGallery([]);
      setDetailFeedback([]);
      return;
    }
    try {
      const [schRes, resRes, galRes, fbRes] = await Promise.all([
        apiRequest(`/api/events/${ev.event_id}/schedules`),
        apiRequest(`/api/events/${ev.event_id}/results`),
        apiRequest(`/api/events/${ev.event_id}/gallery`),
        apiRequest(`/api/events/${ev.event_id}/feedback`),
      ]);
      setDetailSchedules(schRes.data);
      setDetailResults(resRes.data);
      setDetailGallery(galRes.data);
      setDetailFeedback(fbRes.data);
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  }

  async function handleRegister(event) {
    if (event.is_demo) {
      setAlert({ type: 'info', message: 'This is sample preview data. Ask an Admin or Organizer to publish a live event in the database to register.' });
      return;
    }
    if (!user) {
      onRequireAuth?.();
      return;
    }
    const errs = {};
    if (event.participation_type === 'Team') {
      const teamErr = validateRequiredText(regForm.team_name, 'Team name', { min: 2, max: 150 });
      if (teamErr) errs.team_name = teamErr;
    } else if (regForm.team_name.trim()) {
      const teamErr = validateOptionalText(regForm.team_name, 'Team name', { max: 150 });
      if (teamErr) errs.team_name = teamErr;
    }
    const ecErr = validatePhone(regForm.emergency_contact, 'Emergency contact');
    if (ecErr) errs.emergency_contact = ecErr;

    if (Object.keys(errs).length > 0) {
      setRegErrors(errs);
      return;
    }
    setRegErrors({});
    try {
      const res = await apiRequest('/api/event-registrations', {
        method: 'POST',
        body: JSON.stringify({
          event_id: event.event_id,
          team_name: regForm.team_name.trim() || undefined,
          emergency_contact: regForm.emergency_contact.trim() || undefined,
        }),
      });
      setAlert({ type: 'success', message: res.message });
      setDetailEvent(null);
      notifyEventsUpdated();
      loadEvents();
      loadMyData();
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  }

  async function handlePay(e) {
    e.preventDefault();
    if (!['UPI', 'Card', 'NetBanking', 'Wallet', 'Cash'].includes(paymentMethod)) {
      setAlert({ type: 'error', message: 'Please select a valid payment method.' });
      return;
    }
    try {
      const res = await apiRequest('/api/event-payments', {
        method: 'POST',
        body: JSON.stringify({ registration_id: payModalReg.registration_id, payment_method: paymentMethod }),
      });
      setAlert({ type: 'success', message: res.message });
      setPayModalReg(null);
      loadMyData();
      loadEvents();
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  }

  async function handleCancelRegistration(regId) {
    if (!window.confirm('Cancel this registration?')) return;
    try {
      await apiRequest(`/api/event-registrations/${regId}`, { method: 'DELETE' });
      setAlert({ type: 'success', message: 'Registration cancelled' });
      notifyEventsUpdated();
      loadMyData();
      loadEvents();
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
      await apiRequest(`/api/events/${feedbackModalEventId}/feedback`, {
        method: 'POST',
        body: JSON.stringify({ rating: ratingNum, comments: feedbackForm.comments.trim() }),
      });
      setAlert({ type: 'success', message: 'Feedback submitted!' });
      setFeedbackModalEventId(null);
      setFeedbackForm({ rating: 5, comments: '' });
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    }
  }

  const hasActiveFilter = Boolean(
    filters.search || filters.category_id || filters.city || filters.date || filters.max_fee !== '' || filters.status
  );
  const usingDummy = !dbOnly && events.length === 0 && !hasActiveFilter;
  const displayEvents = usingDummy ? DUMMY_EVENTS : events;

  return (
    <div className="space-y-6">
      {alert.message && (
        <Alert type={alert.type} message={alert.message} onClose={() => setAlert({ type: '', message: '' })} />
      )}

      {user && activeTab === 'dashboard' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Available Events" value={displayEvents.length} subtext={usingDummy ? 'Sample preview' : 'Approved DB events'} />
          <StatCard label="My Registrations" value={myRegistrations.length} accent="sky" subtext="Joined events" />
          <StatCard label="My Payments" value={myPayments.length} accent="amber" subtext="Completed" />
          <StatCard label="My Certificates" value={myCertificates.length} accent="emerald" subtext="Earned" />
        </div>
      )}

      {(activeTab === 'dashboard' || activeTab === 'browse') && (
        <div className="space-y-6">
          {/* Bloom-styled Sports Hero Banner */}
          <section className="rounded-3xl border border-border bg-muted/60 p-7 shadow-sm md:p-10">
            <div className="max-w-2xl space-y-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
                India&apos;s Sports Event Calendar &amp; Registration Hub
              </span>
              <h1 className="text-3xl font-semibold tracking-tight text-primary md:text-4xl">
                Discover, Register &amp; Compete in Live Sports Events
              </h1>
              <p className="text-sm text-muted-foreground">
                Browse marathons, cricket tournaments, football leagues, and badminton championships. Track your bib, schedules, results, and certificates in one place.
              </p>
            </div>

            {/* Category Quick Filter Pills */}
            <div className="mt-6 flex flex-wrap gap-2">
              <button
                onClick={() => handleCategoryPill('')}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  filters.category_id === ''
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'border border-border bg-card text-foreground/80 hover:bg-muted'
                }`}
              >
                All Sports
              </button>
              {categories.map((c) => (
                <button
                  key={c.event_cat_id}
                  onClick={() => handleCategoryPill(String(c.event_cat_id))}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                    String(filters.category_id) === String(c.event_cat_id)
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'border border-border bg-card text-foreground/80 hover:bg-muted'
                  }`}
                >
                  {c.cat_name}
                </button>
              ))}
            </div>
          </section>

          {/* Search & Filter Bar */}
          <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3 lg:grid-cols-6">
            <input
              placeholder="Search event name..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              className={INPUT_CLS}
            />
            <select
              value={filters.category_id}
              onChange={(e) => setFilters({ ...filters, category_id: e.target.value })}
              className={INPUT_CLS}
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.event_cat_id} value={c.event_cat_id}>{c.cat_name}</option>
              ))}
            </select>
            <input
              placeholder="City"
              value={filters.city}
              onChange={(e) => setFilters({ ...filters, city: e.target.value })}
              className={INPUT_CLS}
            />
            <input
              type="date"
              value={filters.date}
              onChange={(e) => setFilters({ ...filters, date: e.target.value })}
              className={INPUT_CLS}
            />
            <input
              type="number"
              min="0"
              placeholder="Max Fee (₹)"
              value={filters.max_fee}
              onChange={(e) => setFilters({ ...filters, max_fee: e.target.value })}
              className={INPUT_CLS}
            />
            <div className="flex gap-2">
              <select
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                className={INPUT_CLS}
              >
                <option value="">All Status</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Ongoing">Ongoing</option>
                <option value="Completed">Completed</option>
              </select>
              <button onClick={() => loadEvents()} className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white hover:bg-orange-500">
                Filter
              </button>
            </div>
          </div>

          {usingDummy && (
            <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-accent px-4 py-2.5 text-xs font-medium text-accent-foreground">
              <span>Showing sample preview events because no approved events are in PostgreSQL yet. Turn on &quot;DB Only&quot; to hide sample data.</span>
            </div>
          )}

          {displayEvents.length === 0 ? (
            <EmptyState
              title={dbOnly ? 'No approved events in database' : 'No matching events'}
              description={
                dbOnly
                  ? 'Events created or approved by Admin will appear here automatically.'
                  : 'Try adjusting your search or filter criteria.'
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {displayEvents.map((ev) => {
                const filledPct = Math.min(
                  100,
                  Math.round((Number(ev.registered_count || 0) / Math.max(Number(ev.max_participants || 1), 1)) * 100)
                );
                return (
                  <div
                    key={ev.event_id}
                    className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
                  >
                    {ev.banner_url ? (
                      <div className="relative h-40 w-full overflow-hidden">
                        <img src={ev.banner_url} alt={ev.event_name} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-accent-foreground shadow">
                          {ev.cat_name}
                        </span>
                      </div>
                    ) : (
                      <div className="relative flex h-32 items-center justify-center bg-gradient-to-br from-amber-50 via-muted to-amber-100/70 p-4 text-center">
                        <span className="rounded-full border border-amber-200 bg-white/90 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-accent-foreground">
                          {ev.cat_name} • {ev.subcat_name}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-1 flex-col justify-between p-5 space-y-3">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-semibold text-card-foreground">{ev.event_name}</h3>
                          <StatusBadge status={ev.status} />
                        </div>
                        <p className="mt-1 text-xs font-medium text-muted-foreground">{ev.venue}, {ev.city}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {new Date(ev.start_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                        </p>
                      </div>

                      <div>
                        <div className="mb-1 flex justify-between text-xs">
                          <span className="font-bold text-foreground">
                            {Number(ev.entry_fee) === 0 ? 'Free Entry' : `₹${ev.entry_fee}`}
                          </span>
                          <span className="text-muted-foreground">{ev.available_slots} slots left</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${filledPct}%` }} />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                        {ev.is_demo ? (
                          <span className="text-xs font-medium text-amber-700">Preview Event</span>
                        ) : ev.my_registration ? (
                          <StatusBadge status={ev.my_registration.status} />
                        ) : (
                          <span className="text-xs font-medium text-muted-foreground">Open for registration</span>
                        )}
                        <button
                          onClick={() => openEventDetails(ev)}
                          className="rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition hover:opacity-90"
                        >
                          View &amp; Register
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!user && (
            <section className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-orange-200 bg-orange-50 p-6 md:flex-row">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Organizing a Marathon, League, or Tournament?</h3>
                <p className="text-xs text-slate-600">
                  Register as an Organizer or Volunteer to create events, manage participants, publish results, and issue digital certificates.
                </p>
              </div>
              <button
                onClick={() => onRequireAuth?.()}
                className="whitespace-nowrap rounded-xl bg-indigo-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-600"
              >
                Get Started on KhelSetu
              </button>
            </section>
          )}
        </div>
      )}

      {activeTab === 'registrations' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">My Event Registrations</h2>
          {myRegistrations.length === 0 ? (
            <EmptyState title="No registrations yet" description="Browse events and register to participate." />
          ) : (
            <div className="space-y-3">
              {myRegistrations.map((r) => (
                <div key={r.registration_id} className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-900">{r.event_name}</h3>
                      <StatusBadge status={r.status} />
                      <StatusBadge status={r.payment_status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Bib #: <span className="font-mono font-bold text-orange-600">{r.bib_number}</span> • {r.venue}, {r.city} • {new Date(r.start_date).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {r.payment_status === 'Pending' && r.status !== 'Cancelled' && (
                      <button onClick={() => setPayModalReg(r)} className="rounded-xl bg-orange-600 px-3.5 py-1.5 text-xs font-bold text-white">
                        Pay ₹{r.entry_fee}
                      </button>
                    )}
                    <button onClick={() => setFeedbackModalEventId(r.event_id)} className="rounded-xl bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-700">
                      Submit Feedback
                    </button>
                    {r.status === 'Registered' && (
                      <button onClick={() => handleCancelRegistration(r.registration_id)} className="rounded-xl bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700">
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'payments' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">My Event Payments</h2>
          {myPayments.length === 0 ? (
            <EmptyState title="No payments yet" />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Transaction ID</th>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {myPayments.map((p) => (
                    <tr key={p.payment_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-orange-600">{p.transaction_id}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{p.event_name}</td>
                      <td className="px-4 py-3 text-slate-600">{p.payment_method}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">₹{p.amount}</td>
                      <td className="px-4 py-3"><StatusBadge status={p.payment_status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'certificates' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">My Certificates</h2>
          {myCertificates.length === 0 ? (
            <EmptyState title="No certificates issued yet" description="Certificates appear here once published by event organizers." />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {myCertificates.map((c) => (
                <div key={c.certificate_id} className="rounded-2xl border border-orange-200 bg-gradient-to-br from-white to-orange-50 p-6 shadow-sm space-y-2">
                  <span className="text-xs font-mono font-bold text-orange-600">{c.certificate_no}</span>
                  <h3 className="text-lg font-extrabold text-slate-900">{c.event_name}</h3>
                  <p className="text-xs font-medium text-slate-700">Awarded to {c.participant_name}</p>
                  <p className="text-xs text-slate-500">Issued: {new Date(c.issue_date).toLocaleDateString()} • {c.city}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal open={Boolean(detailEvent)} title={detailEvent?.event_name || ''} onClose={() => setDetailEvent(null)} maxWidth="max-w-3xl">
        {detailEvent && (
          <div className="space-y-5 text-sm">
            <p className="text-slate-700">{detailEvent.description || 'No description provided.'}</p>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
              <p><span className="font-semibold text-slate-900">Venue:</span> {detailEvent.venue}, {detailEvent.city}</p>
              <p><span className="font-semibold text-slate-900">Entry Fee:</span> ₹{detailEvent.entry_fee}</p>
              <p><span className="font-semibold text-slate-900">Start:</span> {new Date(detailEvent.start_date).toLocaleString()}</p>
              <p><span className="font-semibold text-slate-900">Available Slots:</span> {detailEvent.available_slots} / {detailEvent.max_participants}</p>
            </div>

            {detailSchedules.length > 0 && (
              <div>
                <h4 className="mb-2 font-bold text-slate-900">Event Schedule</h4>
                <div className="space-y-1.5">
                  {detailSchedules.map((s) => (
                    <div key={s.schedule_id} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                      <span className="font-bold text-slate-900">{s.title}</span> — {new Date(s.start_time).toLocaleString()}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {detailResults.length > 0 && (
              <div>
                <h4 className="mb-2 font-bold text-slate-900">Published Results</h4>
                <div className="space-y-1.5">
                  {detailResults.map((r) => (
                    <div key={r.result_id} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                      #{r.ranking} {r.first_name} {r.last_name} — {r.score}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {detailGallery.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {detailGallery.map((g) => (
                  <img key={g.gallery_id} src={g.image_url} alt={g.caption || 'Gallery'} className="h-24 w-full rounded-xl object-cover" />
                ))}
              </div>
            )}

            {detailFeedback.length > 0 && (
              <div>
                <h4 className="mb-2 font-bold text-slate-900">Participant &amp; Volunteer Feedback</h4>
                <div className="space-y-1.5">
                  {detailFeedback.map((f) => (
                    <div key={f.feedback_id} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                      <span className="text-amber-500">{'★'.repeat(f.rating)}</span> {f.first_name}: {f.comments}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!detailEvent.my_registration && detailEvent.available_slots > 0 && ['Upcoming', 'Ongoing'].includes(detailEvent.status) && (
              <div className="space-y-3 border-t border-border pt-4">
                {detailEvent.is_demo ? (
                  <div className="rounded-xl border border-amber-200 bg-accent p-3 text-xs text-accent-foreground">
                    This is sample preview data. Live registrations open once an Admin or Organizer publishes an event in PostgreSQL.
                  </div>
                ) : (
                  <>
                    {user && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {(detailEvent.participation_type === 'Team' || detailEvent.participation_type === 'Both') && (
                          <div>
                            <label className="mb-1 block text-xs font-medium text-muted-foreground">
                              Team Name {detailEvent.participation_type === 'Team' ? '*' : '(Optional)'}
                            </label>
                            <input
                              maxLength={150}
                              placeholder="Enter team name"
                              value={regForm.team_name}
                              onChange={(e) => {
                                setRegForm((p) => ({ ...p, team_name: e.target.value }));
                                if (regErrors.team_name) setRegErrors((p) => ({ ...p, team_name: '' }));
                              }}
                              className={INPUT_CLS}
                            />
                            <FieldError error={regErrors.team_name} />
                          </div>
                        )}
                        <div>
                          <label className="mb-1 block text-xs font-medium text-muted-foreground">Emergency Contact (Optional)</label>
                          <input
                            type="tel"
                            maxLength={20}
                            placeholder="e.g. 9876543210"
                            value={regForm.emergency_contact}
                            onChange={(e) => {
                              setRegForm((p) => ({ ...p, emergency_contact: e.target.value }));
                              if (regErrors.emergency_contact) setRegErrors((p) => ({ ...p, emergency_contact: '' }));
                            }}
                            className={INPUT_CLS}
                          />
                          <FieldError error={regErrors.emergency_contact} />
                        </div>
                      </div>
                    )}
                    <button
                      onClick={() => handleRegister(detailEvent)}
                      className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground hover:opacity-90"
                    >
                      {user ? 'Register for Event' : 'Sign In to Register'}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal open={Boolean(payModalReg)} title="Complete Event Payment" onClose={() => setPayModalReg(null)}>
        {payModalReg && (
          <form onSubmit={handlePay} className="space-y-4">
            <p className="text-sm text-slate-700">
              Event: <span className="font-bold text-slate-900">{payModalReg.event_name}</span> • Amount: <span className="font-bold text-orange-600">₹{payModalReg.entry_fee}</span>
            </p>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900">
              <option value="UPI">UPI</option>
              <option value="Card">Card</option>
              <option value="NetBanking">NetBanking</option>
              <option value="Wallet">Wallet</option>
              <option value="Cash">Cash</option>
            </select>
            <button type="submit" className="w-full rounded-xl bg-orange-600 py-2.5 text-sm font-bold text-white">
              Confirm Payment
            </button>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(feedbackModalEventId)}
        title="Submit Event Feedback"
        onClose={() => {
          setFeedbackModalEventId(null);
          setFeedbackErrors({});
        }}
      >
        <form noValidate onSubmit={handleSubmitFeedback} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Rating (1–5)</label>
            <select value={feedbackForm.rating} onChange={(e) => setFeedbackForm({ ...feedbackForm, rating: Number(e.target.value) })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900">
              {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} Stars</option>)}
            </select>
            <FieldError error={feedbackErrors.rating} />
          </div>
          <div>
            <textarea
              required
              maxLength={2000}
              placeholder="Share your experience..."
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
            Submit Feedback
          </button>
        </form>
      </Modal>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import { Alert, BarChartCard, EmptyState, FieldError, Modal, StatCard, StatusBadge } from '../components/UI.jsx';
import { notifyEventsUpdated, subscribeEventsUpdated } from '../utils/eventSync.js';
import { isValidEmail, validateEventForm, validateOptionalText, validatePhone, validateRequiredText, validateUrl } from '../utils/validation.js';

const EMPTY_EVENT = {
  event_name: '',
  event_cat_id: '',
  event_subcat_id: '',
  description: '',
  banner_url: '',
  registration_start_date: '',
  registration_end_date: '',
  start_date: '',
  end_date: '',
  venue: '',
  city: '',
  state: '',
  country: 'India',
  max_participants: 100,
  min_age: '',
  max_age: '',
  gender_category: 'All',
  participation_type: 'Individual',
  entry_fee: 0,
  target_budget: 0,
  status: 'Upcoming',
};

const INPUT_CLS =
  'w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none';

export default function AdminDashboard({ activeTab }) {
  const [analytics, setAnalytics] = useState(null);
  const [events, setEvents] = useState([]);
  const [pendingEvents, setPendingEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [sponsors, setSponsors] = useState([]);
  const [payments, setPayments] = useState([]);
  const [reports, setReports] = useState([]);

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [search, setSearch] = useState('');

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingRegCount, setEditingRegCount] = useState(0);
  const [eventForm, setEventForm] = useState(EMPTY_EVENT);
  const [eventFieldErrors, setEventFieldErrors] = useState({});
  const [formError, setFormError] = useState('');

  const [newCat, setNewCat] = useState({ cat_name: '', description: '' });
  const [catErrors, setCatErrors] = useState({});
  const [newSubcat, setNewSubcat] = useState({ event_cat_id: '', subcat_name: '', description: '' });
  const [subcatErrors, setSubcatErrors] = useState({});
  const [newSponsor, setNewSponsor] = useState({
    sponsor_name: '',
    website: '',
    contact_email: '',
    contact_phone: '',
  });
  const [sponsorErrors, setSponsorErrors] = useState({});

  async function loadTabData() {
    setLoading(true);
    try {
      if (activeTab === 'dashboard' || activeTab === 'analytics') {
        const [res, catRes] = await Promise.all([
          apiRequest('/api/admin/analytics'),
          apiRequest('/api/event-categories'),
        ]);
        setAnalytics(res.data);
        setCategories(catRes.data);
      } else if (activeTab === 'approvals') {
        const res = await apiRequest('/api/events/pending');
        setPendingEvents(res.data);
      } else if (activeTab === 'events') {
        const [res, catRes] = await Promise.all([
          apiRequest('/api/events'),
          apiRequest('/api/event-categories'),
        ]);
        setEvents(res.data);
        setCategories(catRes.data);
      } else if (activeTab === 'categories') {
        const res = await apiRequest('/api/event-categories');
        setCategories(res.data);
      } else if (activeTab === 'participants') {
        const res = await apiRequest('/api/admin/participants');
        setParticipants(res.data);
      } else if (activeTab === 'volunteers') {
        const res = await apiRequest('/api/admin/volunteers');
        setVolunteers(res.data);
      } else if (activeTab === 'sponsors') {
        const res = await apiRequest('/api/sponsors');
        setSponsors(res.data);
      } else if (activeTab === 'payments') {
        const res = await apiRequest('/api/event-payments');
        setPayments(res.data);
      } else if (activeTab === 'reports') {
        const res = await apiRequest('/api/event-reports');
        setReports(res.data);
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTabData();
  }, [activeTab]);

  useEffect(() => {
    return subscribeEventsUpdated(() => {
      loadTabData();
    });
  }, [activeTab]);

  async function openCreateEventModal() {
    if (categories.length === 0) {
      try {
        const catRes = await apiRequest('/api/event-categories');
        setCategories(catRes.data);
      } catch {
        // Ignore
      }
    }
    setEditingId(null);
    setEditingRegCount(0);
    setEventForm(EMPTY_EVENT);
    setEventFieldErrors({});
    setFormError('');
    setEventModalOpen(true);
  }

  async function openEditEventModal(ev) {
    if (categories.length === 0) {
      try {
        const catRes = await apiRequest('/api/event-categories');
        setCategories(catRes.data);
      } catch {
        // Ignore
      }
    }
    setEditingId(ev.event_id);
    setEditingRegCount(Number(ev.registered_count || 0));
    setEventFieldErrors({});
    setFormError('');
    setEventForm({
      event_name: ev.event_name || '',
      event_cat_id: String(ev.event_cat_id || ''),
      event_subcat_id: String(ev.event_subcat_id || ''),
      description: ev.description || '',
      banner_url: ev.banner_url || '',
      registration_start_date: ev.registration_start_date ? ev.registration_start_date.slice(0, 16) : '',
      registration_end_date: ev.registration_end_date ? ev.registration_end_date.slice(0, 16) : '',
      start_date: ev.start_date ? ev.start_date.slice(0, 16) : '',
      end_date: ev.end_date ? ev.end_date.slice(0, 16) : '',
      venue: ev.venue || '',
      city: ev.city || '',
      state: ev.state || '',
      country: ev.country || 'India',
      max_participants: ev.max_participants || 100,
      min_age: ev.min_age ?? '',
      max_age: ev.max_age ?? '',
      gender_category: ev.gender_category || 'All',
      participation_type: ev.participation_type || 'Individual',
      entry_fee: ev.entry_fee ?? 0,
      target_budget: ev.target_budget ?? 0,
      status: ev.status || 'Upcoming',
    });
    setEventModalOpen(true);
  }

  function updateEventField(key, value) {
    setEventForm((prev) => ({ ...prev, [key]: value }));
    if (eventFieldErrors[key]) {
      setEventFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
  }

  async function handleSaveEvent(e) {
    e.preventDefault();
    setFormError('');
    const errs = validateEventForm(eventForm, editingRegCount);
    if (Object.keys(errs).length > 0) {
      setEventFieldErrors(errs);
      setFormError('Please fix the highlighted fields below.');
      return;
    }
    setEventFieldErrors({});
    try {
      const payload = {
        ...eventForm,
        event_name: eventForm.event_name.trim(),
        description: eventForm.description.trim(),
        banner_url: eventForm.banner_url.trim(),
        venue: eventForm.venue.trim(),
        city: eventForm.city.trim(),
        state: eventForm.state.trim(),
        country: eventForm.country.trim(),
      };
      if (editingId) {
        await apiRequest(`/api/events/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
        setFeedback({ type: 'success', message: 'Event updated across all dashboards.' });
      } else {
        await apiRequest('/api/events', { method: 'POST', body: JSON.stringify(payload) });
        setFeedback({ type: 'success', message: 'Event created and published to Visitor, Participant, Volunteer, and Organizer views.' });
      }
      setEventModalOpen(false);
      notifyEventsUpdated();
      loadTabData();
    } catch (err) {
      setFormError(err.message);
    }
  }

  async function handleApproval(eventId, action) {
    try {
      await apiRequest(`/api/events/${eventId}/${action}`, {
        method: 'PATCH',
        body: JSON.stringify({ remarks: `${action === 'approve' ? 'Approved' : 'Rejected'} by Admin` }),
      });
      setFeedback({ type: 'success', message: `Event ${action === 'approve' ? 'approved' : 'rejected'} successfully` });
      notifyEventsUpdated();
      loadTabData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleDeleteEvent(eventId) {
    if (!window.confirm('Delete this event?')) return;
    try {
      await apiRequest(`/api/events/${eventId}`, { method: 'DELETE' });
      setFeedback({ type: 'success', message: 'Event deleted' });
      notifyEventsUpdated();
      loadTabData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleCreateCategory(e) {
    e.preventDefault();
    const errs = {};
    const nameErr = validateRequiredText(newCat.cat_name, 'Category name', { min: 2, max: 100 });
    if (nameErr) errs.cat_name = nameErr;
    const descErr = validateOptionalText(newCat.description, 'Description', { max: 1000 });
    if (descErr) errs.description = descErr;
    if (Object.keys(errs).length > 0) {
      setCatErrors(errs);
      return;
    }
    setCatErrors({});
    try {
      await apiRequest('/api/event-categories', {
        method: 'POST',
        body: JSON.stringify({ cat_name: newCat.cat_name.trim(), description: newCat.description.trim() }),
      });
      setNewCat({ cat_name: '', description: '' });
      setFeedback({ type: 'success', message: 'Category added' });
      loadTabData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleCreateSubcategory(e) {
    e.preventDefault();
    const errs = {};
    if (!newSubcat.event_cat_id) errs.event_cat_id = 'Please select a parent category.';
    const nameErr = validateRequiredText(newSubcat.subcat_name, 'Subcategory name', { min: 2, max: 100 });
    if (nameErr) errs.subcat_name = nameErr;
    if (Object.keys(errs).length > 0) {
      setSubcatErrors(errs);
      return;
    }
    setSubcatErrors({});
    try {
      await apiRequest('/api/event-subcategories', {
        method: 'POST',
        body: JSON.stringify({ ...newSubcat, subcat_name: newSubcat.subcat_name.trim() }),
      });
      setNewSubcat({ event_cat_id: '', subcat_name: '', description: '' });
      setFeedback({ type: 'success', message: 'Subcategory added' });
      loadTabData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleDeleteCategory(id) {
    if (!window.confirm('Delete this category?')) return;
    try {
      await apiRequest(`/api/event-categories/${id}`, { method: 'DELETE' });
      setFeedback({ type: 'success', message: 'Category deleted' });
      loadTabData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleCreateSponsor(e) {
    e.preventDefault();
    const errs = {};
    const nameErr = validateRequiredText(newSponsor.sponsor_name, 'Sponsor name', { min: 2, max: 150 });
    if (nameErr) errs.sponsor_name = nameErr;
    const webErr = validateUrl(newSponsor.website, 'Website URL');
    if (webErr) errs.website = webErr;
    if (newSponsor.contact_email.trim() && !isValidEmail(newSponsor.contact_email)) {
      errs.contact_email = 'Please enter a valid email address.';
    }
    const phoneErr = validatePhone(newSponsor.contact_phone, 'Contact phone');
    if (phoneErr) errs.contact_phone = phoneErr;
    if (Object.keys(errs).length > 0) {
      setSponsorErrors(errs);
      return;
    }
    setSponsorErrors({});
    try {
      await apiRequest('/api/sponsors', {
        method: 'POST',
        body: JSON.stringify({
          sponsor_name: newSponsor.sponsor_name.trim(),
          website: newSponsor.website.trim(),
          contact_email: newSponsor.contact_email.trim(),
          contact_phone: newSponsor.contact_phone.trim(),
        }),
      });
      setNewSponsor({ sponsor_name: '', website: '', contact_email: '', contact_phone: '' });
      setFeedback({ type: 'success', message: 'Sponsor added' });
      loadTabData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleDeleteSponsor(id) {
    if (!window.confirm('Delete this sponsor?')) return;
    try {
      await apiRequest(`/api/sponsors/${id}`, { method: 'DELETE' });
      setFeedback({ type: 'success', message: 'Sponsor deleted' });
      loadTabData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  const summary = analytics?.summary || {};
  const charts = analytics?.charts || {};
  const selectedCategoryObj = categories.find((c) => String(c.event_cat_id) === String(eventForm.event_cat_id));
  const subcats = selectedCategoryObj?.subcategories || [];

  return (
    <div className="space-y-6">
      {feedback.message && (
        <Alert type={feedback.type} message={feedback.message} onClose={() => setFeedback({ type: '', message: '' })} />
      )}

      {loading && <p className="text-sm text-muted-foreground">Loading data...</p>}

      {(activeTab === 'dashboard' || activeTab === 'analytics') && analytics && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-foreground">Platform Overview</h2>
              <p className="text-xs text-muted-foreground">Events added or approved here appear immediately on Visitor, Participant, Volunteer, and Organizer portals.</p>
            </div>
            <button
              onClick={openCreateEventModal}
              className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-xs hover:opacity-90"
            >
              + Add &amp; Publish Event
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Events" value={summary.total_events} subtext="All platform events" />
            <StatCard label="Upcoming Events" value={summary.upcoming_events} accent="sky" subtext="Approved & open" />
            <StatCard label="Ongoing Events" value={summary.ongoing_events} accent="orange" subtext="Active now" />
            <StatCard label="Completed Events" value={summary.completed_events} accent="emerald" subtext="Finished" />
            <StatCard label="Total Participants" value={summary.total_participants} accent="sky" subtext="Unique registered" />
            <StatCard label="Total Volunteers" value={summary.total_volunteers} accent="violet" subtext="Approved" />
            <StatCard label="Pending Approvals" value={summary.pending_approvals} accent="amber" subtext="Needs review" />
            <StatCard label="Total Event Revenue" value={`₹${Number(summary.total_event_revenue || 0).toLocaleString()}`} accent="emerald" subtext="Confirmed payments" />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <BarChartCard title="Event Status Distribution" items={charts.status_distribution} />
            <BarChartCard title="Monthly Event Registrations" items={charts.monthly_registrations} />
            <BarChartCard title="Event Category Distribution" items={charts.category_distribution} />
            <BarChartCard
              title="Top Event Revenue"
              items={charts.event_revenue}
              formatValue={(v) => `₹${Number(v || 0).toLocaleString()}`}
            />
          </div>
        </>
      )}

      {activeTab === 'approvals' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Pending Event Approval Requests</h2>
          {pendingEvents.length === 0 ? (
            <EmptyState title="No pending approvals" description="All organizer event requests have been reviewed." />
          ) : (
            <div className="space-y-3">
              {pendingEvents.map((ev) => (
                <div key={ev.event_id} className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-900">{ev.event_name}</h3>
                      <StatusBadge status={ev.approval_status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {ev.cat_name} / {ev.subcat_name} • {ev.city}, {ev.state} • Organizer: {ev.organizer_name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Dates: {new Date(ev.start_date).toLocaleDateString()} – {new Date(ev.end_date).toLocaleDateString()} • Fee: ₹{ev.entry_fee} • Max: {ev.max_participants}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleApproval(ev.event_id, 'approve')}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleApproval(ev.event_id, 'reject')}
                      className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'events' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-foreground">All Platform Events</h2>
            <div className="flex flex-wrap items-center gap-2">
              <input
                placeholder="Search events..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="rounded-xl border border-border bg-card px-3.5 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
              />
              <button
                onClick={openCreateEventModal}
                className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-xs hover:opacity-90"
              >
                + Add &amp; Publish Event
              </button>
            </div>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted text-xs font-semibold uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Organizer</th>
                  <th className="px-4 py-3">City</th>
                  <th className="px-4 py-3">Slots</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Approval</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {events
                  .filter((e) => e.event_name.toLowerCase().includes(search.toLowerCase()))
                  .map((ev) => (
                    <tr key={ev.event_id} className="hover:bg-muted/50">
                      <td className="px-4 py-3 font-semibold text-foreground">{ev.event_name}</td>
                      <td className="px-4 py-3 text-muted-foreground">{ev.cat_name} / {ev.subcat_name}</td>
                      <td className="px-4 py-3 text-muted-foreground">{ev.organizer_name}</td>
                      <td className="px-4 py-3 text-muted-foreground">{ev.city}</td>
                      <td className="px-4 py-3 text-muted-foreground">{ev.registered_count}/{ev.max_participants}</td>
                      <td className="px-4 py-3"><StatusBadge status={ev.status} /></td>
                      <td className="px-4 py-3"><StatusBadge status={ev.approval_status} /></td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {ev.approval_status !== 'Approved' && (
                            <button
                              onClick={() => handleApproval(ev.event_id, 'approve')}
                              className="text-xs font-semibold text-emerald-600 hover:underline"
                            >
                              Approve
                            </button>
                          )}
                          <button
                            onClick={() => openEditEventModal(ev)}
                            className="text-xs font-semibold text-accent-foreground hover:underline"
                          >
                            Edit
                          </button>
                          <button onClick={() => handleDeleteEvent(ev.event_id)} className="text-xs font-semibold text-rose-600 hover:underline">
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="font-bold text-slate-900">Add Event Category</h3>
            <form noValidate onSubmit={handleCreateCategory} className="space-y-3">
              <div>
                <input
                  required
                  maxLength={100}
                  placeholder="Category name (e.g. Tennis)"
                  value={newCat.cat_name}
                  onChange={(e) => {
                    setNewCat({ ...newCat, cat_name: e.target.value });
                    if (catErrors.cat_name) setCatErrors((p) => ({ ...p, cat_name: '' }));
                  }}
                  className={INPUT_CLS}
                />
                <FieldError error={catErrors.cat_name} />
              </div>
              <div>
                <input
                  maxLength={1000}
                  placeholder="Description"
                  value={newCat.description}
                  onChange={(e) => {
                    setNewCat({ ...newCat, description: e.target.value });
                    if (catErrors.description) setCatErrors((p) => ({ ...p, description: '' }));
                  }}
                  className={INPUT_CLS}
                />
                <FieldError error={catErrors.description} />
              </div>
              <button className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500">
                Add Category
              </button>
            </form>

            <h3 className="pt-4 font-bold text-slate-900">Add Event Subcategory</h3>
            <form noValidate onSubmit={handleCreateSubcategory} className="space-y-3">
              <div>
                <select
                  required
                  value={newSubcat.event_cat_id}
                  onChange={(e) => {
                    setNewSubcat({ ...newSubcat, event_cat_id: e.target.value });
                    if (subcatErrors.event_cat_id) setSubcatErrors((p) => ({ ...p, event_cat_id: '' }));
                  }}
                  className={INPUT_CLS}
                >
                  <option value="">Select Category</option>
                  {categories.map((c) => (
                    <option key={c.event_cat_id} value={c.event_cat_id}>{c.cat_name}</option>
                  ))}
                </select>
                <FieldError error={subcatErrors.event_cat_id} />
              </div>
              <div>
                <input
                  required
                  maxLength={100}
                  placeholder="Subcategory name"
                  value={newSubcat.subcat_name}
                  onChange={(e) => {
                    setNewSubcat({ ...newSubcat, subcat_name: e.target.value });
                    if (subcatErrors.subcat_name) setSubcatErrors((p) => ({ ...p, subcat_name: '' }));
                  }}
                  className={INPUT_CLS}
                />
                <FieldError error={subcatErrors.subcat_name} />
              </div>
              <button className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500">
                Add Subcategory
              </button>
            </form>
          </div>

          <div className="space-y-3">
            {categories.map((c) => (
              <div key={c.event_cat_id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900">{c.cat_name}</h4>
                  <button onClick={() => handleDeleteCategory(c.event_cat_id)} className="text-xs font-semibold text-rose-600 hover:underline">
                    Delete
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(c.subcategories || []).map((s) => (
                    <span key={s.subcat_id} className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-orange-700">
                      {s.subcat_name}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'participants' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Participant</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Bib #</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {participants.map((p) => (
                <tr key={p.registration_id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{p.first_name} {p.last_name}</td>
                  <td className="px-4 py-3 text-slate-600">{p.email}</td>
                  <td className="px-4 py-3 text-slate-600">{p.event_name}</td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-orange-600">{p.bib_number}</td>
                  <td className="px-4 py-3"><StatusBadge status={p.payment_status} /></td>
                  <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'volunteers' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Volunteer</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Role / Task</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {volunteers.map((v) => (
                <tr key={v.volunteer_assignment_id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{v.first_name} {v.last_name} ({v.email})</td>
                  <td className="px-4 py-3 text-slate-600">{v.event_name}</td>
                  <td className="px-4 py-3 text-slate-600">{v.role_label} {v.task_title ? `— ${v.task_title}` : ''}</td>
                  <td className="px-4 py-3"><StatusBadge status={v.request_status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'sponsors' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form noValidate onSubmit={handleCreateSponsor} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="font-bold text-slate-900">Add Sponsor</h3>
            <div>
              <input
                required
                maxLength={150}
                placeholder="Sponsor Name *"
                value={newSponsor.sponsor_name}
                onChange={(e) => {
                  setNewSponsor({ ...newSponsor, sponsor_name: e.target.value });
                  if (sponsorErrors.sponsor_name) setSponsorErrors((p) => ({ ...p, sponsor_name: '' }));
                }}
                className={INPUT_CLS}
              />
              <FieldError error={sponsorErrors.sponsor_name} />
            </div>
            <div>
              <input
                type="url"
                placeholder="Website (https://...)"
                value={newSponsor.website}
                onChange={(e) => {
                  setNewSponsor({ ...newSponsor, website: e.target.value });
                  if (sponsorErrors.website) setSponsorErrors((p) => ({ ...p, website: '' }));
                }}
                className={INPUT_CLS}
              />
              <FieldError error={sponsorErrors.website} />
            </div>
            <div>
              <input
                type="email"
                maxLength={255}
                placeholder="Contact Email"
                value={newSponsor.contact_email}
                onChange={(e) => {
                  setNewSponsor({ ...newSponsor, contact_email: e.target.value });
                  if (sponsorErrors.contact_email) setSponsorErrors((p) => ({ ...p, contact_email: '' }));
                }}
                className={INPUT_CLS}
              />
              <FieldError error={sponsorErrors.contact_email} />
            </div>
            <div>
              <input
                type="tel"
                maxLength={20}
                placeholder="Contact Phone"
                value={newSponsor.contact_phone}
                onChange={(e) => {
                  setNewSponsor({ ...newSponsor, contact_phone: e.target.value });
                  if (sponsorErrors.contact_phone) setSponsorErrors((p) => ({ ...p, contact_phone: '' }));
                }}
                className={INPUT_CLS}
              />
              <FieldError error={sponsorErrors.contact_phone} />
            </div>
            <button className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500">Add Sponsor</button>
          </form>
          <div className="space-y-3">
            {sponsors.map((s) => (
              <div key={s.sponsor_id} className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div>
                  <p className="font-bold text-slate-900">{s.sponsor_name}</p>
                  <p className="text-xs text-slate-500">{s.contact_email || s.website || 'No contact info'}</p>
                </div>
                <button onClick={() => handleDeleteSponsor(s.sponsor_id)} className="text-xs font-semibold text-rose-600 hover:underline">Delete</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'payments' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Transaction ID</th>
                <th className="px-4 py-3">Participant</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {payments.map((p) => (
                <tr key={p.payment_id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-orange-600">{p.transaction_id}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{p.participant_name}</td>
                  <td className="px-4 py-3 text-slate-600">{p.event_name}</td>
                  <td className="px-4 py-3 text-slate-600">{p.payment_method}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">₹{p.amount}</td>
                  <td className="px-4 py-3"><StatusBadge status={p.payment_status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Registrations</th>
                <th className="px-4 py-3">Attended</th>
                <th className="px-4 py-3">Volunteers</th>
                <th className="px-4 py-3">Reg. Revenue</th>
                <th className="px-4 py-3">Sponsors</th>
                <th className="px-4 py-3">Budget Spent / Alloc</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {reports.map((r) => (
                <tr key={r.event_id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{r.event_name}</td>
                  <td className="px-4 py-3 text-slate-600">{r.total_registrations}/{r.max_participants}</td>
                  <td className="px-4 py-3 text-slate-600">{r.attended_count}</td>
                  <td className="px-4 py-3 text-slate-600">{r.volunteer_count}</td>
                  <td className="px-4 py-3 font-semibold text-emerald-700">₹{r.registration_revenue}</td>
                  <td className="px-4 py-3 font-semibold text-indigo-700">₹{r.sponsorship_total}</td>
                  <td className="px-4 py-3 text-slate-600">₹{r.budget_spent} / ₹{r.budget_allocated}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={eventModalOpen} title={editingId ? 'Edit Event' : 'Create & Publish Event'} onClose={() => setEventModalOpen(false)} maxWidth="max-w-3xl">
        {formError && (
          <div className="mb-3">
            <Alert type="error" message={formError} onClose={() => setFormError('')} />
          </div>
        )}
        <form noValidate onSubmit={handleSaveEvent} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <input required maxLength={200} placeholder="Event Name *" value={eventForm.event_name} onChange={(e) => updateEventField('event_name', e.target.value)} className={INPUT_CLS} />
            <FieldError error={eventFieldErrors.event_name} />
          </div>
          <div>
            <select
              required
              value={eventForm.event_cat_id}
              onChange={(e) => {
                setEventForm((prev) => ({ ...prev, event_cat_id: e.target.value, event_subcat_id: '' }));
                setEventFieldErrors((prev) => ({ ...prev, event_cat_id: '', event_subcat_id: '' }));
              }}
              className={INPUT_CLS}
            >
              <option value="">Select Category *</option>
              {categories.map((c) => <option key={c.event_cat_id} value={c.event_cat_id}>{c.cat_name}</option>)}
            </select>
            <FieldError error={eventFieldErrors.event_cat_id} />
          </div>
          <div>
            <select required value={eventForm.event_subcat_id} onChange={(e) => updateEventField('event_subcat_id', e.target.value)} className={INPUT_CLS}>
              <option value="">Select Subcategory *</option>
              {subcats.map((s) => <option key={s.subcat_id} value={s.subcat_id}>{s.subcat_name}</option>)}
            </select>
            <FieldError error={eventFieldErrors.event_subcat_id} />
          </div>
          <div className="sm:col-span-2">
            <textarea maxLength={5000} placeholder="Event Description" value={eventForm.description} onChange={(e) => updateEventField('description', e.target.value)} className={INPUT_CLS} rows={2} />
            <FieldError error={eventFieldErrors.description} />
          </div>
          <div className="sm:col-span-2">
            <input type="url" placeholder="Event Banner URL (https://...)" value={eventForm.banner_url} onChange={(e) => updateEventField('banner_url', e.target.value)} className={INPUT_CLS} />
            <FieldError error={eventFieldErrors.banner_url} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Registration Start</label>
            <input type="datetime-local" value={eventForm.registration_start_date} onChange={(e) => updateEventField('registration_start_date', e.target.value)} className={INPUT_CLS} />
            <FieldError error={eventFieldErrors.registration_start_date} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Registration End</label>
            <input type="datetime-local" min={eventForm.registration_start_date || undefined} value={eventForm.registration_end_date} onChange={(e) => updateEventField('registration_end_date', e.target.value)} className={INPUT_CLS} />
            <FieldError error={eventFieldErrors.registration_end_date} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Event Start Date *</label>
            <input required type="datetime-local" value={eventForm.start_date} onChange={(e) => updateEventField('start_date', e.target.value)} className={INPUT_CLS} />
            <FieldError error={eventFieldErrors.start_date} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Event End Date *</label>
            <input required type="datetime-local" min={eventForm.start_date || undefined} value={eventForm.end_date} onChange={(e) => updateEventField('end_date', e.target.value)} className={INPUT_CLS} />
            <FieldError error={eventFieldErrors.end_date} />
          </div>
          <div>
            <input required maxLength={500} placeholder="Venue *" value={eventForm.venue} onChange={(e) => updateEventField('venue', e.target.value)} className={INPUT_CLS} />
            <FieldError error={eventFieldErrors.venue} />
          </div>
          <div>
            <input required maxLength={100} placeholder="City *" value={eventForm.city} onChange={(e) => updateEventField('city', e.target.value)} className={INPUT_CLS} />
            <FieldError error={eventFieldErrors.city} />
          </div>
          <div>
            <input required maxLength={100} placeholder="State *" value={eventForm.state} onChange={(e) => updateEventField('state', e.target.value)} className={INPUT_CLS} />
            <FieldError error={eventFieldErrors.state} />
          </div>
          <div>
            <input required maxLength={100} placeholder="Country *" value={eventForm.country} onChange={(e) => updateEventField('country', e.target.value)} className={INPUT_CLS} />
            <FieldError error={eventFieldErrors.country} />
          </div>
          <div>
            <input required type="number" min={Math.max(1, editingRegCount)} step="1" placeholder="Max Participants *" value={eventForm.max_participants} onChange={(e) => updateEventField('max_participants', e.target.value)} className={INPUT_CLS} />
            <FieldError error={eventFieldErrors.max_participants} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <input type="number" min="0" max="120" step="1" placeholder="Min Age" value={eventForm.min_age} onChange={(e) => updateEventField('min_age', e.target.value)} className={INPUT_CLS} />
              <FieldError error={eventFieldErrors.min_age} />
            </div>
            <div>
              <input type="number" min="0" max="120" step="1" placeholder="Max Age" value={eventForm.max_age} onChange={(e) => updateEventField('max_age', e.target.value)} className={INPUT_CLS} />
              <FieldError error={eventFieldErrors.max_age} />
            </div>
          </div>
          <select value={eventForm.gender_category} onChange={(e) => updateEventField('gender_category', e.target.value)} className={INPUT_CLS}>
            <option value="All">All Genders</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Mixed">Mixed</option>
          </select>
          <select value={eventForm.participation_type} onChange={(e) => updateEventField('participation_type', e.target.value)} className={INPUT_CLS}>
            <option value="Individual">Individual</option>
            <option value="Team">Team</option>
            <option value="Both">Both</option>
          </select>
          <div>
            <input type="number" min="0" step="0.01" placeholder="Entry Fee (₹)" value={eventForm.entry_fee} onChange={(e) => updateEventField('entry_fee', e.target.value)} className={INPUT_CLS} />
            <FieldError error={eventFieldErrors.entry_fee} />
          </div>
          <div>
            <input type="number" min="0" step="0.01" placeholder="Target Budget (₹)" value={eventForm.target_budget} onChange={(e) => updateEventField('target_budget', e.target.value)} className={INPUT_CLS} />
            <FieldError error={eventFieldErrors.target_budget} />
          </div>
          {editingId && (
            <select value={eventForm.status} onChange={(e) => updateEventField('status', e.target.value)} className={`${INPUT_CLS} sm:col-span-2`}>
              <option value="Upcoming">Upcoming</option>
              <option value="Ongoing">Ongoing</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          )}
          <button type="submit" className="rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 sm:col-span-2">
            {editingId ? 'Save Changes' : 'Create & Publish Event'}
          </button>
        </form>
      </Modal>
    </div>
  );
}

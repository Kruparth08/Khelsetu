import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import { Alert, BarChartCard, EmptyState, StatCard, StatusBadge } from '../components/UI.jsx';

const INPUT_CLS =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-orange-500 focus:outline-none';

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

  const [newCat, setNewCat] = useState({ cat_name: '', description: '' });
  const [newSubcat, setNewSubcat] = useState({ event_cat_id: '', subcat_name: '', description: '' });
  const [newSponsor, setNewSponsor] = useState({
    sponsor_name: '',
    website: '',
    contact_email: '',
    contact_phone: '',
  });

  async function loadTabData() {
    setLoading(true);
    try {
      if (activeTab === 'dashboard' || activeTab === 'analytics') {
        const res = await apiRequest('/api/admin/analytics');
        setAnalytics(res.data);
      } else if (activeTab === 'approvals') {
        const res = await apiRequest('/api/events/pending');
        setPendingEvents(res.data);
      } else if (activeTab === 'events') {
        const res = await apiRequest('/api/events');
        setEvents(res.data);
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

  async function handleApproval(eventId, action) {
    try {
      await apiRequest(`/api/events/${eventId}/${action}`, {
        method: 'PATCH',
        body: JSON.stringify({ remarks: `${action === 'approve' ? 'Approved' : 'Rejected'} by Admin` }),
      });
      setFeedback({ type: 'success', message: `Event ${action === 'approve' ? 'approved' : 'rejected'} successfully` });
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
      loadTabData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleCreateCategory(e) {
    e.preventDefault();
    try {
      await apiRequest('/api/event-categories', { method: 'POST', body: JSON.stringify(newCat) });
      setNewCat({ cat_name: '', description: '' });
      setFeedback({ type: 'success', message: 'Category added' });
      loadTabData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleCreateSubcategory(e) {
    e.preventDefault();
    try {
      await apiRequest('/api/event-subcategories', { method: 'POST', body: JSON.stringify(newSubcat) });
      setNewSubcat({ event_cat_id: '', subcat_name: '', description: '' });
      setFeedback({ type: 'success', message: 'Subcategory added' });
      loadTabData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleDeleteCategory(id) {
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
    try {
      await apiRequest('/api/sponsors', { method: 'POST', body: JSON.stringify(newSponsor) });
      setNewSponsor({ sponsor_name: '', website: '', contact_email: '', contact_phone: '' });
      setFeedback({ type: 'success', message: 'Sponsor added' });
      loadTabData();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleDeleteSponsor(id) {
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

  return (
    <div className="space-y-6">
      {feedback.message && (
        <Alert type={feedback.type} message={feedback.message} onClose={() => setFeedback({ type: '', message: '' })} />
      )}

      {loading && <p className="text-sm text-slate-500">Loading data...</p>}

      {(activeTab === 'dashboard' || activeTab === 'analytics') && analytics && (
        <>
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
            <h2 className="text-lg font-bold text-slate-900">All Platform Events</h2>
            <input
              placeholder="Search events..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
            />
          </div>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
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
              <tbody className="divide-y divide-slate-200">
                {events
                  .filter((e) => e.event_name.toLowerCase().includes(search.toLowerCase()))
                  .map((ev) => (
                    <tr key={ev.event_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-900">{ev.event_name}</td>
                      <td className="px-4 py-3 text-slate-600">{ev.cat_name} / {ev.subcat_name}</td>
                      <td className="px-4 py-3 text-slate-600">{ev.organizer_name}</td>
                      <td className="px-4 py-3 text-slate-600">{ev.city}</td>
                      <td className="px-4 py-3 text-slate-600">{ev.registered_count}/{ev.max_participants}</td>
                      <td className="px-4 py-3"><StatusBadge status={ev.status} /></td>
                      <td className="px-4 py-3"><StatusBadge status={ev.approval_status} /></td>
                      <td className="px-4 py-3">
                        <button onClick={() => handleDeleteEvent(ev.event_id)} className="text-xs font-semibold text-rose-600 hover:underline">
                          Delete
                        </button>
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
            <form onSubmit={handleCreateCategory} className="space-y-3">
              <input required placeholder="Category name (e.g. Tennis)" value={newCat.cat_name} onChange={(e) => setNewCat({ ...newCat, cat_name: e.target.value })} className={INPUT_CLS} />
              <input placeholder="Description" value={newCat.description} onChange={(e) => setNewCat({ ...newCat, description: e.target.value })} className={INPUT_CLS} />
              <button className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500">
                Add Category
              </button>
            </form>

            <h3 className="pt-4 font-bold text-slate-900">Add Event Subcategory</h3>
            <form onSubmit={handleCreateSubcategory} className="space-y-3">
              <select required value={newSubcat.event_cat_id} onChange={(e) => setNewSubcat({ ...newSubcat, event_cat_id: e.target.value })} className={INPUT_CLS}>
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c.event_cat_id} value={c.event_cat_id}>{c.cat_name}</option>
                ))}
              </select>
              <input required placeholder="Subcategory name" value={newSubcat.subcat_name} onChange={(e) => setNewSubcat({ ...newSubcat, subcat_name: e.target.value })} className={INPUT_CLS} />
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
          <form onSubmit={handleCreateSponsor} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="font-bold text-slate-900">Add Sponsor</h3>
            <input required placeholder="Sponsor Name" value={newSponsor.sponsor_name} onChange={(e) => setNewSponsor({ ...newSponsor, sponsor_name: e.target.value })} className={INPUT_CLS} />
            <input placeholder="Website" value={newSponsor.website} onChange={(e) => setNewSponsor({ ...newSponsor, website: e.target.value })} className={INPUT_CLS} />
            <input placeholder="Contact Email" value={newSponsor.contact_email} onChange={(e) => setNewSponsor({ ...newSponsor, contact_email: e.target.value })} className={INPUT_CLS} />
            <input placeholder="Contact Phone" value={newSponsor.contact_phone} onChange={(e) => setNewSponsor({ ...newSponsor, contact_phone: e.target.value })} className={INPUT_CLS} />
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
    </div>
  );
}

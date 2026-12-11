import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import { Alert, EmptyState, Modal, StatCard, StatusBadge } from '../components/UI.jsx';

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
};

const INPUT_CLS =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-orange-500 focus:outline-none';

export default function OrganizerDashboard({ activeTab }) {
  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [reports, setReports] = useState([]);
  const [sponsors, setSponsors] = useState([]);

  const [selectedEvent, setSelectedEvent] = useState(null);
  const [workspaceTab, setWorkspaceTab] = useState('registrations');
  const [registrations, setRegistrations] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [budget, setBudget] = useState(null);
  const [eventSponsors, setEventSponsors] = useState([]);
  const [gallery, setGallery] = useState([]);
  const [results, setResults] = useState([]);
  const [certificates, setCertificates] = useState([]);

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [eventForm, setEventForm] = useState(EMPTY_EVENT);
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [schedForm, setSchedForm] = useState({ title: '', start_time: '', end_time: '', location: '', description: '' });
  const [budgetItemForm, setBudgetItemForm] = useState({ item_name: '', category: '', estimated_cost: 0, actual_cost: 0, quantity: 1 });
  const [sponsorLinkForm, setSponsorLinkForm] = useState({ sponsor_id: '', sponsorship_amount: 0, tier: 'Gold' });
  const [galleryForm, setGalleryForm] = useState({ image_url: '', caption: '', is_banner: false });
  const [resultForm, setResultForm] = useState({ user_id: '', ranking: 1, score: '', category: 'General', remarks: '' });
  const [taskDrafts, setTaskDrafts] = useState({});

  async function loadBase() {
    try {
      const [evRes, catRes, repRes, spRes] = await Promise.all([
        apiRequest('/api/events?organizer_only=true'),
        apiRequest('/api/event-categories'),
        apiRequest('/api/event-reports'),
        apiRequest('/api/sponsors'),
      ]);
      setEvents(evRes.data);
      setCategories(catRes.data);
      setReports(repRes.data);
      setSponsors(spRes.data);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  useEffect(() => {
    loadBase();
  }, [activeTab]);

  async function loadEventWorkspace(ev) {
    setSelectedEvent(ev);
    try {
      const [regRes, volRes, schRes, budRes, spRes, galRes, resRes, certRes] = await Promise.all([
        apiRequest(`/api/events/${ev.event_id}/registrations`),
        apiRequest(`/api/events/${ev.event_id}/volunteers`),
        apiRequest(`/api/events/${ev.event_id}/schedules`),
        apiRequest(`/api/events/${ev.event_id}/budget`),
        apiRequest(`/api/events/${ev.event_id}/sponsors`),
        apiRequest(`/api/events/${ev.event_id}/gallery`),
        apiRequest(`/api/events/${ev.event_id}/results`),
        apiRequest(`/api/events/${ev.event_id}/certificates`),
      ]);
      setRegistrations(regRes.data);
      setVolunteers(volRes.data);
      setSchedules(schRes.data);
      setBudget(budRes.data);
      setEventSponsors(spRes.data);
      setGallery(galRes.data);
      setResults(resRes.data);
      setCertificates(certRes.data);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  function openCreateModal() {
    setEditingId(null);
    setEventForm(EMPTY_EVENT);
    setFormError('');
    setEventModalOpen(true);
  }

  function openEditModal(ev) {
    setEditingId(ev.event_id);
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

  async function handleSaveEvent(e) {
    e.preventDefault();
    setFormError('');
    if (new Date(eventForm.end_date) < new Date(eventForm.start_date)) {
      setFormError('Event End Date must be on or after Event Start Date.');
      return;
    }
    if (
      eventForm.registration_start_date &&
      eventForm.registration_end_date &&
      new Date(eventForm.registration_end_date) < new Date(eventForm.registration_start_date)
    ) {
      setFormError('Registration End Date must be on or after Registration Start Date.');
      return;
    }
    try {
      if (editingId) {
        await apiRequest(`/api/events/${editingId}`, { method: 'PUT', body: JSON.stringify(eventForm) });
        setFeedback({ type: 'success', message: 'Event updated successfully' });
      } else {
        await apiRequest('/api/events', { method: 'POST', body: JSON.stringify(eventForm) });
        setFeedback({ type: 'success', message: 'Event request submitted for admin approval' });
      }
      setEventModalOpen(false);
      loadBase();
    } catch (err) {
      setFormError(err.message);
    }
  }

  async function handleMarkAttendance(registrationId, status) {
    try {
      await apiRequest(`/api/events/${selectedEvent.event_id}/participant-attendance`, {
        method: 'POST',
        body: JSON.stringify({ registration_id: registrationId, status }),
      });
      setFeedback({ type: 'success', message: `Marked participant ${status}` });
      loadEventWorkspace(selectedEvent);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleVolunteerUpdate(assignmentId, requestStatus) {
    const draft = taskDrafts[assignmentId] || {};
    try {
      await apiRequest(`/api/event-volunteers/${assignmentId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          request_status: requestStatus,
          task_title: draft.task_title,
          task_description: draft.task_description,
          role_label: draft.role_label,
        }),
      });
      setFeedback({ type: 'success', message: 'Volunteer updated' });
      loadEventWorkspace(selectedEvent);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleAddSchedule(e) {
    e.preventDefault();
    try {
      await apiRequest(`/api/events/${selectedEvent.event_id}/schedules`, {
        method: 'POST',
        body: JSON.stringify(schedForm),
      });
      setSchedForm({ title: '', start_time: '', end_time: '', location: '', description: '' });
      loadEventWorkspace(selectedEvent);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleAddBudgetItem(e) {
    e.preventDefault();
    try {
      await apiRequest(`/api/events/${selectedEvent.event_id}/budget/items`, {
        method: 'POST',
        body: JSON.stringify(budgetItemForm),
      });
      setBudgetItemForm({ item_name: '', category: '', estimated_cost: 0, actual_cost: 0, quantity: 1 });
      loadEventWorkspace(selectedEvent);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleLinkSponsor(e) {
    e.preventDefault();
    try {
      await apiRequest(`/api/events/${selectedEvent.event_id}/sponsors`, {
        method: 'POST',
        body: JSON.stringify(sponsorLinkForm),
      });
      setSponsorLinkForm({ sponsor_id: '', sponsorship_amount: 0, tier: 'Gold' });
      loadEventWorkspace(selectedEvent);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleAddGallery(e) {
    e.preventDefault();
    try {
      await apiRequest(`/api/events/${selectedEvent.event_id}/gallery`, {
        method: 'POST',
        body: JSON.stringify(galleryForm),
      });
      setGalleryForm({ image_url: '', caption: '', is_banner: false });
      loadEventWorkspace(selectedEvent);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handlePublishResult(e) {
    e.preventDefault();
    try {
      await apiRequest(`/api/events/${selectedEvent.event_id}/results`, {
        method: 'POST',
        body: JSON.stringify(resultForm),
      });
      setResultForm({ user_id: '', ranking: 1, score: '', category: 'General', remarks: '' });
      setFeedback({ type: 'success', message: 'Result published' });
      loadEventWorkspace(selectedEvent);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleGenerateCertificate(userId) {
    try {
      await apiRequest(`/api/events/${selectedEvent.event_id}/certificates`, {
        method: 'POST',
        body: JSON.stringify({ user_id: userId }),
      });
      setFeedback({ type: 'success', message: 'Certificate generated' });
      loadEventWorkspace(selectedEvent);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  const selectedCategoryObj = categories.find((c) => String(c.event_cat_id) === String(eventForm.event_cat_id));
  const subcats = selectedCategoryObj?.subcategories || [];

  return (
    <div className="space-y-6">
      {feedback.message && (
        <Alert type={feedback.type} message={feedback.message} onClose={() => setFeedback({ type: '', message: '' })} />
      )}

      {activeTab === 'dashboard' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="My Events" value={events.length} subtext="Total created" />
          <StatCard label="Approved Events" value={events.filter((e) => e.approval_status === 'Approved').length} accent="emerald" subtext="Published" />
          <StatCard label="Pending Approval" value={events.filter((e) => e.approval_status === 'Pending').length} accent="amber" subtext="Awaiting admin" />
          <StatCard
            label="Total Registrations"
            value={events.reduce((acc, e) => acc + Number(e.registered_count || 0), 0)}
            accent="sky"
            subtext="Across my events"
          />
        </div>
      )}

      {(activeTab === 'dashboard' || activeTab === 'my-events') && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">My Events</h2>
            <button
              onClick={openCreateModal}
              className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-orange-500"
            >
              + Request New Event
            </button>
          </div>

          {events.length === 0 ? (
            <EmptyState title="No events yet" description="Submit your first event request to get started." />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {events.map((ev) => (
                <div key={ev.event_id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-slate-900">{ev.event_name}</h3>
                      <p className="text-xs text-slate-500">{ev.cat_name} / {ev.subcat_name} • {ev.city}</p>
                    </div>
                    <div className="flex gap-1.5">
                      <StatusBadge status={ev.approval_status} />
                      <StatusBadge status={ev.status} />
                    </div>
                  </div>
                  <p className="text-xs text-slate-600">
                    {new Date(ev.start_date).toLocaleDateString()} • Slots: {ev.registered_count}/{ev.max_participants} • Fee: ₹{ev.entry_fee}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      onClick={() => loadEventWorkspace(ev)}
                      className="rounded-xl bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      Manage Event
                    </button>
                    <button
                      onClick={() => openEditModal(ev)}
                      className="rounded-xl border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {selectedEvent && (activeTab === 'dashboard' || activeTab === 'my-events') && (
        <div className="rounded-2xl border border-orange-200 bg-white p-6 shadow-md space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-orange-600">Event Management Workspace</span>
              <h3 className="text-lg font-extrabold text-slate-900">{selectedEvent.event_name}</h3>
            </div>
            <button onClick={() => setSelectedEvent(null)} className="text-xs font-semibold text-slate-500 hover:text-slate-900">
              Close Workspace
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              ['registrations', 'Registrations & Attendance'],
              ['volunteers', 'Volunteers'],
              ['schedules', 'Schedules'],
              ['budget', 'Budget'],
              ['sponsors', 'Sponsors'],
              ['gallery', 'Gallery'],
              ['results', 'Results & Certificates'],
            ].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setWorkspaceTab(key)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  workspaceTab === key ? 'bg-orange-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {workspaceTab === 'registrations' && (
            <div className="overflow-x-auto">
              {registrations.length === 0 ? (
                <EmptyState title="No registrations yet" />
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2">Participant</th>
                      <th className="py-2">Bib #</th>
                      <th className="py-2">Payment</th>
                      <th className="py-2">Status</th>
                      <th className="py-2">Attendance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {registrations.map((r) => (
                      <tr key={r.registration_id}>
                        <td className="py-2.5 font-semibold text-slate-900">{r.first_name} {r.last_name} ({r.email})</td>
                        <td className="py-2.5 font-mono font-semibold text-orange-600">{r.bib_number}</td>
                        <td className="py-2.5"><StatusBadge status={r.payment_status} /></td>
                        <td className="py-2.5"><StatusBadge status={r.status} /></td>
                        <td className="py-2.5 flex gap-2">
                          <button onClick={() => handleMarkAttendance(r.registration_id, 'Present')} className="rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                            Present
                          </button>
                          <button onClick={() => handleMarkAttendance(r.registration_id, 'Absent')} className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">
                            Absent
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {workspaceTab === 'volunteers' && (
            <div className="space-y-3">
              {volunteers.length === 0 ? (
                <EmptyState title="No volunteer requests yet" />
              ) : (
                volunteers.map((v) => (
                  <div key={v.volunteer_assignment_id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold text-slate-900">
                        {v.first_name} {v.last_name} ({v.email})
                      </p>
                      <StatusBadge status={v.request_status} />
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        placeholder="Role label"
                        defaultValue={v.role_label || ''}
                        onChange={(e) =>
                          setTaskDrafts((p) => ({
                            ...p,
                            [v.volunteer_assignment_id]: { ...p[v.volunteer_assignment_id], role_label: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                      <input
                        placeholder="Assign Task Title"
                        defaultValue={v.task_title || ''}
                        onChange={(e) =>
                          setTaskDrafts((p) => ({
                            ...p,
                            [v.volunteer_assignment_id]: { ...p[v.volunteer_assignment_id], task_title: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                      <input
                        placeholder="Task Description"
                        defaultValue={v.task_description || ''}
                        onChange={(e) =>
                          setTaskDrafts((p) => ({
                            ...p,
                            [v.volunteer_assignment_id]: { ...p[v.volunteer_assignment_id], task_description: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleVolunteerUpdate(v.volunteer_assignment_id, 'Approved')} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
                        Approve &amp; Save Task
                      </button>
                      <button onClick={() => handleVolunteerUpdate(v.volunteer_assignment_id, 'Rejected')} className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700">
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {workspaceTab === 'schedules' && (
            <div className="space-y-4">
              <form onSubmit={handleAddSchedule} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                <input required placeholder="Session title" value={schedForm.title} onChange={(e) => setSchedForm({ ...schedForm, title: e.target.value })} className={INPUT_CLS} />
                <input required type="datetime-local" value={schedForm.start_time} onChange={(e) => setSchedForm({ ...schedForm, start_time: e.target.value })} className={INPUT_CLS} />
                <input required type="datetime-local" value={schedForm.end_time} onChange={(e) => setSchedForm({ ...schedForm, end_time: e.target.value })} className={INPUT_CLS} />
                <button className="rounded-xl bg-orange-600 px-3 py-2 text-xs font-semibold text-white">Add Schedule</button>
              </form>
              <div className="space-y-2">
                {schedules.map((s) => (
                  <div key={s.schedule_id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                    <p className="font-bold text-slate-900">{s.title}</p>
                    <p className="text-slate-600">{new Date(s.start_time).toLocaleString()} – {new Date(s.end_time).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {workspaceTab === 'budget' && budget && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard label="Target" value={`₹${budget.total_target}`} />
                <StatCard label="Allocated" value={`₹${budget.total_allocated}`} accent="sky" />
                <StatCard label="Actual Spent" value={`₹${budget.total_actual_spent}`} accent="amber" />
                <StatCard label="Remaining" value={`₹${budget.remaining_budget}`} accent="emerald" />
              </div>
              <form onSubmit={handleAddBudgetItem} className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                <input required placeholder="Item name" value={budgetItemForm.item_name} onChange={(e) => setBudgetItemForm({ ...budgetItemForm, item_name: e.target.value })} className={`${INPUT_CLS} sm:col-span-2`} />
                <input type="number" placeholder="Est. cost" value={budgetItemForm.estimated_cost} onChange={(e) => setBudgetItemForm({ ...budgetItemForm, estimated_cost: e.target.value })} className={INPUT_CLS} />
                <input type="number" placeholder="Actual cost" value={budgetItemForm.actual_cost} onChange={(e) => setBudgetItemForm({ ...budgetItemForm, actual_cost: e.target.value })} className={INPUT_CLS} />
                <input type="number" min="1" placeholder="Qty" value={budgetItemForm.quantity} onChange={(e) => setBudgetItemForm({ ...budgetItemForm, quantity: e.target.value })} className={INPUT_CLS} />
                <button className="rounded-xl bg-orange-600 px-3 py-2 text-xs font-semibold text-white">Add Item</button>
              </form>
              <div className="space-y-2">
                {(budget.items || []).map((item) => (
                  <div key={item.item_id} className="flex justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                    <span className="font-semibold text-slate-900">{item.item_name} (x{item.quantity})</span>
                    <span className="text-slate-600">Est: ₹{item.estimated_cost} | Actual: ₹{item.actual_cost}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {workspaceTab === 'sponsors' && (
            <div className="space-y-4">
              <form onSubmit={handleLinkSponsor} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                <select required value={sponsorLinkForm.sponsor_id} onChange={(e) => setSponsorLinkForm({ ...sponsorLinkForm, sponsor_id: e.target.value })} className={INPUT_CLS}>
                  <option value="">Select Sponsor</option>
                  {sponsors.map((s) => (
                    <option key={s.sponsor_id} value={s.sponsor_id}>{s.sponsor_name}</option>
                  ))}
                </select>
                <input type="number" placeholder="Amount" value={sponsorLinkForm.sponsorship_amount} onChange={(e) => setSponsorLinkForm({ ...sponsorLinkForm, sponsorship_amount: e.target.value })} className={INPUT_CLS} />
                <input placeholder="Tier (Gold/Silver)" value={sponsorLinkForm.tier} onChange={(e) => setSponsorLinkForm({ ...sponsorLinkForm, tier: e.target.value })} className={INPUT_CLS} />
                <button className="rounded-xl bg-orange-600 px-3 py-2 text-xs font-semibold text-white">Add Sponsor</button>
              </form>
              <div className="space-y-2">
                {eventSponsors.map((es) => (
                  <div key={es.event_sponsor_id} className="flex justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                    <span className="font-semibold text-slate-900">{es.sponsor_name} ({es.tier})</span>
                    <span className="font-semibold text-emerald-700">₹{es.sponsorship_amount}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {workspaceTab === 'gallery' && (
            <div className="space-y-4">
              <form onSubmit={handleAddGallery} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                <input required placeholder="Image / Cloudinary URL" value={galleryForm.image_url} onChange={(e) => setGalleryForm({ ...galleryForm, image_url: e.target.value })} className={`${INPUT_CLS} sm:col-span-2`} />
                <input placeholder="Caption" value={galleryForm.caption} onChange={(e) => setGalleryForm({ ...galleryForm, caption: e.target.value })} className={INPUT_CLS} />
                <button className="rounded-xl bg-orange-600 px-3 py-2 text-xs font-semibold text-white">Add Image</button>
              </form>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {gallery.map((g) => (
                  <div key={g.gallery_id} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                    <img src={g.image_url} alt={g.caption || 'Event'} className="h-28 w-full object-cover" />
                    {g.caption && <p className="p-2 text-xs text-slate-700">{g.caption}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {workspaceTab === 'results' && (
            <div className="space-y-4">
              <form onSubmit={handlePublishResult} className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                <select required value={resultForm.user_id} onChange={(e) => setResultForm({ ...resultForm, user_id: e.target.value })} className={INPUT_CLS}>
                  <option value="">Select Participant</option>
                  {registrations.map((r) => (
                    <option key={r.registration_id} value={r.user_id}>{r.first_name} {r.last_name}</option>
                  ))}
                </select>
                <input type="number" min="1" placeholder="Rank" value={resultForm.ranking} onChange={(e) => setResultForm({ ...resultForm, ranking: e.target.value })} className={INPUT_CLS} />
                <input placeholder="Score / Time" value={resultForm.score} onChange={(e) => setResultForm({ ...resultForm, score: e.target.value })} className={INPUT_CLS} />
                <input placeholder="Category" value={resultForm.category} onChange={(e) => setResultForm({ ...resultForm, category: e.target.value })} className={INPUT_CLS} />
                <button className="rounded-xl bg-orange-600 px-3 py-2 text-xs font-semibold text-white">Publish Result</button>
              </form>

              <div className="space-y-2">
                {results.map((r) => (
                  <div key={r.result_id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                    <span className="font-semibold text-slate-900">#{r.ranking} {r.first_name} {r.last_name} — {r.score} ({r.category})</span>
                    <button onClick={() => handleGenerateCertificate(r.user_id)} className="rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700">
                      Generate Certificate
                    </button>
                  </div>
                ))}
              </div>
              {certificates.length > 0 && (
                <p className="text-xs font-semibold text-emerald-700">{certificates.length} certificate(s) issued for this event.</p>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Registrations</th>
                <th className="px-4 py-3">Revenue</th>
                <th className="px-4 py-3">Budget Remaining</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {reports.map((r) => (
                <tr key={r.event_id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{r.event_name}</td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  <td className="px-4 py-3 text-slate-600">{r.total_registrations}/{r.max_participants}</td>
                  <td className="px-4 py-3 font-semibold text-emerald-700">₹{r.registration_revenue}</td>
                  <td className="px-4 py-3 text-slate-600">₹{r.budget_remaining}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={eventModalOpen} title={editingId ? 'Edit Event' : 'Request New Event'} onClose={() => setEventModalOpen(false)} maxWidth="max-w-3xl">
        {formError && (
          <div className="mb-3">
            <Alert type="error" message={formError} onClose={() => setFormError('')} />
          </div>
        )}
        <form onSubmit={handleSaveEvent} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input required placeholder="Event Name" value={eventForm.event_name} onChange={(e) => setEventForm({ ...eventForm, event_name: e.target.value })} className={`${INPUT_CLS} sm:col-span-2`} />
          <select required value={eventForm.event_cat_id} onChange={(e) => setEventForm({ ...eventForm, event_cat_id: e.target.value, event_subcat_id: '' })} className={INPUT_CLS}>
            <option value="">Select Category</option>
            {categories.map((c) => <option key={c.event_cat_id} value={c.event_cat_id}>{c.cat_name}</option>)}
          </select>
          <select required value={eventForm.event_subcat_id} onChange={(e) => setEventForm({ ...eventForm, event_subcat_id: e.target.value })} className={INPUT_CLS}>
            <option value="">Select Subcategory</option>
            {subcats.map((s) => <option key={s.subcat_id} value={s.subcat_id}>{s.subcat_name}</option>)}
          </select>
          <textarea placeholder="Event Description" value={eventForm.description} onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })} className={`${INPUT_CLS} sm:col-span-2`} rows={2} />
          <input placeholder="Event Banner URL (Cloudinary)" value={eventForm.banner_url} onChange={(e) => setEventForm({ ...eventForm, banner_url: e.target.value })} className={`${INPUT_CLS} sm:col-span-2`} />
          <div>
            <label className="text-xs font-medium text-slate-600">Registration Start</label>
            <input type="datetime-local" value={eventForm.registration_start_date} onChange={(e) => setEventForm({ ...eventForm, registration_start_date: e.target.value })} className={INPUT_CLS} />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600">Registration End</label>
            <input type="datetime-local" value={eventForm.registration_end_date} onChange={(e) => setEventForm({ ...eventForm, registration_end_date: e.target.value })} className={INPUT_CLS} />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600">Event Start Date *</label>
            <input required type="datetime-local" value={eventForm.start_date} onChange={(e) => setEventForm({ ...eventForm, start_date: e.target.value })} className={INPUT_CLS} />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600">Event End Date *</label>
            <input required type="datetime-local" value={eventForm.end_date} onChange={(e) => setEventForm({ ...eventForm, end_date: e.target.value })} className={INPUT_CLS} />
          </div>
          <input required placeholder="Venue *" value={eventForm.venue} onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })} className={INPUT_CLS} />
          <input required placeholder="City *" value={eventForm.city} onChange={(e) => setEventForm({ ...eventForm, city: e.target.value })} className={INPUT_CLS} />
          <input required placeholder="State *" value={eventForm.state} onChange={(e) => setEventForm({ ...eventForm, state: e.target.value })} className={INPUT_CLS} />
          <input required placeholder="Country" value={eventForm.country} onChange={(e) => setEventForm({ ...eventForm, country: e.target.value })} className={INPUT_CLS} />
          <input required type="number" min="1" placeholder="Max Participants *" value={eventForm.max_participants} onChange={(e) => setEventForm({ ...eventForm, max_participants: e.target.value })} className={INPUT_CLS} />
          <div className="grid grid-cols-2 gap-2">
            <input type="number" min="0" placeholder="Min Age" value={eventForm.min_age} onChange={(e) => setEventForm({ ...eventForm, min_age: e.target.value })} className={INPUT_CLS} />
            <input type="number" min="0" placeholder="Max Age" value={eventForm.max_age} onChange={(e) => setEventForm({ ...eventForm, max_age: e.target.value })} className={INPUT_CLS} />
          </div>
          <select value={eventForm.gender_category} onChange={(e) => setEventForm({ ...eventForm, gender_category: e.target.value })} className={INPUT_CLS}>
            <option value="All">All Genders</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Mixed">Mixed</option>
          </select>
          <select value={eventForm.participation_type} onChange={(e) => setEventForm({ ...eventForm, participation_type: e.target.value })} className={INPUT_CLS}>
            <option value="Individual">Individual</option>
            <option value="Team">Team</option>
            <option value="Both">Both</option>
          </select>
          <input type="number" min="0" placeholder="Entry Fee (₹)" value={eventForm.entry_fee} onChange={(e) => setEventForm({ ...eventForm, entry_fee: e.target.value })} className={INPUT_CLS} />
          <input type="number" min="0" placeholder="Target Budget (₹)" value={eventForm.target_budget} onChange={(e) => setEventForm({ ...eventForm, target_budget: e.target.value })} className={INPUT_CLS} />
          <button type="submit" className="rounded-xl bg-orange-600 py-2.5 text-sm font-bold text-white hover:bg-orange-500 sm:col-span-2">
            {editingId ? 'Save Changes' : 'Submit Event Request'}
          </button>
        </form>
      </Modal>
    </div>
  );
}

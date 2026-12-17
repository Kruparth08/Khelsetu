import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  CalendarClock,
  CheckSquare,
  MapPin,
  Megaphone,
  PhoneCall,
  Plus,
  Swords,
  Trash2,
  Trophy,
} from 'lucide-react';
import { StatusPill } from '../common/StatusPill';
import { Card } from '../ui/Card';
import { createOperationsApi } from '../../services/operationsService';

const SEVERITY_TONE = {
  Low: 'neutral',
  Medium: 'warning',
  High: 'error',
  Critical: 'error',
};

const MATCH_TONE = {
  Scheduled: 'info',
  Live: 'warning',
  Completed: 'success',
  Walkover: 'success',
  Postponed: 'neutral',
  Cancelled: 'error',
};

export function EventOperationsWorkspace({ basePrefix = '/api/organizer', eventId }) {
  const api = useMemo(() => createOperationsApi(basePrefix), [basePrefix]);
  const [subTab, setSubTab] = useState('control');
  const [panel, setPanel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ type: '', text: '' });

  // 10.1 Schedule state
  const [sessionForm, setSessionForm] = useState({
    title: '',
    sessionType: 'Competition',
    sessionDate: '',
    startTime: '08:00 AM',
    endTime: '10:00 AM',
    venueArea: '',
    officialName: '',
    description: '',
  });
  const [notifyForm, setNotifyForm] = useState({
    announcementTitle: 'Event Schedule Updated & Published',
    message:
      'Updated event schedule, court/ground reporting times, and official allocations have been published.',
  });

  // 10.2 Tournament state
  const [genForm, setGenForm] = useState({
    format: 'Knockout',
    groupName: '',
    competitorsText: '',
    venueArea: '',
    clearExisting: true,
  });
  const [roundForm, setRoundForm] = useState({
    name: '',
    roundNumber: 1,
    format: 'Knockout',
    groupName: '',
  });
  const [matchForm, setMatchForm] = useState({
    roundId: '',
    competitorALabel: '',
    competitorBLabel: '',
    venueArea: '',
    scheduledAt: '',
  });
  const [scoreDrafts, setScoreDrafts] = useState({});

  // 10.3 Venue state
  const [venueForm, setVenueForm] = useState(null);
  const [creatingVenue, setCreatingVenue] = useState(false);

  // 10.4 Checklist state
  const [newCheckTitle, setNewCheckTitle] = useState('');
  const [newCheckCat, setNewCheckCat] = useState('Logistics');

  // 10.5 Emergency & Incident state
  const [hotlineForm, setHotlineForm] = useState({ role: '', name: '', phone: '' });
  const [incidentForm, setIncidentForm] = useState({
    title: '',
    severity: 'Medium',
    category: 'Logistics',
    location: '',
    description: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getControlPanel(eventId);
      const d = res.data;
      setPanel(d);
      if (d?.event?.startDate && !sessionForm.sessionDate) {
        setSessionForm((p) => ({
          ...p,
          sessionDate: new Date(d.event.startDate).toISOString().slice(0, 10),
        }));
      }
      if (d?.venue && !creatingVenue) {
        setVenueForm({
          id: d.venue.id,
          name: d.venue.name || '',
          addressLine: d.venue.addressLine || '',
          city: d.venue.city || '',
          state: d.venue.state || '',
          postalCode: d.venue.postalCode || '',
          mapLink: d.venue.mapLink || '',
          contactPerson: d.venue.contactPerson || '',
          contactPhone: d.venue.contactPhone || '',
          capacity: d.venue.capacity ?? '',
          courtIdentifiersText: (d.venue.courtIdentifiers || []).join(', '),
          facilities: d.venue.facilities || '',
          accessibilityInfo: d.venue.accessibilityInfo || '',
          bookingStatus: d.venue.bookingStatus || 'Available',
          imageUrlsText: (d.venue.imageUrls || []).join(', '),
          instructions: d.venue.instructions || '',
        });
      }
      if (d?.tournament?.rounds?.length > 0 && !matchForm.roundId) {
        setMatchForm((p) => ({ ...p, roundId: d.tournament.rounds[0].id }));
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [api, eventId, sessionForm.sessionDate, creatingVenue, matchForm.roundId]);

  useEffect(() => {
    load();
  }, [load]);

  async function addSession(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.createSession(eventId, sessionForm);
      setSessionForm((p) => ({
        ...p,
        title: '',
        venueArea: '',
        officialName: '',
        description: '',
      }));
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function publishSchedule(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.publishSchedule(eventId, notifyForm);
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function runGenerateFixtures(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const competitors = genForm.competitorsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((label) => ({ label }));
      const res = await api.generateFixtures(eventId, {
        format: genForm.format,
        groupName: genForm.groupName || null,
        ...(competitors.length >= 2 ? { competitors } : {}),
        venueArea: genForm.venueArea || null,
        clearExisting: genForm.clearExisting,
      });
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function saveMatchResult(m) {
    const draft = scoreDrafts[m.id] || {};
    const scoreA = Number(draft.scoreA ?? m.scoreA ?? 0);
    const scoreB = Number(draft.scoreB ?? m.scoreB ?? 0);
    const winnerSlot =
      draft.winnerSlot !== undefined
        ? draft.winnerSlot || null
        : scoreA > scoreB
          ? 'A'
          : scoreB > scoreA
            ? 'B'
            : null;
    try {
      const res = await api.updateMatch(eventId, m.id, {
        status: draft.status || (winnerSlot ? 'Completed' : 'Live'),
        scoreA,
        scoreB,
        scoreDetail: draft.scoreDetail ?? m.scoreDetail ?? null,
        winnerSlot,
      });
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function saveVenueDetails(e) {
    e.preventDefault();
    if (!venueForm) return;
    setMsg({ type: '', text: '' });
    try {
      const payload = {
        name: venueForm.name,
        addressLine: venueForm.addressLine,
        city: venueForm.city,
        state: venueForm.state,
        postalCode: venueForm.postalCode || null,
        mapLink: venueForm.mapLink || null,
        contactPerson: venueForm.contactPerson || null,
        contactPhone: venueForm.contactPhone || null,
        capacity: venueForm.capacity ? Number(venueForm.capacity) : null,
        courtIdentifiers: venueForm.courtIdentifiersText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        facilities: venueForm.facilities || null,
        accessibilityInfo: venueForm.accessibilityInfo || null,
        bookingStatus: venueForm.bookingStatus,
        imageUrls: venueForm.imageUrlsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        instructions: venueForm.instructions || null,
      };
      if (creatingVenue || !venueForm.id) {
        await api.createVenue(payload);
        setCreatingVenue(false);
        setMsg({ type: 'success', text: 'New venue created in directory.' });
      } else {
        await api.updateVenue(venueForm.id, payload);
        setMsg({ type: 'success', text: 'Venue details & availability updated.' });
      }
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  const m = panel?.metrics || {};
  const rounds = panel?.tournament?.rounds || [];
  const pointsTable = panel?.tournament?.pointsTable || [];

  return (
    <div className="space-y-6">
      {msg.text && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-sm ${
            msg.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg({ type: '', text: '' })} className="text-xs font-bold">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {[
          ['control', '10.5 Event-Day Control Panel', Activity],
          ['schedule', '10.1 Schedule & Agenda', CalendarClock],
          ['tournament', '10.2 Tournament & Brackets', Trophy],
          ['checklist', `10.4 Readiness Checklist (${m.checklistPercent ?? 0}%)`, CheckSquare],
          ['venue', '10.3 Venue Details', MapPin],
        ].map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSubTab(key)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
              subTab === key
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* === 10.5 EVENT-DAY CONTROL PANEL === */}
      {subTab === 'control' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card title="Participants Check-In">
              <p className="text-2xl font-bold text-emerald-700">
                {loading ? '—' : m.checkedInCount ?? 0} / {m.confirmedCount ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Pending check-in: {m.pendingCheckInCount ?? 0}
              </p>
            </Card>
            <Card title="Volunteers On-Site">
              <p className="text-2xl font-bold text-amber-700">
                {loading ? '—' : m.volunteersCheckedIn ?? 0} / {m.volunteersAssigned ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Tasks done: {m.volunteerTasksCompleted ?? 0}/{m.volunteerTasksTotal ?? 0}
              </p>
            </Card>
            <Card title="Operational Readiness">
              <p className="text-2xl font-bold text-indigo-700">{m.checklistPercent ?? 0}%</p>
              <p className="mt-1 text-xs text-slate-500">
                {m.checklistCompleted ?? 0} / {m.checklistTotal ?? 0} checklist items complete
              </p>
            </Card>
            <Card title="Active Incidents">
              <p className="text-2xl font-bold text-rose-700">{m.openIncidentsCount ?? 0}</p>
              <p className="mt-1 text-xs text-slate-500">
                Venue: {panel?.venue?.bookingStatus || 'Available'}
              </p>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Present vs Pending Participants */}
            <Card title="Present vs Pending Athletes">
              <div className="grid gap-4 sm:grid-cols-2 text-xs">
                <div>
                  <p className="mb-2 font-bold text-emerald-800">
                    Present ({panel?.presentParticipants?.length || 0})
                  </p>
                  <div className="max-h-52 space-y-1.5 overflow-y-auto">
                    {(panel?.presentParticipants || []).map((p) => (
                      <div key={p.id} className="rounded-lg bg-emerald-50 px-2.5 py-1.5">
                        <span className="font-semibold text-slate-900">{p.name}</span>
                        <span className="ml-1.5 font-mono text-[11px] text-emerald-700">
                          {p.bibNumber || p.registrationCode}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-2 font-bold text-amber-800">
                    Pending Arrival ({panel?.pendingParticipants?.length || 0})
                  </p>
                  <div className="max-h-52 space-y-1.5 overflow-y-auto">
                    {(panel?.pendingParticipants || []).map((p) => (
                      <div key={p.id} className="rounded-lg bg-amber-50 px-2.5 py-1.5">
                        <span className="font-semibold text-slate-900">{p.name}</span>
                        <span className="ml-1.5 font-mono text-[11px] text-amber-800">
                          {p.bibNumber || p.registrationCode}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Card>

            {/* Volunteer Attendance & Task Status */}
            <Card title="Volunteer Shift & Task Status">
              {(panel?.volunteerSummary || []).length === 0 ? (
                <p className="text-xs text-slate-500">No volunteers assigned yet.</p>
              ) : (
                <div className="max-h-56 space-y-2 overflow-y-auto text-xs">
                  {panel.volunteerSummary.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between rounded-xl bg-slate-50 p-2.5"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {v.name} · {v.roleTitle}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Tasks: {v.tasksCompleted}/{v.tasksCount} ·{' '}
                          {v.checkedInAt ? 'Checked in' : 'Not checked in'}
                        </p>
                      </div>
                      <StatusPill variant={v.checkedInAt ? 'success' : 'warning'} label={v.status} />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Emergency Contacts & Incident Desk */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card
              title="Emergency Hotlines & Ground Contacts"
              action={<PhoneCall className="h-4 w-4 text-rose-600" />}
            >
              <div className="mb-3 space-y-2 text-xs">
                {(panel?.emergencyContacts || []).map((c, idx) => (
                  <div
                    key={`${c.phone}-${idx}`}
                    className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50/50 px-3 py-2"
                  >
                    <span>
                      <strong>{c.role}:</strong> {c.name}
                    </span>
                    <span className="font-mono font-bold text-rose-800">{c.phone}</span>
                  </div>
                ))}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const next = [...(panel?.emergencyContacts || []), hotlineForm];
                  await api.updateEmergencyContacts(eventId, next);
                  setHotlineForm({ role: '', name: '', phone: '' });
                  await load();
                }}
                className="grid gap-2 sm:grid-cols-4 text-xs"
              >
                <input
                  type="text"
                  required
                  placeholder="Role (Medical)"
                  value={hotlineForm.role}
                  onChange={(e) => setHotlineForm((p) => ({ ...p, role: e.target.value }))}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  type="text"
                  required
                  placeholder="Contact Name"
                  value={hotlineForm.name}
                  onChange={(e) => setHotlineForm((p) => ({ ...p, name: e.target.value }))}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  type="text"
                  required
                  placeholder="Phone"
                  value={hotlineForm.phone}
                  onChange={(e) => setHotlineForm((p) => ({ ...p, phone: e.target.value }))}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
                <button
                  type="submit"
                  className="rounded bg-rose-600 px-3 py-1.5 font-semibold text-white"
                >
                  Add Contact
                </button>
              </form>
            </Card>

            <Card
              title="Event-Day Incident Reporting"
              action={<AlertOctagon className="h-4 w-4 text-rose-600" />}
            >
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api.reportIncident(eventId, incidentForm);
                  setIncidentForm({
                    title: '',
                    severity: 'Medium',
                    category: 'Logistics',
                    location: '',
                    description: '',
                  });
                  await load();
                }}
                className="mb-4 space-y-2 text-xs"
              >
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    placeholder="Incident summary"
                    value={incidentForm.title}
                    onChange={(e) => setIncidentForm((p) => ({ ...p, title: e.target.value }))}
                    className="rounded border border-slate-300 px-2.5 py-1.5 sm:col-span-2"
                  />
                  <select
                    value={incidentForm.severity}
                    onChange={(e) => setIncidentForm((p) => ({ ...p, severity: e.target.value }))}
                    className="rounded border border-slate-300 bg-white px-2 py-1.5"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  required
                  placeholder="Describe incident, location, and immediate action needed..."
                  value={incidentForm.description}
                  onChange={(e) =>
                    setIncidentForm((p) => ({ ...p, description: e.target.value }))
                  }
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white"
                >
                  Log Incident
                </button>
              </form>

              <div className="max-h-48 space-y-2 overflow-y-auto text-xs">
                {(panel?.incidents || []).map((inc) => (
                  <div key={inc.id} className="rounded-xl border border-slate-200 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-slate-900">{inc.title}</strong>
                      <div className="flex items-center gap-1.5">
                        <StatusPill variant={SEVERITY_TONE[inc.severity] || 'neutral'} label={inc.severity} />
                        {inc.status !== 'Resolved' ? (
                          <button
                            type="button"
                            onClick={() =>
                              api
                                .updateIncident(eventId, inc.id, {
                                  status: 'Resolved',
                                  resolutionNotes: 'Resolved on control panel.',
                                })
                                .then(load)
                            }
                            className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white"
                          >
                            Resolve
                          </button>
                        ) : (
                          <StatusPill variant="success" label="Resolved" />
                        )}
                      </div>
                    </div>
                    <p className="mt-1 text-slate-600">{inc.description}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* === 10.1 SCHEDULE & AGENDA === */}
      {subTab === 'schedule' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Add Event Session / Agenda Item">
            <form onSubmit={addSession} className="space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  placeholder="Session title (e.g. Gate Reporting & Warm-Up)"
                  value={sessionForm.title}
                  onChange={(e) => setSessionForm((p) => ({ ...p, title: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
                <select
                  value={sessionForm.sessionType}
                  onChange={(e) => setSessionForm((p) => ({ ...p, sessionType: e.target.value }))}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  {[
                    'Reporting',
                    'Opening',
                    'WarmUp',
                    'Competition',
                    'Break',
                    'AwardCeremony',
                    'Other',
                  ].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={sessionForm.sessionDate}
                  onChange={(e) => setSessionForm((p) => ({ ...p, sessionDate: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Start (06:30 AM)"
                    value={sessionForm.startTime}
                    onChange={(e) => setSessionForm((p) => ({ ...p, startTime: e.target.value }))}
                    className="rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                  <input
                    type="text"
                    placeholder="End (08:00 AM)"
                    value={sessionForm.endTime}
                    onChange={(e) => setSessionForm((p) => ({ ...p, endTime: e.target.value }))}
                    className="rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Ground / Court / Area"
                  value={sessionForm.venueArea}
                  onChange={(e) => setSessionForm((p) => ({ ...p, venueArea: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
                <input
                  type="text"
                  placeholder="Official / Lead Volunteer Name"
                  value={sessionForm.officialName}
                  onChange={(e) => setSessionForm((p) => ({ ...p, officialName: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Add Agenda Session
              </button>
            </form>

            <form
              onSubmit={publishSchedule}
              className="mt-5 space-y-2 border-t border-slate-200 pt-4 text-xs"
            >
              <p className="flex items-center gap-1.5 font-bold text-slate-800">
                <Megaphone className="h-4 w-4 text-amber-600" /> Publish Schedule &amp; Notify All
              </p>
              <input
                type="text"
                value={notifyForm.announcementTitle}
                onChange={(e) =>
                  setNotifyForm((p) => ({ ...p, announcementTitle: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
              <button
                type="submit"
                className="rounded-lg bg-amber-600 px-4 py-2 font-semibold text-white hover:bg-amber-700"
              >
                Publish &amp; Notify Participants + Volunteers
              </button>
            </form>
          </Card>

          <Card title={`Event Sessions (${panel?.schedules?.length || 0})`}>
            {(panel?.schedules || []).length === 0 ? (
              <p className="text-xs text-slate-500">No sessions scheduled yet.</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {panel.schedules.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <strong className="text-slate-900">{s.title}</strong>
                        <StatusPill variant="info" label={s.sessionType} />
                      </div>
                      <p className="mt-0.5 text-slate-600">
                        {s.sessionDate} · {s.startTime}
                        {s.endTime ? ` – ${s.endTime}` : ''}{' '}
                        {s.venueArea ? `· ${s.venueArea}` : ''}{' '}
                        {s.officialName ? `· Official: ${s.officialName}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={s.status}
                        onChange={(e) =>
                          api
                            .updateSession(eventId, s.id, { status: e.target.value })
                            .then(load)
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        {['Scheduled', 'InProgress', 'Completed', 'Delayed', 'Cancelled'].map(
                          (st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          )
                        )}
                      </select>
                      <button
                        type="button"
                        onClick={() => api.deleteSession(eventId, s.id).then(load)}
                        className="rounded p-1 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* === 10.2 TOURNAMENT & MATCH BRACKETS === */}
      {subTab === 'tournament' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card
              title="Auto-Generate Fixtures (Knockout / Round-Robin)"
              subtitle="Leave competitors blank to auto-pull Confirmed teams or participants"
              action={<Swords className="h-4 w-4 text-indigo-600" />}
            >
              <form onSubmit={runGenerateFixtures} className="space-y-3 text-xs">
                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    value={genForm.format}
                    onChange={(e) => setGenForm((p) => ({ ...p, format: e.target.value }))}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    <option value="Knockout">Knockout Bracket</option>
                    <option value="RoundRobin">Round-Robin League</option>
                    <option value="GroupStage">Group Stage</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Group (e.g. Group A)"
                    value={genForm.groupName}
                    onChange={(e) => setGenForm((p) => ({ ...p, groupName: e.target.value }))}
                    className="rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                  <input
                    type="text"
                    placeholder="Default Court / Field"
                    value={genForm.venueArea}
                    onChange={(e) => setGenForm((p) => ({ ...p, venueArea: e.target.value }))}
                    className="rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
                <textarea
                  rows={3}
                  placeholder="Optional custom teams/players (one per line). Leave empty to use confirmed participants/teams."
                  value={genForm.competitorsText}
                  onChange={(e) => setGenForm((p) => ({ ...p, competitorsText: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
                <label className="flex items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={genForm.clearExisting}
                    onChange={(e) =>
                      setGenForm((p) => ({ ...p, clearExisting: e.target.checked }))
                    }
                  />
                  Replace existing tournament rounds cleanly
                </label>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
                >
                  Generate Fixtures &amp; Bracket
                </button>
              </form>
            </Card>

            <Card title="Manual Round / Match Addition">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api.createRound(eventId, roundForm);
                  setRoundForm({ name: '', roundNumber: rounds.length + 1, format: 'Knockout', groupName: '' });
                  await load();
                }}
                className="mb-4 grid gap-2 sm:grid-cols-4 text-xs"
              >
                <input
                  type="text"
                  required
                  placeholder="Round name (e.g. Final)"
                  value={roundForm.name}
                  onChange={(e) => setRoundForm((p) => ({ ...p, name: e.target.value }))}
                  className="rounded border border-slate-300 px-2.5 py-1.5 sm:col-span-2"
                />
                <input
                  type="number"
                  min={1}
                  value={roundForm.roundNumber}
                  onChange={(e) => setRoundForm((p) => ({ ...p, roundNumber: Number(e.target.value) }))}
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
                <button
                  type="submit"
                  className="rounded bg-slate-900 px-3 py-1.5 font-semibold text-white"
                >
                  + Round
                </button>
              </form>

              {rounds.length > 0 && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await api.createMatch(eventId, {
                      roundId: Number(matchForm.roundId),
                      competitorALabel: matchForm.competitorALabel,
                      competitorBLabel: matchForm.competitorBLabel,
                      venueArea: matchForm.venueArea || null,
                    });
                    setMatchForm((p) => ({ ...p, competitorALabel: '', competitorBLabel: '' }));
                    await load();
                  }}
                  className="grid gap-2 sm:grid-cols-2 text-xs"
                >
                  <select
                    value={matchForm.roundId}
                    onChange={(e) => setMatchForm((p) => ({ ...p, roundId: e.target.value }))}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 sm:col-span-2"
                  >
                    {rounds.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Competitor / Team A"
                    value={matchForm.competitorALabel}
                    onChange={(e) =>
                      setMatchForm((p) => ({ ...p, competitorALabel: e.target.value }))
                    }
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Competitor / Team B"
                    value={matchForm.competitorBLabel}
                    onChange={(e) =>
                      setMatchForm((p) => ({ ...p, competitorBLabel: e.target.value }))
                    }
                    className="rounded border border-slate-300 px-2.5 py-1.5"
                  />
                  <button
                    type="submit"
                    className="rounded bg-emerald-600 px-3 py-1.5 font-semibold text-white sm:col-span-2"
                  >
                    Add Match Fixture
                  </button>
                </form>
              )}
            </Card>
          </div>

          {/* Bracket & Match Scoring */}
          <Card title="Live Bracket, Fixtures & Scoreboard">
            {rounds.length === 0 ? (
              <p className="text-xs text-slate-500">Generate fixtures or create a round above.</p>
            ) : (
              <div className="space-y-5">
                {rounds.map((r) => (
                  <div key={r.id} className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{r.name}</h3>
                      <StatusPill variant="neutral" label={r.format} />
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      {(r.matches || []).map((mItem) => {
                        const sd = scoreDrafts[mItem.id] || {};
                        return (
                          <div
                            key={mItem.id}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-semibold text-slate-500">
                                Match #{mItem.matchNumber} {mItem.venueArea ? `· ${mItem.venueArea}` : ''}
                              </span>
                              <StatusPill
                                variant={MATCH_TONE[mItem.status] || 'neutral'}
                                label={mItem.status}
                              />
                            </div>
                            <div className="grid grid-cols-5 items-center gap-2">
                              <span className="col-span-2 font-bold text-slate-900 truncate">
                                {mItem.competitorALabel}
                              </span>
                              <div className="flex items-center justify-center gap-1 font-mono">
                                <input
                                  type="number"
                                  min={0}
                                  value={sd.scoreA ?? mItem.scoreA}
                                  onChange={(e) =>
                                    setScoreDrafts((p) => ({
                                      ...p,
                                      [mItem.id]: { ...sd, scoreA: e.target.value },
                                    }))
                                  }
                                  className="w-12 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-center"
                                />
                                <span>:</span>
                                <input
                                  type="number"
                                  min={0}
                                  value={sd.scoreB ?? mItem.scoreB}
                                  onChange={(e) =>
                                    setScoreDrafts((p) => ({
                                      ...p,
                                      [mItem.id]: { ...sd, scoreB: e.target.value },
                                    }))
                                  }
                                  className="w-12 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-center"
                                />
                              </div>
                              <span className="col-span-2 text-right font-bold text-slate-900 truncate">
                                {mItem.competitorBLabel}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <select
                                value={sd.status ?? mItem.status}
                                onChange={(e) =>
                                  setScoreDrafts((p) => ({
                                    ...p,
                                    [mItem.id]: { ...sd, status: e.target.value },
                                  }))
                                }
                                className="rounded border border-slate-300 bg-white px-2 py-1"
                              >
                                {['Scheduled', 'Live', 'Completed', 'Walkover', 'Postponed'].map(
                                  (st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  )
                                )}
                              </select>
                              <select
                                value={sd.winnerSlot ?? mItem.winnerSlot ?? ''}
                                onChange={(e) =>
                                  setScoreDrafts((p) => ({
                                    ...p,
                                    [mItem.id]: { ...sd, winnerSlot: e.target.value },
                                  }))
                                }
                                className="rounded border border-slate-300 bg-white px-2 py-1"
                              >
                                <option value="">Winner (Auto by Score)</option>
                                <option value="A">Winner: {mItem.competitorALabel}</option>
                                <option value="B">Winner: {mItem.competitorBLabel}</option>
                                <option value="Draw">Draw</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => saveMatchResult(mItem)}
                                className="ml-auto rounded bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-700"
                              >
                                Save &amp; Advance
                              </button>
                            </div>
                            {mItem.winnerLabel && (
                              <p className="font-semibold text-emerald-700">
                                Winner: {mItem.winnerLabel}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Points Table */}
          {pointsTable.length > 0 && (
            <Card title="Standings & Points Table">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 font-semibold text-slate-500 uppercase">
                      <th className="py-2 pr-3">#</th>
                      <th className="py-2 pr-3">Competitor / Team</th>
                      <th className="py-2 pr-3">Group</th>
                      <th className="py-2 pr-3">P</th>
                      <th className="py-2 pr-3">W</th>
                      <th className="py-2 pr-3">D</th>
                      <th className="py-2 pr-3">L</th>
                      <th className="py-2 pr-3">Diff</th>
                      <th className="py-2">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pointsTable.map((row, idx) => (
                      <tr key={`${row.groupName}-${row.competitor}`}>
                        <td className="py-2 pr-3 font-bold">{idx + 1}</td>
                        <td className="py-2 pr-3 font-semibold text-slate-900">{row.competitor}</td>
                        <td className="py-2 pr-3 text-slate-500">{row.groupName}</td>
                        <td className="py-2 pr-3">{row.played}</td>
                        <td className="py-2 pr-3 text-emerald-700 font-semibold">{row.won}</td>
                        <td className="py-2 pr-3">{row.draw}</td>
                        <td className="py-2 pr-3">{row.lost}</td>
                        <td className="py-2 pr-3">{row.diff > 0 ? `+${row.diff}` : row.diff}</td>
                        <td className="py-2 font-bold text-slate-900">{row.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* === 10.4 OPERATIONS CHECKLIST === */}
      {subTab === 'checklist' && (
        <Card
          title="Event Operations Readiness Checklist"
          subtitle={`${m.checklistCompleted ?? 0} of ${m.checklistTotal ?? 0} tasks ready (${m.checklistPercent ?? 0}%)`}
        >
          <div className="mb-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-emerald-600 transition-all"
              style={{ width: `${m.checklistPercent ?? 0}%` }}
            />
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newCheckTitle.trim()) return;
              await api.createChecklistItem(eventId, {
                title: newCheckTitle.trim(),
                category: newCheckCat,
              });
              setNewCheckTitle('');
              await load();
            }}
            className="mb-4 flex flex-wrap gap-2 text-xs"
          >
            <input
              type="text"
              placeholder="Add custom operational verification task..."
              value={newCheckTitle}
              onChange={(e) => setNewCheckTitle(e.target.value)}
              className="flex-1 min-w-60 rounded-lg border border-slate-300 px-3 py-1.5"
            />
            <input
              type="text"
              placeholder="Category"
              value={newCheckCat}
              onChange={(e) => setNewCheckCat(e.target.value)}
              className="w-32 rounded-lg border border-slate-300 px-3 py-1.5"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white"
            >
              Add Item
            </button>
          </form>

          <div className="space-y-2 text-xs">
            {(panel?.checklist || []).map((item) => (
              <div
                key={item.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
                  item.isCompleted
                    ? 'border-emerald-200 bg-emerald-50/50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.isCompleted}
                    onChange={(e) =>
                      api
                        .updateChecklistItem(eventId, item.id, { isCompleted: e.target.checked })
                        .then(load)
                    }
                  />
                  <span
                    className={`font-semibold ${
                      item.isCompleted ? 'line-through text-slate-500' : 'text-slate-900'
                    }`}
                  >
                    {item.title}
                  </span>
                </label>
                <div className="flex items-center gap-2">
                  <StatusPill variant="neutral" label={item.category} />
                  {item.completedByName && (
                    <span className="text-[11px] text-emerald-700">✓ {item.completedByName}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* === 10.3 VENUE MANAGEMENT === */}
      {subTab === 'venue' && venueForm && (
        <Card
          title={creatingVenue ? 'Create New Venue' : `Venue Details: ${venueForm.name}`}
          subtitle="Manage venue contacts, court/ground identifiers, capacity, booking status, and setup instructions"
          action={
            <button
              type="button"
              onClick={() => {
                setCreatingVenue((prev) => !prev);
                if (!creatingVenue) {
                  setVenueForm({
                    id: null,
                    name: '',
                    addressLine: '',
                    city: '',
                    state: '',
                    postalCode: '',
                    mapLink: '',
                    contactPerson: '',
                    contactPhone: '',
                    capacity: '',
                    courtIdentifiersText: '',
                    facilities: '',
                    accessibilityInfo: '',
                    bookingStatus: 'Available',
                    imageUrlsText: '',
                    instructions: '',
                  });
                } else {
                  load();
                }
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {creatingVenue ? 'Cancel New Venue' : '+ New Venue'}
            </button>
          }
        >
          <form onSubmit={saveVenueDetails} className="grid gap-4 text-xs sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-slate-700">Venue Name *</label>
              <input
                type="text"
                required
                value={venueForm.name}
                onChange={(e) => setVenueForm((p) => ({ ...p, name: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Booking Status</label>
              <select
                value={venueForm.bookingStatus}
                onChange={(e) => setVenueForm((p) => ({ ...p, bookingStatus: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                <option value="Available">Available</option>
                <option value="Booked">Booked</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700">Address *</label>
              <input
                type="text"
                required
                value={venueForm.addressLine}
                onChange={(e) => setVenueForm((p) => ({ ...p, addressLine: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">City *</label>
              <input
                type="text"
                required
                value={venueForm.city}
                onChange={(e) => setVenueForm((p) => ({ ...p, city: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">State *</label>
              <input
                type="text"
                required
                value={venueForm.state}
                onChange={(e) => setVenueForm((p) => ({ ...p, state: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Contact Person</label>
              <input
                type="text"
                value={venueForm.contactPerson}
                onChange={(e) => setVenueForm((p) => ({ ...p, contactPerson: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Contact Phone</label>
              <input
                type="text"
                value={venueForm.contactPhone}
                onChange={(e) => setVenueForm((p) => ({ ...p, contactPhone: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">
                Courts / Grounds (comma-separated)
              </label>
              <input
                type="text"
                placeholder="Court 1, Court 2, Main Ground"
                value={venueForm.courtIdentifiersText}
                onChange={(e) =>
                  setVenueForm((p) => ({ ...p, courtIdentifiersText: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">Venue Capacity</label>
              <input
                type="number"
                value={venueForm.capacity}
                onChange={(e) => setVenueForm((p) => ({ ...p, capacity: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700">Facilities</label>
              <input
                type="text"
                value={venueForm.facilities}
                onChange={(e) => setVenueForm((p) => ({ ...p, facilities: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700">Map Location Link</label>
              <input
                type="text"
                value={venueForm.mapLink}
                onChange={(e) => setVenueForm((p) => ({ ...p, mapLink: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700">Venue Entry &amp; Parking Instructions</label>
              <textarea
                rows={2}
                value={venueForm.instructions}
                onChange={(e) => setVenueForm((p) => ({ ...p, instructions: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <button
              type="submit"
              className="w-fit rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
            >
              {creatingVenue ? 'Create Venue' : 'Save Venue Details'}
            </button>
          </form>
        </Card>
      )}
    </div>
  );
}

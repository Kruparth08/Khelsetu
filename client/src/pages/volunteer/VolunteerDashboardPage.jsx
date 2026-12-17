import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  LogIn,
  LogOut,
  MapPin,
  Megaphone,
  QrCode,
  Send,
  Star,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { volunteerService } from '../../services/bibAttendanceService';

const VOL_TONE = {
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

export function VolunteerDashboardPage() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('assignments');
  const [selectedEventId, setSelectedEventId] = useState('');
  const [checkpointName, setCheckpointName] = useState('Main Entry');
  const [token, setToken] = useState('');
  const [deviceInfo, setDeviceInfo] = useState('Volunteer Mobile Gate Scanner');
  const [lastScanned, setLastScanned] = useState(null);
  const [cameraActive, setCameraActive] = useState(false);

  const [applyModal, setApplyModal] = useState(null);
  const [feedbackForm, setFeedbackForm] = useState({ eventId: '', rating: 5, comment: '' });
  const [msg, setMsg] = useState({ type: '', text: '' });

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await volunteerService.getOverview();
      const d = res.data || {};
      setData(d);
      const list = d.assignments || [];
      const firstScannable = list.find((a) => a.canScan);
      if (firstScannable) {
        setSelectedEventId((prev) => prev || firstScannable.eventId);
        setFeedbackForm((prev) => (prev.eventId ? prev : { ...prev, eventId: firstScannable.eventId }));
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const profile = data?.user || null;
  const assignments = data?.assignments || [];
  const availableEvents = data?.availableEvents || [];
  const announcements = data?.announcements || [];
  const recentScans = data?.recentScans || [];
  const feedbacks = data?.feedbacks || [];

  const activeAssignment = assignments.find((a) => a.eventId === selectedEventId);
  const checkpoints = activeAssignment?.event?.checkpoints || ['Main Entry'];

  useEffect(() => {
    if (!checkpoints.includes(checkpointName)) {
      setCheckpointName(checkpoints[0] || 'Main Entry');
    }
  }, [checkpoints, checkpointName]);

  async function respond(assignmentId, decision) {
    setMsg({ type: '', text: '' });
    try {
      const res = await volunteerService.respondAssignment(assignmentId, { decision });
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function shiftCheck(assignmentId, action) {
    setMsg({ type: '', text: '' });
    try {
      const res = await volunteerService.checkInOrOut(assignmentId, { action });
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function moveTaskStatus(taskId, status) {
    setMsg({ type: '', text: '' });
    try {
      const res = await volunteerService.updateTaskStatus(taskId, { status });
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function submitApplication(e) {
    e.preventDefault();
    if (!applyModal) return;
    setMsg({ type: '', text: '' });
    try {
      const res = await volunteerService.applyForEvent(applyModal.eventId, {
        roleTitle: applyModal.roleTitle || 'Event Volunteer',
        department: applyModal.department || null,
        shiftTime: applyModal.shiftTime || null,
        notes: applyModal.notes || null,
      });
      setApplyModal(null);
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleFeedbackSubmit(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await volunteerService.submitFeedback({
        eventId: Number(feedbackForm.eventId),
        rating: Number(feedbackForm.rating),
        comment: feedbackForm.comment,
      });
      setFeedbackForm((p) => ({ ...p, comment: '' }));
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleScanSubmit(e) {
    e.preventDefault();
    if (!selectedEventId) {
      setMsg({ type: 'error', text: 'Select an assigned event before scanning.' });
      return;
    }
    setMsg({ type: '', text: '' });
    try {
      const res = await volunteerService.scanQrCheckIn(selectedEventId, {
        token: token.trim(),
        checkpointName,
        deviceInfo,
      });
      setLastScanned(res.data || null);
      setToken('');
      setMsg({
        type: 'success',
        text: `${res.message} · BIB: ${res.data?.registration?.bibNumber || 'Unassigned'}`,
      });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function startCameraScan() {
    setMsg({ type: '', text: '' });
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) {
      setMsg({
        type: 'error',
        text: 'Browser webcam QR scanning requires Chromium BarcodeDetector; paste or scan with USB reader below.',
      });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 100);
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      const tick = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes.length > 0 && codes[0].rawValue) {
            setToken(codes[0].rawValue);
            stopCamera();
            return;
          }
        } catch {
          // ignore
        }
        if (streamRef.current) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Unable to start camera' });
    }
  }

  const vp = profile?.volunteerProfile;
  const totalTasks = assignments.reduce((acc, a) => acc + (a.tasks?.length || 0), 0);

  return (
    <div className="space-y-6">
      <Card
        title="Volunteer Operations Hub"
        subtitle="Manage event applications, shifts, reporting desks, tasks, announcements, and QR check-in gates"
        action={<ClipboardCheck className="h-5 w-5 text-amber-600" />}
      >
        {msg.text && (
          <div
            className={`mb-4 rounded-xl border px-4 py-2.5 text-sm ${
              msg.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {msg.text}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Preferred Role</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {vp?.preferredRole || 'Event Support'}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">{vp?.availability || 'Update in profile'}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Assignments</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{assignments.length}</p>
            <p className="mt-0.5 text-xs text-slate-500">Tasks assigned: {totalTasks}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">QR Gate Scans</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">{recentScans.length}</p>
            <p className="mt-0.5 text-xs text-slate-500">Verified entries logged</p>
          </div>
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Emergency &amp; Kit</p>
            <p className="mt-1 text-xs text-slate-700">
              {vp?.emergencyContactName || 'Emergency Contact'}:{' '}
              {vp?.emergencyContactPhone || 'Not set'}
            </p>
            <Link
              to="/volunteer/profile"
              className="mt-2 inline-block w-fit rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Edit Profile &amp; Skills
            </Link>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {[
            ['assignments', `My Shifts & Tasks (${assignments.length})`],
            ['apply', `Open Events (${availableEvents.length})`],
            ['scanner', 'QR Entry Check-In'],
            ['announcements', `Announcements & Feedback (${announcements.length})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                tab === key
                  ? 'bg-amber-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

      {tab === 'assignments' && (
        <div className="space-y-4">
          {assignments.length === 0 ? (
            <Card title="My Volunteer Assignments">
              <p className="text-xs text-slate-500">
                No volunteer assignments yet. Check the Open Events tab to apply!
              </p>
            </Card>
          ) : (
            assignments.map((a) => (
              <Card
                key={a.id}
                title={a.event?.title}
                subtitle={`${a.roleTitle} ${a.department ? `· ${a.department}` : ''} · Source: ${a.source}`}
                action={<StatusPill variant={VOL_TONE[a.status] || 'neutral'} label={a.status} />}
              >
                <div className="grid gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="font-semibold text-slate-500">Shift Schedule</p>
                    <p className="mt-1 font-bold text-slate-900">{a.shiftTime || 'Flexible Shift'}</p>
                    {a.reportingTime && (
                      <p className="text-slate-600">
                        Report: {new Date(a.reportingTime).toLocaleString()}
                      </p>
                    )}
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="flex items-center gap-1 font-semibold text-slate-500">
                      <MapPin className="h-3.5 w-3.5" /> Reporting Location
                    </p>
                    <p className="mt-1 font-bold text-slate-900">
                      {a.reportingLocation || a.event?.venue || 'Main Venue Check-In'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="font-semibold text-slate-500">Shift Attendance</p>
                    <p className="mt-1 text-slate-800">
                      In: {a.checkedInAt ? new Date(a.checkedInAt).toLocaleTimeString() : '—'} · Out:{' '}
                      {a.checkedOutAt ? new Date(a.checkedOutAt).toLocaleTimeString() : '—'}
                    </p>
                    {a.performanceRating && (
                      <p className="mt-0.5 font-semibold text-amber-700">
                        Rating: ★ {a.performanceRating}/5
                      </p>
                    )}
                  </div>
                </div>

                {/* Action buttons: Accept/Reject + Shift Check-In/Out */}
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  {a.canRespond && (
                    <>
                      <button
                        type="button"
                        onClick={() => respond(a.id, 'Accepted')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Accept Assignment
                      </button>
                      <button
                        type="button"
                        onClick={() => respond(a.id, 'Declined')}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 font-semibold text-rose-700"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Decline
                      </button>
                    </>
                  )}
                  {a.canCheckIn && (
                    <button
                      type="button"
                      onClick={() => shiftCheck(a.id, 'checkin')}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white"
                    >
                      <LogIn className="h-3.5 w-3.5" /> Shift Check-In
                    </button>
                  )}
                  {a.canCheckOut && (
                    <button
                      type="button"
                      onClick={() => shiftCheck(a.id, 'checkout')}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Shift Check-Out
                    </button>
                  )}
                </div>

                {/* Task Lifecycle (9.3 / 9.4) */}
                {(a.tasks || []).length > 0 && (
                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <ClipboardList className="h-4 w-4 text-amber-600" /> My Assigned Tasks
                    </p>
                    <div className="space-y-2 text-xs">
                      {a.tasks.map((t) => (
                        <div
                          key={t.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3"
                        >
                          <div>
                            <p className="font-semibold text-slate-900">{t.title}</p>
                            <p className="text-slate-500">
                              {t.location ? `${t.location} · ` : ''}
                              {t.dueTime || 'Shift window'}
                            </p>
                            {t.description && <p className="mt-0.5 text-slate-600">{t.description}</p>}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusPill
                              variant={t.status === 'Completed' ? 'success' : 'info'}
                              label={t.status}
                            />
                            {t.status === 'Assigned' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => moveTaskStatus(t.id, 'Accepted')}
                                  className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                                >
                                  Accept
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveTaskStatus(t.id, 'Rejected')}
                                  className="rounded border border-rose-300 px-2.5 py-1 font-semibold text-rose-700"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {t.status === 'Accepted' && (
                              <button
                                type="button"
                                onClick={() => moveTaskStatus(t.id, 'InProgress')}
                                className="rounded bg-amber-600 px-2.5 py-1 font-semibold text-white"
                              >
                                Start Task
                              </button>
                            )}
                            {t.status === 'InProgress' && (
                              <button
                                type="button"
                                onClick={() => moveTaskStatus(t.id, 'Completed')}
                                className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
                              >
                                Mark Complete
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'apply' && (
        <Card
          title="Available Events Seeking Volunteers"
          subtitle="Apply directly for upcoming or ongoing sports events"
          action={<Calendar className="h-4 w-4 text-amber-600" />}
        >
          {applyModal && (
            <form
              onSubmit={submitApplication}
              className="mb-4 space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs"
            >
              <p className="font-bold text-amber-950">Apply for: {applyModal.title}</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="Preferred Role Title"
                  value={applyModal.roleTitle}
                  onChange={(e) => setApplyModal((p) => ({ ...p, roleTitle: e.target.value }))}
                  className="rounded border border-amber-300 bg-white px-3 py-1.5"
                />
                <input
                  type="text"
                  placeholder="Department (e.g. Water Desk)"
                  value={applyModal.department}
                  onChange={(e) => setApplyModal((p) => ({ ...p, department: e.target.value }))}
                  className="rounded border border-amber-300 bg-white px-3 py-1.5"
                />
                <input
                  type="text"
                  placeholder="Preferred Shift"
                  value={applyModal.shiftTime}
                  onChange={(e) => setApplyModal((p) => ({ ...p, shiftTime: e.target.value }))}
                  className="rounded border border-amber-300 bg-white px-3 py-1.5"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Note to organizer about relevant experience..."
                value={applyModal.notes}
                onChange={(e) => setApplyModal((p) => ({ ...p, notes: e.target.value }))}
                className="w-full rounded border border-amber-300 bg-white px-3 py-1.5"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="rounded-lg bg-amber-600 px-4 py-1.5 font-semibold text-white"
                >
                  Submit Application
                </button>
                <button
                  type="button"
                  onClick={() => setApplyModal(null)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="grid gap-3 md:grid-cols-2 text-xs">
            {availableEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
              >
                <div>
                  <p className="font-bold text-slate-900">{ev.title}</p>
                  <p className="text-slate-500">
                    {ev.categoryName} · {ev.venue || 'Venue TBD'} ·{' '}
                    {new Date(ev.startDate).toLocaleDateString('en-IN')}
                  </p>
                </div>
                {ev.myAssignmentStatus ? (
                  <StatusPill
                    variant={VOL_TONE[ev.myAssignmentStatus] || 'info'}
                    label={ev.myAssignmentStatus}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setApplyModal({
                        eventId: ev.id,
                        title: ev.title,
                        roleTitle: vp?.preferredRole || 'Event Support',
                        department: '',
                        shiftTime: vp?.preferredShifts || '',
                        notes: '',
                      })
                    }
                    className="shrink-0 rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
                  >
                    Apply
                  </button>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'scanner' && (
        <div className="space-y-6">
          <Card
            title="Volunteer QR Pass Check-In Scanner"
            subtitle="Validate participant QR passes at assigned gates; duplicate checkpoint scans are automatically blocked"
            action={<QrCode className="h-5 w-5 text-emerald-600" />}
          >
            {assignments.filter((a) => a.canScan).length === 0 ? (
              <p className="text-xs text-slate-500">
                No active accepted/assigned events open for QR scanning yet.
              </p>
            ) : (
              <form onSubmit={handleScanSubmit} className="grid gap-3 md:grid-cols-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Assigned Event</label>
                  <select
                    value={selectedEventId}
                    onChange={(e) => setSelectedEventId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    {assignments
                      .filter((a) => a.canScan)
                      .map((a) => (
                        <option key={a.id} value={a.eventId}>
                          {a.event.title}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Checkpoint</label>
                  <select
                    value={checkpointName}
                    onChange={(e) => setCheckpointName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    {checkpoints.map((cp) => (
                      <option key={cp} value={cp}>
                        {cp}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">QR Token</label>
                  <input
                    type="text"
                    required
                    placeholder="KSQR.12.a1b2c3d4..."
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">Device Label</label>
                  <input
                    type="text"
                    value={deviceInfo}
                    onChange={(e) => setDeviceInfo(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-end gap-2 md:col-span-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <UserCheck className="h-4 w-4" /> Validate &amp; Check In
                  </button>
                  <button
                    type="button"
                    onClick={cameraActive ? stopCamera : startCameraScan}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Camera className="h-4 w-4" /> {cameraActive ? 'Stop Camera' : 'Camera Scan'}
                  </button>
                </div>
              </form>
            )}

            {cameraActive && (
              <div className="mt-3 overflow-hidden rounded-xl border border-slate-300 bg-slate-950 p-2">
                <video ref={videoRef} className="mx-auto max-h-56 rounded-lg" muted playsInline />
              </div>
            )}

            {lastScanned && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs">
                <div>
                  <p className="font-bold text-emerald-950">
                    Verified: {lastScanned.registration?.participantName}
                  </p>
                  <p className="text-emerald-800">
                    Reg: {lastScanned.registration?.registrationCode} · BIB:{' '}
                    <strong>{lastScanned.registration?.bibNumber || 'Unassigned'}</strong> ·
                    Checkpoint: {lastScanned.checkpointName}
                  </p>
                </div>
                <StatusPill variant="success" label="CheckedIn" />
              </div>
            )}
          </Card>

          <Card title="Recent QR Check-In Scans">
            {recentScans.length === 0 ? (
              <p className="text-xs text-slate-500">No scans logged yet.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {recentScans.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 p-3"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {s.participantName} ({s.bibNumber || s.registrationCode})
                      </p>
                      <p className="text-slate-500">
                        {s.eventTitle} · {s.checkpointName}
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {new Date(s.scannedAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'announcements' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card
            title="Event Announcements for Volunteers"
            action={<Megaphone className="h-4 w-4 text-amber-600" />}
          >
            {announcements.length === 0 ? (
              <p className="text-xs text-slate-500">No volunteer announcements yet.</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {announcements.map((ann) => (
                  <div key={ann.id} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-slate-900">{ann.title}</strong>
                      <span className="text-[11px] text-slate-400">
                        {new Date(ann.sentAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-amber-700">{ann.eventTitle}</p>
                    <p className="mt-1 text-slate-600">{ann.message}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title="Submit Volunteer Event Feedback" action={<Star className="h-4 w-4 text-amber-500" />}>
            {assignments.filter((a) => a.canScan).length === 0 ? (
              <p className="text-xs text-slate-500">
                Feedback opens once you have an assigned or completed volunteer shift.
              </p>
            ) : (
              <form onSubmit={handleFeedbackSubmit} className="space-y-3 text-xs">
                <select
                  required
                  value={feedbackForm.eventId}
                  onChange={(e) => setFeedbackForm((p) => ({ ...p, eventId: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  {assignments
                    .filter((a) => a.canScan)
                    .map((a) => (
                      <option key={a.id} value={a.eventId}>
                        {a.event?.title}
                      </option>
                    ))}
                </select>
                <select
                  value={feedbackForm.rating}
                  onChange={(e) =>
                    setFeedbackForm((p) => ({ ...p, rating: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} Stars
                    </option>
                  ))}
                </select>
                <textarea
                  rows={3}
                  required
                  placeholder="Share operational feedback about logistics, briefing, or tools..."
                  value={feedbackForm.comment}
                  onChange={(e) => setFeedbackForm((p) => ({ ...p, comment: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 font-semibold text-white hover:bg-amber-700"
                >
                  <Send className="h-3.5 w-3.5" /> Submit Volunteer Feedback
                </button>
              </form>
            )}

            {feedbacks.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs">
                <p className="font-semibold text-slate-600">Previous Feedback</p>
                {feedbacks.map((f) => (
                  <div key={f.id} className="rounded bg-slate-50 p-2.5">
                    <span className="font-bold text-slate-900">
                      {f.eventTitle} · {f.rating}/5 ★
                    </span>
                    <p className="text-slate-600">{f.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Download,
  Hash,
  History,
  QrCode,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { StatusPill } from '../common/StatusPill';
import { Card } from '../ui/Card';
import { createBibAttendanceApi } from '../../services/bibAttendanceService';

const ATTENDANCE_TONE = {
  CheckedIn: 'success',
  NotCheckedIn: 'warning',
  Absent: 'error',
};

export function EventBibAttendanceWorkspace({ basePrefix = '/api/organizer', eventId }) {
  const api = useMemo(() => createBibAttendanceApi(basePrefix), [basePrefix]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ type: '', text: '' });

  // Search & roster filters
  const [filters, setFilters] = useState({ search: '', attendanceStatus: '', bibState: '' });

  // BIB configuration form
  const [configForm, setConfigForm] = useState({
    prefix: 'KS',
    separator: '-',
    padding: 4,
    startNumber: 1001,
    groupBy: 'none',
    checkpointsText: 'Main Entry, Kit Expo',
    groupRulesText: '',
  });
  const [savingConfig, setSavingConfig] = useState(false);

  // Bulk allocation form
  const [bulkForm, setBulkForm] = useState({
    mode: 'unassigned_only',
    groupBy: '',
    prefixOverride: '',
    startNumberOverride: '',
    includePending: false,
  });
  const [allocatingBulk, setAllocatingBulk] = useState(false);

  // Inline manual BIB inputs keyed by registrationId
  const [bibDrafts, setBibDrafts] = useState({});

  // QR Scanner / Desk Check-In state
  const [scanForm, setScanForm] = useState({
    token: '',
    checkpointName: 'Main Entry',
    deviceInfo: 'Organizer Check-In Desk',
  });
  const [duplicateConflict, setDuplicateConflict] = useState(null);
  const [overrideReason, setOverrideReason] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // Manual attendance correction target
  const [manualModal, setManualModal] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getWorkspace(eventId, filters);
      const d = res.data;
      setData(d);
      if (d?.bibConfig) {
        setConfigForm({
          prefix: d.bibConfig.prefix || 'KS',
          separator: d.bibConfig.separator ?? '-',
          padding: d.bibConfig.padding ?? 4,
          startNumber: d.bibConfig.startNumber ?? 1001,
          groupBy: d.bibConfig.groupBy || 'none',
          checkpointsText: (d.bibConfig.checkpoints || ['Main Entry']).join(', '),
          groupRulesText: (d.bibConfig.groupRules || [])
            .map((r) => `${r.matchValue}=${r.prefix}${r.startNumber ? `:${r.startNumber}` : ''}`)
            .join('\n'),
        });
        const firstCp = d.bibConfig.checkpoints?.[0] || 'Main Entry';
        setScanForm((prev) => ({
          ...prev,
          checkpointName: d.bibConfig.checkpoints?.includes(prev.checkpointName)
            ? prev.checkpointName
            : firstCp,
        }));
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [api, eventId, filters]);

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

  async function saveBibConfiguration(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    setSavingConfig(true);
    try {
      const checkpoints = configForm.checkpointsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const groupRules = configForm.groupRulesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [matchValue, rhs = ''] = line.split('=');
          const [prefix, startStr] = rhs.split(':');
          return {
            matchValue: (matchValue || '').trim(),
            prefix: (prefix || '').trim().toUpperCase(),
            ...(startStr && Number(startStr) > 0 ? { startNumber: Number(startStr) } : {}),
          };
        })
        .filter((r) => r.matchValue && r.prefix);

      await api.updateBibConfig(eventId, {
        prefix: configForm.prefix.trim().toUpperCase(),
        separator: configForm.separator,
        padding: Number(configForm.padding),
        startNumber: Number(configForm.startNumber),
        groupBy: configForm.groupBy,
        groupRules,
        checkpoints: checkpoints.length > 0 ? checkpoints : ['Main Entry'],
      });
      setMsg({ type: 'success', text: 'BIB format and check-in checkpoints updated.' });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSavingConfig(false);
    }
  }

  async function runBulkAllocate(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    setAllocatingBulk(true);
    try {
      const res = await api.bulkAllocateBibs(eventId, {
        mode: bulkForm.mode,
        ...(bulkForm.groupBy ? { groupBy: bulkForm.groupBy } : {}),
        ...(bulkForm.prefixOverride ? { prefixOverride: bulkForm.prefixOverride.toUpperCase() } : {}),
        ...(bulkForm.startNumberOverride
          ? { startNumberOverride: Number(bulkForm.startNumberOverride) }
          : {}),
        includePending: bulkForm.includePending,
      });
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setAllocatingBulk(false);
    }
  }

  async function assignBibForRow(regId, autoGenerate = false) {
    setMsg({ type: '', text: '' });
    try {
      const typed = (bibDrafts[regId] || '').trim().toUpperCase();
      const res = await api.assignSingleBib(eventId, {
        registrationId: Number(regId),
        autoGenerate,
        ...(autoGenerate ? {} : { bibNumber: typed }),
      });
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function submitQrScan(e, override = false) {
    if (e) e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const res = await api.scanQrCheckIn(eventId, {
        token: scanForm.token.trim(),
        checkpointName: scanForm.checkpointName,
        deviceInfo: scanForm.deviceInfo,
        allowOverride: override,
        ...(override ? { overrideReason } : {}),
      });
      setDuplicateConflict(null);
      setOverrideReason('');
      setScanForm((p) => ({ ...p, token: '' }));
      setMsg({
        type: 'success',
        text: `${res.message} · BIB: ${res.data?.registration?.bibNumber || 'Unassigned'} (${res.data?.checkpointName})`,
      });
      await load();
    } catch (err) {
      if (err.code === 'DUPLICATE_CHECKIN') {
        setDuplicateConflict(err.message);
      }
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function startCameraScan() {
    setMsg({ type: '', text: '' });
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) {
      setMsg({
        type: 'error',
        text: 'Live webcam QR decoding requires Chromium BarcodeDetector; paste or use USB handheld scanner below.',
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
            setScanForm((p) => ({ ...p, token: codes[0].rawValue }));
            stopCamera();
            return;
          }
        } catch {
          // ignore frame read glitches
        }
        if (streamRef.current) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Unable to access camera' });
    }
  }

  async function submitManualCorrection(e) {
    e.preventDefault();
    if (!manualModal) return;
    setMsg({ type: '', text: '' });
    try {
      const res = await api.manualCorrectAttendance(eventId, {
        registrationId: Number(manualModal.registrationId),
        attendanceStatus: manualModal.attendanceStatus,
        checkpointName: manualModal.checkpointName,
        remarks: manualModal.remarks,
      });
      setManualModal(null);
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  const s = data?.summary || {};
  const checkpoints = data?.bibConfig?.checkpoints || ['Main Entry'];

  return (
    <div className="space-y-6">
      {msg.text && (
        <div
          className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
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

      {/* KPI Counters */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card title="Confirmed Athletes">
          <p className="text-2xl font-bold text-slate-900">{loading ? '—' : s.totalConfirmed ?? 0}</p>
          <p className="mt-1 text-xs text-slate-500">Total active: {s.totalActive ?? 0}</p>
        </Card>
        <Card title="BIB Allocation">
          <p className="text-2xl font-bold text-indigo-700">
            {loading ? '—' : s.bibAssignedCount ?? 0} / {s.totalConfirmed ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Pending BIB: {s.bibPendingCount ?? 0}</p>
        </Card>
        <Card title="Checked In (Verified)">
          <p className="text-2xl font-bold text-emerald-700">{loading ? '—' : s.checkedInCount ?? 0}</p>
          <p className="mt-1 text-xs text-slate-500">Not checked in: {s.notCheckedInCount ?? 0}</p>
        </Card>
        <Card title="Exports & Reports">
          <div className="mt-1 flex flex-wrap gap-2">
            <a
              href={api.exportBibCsvUrl(eventId)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> BIB CSV
            </a>
            <a
              href={api.exportAttendanceCsvUrl(eventId)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Attendance CSV
            </a>
          </div>
        </Card>
      </div>

      {/* Live QR Check-In Desk */}
      <Card
        title="QR Pass Verification & Check-In Desk"
        subtitle="Validate HMAC-signed participant QR tokens per checkpoint, prevent duplicates, or log authorized overrides"
        action={<QrCode className="h-5 w-5 text-emerald-600" />}
      >
        <form onSubmit={(e) => submitQrScan(e, false)} className="grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700">
              QR Verification Token (Camera / USB Scanner / Manual)
            </label>
            <input
              type="text"
              required
              placeholder="KSQR.12.a1b2c3d4..."
              value={scanForm.token}
              onChange={(e) => {
                setDuplicateConflict(null);
                setScanForm((p) => ({ ...p, token: e.target.value }));
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Checkpoint</label>
            <select
              value={scanForm.checkpointName}
              onChange={(e) => setScanForm((p) => ({ ...p, checkpointName: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {checkpoints.map((cp) => (
                <option key={cp} value={cp}>
                  {cp}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Scanner Device</label>
            <input
              type="text"
              value={scanForm.deviceInfo}
              onChange={(e) => setScanForm((p) => ({ ...p, deviceInfo: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 md:col-span-4">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <UserCheck className="h-4 w-4" /> Verify &amp; Check In
            </button>
            <button
              type="button"
              onClick={cameraActive ? stopCamera : startCameraScan}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Camera className="h-4 w-4" />
              {cameraActive ? 'Stop Camera' : 'Scan via Webcam'}
            </button>
          </div>
        </form>

        {cameraActive && (
          <div className="mt-3 overflow-hidden rounded-xl border border-slate-300 bg-slate-950 p-2">
            <video ref={videoRef} className="mx-auto max-h-56 rounded-lg" muted playsInline />
          </div>
        )}

        {duplicateConflict && data?.permissions?.canOverride && (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs">
            <p className="flex items-center gap-1.5 font-bold text-amber-950">
              <ShieldAlert className="h-4 w-4" />
              Duplicate Check-In Detected
            </p>
            <p className="mt-1 text-amber-900">{duplicateConflict}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <input
                type="text"
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="Authorized override reason (e.g. Lost band re-entry)"
                className="min-w-64 flex-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => submitQrScan(null, true)}
                className="rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
              >
                Authorize Override &amp; Log Scan
              </button>
            </div>
          </div>
        )}
      </Card>

      {/* BIB Format Rules & Bulk Allocation */}
      {data?.permissions?.canManageBib && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card
            title="BIB Format & Checkpoints Configuration"
            action={<Settings className="h-4 w-4 text-indigo-600" />}
          >
            <form onSubmit={saveBibConfiguration} className="space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="block font-medium text-slate-700">Prefix</label>
                  <input
                    type="text"
                    required
                    maxLength={12}
                    value={configForm.prefix}
                    onChange={(e) => setConfigForm((p) => ({ ...p, prefix: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700">Sep</label>
                  <select
                    value={configForm.separator}
                    onChange={(e) => setConfigForm((p) => ({ ...p, separator: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    <option value="-">Hyphen (-)</option>
                    <option value="_">Underscore (_)</option>
                    <option value="">None</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700">Digits</label>
                  <input
                    type="number"
                    min={2}
                    max={6}
                    value={configForm.padding}
                    onChange={(e) => setConfigForm((p) => ({ ...p, padding: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700">Start #</label>
                  <input
                    type="number"
                    min={1}
                    value={configForm.startNumber}
                    onChange={(e) => setConfigForm((p) => ({ ...p, startNumber: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700">Allocation Grouping Mode</label>
                <select
                  value={configForm.groupBy}
                  onChange={(e) => setConfigForm((p) => ({ ...p, groupBy: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                >
                  <option value="none">Sequential Event-Wide</option>
                  <option value="category">By Race Category / Distance</option>
                  <option value="division">By Gender / Division</option>
                  <option value="ageGroup">By Age Group</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700">
                  Group Prefix Rules (one per line: MatchValue=PREFIX:StartNo)
                </label>
                <textarea
                  rows={2}
                  placeholder="Female=FM:2001&#10;10 km Run=10K:3001"
                  value={configForm.groupRulesText}
                  onChange={(e) => setConfigForm((p) => ({ ...p, groupRulesText: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700">
                  Check-In Checkpoints (comma-separated)
                </label>
                <input
                  type="text"
                  value={configForm.checkpointsText}
                  onChange={(e) => setConfigForm((p) => ({ ...p, checkpointsText: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <button
                type="submit"
                disabled={savingConfig}
                className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {savingConfig ? 'Saving...' : 'Save BIB & Checkpoints'}
              </button>
            </form>
          </Card>

          <Card
            title="Bulk Sequential BIB Generator"
            subtitle="Generates duplicate-free BIBs honoring event format and group prefixes"
            action={<Sparkles className="h-4 w-4 text-amber-600" />}
          >
            <form onSubmit={runBulkAllocate} className="space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-slate-700">Scope</label>
                  <select
                    value={bulkForm.mode}
                    onChange={(e) => setBulkForm((p) => ({ ...p, mode: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    <option value="unassigned_only">Unassigned Participants Only</option>
                    <option value="reallocate_all">Reallocate All Participants</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700">Group Override (Optional)</label>
                  <select
                    value={bulkForm.groupBy}
                    onChange={(e) => setBulkForm((p) => ({ ...p, groupBy: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    <option value="">Use Saved Config ({configForm.groupBy})</option>
                    <option value="none">Sequential Event-Wide</option>
                    <option value="category">By Category</option>
                    <option value="division">By Division / Gender</option>
                    <option value="ageGroup">By Age Group</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700">Prefix Override</label>
                  <input
                    type="text"
                    placeholder={configForm.prefix}
                    value={bulkForm.prefixOverride}
                    onChange={(e) => setBulkForm((p) => ({ ...p, prefixOverride: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700">Start # Override</label>
                  <input
                    type="number"
                    placeholder={String(configForm.startNumber)}
                    value={bulkForm.startNumberOverride}
                    onChange={(e) =>
                      setBulkForm((p) => ({ ...p, startNumberOverride: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={bulkForm.includePending}
                  onChange={(e) => setBulkForm((p) => ({ ...p, includePending: e.target.checked }))}
                />
                Include Pending payment registrations alongside Confirmed
              </label>
              <button
                type="submit"
                disabled={allocatingBulk}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                <Hash className="h-4 w-4" />
                {allocatingBulk ? 'Allocating...' : 'Run Bulk BIB Allocation'}
              </button>
            </form>
          </Card>
        </div>
      )}

      {/* Participant Roster: Search by Name, Reg Code or BIB */}
      <Card title="Participant BIB & Attendance Roster">
        <div className="mb-4 grid gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Name, Email, Reg Code, or BIB..."
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 py-1.5 pr-3 pl-9 text-xs"
            />
          </div>
          <select
            value={filters.bibState}
            onChange={(e) => setFilters((p) => ({ ...p, bibState: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="">All BIB States</option>
            <option value="assigned">BIB Assigned</option>
            <option value="unassigned">Unassigned Only</option>
          </select>
          <select
            value={filters.attendanceStatus}
            onChange={(e) => setFilters((p) => ({ ...p, attendanceStatus: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="">All Attendance</option>
            <option value="CheckedIn">Checked In</option>
            <option value="NotCheckedIn">Not Checked In</option>
            <option value="Absent">Absent</option>
          </select>
        </div>

        {(data?.registrations || []).length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No matching registrations found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 font-semibold text-slate-500 uppercase">
                  <th className="py-2 pr-3">Participant</th>
                  <th className="py-2 pr-3">Status &amp; Group</th>
                  <th className="py-2 pr-3">BIB Assignment</th>
                  <th className="py-2 pr-3">Attendance &amp; Checkpoints</th>
                  {data?.permissions?.canOverride && <th className="py-2">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.registrations.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-slate-900">{r.participant.name}</p>
                      <p className="font-mono text-[11px] text-slate-500">{r.registrationCode}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusPill
                        variant={r.status === 'Confirmed' ? 'success' : 'warning'}
                        label={r.status}
                      />
                      {r.suggestedGroup && (
                        <p className="mt-1 text-[11px] text-slate-500">{r.suggestedGroup}</p>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      {data?.permissions?.canManageBib ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="text"
                            placeholder={r.bibNumber || 'Auto / Enter BIB'}
                            value={bibDrafts[r.id] ?? r.bibNumber ?? ''}
                            onChange={(e) =>
                              setBibDrafts((p) => ({ ...p, [r.id]: e.target.value }))
                            }
                            className="w-28 rounded border border-slate-300 px-2 py-1 font-mono text-xs uppercase"
                          />
                          <button
                            type="button"
                            onClick={() => assignBibForRow(r.id, false)}
                            className="rounded bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            title="Auto-generate next sequential BIB"
                            onClick={() => assignBibForRow(r.id, true)}
                            className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Auto
                          </button>
                        </div>
                      ) : (
                        <span className="font-mono font-bold text-slate-800">
                          {r.bibNumber || '—'}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusPill
                        variant={ATTENDANCE_TONE[r.attendanceStatus] || 'neutral'}
                        label={r.attendanceStatus}
                      />
                      {r.checkpointsVisited?.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {r.checkpointsVisited.map((cp) => (
                            <span
                              key={cp}
                              className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700"
                            >
                              {cp}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    {data?.permissions?.canOverride && (
                      <td className="py-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setManualModal({
                                registrationId: r.id,
                                participantName: r.participant.name,
                                attendanceStatus: r.attendanceStatus === 'CheckedIn' ? 'NotCheckedIn' : 'CheckedIn',
                                checkpointName: 'Manual Correction Desk',
                                remarks: '',
                              })
                            }
                            className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Correct
                          </button>
                          {r.status === 'Confirmed' && (
                            <button
                              type="button"
                              onClick={() =>
                                api
                                  .reissueQrPass(eventId, r.id)
                                  .then((res) => {
                                    setMsg({ type: 'success', text: res.message });
                                    return load();
                                  })
                                  .catch((err) => setMsg({ type: 'error', text: err.message }))
                              }
                              className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                            >
                              <RefreshCw className="h-3 w-3" /> Rotate QR
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Manual Attendance Correction Drawer */}
      {manualModal && (
        <Card
          title={`Manual Attendance Correction: ${manualModal.participantName}`}
          action={<AlertTriangle className="h-4 w-4 text-amber-600" />}
        >
          <form onSubmit={submitManualCorrection} className="grid gap-3 text-xs sm:grid-cols-4">
            <select
              value={manualModal.attendanceStatus}
              onChange={(e) =>
                setManualModal((p) => ({ ...p, attendanceStatus: e.target.value }))
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2"
            >
              <option value="CheckedIn">CheckedIn</option>
              <option value="NotCheckedIn">NotCheckedIn</option>
              <option value="Absent">Absent</option>
            </select>
            <input
              type="text"
              required
              placeholder="Reason for manual attendance change *"
              value={manualModal.remarks}
              onChange={(e) => setManualModal((p) => ({ ...p, remarks: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 sm:col-span-2"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setManualModal(null)}
                className="rounded-lg border border-slate-300 px-3 py-2 font-semibold text-slate-700"
              >
                Cancel
              </button>
            </div>
          </form>
        </Card>
      )}

      {/* History Panels */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="BIB Allocation & Reassignment History"
          action={<History className="h-4 w-4 text-slate-400" />}
        >
          {(data?.bibHistories || []).length === 0 ? (
            <p className="text-xs text-slate-500">No BIB allocations logged yet.</p>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
              {data.bibHistories.map((h) => (
                <div key={h.id} className="rounded-xl bg-slate-50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {h.participantName} ({h.registrationCode})
                    </span>
                    <StatusPill variant="info" label={h.allocationMode} />
                  </div>
                  <p className="mt-1 font-mono text-slate-700">
                    {h.previousBib ? `${h.previousBib} → ` : ''}
                    <strong>{h.newBib}</strong>
                    {h.groupLabel ? ` · ${h.groupLabel}` : ''}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    By {h.actorName} · {new Date(h.createdAt).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          title="QR Check-In & Attendance Audit Trail"
          action={<CheckCircle2 className="h-4 w-4 text-emerald-600" />}
        >
          {(data?.attendanceLogs || []).length === 0 ? (
            <p className="text-xs text-slate-500">No QR check-ins or corrections logged yet.</p>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
              {data.attendanceLogs.map((l) => (
                <div key={l.id} className="rounded-xl bg-slate-50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {l.participantName} {l.bibNumber ? `(${l.bibNumber})` : ''}
                    </span>
                    <StatusPill
                      variant={l.isOverride ? 'warning' : 'success'}
                      label={l.actionType}
                    />
                  </div>
                  <p className="mt-1 text-slate-700">
                    <strong>{l.checkpointName}</strong> → {l.newStatus}
                    {l.remarks ? ` · ${l.remarks}` : ''}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Staff: {l.scannedByName} {l.deviceInfo ? `· ${l.deviceInfo}` : ''} ·{' '}
                    {new Date(l.scannedAt).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

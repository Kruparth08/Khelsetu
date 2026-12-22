import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  Plus,
  Save,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { organizerService } from '../../services/organizerService';

const WIZARD_STEPS = [
  '1. Basic Info',
  '2. Date & Time',
  '3. Venue',
  '4. Participation',
  '5. Pricing',
  '6. Media',
  '7. Rules & Docs',
  '8. Budget',
  '9. Review & Submit',
];

function toInputDateTime(isoVal) {
  if (!isoVal) return '';
  const d = new Date(isoVal);
  if (Number.isNaN(d.getTime())) return '';
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function EventWizardPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditing = Boolean(id);

  const [step, setStep] = useState(0);
  const [eventId, setEventId] = useState(id || null);
  const [refData, setRefData] = useState({ categories: [], venues: [], sponsors: [] });
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedConfirmation, setSubmittedConfirmation] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [form, setForm] = useState({
    title: '',
    categoryId: '',
    subcategoryId: '',
    eventType: 'Tournament',
    shortSummary: '',
    description: '',
    timeZone: 'Asia/Kolkata',
    startDate: '',
    endDate: '',
    regOpenDate: '',
    regCloseDate: '',
    schedules: [],
    venueMode: 'existing',
    venueId: '',
    customVenue: { name: '', addressLine: '', city: '', state: '', postalCode: '', mapLink: '' },
    participationType: 'Individual',
    teamSizeMode: 'fixed',
    teamSize: '',
    minTeamSize: '',
    maxTeamSize: '',
    eligibility: '',
    ageGroup: '',
    genderDivision: 'Open',
    participationCategory: '',
    maxCapacity: 100,
    waitlistEnabled: false,
    isFree: false,
    registrationFee: 500,
    platformCharge: 25,
    earlyBirdFee: '',
    earlyBirdEndDate: '',
    bannerUrl: '/media/athletics.svg',
    thumbnailUrl: '',
    rules: '',
    participantInstructions: '',
    requiredDocuments: '',
    facilitiesInfo: '',
    accessibilityInfo: '',
    cancellationPolicy: '',
    budget: {
      targetBudget: 50000,
      expectedRegistrations: 100,
      estimatedRevenue: 50000,
      estimatedSponsorship: 0,
      actualExpenses: 0,
      expenseItems: [{ category: 'Venue', description: 'Ground booking', estimatedCost: 20000 }],
      notes: '',
    },
  });

  useEffect(() => {
    organizerService
      .getWizardRefData()
      .then((res) => setRefData(res.data || { categories: [], venues: [], sponsors: [] }))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return;
    organizerService
      .getEventWorkspace(id)
      .then((res) => {
        const ev = res.data?.event;
        if (!ev) return;
        setEventId(ev.id);
        setForm({
          title: ev.title || '',
          categoryId: ev.categoryId || '',
          subcategoryId: ev.subcategoryId || '',
          eventType: ev.eventType || 'Tournament',
          shortSummary: ev.shortSummary || '',
          description: ev.description || '',
          timeZone: ev.timeZone || 'Asia/Kolkata',
          startDate: toInputDateTime(ev.startDate),
          endDate: toInputDateTime(ev.endDate),
          regOpenDate: toInputDateTime(ev.regOpenDate),
          regCloseDate: toInputDateTime(ev.regCloseDate),
          schedules: ev.schedules || [],
          venueMode: 'existing',
          venueId: ev.venueId || '',
          customVenue: { name: '', addressLine: '', city: '', state: '', postalCode: '', mapLink: '' },
          participationType: ev.participationType || 'Individual',
          teamSizeMode:
            ev.minTeamSize && ev.maxTeamSize && ev.minTeamSize !== ev.maxTeamSize
              ? 'range'
              : 'fixed',
          teamSize: ev.teamSize ?? ev.minTeamSize ?? '',
          minTeamSize: ev.minTeamSize ?? ev.teamSize ?? '',
          maxTeamSize: ev.maxTeamSize ?? ev.teamSize ?? '',
          eligibility: ev.eligibility || '',
          ageGroup: ev.ageGroup || '',
          genderDivision: ev.genderDivision || 'Open',
          participationCategory: ev.participationCategory || '',
          maxCapacity: ev.maxCapacity || 100,
          waitlistEnabled: Boolean(ev.waitlistEnabled),
          isFree: Boolean(ev.isFree),
          registrationFee: ev.registrationFee ?? 0,
          platformCharge: ev.platformCharge ?? 0,
          earlyBirdFee: ev.earlyBirdFee ?? '',
          earlyBirdEndDate: toInputDateTime(ev.earlyBirdEndDate),
          bannerUrl: ev.bannerUrl || '',
          thumbnailUrl: ev.thumbnailUrl || '',
          rules: ev.rules || '',
          participantInstructions: ev.participantInstructions || '',
          requiredDocuments: ev.requiredDocuments || '',
          facilitiesInfo: ev.facilitiesInfo || '',
          accessibilityInfo: ev.accessibilityInfo || '',
          cancellationPolicy: ev.cancellationPolicy || '',
          budget: ev.budget || {
            targetBudget: 0,
            expectedRegistrations: 0,
            estimatedRevenue: 0,
            estimatedSponsorship: 0,
            actualExpenses: 0,
            expenseItems: [],
            notes: '',
          },
        });
      })
      .catch((err) => setMsg({ type: 'error', text: err.message }));
  }, [id]);

  const subcategories = useMemo(() => {
    const cat = refData.categories.find((c) => c.id === form.categoryId);
    return cat?.subcategories || [];
  }, [refData.categories, form.categoryId]);

  const teamSizeValidation = useMemo(() => {
    if (form.participationType === 'Individual') {
      return { valid: true, error: '' };
    }
    const isPositiveWhole = (val) => {
      if (val === '' || val === null || val === undefined) return false;
      const num = Number(val);
      return Number.isInteger(num) && num >= 1 && num <= 500;
    };
    if (form.teamSizeMode === 'range') {
      if (!isPositiveWhole(form.minTeamSize) || !isPositiveWhole(form.maxTeamSize)) {
        return {
          valid: false,
          error: 'Enter positive whole numbers for both Minimum and Maximum Team Size.',
        };
      }
      if (Number(form.minTeamSize) > Number(form.maxTeamSize)) {
        return {
          valid: false,
          error: 'Maximum team size must be greater than or equal to minimum team size.',
        };
      }
      return { valid: true, error: '' };
    }
    if (!isPositiveWhole(form.teamSize)) {
      return {
        valid: false,
        error: 'Team Size is required and must be a positive whole number (minimum 1).',
      };
    }
    return { valid: true, error: '' };
  }, [
    form.participationType,
    form.teamSizeMode,
    form.teamSize,
    form.minTeamSize,
    form.maxTeamSize,
  ]);

  const progress = useMemo(() => {
    const checks = [
      { label: 'Basic Info', ok: Boolean(form.title.trim().length >= 3 && form.categoryId && form.description.trim().length >= 10) },
      { label: 'Dates & Reg Window', ok: Boolean(form.startDate && form.endDate && form.regOpenDate && form.regCloseDate) },
      { label: 'Venue', ok: Boolean(form.venueMode === 'existing' ? form.venueId : form.customVenue.name && form.customVenue.city) },
      {
        label: 'Participation, Team Size & Capacity',
        ok: Boolean(form.participationType && Number(form.maxCapacity) > 0 && teamSizeValidation.valid),
      },
      { label: 'Pricing', ok: form.isFree || Number(form.registrationFee) >= 0 },
      { label: 'Banner Media', ok: Boolean(form.bannerUrl) },
      { label: 'Rules & Refund Policy', ok: Boolean(form.rules.trim() && form.cancellationPolicy.trim()) },
      { label: 'Budget', ok: Number(form.budget.targetBudget) >= 0 },
    ];
    const doneCount = checks.filter((c) => c.ok).length;
    return {
      percent: Math.round((doneCount / checks.length) * 100),
      missing: checks.filter((c) => !c.ok).map((c) => c.label),
    };
  }, [form, teamSizeValidation.valid]);

  function buildPayload() {
    let teamFields = { teamSize: null, minTeamSize: null, maxTeamSize: null };
    if (form.participationType !== 'Individual') {
      if (form.teamSizeMode === 'range') {
        teamFields = {
          teamSize: null,
          minTeamSize: form.minTeamSize === '' ? null : Number(form.minTeamSize),
          maxTeamSize: form.maxTeamSize === '' ? null : Number(form.maxTeamSize),
        };
      } else {
        const fixedVal = form.teamSize === '' ? null : Number(form.teamSize);
        teamFields = {
          teamSize: fixedVal,
          minTeamSize: fixedVal,
          maxTeamSize: fixedVal,
        };
      }
    }

    return {
      title: form.title,
      categoryId: Number(form.categoryId),
      subcategoryId: form.subcategoryId ? Number(form.subcategoryId) : null,
      eventType: form.eventType,
      shortSummary: form.shortSummary,
      description: form.description,
      timeZone: form.timeZone,
      startDate: new Date(form.startDate).toISOString(),
      endDate: new Date(form.endDate).toISOString(),
      regOpenDate: new Date(form.regOpenDate).toISOString(),
      regCloseDate: new Date(form.regCloseDate).toISOString(),
      schedules: form.schedules.filter((s) => s.title && s.sessionDate && s.startTime),
      ...(form.venueMode === 'existing' && form.venueId
        ? { venueId: Number(form.venueId) }
        : form.venueMode === 'custom' && form.customVenue.name
          ? { customVenue: form.customVenue }
          : {}),
      participationType: form.participationType,
      ...teamFields,
      eligibility: form.eligibility,
      ageGroup: form.ageGroup,
      genderDivision: form.genderDivision,
      participationCategory: form.participationCategory,
      maxCapacity: Number(form.maxCapacity),
      waitlistEnabled: Boolean(form.waitlistEnabled),
      isFree: form.isFree,
      registrationFee: form.isFree ? 0 : Number(form.registrationFee),
      platformCharge: form.isFree ? 0 : Number(form.platformCharge),
      earlyBirdFee: form.isFree || !form.earlyBirdFee ? null : Number(form.earlyBirdFee),
      earlyBirdEndDate: form.earlyBirdEndDate ? new Date(form.earlyBirdEndDate).toISOString() : null,
      bannerUrl: form.bannerUrl || null,
      thumbnailUrl: form.thumbnailUrl || null,
      rules: form.rules || null,
      participantInstructions: form.participantInstructions || null,
      requiredDocuments: form.requiredDocuments || null,
      facilitiesInfo: form.facilitiesInfo || null,
      accessibilityInfo: form.accessibilityInfo || null,
      cancellationPolicy: form.cancellationPolicy || null,
      budget: {
        ...form.budget,
        targetBudget: Number(form.budget.targetBudget || 0),
        estimatedRevenue: Number(form.budget.estimatedRevenue || 0),
        estimatedSponsorship: Number(form.budget.estimatedSponsorship || 0),
        expectedRegistrations: Number(form.budget.expectedRegistrations || 0),
        actualExpenses: Number(form.budget.actualExpenses || 0),
      },
    };
  }

  async function saveDraft() {
    setMsg({ type: '', text: '' });
    if (!form.title || !form.categoryId || !form.description || !form.startDate || !form.endDate || !form.regOpenDate || !form.regCloseDate) {
      setMsg({ type: 'error', text: 'Fill Basic Info (Step 1) and Dates (Step 2) before saving a draft.' });
      return null;
    }
    if (!teamSizeValidation.valid) {
      setMsg({ type: 'error', text: teamSizeValidation.error });
      return null;
    }
    setSaving(true);
    try {
      const payload = buildPayload();
      const res = eventId
        ? await organizerService.updateDraft(eventId, payload)
        : await organizerService.createDraft(payload);
      const saved = res.data?.event;
      setEventId(saved.id);
      setMsg({ type: 'success', text: `Draft saved (${saved.wizardProgress?.percent}% complete).` });
      if (!isEditing) {
        navigate(`/organizer/events/${saved.id}/edit`, { replace: true });
      }
      return saved;
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function submitForApproval() {
    setSubmitting(true);
    setMsg({ type: '', text: '' });
    try {
      const saved = await saveDraft();
      if (!saved) return;
      const res = await organizerService.submitEvent(saved.id);
      setSubmittedConfirmation(res.data?.event);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function uploadBanner(file, field) {
    if (!file) return;
    try {
      const res = await organizerService.uploadEventImage(file);
      setForm((p) => ({ ...p, [field]: res.data?.url || '' }));
      setMsg({ type: 'success', text: 'Image uploaded.' });
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  if (submittedConfirmation) {
    return (
      <Card
        title="Event Submitted for Admin Review"
        subtitle="Your submission is queued in Admin Event Administration"
        action={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
      >
        <div className="space-y-4 text-sm text-slate-700">
          <p>
            <strong>{submittedConfirmation.title}</strong> is now in{' '}
            <StatusPill variant="warning" label={submittedConfirmation.approvalStatus} /> status.
          </p>
          <p className="text-xs text-slate-500">
            Once reviewed by an Admin, you will see approval status or requested changes in your
            Organizer Event List.
          </p>
          <div className="flex gap-3">
            <Link
              to="/organizer/events"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
            >
              View My Events
            </Link>
            <Link
              to={`/organizer/events/${submittedConfirmation.id}/manage`}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Open Event Workspace
            </Link>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Progress Bar */}
      <Card
        title={eventId ? `Edit Event Draft #${eventId}` : '9-Step Event Creation Wizard'}
        subtitle={`Completion Progress: ${progress.percent}%`}
        action={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPreviewOpen((p) => !p)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Eye className="h-3.5 w-3.5" />
              {previewOpen ? 'Hide Preview' : 'Preview Public Card'}
            </button>
            <button
              type="button"
              onClick={saveDraft}
              disabled={saving}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Draft'}
            </button>
          </div>
        }
      >
        <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-emerald-600 transition-all"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {WIZARD_STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                step === idx
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

      {msg.text && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-sm ${
            msg.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      {previewOpen && (
        <Card title="Public Listing Preview">
          <div className="flex flex-col gap-4 sm:flex-row">
            {form.bannerUrl && (
              <img
                src={form.bannerUrl}
                alt="Preview"
                className="h-36 w-full rounded-xl object-cover sm:w-64"
              />
            )}
            <div className="space-y-1 text-sm">
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                {refData.categories.find((c) => c.id === form.categoryId)?.name || 'Sport'} ·{' '}
                {form.participationType}
              </span>
              <h3 className="text-lg font-bold text-slate-900">{form.title || 'Untitled Event'}</h3>
              <p className="text-xs text-slate-600">{form.shortSummary || form.description}</p>
              <p className="text-xs font-semibold text-emerald-700">
                {form.isFree ? 'Free Entry' : `₹${form.registrationFee} (+₹${form.platformCharge})`} ·
                Capacity: {form.maxCapacity}
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Step Content */}
      <Card title={WIZARD_STEPS[step]}>
        {step === 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Event Name *</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Sport Category *</label>
              <select
                value={form.categoryId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, categoryId: e.target.value, subcategoryId: '' }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select category...</option>
                {refData.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Subcategory</label>
              <select
                value={form.subcategoryId}
                onChange={(e) => setForm((p) => ({ ...p, subcategoryId: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Optional subcategory</option>
                {subcategories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Event Format / Type</label>
              <input
                type="text"
                value={form.eventType}
                onChange={(e) => setForm((p) => ({ ...p, eventType: e.target.value }))}
                placeholder="Marathon, League, Knockout Cup"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Short Summary</label>
              <input
                type="text"
                value={form.shortSummary}
                onChange={(e) => setForm((p) => ({ ...p, shortSummary: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Full Description *</label>
              <textarea
                rows={4}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Event Start *</label>
                <input
                  type="datetime-local"
                  value={form.startDate}
                  onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Event End *</label>
                <input
                  type="datetime-local"
                  value={form.endDate}
                  onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Registration Opens *</label>
                <input
                  type="datetime-local"
                  value={form.regOpenDate}
                  onChange={(e) => setForm((p) => ({ ...p, regOpenDate: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Registration Closes *</label>
                <input
                  type="datetime-local"
                  value={form.regCloseDate}
                  onChange={(e) => setForm((p) => ({ ...p, regCloseDate: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-600 uppercase">Schedule Sessions</h4>
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      schedules: [
                        ...p.schedules,
                        { title: '', sessionDate: '', startTime: '06:00 AM', endTime: '09:00 AM', venueArea: '' },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Session
                </button>
              </div>
              <div className="space-y-2">
                {form.schedules.map((s, idx) => (
                  <div key={idx} className="grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-5">
                    <input
                      type="text"
                      placeholder="Session title"
                      value={s.title}
                      onChange={(e) => {
                        const next = [...form.schedules];
                        next[idx] = { ...s, title: e.target.value };
                        setForm((p) => ({ ...p, schedules: next }));
                      }}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    />
                    <input
                      type="date"
                      value={s.sessionDate}
                      onChange={(e) => {
                        const next = [...form.schedules];
                        next[idx] = { ...s, sessionDate: e.target.value };
                        setForm((p) => ({ ...p, schedules: next }));
                      }}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Start time"
                      value={s.startTime}
                      onChange={(e) => {
                        const next = [...form.schedules];
                        next[idx] = { ...s, startTime: e.target.value };
                        setForm((p) => ({ ...p, schedules: next }));
                      }}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Venue area"
                      value={s.venueArea || ''}
                      onChange={(e) => {
                        const next = [...form.schedules];
                        next[idx] = { ...s, venueArea: e.target.value };
                        setForm((p) => ({ ...p, schedules: next }));
                      }}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          schedules: p.schedules.filter((_, i) => i !== idx),
                        }))
                      }
                      className="inline-flex items-center justify-center rounded border border-rose-200 px-2 py-1 text-xs text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex gap-3 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, venueMode: 'existing' }))}
                className={`rounded-lg px-3 py-1.5 ${
                  form.venueMode === 'existing' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Select Saved Venue
              </button>
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, venueMode: 'custom', venueId: '' }))}
                className={`rounded-lg px-3 py-1.5 ${
                  form.venueMode === 'custom' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Enter New Venue
              </button>
            </div>

            {form.venueMode === 'existing' ? (
              <select
                value={form.venueId}
                onChange={(e) => setForm((p) => ({ ...p, venueId: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Choose a sports complex...</option>
                {refData.venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} — {v.city}, {v.state}
                  </option>
                ))}
              </select>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Venue Name *"
                  value={form.customVenue.name}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      customVenue: { ...p.customVenue, name: e.target.value },
                    }))
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Address Line *"
                  value={form.customVenue.addressLine}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      customVenue: { ...p.customVenue, addressLine: e.target.value },
                    }))
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="City *"
                  value={form.customVenue.city}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      customVenue: { ...p.customVenue, city: e.target.value },
                    }))
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="State *"
                  value={form.customVenue.state}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      customVenue: { ...p.customVenue, state: e.target.value },
                    }))
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Postal Code"
                  value={form.customVenue.postalCode}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      customVenue: { ...p.customVenue, postalCode: e.target.value },
                    }))
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="url"
                  placeholder="Google Maps Link"
                  value={form.customVenue.mapLink}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      customVenue: { ...p.customVenue, mapLink: e.target.value },
                    }))
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Participation Type *
              </label>
              <select
                value={form.participationType}
                onChange={(e) => setForm((p) => ({ ...p, participationType: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Individual">Individual</option>
                <option value="Team">Team</option>
                <option value="Both">Both Individual &amp; Team</option>
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                Choose the format explicitly — even team sports such as Football, Cricket,
                Volleyball, Basketball, Kabaddi, or Hockey can run Individual or Team events.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Maximum Capacity *</label>
              <input
                type="number"
                min={1}
                value={form.maxCapacity}
                onChange={(e) => setForm((p) => ({ ...p, maxCapacity: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            {form.participationType !== 'Individual' && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      Team Size Configuration *
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Specify how many participants are required in a registered team.
                    </p>
                  </div>
                  <div className="flex gap-2 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, teamSizeMode: 'fixed' }))}
                      className={`rounded-lg px-2.5 py-1 ${
                        form.teamSizeMode === 'fixed'
                          ? 'bg-emerald-600 text-white'
                          : 'border border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      Fixed Team Size
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, teamSizeMode: 'range' }))}
                      className={`rounded-lg px-2.5 py-1 ${
                        form.teamSizeMode === 'range'
                          ? 'bg-emerald-600 text-white'
                          : 'border border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      Min / Max Range
                    </button>
                  </div>
                </div>

                {form.teamSizeMode === 'fixed' ? (
                  <div className="mt-3 max-w-xs">
                    <label
                      htmlFor="wizard-team-size"
                      className="block text-xs font-semibold text-slate-800"
                    >
                      Team Size *
                    </label>
                    <input
                      id="wizard-team-size"
                      type="number"
                      min={1}
                      max={500}
                      step={1}
                      required
                      placeholder="e.g. 11 (Cricket), 7 (Football), 6 (Volleyball)"
                      value={form.teamSize}
                      onChange={(e) => setForm((p) => ({ ...p, teamSize: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                ) : (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="wizard-min-team-size"
                        className="block text-xs font-semibold text-slate-800"
                      >
                        Minimum Team Size *
                      </label>
                      <input
                        id="wizard-min-team-size"
                        type="number"
                        min={1}
                        max={500}
                        step={1}
                        required
                        placeholder="e.g. 5"
                        value={form.minTeamSize}
                        onChange={(e) => setForm((p) => ({ ...p, minTeamSize: e.target.value }))}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="wizard-max-team-size"
                        className="block text-xs font-semibold text-slate-800"
                      >
                        Maximum Team Size *
                      </label>
                      <input
                        id="wizard-max-team-size"
                        type="number"
                        min={1}
                        max={500}
                        step={1}
                        required
                        placeholder="e.g. 11"
                        value={form.maxTeamSize}
                        onChange={(e) => setForm((p) => ({ ...p, maxTeamSize: e.target.value }))}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                )}

                {!teamSizeValidation.valid && (
                  <p className="mt-2 text-xs font-semibold text-rose-600">
                    {teamSizeValidation.error}
                  </p>
                )}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700">Eligibility Criteria</label>
              <input
                type="text"
                value={form.eligibility}
                onChange={(e) => setForm((p) => ({ ...p, eligibility: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Age Group</label>
              <input
                type="text"
                value={form.ageGroup}
                onChange={(e) => setForm((p) => ({ ...p, ageGroup: e.target.value }))}
                placeholder="18+, U-19, Veterans"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Gender / Division</label>
              <input
                type="text"
                value={form.genderDivision}
                onChange={(e) => setForm((p) => ({ ...p, genderDivision: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Participation Category</label>
              <input
                type="text"
                value={form.participationCategory}
                onChange={(e) => setForm((p) => ({ ...p, participationCategory: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-800 sm:col-span-2">
              <input
                type="checkbox"
                checked={form.waitlistEnabled}
                onChange={(e) => setForm((p) => ({ ...p, waitlistEnabled: e.target.checked }))}
              />
              Enable Waitlist automatically when maximum capacity is reached
            </label>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={form.isFree}
                onChange={(e) => setForm((p) => ({ ...p, isFree: e.target.checked }))}
              />
              Free Community Event (No registration fee)
            </label>

            {!form.isFree && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Registration Fee (INR)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.registrationFee}
                    onChange={(e) => setForm((p) => ({ ...p, registrationFee: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Platform Charge (INR)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.platformCharge}
                    onChange={(e) => setForm((p) => ({ ...p, platformCharge: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Early-Bird Fee (Optional)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.earlyBirdFee}
                    onChange={(e) => setForm((p) => ({ ...p, earlyBirdFee: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Early-Bird Deadline</label>
                  <input
                    type="datetime-local"
                    value={form.earlyBirdEndDate}
                    onChange={(e) => setForm((p) => ({ ...p, earlyBirdEndDate: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Banner Image URL or Upload</label>
              <div className="mt-1 flex gap-2">
                <input
                  type="text"
                  value={form.bannerUrl}
                  onChange={(e) => setForm((p) => ({ ...p, bannerUrl: e.target.value }))}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" />
                  Upload
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => uploadBanner(e.target.files?.[0], 'bannerUrl')}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Thumbnail URL (Optional)</label>
              <input
                type="text"
                value={form.thumbnailUrl}
                onChange={(e) => setForm((p) => ({ ...p, thumbnailUrl: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Event Rules &amp; Terms *</label>
              <textarea
                rows={3}
                value={form.rules}
                onChange={(e) => setForm((p) => ({ ...p, rules: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Participant Instructions</label>
              <textarea
                rows={2}
                value={form.participantInstructions}
                onChange={(e) => setForm((p) => ({ ...p, participantInstructions: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Required Documents</label>
                <input
                  type="text"
                  value={form.requiredDocuments}
                  onChange={(e) => setForm((p) => ({ ...p, requiredDocuments: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Cancellation &amp; Refund Policy *</label>
                <input
                  type="text"
                  value={form.cancellationPolicy}
                  onChange={(e) => setForm((p) => ({ ...p, cancellationPolicy: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Target Budget (INR)</label>
              <input
                type="number"
                min={0}
                value={form.budget.targetBudget}
                onChange={(e) =>
                  setForm((p) => ({ ...p, budget: { ...p.budget, targetBudget: e.target.value } }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Expected Registrations</label>
              <input
                type="number"
                min={0}
                value={form.budget.expectedRegistrations}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    budget: { ...p.budget, expectedRegistrations: e.target.value },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Estimated Registration Revenue</label>
              <input
                type="number"
                min={0}
                value={form.budget.estimatedRevenue}
                onChange={(e) =>
                  setForm((p) => ({ ...p, budget: { ...p.budget, estimatedRevenue: e.target.value } }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Estimated Sponsorship (INR)</label>
              <input
                type="number"
                min={0}
                value={form.budget.estimatedSponsorship}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    budget: { ...p.budget, estimatedSponsorship: e.target.value },
                  }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}

        {step === 8 && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="font-bold text-slate-900">Readiness Check ({progress.percent}%)</p>
              {progress.missing.length > 0 ? (
                <p className="mt-1 text-xs text-amber-700">
                  Missing sections before submission: {progress.missing.join(', ')}
                </p>
              ) : (
                <p className="mt-1 text-xs text-emerald-700">
                  All required wizard steps look complete! Ready to submit for Admin approval.
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={saveDraft}
                disabled={saving}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Save Draft Only
              </button>
              <button
                type="button"
                onClick={submitForApproval}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Submitting...' : 'Submit Event for Approval'}
              </button>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-between border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Previous
          </button>
          <button
            type="button"
            disabled={step === WIZARD_STEPS.length - 1}
            onClick={() => setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1))}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40"
          >
            Next <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </Card>
    </div>
  );
}

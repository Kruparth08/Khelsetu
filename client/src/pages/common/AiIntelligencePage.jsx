import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  IndianRupee,
  Loader2,
  Printer,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { aiService } from '../../services/aiService';
import { adminService } from '../../services/adminService';
import { organizerService } from '../../services/organizerService';

const SEVERITY_VARIANT = {
  high: 'error',
  medium: 'warning',
  low: 'info',
};

export function AiIntelligencePage({ role = 'organizer' }) {
  const isAdmin = role === 'admin';
  const [tab, setTab] = useState('risks');
  const [events, setEvents] = useState([]);
  const [riskData, setRiskData] = useState(null);
  const [riskLoading, setRiskLoading] = useState(true);
  const [msg, setMsg] = useState({ type: '', text: '' });

  // Planner State
  const [plannerForm, setPlannerForm] = useState({
    eventId: '',
    sport: 'Football',
    participantCount: 120,
    durationDays: 2,
    city: 'Ahmedabad',
    budgetAmount: 75000,
    eventType: 'Team',
  });
  const [plannerPreview, setPlannerPreview] = useState(null);
  const [plannerLoading, setPlannerLoading] = useState(false);
  const [applyingChecklist, setApplyingChecklist] = useState(false);

  // Report Generator State
  const [reportFilter, setReportFilter] = useState({
    eventId: '',
    sport: '',
    city: '',
    status: '',
  });
  const [reportSummary, setReportSummary] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setRiskLoading(true);
    try {
      const [riskRes, evRes] = await Promise.all([
        aiService.getRiskAlerts(),
        isAdmin ? adminService.listEvents({ limit: 50 }) : organizerService.listEvents(),
      ]);
      setRiskData(riskRes.data || null);
      setEvents(evRes.data?.events || []);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setRiskLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  async function handleGeneratePlan(e) {
    e.preventDefault();
    setPlannerLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await aiService.previewEventPlanner({
        ...plannerForm,
        eventId: plannerForm.eventId || undefined,
        participantCount: Number(plannerForm.participantCount),
        durationDays: Number(plannerForm.durationDays),
        budgetAmount: Number(plannerForm.budgetAmount),
      });
      setPlannerPreview(res.data || null);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setPlannerLoading(false);
    }
  }

  async function handleApplyChecklist() {
    if (!plannerForm.eventId || !plannerPreview?.checklistDraft?.length) return;
    setApplyingChecklist(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await aiService.applyPlannerChecklist(
        plannerForm.eventId,
        plannerPreview.checklistDraft
      );
      setMsg({
        type: 'success',
        text: `Applied ${res.data?.addedCount ?? 0} checklist item(s) to event #${plannerForm.eventId} (${res.data?.skippedDuplicates ?? 0} duplicates skipped).`,
      });
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setApplyingChecklist(false);
    }
  }

  async function handleGenerateReport(e) {
    e?.preventDefault?.();
    setReportLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await aiService.generateReportSummary(reportFilter);
      setReportSummary(res.data || null);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setReportLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <Sparkles className="h-5 w-5 text-emerald-600" />
            AI Event Intelligence ({isAdmin ? 'Admin' : 'Organizer'})
          </h1>
          <p className="text-xs text-slate-500">
            Transparent rule-based risk alerts, AI planning drafts, and executive report synthesis from live data
          </p>
        </div>
        <button
          type="button"
          onClick={loadWorkspace}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Signals
        </button>
      </div>

      {msg.text && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            msg.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 print:hidden">
        {[
          { id: 'risks', label: `Risk Alerts (${riskData?.summary?.total ?? 0})`, icon: ShieldAlert },
          { id: 'planner', label: 'AI Event Planner', icon: ClipboardCheck },
          { id: 'reports', label: 'AI Report Generator', icon: FileText },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                tab === item.id
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Risk Alerts */}
      {tab === 'risks' && (
        <Card
          title="Transparent Operational Risk Alerts"
          subtitle="Rule-based early warnings covering registration pace, budget utilization, staffing, checklist readiness, and approval bottlenecks"
          action={
            riskData?.summary ? (
              <div className="flex gap-2">
                <StatusPill variant="error" label={`${riskData.summary.high} High`} />
                <StatusPill variant="warning" label={`${riskData.summary.medium} Medium`} />
              </div>
            ) : null
          }
        >
          {riskLoading ? (
            <p className="py-8 text-center text-sm text-slate-500">Scanning active events...</p>
          ) : (riskData?.alerts || []).length === 0 ? (
            <div className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/50 p-8 text-center">
              <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-600" />
              <p className="text-sm font-semibold text-slate-800">No active operational risks triggered</p>
              <p className="mt-1 text-xs text-slate-500">
                Evaluated {riskData?.eventsEvaluated ?? 0} upcoming/ongoing event(s) under {riskData?.scope}.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {riskData.alerts.map((alert) => (
                <div
                  key={alert.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill
                          variant={SEVERITY_VARIANT[alert.severity] || 'info'}
                          label={alert.severity.toUpperCase()}
                        />
                        <span className="text-xs font-semibold text-slate-500">{alert.category}</span>
                        <h3 className="text-sm font-bold text-slate-900">{alert.title}</h3>
                      </div>
                      <p className="mt-1 text-xs font-medium text-emerald-700">{alert.eventTitle}</p>
                      <p className="mt-1 text-xs text-slate-600">{alert.detail}</p>
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        <strong>Rule:</strong> {alert.ruleTriggered}
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-slate-700">
                        <strong>Recommended Action:</strong> {alert.recommendedAction}
                      </p>
                    </div>
                    <Link
                      to={
                        isAdmin
                          ? `/admin/events/${alert.eventId}/operations`
                          : `/organizer/events/${alert.eventId}/manage`
                      }
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      Open Workspace
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Tab 2: AI Event Planner */}
      {tab === 'planner' && (
        <div className="space-y-6">
          <Card
            title="AI Event Planner"
            subtitle="Generate an operations checklist, recommended budget allocation, and timeline from sport, scale, duration, city, and budget"
          >
            <form onSubmit={handleGeneratePlan} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Link to Event (optional)
                </label>
                <select
                  value={plannerForm.eventId}
                  onChange={(e) => {
                    const selected = events.find((x) => x.id === e.target.value);
                    setPlannerForm((p) => ({
                      ...p,
                      eventId: e.target.value,
                      ...(selected
                        ? {
                            sport: selected.category?.name || p.sport,
                            participantCount: selected.maxCapacity || p.participantCount,
                            city: selected.venue?.city || p.city,
                            eventType: selected.participationType || p.eventType,
                          }
                        : {}),
                    }));
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="">Standalone Planning Draft</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      #{ev.id} · {ev.title} ({ev.approvalStatus})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Sport *</label>
                <input
                  type="text"
                  required
                  value={plannerForm.sport}
                  onChange={(e) => setPlannerForm((p) => ({ ...p, sport: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Event Type</label>
                <select
                  value={plannerForm.eventType}
                  onChange={(e) => setPlannerForm((p) => ({ ...p, eventType: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="Individual">Individual</option>
                  <option value="Team">Team</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">City *</label>
                <input
                  type="text"
                  required
                  value={plannerForm.city}
                  onChange={(e) => setPlannerForm((p) => ({ ...p, city: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Participants</label>
                <input
                  type="number"
                  min={10}
                  max={50000}
                  value={plannerForm.participantCount}
                  onChange={(e) =>
                    setPlannerForm((p) => ({ ...p, participantCount: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Duration (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={plannerForm.durationDays}
                  onChange={(e) => setPlannerForm((p) => ({ ...p, durationDays: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Target Budget (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={plannerForm.budgetAmount}
                  onChange={(e) => setPlannerForm((p) => ({ ...p, budgetAmount: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={plannerLoading}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {plannerLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bot className="h-3.5 w-3.5" />}
                  Generate Plan
                </button>
              </div>
            </form>
          </Card>

          {plannerPreview && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card
                title={`Generated Checklist (${plannerPreview.checklistDraft.length} items)`}
                subtitle={plannerPreview.disclaimer}
                action={
                  plannerForm.eventId ? (
                    <button
                      type="button"
                      disabled={applyingChecklist}
                      onClick={handleApplyChecklist}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      {applyingChecklist && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Apply to Event Checklist
                    </button>
                  ) : null
                }
              >
                <ul className="space-y-2 text-xs">
                  {plannerPreview.checklistDraft.map((item, idx) => (
                    <li key={idx} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{item.title}</span>
                        <StatusPill variant="info" label={item.category} />
                      </div>
                      {item.notes && <p className="mt-1 text-slate-500">{item.notes}</p>}
                    </li>
                  ))}
                </ul>
              </Card>

              <div className="space-y-6">
                <Card
                  title="Suggested Budget & Staffing"
                  action={<IndianRupee className="h-4 w-4 text-emerald-600" />}
                >
                  <div className="mb-3 grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-slate-500">Recommended Volunteers</p>
                      <p className="mt-1 text-lg font-bold text-slate-900">
                        {plannerPreview.estimates.recommendedVolunteers}
                      </p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-slate-500">Benchmark Min Budget</p>
                      <p className="mt-1 text-lg font-bold text-slate-900">
                        ₹{Number(plannerPreview.estimates.recommendedMinBudget).toLocaleString('en-IN')}
                      </p>
                      <p className="text-[11px] text-emerald-700">{plannerPreview.estimates.budgetAdequacy}</p>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {plannerPreview.suggestedBudgetSplit.map((row) => (
                      <div key={row.category} className="flex items-center justify-between border-b border-slate-100 py-1">
                        <span className="font-medium text-slate-700">{row.category}</span>
                        <span className="text-slate-600">
                          {row.sharePct}% · ₹{Number(row.suggestedAmount).toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card title="Execution Milestones">
                  <ul className="space-y-2 text-xs">
                    {plannerPreview.milestones.map((m) => (
                      <li key={m.window} className="flex gap-3 rounded-lg bg-slate-50 p-2.5">
                        <span className="w-20 shrink-0 font-bold text-emerald-700">{m.window}</span>
                        <span className="text-slate-700">{m.milestone}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: AI Report Generator */}
      {tab === 'reports' && (
        <div className="space-y-6">
          <Card
            title="AI Executive Report Generator"
            subtitle="Synthesizes verified PostgreSQL metrics, feedback ratings, attendance rates, and active risks"
            action={
              reportSummary ? (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 print:hidden"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Summary
                </button>
              ) : null
            }
          >
            <form onSubmit={handleGenerateReport} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 print:hidden">
              <select
                value={reportFilter.eventId}
                onChange={(e) => setReportFilter((p) => ({ ...p, eventId: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="">All Accessible Events</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Filter by sport..."
                value={reportFilter.sport}
                onChange={(e) => setReportFilter((p) => ({ ...p, sport: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Filter by city..."
                value={reportFilter.city}
                onChange={(e) => setReportFilter((p) => ({ ...p, city: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <select
                value={reportFilter.status}
                onChange={(e) => setReportFilter((p) => ({ ...p, status: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="">All Execution Statuses</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Ongoing">Ongoing</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
              <button
                type="submit"
                disabled={reportLoading}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {reportLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                Generate Summary
              </button>
            </form>

            {reportSummary ? (
              <div className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{reportSummary.headline}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Generated At: {new Date(reportSummary.generatedAt).toLocaleString('en-IN')} ·{' '}
                      {reportSummary.scope}
                    </p>
                  </div>
                  <StatusPill variant="success" label="Verified DB Metrics" />
                </div>

                <p className="leading-relaxed text-slate-700">{reportSummary.narrative}</p>

                {reportSummary.highlights?.length > 0 && (
                  <div>
                    <h4 className="mb-1.5 font-bold text-slate-800 uppercase">Key Highlights</h4>
                    <ul className="space-y-1 text-slate-700">
                      {reportSummary.highlights.map((h, i) => (
                        <li key={i}>• {h}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {reportSummary.attentionPoints?.length > 0 && (
                  <div>
                    <h4 className="mb-1.5 flex items-center gap-1.5 font-bold text-rose-700 uppercase">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Attention Points
                    </h4>
                    <div className="space-y-2">
                      {reportSummary.attentionPoints.map((pt, idx) => (
                        <div key={idx} className="rounded-lg border border-amber-200 bg-white p-2.5">
                          <span className="font-bold text-slate-900">{pt.eventTitle}:</span>{' '}
                          <span className="text-slate-700">{pt.issue}</span> —{' '}
                          <span className="text-emerald-700">{pt.action}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-slate-500">{reportSummary.disclaimer}</p>
              </div>
            ) : (
              <p className="mt-6 text-center text-xs text-slate-500">
                Choose optional filters and click <strong>Generate Summary</strong> to create an executive AI report.
              </p>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

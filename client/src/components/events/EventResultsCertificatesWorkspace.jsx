import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, Download, History, RefreshCw, ShieldCheck, Trophy, UploadCloud } from 'lucide-react';
import { StatusPill } from '../common/StatusPill';
import { Card } from '../ui/Card';
import { createPhase11And12Api } from '../../services/phase11_12Service';

export function EventResultsCertificatesWorkspace({ basePrefix = '/api/organizer', eventId }) {
  const api = useMemo(() => createPhase11And12Api(basePrefix), [basePrefix]);
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [resultForm, setResultForm] = useState({
    targetMode: 'participant',
    participantId: '',
    teamId: '',
    rank: '',
    scoreOrTime: '',
    numericScore: '',
    medal: '',
    categoryLabel: '',
    divisionLabel: '',
    remarks: '',
    editReason: '',
    isPublished: true,
  });

  const [certRule, setCertRule] = useState({ eligibleMode: 'Confirmed', defaultTemplateId: '' });
  const [issueForm, setIssueForm] = useState({
    type: 'Participation',
    templateId: '',
    bulkEligible: true,
    achievementText: '',
  });
  const [reissueTarget, setReissueTarget] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.getResultsWorkspace(eventId);
      const d = res.data;
      setData(d);
      if (d?.certificateRule) {
        setCertRule({
          eligibleMode: d.certificateRule.eligibleMode || 'Confirmed',
          defaultTemplateId: d.certificateRule.defaultTemplateId || '',
        });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }, [api, eventId]);

  useEffect(() => {
    load();
  }, [load]);

  async function submitResult(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await api.upsertResult(eventId, {
        ...(resultForm.targetMode === 'team'
          ? { teamId: Number(resultForm.teamId) }
          : { participantId: Number(resultForm.participantId) }),
        rank: resultForm.rank ? Number(resultForm.rank) : null,
        scoreOrTime: resultForm.scoreOrTime || null,
        numericScore: resultForm.numericScore ? Number(resultForm.numericScore) : null,
        medal: resultForm.medal || null,
        categoryLabel: resultForm.categoryLabel || null,
        divisionLabel: resultForm.divisionLabel || null,
        remarks: resultForm.remarks || null,
        editReason: resultForm.editReason || null,
        isPublished: resultForm.isPublished,
      });
      setResultForm((p) => ({
        ...p,
        rank: '',
        scoreOrTime: '',
        numericScore: '',
        medal: '',
        remarks: '',
        editReason: '',
      }));
      setMsg({ type: 'success', text: 'Result saved and edit history logged.' });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function saveCertRule(e) {
    e.preventDefault();
    try {
      await api.updateCertificateRules(eventId, {
        eligibleMode: certRule.eligibleMode,
        defaultTemplateId: certRule.defaultTemplateId ? Number(certRule.defaultTemplateId) : null,
      });
      setMsg({ type: 'success', text: 'Certificate eligibility rule saved.' });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleIssueCertificates(e) {
    e.preventDefault();
    try {
      const res = await api.issueCertificates(eventId, {
        type: issueForm.type,
        templateId: issueForm.templateId ? Number(issueForm.templateId) : null,
        bulkEligible: issueForm.bulkEligible,
        achievementText: issueForm.achievementText || null,
      });
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  return (
    <div className="space-y-6">
      {msg.text && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-sm ${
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

      {/* === 11.1 RESULTS MANAGEMENT === */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Record Individual / Team Result"
          action={<Trophy className="h-4 w-4 text-amber-500" />}
        >
          <form onSubmit={submitResult} className="space-y-3 text-xs">
            <div className="flex gap-3">
              <label className="flex items-center gap-1.5 font-semibold">
                <input
                  type="radio"
                  checked={resultForm.targetMode === 'participant'}
                  onChange={() => setResultForm((p) => ({ ...p, targetMode: 'participant' }))}
                />
                Individual Athlete
              </label>
              <label className="flex items-center gap-1.5 font-semibold">
                <input
                  type="radio"
                  checked={resultForm.targetMode === 'team'}
                  onChange={() => setResultForm((p) => ({ ...p, targetMode: 'team' }))}
                />
                Team Entry
              </label>
            </div>

            {resultForm.targetMode === 'participant' ? (
              <select
                required
                value={resultForm.participantId}
                onChange={(e) => setResultForm((p) => ({ ...p, participantId: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                <option value="">Select Confirmed Athlete...</option>
                {(data?.participants || []).map((p) => (
                  <option key={p.registrationId} value={p.participantId}>
                    {p.name} {p.bibNumber ? `(BIB ${p.bibNumber})` : ''}
                  </option>
                ))}
              </select>
            ) : (
              <select
                required
                value={resultForm.teamId}
                onChange={(e) => setResultForm((p) => ({ ...p, teamId: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                <option value="">Select Team...</option>
                {(data?.teams || []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.teamName}
                  </option>
                ))}
              </select>
            )}

            <div className="grid gap-2 sm:grid-cols-3">
              <input
                type="number"
                min={1}
                placeholder="Rank (1, 2, 3...)"
                value={resultForm.rank}
                onChange={(e) => setResultForm((p) => ({ ...p, rank: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
              <input
                type="text"
                placeholder="Score / Time (e.g. 01:28:40)"
                value={resultForm.scoreOrTime}
                onChange={(e) => setResultForm((p) => ({ ...p, scoreOrTime: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
              <select
                value={resultForm.medal}
                onChange={(e) => setResultForm((p) => ({ ...p, medal: e.target.value }))}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
              >
                <option value="">Medal / Distinction</option>
                <option value="Gold">Gold</option>
                <option value="Silver">Silver</option>
                <option value="Bronze">Bronze</option>
                <option value="Finisher">Finisher</option>
              </select>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Category (e.g. Half Marathon)"
                value={resultForm.categoryLabel}
                onChange={(e) => setResultForm((p) => ({ ...p, categoryLabel: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
              <input
                type="text"
                placeholder="Edit Reason / Correction Note"
                value={resultForm.editReason}
                onChange={(e) => setResultForm((p) => ({ ...p, editReason: e.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
              >
                Save Result
              </button>
              {data?.completedMatchesCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    api
                      .importTournamentWinners(eventId)
                      .then((r) => {
                        setMsg({ type: 'success', text: r.message });
                        return load();
                      })
                      .catch((err) => setMsg({ type: 'error', text: err.message }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white"
                >
                  <UploadCloud className="h-3.5 w-3.5" /> Import Match Winners
                </button>
              )}
            </div>
          </form>
        </Card>

        <Card
          title={`Recorded Results (${data?.results?.length || 0})`}
          action={
            <div className="flex flex-wrap gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => api.togglePublishResults(eventId, true).then(load)}
                className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
              >
                Publish All
              </button>
              <button
                type="button"
                onClick={() => api.togglePublishResults(eventId, false).then(load)}
                className="rounded border border-slate-300 px-2.5 py-1 font-semibold text-slate-700"
              >
                Unpublish
              </button>
              <a
                href={api.exportResultsCsvUrl(eventId)}
                className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 font-semibold text-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </a>
            </div>
          }
        >
          {(data?.results || []).length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">No results entered yet.</p>
          ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto text-xs">
              {data.results.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      {r.rank ? `#${r.rank} ` : ''}
                      {r.competitorLabel}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {r.medal && <StatusPill variant="warning" label={r.medal} />}
                      <StatusPill
                        variant={r.isPublished ? 'success' : 'neutral'}
                        label={r.isPublished ? 'Published' : 'Draft'}
                      />
                    </div>
                  </div>
                  <p className="mt-0.5 text-slate-600">
                    {r.scoreOrTime || '—'} {r.categoryLabel ? `· ${r.categoryLabel}` : ''}
                  </p>
                  {r.editHistory?.length > 0 && (
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                      <History className="h-3 w-3" /> Last edit: {r.editHistory[0].reason} (by{' '}
                      {r.editHistory[0].editorName})
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* === 11.3 CERTIFICATES MANAGEMENT === */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Certificate Eligibility & Bulk Issue"
          action={<Award className="h-4 w-4 text-emerald-600" />}
        >
          <form onSubmit={saveCertRule} className="mb-4 grid gap-2 sm:grid-cols-3 text-xs border-b border-slate-100 pb-4">
            <select
              value={certRule.eligibleMode}
              onChange={(e) => setCertRule((p) => ({ ...p, eligibleMode: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
            >
              <option value="Confirmed">Rule: Confirmed Registration</option>
              <option value="CheckedIn">Rule: Verified Check-In Required</option>
              <option value="ResultPublished">Rule: Published Result Required</option>
            </select>
            <select
              value={certRule.defaultTemplateId}
              onChange={(e) => setCertRule((p) => ({ ...p, defaultTemplateId: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
            >
              <option value="">Default Active Template</option>
              {(data?.templates || []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white"
            >
              Save Eligibility Rule
            </button>
          </form>

          <form onSubmit={handleIssueCertificates} className="space-y-3 text-xs">
            <div className="grid gap-2 sm:grid-cols-2">
              <select
                value={issueForm.type}
                onChange={(e) => setIssueForm((p) => ({ ...p, type: e.target.value }))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                <option value="Participation">Participation Certificate</option>
                <option value="Merit">Merit Certificate</option>
                <option value="Winner">Winner Certificate</option>
              </select>
              <select
                value={issueForm.templateId}
                onChange={(e) => setIssueForm((p) => ({ ...p, templateId: e.target.value }))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                <option value="">Use Event Default Template</option>
                {(data?.templates || []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              placeholder="Achievement Text Override (optional, defaults to rank/medal or type)"
              value={issueForm.achievementText}
              onChange={(e) => setIssueForm((p) => ({ ...p, achievementText: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
            >
              Issue Certificates to Eligible Athletes
            </button>
          </form>
        </Card>

        <Card
          title={`Issued Certificates (${data?.certificates?.length || 0})`}
          action={<ShieldCheck className="h-4 w-4 text-emerald-600" />}
        >
          {(data?.certificates || []).length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No certificates issued for this event yet.
            </p>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
              {data.certificates.map((c) => (
                <div key={c.id} className="rounded-xl border border-slate-200 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      {c.recipientName} · {c.type}
                    </span>
                    <StatusPill
                      variant={c.status === 'Revoked' ? 'error' : 'success'}
                      label={c.status}
                    />
                  </div>
                  <p className="font-mono text-[11px] text-slate-600">
                    {c.certificateNo} · Verify: {c.verificationCode}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {c.status !== 'Revoked' && (
                      <a
                        href={api.certificatePdfUrl(eventId, c.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        <Download className="h-3 w-3" /> PDF
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setReissueTarget({
                          id: c.id,
                          recipientName: c.recipientName,
                          achievementText: c.achievementText || '',
                          remarks: '',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                    >
                      <RefreshCw className="h-3 w-3" /> Reissue / Correct
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {reissueTarget && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.reissueCertificate(eventId, reissueTarget.id, {
                  recipientName: reissueTarget.recipientName,
                  achievementText: reissueTarget.achievementText || null,
                  status: 'Reissued',
                  remarks: reissueTarget.remarks,
                });
                setReissueTarget(null);
                await load();
              }}
              className="mt-4 space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs"
            >
              <p className="font-bold text-amber-950">Correct &amp; Reissue Certificate</p>
              <input
                type="text"
                required
                value={reissueTarget.recipientName}
                onChange={(e) =>
                  setReissueTarget((p) => ({ ...p, recipientName: e.target.value }))
                }
                className="w-full rounded border border-amber-300 bg-white px-2.5 py-1.5"
              />
              <input
                type="text"
                placeholder="Achievement text"
                value={reissueTarget.achievementText}
                onChange={(e) =>
                  setReissueTarget((p) => ({ ...p, achievementText: e.target.value }))
                }
                className="w-full rounded border border-amber-300 bg-white px-2.5 py-1.5"
              />
              <input
                type="text"
                required
                placeholder="Reason for reissue (logged in audit trail)..."
                value={reissueTarget.remarks}
                onChange={(e) => setReissueTarget((p) => ({ ...p, remarks: e.target.value }))}
                className="w-full rounded border border-amber-300 bg-white px-2.5 py-1.5"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="rounded bg-amber-600 px-3 py-1 font-semibold text-white"
                >
                  Reissue
                </button>
                <button
                  type="button"
                  onClick={() => setReissueTarget(null)}
                  className="rounded border border-slate-300 bg-white px-3 py-1"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}

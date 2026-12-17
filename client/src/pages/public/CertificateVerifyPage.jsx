import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Search, ShieldCheck, XCircle } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { publicPhase11Service } from '../../services/phase11_12Service';

export function CertificateVerifyPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [code, setCode] = useState(searchParams.get('code') || '');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function lookup(targetCode) {
    const q = String(targetCode || '').trim();
    if (!q) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await publicPhase11Service.verifyCertificate(q);
      setResult(res.data || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const initial = searchParams.get('code');
    if (initial) lookup(initial);
  }, [searchParams]);

  function handleSubmit(e) {
    e.preventDefault();
    setSearchParams({ code: code.trim() });
    lookup(code);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <Card
        title="Public Certificate Verification Portal"
        subtitle="Verify the authenticity of KhelSetu Participation, Merit, Winner, and Volunteer certificates"
        action={<ShieldCheck className="h-6 w-6 text-emerald-600" />}
      >
        <form onSubmit={handleSubmit} className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-60">
            <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              required
              placeholder="Enter Verification Code (VRF-...) or Certificate No (CERT-KS-...)"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 font-mono text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {loading ? 'Verifying...' : 'Verify Credential'}
          </button>
        </form>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
            <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div
            className={`mt-5 rounded-2xl border p-5 text-xs space-y-3 ${
              result.verified
                ? 'border-emerald-300 bg-emerald-50/70'
                : 'border-rose-300 bg-rose-50'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {result.verified ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ) : (
                  <XCircle className="h-5 w-5 text-rose-600" />
                )}
                <span className="text-sm font-bold text-slate-900">
                  {result.verified ? 'Authentic KhelSetu Certificate' : 'Certificate Revoked'}
                </span>
              </div>
              <StatusPill
                variant={result.verified ? 'success' : 'error'}
                label={result.status}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 pt-2">
              <div className="rounded-xl bg-white p-3">
                <p className="font-semibold text-slate-500">Recipient</p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">{result.recipientName}</p>
              </div>
              <div className="rounded-xl bg-white p-3">
                <p className="font-semibold text-slate-500">Certificate Type &amp; Achievement</p>
                <p className="mt-0.5 font-bold text-emerald-800">
                  {result.type} {result.achievementText ? `· ${result.achievementText}` : ''}
                </p>
              </div>
              <div className="rounded-xl bg-white p-3">
                <p className="font-semibold text-slate-500">Event Details</p>
                {result.event ? (
                  <Link
                    to={`/events/${result.event.slug}`}
                    className="mt-0.5 block font-bold text-emerald-700 hover:underline"
                  >
                    {result.event.title}
                  </Link>
                ) : (
                  <p>—</p>
                )}
              </div>
              <div className="rounded-xl bg-white p-3">
                <p className="font-semibold text-slate-500">Certificate Number &amp; Issue Date</p>
                <p className="mt-0.5 font-mono font-bold text-slate-800">{result.certificateNo}</p>
                <p className="text-[11px] text-slate-500">
                  Issued: {new Date(result.issuedAt).toLocaleDateString('en-IN')} · Signatory:{' '}
                  {result.signatory}
                </p>
              </div>
            </div>
          </div>
        )}
      </Card>

      <div className="text-center text-xs text-slate-500">
        Looking for event rankings?{' '}
        <Link to="/leaderboards" className="font-semibold text-emerald-700 hover:underline">
          View Official Leaderboards <Award className="inline h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}

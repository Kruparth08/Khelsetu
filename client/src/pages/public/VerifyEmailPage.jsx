import { useEffect, useState } from 'react';
import { MailCheck } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { authService } from '../../services/authService';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';
  const [token, setToken] = useState(initialToken);
  const [resendEmail, setResendEmail] = useState('');
  const [status, setStatus] = useState({ type: 'idle', text: '' });
  const [submitting, setSubmitting] = useState(false);

  async function verifyToken(tokenValue) {
    if (!tokenValue.trim()) return;
    setSubmitting(true);
    setStatus({ type: 'idle', text: '' });
    try {
      const res = await authService.verifyEmail({ token: tokenValue.trim() });
      setStatus({ type: 'success', text: res.message });
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    if (initialToken) {
      verifyToken(initialToken);
    }
  }, [initialToken]);

  async function handleResend(e) {
    e.preventDefault();
    if (!resendEmail.trim()) return;
    setSubmitting(true);
    try {
      const res = await authService.resendVerification({ email: resendEmail.trim() });
      const devUrl = res.data?.devVerificationUrl ? ` Dev link: ${res.data.devVerificationUrl}` : '';
      setStatus({ type: 'success', text: `${res.message}${devUrl}` });
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <Card
        title="Email Verification"
        subtitle="Confirm your email address to activate sign-in"
        action={<MailCheck className="h-5 w-5 text-emerald-600" />}
      >
        <div className="space-y-5">
          {status.text && (
            <div
              className={`rounded-lg border px-3.5 py-2.5 text-sm break-all ${
                status.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {status.text}
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="verify-token" className="block text-sm font-medium text-slate-700">
              Verification Token
            </label>
            <input
              id="verify-token"
              type="text"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste token from email link"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
            />
            <button
              type="button"
              disabled={submitting || !token.trim()}
              onClick={() => verifyToken(token)}
              className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting ? 'Verifying...' : 'Verify Email'}
            </button>
          </div>

          <form onSubmit={handleResend} className="space-y-2 border-t border-slate-200 pt-4">
            <label htmlFor="resend-email" className="block text-xs font-medium text-slate-600">
              Need a new verification link?
            </label>
            <div className="flex gap-2">
              <input
                id="resend-email"
                type="email"
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                placeholder="you@example.com"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Resend
              </button>
            </div>
          </form>

          <p className="text-center text-sm text-slate-600">
            Verified already?{' '}
            <Link to="/login" className="font-semibold text-emerald-700 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </Card>
    </div>
  );
}

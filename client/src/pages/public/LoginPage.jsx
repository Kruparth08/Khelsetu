import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, LogIn, MailCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../../contexts/AuthContext';
import { loginFormSchema } from '../../features/auth/authSchemas';
import { authService } from '../../services/authService';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@khelsetu.in' },
  { label: 'Organizer', email: 'organizer@khelsetu.in' },
  { label: 'Participant', email: 'participant@khelsetu.in' },
  { label: 'Volunteer', email: 'volunteer@khelsetu.in' },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState('');
  const [needsVerificationEmail, setNeedsVerificationEmail] = useState('');
  const [resendMessage, setResendMessage] = useState('');
  const [devVerifyUrl, setDevVerifyUrl] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(data) {
    setServerError('');
    setResendMessage('');
    setNeedsVerificationEmail('');
    setDevVerifyUrl('');

    try {
      const { redirectTo } = await login(data);
      const from = location.state?.from;
      navigate(from || redirectTo || '/', { replace: true });
    } catch (err) {
      setServerError(err.message || 'Sign in failed');
      if (err.code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerificationEmail(data.email);
      }
    }
  }

  async function handleResendVerification() {
    const email = needsVerificationEmail || getValues('email');
    if (!email) return;
    setResendMessage('');
    try {
      const res = await authService.resendVerification({ email });
      setResendMessage(res.message);
      if (res.data?.devVerificationUrl) {
        setDevVerifyUrl(res.data.devVerificationUrl);
      }
    } catch (err) {
      setServerError(err.message);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <Card
        title="Sign in to KhelSetu"
        subtitle="Access your role dashboard, profile, and event tools"
        action={<LogIn className="h-5 w-5 text-emerald-600" />}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              <p>{serverError}</p>
              {needsVerificationEmail && (
                <button
                  type="button"
                  onClick={handleResendVerification}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800 underline hover:no-underline"
                >
                  <MailCheck className="h-3.5 w-3.5" />
                  Resend verification email
                </button>
              )}
            </div>
          )}

          {resendMessage && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              <p>{resendMessage}</p>
              {devVerifyUrl && (
                <p className="mt-1 break-all">
                  Dev link:{' '}
                  <a href={devVerifyUrl} className="font-semibold underline">
                    {devVerifyUrl}
                  </a>
                </p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              {...register('email')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden"
              placeholder="you@example.com"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-slate-700"
              >
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-emerald-700 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              {...register('password')}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden"
              placeholder="Enter password"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-5 border-t border-slate-200 pt-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <KeyRound className="h-3.5 w-3.5" />
            <span>Seeded role accounts (password: KhelSetu@123)</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.label}
                type="button"
                onClick={() => {
                  setValue('email', acc.email, { shouldValidate: true });
                  setValue('password', 'KhelSetu@123', { shouldValidate: true });
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-4 text-center text-sm text-slate-600">
          New to KhelSetu?{' '}
          <Link to="/register" className="font-semibold text-emerald-700 hover:underline">
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  );
}

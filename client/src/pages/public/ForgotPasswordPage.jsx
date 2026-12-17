import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { forgotPasswordFormSchema } from '../../features/auth/authSchemas';
import { authService } from '../../services/authService';

export function ForgotPasswordPage() {
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotPasswordFormSchema),
    defaultValues: { email: '' },
  });

  async function onSubmit(data) {
    setErrorMsg('');
    setResult(null);
    try {
      const res = await authService.forgotPassword(data);
      setResult({
        message: res.message,
        devResetUrl: res.data?.devResetUrl || '',
      });
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <Card
        title="Forgot Password"
        subtitle="Request a secure password reset token"
        action={<KeyRound className="h-5 w-5 text-emerald-600" />}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {errorMsg}
            </div>
          )}

          {result && (
            <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              <p>{result.message}</p>
              {result.devResetUrl && (
                <a
                  href={result.devResetUrl}
                  className="block break-all text-xs font-semibold text-emerald-900 underline"
                >
                  Dev reset link: {result.devResetUrl}
                </a>
              )}
            </div>
          )}

          <div>
            <label htmlFor="forgot-email" className="block text-sm font-medium text-slate-700">
              Account Email
            </label>
            <input
              id="forgot-email"
              type="email"
              {...register('email')}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {isSubmitting ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between text-xs text-slate-600">
          <Link to="/login" className="font-medium text-emerald-700 hover:underline">
            Back to Sign In
          </Link>
          <Link to="/reset-password" className="font-medium text-emerald-700 hover:underline">
            Have a reset token?
          </Link>
        </div>
      </Card>
    </div>
  );
}

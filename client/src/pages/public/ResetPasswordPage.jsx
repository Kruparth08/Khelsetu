import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ShieldCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { resetPasswordFormSchema } from '../../features/auth/authSchemas';
import { authService } from '../../services/authService';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: {
      token: searchParams.get('token') || '',
      password: '',
      confirmPassword: '',
    },
  });

  async function onSubmit(data) {
    setServerError('');
    setSuccessMessage('');
    try {
      const res = await authService.resetPassword(data);
      setSuccessMessage(res.message);
    } catch (err) {
      setServerError(err.message);
    }
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <Card
        title="Reset Password"
        subtitle="Set a strong new password and invalidate prior tokens"
        action={<ShieldCheck className="h-5 w-5 text-emerald-600" />}
      >
        {successMessage ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              {successMessage}
            </div>
            <Link
              to="/login"
              className="inline-flex w-full justify-center rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Sign In With New Password
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {serverError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {serverError}
              </div>
            )}

            <div>
              <label htmlFor="reset-token" className="block text-sm font-medium text-slate-700">
                Reset Token
              </label>
              <input
                id="reset-token"
                type="text"
                {...register('token')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
              {errors.token && (
                <p className="mt-1 text-xs text-rose-600">{errors.token.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="reset-password" className="block text-sm font-medium text-slate-700">
                New Password
              </label>
              <input
                id="reset-password"
                type="password"
                {...register('password')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="reset-confirm" className="block text-sm font-medium text-slate-700">
                Confirm New Password
              </label>
              <input
                id="reset-confirm"
                type="password"
                {...register('confirmPassword')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-rose-600">{errors.confirmPassword.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {isSubmitting ? 'Updating...' : 'Reset Password'}
            </button>
          </form>
        )}
      </Card>
    </div>
  );
}

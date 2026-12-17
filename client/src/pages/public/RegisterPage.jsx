import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, UserPlus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { registerFormSchema } from '../../features/auth/authSchemas';
import { authService } from '../../services/authService';

export function RegisterPage() {
  const [serverError, setServerError] = useState('');
  const [fieldErrors, setFieldErrors] = useState([]);
  const [registeredInfo, setRegisteredInfo] = useState(null);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      role: 'Participant',
      firstName: '',
      lastName: '',
      email: '',
      phoneNo: '',
      organizationName: '',
      city: '',
      state: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
  });

  const selectedRole = watch('role');

  async function onSubmit(data) {
    setServerError('');
    setFieldErrors([]);
    try {
      const res = await authService.register(data);
      setRegisteredInfo({
        email: res.data?.user?.email || data.email,
        message: res.message,
        devVerificationUrl: res.data?.devVerificationUrl || '',
      });
    } catch (err) {
      setServerError(err.message || 'Registration failed');
      if (Array.isArray(err.errors)) {
        setFieldErrors(err.errors);
      }
    }
  }

  if (registeredInfo) {
    return (
      <div className="mx-auto max-w-lg py-8">
        <Card
          title="Verify Your Email Address"
          subtitle="Registration recorded"
          action={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
        >
          <div className="space-y-4 text-sm text-slate-700">
            <p>{registeredInfo.message}</p>
            <p>
              Account email: <strong className="text-slate-900">{registeredInfo.email}</strong>
            </p>
            {registeredInfo.devVerificationUrl && (
              <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
                <p className="font-semibold">Development Mode Verification Link:</p>
                <a
                  href={registeredInfo.devVerificationUrl}
                  className="mt-1 block break-all text-sky-700 underline"
                >
                  {registeredInfo.devVerificationUrl}
                </a>
              </div>
            )}
            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                to="/verify-email"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Open Verification Page
              </Link>
              <Link
                to="/login"
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Go to Sign In
              </Link>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl py-4">
      <Card
        title="Create Your KhelSetu Account"
        subtitle="Join as a Participant, Organizer, or Volunteer"
        action={<UserPlus className="h-5 w-5 text-emerald-600" />}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              <p className="font-medium">{serverError}</p>
              {fieldErrors.length > 0 && (
                <ul className="mt-1 list-disc pl-5 text-xs">
                  {fieldErrors.map((e, idx) => (
                    <li key={idx}>
                      {e.field}: {e.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div>
            <label htmlFor="reg-role" className="block text-sm font-medium text-slate-700">
              Account Role
            </label>
            <select
              id="reg-role"
              {...register('role')}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden"
            >
              <option value="Participant">Participant (Register for events &amp; teams)</option>
              <option value="Organizer">Organizer (Create &amp; manage sports events)</option>
              <option value="Volunteer">Volunteer (Support event shifts &amp; check-ins)</option>
            </select>
            {errors.role && (
              <p className="mt-1 text-xs text-rose-600">{errors.role.message}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-firstName" className="block text-sm font-medium text-slate-700">
                First Name
              </label>
              <input
                id="reg-firstName"
                type="text"
                {...register('firstName')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden"
              />
              {errors.firstName && (
                <p className="mt-1 text-xs text-rose-600">{errors.firstName.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="reg-lastName" className="block text-sm font-medium text-slate-700">
                Last Name
              </label>
              <input
                id="reg-lastName"
                type="text"
                {...register('lastName')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden"
              />
              {errors.lastName && (
                <p className="mt-1 text-xs text-rose-600">{errors.lastName.message}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                {...register('email')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="reg-phone" className="block text-sm font-medium text-slate-700">
                Phone Number
              </label>
              <input
                id="reg-phone"
                type="tel"
                placeholder="+919876543210"
                {...register('phoneNo')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden"
              />
              {errors.phoneNo && (
                <p className="mt-1 text-xs text-rose-600">{errors.phoneNo.message}</p>
              )}
            </div>
          </div>

          {selectedRole === 'Organizer' && (
            <div>
              <label htmlFor="reg-org" className="block text-sm font-medium text-slate-700">
                Organization / Club Name
              </label>
              <input
                id="reg-org"
                type="text"
                {...register('organizationName')}
                placeholder="e.g., Gujarat Athletics Association"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden"
              />
              {errors.organizationName && (
                <p className="mt-1 text-xs text-rose-600">{errors.organizationName.message}</p>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-city" className="block text-sm font-medium text-slate-700">
                City (Optional)
              </label>
              <input
                id="reg-city"
                type="text"
                {...register('city')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden"
              />
            </div>
            <div>
              <label htmlFor="reg-state" className="block text-sm font-medium text-slate-700">
                State (Optional)
              </label>
              <input
                id="reg-state"
                type="text"
                {...register('state')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700">
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                {...register('password')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                8+ chars with upper, lower, digit, and symbol.
              </p>
              {errors.password && (
                <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="reg-confirm" className="block text-sm font-medium text-slate-700">
                Confirm Password
              </label>
              <input
                id="reg-confirm"
                type="password"
                {...register('confirmPassword')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-hidden"
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-rose-600">{errors.confirmPassword.message}</p>
              )}
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            <input
              type="checkbox"
              {...register('acceptTerms')}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>
              I accept the KhelSetu Terms of Service and Privacy Policy and consent to event
              participation and verification record timestamping.
            </span>
          </label>
          {errors.acceptTerms && (
            <p className="-mt-2 text-xs text-rose-600">{errors.acceptTerms.message}</p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {isSubmitting ? 'Creating Account...' : 'Register Account'}
          </button>
        </form>

        <p className="mt-4 text-center text-sm text-slate-600">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-emerald-700 hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}

import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { Alert, FieldError } from '../components/UI.jsx';
import { validateAuthForm } from '../utils/validation.js';

export default function AuthPage({ onBrowsePublic }) {
  const { login, register, bootstrapAdmin } = useAuth();
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    phone_no: '',
    gender: 'Male',
    city: '',
    state: '',
    role: 'Participant',
  });

  function updateField(k, v) {
    setForm((prev) => ({ ...prev, [k]: v }));
    if (fieldErrors[k]) {
      setFieldErrors((prev) => ({ ...prev, [k]: '' }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const errors = validateAuthForm(form, mode);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(form.email.trim(), form.password);
      } else if (mode === 'register') {
        await register({
          ...form,
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          email: form.email.trim(),
          phone_no: form.phone_no.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
        });
      } else {
        await bootstrapAdmin({
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          email: form.email.trim(),
          password: form.password,
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const inputClass = (field) =>
    `w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 ${
      fieldErrors[field]
        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
        : 'border-border focus:border-primary focus:ring-primary/20'
    }`;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-muted/40 px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-8 shadow-xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground">
              KHELSETU SPORTS
            </span>
            <h1 className="mt-2 text-2xl font-bold text-card-foreground">
              {mode === 'login' ? 'Welcome Back' : mode === 'register' ? 'Join KhelSetu' : 'Initial Admin Setup'}
            </h1>
          </div>
          {onBrowsePublic && (
            <button
              type="button"
              onClick={onBrowsePublic}
              className="rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted"
            >
              Browse Events
            </button>
          )}
        </div>

        <div className="mb-6 grid grid-cols-3 gap-1.5 rounded-xl bg-muted p-1">
          {[
            ['login', 'Sign In'],
            ['register', 'Register'],
            ['admin', 'Admin Setup'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setMode(key);
                setError('');
                setFieldErrors({});
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === key ? 'bg-primary text-primary-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4">
            <Alert type="error" message={error} onClose={() => setError('')} />
          </div>
        )}

        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          {mode !== 'login' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">First Name *</label>
                <input
                  required
                  maxLength={100}
                  value={form.first_name}
                  onChange={(e) => updateField('first_name', e.target.value)}
                  className={inputClass('first_name')}
                />
                <FieldError error={fieldErrors.first_name} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Last Name *</label>
                <input
                  required
                  maxLength={100}
                  value={form.last_name}
                  onChange={(e) => updateField('last_name', e.target.value)}
                  className={inputClass('last_name')}
                />
                <FieldError error={fieldErrors.last_name} />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Email *</label>
            <input
              type="email"
              required
              maxLength={255}
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              className={inputClass('email')}
            />
            <FieldError error={fieldErrors.email} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Password * {mode !== 'login' && <span className="text-slate-400">(min 6 chars)</span>}
            </label>
            <input
              type="password"
              required
              minLength={mode === 'login' ? 1 : 6}
              maxLength={128}
              value={form.password}
              onChange={(e) => updateField('password', e.target.value)}
              className={inputClass('password')}
            />
            <FieldError error={fieldErrors.password} />
          </div>

          {mode === 'register' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Role</label>
                  <select value={form.role} onChange={(e) => updateField('role', e.target.value)} className={inputClass('role')}>
                    <option value="Participant">Participant</option>
                    <option value="Organizer">Organizer</option>
                    <option value="Volunteer">Volunteer</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Phone</label>
                  <input
                    type="tel"
                    maxLength={20}
                    placeholder="e.g. 9876543210"
                    value={form.phone_no}
                    onChange={(e) => updateField('phone_no', e.target.value)}
                    className={inputClass('phone_no')}
                  />
                  <FieldError error={fieldErrors.phone_no} />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Gender</label>
                  <select value={form.gender} onChange={(e) => updateField('gender', e.target.value)} className={inputClass('gender')}>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">City</label>
                  <input maxLength={100} value={form.city} onChange={(e) => updateField('city', e.target.value)} className={inputClass('city')} />
                  <FieldError error={fieldErrors.city} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">State</label>
                  <input maxLength={100} value={form.state} onChange={(e) => updateField('state', e.target.value)} className={inputClass('state')} />
                  <FieldError error={fieldErrors.state} />
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90 disabled:opacity-60"
          >
            {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : 'Create Initial Admin'}
          </button>
        </form>
      </div>
    </div>
  );
}

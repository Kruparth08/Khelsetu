import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { Alert } from '../components/UI.jsx';

export default function AuthPage({ onBrowsePublic }) {
  const { login, register, bootstrapAdmin } = useAuth();
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');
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
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else if (mode === 'register') {
        await register(form);
      } else {
        await bootstrapAdmin({
          first_name: form.first_name,
          last_name: form.last_name,
          email: form.email,
          password: form.password,
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20';

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-orange-50 via-white to-indigo-50 px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-orange-600">
              KhelSetu Sports
            </span>
            <h1 className="mt-2 text-2xl font-extrabold text-slate-900">
              {mode === 'login' ? 'Welcome Back' : mode === 'register' ? 'Join KhelSetu' : 'Initial Admin Setup'}
            </h1>
          </div>
          {onBrowsePublic && (
            <button
              type="button"
              onClick={onBrowsePublic}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Browse Events
            </button>
          )}
        </div>

        <div className="mb-6 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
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
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                mode === key ? 'bg-orange-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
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

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode !== 'login' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">First Name</label>
                <input required value={form.first_name} onChange={(e) => updateField('first_name', e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Last Name</label>
                <input required value={form.last_name} onChange={(e) => updateField('last_name', e.target.value)} className={inputClass} />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Email</label>
            <input type="email" required value={form.email} onChange={(e) => updateField('email', e.target.value)} className={inputClass} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Password</label>
            <input type="password" required minLength={6} value={form.password} onChange={(e) => updateField('password', e.target.value)} className={inputClass} />
          </div>

          {mode === 'register' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Role</label>
                  <select value={form.role} onChange={(e) => updateField('role', e.target.value)} className={inputClass}>
                    <option value="Participant">Participant</option>
                    <option value="Organizer">Organizer</option>
                    <option value="Volunteer">Volunteer</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Phone</label>
                  <input value={form.phone_no} onChange={(e) => updateField('phone_no', e.target.value)} className={inputClass} />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Gender</label>
                  <select value={form.gender} onChange={(e) => updateField('gender', e.target.value)} className={inputClass}>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">City</label>
                  <input value={form.city} onChange={(e) => updateField('city', e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">State</label>
                  <input value={form.state} onChange={(e) => updateField('state', e.target.value)} className={inputClass} />
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-orange-600 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-orange-500 disabled:opacity-60"
          >
            {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : 'Create Initial Admin'}
          </button>
        </form>
      </div>
    </div>
  );
}

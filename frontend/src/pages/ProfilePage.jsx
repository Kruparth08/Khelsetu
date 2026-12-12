import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { Alert, FieldError, StatusBadge } from '../components/UI.jsx';
import { validateProfileForm } from '../utils/validation.js';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState({ type: '', message: '' });
  const [fieldErrors, setFieldErrors] = useState({});

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    phone_no: '',
    gender: 'Male',
    dob: '',
    city: '',
    state: '',
    country: 'India',
  });

  useEffect(() => {
    if (user) {
      setForm({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        phone_no: user.phone_no || '',
        gender: user.gender || 'Male',
        dob: user.dob ? String(user.dob).slice(0, 10) : '',
        city: user.city || '',
        state: user.state || '',
        country: user.country || 'India',
      });
    }
  }, [user]);

  if (!user) return null;

  const initials = `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.toUpperCase() || 'KS';
  const todayIso = new Date().toISOString().slice(0, 10);

  function updateField(key, val) {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
  }

  const inputCls = (field) =>
    `w-full rounded-xl border bg-background px-3.5 py-2 text-sm text-foreground focus:outline-none ${
      fieldErrors[field] ? 'border-rose-400 focus:border-rose-500' : 'border-border focus:border-primary'
    }`;

  async function handleSave(e) {
    e.preventDefault();
    setAlert({ type: '', message: '' });
    const errors = validateProfileForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    try {
      await updateProfile({
        ...form,
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        phone_no: form.phone_no.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        country: form.country.trim() || 'India',
      });
      setAlert({ type: 'success', message: 'Profile updated successfully.' });
      setEditing(false);
    } catch (err) {
      setAlert({ type: 'error', message: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {alert.message && (
        <Alert type={alert.type} message={alert.message} onClose={() => setAlert({ type: '', message: '' })} />
      )}

      {/* Profile Header Card */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-xl font-bold text-primary-foreground shadow-sm">
            {initials}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-card-foreground">
                {user.first_name} {user.last_name}
              </h2>
              <StatusBadge status={user.status || 'Active'} />
            </div>
            <p className="text-sm text-muted-foreground">{user.email}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(user.roles || []).map((r) => (
                <span
                  key={r}
                  className="rounded-full border border-amber-200 bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground"
                >
                  {r}
                </span>
              ))}
            </div>
          </div>
        </div>

        <button
          onClick={() => {
            setEditing((prev) => !prev);
            setFieldErrors({});
          }}
          className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-xs hover:opacity-90"
        >
          {editing ? 'Cancel Edit' : 'Edit Profile'}
        </button>
      </div>

      {/* Profile Details / Edit Form */}
      {!editing ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-slate-500">
            Account Information
          </h3>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[
              ['User ID', `#${user.user_id}`],
              ['Full Name', `${user.first_name} ${user.last_name}`],
              ['Email', user.email],
              ['Phone Number', user.phone_no || 'Not provided'],
              ['Gender', user.gender || 'Not specified'],
              ['Date of Birth', user.dob ? new Date(user.dob).toLocaleDateString() : 'Not provided'],
              ['City', user.city || 'Not provided'],
              ['State', user.state || 'Not provided'],
              ['Country', user.country || 'India'],
            ].map(([label, val]) => (
              <div key={label} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                <dt className="text-xs font-medium text-slate-500">{label}</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">{val}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <form noValidate onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-slate-900">Edit Profile</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">First Name *</label>
              <input
                required
                maxLength={100}
                value={form.first_name}
                onChange={(e) => updateField('first_name', e.target.value)}
                className={inputCls('first_name')}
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
                className={inputCls('last_name')}
              />
              <FieldError error={fieldErrors.last_name} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Phone Number</label>
              <input
                type="tel"
                maxLength={20}
                placeholder="e.g. 9876543210"
                value={form.phone_no}
                onChange={(e) => updateField('phone_no', e.target.value)}
                className={inputCls('phone_no')}
              />
              <FieldError error={fieldErrors.phone_no} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Gender</label>
              <select
                value={form.gender}
                onChange={(e) => updateField('gender', e.target.value)}
                className={inputCls('gender')}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Date of Birth</label>
              <input
                type="date"
                max={todayIso}
                value={form.dob}
                onChange={(e) => updateField('dob', e.target.value)}
                className={inputCls('dob')}
              />
              <FieldError error={fieldErrors.dob} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">City</label>
              <input
                maxLength={100}
                value={form.city}
                onChange={(e) => updateField('city', e.target.value)}
                className={inputCls('city')}
              />
              <FieldError error={fieldErrors.city} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">State</label>
              <input
                maxLength={100}
                value={form.state}
                onChange={(e) => updateField('state', e.target.value)}
                className={inputCls('state')}
              />
              <FieldError error={fieldErrors.state} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Country</label>
              <input
                maxLength={100}
                value={form.country}
                onChange={(e) => updateField('country', e.target.value)}
                className={inputCls('country')}
              />
              <FieldError error={fieldErrors.country} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setFieldErrors({});
              }}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

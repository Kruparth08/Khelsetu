import { useEffect, useState } from 'react';
import { FileCheck, Save, UserCheck } from 'lucide-react';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { participantService } from '../../services/participantService';

const SPORT_OPTIONS = ['Athletics', 'Cricket', 'Football', 'Badminton', 'Swimming', 'Cycling'];

export function ParticipantProfilePage() {
  const [bundle, setBundle] = useState(null);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phoneNo: '',
    gender: '',
    dob: '',
    address: '',
    city: '',
    state: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    bloodGroup: '',
    medicalNotes: '',
    preferredCity: '',
    sportsInterests: [],
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  async function load() {
    try {
      const res = await participantService.getProfile();
      setBundle(res.data);
      const u = res.data?.user;
      const pp = res.data?.participantProfile;
      if (u) {
        setForm({
          firstName: u.firstName || '',
          lastName: u.lastName || '',
          phoneNo: u.phoneNo || '',
          gender: u.gender || '',
          dob: u.dob || '',
          address: u.address || '',
          city: u.city || '',
          state: u.state || '',
          emergencyContactName: pp?.emergencyContactName || '',
          emergencyContactPhone: pp?.emergencyContactPhone || '',
          bloodGroup: pp?.bloodGroup || '',
          medicalNotes: pp?.medicalNotes || '',
          preferredCity: pp?.preferredCity || '',
          sportsInterests: pp?.sportsInterests || [],
        });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setMsg({ type: '', text: '' });
    try {
      await participantService.updateProfile({
        ...form,
        gender: form.gender || null,
        dob: form.dob || null,
      });
      setMsg({ type: 'success', text: 'Athlete profile updated.' });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleDocUpload(file) {
    if (!file) return;
    try {
      await participantService.uploadIdDocument(file);
      setMsg({ type: 'success', text: 'Eligibility / ID document uploaded.' });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  function toggleSport(sport) {
    setForm((p) => {
      const has = p.sportsInterests.includes(sport);
      return {
        ...p,
        sportsInterests: has
          ? p.sportsInterests.filter((s) => s !== sport)
          : [...p.sportsInterests, sport],
      };
    });
  }

  const pp = bundle?.participantProfile;
  const setField = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  return (
    <div className="space-y-6">
      <Card
        title="Participant Eligibility & Sports Profile"
        subtitle="Maintain emergency contact, sports preferences, and ID verification documents"
        action={
          <StatusPill
            variant={pp?.verificationStatus === 'Verified' ? 'success' : 'warning'}
            label={`ID: ${pp?.verificationStatus || 'Unverified'}`}
          />
        }
      >
        {msg.text && (
          <div
            className={`mb-4 rounded-lg border px-3 py-2 text-sm ${
              msg.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {msg.text}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">First Name</label>
              <input
                type="text"
                value={form.firstName}
                onChange={setField('firstName')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Last Name</label>
              <input
                type="text"
                value={form.lastName}
                onChange={setField('lastName')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Phone Number</label>
              <input
                type="tel"
                value={form.phoneNo}
                onChange={setField('phoneNo')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Date of Birth</label>
              <input
                type="date"
                value={form.dob}
                onChange={setField('dob')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Gender</label>
              <select
                value={form.gender}
                onChange={setField('gender')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Prefer not to specify</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Preferred Event City</label>
              <input
                type="text"
                value={form.preferredCity}
                onChange={setField('preferredCity')}
                placeholder="Ahmedabad, Pune, Bengaluru..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Address</label>
              <input
                type="text"
                value={form.address}
                onChange={setField('address')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="mb-2 text-xs font-bold text-slate-500 uppercase">
              Emergency Contact &amp; Medical Readiness
            </h3>
            <div className="grid gap-4 sm:grid-cols-3">
              <input
                type="text"
                placeholder="Emergency Contact Name"
                value={form.emergencyContactName}
                onChange={setField('emergencyContactName')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="tel"
                placeholder="Emergency Phone"
                value={form.emergencyContactPhone}
                onChange={setField('emergencyContactPhone')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Blood Group (e.g. O+)"
                value={form.bloodGroup}
                onChange={setField('bloodGroup')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="mb-2 text-xs font-bold text-slate-500 uppercase">Sports Interests</h3>
            <div className="flex flex-wrap gap-2">
              {SPORT_OPTIONS.map((sp) => {
                const active = form.sportsInterests.includes(sp);
                return (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => toggleSport(sp)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                      active
                        ? 'border-sky-500 bg-sky-50 text-sky-800'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {sp}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-50">
              <FileCheck className="h-4 w-4 text-sky-600" />
              Upload ID / Medical Proof (PDF/Image)
              <input
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => handleDocUpload(e.target.files?.[0])}
                className="sr-only"
              />
            </label>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Athlete Profile'}
            </button>
          </div>
        </form>
      </Card>

      <Card
        title="Participation History"
        action={<UserCheck className="h-4 w-4 text-sky-600" />}
      >
        {(bundle?.participationHistory || []).length === 0 ? (
          <p className="text-xs text-slate-500">No participation records yet.</p>
        ) : (
          <div className="space-y-2 text-xs">
            {bundle.participationHistory.map((h) => (
              <div key={h.id} className="flex justify-between rounded-xl bg-slate-50 px-3 py-2">
                <div>
                  <strong>{h.event?.title}</strong> · {h.registrationCode}
                </div>
                <span>
                  {h.status} · {h.attendanceStatus}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

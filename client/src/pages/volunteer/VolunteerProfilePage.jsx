import { useEffect, useState } from 'react';
import { ArrowLeft, Save, Shield, UserCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../../contexts/AuthContext';
import { volunteerService } from '../../services/bibAttendanceService';

const SPORT_OPTIONS = [
  'Athletics',
  'Badminton',
  'Cricket',
  'Football',
  'Cycling',
  'Swimming',
  'Table Tennis',
  'Kabaddi',
];

export function VolunteerProfilePage() {
  const { refreshUser } = useAuth();
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phoneNo: '',
    city: '',
    state: '',
    address: '',
    skills: '',
    experienceSummary: '',
    preferredSports: [],
    preferredRole: '',
    availability: '',
    preferredShifts: '',
    tshirtSize: 'M',
    emergencyContactName: '',
    emergencyContactPhone: '',
    bio: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    volunteerService
      .getProfile()
      .then((res) => {
        const u = res.data?.user;
        const vp = u?.volunteerProfile || {};
        if (!u) return;
        setForm({
          firstName: u.firstName || '',
          lastName: u.lastName || '',
          phoneNo: u.phoneNo || '',
          city: u.city || '',
          state: u.state || '',
          address: u.address || '',
          skills: vp.skills || '',
          experienceSummary: vp.experienceSummary || '',
          preferredSports: Array.isArray(vp.preferredSports) ? vp.preferredSports : [],
          preferredRole: vp.preferredRole || '',
          availability: vp.availability || '',
          preferredShifts: vp.preferredShifts || '',
          tshirtSize: vp.tshirtSize || 'M',
          emergencyContactName: vp.emergencyContactName || '',
          emergencyContactPhone: vp.emergencyContactPhone || '',
          bio: vp.bio || '',
        });
      })
      .catch((err) => setMsg({ type: 'error', text: err.message }))
      .finally(() => setLoading(false));
  }, []);

  function toggleSport(sport) {
    setForm((p) => {
      const exists = p.preferredSports.includes(sport);
      return {
        ...p,
        preferredSports: exists
          ? p.preferredSports.filter((s) => s !== sport)
          : [...p.preferredSports, sport],
      };
    });
  }

  async function saveProfile(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    setSaving(true);
    try {
      await volunteerService.updateProfile({
        ...form,
        phoneNo: form.phoneNo || null,
        emergencyContactPhone: form.emergencyContactPhone || null,
      });
      await refreshUser();
      setMsg({ type: 'success', text: 'Volunteer profile, skills & emergency contacts saved.' });
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Link
        to="/volunteer"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-amber-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Volunteer Dashboard
      </Link>

      <Card
        title="Volunteer Profile & Readiness"
        subtitle="Manage contact details, skills, sports experience, preferred shifts, and emergency contact"
        action={<UserCheck className="h-5 w-5 text-amber-600" />}
      >
        {msg.text && (
          <div
            className={`mb-4 rounded-xl border px-4 py-2.5 text-sm ${
              msg.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {msg.text}
          </div>
        )}

        {loading ? (
          <p className="py-8 text-center text-xs text-slate-500">Loading profile...</p>
        ) : (
          <form onSubmit={saveProfile} className="space-y-5 text-xs">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block font-semibold text-slate-700">First Name</label>
                <input
                  type="text"
                  required
                  value={form.firstName}
                  onChange={(e) => setForm((p) => ({ ...p, firstName: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Last Name</label>
                <input
                  type="text"
                  required
                  value={form.lastName}
                  onChange={(e) => setForm((p) => ({ ...p, lastName: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Phone Number</label>
                <input
                  type="text"
                  value={form.phoneNo}
                  onChange={(e) => setForm((p) => ({ ...p, phoneNo: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">City</label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">State</label>
                <input
                  type="text"
                  value={form.state}
                  onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">T-Shirt Kit Size</label>
                <select
                  value={form.tshirtSize}
                  onChange={(e) => setForm((p) => ({ ...p, tshirtSize: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  {['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-semibold text-slate-700">
                  Skills (comma-separated)
                </label>
                <input
                  type="text"
                  placeholder="QR Scanning, Registration Desk, First Aid, Crowd Control"
                  value={form.skills}
                  onChange={(e) => setForm((p) => ({ ...p, skills: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Preferred Role</label>
                <input
                  type="text"
                  placeholder="Gate Check-In Coordinator"
                  value={form.preferredRole}
                  onChange={(e) => setForm((p) => ({ ...p, preferredRole: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Availability</label>
                <input
                  type="text"
                  placeholder="Weekends, Holidays, Full Tournament Days"
                  value={form.availability}
                  onChange={(e) => setForm((p) => ({ ...p, availability: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700">Preferred Shifts</label>
                <input
                  type="text"
                  placeholder="Morning (05:00 AM - 11:00 AM)"
                  value={form.preferredShifts}
                  onChange={(e) => setForm((p) => ({ ...p, preferredShifts: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700">
                Experience Summary &amp; Prior Events
              </label>
              <textarea
                rows={2}
                value={form.experienceSummary}
                onChange={(e) => setForm((p) => ({ ...p, experienceSummary: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>

            <div>
              <p className="mb-2 font-semibold text-slate-700">Preferred Sports</p>
              <div className="flex flex-wrap gap-2">
                {SPORT_OPTIONS.map((sp) => {
                  const active = form.preferredSports.includes(sp);
                  return (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => toggleSport(sp)}
                      className={`rounded-full px-3 py-1 font-semibold transition ${
                        active
                          ? 'bg-amber-600 text-white'
                          : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {sp}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="mb-3 flex items-center gap-1.5 font-bold text-amber-950">
                <Shield className="h-4 w-4" /> Emergency Contact Information
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-amber-900">Contact Name</label>
                  <input
                    type="text"
                    value={form.emergencyContactName}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, emergencyContactName: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-amber-300 bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium text-amber-900">Contact Phone</label>
                  <input
                    type="text"
                    value={form.emergencyContactPhone}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, emergencyContactPhone: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-amber-300 bg-white px-3 py-2"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Volunteer Profile'}
            </button>
          </form>
        )}
      </Card>
    </div>
  );
}

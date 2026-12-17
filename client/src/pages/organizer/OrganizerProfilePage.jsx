import { useEffect, useState } from 'react';
import { Building2, FileCheck, Save, Upload } from 'lucide-react';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { organizerService } from '../../services/organizerService';

export function OrganizerProfilePage() {
  const [bundle, setBundle] = useState(null);
  const [form, setForm] = useState({
    organizationType: 'Sports Club',
    organizationName: '',
    contactPerson: '',
    contactEmail: '',
    contactPhone: '',
    address: '',
    website: '',
    description: '',
    payoutAccountName: '',
    payoutAccountLast4: '',
    payoutIfsc: '',
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  async function load() {
    try {
      const res = await organizerService.getProfile();
      setBundle(res.data);
      const p = res.data?.profile;
      if (p) {
        setForm({
          organizationType: p.organizationType || 'Sports Club',
          organizationName: p.organizationName || '',
          contactPerson: p.contactPerson || '',
          contactEmail: p.contactEmail || '',
          contactPhone: p.contactPhone || '',
          address: p.address || '',
          website: p.website || '',
          description: p.description || '',
          payoutAccountName: p.payoutAccountName || '',
          payoutAccountLast4: p.payoutAccountLast4 || '',
          payoutIfsc: p.payoutIfsc || '',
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
      await organizerService.updateProfile(form);
      setMsg({ type: 'success', text: 'Organizer profile updated.' });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleLogo(file) {
    if (!file) return;
    try {
      await organizerService.uploadLogo(file);
      setMsg({ type: 'success', text: 'Organization logo uploaded.' });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleDoc(file) {
    if (!file) return;
    try {
      await organizerService.uploadVerificationDoc(file);
      setMsg({ type: 'success', text: 'Verification document uploaded.' });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  const p = bundle?.profile;
  const setField = (k) => (e) => setForm((prev) => ({ ...prev, [k]: e.target.value }));

  return (
    <div className="space-y-6">
      <Card
        title="Organizer Organization Profile"
        subtitle="Configure public organizer identity, verification documents, and payout metadata"
        action={
          <StatusPill
            variant={p?.isApproved ? 'success' : 'warning'}
            label={p?.isApproved ? 'Verified by Admin' : 'Verification Pending'}
          />
        }
      >
        {p?.verificationRemarks && (
          <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
            <strong>Admin Remarks:</strong> {p.verificationRemarks}
          </div>
        )}

        {msg.text && (
          <div
            className={`mb-4 rounded-lg border px-3.5 py-2.5 text-sm ${
              msg.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {msg.text}
          </div>
        )}

        <div className="mb-6 flex flex-wrap items-center gap-6 rounded-xl bg-slate-50 p-4">
          <div className="flex items-center gap-3">
            {p?.logoUrl ? (
              <img src={p.logoUrl} alt={p.organizationName} className="h-14 w-14 rounded-xl border object-cover" />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
                <Building2 className="h-6 w-6" />
              </div>
            )}
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5" />
              Upload Logo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => handleLogo(e.target.files?.[0])}
                className="sr-only"
              />
            </label>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50">
              <FileCheck className="h-3.5 w-3.5 text-emerald-600" />
              Upload Verification Doc (PDF/Image)
              <input
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => handleDoc(e.target.files?.[0])}
                className="sr-only"
              />
            </label>
            {p?.verificationDocUrl && (
              <a
                href={p.verificationDocUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-emerald-700 underline"
              >
                View Uploaded Doc
              </a>
            )}
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Organizer Type
              </label>
              <select
                value={form.organizationType}
                onChange={setField('organizationType')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Individual">Individual Organizer</option>
                <option value="Sports Club">Sports Club / Academy</option>
                <option value="Federation">Association / Federation</option>
                <option value="College / Institution">College / Institution</option>
                <option value="Corporate">Corporate Sports Committee</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Organization Name
              </label>
              <input
                type="text"
                required
                value={form.organizationName}
                onChange={setField('organizationName')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Contact Person</label>
              <input
                type="text"
                value={form.contactPerson}
                onChange={setField('contactPerson')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Public Contact Email</label>
              <input
                type="email"
                value={form.contactEmail}
                onChange={setField('contactEmail')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Contact Phone</label>
              <input
                type="tel"
                value={form.contactPhone}
                onChange={setField('contactPhone')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Website</label>
              <input
                type="url"
                value={form.website}
                onChange={setField('website')}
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
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">About Organization</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={setField('description')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h3 className="mb-3 text-xs font-bold text-slate-500 uppercase">
              Payout Reference (Masked · For Approved Organizers)
            </h3>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">Beneficiary Name</label>
                <input
                  type="text"
                  value={form.payoutAccountName}
                  onChange={setField('payoutAccountName')}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Account Last 4 Digits</label>
                <input
                  type="text"
                  maxLength={4}
                  value={form.payoutAccountLast4}
                  onChange={setField('payoutAccountLast4')}
                  placeholder="1234"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">IFSC Code</label>
                <input
                  type="text"
                  maxLength={11}
                  value={form.payoutIfsc}
                  onChange={setField('payoutIfsc')}
                  placeholder="HDFC0001234"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Organizer Profile'}
          </button>
        </form>
      </Card>
    </div>
  );
}

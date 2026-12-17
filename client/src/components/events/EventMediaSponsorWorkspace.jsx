import { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, Award, History, Image as ImageIcon, Star, Trash2, Upload, X } from 'lucide-react';
import { StatusPill } from '../common/StatusPill';
import { Card } from '../ui/Card';
import { createPhase11And12Api } from '../../services/phase11_12Service';

export function EventMediaSponsorWorkspace({ basePrefix = '/api/organizer', eventId }) {
  const api = useMemo(() => createPhase11And12Api(basePrefix), [basePrefix]);
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState({ type: '', text: '' });

  // 12.1 Sponsor form
  const [sponForm, setSponForm] = useState({
    sponsorId: '',
    tier: 'Gold Partner',
    amount: '',
    agreementUrl: '',
    displayPosition: 0,
    notes: '',
  });
  const [sponsorHistory, setSponsorHistory] = useState(null);

  // 12.2 Gallery forms
  const [albumForm, setAlbumForm] = useState({ title: '', description: '' });
  const [bulkForm, setBulkForm] = useState({
    albumId: '',
    tags: '',
    participantConsentConfirmed: false,
    files: [],
  });

  const load = useCallback(async () => {
    try {
      const res = await api.getMediaSponsorWorkspace(eventId);
      const d = res.data;
      setData(d);
      if (d?.albums?.length > 0 && !bulkForm.albumId) {
        setBulkForm((p) => ({ ...p, albumId: d.albums[0].id }));
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }, [api, eventId, bulkForm.albumId]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveSponsorship(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await api.linkEventSponsor(eventId, {
        sponsorId: Number(sponForm.sponsorId),
        tier: sponForm.tier,
        amount: sponForm.amount ? Number(sponForm.amount) : null,
        agreementUrl: sponForm.agreementUrl || null,
        displayPosition: Number(sponForm.displayPosition || 0),
        notes: sponForm.notes || null,
      });
      setMsg({ type: 'success', text: 'Event sponsorship & agreement saved.' });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleBulkUpload(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    if (!bulkForm.files || bulkForm.files.length === 0) {
      setMsg({ type: 'error', text: 'Select one or more photos to upload.' });
      return;
    }
    try {
      const res = await api.bulkUploadMedia(eventId, bulkForm);
      setBulkForm((p) => ({ ...p, files: [], tags: '' }));
      setMsg({ type: 'success', text: res.message });
      await load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  return (
    <div className="space-y-6">
      {msg.text && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-sm ${
            msg.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg({ type: '', text: '' })} className="text-xs font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* === 12.1 SPONSORS & AGREEMENTS === */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Associate Event Sponsor & Agreement"
          action={<Award className="h-4 w-4 text-emerald-600" />}
        >
          <form onSubmit={saveSponsorship} className="space-y-3 text-xs">
            <select
              required
              value={sponForm.sponsorId}
              onChange={(e) => setSponForm((p) => ({ ...p, sponsorId: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            >
              <option value="">Select Sponsor...</option>
              {(data?.availableSponsors || []).map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.name} ({sp.tier})
                </option>
              ))}
            </select>
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Tier"
                value={sponForm.tier}
                onChange={(e) => setSponForm((p) => ({ ...p, tier: e.target.value }))}
                className="rounded-lg border border-slate-300 px-2.5 py-2"
              />
              <input
                type="number"
                min={0}
                placeholder="Amount (INR)"
                value={sponForm.amount}
                onChange={(e) => setSponForm((p) => ({ ...p, amount: e.target.value }))}
                className="rounded-lg border border-slate-300 px-2.5 py-2"
              />
              <input
                type="number"
                min={0}
                placeholder="Display Order"
                value={sponForm.displayPosition}
                onChange={(e) =>
                  setSponForm((p) => ({ ...p, displayPosition: Number(e.target.value) }))
                }
                className="rounded-lg border border-slate-300 px-2.5 py-2"
              />
            </div>
            <input
              type="text"
              placeholder="Agreement Document URL (/uploads/... or https://...)"
              value={sponForm.agreementUrl}
              onChange={(e) => setSponForm((p) => ({ ...p, agreementUrl: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
            >
              Save Event Sponsorship
            </button>
          </form>
        </Card>

        <Card title={`Associated Sponsors (${data?.eventSponsors?.length || 0})`}>
          {(data?.eventSponsors || []).length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No sponsors linked to this event yet.
            </p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {data.eventSponsors.map((es) => (
                <div
                  key={es.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {es.name} · <span className="text-emerald-700">{es.tier}</span>
                    </p>
                    <p className="text-slate-500">
                      Pos #{es.displayPosition} {es.amount ? `· ₹${es.amount.toLocaleString('en-IN')}` : ''}
                      {es.contactName ? ` · Contact: ${es.contactName}` : ''}
                    </p>
                    {es.agreementUrl && (
                      <p className="text-[11px] text-indigo-700">Agreement: {es.agreementUrl}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      api
                        .getSponsorHistory(es.sponsorId)
                        .then((r) => setSponsorHistory(r.data))
                    }
                    className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 font-semibold text-slate-700"
                  >
                    <History className="h-3 w-3" /> History
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {sponsorHistory && (
        <Card
          title={`Sponsorship History: ${sponsorHistory.sponsor?.name}`}
          subtitle={`Total Committed: ₹${Number(sponsorHistory.totalCommitted || 0).toLocaleString('en-IN')} across ${sponsorHistory.eventsCount} event(s)`}
          action={
            <button type="button" onClick={() => setSponsorHistory(null)} className="p-1">
              <X className="h-4 w-4" />
            </button>
          }
        >
          <div className="space-y-2 text-xs">
            {(sponsorHistory.sponsorships || []).map((sh) => (
              <div key={sh.id} className="flex justify-between rounded bg-slate-50 px-3 py-2">
                <span>
                  <strong>{sh.event?.title}</strong> ({sh.tier})
                </span>
                <span className="font-semibold text-emerald-700">
                  {sh.amount ? `₹${sh.amount.toLocaleString('en-IN')}` : 'In-kind'}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* === 12.2 GALLERY ALBUMS, BULK UPLOAD, CONSENT & RETENTION === */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Event Photo Albums & Consent-Verified Bulk Upload"
          action={<ImageIcon className="h-4 w-4 text-indigo-600" />}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.createAlbum(eventId, albumForm);
              setAlbumForm({ title: '', description: '' });
              await load();
            }}
            className="mb-4 flex gap-2 border-b border-slate-100 pb-4 text-xs"
          >
            <input
              type="text"
              required
              placeholder="New album title (e.g. Race Day Highlights)"
              value={albumForm.title}
              onChange={(e) => setAlbumForm((p) => ({ ...p, title: e.target.value }))}
              className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white"
            >
              Create Album
            </button>
          </form>

          <form onSubmit={handleBulkUpload} className="space-y-3 text-xs">
            <select
              required
              value={bulkForm.albumId}
              onChange={(e) => setBulkForm((p) => ({ ...p, albumId: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            >
              <option value="">Select Event Album...</option>
              {(data?.albums || []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title} ({a.mediaCount} photos)
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Tags (comma-separated: finish-line, podium, marathon)"
              value={bulkForm.tags}
              onChange={(e) => setBulkForm((p) => ({ ...p, tags: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            <label className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-950">
              <input
                type="checkbox"
                checked={bulkForm.participantConsentConfirmed}
                onChange={(e) =>
                  setBulkForm((p) => ({ ...p, participantConsentConfirmed: e.target.checked }))
                }
              />
              <span>
                I confirm participant imagery consent has been obtained under event terms for these
                photos.
              </span>
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) =>
                  setBulkForm((p) => ({ ...p, files: Array.from(e.target.files || []) }))
                }
                className="text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white"
              >
                <Upload className="h-3.5 w-3.5" /> Bulk Upload ({bulkForm.files.length})
              </button>
            </div>
          </form>
        </Card>

        <Card title={`Event Gallery Media (${data?.media?.length || 0})`}>
          {(data?.media || []).length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No gallery media uploaded for this event yet.
            </p>
          ) : (
            <div className="grid max-h-80 gap-3 overflow-y-auto sm:grid-cols-2 text-xs">
              {data.media.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl border p-2.5 space-y-2 ${
                    m.isArchived ? 'border-slate-200 bg-slate-100 opacity-75' : 'border-slate-200 bg-white'
                  }`}
                >
                  <img
                    src={m.imageUrl}
                    alt={m.title || 'Event gallery'}
                    className="h-24 w-full rounded-lg object-cover bg-slate-100"
                  />
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-slate-900 truncate">
                      {m.title || m.albumTitle}
                    </span>
                    <StatusPill
                      variant={m.isArchived ? 'neutral' : m.isPublished ? 'success' : 'warning'}
                      label={m.isArchived ? 'Archived' : m.isPublished ? 'Published' : 'Hidden'}
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {!m.isArchived && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            api
                              .updateMedia(eventId, m.id, { setAsAlbumCover: true })
                              .then(load)
                          }
                          className="inline-flex items-center gap-0.5 rounded border border-slate-300 px-2 py-0.5 text-[10px] font-semibold"
                        >
                          <Star className="h-3 w-3 text-amber-500" /> Cover
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            api
                              .updateMedia(eventId, m.id, { isPublished: !m.isPublished })
                              .then(load)
                          }
                          className="rounded border border-slate-300 px-2 py-0.5 text-[10px] font-semibold"
                        >
                          {m.isPublished ? 'Unpublish' : 'Publish'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            api.updateMedia(eventId, m.id, { isArchived: true }).then(load)
                          }
                          className="inline-flex items-center gap-0.5 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800"
                        >
                          <Archive className="h-3 w-3" /> Archive
                        </button>
                      </>
                    )}
                    {m.isArchived && (
                      <button
                        type="button"
                        onClick={() => api.deleteMedia(eventId, m.id).then(load)}
                        className="inline-flex items-center gap-0.5 rounded bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

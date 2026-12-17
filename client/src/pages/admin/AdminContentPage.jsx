import { useEffect, useState } from 'react';
import { Award, BookOpen, Image as ImageIcon, Upload } from 'lucide-react';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { adminService } from '../../services/adminService';

export function AdminContentPage() {
  const [tab, setTab] = useState('sponsors');
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [sponsors, setSponsors] = useState([]);
  const [events, setEvents] = useState([]);
  const [gallery, setGallery] = useState({ albums: [], media: [] });
  const [blogs, setBlogs] = useState([]);

  const [sponsorForm, setSponsorForm] = useState({
    name: '',
    tier: 'Partner',
    website: '',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    description: '',
  });
  const [assignForm, setAssignForm] = useState({
    eventId: '',
    sponsorId: '',
    tier: 'Gold Partner',
    amount: '',
    agreementUrl: '',
  });
  const [albumForm, setAlbumForm] = useState({ title: '', description: '' });
  const [mediaForm, setMediaForm] = useState({
    albumId: '',
    title: '',
    caption: '',
    imageUrl: '',
    tags: '',
  });
  const [blogForm, setBlogForm] = useState({
    id: null,
    title: '',
    excerpt: '',
    content: '',
    tags: '',
    status: 'Draft',
  });

  async function loadAll() {
    try {
      const [spRes, evRes, galRes, blRes] = await Promise.all([
        adminService.listSponsors(),
        adminService.listEvents({ limit: 50 }),
        adminService.listGallery(),
        adminService.listBlogs(),
      ]);
      setSponsors(spRes.data?.sponsors || []);
      setEvents(evRes.data?.events || []);
      setGallery(galRes.data || { albums: [], media: [] });
      setBlogs(blRes.data?.blogs || []);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function submitSponsor(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await adminService.createSponsor(sponsorForm);
      setSponsorForm({
        name: '',
        tier: 'Partner',
        website: '',
        contactName: '',
        contactEmail: '',
        contactPhone: '',
        description: '',
      });
      setMsg({ type: 'success', text: 'Sponsor created.' });
      await loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function submitAssignSponsor(e) {
    e.preventDefault();
    if (!assignForm.eventId || !assignForm.sponsorId) return;
    setMsg({ type: '', text: '' });
    try {
      await adminService.assignEventSponsor(assignForm.eventId, {
        sponsorId: Number(assignForm.sponsorId),
        tier: assignForm.tier,
        amount: assignForm.amount ? Number(assignForm.amount) : null,
        agreementUrl: assignForm.agreementUrl || undefined,
      });
      setMsg({ type: 'success', text: 'Sponsor linked to event.' });
      await loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function uploadSponsorLogo(sponsorId, file) {
    if (!file) return;
    try {
      await adminService.uploadSponsorLogo(sponsorId, file);
      setMsg({ type: 'success', text: 'Sponsor logo updated.' });
      await loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function submitAlbum(e) {
    e.preventDefault();
    try {
      await adminService.createAlbum(albumForm);
      setAlbumForm({ title: '', description: '' });
      setMsg({ type: 'success', text: 'Photo album created.' });
      await loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function handleMediaFileUpload(file) {
    if (!file) return;
    try {
      const res = await adminService.uploadImageAsset(file, 'gallery');
      setMediaForm((p) => ({ ...p, imageUrl: res.data?.url || '' }));
      setMsg({ type: 'success', text: 'Image uploaded and ready to attach.' });
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function submitMedia(e) {
    e.preventDefault();
    try {
      await adminService.createGalleryMedia({
        albumId: Number(mediaForm.albumId),
        title: mediaForm.title,
        caption: mediaForm.caption,
        imageUrl: mediaForm.imageUrl,
        tags: mediaForm.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        isPublished: true,
      });
      setMediaForm({ albumId: '', title: '', caption: '', imageUrl: '', tags: '' });
      setMsg({ type: 'success', text: 'Gallery media published.' });
      await loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  async function submitBlog(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    const payload = {
      title: blogForm.title,
      excerpt: blogForm.excerpt,
      content: blogForm.content,
      tags: blogForm.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      status: blogForm.status,
    };
    try {
      if (blogForm.id) {
        await adminService.updateBlog(blogForm.id, payload);
        setMsg({ type: 'success', text: 'Blog article updated.' });
      } else {
        await adminService.createBlog(payload);
        setMsg({ type: 'success', text: 'Blog article saved.' });
      }
      setBlogForm({ id: null, title: '', excerpt: '', content: '', tags: '', status: 'Draft' });
      await loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'sponsors', label: 'Sponsors & Partners', icon: Award },
          { key: 'gallery', label: 'Gallery Albums & Media', icon: ImageIcon },
          { key: 'blogs', label: 'Community Blogs', icon: BookOpen },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
                tab === item.key
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {msg.text && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-sm ${
            msg.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      {tab === 'sponsors' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Add Sponsor">
              <form onSubmit={submitSponsor} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Sponsor Name"
                  value={sponsorForm.name}
                  onChange={(e) => setSponsorForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Tier (Title, Gold, Medical...)"
                    value={sponsorForm.tier}
                    onChange={(e) => setSponsorForm((p) => ({ ...p, tier: e.target.value }))}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="url"
                    placeholder="Website https://..."
                    value={sponsorForm.website}
                    onChange={(e) => setSponsorForm((p) => ({ ...p, website: e.target.value }))}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    placeholder="Contact Person"
                    value={sponsorForm.contactName}
                    onChange={(e) => setSponsorForm((p) => ({ ...p, contactName: e.target.value }))}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="email"
                    placeholder="Contact Email"
                    value={sponsorForm.contactEmail}
                    onChange={(e) => setSponsorForm((p) => ({ ...p, contactEmail: e.target.value }))}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Contact Phone"
                    value={sponsorForm.contactPhone}
                    onChange={(e) => setSponsorForm((p) => ({ ...p, contactPhone: e.target.value }))}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Description"
                  value={sponsorForm.description}
                  onChange={(e) => setSponsorForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  Create Sponsor
                </button>
              </form>
            </Card>

            <Card title="Associate Sponsor With Event">
              <form onSubmit={submitAssignSponsor} className="space-y-3">
                <select
                  value={assignForm.eventId}
                  onChange={(e) => setAssignForm((p) => ({ ...p, eventId: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  required
                >
                  <option value="">Select Event...</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
                <select
                  value={assignForm.sponsorId}
                  onChange={(e) => setAssignForm((p) => ({ ...p, sponsorId: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  required
                >
                  <option value="">Select Sponsor...</option>
                  {sponsors.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name}
                    </option>
                  ))}
                </select>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Event Sponsorship Tier"
                    value={assignForm.tier}
                    onChange={(e) => setAssignForm((p) => ({ ...p, tier: e.target.value }))}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Amount (INR)"
                    value={assignForm.amount}
                    onChange={(e) => setAssignForm((p) => ({ ...p, amount: e.target.value }))}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <input
                  type="url"
                  placeholder="Agreement / MOU Document URL (optional)"
                  value={assignForm.agreementUrl}
                  onChange={(e) => setAssignForm((p) => ({ ...p, agreementUrl: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  Link Sponsor to Event
                </button>
              </form>
            </Card>
          </div>

          <Card title={`Configured Sponsors (${sponsors.length})`}>
            <div className="grid gap-4 md:grid-cols-3">
              {sponsors.map((sp) => (
                <div key={sp.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                  {sp.logoUrl && (
                    <img src={sp.logoUrl} alt={sp.name} className="mb-2 h-12 object-contain" />
                  )}
                  <p className="text-sm font-bold text-slate-900">{sp.name}</p>
                  <p className="text-emerald-700">{sp.tier}</p>
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50">
                    <Upload className="h-3 w-3" />
                    Upload Logo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => uploadSponsorLogo(sp.id, e.target.files?.[0])}
                      className="sr-only"
                    />
                  </label>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'gallery' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Create Photo Album">
              <form onSubmit={submitAlbum} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Album Title"
                  value={albumForm.title}
                  onChange={(e) => setAlbumForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <textarea
                  rows={2}
                  placeholder="Album Description"
                  value={albumForm.description}
                  onChange={(e) => setAlbumForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  Create Album
                </button>
              </form>
            </Card>

            <Card title="Add Gallery Media">
              <form onSubmit={submitMedia} className="space-y-3">
                <select
                  required
                  value={mediaForm.albumId}
                  onChange={(e) => setMediaForm((p) => ({ ...p, albumId: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select Album...</option>
                  {gallery.albums.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Image URL or upload file ->"
                    value={mediaForm.imageUrl}
                    onChange={(e) => setMediaForm((p) => ({ ...p, imageUrl: e.target.value }))}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-50">
                    <Upload className="h-3.5 w-3.5" />
                    Upload
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => handleMediaFileUpload(e.target.files?.[0])}
                      className="sr-only"
                    />
                  </label>
                </div>
                <input
                  type="text"
                  placeholder="Title / Caption"
                  value={mediaForm.title}
                  onChange={(e) => setMediaForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  Publish Photo
                </button>
              </form>
            </Card>
          </div>

          <Card title={`Gallery Media Items (${gallery.media.length})`}>
            <div className="grid gap-3 sm:grid-cols-3">
              {gallery.media.map((m) => (
                <div key={m.id} className="overflow-hidden rounded-xl border border-slate-200 text-xs">
                  <img src={m.imageUrl} alt={m.title} className="h-32 w-full object-cover" />
                  <div className="flex items-center justify-between p-2.5">
                    <span className="truncate font-semibold">{m.title || m.albumTitle}</span>
                    <button
                      type="button"
                      onClick={() =>
                        adminService.toggleGalleryMedia(m.id, !m.isPublished).then(loadAll)
                      }
                      className="rounded border border-slate-200 px-2 py-0.5 text-[11px]"
                    >
                      {m.isPublished ? 'Published' : 'Hidden'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'blogs' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title={blogForm.id ? 'Edit Blog Post' : 'Create Blog Post'}>
            <form onSubmit={submitBlog} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Blog Title"
                value={blogForm.title}
                onChange={(e) => setBlogForm((p) => ({ ...p, title: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Excerpt"
                value={blogForm.excerpt}
                onChange={(e) => setBlogForm((p) => ({ ...p, excerpt: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={5}
                required
                placeholder="Article body content..."
                value={blogForm.content}
                onChange={(e) => setBlogForm((p) => ({ ...p, content: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Comma-separated tags"
                  value={blogForm.tags}
                  onChange={(e) => setBlogForm((p) => ({ ...p, tags: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={blogForm.status}
                  onChange={(e) => setBlogForm((p) => ({ ...p, status: e.target.value }))}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="Draft">Draft</option>
                  <option value="Published">Published</option>
                  <option value="Archived">Archived</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  {blogForm.id ? 'Update Article' : 'Save Article'}
                </button>
                {blogForm.id && (
                  <button
                    type="button"
                    onClick={() =>
                      setBlogForm({
                        id: null,
                        title: '',
                        excerpt: '',
                        content: '',
                        tags: '',
                        status: 'Draft',
                      })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </Card>

          <Card title={`All Blog Posts (${blogs.length})`}>
            <div className="space-y-2.5 text-xs">
              {blogs.map((b) => (
                <div
                  key={b.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3"
                >
                  <div>
                    <p className="font-bold text-slate-900">{b.title}</p>
                    <p className="text-slate-500">/{b.slug}</p>
                    <div className="mt-1">
                      <StatusPill
                        variant={
                          b.status === 'Published'
                            ? 'success'
                            : b.status === 'Draft'
                              ? 'warning'
                              : 'neutral'
                        }
                        label={b.status}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setBlogForm({
                        id: b.id,
                        title: b.title,
                        excerpt: b.excerpt || '',
                        content: b.content,
                        tags: (b.tags || []).join(', '),
                        status: b.status,
                      })
                    }
                    className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Edit
                  </button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

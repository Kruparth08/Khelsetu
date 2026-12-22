import { useEffect, useState } from 'react';
import { Image as ImageIcon, Search, ShieldCheck, X } from 'lucide-react';
import { aiService } from '../../services/aiService';
import { publicService } from '../../services/publicService';

export function GalleryPage() {
  const [albums, setAlbums] = useState([]);
  const [media, setMedia] = useState([]);
  const [selectedAlbum, setSelectedAlbum] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [consentMode, setConsentMode] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const cleanQ = searchQuery.trim();
    const request = cleanQ
      ? aiService.findConsentedPhotos({ q: cleanQ })
      : publicService.getGallery({ albumSlug: selectedAlbum });

    request
      .then((res) => {
        if (!active) return;
        if (cleanQ) {
          setConsentMode(true);
          setMedia(res.data?.media || []);
        } else {
          setConsentMode(false);
          setAlbums(res.data?.albums || []);
          setMedia(res.data?.media || []);
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedAlbum, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <ImageIcon className="h-6 w-6 text-emerald-600" />
            Public Event Gallery
          </h1>
          <p className="text-sm text-slate-500">
            Albums and consent-verified event photography across KhelSetu sports events
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Find consent-verified photos by event or tag..."
            aria-label="Search consent-verified gallery photos"
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      {consentMode && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            Privacy-First Photo Finder active: displaying only published photos with verified participant consent.
          </span>
        </div>
      )}

      {albums.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedAlbum('')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
              selectedAlbum === ''
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            All Albums
          </button>
          {albums.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setSelectedAlbum(a.slug)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                selectedAlbum === a.slug
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {a.title} ({a.mediaCount})
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-12 text-center text-sm text-slate-500">Loading media...</p>
      ) : media.length === 0 ? (
        <p className="py-12 text-center text-sm text-slate-500">No published media found.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {media.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightbox(item)}
              className="group overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-xs transition hover:border-emerald-300"
            >
              <img
                src={item.imageUrl}
                alt={item.title || 'Event photo'}
                className="h-48 w-full object-cover transition group-hover:scale-105"
              />
              <div className="p-4">
                <p className="text-sm font-bold text-slate-900">{item.title || item.album?.title}</p>
                {item.caption && <p className="mt-1 text-xs text-slate-600">{item.caption}</p>}
              </div>
            </button>
          ))}
        </div>
      )}

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative max-w-2xl overflow-hidden rounded-2xl bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightbox(null)}
              aria-label="Close preview"
              className="absolute top-3 right-3 rounded-full bg-slate-900/80 p-1.5 text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <img src={lightbox.imageUrl} alt={lightbox.title} className="w-full object-cover" />
            <div className="p-4">
              <p className="font-bold text-slate-900">{lightbox.title}</p>
              {lightbox.caption && <p className="mt-1 text-xs text-slate-600">{lightbox.caption}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Image as ImageIcon, X } from 'lucide-react';
import { publicService } from '../../services/publicService';

export function GalleryPage() {
  const [albums, setAlbums] = useState([]);
  const [media, setMedia] = useState([]);
  const [selectedAlbum, setSelectedAlbum] = useState('');
  const [lightbox, setLightbox] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    publicService
      .getGallery({ albumSlug: selectedAlbum })
      .then((res) => {
        if (active) {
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
  }, [selectedAlbum]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <ImageIcon className="h-6 w-6 text-emerald-600" />
          Public Event Gallery
        </h1>
        <p className="text-sm text-slate-500">
          Albums and published photography across KhelSetu sports events
        </p>
      </div>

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

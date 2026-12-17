import { useEffect, useState } from 'react';
import { Award, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { publicService } from '../../services/publicService';

export function SponsorsPage() {
  const [sponsors, setSponsors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    publicService
      .listSponsors()
      .then((res) => setSponsors(res.data?.sponsors || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <Award className="h-6 w-6 text-emerald-600" />
          Sponsors &amp; Event Partners
        </h1>
        <p className="text-sm text-slate-500">
          Organizations powering equipment, hydration, medical care, and awards across KhelSetu
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-12 text-center text-sm text-slate-500">Loading sponsors...</p>
      ) : sponsors.length === 0 ? (
        <p className="py-12 text-center text-sm text-slate-500">No active sponsors published yet.</p>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {sponsors.map((sp) => (
            <Card key={sp.id} title={sp.name} subtitle={sp.tier}>
              {sp.logoUrl && (
                <img src={sp.logoUrl} alt={sp.name} className="mb-4 h-16 w-auto object-contain" />
              )}
              <p className="text-xs leading-relaxed text-slate-600">{sp.description}</p>
              {sp.events?.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <p className="mb-1.5 text-[11px] font-semibold text-slate-500 uppercase">
                    Partnered Events
                  </p>
                  <ul className="space-y-1 text-xs">
                    {sp.events.map((ev) => (
                      <li key={ev.id}>
                        <Link to={`/events/${ev.slug}`} className="text-emerald-700 hover:underline">
                          {ev.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {sp.website && (
                <a
                  href={sp.website}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-emerald-700"
                >
                  Visit Partner Website
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

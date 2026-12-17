import { useState } from 'react';
import { Calendar, Check, MapPin, Share2, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusPill } from '../common/StatusPill';

const REG_STATUS_VARIANT = {
  Open: 'success',
  'Opening Soon': 'info',
  Full: 'warning',
  Closed: 'neutral',
  Completed: 'neutral',
};

function formatDateRange(startIso, endIso) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const opts = { day: 'numeric', month: 'short', year: 'numeric' };
  const sText = start.toLocaleDateString('en-IN', opts);
  const eText = end.toLocaleDateString('en-IN', opts);
  return sText === eText ? sText : `${sText} – ${eText}`;
}

/**
 * Public catalog event card displaying status, capacity, venue, pricing, and link sharing.
 */
export function EventCard({ event }) {
  const [copied, setCopied] = useState(false);

  async function handleShare(e) {
    e.preventDefault();
    const shareUrl = `${window.location.origin}/events/${event.slug}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  const capacityPercent =
    event.maxCapacity > 0
      ? Math.min(100, Math.round((event.registeredCount / event.maxCapacity) * 100))
      : 0;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
      <Link to={`/events/${event.slug}`} className="relative block h-44 bg-slate-900">
        {event.bannerUrl ? (
          <img
            src={event.bannerUrl}
            alt={event.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm font-semibold text-emerald-200">
            {event.category?.name || 'Sports Event'}
          </div>
        )}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {event.category?.name && (
            <span className="rounded-full bg-slate-950/75 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs">
              {event.category.name}
            </span>
          )}
          {event.isFeatured && (
            <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-slate-950">
              Featured
            </span>
          )}
        </div>
        <div className="absolute top-3 right-3">
          <StatusPill
            variant={REG_STATUS_VARIANT[event.registrationStatus] || 'neutral'}
            label={event.registrationStatus}
          />
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            {event.eventType || event.subcategory?.name || 'Event'} · {event.participationType}
          </span>
          <span className="font-semibold text-emerald-700">
            {event.isFree ? 'Free' : `₹${Number(event.registrationFee).toLocaleString('en-IN')}`}
          </span>
        </div>

        <Link
          to={`/events/${event.slug}`}
          className="line-clamp-2 text-base font-bold text-slate-900 hover:text-emerald-700"
        >
          {event.title}
        </Link>

        {event.shortSummary && (
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
            {event.shortSummary}
          </p>
        )}

        <div className="mt-4 space-y-1.5 text-xs text-slate-600">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>{formatDateRange(event.startDate, event.endDate)}</span>
          </div>
          {event.venue && (
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span className="truncate">
                {event.venue.name}, {event.venue.city}
              </span>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>
              {event.remainingSlots} slots left ({event.registeredCount}/{event.maxCapacity})
            </span>
          </div>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-emerald-600 transition-all"
            style={{ width: `${capacityPercent}%` }}
          />
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <Link
            to={`/events/${event.slug}`}
            className="inline-flex flex-1 items-center justify-center rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            View Details
          </Link>
          <button
            type="button"
            onClick={handleShare}
            title="Copy event link"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import { Modal, StatusBadge } from '../components/UI.jsx';
import { DUMMY_EVENTS, LANDING_CATEGORIES } from '../data/dummyEvents.js';

export default function HomePage({ onNavigateAuth, onGoDashboard, user }) {
  const [liveEvents, setLiveEvents] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [detailEvent, setDetailEvent] = useState(null);

  useEffect(() => {
    apiRequest('/api/events')
      .then((res) => {
        if (Array.isArray(res.data)) {
          setLiveEvents(res.data);
        }
      })
      .catch(() => {
        // Fallback smoothly to dummy events if API is unavailable
      });
  }, []);

  const usingDummy = liveEvents.length === 0;
  const sourceEvents = usingDummy ? DUMMY_EVENTS : liveEvents;

  const filteredEvents = sourceEvents.filter((ev) => {
    const matchesCat =
      selectedCategory === 'All' ||
      (ev.cat_name || '').toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch =
      !searchQuery.trim() ||
      ev.event_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ev.subcat_name || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCity =
      !cityQuery.trim() ||
      (ev.city || '').toLowerCase().includes(cityQuery.toLowerCase());
    return matchesCat && matchesSearch && matchesCity;
  });

  function scrollToSection(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="space-y-12 pb-12">
      {/* Hero Section */}
      <section
        id="home-hero"
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-900 to-orange-600 px-6 py-12 text-white shadow-xl md:px-12 md:py-16"
      >
        <div className="max-w-3xl space-y-4">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-orange-200 backdrop-blur">
            India&apos;s Sports Event Calendar &amp; Management Hub
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
            Every Race, Tournament &amp; Championship Starts Here
          </h1>
          <p className="max-w-2xl text-sm text-indigo-100 sm:text-base">
            Discover verified sports events across India, register in seconds, volunteer on-ground, or host your own tournament with end-to-end schedules, budgets, and digital certificates.
          </p>

          {/* Hero Quick Search Bar */}
          <div className="mt-6 grid grid-cols-1 gap-2.5 rounded-2xl bg-white p-2.5 text-slate-900 shadow-lg sm:grid-cols-4">
            <input
              placeholder="Search marathon, cricket, badminton..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none sm:col-span-2"
            />
            <input
              placeholder="City (e.g. Mumbai, Pune)"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none"
            />
            <button
              onClick={() => scrollToSection('upcoming-events')}
              className="rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-orange-500"
            >
              Find Events
            </button>
          </div>

          {/* Quick Trust Highlights */}
          <div className="flex flex-wrap gap-6 pt-3 text-xs font-semibold text-indigo-100">
            <span>• Instant Bib &amp; Registration</span>
            <span>• Verified Organizers</span>
            <span>• Volunteer Coordination</span>
            <span>• Digital Certificates</span>
          </div>
        </div>
      </section>

      {/* Sports Categories Section */}
      <section id="categories" className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-orange-600">Browse by Sport</p>
            <h2 className="text-2xl font-extrabold text-slate-900">Popular Sports Categories</h2>
          </div>
          {selectedCategory !== 'All' && (
            <button
              onClick={() => setSelectedCategory('All')}
              className="text-xs font-bold text-orange-600 hover:underline"
            >
              Show All Categories
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LANDING_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.name;
            return (
              <button
                key={cat.name}
                onClick={() => {
                  setSelectedCategory(active ? 'All' : cat.name);
                  scrollToSection('upcoming-events');
                }}
                className={`rounded-2xl border p-5 text-left transition ${
                  active
                    ? 'border-orange-500 bg-orange-50 shadow-md'
                    : 'border-slate-200 bg-white shadow-sm hover:border-orange-300 hover:shadow'
                }`}
              >
                <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                  {cat.badge}
                </span>
                <h3 className="mt-3 text-lg font-extrabold text-slate-900">{cat.name}</h3>
                <p className="mt-1 text-xs text-slate-500">{cat.tagline}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Upcoming Sports Events (Live DB or Temporary Dummy Data) */}
      <section id="upcoming-events" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-orange-600">Event Calendar</p>
              {usingDummy && (
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                  Sample Preview Data
                </span>
              )}
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900">Upcoming Sports Events</h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {['All', ...LANDING_CATEGORIES.map((c) => c.name)].map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  selectedCategory === cat
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredEvents.map((ev) => {
            const filledPct = Math.min(
              100,
              Math.round((Number(ev.registered_count || 0) / Math.max(Number(ev.max_participants || 1), 1)) * 100)
            );
            return (
              <div
                key={ev.event_id}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                {ev.banner_url ? (
                  <img src={ev.banner_url} alt={ev.event_name} className="h-36 w-full object-cover" />
                ) : (
                  <div className="flex h-32 items-center justify-between bg-gradient-to-br from-orange-500 to-indigo-800 p-5 text-white">
                    <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wider backdrop-blur">
                      {ev.cat_name} • {ev.subcat_name}
                    </span>
                    <span className="rounded-lg bg-black/25 px-2.5 py-1 text-xs font-bold">
                      {new Date(ev.start_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                    </span>
                  </div>
                )}

                <div className="flex flex-1 flex-col justify-between p-5 space-y-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900">{ev.event_name}</h3>
                      <StatusBadge status={ev.status} />
                    </div>
                    <p className="mt-1 text-xs font-medium text-slate-600">
                      {ev.venue}, {ev.city}, {ev.state}
                    </p>
                    <p className="mt-2 line-clamp-2 text-xs text-slate-500">{ev.description}</p>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-bold text-orange-600">
                        {Number(ev.entry_fee) === 0 ? 'Free Entry' : `₹${ev.entry_fee}`}
                      </span>
                      <span className="text-slate-500">{ev.available_slots} slots left</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-orange-500" style={{ width: `${filledPct}%` }} />
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-xs text-slate-400">
                      {ev.is_demo ? 'Preview Event' : 'Verified Event'}
                    </span>
                    <button
                      onClick={() => setDetailEvent(ev)}
                      className="rounded-xl bg-orange-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-orange-500"
                    >
                      View Details
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="space-y-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-orange-600">Built for Every Role</p>
          <h2 className="text-2xl font-extrabold text-slate-900">How KhelSetu Works</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              role: 'For Participants',
              title: 'Discover & Compete',
              desc: 'Filter events by sport, city, and entry fee. Register online, get your bib number, track results, and download certificates.',
            },
            {
              role: 'For Organizers',
              title: 'Host & Manage Effortlessly',
              desc: 'Submit events for approval, manage participant check-ins, coordinate volunteers, track budgets, and publish official results.',
            },
            {
              role: 'For Volunteers',
              title: 'Join & Support On-Ground',
              desc: 'Browse open events, request to join, view your assigned tasks & schedules, and log attendance seamlessly.',
            },
          ].map((card) => (
            <div key={card.role} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-bold text-orange-600">
                {card.role}
              </span>
              <h3 className="mt-3 text-lg font-bold text-slate-900">{card.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{card.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Organizer CTA Banner */}
      <section
        id="for-organizers"
        className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-orange-200 bg-gradient-to-r from-orange-50 to-indigo-50 p-8 md:flex-row"
      >
        <div className="max-w-xl">
          <h3 className="text-xl font-extrabold text-slate-900">Ready to Host Your Next Sports Event?</h3>
          <p className="mt-1 text-sm text-slate-600">
            Create an Organizer account to list your marathon, cricket cup, or badminton tournament on KhelSetu.
          </p>
        </div>
        {user ? (
          <button
            onClick={onGoDashboard}
            className="rounded-xl bg-indigo-700 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-600"
          >
            Open My Dashboard
          </button>
        ) : (
          <button
            onClick={onNavigateAuth}
            className="rounded-xl bg-orange-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-orange-500"
          >
            Sign In / Register Now
          </button>
        )}
      </section>

      {/* Event Details Modal */}
      <Modal open={Boolean(detailEvent)} title={detailEvent?.event_name || ''} onClose={() => setDetailEvent(null)}>
        {detailEvent && (
          <div className="space-y-4 text-sm">
            <p className="text-slate-700">{detailEvent.description}</p>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
              <p><span className="font-semibold text-slate-900">Category:</span> {detailEvent.cat_name} / {detailEvent.subcat_name}</p>
              <p><span className="font-semibold text-slate-900">Entry Fee:</span> {Number(detailEvent.entry_fee) === 0 ? 'Free' : `₹${detailEvent.entry_fee}`}</p>
              <p><span className="font-semibold text-slate-900">Venue:</span> {detailEvent.venue}, {detailEvent.city}</p>
              <p><span className="font-semibold text-slate-900">Available Slots:</span> {detailEvent.available_slots} / {detailEvent.max_participants}</p>
              <p><span className="font-semibold text-slate-900">Start:</span> {new Date(detailEvent.start_date).toLocaleString()}</p>
              <p><span className="font-semibold text-slate-900">End:</span> {new Date(detailEvent.end_date).toLocaleString()}</p>
            </div>
            {detailEvent.is_demo ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                This is temporary sample preview data. Sign in as an Organizer to create live events and have an Admin approve them!
              </div>
            ) : null}
            <button
              onClick={() => {
                setDetailEvent(null);
                if (user) {
                  onGoDashboard?.();
                } else {
                  onNavigateAuth?.();
                }
              }}
              className="w-full rounded-xl bg-orange-600 py-2.5 text-sm font-bold text-white hover:bg-orange-500"
            >
              {user ? 'Go to Dashboard to Register' : 'Sign In / Register to Participate'}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import { EyeIcon, SearchIcon } from '../components/Icons.jsx';
import { EmptyState, Modal, StatusBadge } from '../components/UI.jsx';
import { DUMMY_EVENTS, LANDING_CATEGORIES } from '../data/dummyEvents.js';
import { subscribeEventsUpdated } from '../utils/eventSync.js';

export default function HomePage({ onNavigateAuth, onGoDashboard, user, dbOnly = false, externalSearch = '' }) {
  const [liveEvents, setLiveEvents] = useState([]);
  const [liveCategories, setLiveCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [detailEvent, setDetailEvent] = useState(null);

  function loadPublicData() {
    apiRequest('/api/events')
      .then((res) => {
        if (Array.isArray(res.data)) {
          setLiveEvents(res.data);
        }
      })
      .catch(() => {
        // Fallback smoothly to dummy events if API is unavailable (when dbOnly is off)
      });

    apiRequest('/api/event-categories')
      .then((res) => {
        if (Array.isArray(res.data)) {
          setLiveCategories(res.data);
        }
      })
      .catch(() => {});
  }

  useEffect(() => {
    loadPublicData();
    return subscribeEventsUpdated(loadPublicData);
  }, [user]);

  const usingDummy = !dbOnly && liveEvents.length === 0;
  const sourceEvents = dbOnly ? liveEvents : usingDummy ? DUMMY_EVENTS : liveEvents;
  const activeSearch = (searchQuery || externalSearch).trim().toLowerCase();

  const categoryCards = dbOnly
    ? liveCategories.map((c) => ({
        name: c.cat_name,
        tagline:
          c.description ||
          `${(c.subcategories || []).length} subcategor${(c.subcategories || []).length === 1 ? 'y' : 'ies'}`,
        badge: 'Database',
      }))
    : LANDING_CATEGORIES;

  const filteredEvents = sourceEvents.filter((ev) => {
    const matchesCat =
      selectedCategory === 'All' ||
      (ev.cat_name || '').toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch =
      !activeSearch ||
      ev.event_name.toLowerCase().includes(activeSearch) ||
      (ev.subcat_name || '').toLowerCase().includes(activeSearch) ||
      (ev.cat_name || '').toLowerCase().includes(activeSearch);
    const matchesCity =
      !cityQuery.trim() ||
      (ev.city || '').toLowerCase().includes(cityQuery.toLowerCase());
    return matchesCat && matchesSearch && matchesCity;
  });

  function scrollToSection(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="space-y-14 pb-12">
      {/* Bloom-inspired Clean Editorial Hero Section */}
      <section
        id="home-hero"
        className="rounded-3xl border border-border bg-muted/60 px-6 py-12 text-center shadow-sm md:px-12 md:py-16"
      >
        <div className="mx-auto max-w-3xl space-y-4">
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-accent px-3.5 py-1 text-xs font-semibold text-accent-foreground">
            India&apos;s Sports Event Calendar &amp; Management Hub
          </span>
          <h1 className="text-4xl font-semibold tracking-tight text-primary text-balance lg:leading-[1.1] xl:text-5xl xl:tracking-tighter">
            Step Into Competition
          </h1>
          <p className="mx-auto max-w-2xl text-base text-foreground/80 text-balance sm:text-lg">
            Discover verified marathons, cricket cups, and championships across India — instant registration, volunteer coordination, and digital certificates.
          </p>

          {/* Pill Search Bar */}
          <div className="mx-auto mt-6 grid max-w-2xl grid-cols-1 gap-2 rounded-2xl border border-border bg-card p-2 shadow-md sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <SearchIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                placeholder="Search marathon, cricket, badminton..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-3 text-sm text-foreground placeholder-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>
            <input
              placeholder="City (e.g. Mumbai)"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              className="rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder-muted-foreground focus:border-primary focus:outline-none"
            />
            <button
              onClick={() => scrollToSection('upcoming-events')}
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-xs transition hover:opacity-90"
            >
              Find Events
            </button>
          </div>

          <div className="flex flex-wrap justify-center gap-6 pt-3 text-xs font-medium text-muted-foreground">
            <span>• Instant Bib &amp; Registration</span>
            <span>• Verified Organizers</span>
            <span>• Volunteer Coordination</span>
            <span>• Digital Certificates</span>
          </div>
        </div>
      </section>

      {/* Sports Categories Section */}
      <section id="categories" className="space-y-5">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent-foreground">Browse by Sport</p>
            <h2 className="text-2xl font-bold text-foreground">Popular Sports Categories</h2>
          </div>
          {selectedCategory !== 'All' && (
            <button
              onClick={() => setSelectedCategory('All')}
              className="text-xs font-semibold text-accent-foreground hover:underline"
            >
              Show All Categories
            </button>
          )}
        </div>

        {categoryCards.length === 0 ? (
          <EmptyState
            title="No categories in database"
            description="Add sports categories from the Admin dashboard."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {categoryCards.map((cat) => {
              const active = selectedCategory === cat.name;
              return (
                <button
                  key={cat.name}
                  onClick={() => {
                    setSelectedCategory(active ? 'All' : cat.name);
                    scrollToSection('upcoming-events');
                  }}
                  className={`rounded-2xl border p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${
                    active
                      ? 'border-primary bg-accent shadow-md'
                      : 'border-border bg-card shadow-sm'
                  }`}
                >
                  <span className="inline-block rounded-full border border-amber-200 bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-accent-foreground">
                    {cat.badge}
                  </span>
                  <h3 className="mt-3 text-lg font-semibold text-card-foreground">{cat.name}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">{cat.tagline}</p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Upcoming Sports Events (Bloom Card Grid) */}
      <section id="upcoming-events" className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent-foreground">Event Calendar</p>
              {usingDummy && (
                <span className="rounded-full border border-amber-200 bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-accent-foreground">
                  Sample Preview Data
                </span>
              )}
              {dbOnly && (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Live Database Only
                </span>
              )}
            </div>
            <h2 className="text-2xl font-bold text-foreground">Upcoming Sports Events</h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {['All', ...categoryCards.map((c) => c.name)].map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  selectedCategory === cat
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'border border-border bg-card text-foreground/80 hover:bg-muted'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {filteredEvents.length === 0 ? (
          <EmptyState
            title={dbOnly ? 'No approved events in database' : 'No matching events'}
            description={
              dbOnly && liveEvents.length === 0
                ? 'No approved sports events exist in PostgreSQL yet. Sign in as an Organizer to submit one, or turn off DB Only to view sample events.'
                : 'Try adjusting your search or category filter.'
            }
          />
        ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredEvents.map((ev) => {
            const filledPct = Math.min(
              100,
              Math.round((Number(ev.registered_count || 0) / Math.max(Number(ev.max_participants || 1), 1)) * 100)
            );
            return (
              <div
                key={ev.event_id}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="relative overflow-hidden bg-muted">
                  {ev.banner_url ? (
                    <img
                      src={ev.banner_url}
                      alt={ev.event_name}
                      className="h-44 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-44 flex-col justify-between bg-gradient-to-br from-amber-50 via-muted to-amber-100/70 p-5">
                      <div className="flex items-center justify-between">
                        <span className="rounded-full border border-amber-200 bg-white/90 px-3 py-1 text-xs font-semibold text-accent-foreground shadow-2xs">
                          {ev.cat_name} • {ev.subcat_name}
                        </span>
                        <span className="rounded-lg bg-foreground px-2.5 py-1 text-xs font-semibold text-background">
                          {new Date(ev.start_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-muted-foreground">
                        {ev.city}, {ev.state}
                      </p>
                    </div>
                  )}

                  <div className="absolute inset-0 flex items-center justify-center bg-background/60 opacity-0 backdrop-blur-[1px] transition-opacity duration-300 group-hover:opacity-100">
                    <button
                      onClick={() => setDetailEvent(ev)}
                      className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-md transition hover:opacity-95"
                    >
                      <EyeIcon className="h-4 w-4" />
                      Quick View
                    </button>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between space-y-3 p-5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-card-foreground transition-colors group-hover:text-accent-foreground">
                        {ev.event_name}
                      </h3>
                      <StatusBadge status={ev.status} />
                    </div>
                    <p className="mt-1 text-xs font-medium text-muted-foreground">
                      {ev.venue}, {ev.city}
                    </p>
                    <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{ev.description}</p>
                  </div>

                  <div>
                    <div className="mb-1.5 flex justify-between text-xs">
                      <span className="text-base font-bold text-foreground">
                        {Number(ev.entry_fee) === 0 ? 'Free Entry' : `₹${ev.entry_fee}`}
                      </span>
                      <span className="text-muted-foreground">{ev.available_slots} slots left</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${filledPct}%` }} />
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-border pt-3">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{ev.is_demo ? 'Preview Event' : 'Verified Event'}</span>
                      <span>{new Date(ev.start_date).toLocaleDateString()}</span>
                    </div>
                    <button
                      onClick={() => setDetailEvent(ev)}
                      className="w-full rounded-xl bg-primary py-2.5 text-xs font-semibold text-primary-foreground transition hover:opacity-90"
                    >
                      View Details
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        )}
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent-foreground">Built for Every Role</p>
          <h2 className="text-2xl font-bold text-foreground">How KhelSetu Works</h2>
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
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
            <div key={card.role} className="rounded-2xl border border-border bg-card p-6 shadow-sm transition hover:shadow-md">
              <span className="rounded-full border border-amber-200 bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground">
                {card.role}
              </span>
              <h3 className="mt-3 text-lg font-semibold text-card-foreground">{card.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{card.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Organizer CTA Banner */}
      <section
        id="for-organizers"
        className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-amber-200 bg-accent p-8 md:flex-row"
      >
        <div className="max-w-xl">
          <h3 className="text-xl font-bold text-foreground">Ready to Host Your Next Sports Event?</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Create an Organizer account to list your marathon, cricket cup, or badminton tournament on KhelSetu.
          </p>
        </div>
        {user ? (
          <button
            onClick={onGoDashboard}
            className="rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
          >
            Open My Dashboard
          </button>
        ) : (
          <button
            onClick={onNavigateAuth}
            className="rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
          >
            Sign In / Register Now
          </button>
        )}
      </section>

      {/* Event Details Modal */}
      <Modal open={Boolean(detailEvent)} title={detailEvent?.event_name || ''} onClose={() => setDetailEvent(null)}>
        {detailEvent && (
          <div className="space-y-4 text-sm">
            <p className="text-foreground/80">{detailEvent.description}</p>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-muted p-4 text-xs text-foreground/80">
              <p><span className="font-semibold text-foreground">Category:</span> {detailEvent.cat_name} / {detailEvent.subcat_name}</p>
              <p><span className="font-semibold text-foreground">Entry Fee:</span> {Number(detailEvent.entry_fee) === 0 ? 'Free' : `₹${detailEvent.entry_fee}`}</p>
              <p><span className="font-semibold text-foreground">Venue:</span> {detailEvent.venue}, {detailEvent.city}</p>
              <p><span className="font-semibold text-foreground">Available Slots:</span> {detailEvent.available_slots} / {detailEvent.max_participants}</p>
              <p><span className="font-semibold text-foreground">Start:</span> {new Date(detailEvent.start_date).toLocaleString()}</p>
              <p><span className="font-semibold text-foreground">End:</span> {new Date(detailEvent.end_date).toLocaleString()}</p>
            </div>
            {detailEvent.is_demo ? (
              <div className="rounded-xl border border-amber-200 bg-accent p-3 text-xs text-accent-foreground">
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
              className="w-full rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
            >
              {user ? 'Go to Dashboard to Register' : 'Sign In / Register to Participate'}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}

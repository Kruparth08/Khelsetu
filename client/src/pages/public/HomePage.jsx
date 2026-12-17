import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  CalendarCheck,
  Compass,
  Image as ImageIcon,
  Search,
  Sparkles,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { EventCard } from '../../components/events/EventCard';
import { publicService } from '../../services/publicService';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Discover Verified Events',
    desc: 'Browse marathons, cricket leagues, football turf tournaments, and badminton championships with real-time slot visibility.',
  },
  {
    step: '02',
    title: 'Register Individually or as a Team',
    desc: 'Create an athlete account, review eligibility & rules, and complete free or paid entry with instant confirmation.',
  },
  {
    step: '03',
    title: 'Play With Structured Operations',
    desc: 'Organizers, volunteers, and venues align schedules, check-ins, safety guidelines, and post-event highlights in one place.',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    publicService
      .getHome()
      .then((res) => {
        if (active) setData(res.data || null);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load public catalog yet.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function handleHeroSearch(e) {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/events?search=${encodeURIComponent(q)}` : '/events');
  }

  const stats = data?.stats;

  return (
    <div className="space-y-12">
      {/* 1. Hero Section with Event Discovery CTA */}
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 px-6 py-12 text-white shadow-sm sm:px-10 sm:py-16">
        <div className="mx-auto max-w-4xl space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold text-emerald-200 backdrop-blur-xs">
            <Sparkles className="h-3.5 w-3.5" />
            Verified Sports Events Across India
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
            Discover, Compete &amp; Organize Sports Events Seamlessly
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-emerald-100/90 sm:text-base">
            From sunrise half marathons to floodlit cricket and football tournaments — explore
            approved events, transparent venues, live slot counts, and verified organizers without
            needing an account first.
          </p>

          <form
            onSubmit={handleHeroSearch}
            className="flex flex-col gap-2 rounded-2xl bg-white/10 p-2 backdrop-blur-sm sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-emerald-200" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search marathons, T20 cricket, 7-a-side football..."
                className="w-full rounded-xl bg-white/10 py-2.5 pr-3 pl-10 text-sm text-white placeholder:text-emerald-200/80 focus:bg-white/15 focus:outline-hidden"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
            >
              Explore Events
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="flex flex-wrap gap-3 pt-1 text-xs font-semibold">
            <Link
              to="/events?pricing=free"
              className="rounded-lg border border-white/20 px-3 py-1.5 text-emerald-100 hover:bg-white/10"
            >
              Free Community Events
            </Link>
            <Link
              to="/register"
              className="rounded-lg border border-white/20 px-3 py-1.5 text-emerald-100 hover:bg-white/10"
            >
              Join as Organizer or Volunteer
            </Link>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Public database feed unavailable ({error}). Connect PostgreSQL and run{' '}
          <code className="font-mono text-xs">npm run prisma:migrate &amp;&amp; npm run prisma:seed</code>{' '}
          to populate live events.
        </div>
      )}

      {/* 2. Platform Statistics (real DB aggregates only) */}
      <section aria-label="Platform statistics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Published Events', value: stats?.publishedEvents ?? 0, icon: CalendarCheck },
          { label: 'Upcoming Tournaments', value: stats?.upcomingEvents ?? 0, icon: Trophy },
          {
            label: 'Total Registered Entries',
            value: stats ? stats.totalParticipants.toLocaleString('en-IN') : 0,
            icon: Users,
          },
          { label: 'Active Sport Categories', value: stats?.activeCategories ?? 0, icon: Compass },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>{stat.label}</span>
                <Icon className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {loading ? '—' : stat.value}
              </p>
            </div>
          );
        })}
      </section>

      {/* 3. Sports Categories & Subcategories */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Browse by Sport Category</h2>
            <p className="text-sm text-slate-500">
              Jump directly into published events across our active sports disciplines
            </p>
          </div>
          <Link
            to="/events"
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            All Categories →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(data?.categories || []).map((cat) => (
            <Link
              key={cat.id}
              to={`/events?categoryId=${cat.id}`}
              className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-emerald-300 hover:shadow-sm"
            >
              <div className="h-28 bg-slate-900">
                {cat.imageUrl && (
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="h-full w-full object-cover opacity-90 transition group-hover:scale-105"
                  />
                )}
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900">{cat.name}</h3>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                    {cat.eventCount} events
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{cat.description}</p>
                {cat.subcategories?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {cat.subcategories.slice(0, 3).map((sub) => (
                      <span
                        key={sub.id}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600"
                      >
                        {sub.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Featured & Upcoming Events */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Featured &amp; Upcoming Events</h2>
            <p className="text-sm text-slate-500">
              Admin-approved, open competitions ready for individual and team entries
            </p>
          </div>
          <Link
            to="/events"
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            View All Events →
          </Link>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading upcoming events...</p>
        ) : (data?.featuredEvents || []).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No upcoming published events available yet.
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {data.featuredEvents.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        )}
      </section>

      {/* 5. How KhelSetu Works */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="mb-6">
          <h2 className="text-xl font-bold text-slate-900">How KhelSetu Works</h2>
          <p className="text-sm text-slate-500">
            Built for transparent event governance across athletes, organizers, and volunteers
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {HOW_IT_WORKS.map((item) => (
            <div key={item.step} className="space-y-2 rounded-2xl bg-slate-50 p-5">
              <span className="inline-block font-mono text-xs font-bold text-emerald-700">
                STEP {item.step}
              </span>
              <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
              <p className="text-xs leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Past Event Highlights & Gallery Preview */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Past Highlights &amp; Photo Gallery
            </h2>
            <p className="text-sm text-slate-500">
              Completed championships and snapshots from KhelSetu grounds
            </p>
          </div>
          <Link
            to="/gallery"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Full Gallery →
          </Link>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {(data?.pastHighlights || []).slice(0, 1).map((ev) => (
            <div key={ev.id}>
              <EventCard event={ev} />
            </div>
          ))}
          <div className="grid gap-3 sm:grid-cols-3 lg:col-span-2">
            {(data?.galleryPreview || []).slice(0, 6).map((item) => (
              <Link
                key={item.id}
                to="/gallery"
                className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900"
              >
                <img
                  src={item.imageUrl}
                  alt={item.title || 'Event gallery media'}
                  className="h-36 w-full object-cover opacity-90 transition group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 to-transparent p-2.5 text-white">
                  <p className="truncate text-xs font-semibold">{item.title || item.albumTitle}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Sponsors & Partners */}
      {(data?.sponsors || []).length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Sponsors &amp; Partners</h2>
              <p className="text-sm text-slate-500">
                Supporting hydration, gear, medical safety, and community awards
              </p>
            </div>
            <Link to="/sponsors" className="text-xs font-semibold text-emerald-700 hover:underline">
              All Partners →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {data.sponsors.map((sp) => (
              <Link
                key={sp.id}
                to="/sponsors"
                className="flex flex-col items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-emerald-300"
              >
                {sp.logoUrl && (
                  <img src={sp.logoUrl} alt={sp.name} className="h-14 w-auto object-contain" />
                )}
                <div>
                  <span className="text-[11px] font-semibold text-emerald-700 uppercase">
                    {sp.tier}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{sp.name}</h3>
                  <p className="mt-1 text-xs text-slate-500">{sp.description}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 8. Latest Published Blogs */}
      {(data?.latestBlogs || []).length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Latest Community Articles</h2>
              <p className="text-sm text-slate-500">
                Preparation checklists, safety guidance, and tournament organizer playbooks
              </p>
            </div>
            <Link to="/blogs" className="text-xs font-semibold text-emerald-700 hover:underline">
              Read All Articles →
            </Link>
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {data.latestBlogs.map((post) => (
              <Link
                key={post.id}
                to={`/blogs/${post.slug}`}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-emerald-300"
              >
                {post.featuredImageUrl && (
                  <img
                    src={post.featuredImageUrl}
                    alt={post.title}
                    className="h-36 w-full object-cover"
                  />
                )}
                <div className="flex flex-1 flex-col p-5">
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {post.tags?.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{post.title}</h3>
                  <p className="mt-1.5 line-clamp-2 flex-1 text-xs text-slate-600">
                    {post.excerpt}
                  </p>
                  <p className="mt-3 text-[11px] font-medium text-slate-400">
                    By {post.authorName}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 9. Verified Feedback / Testimonials */}
      {(data?.testimonials || []).length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Athlete &amp; Volunteer Voices</h2>
            <p className="text-sm text-slate-500">Approved public feedback from past events</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {data.testimonials.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div>
                  <div className="mb-2 flex items-center gap-0.5 text-amber-500">
                    {Array.from({ length: Math.min(5, Math.max(1, item.rating)) }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm leading-relaxed text-slate-700">“{item.comment}”</p>
                </div>
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <p className="text-xs font-bold text-slate-900">{item.authorName}</p>
                  <p className="text-[11px] text-slate-500">{item.authorRoleLabel}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 10. Organizer Call-to-Action */}
      <section className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6 sm:p-10">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 uppercase">
              <Award className="h-4 w-4" />
              For Sports Clubs &amp; Associations
            </div>
            <h2 className="text-2xl font-bold text-slate-900">
              Planning a Marathon, League, or Inter-Club Cup?
            </h2>
            <p className="text-sm text-slate-600">
              Register as an Organizer to manage event approvals, venue schedules, volunteer
              rosters, digital passes, and transparent event budgets.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/register"
              className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Become an Organizer
            </Link>
            <Link
              to="/contact"
              className="rounded-xl border border-emerald-300 bg-white px-5 py-3 text-sm font-semibold text-emerald-900 hover:bg-emerald-100/50"
            >
              Talk to Our Team
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

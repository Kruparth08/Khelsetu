import { useCallback, useEffect, useState } from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { EventCard } from '../../components/events/EventCard';
import { publicService } from '../../services/publicService';

const INITIAL_FILTERS = {
  search: '',
  categoryId: '',
  subcategoryId: '',
  city: '',
  dateFrom: '',
  dateTo: '',
  pricing: 'all',
  eventType: '',
  participationType: '',
  eligibility: '',
  executionStatus: 'all',
  sort: 'upcoming',
  page: 1,
};

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState(() => ({
    ...INITIAL_FILTERS,
    search: searchParams.get('search') || '',
    categoryId: searchParams.get('categoryId') || '',
    pricing: searchParams.get('pricing') || 'all',
  }));

  const [categories, setCategories] = useState([]);
  const [facets, setFacets] = useState({ cities: [], eventTypes: [] });
  const [events, setEvents] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    publicService
      .getCategories()
      .then((res) => setCategories(res.data?.categories || []))
      .catch(() => {});
  }, []);

  const fetchEvents = useCallback(async (activeFilters) => {
    setLoading(true);
    setError('');
    try {
      const res = await publicService.listEvents({
        ...activeFilters,
        limit: 9,
      });
      setEvents(res.data?.events || []);
      setFacets(res.data?.facets || { cities: [], eventTypes: [] });
      setMeta(res.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || 'Failed to load published events');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents(filters);
  }, [filters, fetchEvents]);

  const selectedCategory = categories.find((c) => c.id === filters.categoryId);
  const subcategories = selectedCategory?.subcategories || [];

  function updateFilter(key, value) {
    setFilters((prev) => {
      const next = {
        ...prev,
        [key]: value,
        page: key === 'page' ? value : 1,
        ...(key === 'categoryId' ? { subcategoryId: '' } : {}),
      };
      return next;
    });
  }

  function resetFilters() {
    setSearchParams({});
    setFilters(INITIAL_FILTERS);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Explore Sports Events</h1>
          <p className="text-sm text-slate-500">
            Search, filter, and compare approved sports events across India
          </p>
        </div>
        <span className="text-xs font-medium text-slate-500">
          {meta.total} {meta.total === 1 ? 'event' : 'events'} matched
        </span>
      </div>

      {/* Filter Bar covering all Section 3.2 criteria */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-700 uppercase">
            <Filter className="h-3.5 w-3.5 text-emerald-600" />
            Search &amp; Filters
          </span>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset All
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by event name, keyword, or format..."
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm"
            />
          </div>

          <select
            value={filters.categoryId}
            onChange={(e) => updateFilter('categoryId', e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Sports Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={filters.subcategoryId}
            disabled={!subcategories.length}
            onChange={(e) => updateFilter('subcategoryId', e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-50"
          >
            <option value="">All Subcategories</option>
            {subcategories.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={filters.city}
            onChange={(e) => updateFilter('city', e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Cities</option>
            {facets.cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={filters.pricing}
            onChange={(e) => updateFilter('pricing', e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">Free &amp; Paid</option>
            <option value="free">Free Only</option>
            <option value="paid">Paid Only</option>
          </select>

          <select
            value={filters.participationType}
            onChange={(e) => updateFilter('participationType', e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Individual &amp; Team</option>
            <option value="Individual">Individual</option>
            <option value="Team">Team</option>
            <option value="Both">Both</option>
          </select>

          <select
            value={filters.eventType}
            onChange={(e) => updateFilter('eventType', e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Event Types</option>
            {facets.eventTypes.map((et) => (
              <option key={et} value={et}>
                {et}
              </option>
            ))}
          </select>

          <div>
            <input
              type="date"
              aria-label="Date from"
              value={filters.dateFrom}
              onChange={(e) => updateFilter('dateFrom', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <input
              type="date"
              aria-label="Date to"
              value={filters.dateTo}
              onChange={(e) => updateFilter('dateTo', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <input
            type="text"
            placeholder="Eligibility (e.g. 18+, U-19, Open)"
            value={filters.eligibility}
            onChange={(e) => updateFilter('eligibility', e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />

          <select
            value={filters.sort}
            onChange={(e) => updateFilter('sort', e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
          >
            <option value="upcoming">Sort: Upcoming Date</option>
            <option value="recent">Sort: Recently Published</option>
          </select>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-12 text-center text-sm text-slate-500">Searching events...</p>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            No published events matched your current filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-3 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => (
            <EventCard key={ev.id} event={ev} />
          ))}
        </div>
      )}

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-sm text-slate-600">
          <span>
            Page {meta.page} of {meta.totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={filters.page <= 1}
              onClick={() => updateFilter('page', filters.page - 1)}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={filters.page >= meta.totalPages}
              onClick={() => updateFilter('page', filters.page + 1)}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

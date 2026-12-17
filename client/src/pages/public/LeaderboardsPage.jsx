import { useCallback, useEffect, useState } from 'react';
import { Award, Medal, Search, ShieldCheck, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { publicPhase11Service } from '../../services/phase11_12Service';

export function LeaderboardsPage() {
  const [data, setData] = useState(null);
  const [filters, setFilters] = useState({ eventId: '', sport: '', division: '' });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await publicPhase11Service.getLeaderboards(filters);
      setData(res.data || null);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const rows = data?.leaderboard || [];
  const medalTable = data?.medalTable || [];
  const teamStandings = data?.teamStandings || [];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Trophy className="h-6 w-6 text-amber-500" />
            Official Leaderboards &amp; Medal Standings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Published rankings, category podium results, medal counts, and tournament points tables
          </p>
        </div>
        <Link
          to="/certificates/verify"
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
        >
          <ShieldCheck className="h-4 w-4" /> Verify a Certificate
        </Link>
      </div>

      {/* Filters */}
      <Card>
        <div className="grid gap-3 sm:grid-cols-4 text-xs">
          <select
            value={filters.eventId}
            onChange={(e) => setFilters((p) => ({ ...p, eventId: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2"
          >
            <option value="">All Published Events</option>
            {(data?.events || []).map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>
          <select
            value={filters.sport}
            onChange={(e) => setFilters((p) => ({ ...p, sport: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2"
          >
            <option value="">All Sports / Categories</option>
            {(data?.categories || []).map((cat) => (
              <option key={cat.id} value={cat.name}>
                {cat.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Filter Division (e.g. Open, U-19)..."
            value={filters.division}
            onChange={(e) => setFilters((p) => ({ ...p, division: e.target.value }))}
            className="rounded-lg border border-slate-300 px-3 py-2"
          />
          <button
            type="button"
            onClick={() => setFilters({ eventId: '', sport: '', division: '' })}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Search className="h-3.5 w-3.5" /> Reset Filters
          </button>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card title="Published Rankings Leaderboard">
            {loading ? (
              <p className="py-6 text-center text-xs text-slate-500">Loading leaderboard...</p>
            ) : rows.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No published results match the selected filters yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 font-semibold text-slate-500 uppercase">
                      <th className="py-2 pr-3">Rank</th>
                      <th className="py-2 pr-3">Athlete / Team</th>
                      <th className="py-2 pr-3">Event &amp; Sport</th>
                      <th className="py-2 pr-3">Score / Time</th>
                      <th className="py-2">Medal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 pr-3 font-bold text-slate-900">
                          {r.rank ? `#${r.rank}` : '—'}
                        </td>
                        <td className="py-2.5 pr-3">
                          <p className="font-semibold text-slate-900">{r.competitorLabel}</p>
                          {(r.categoryLabel || r.divisionLabel) && (
                            <p className="text-[11px] text-slate-500">
                              {[r.categoryLabel, r.divisionLabel].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 pr-3">
                          <Link
                            to={`/events/${r.eventSlug}`}
                            className="font-medium text-emerald-700 hover:underline"
                          >
                            {r.eventTitle}
                          </Link>
                          <p className="text-[11px] text-slate-500">{r.sport}</p>
                        </td>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-slate-800">
                          {r.scoreOrTime || '—'}
                        </td>
                        <td className="py-2.5">
                          {r.medal ? (
                            <StatusPill
                              variant={r.medal === 'Gold' ? 'warning' : 'success'}
                              label={r.medal}
                            />
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Medal Tally" action={<Medal className="h-4 w-4 text-amber-500" />}>
            {medalTable.length === 0 ? (
              <p className="text-xs text-slate-500">No medals tallied yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 font-semibold text-slate-500 uppercase">
                      <th className="py-1.5 pr-2">Competitor</th>
                      <th className="py-1.5 pr-2">G</th>
                      <th className="py-1.5 pr-2">S</th>
                      <th className="py-1.5">B</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {medalTable.map((m) => (
                      <tr key={m.competitor}>
                        <td className="py-2 pr-2 font-semibold text-slate-900">{m.competitor}</td>
                        <td className="py-2 pr-2 font-bold text-amber-600">{m.gold}</td>
                        <td className="py-2 pr-2 font-bold text-slate-600">{m.silver}</td>
                        <td className="py-2 font-bold text-orange-700">{m.bronze}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {teamStandings.length > 0 && (
            <Card title="Event Team Points Table" action={<Award className="h-4 w-4 text-indigo-600" />}>
              <div className="space-y-2 text-xs">
                {teamStandings.map((t, i) => (
                  <div
                    key={`${t.groupName}-${t.competitor}`}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
                  >
                    <span className="font-semibold text-slate-900">
                      {i + 1}. {t.competitor}
                    </span>
                    <span className="font-bold text-emerald-700">{t.points} pts</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import {
  Award,
  Bell,
  Calendar,
  Compass,
  CreditCard,
  Download,
  QrCode,
  ShieldCheck,
  Ticket,
  Trophy,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { aiService } from '../../services/aiService';
import { participantService } from '../../services/participantService';
import { participantPhase11Service } from '../../services/phase11_12Service';

const REG_TONE = {
  Confirmed: 'success',
  Pending: 'warning',
  Waitlisted: 'info',
  Cancelled: 'error',
};

export function ParticipantDashboardPage() {
  const [data, setData] = useState(null);
  const [achievements, setAchievements] = useState(null);
  const [aiRecommendations, setAiRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      participantService.getOverview(),
      participantPhase11Service.getAchievements().catch(() => null),
      aiService.getRecommendations({ limit: 4 }).catch(() => null),
    ])
      .then(([res, achRes, recRes]) => {
        if (active) {
          setData(res.data || null);
          setAchievements(achRes?.data || null);
          setAiRecommendations(recRes?.data?.recommendations || []);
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
  }, []);

  const s = data?.summary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Welcome, {data?.profile?.user?.firstName || 'Athlete'}
          </h1>
          <p className="text-sm text-slate-500">
            Track registrations, QR passes, BIB numbers, certificates, and personalized picks
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            <Compass className="h-4 w-4" />
            Discover Events
          </Link>
          <Link
            to="/participant/teams"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            My Teams
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* 6.2 KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card title="Upcoming Registrations" action={<Ticket className="h-4 w-4 text-sky-600" />}>
          <p className="text-2xl font-bold text-slate-900">
            {loading ? '—' : s.upcomingCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Active upcoming passes</p>
        </Card>
        <Card title="Pending / Failed Payments" action={<CreditCard className="h-4 w-4 text-amber-600" />}>
          <p className="text-2xl font-bold text-slate-900">
            {loading ? '—' : s.pendingPaymentsCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Requires payment completion</p>
        </Card>
        <Card title="Certificates & Results" action={<Award className="h-4 w-4 text-emerald-600" />}>
          <p className="text-2xl font-bold text-slate-900">
            {loading ? '—' : s.certificatesCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {s.resultsCount ?? 0} published result(s)
          </p>
        </Card>
        <Card title="Completed / Cancelled" action={<Calendar className="h-4 w-4 text-slate-600" />}>
          <p className="text-2xl font-bold text-slate-900">
            {loading ? '—' : s.completedCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Historical entries</p>
        </Card>
      </div>

      {/* Upcoming Registered Events */}
      <Card
        title="Upcoming Registered Events & QR Passes"
        subtitle="Open any pass to view QR verification code, receipt, schedules, or cancel/refund options"
      >
        {(data?.upcoming || []).length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            No upcoming registrations yet.{' '}
            <Link to="/events" className="font-semibold text-sky-700 hover:underline">
              Browse upcoming events →
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {data.upcoming.map((reg) => (
              <div key={reg.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">{reg.event?.title}</p>
                    <p className="text-xs text-slate-500">
                      {new Date(reg.event?.startDate).toLocaleDateString('en-IN')} ·{' '}
                      {reg.event?.venue?.city || 'TBD'}
                    </p>
                  </div>
                  <StatusPill variant={REG_TONE[reg.status] || 'neutral'} label={reg.status} />
                </div>

                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-slate-700">
                    {reg.registrationCode}
                  </span>
                  {reg.bibNumber && (
                    <span className="rounded bg-sky-50 px-2 py-0.5 font-semibold text-sky-800">
                      BIB: {reg.bibNumber}
                    </span>
                  )}
                  {reg.qrTokenPreview && (
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 font-mono text-emerald-800">
                      <QrCode className="h-3 w-3" /> QR Ready
                    </span>
                  )}
                </div>

                <div className="mt-4 flex gap-2">
                  <Link
                    to={`/participant/registrations/${reg.id}`}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Manage / View Pass
                  </Link>
                  {reg.event?.slug && (
                    <Link
                      to={`/events/${reg.event.slug}`}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Event Page
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Pending Payments */}
      {(data?.pendingOrFailedPayments || []).length > 0 && (
        <Card title="Action Needed: Pending or Failed Payments">
          <div className="space-y-2.5 text-xs">
            {data.pendingOrFailedPayments.map((reg) => (
              <div
                key={reg.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5"
              >
                <div>
                  <p className="font-bold text-slate-900">{reg.event?.title}</p>
                  <p className="text-slate-600">
                    Order: {reg.latestPayment?.gatewayOrderId} · Amount: ₹
                    {reg.latestPayment?.amount?.toLocaleString('en-IN')} ({reg.latestPayment?.status})
                  </p>
                </div>
                <Link
                  to={`/participant/registrations/${reg.id}`}
                  className="rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
                >
                  Complete Payment
                </Link>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Results, Certificates & Notifications */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Certificates & Achievements"
          action={
            <Link
              to="/leaderboards"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
            >
              <Trophy className="h-3.5 w-3.5" />
              Leaderboards
            </Link>
          }
        >
          {achievements?.summary && (
            <div className="mb-3 grid grid-cols-4 gap-2 text-center text-[11px]">
              <div className="rounded-lg bg-amber-50 p-2">
                <p className="font-bold text-amber-700">{achievements.summary.firstPlaces || 0}</p>
                <p className="text-slate-500">1st Place</p>
              </div>
              <div className="rounded-lg bg-slate-100 p-2">
                <p className="font-bold text-slate-700">{achievements.summary.secondPlaces || 0}</p>
                <p className="text-slate-500">2nd Place</p>
              </div>
              <div className="rounded-lg bg-orange-50 p-2">
                <p className="font-bold text-orange-700">{achievements.summary.thirdPlaces || 0}</p>
                <p className="text-slate-500">3rd Place</p>
              </div>
              <div className="rounded-lg bg-emerald-50 p-2">
                <p className="font-bold text-emerald-700">{achievements.summary.totalCertificates || 0}</p>
                <p className="text-slate-500">Certificates</p>
              </div>
            </div>
          )}

          {(achievements?.personalBests || []).length > 0 && (
            <div className="mb-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 text-xs">
              <p className="mb-1.5 font-bold text-indigo-900">Personal Bests by Category</p>
              <div className="space-y-1">
                {achievements.personalBests.map((pb, idx) => (
                  <p key={`${pb.sport}-${idx}`} className="text-indigo-800">
                    <span className="font-semibold">{pb.sport}</span> ·{' '}
                    {pb.bestRank ? `Best Rank #${pb.bestRank}` : 'Recorded'}
                    {pb.bestScoreOrTime ? ` · ${pb.bestScoreOrTime}` : ''}
                  </p>
                ))}
              </div>
            </div>
          )}

          {(achievements?.certificates || data?.certificates || []).length === 0 &&
          (achievements?.results || data?.results || []).length === 0 ? (
            <p className="py-4 text-xs text-slate-500">
              Completed event results and certificates will appear here.
            </p>
          ) : (
            <div className="space-y-3 text-xs">
              {(achievements?.results || data?.results || []).map((r) => (
                <div key={r.id} className="rounded-xl bg-slate-50 p-3">
                  <p className="font-bold text-slate-900">{r.event?.title}</p>
                  <p className="mt-0.5 text-emerald-700">
                    {r.rank ? `Rank #${r.rank} · ` : ''}
                    {r.medal ? `${r.medal} · ` : ''}
                    {r.scoreOrTime}
                  </p>
                </div>
              ))}
              {(achievements?.certificates || data?.certificates || []).map((c) => (
                <div key={c.id} className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">
                        {c.type} Certificate · {c.event?.title}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-600">
                        Cert No: {c.certificateNo} · Verify Code: {c.verificationCode}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <a
                        href={participantPhase11Service.certificatePdfUrl(c.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        <Download className="h-3 w-3" />
                        Download PDF
                      </a>
                      <Link
                        to={`/certificates/verify?code=${encodeURIComponent(c.verificationCode)}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <ShieldCheck className="h-3 w-3" />
                        Verify
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Recent Event Notifications" action={<Bell className="h-4 w-4 text-sky-600" />}>
          {(data?.notifications || []).length === 0 ? (
            <p className="py-4 text-xs text-slate-500">No announcements for your events yet.</p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {data.notifications.map((n) => (
                <div key={n.id} className="rounded-xl border border-slate-200 p-3">
                  <p className="font-bold text-slate-900">{n.title}</p>
                  <p className="text-[11px] text-sky-700">{n.eventTitle}</p>
                  <p className="mt-1 text-slate-600">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recommendations */}
      {(aiRecommendations.length > 0 || (data?.recommendations || []).length > 0) && (
        <Card
          title="Recommended Events For You"
          subtitle="Rule-matched using your sports interests, registration history, preferred city, and open capacity"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(aiRecommendations.length > 0 ? aiRecommendations : data.recommendations).map((ev) => (
              <Link
                key={ev.id}
                to={`/events/${ev.slug}`}
                className="overflow-hidden rounded-xl border border-slate-200 transition hover:border-sky-300"
              >
                {ev.bannerUrl && (
                  <img src={ev.bannerUrl} alt={ev.title} className="h-24 w-full object-cover" />
                )}
                <div className="p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sky-700">{ev.category}</span>
                    {ev.matchScore ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        {ev.matchScore}% Match
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 line-clamp-2 font-bold text-slate-900">{ev.title}</p>
                  <p className="mt-1 text-slate-500">
                    {ev.isFree ? 'Free' : `₹${ev.registrationFee}`} · {ev.city || ev.venue || 'TBD'}
                  </p>
                  {ev.matchReasons?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {ev.matchReasons.slice(0, 2).map((reason) => (
                        <span
                          key={reason}
                          className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600"
                        >
                          {reason}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

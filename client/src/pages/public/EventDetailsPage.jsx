import { useEffect, useState } from 'react';
import {
  Accessibility,
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  ExternalLink,
  FileText,
  Info,
  Mail,
  MapPin,
  Share2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { StatusPill } from '../../components/common/StatusPill';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../../contexts/AuthContext';
import { participantService } from '../../services/participantService';
import { publicService } from '../../services/publicService';

export function EventDetailsPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, hasRole, primaryRole, user } = useAuth();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [registerNotice, setRegisterNotice] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [myTeams, setMyTeams] = useState([]);
  const [regForm, setRegForm] = useState({
    participationMode: 'Individual',
    teamEntryMode: 'inline',
    teamId: '',
    teamName: '',
    teamCaptain: { fullName: '', email: '', phoneNo: '' },
    teamMembers: [],
    jerseySize: 'M',
    notes: '',
    fieldAnswers: {},
    acceptRules: false,
  });
  const [pendingOrderReg, setPendingOrderReg] = useState(null);
  const [submittingReg, setSubmittingReg] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    publicService
      .getEventDetails(slug)
      .then((res) => {
        if (active) setEvent(res.data?.event || null);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Event not found');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  async function handleShare() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function createEmptyRoster(evObj) {
    const count = Math.max(1, Number(evObj?.minTeamSize ?? evObj?.teamSize ?? 1));
    return Array.from({ length: count }, (_, idx) => ({
      fullName: '',
      email: '',
      phoneNo: '',
      roleLabel: idx === 0 ? 'Captain / Player' : 'Player',
    }));
  }

  function handleRegisterClick() {
    setRegisterNotice('');
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/events/${slug}` } });
      return;
    }
    if (!hasRole('Participant')) {
      setRegisterNotice(
        `Signed in as ${primaryRole}. Only Participant accounts can submit event registrations.`
      );
      return;
    }
    const defaultMode = event.participationType === 'Team' ? 'Team' : 'Individual';
    setRegForm((p) => ({
      ...p,
      participationMode: defaultMode,
      teamEntryMode: 'inline',
      teamCaptain: {
        fullName: user?.fullName || `${user?.firstName || ''} ${user?.lastName || ''}`.trim(),
        email: user?.email || '',
        phoneNo: user?.phoneNo || '',
      },
      teamMembers: createEmptyRoster(event),
    }));
    if (['Team', 'Both'].includes(event.participationType)) {
      participantService
        .listTeams()
        .then((res) => {
          const matching = (res.data?.teams || []).filter(
            (t) => t.event?.id === event.id && t.isCaptain
          );
          setMyTeams(matching);
        })
        .catch(() => {});
    }
    setCheckoutOpen(true);
  }

  function validateInlineTeamClient() {
    if (regForm.participationMode !== 'Team' || regForm.teamEntryMode !== 'inline') {
      return { valid: true, error: '' };
    }
    const minSize = Number(event?.minTeamSize ?? event?.teamSize ?? 1);
    const maxSize = Number(event?.maxTeamSize ?? event?.teamSize ?? minSize);
    const phoneRe = /^[+]?[0-9\s()-]{10,18}$/;
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!regForm.teamName || regForm.teamName.trim().length < 2) {
      return { valid: false, error: 'Team Name must be at least 2 characters.' };
    }
    const cap = regForm.teamCaptain || {};
    if (!cap.fullName?.trim() || cap.fullName.trim().length < 2) {
      return { valid: false, error: 'Team Captain full name is required.' };
    }
    if (!emailRe.test(String(cap.email || '').trim())) {
      return { valid: false, error: 'Enter a valid Team Captain email.' };
    }
    if (!phoneRe.test(String(cap.phoneNo || '').trim())) {
      return { valid: false, error: 'Enter a valid Team Captain phone number (10–18 digits).' };
    }

    const members = regForm.teamMembers || [];
    if (members.length < minSize || members.length > maxSize) {
      return {
        valid: false,
        error:
          minSize === maxSize
            ? `Exact team size of ${minSize} member(s) is required.`
            : `Team must have between ${minSize} and ${maxSize} members.`,
      };
    }

    const seenEmails = new Set();
    const seenPhones = new Set();
    for (let i = 0; i < members.length; i += 1) {
      const m = members[i];
      if (!m.fullName?.trim() || m.fullName.trim().length < 2) {
        return { valid: false, error: `Team Member ${i + 1}: Full name is required.` };
      }
      const em = String(m.email || '').trim().toLowerCase();
      if (!emailRe.test(em)) {
        return { valid: false, error: `Team Member ${i + 1}: Valid email is required.` };
      }
      const ph = String(m.phoneNo || '').trim();
      if (!phoneRe.test(ph)) {
        return {
          valid: false,
          error: `Team Member ${i + 1}: Valid phone number (10+ digits) is required.`,
        };
      }
      const phDigits = ph.replace(/\D/g, '');
      if (seenEmails.has(em) || (phDigits.length >= 7 && seenPhones.has(phDigits))) {
        return {
          valid: false,
          error: `Duplicate participant at Team Member ${i + 1} (${em}). Each team member must be unique.`,
        };
      }
      seenEmails.add(em);
      if (phDigits.length >= 7) seenPhones.add(phDigits);
    }

    return { valid: true, error: '' };
  }

  async function submitRegistration(e) {
    e.preventDefault();
    setRegisterNotice('');
    if (regForm.participationMode === 'Team') {
      if (regForm.teamEntryMode === 'existing' && !regForm.teamId) {
        setRegisterNotice('Select one of your existing captain teams to proceed.');
        return;
      }
      const tv = validateInlineTeamClient();
      if (!tv.valid) {
        setRegisterNotice(tv.error);
        return;
      }
    }

    setSubmittingReg(true);
    try {
      const isTeam = regForm.participationMode === 'Team';
      const bodyPayload = {
        participationMode: regForm.participationMode,
        ...(isTeam && regForm.teamEntryMode === 'existing'
          ? { teamId: Number(regForm.teamId) }
          : isTeam
            ? {
                teamName: regForm.teamName.trim(),
                teamCaptain: {
                  fullName: regForm.teamCaptain.fullName.trim(),
                  email: regForm.teamCaptain.email.trim().toLowerCase(),
                  phoneNo: regForm.teamCaptain.phoneNo.trim(),
                },
                teamMembers: regForm.teamMembers.map((m) => ({
                  fullName: m.fullName.trim(),
                  email: m.email.trim().toLowerCase(),
                  phoneNo: m.phoneNo.trim(),
                  roleLabel: m.roleLabel || 'Player',
                })),
              }
            : { teamId: null }),
        acceptRules: regForm.acceptRules,
        fieldAnswers: regForm.fieldAnswers,
        customAnswers: {
          jerseySize: regForm.jerseySize,
          notes: regForm.notes,
        },
      };
      const res = await participantService.registerForEvent(event.id, bodyPayload);
      const reg = res.data?.registration;
      if (res.data?.requiresPayment) {
        setPendingOrderReg(reg);
      } else {
        navigate(`/participant/registrations/${reg.id}`);
      }
    } catch (err) {
      setRegisterNotice(err.message);
    } finally {
      setSubmittingReg(false);
    }
  }

  async function completeSandboxPayment() {
    if (!pendingOrderReg) return;
    setSubmittingReg(true);
    try {
      await participantService.verifyPayment(pendingOrderReg.id, {
        gatewayOrderId: pendingOrderReg.latestPayment.gatewayOrderId,
        gatewayPaymentId: `pay_ks_live_${Date.now()}`,
        gatewaySignature: '',
      });
      navigate(`/participant/registrations/${pendingOrderReg.id}`);
    } catch (err) {
      setRegisterNotice(err.message);
    } finally {
      setSubmittingReg(false);
    }
  }

  async function simulatePaymentFailure() {
    if (!pendingOrderReg) return;
    setSubmittingReg(true);
    try {
      await participantService.failPayment(pendingOrderReg.id, {
        gatewayOrderId: pendingOrderReg.latestPayment.gatewayOrderId,
        reason: 'Simulated gateway decline',
      });
      navigate(`/participant/registrations/${pendingOrderReg.id}`);
    } catch (err) {
      setRegisterNotice(err.message);
    } finally {
      setSubmittingReg(false);
    }
  }

  if (loading) {
    return <p className="py-12 text-center text-sm text-slate-500">Loading event details...</p>;
  }

  if (error || !event) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <Card title="Event Unavailable" subtitle={error || 'The requested event was not found.'}>
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Events
          </Link>
        </Card>
      </div>
    );
  }

  const canJoinWaitlist = event.registrationStatus === 'Full' && Boolean(event.waitlistEnabled);
  const canRegister = event.registrationStatus === 'Open' || canJoinWaitlist;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/events"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-emerald-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Events Catalogue
        </Link>
        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
          {copied ? 'Link Copied' : 'Share Event'}
        </button>
      </div>

      {/* Hero Banner */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
        <div className="relative h-56 bg-slate-900 sm:h-72">
          {event.bannerUrl && (
            <img
              src={event.bannerUrl}
              alt={event.title}
              className="h-full w-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
          <div className="absolute right-6 bottom-6 left-6 text-white">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-emerald-500 px-3 py-0.5 text-xs font-bold text-slate-950">
                {event.category?.name}
                {event.subcategory ? ` · ${event.subcategory.name}` : ''}
              </span>
              <StatusPill
                variant={canRegister ? 'success' : 'warning'}
                label={`Registration: ${event.registrationStatus}`}
              />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {event.title}
            </h1>
            <p className="mt-1 text-xs text-slate-200 sm:text-sm">
              Organized by <strong>{event.organizer?.name}</strong>
              {event.organizer?.organizationType ? ` (${event.organizer.organizationType})` : ''}
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Event Information */}
        <div className="space-y-6 lg:col-span-2">
          <Card title="About This Event">
            <p className="text-sm leading-relaxed whitespace-pre-line text-slate-700">
              {event.description}
            </p>
          </Card>

          {/* Venue & Map Link */}
          {event.venue && (
            <Card title="Venue & Facilities">
              <div className="space-y-3 text-sm text-slate-700">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <div>
                      <p className="font-semibold text-slate-900">{event.venue.name}</p>
                      <p className="text-xs text-slate-600">
                        {event.venue.addressLine}, {event.venue.city}, {event.venue.state}{' '}
                        {event.venue.postalCode || ''}
                      </p>
                    </div>
                  </div>
                  {event.venue.mapLink && (
                    <a
                      href={event.venue.mapLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                    >
                      Open Map
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>

                {event.venue.courtIdentifiers?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {event.venue.courtIdentifiers.map((c) => (
                      <span
                        key={c}
                        className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                )}

                {event.facilitiesInfo && (
                  <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                    <strong className="text-slate-900">Facilities: </strong>
                    {event.facilitiesInfo}
                  </div>
                )}

                {event.venue.instructions && (
                  <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-950">
                    <strong>Venue Instructions: </strong>
                    {event.venue.instructions}
                  </div>
                )}

                {event.accessibilityInfo && (
                  <div className="flex items-start gap-2 rounded-xl bg-sky-50 p-3 text-xs text-sky-900">
                    <Accessibility className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
                    <div>
                      <strong>Accessibility: </strong>
                      {event.accessibilityInfo}
                    </div>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Eligibility, Rules & Required Documents */}
          <Card title="Eligibility, Rules & Cancellation Policy">
            <dl className="grid gap-4 text-xs sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="font-semibold text-slate-500">Participation Type</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {event.participationType}
                  {event.participationCategory ? ` · ${event.participationCategory}` : ''}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="font-semibold text-slate-500">Eligibility &amp; Age Group</dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {event.eligibility || 'Open'} {event.ageGroup ? `(${event.ageGroup})` : ''}
                </dd>
              </div>
            </dl>

            <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-700">
              {event.rules && (
                <div className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <strong className="text-slate-900">Rules &amp; Terms: </strong>
                    {event.rules}
                  </div>
                </div>
              )}
              {event.requiredDocuments && (
                <div className="flex items-start gap-2">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <strong className="text-slate-900">Required Documents: </strong>
                    {event.requiredDocuments}
                  </div>
                </div>
              )}
              {event.cancellationPolicy && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <div>
                    <strong>Cancellation &amp; Refund Policy: </strong>
                    {event.cancellationPolicy}
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Schedule */}
          {event.schedules?.length > 0 && (
            <Card title="Event Schedule & Sessions">
              <div className="space-y-3">
                {event.schedules.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">{s.title}</p>
                        {s.sessionType && (
                          <StatusPill variant="info" label={s.sessionType} />
                        )}
                        {s.status && s.status !== 'Scheduled' && (
                          <StatusPill variant={s.status === 'Delayed' ? 'warning' : 'success'} label={s.status} />
                        )}
                      </div>
                      {s.description && <p className="text-xs text-slate-600">{s.description}</p>}
                      {(s.venueArea || s.officialName) && (
                        <p className="mt-0.5 text-[11px] font-medium text-emerald-700">
                          {s.venueArea ? `Area: ${s.venueArea}` : ''}{' '}
                          {s.officialName ? `· Official: ${s.officialName}` : ''}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 text-xs font-medium text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-emerald-600" />
                        {s.startTime}
                        {s.endTime ? ` – ${s.endTime}` : ''}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Tournament Fixtures & Points Table */}
          {event.tournament?.rounds?.length > 0 && (
            <Card title={`Tournament Fixtures & Standings (${event.tournament.format || 'Bracket'})`}>
              <div className="space-y-5">
                {event.tournament.rounds.map((r) => (
                  <div key={r.id} className="space-y-2">
                    <h4 className="text-xs font-bold tracking-wide text-slate-600 uppercase">
                      {r.name}
                    </h4>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {(r.matches || []).map((m) => (
                        <div key={m.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span>Match #{m.matchNumber} {m.venueArea ? `· ${m.venueArea}` : ''}</span>
                            <StatusPill variant={m.status === 'Completed' ? 'success' : 'info'} label={m.status} />
                          </div>
                          <div className="mt-2 flex items-center justify-between font-bold text-slate-900">
                            <span>{m.competitorALabel}</span>
                            <span className="font-mono text-emerald-700">
                              {m.scoreA} – {m.scoreB}
                            </span>
                            <span>{m.competitorBLabel}</span>
                          </div>
                          {m.winnerLabel && (
                            <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                              Winner: {m.winnerLabel}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {event.tournament.pointsTable?.length > 0 && (
                  <div className="overflow-x-auto border-t border-slate-200 pt-3">
                    <p className="mb-2 text-xs font-bold text-slate-700 uppercase">Points Table</p>
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 font-semibold text-slate-500 uppercase">
                          <th className="py-1.5 pr-3">Team / Player</th>
                          <th className="py-1.5 pr-3">P</th>
                          <th className="py-1.5 pr-3">W</th>
                          <th className="py-1.5 pr-3">D</th>
                          <th className="py-1.5 pr-3">L</th>
                          <th className="py-1.5">Pts</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {event.tournament.pointsTable.map((row) => (
                          <tr key={`${row.groupName}-${row.competitor}`}>
                            <td className="py-1.5 pr-3 font-semibold text-slate-900">{row.competitor}</td>
                            <td className="py-1.5 pr-3">{row.played}</td>
                            <td className="py-1.5 pr-3 text-emerald-700 font-semibold">{row.won}</td>
                            <td className="py-1.5 pr-3">{row.draw}</td>
                            <td className="py-1.5 pr-3">{row.lost}</td>
                            <td className="py-1.5 font-bold text-slate-900">{row.points}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Event Sponsors & Gallery */}
          {event.sponsors?.length > 0 && (
            <Card title="Event Sponsors">
              <div className="grid gap-3 sm:grid-cols-3">
                {event.sponsors.map((sp) => (
                  <div
                    key={sp.id}
                    className="rounded-xl border border-slate-200 p-3 text-center"
                  >
                    {sp.logoUrl && (
                      <img src={sp.logoUrl} alt={sp.name} className="mx-auto h-10 object-contain" />
                    )}
                    <p className="mt-2 text-xs font-bold text-slate-900">{sp.name}</p>
                    <p className="text-[11px] text-emerald-700">{sp.tier}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {event.gallery?.length > 0 && (
            <Card title="Event Gallery Preview">
              <div className="grid gap-3 sm:grid-cols-2">
                {event.gallery.map((m) => (
                  <figure key={m.id} className="overflow-hidden rounded-xl border border-slate-200">
                    <img src={m.imageUrl} alt={m.title || event.title} className="h-36 w-full object-cover" />
                    {(m.title || m.caption) && (
                      <figcaption className="p-2.5 text-xs text-slate-600">
                        <strong className="text-slate-900">{m.title}</strong>
                        {m.caption ? ` — ${m.caption}` : ''}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            </Card>
          )}

          {event.faqs?.length > 0 && (
            <Card title="Event FAQs">
              <div className="space-y-3">
                {event.faqs.map((faq) => (
                  <div key={faq.id} className="rounded-xl bg-slate-50 p-3.5">
                    <p className="text-xs font-bold text-slate-900">{faq.question}</p>
                    <p className="mt-1 text-xs text-slate-600">{faq.answer}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* Sticky Registration & Pricing Summary Sidebar */}
        <aside className="space-y-5">
          <Card title="Registration Summary">
            <div className="space-y-4">
              <div className="flex items-baseline justify-between border-b border-slate-100 pb-3">
                <span className="text-xs font-medium text-slate-500">Entry Fee</span>
                <span className="text-2xl font-extrabold text-slate-900">
                  {event.isFree ? 'Free' : `₹${event.registrationFee.toLocaleString('en-IN')}`}
                </span>
              </div>

              {!event.isFree && (
                <div className="space-y-1 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span>Base Registration Fee</span>
                    <span>₹{event.registrationFee.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Platform Service Charge</span>
                    <span>₹{event.platformCharge.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between font-bold text-slate-900">
                    <span>Total Payable</span>
                    <span>₹{event.totalFee.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              )}

              <div className="space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                  <span>
                    Starts: {new Date(event.startDate).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-emerald-600" />
                  <span>
                    Reg Closes: {new Date(event.regCloseDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-3.5 w-3.5 text-emerald-600" />
                  <span>
                    {event.remainingSlots} of {event.maxCapacity} slots available
                  </span>
                </div>
                {event.participationType !== 'Individual' &&
                  (event.teamSize || (event.minTeamSize && event.maxTeamSize)) && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-emerald-900 font-semibold">
                      Format: {event.participationType} · Team Size:{' '}
                      {event.minTeamSize && event.maxTeamSize && event.minTeamSize !== event.maxTeamSize
                        ? `${event.minTeamSize}–${event.maxTeamSize} players`
                        : `${event.teamSize || event.minTeamSize} player(s)`}
                    </div>
                  )}
              </div>

              {registerNotice && (
                <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
                  {registerNotice}
                </div>
              )}

              <button
                type="button"
                disabled={!canRegister}
                onClick={handleRegisterClick}
                className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {!canRegister
                  ? `Registration ${event.registrationStatus}`
                  : canJoinWaitlist
                    ? 'Join Event Waitlist'
                    : isAuthenticated
                      ? 'Register for Event'
                      : 'Sign In to Register'}
              </button>

              <Link
                to={event.organizer?.contactRoute || `/contact?eventId=${event.id}`}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Mail className="h-3.5 w-3.5" />
                Contact Organizer
              </Link>
            </div>
          </Card>
        </aside>
      </div>

      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div
            className={`max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-white p-6 shadow-xl ${
              regForm.participationMode === 'Team' ? 'max-w-3xl' : 'max-w-lg'
            }`}
          >
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Event Registration &amp; Checkout</h2>
                <p className="text-xs text-slate-500">{event.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>

            {registerNotice && (
              <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {registerNotice}
              </div>
            )}

            {pendingOrderReg ? (
              <div className="space-y-4 text-xs">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="font-bold text-emerald-950">Backend Payment Order Created</p>
                  <p className="mt-1 text-emerald-800">
                    Order Ref: <code className="font-mono">{pendingOrderReg.latestPayment?.gatewayOrderId}</code>
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">
                    Total Payable: ₹{pendingOrderReg.feeAmount.toLocaleString('en-IN')}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submittingReg}
                  onClick={completeSandboxPayment}
                  className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submittingReg ? 'Verifying on Backend...' : 'Complete & Verify Payment'}
                </button>
                <button
                  type="button"
                  disabled={submittingReg}
                  onClick={simulatePaymentFailure}
                  className="w-full rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                >
                  Simulate Payment Failure (Test Retry)
                </button>
              </div>
            ) : (
              <form onSubmit={submitRegistration} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700">Participation Mode</label>
                  <select
                    value={regForm.participationMode}
                    onChange={(e) => {
                      const nextMode = e.target.value;
                      setRegForm((p) => ({
                        ...p,
                        participationMode: nextMode,
                        teamMembers:
                          nextMode === 'Team' && p.teamMembers.length === 0
                            ? createEmptyRoster(event)
                            : p.teamMembers,
                      }));
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {event.participationType !== 'Team' && (
                      <option value="Individual">Individual</option>
                    )}
                    {event.participationType !== 'Individual' && (
                      <option value="Team">Team (Captain)</option>
                    )}
                  </select>
                </div>

                {regForm.participationMode === 'Team' && (() => {
                  const minSize = Number(event.minTeamSize ?? event.teamSize ?? 1);
                  const maxSize = Number(event.maxTeamSize ?? event.teamSize ?? minSize);
                  const inlineCheck = validateInlineTeamClient();

                  return (
                    <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900">
                            Dynamic Team Registration (Required Team Size:{' '}
                            {minSize === maxSize ? `${minSize} member(s)` : `${minSize}–${maxSize} members`})
                          </p>
                          <p className="text-[11px] text-slate-600">
                            Generated from organizer configuration. All required member entries must be unique and complete.
                          </p>
                        </div>
                        <div className="flex gap-1.5 text-[11px] font-semibold">
                          <button
                            type="button"
                            onClick={() => setRegForm((p) => ({ ...p, teamEntryMode: 'inline' }))}
                            className={`rounded-lg px-2.5 py-1 ${
                              regForm.teamEntryMode === 'inline'
                                ? 'bg-emerald-600 text-white'
                                : 'border border-slate-300 bg-white text-slate-700'
                            }`}
                          >
                            Enter Team &amp; Roster
                          </button>
                          <button
                            type="button"
                            onClick={() => setRegForm((p) => ({ ...p, teamEntryMode: 'existing' }))}
                            className={`rounded-lg px-2.5 py-1 ${
                              regForm.teamEntryMode === 'existing'
                                ? 'bg-emerald-600 text-white'
                                : 'border border-slate-300 bg-white text-slate-700'
                            }`}
                          >
                            Saved Team ({myTeams.length})
                          </button>
                        </div>
                      </div>

                      {regForm.teamEntryMode === 'existing' ? (
                        <div>
                          <label className="block font-semibold text-slate-700">
                            Select Saved Team ({minSize === maxSize ? `${minSize} required` : `${minSize}–${maxSize} required`})
                          </label>
                          <select
                            required
                            value={regForm.teamId}
                            onChange={(e) => setRegForm((p) => ({ ...p, teamId: e.target.value }))}
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                          >
                            <option value="">Choose team...</option>
                            {myTeams.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.teamName} ({t.members.length}/{maxSize} members)
                              </option>
                            ))}
                          </select>
                          {myTeams.length === 0 && (
                            <p className="mt-1 text-[11px] text-amber-700">
                              No saved team found. Switch to “Enter Team &amp; Roster” above or{' '}
                              <Link to="/participant/teams" className="underline">
                                create one on My Teams
                              </Link>
                              .
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div>
                            <label className="block font-semibold text-slate-800">Team Name *</label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. Navrang United FC"
                              value={regForm.teamName}
                              onChange={(e) => setRegForm((p) => ({ ...p, teamName: e.target.value }))}
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                            />
                          </div>

                          <div className="rounded-lg border border-slate-200 bg-white p-3">
                            <div className="mb-2 flex items-center justify-between">
                              <p className="font-bold text-slate-900">Team Captain Details *</p>
                              <button
                                type="button"
                                onClick={() =>
                                  setRegForm((p) => {
                                    const next = [...p.teamMembers];
                                    if (next[0]) {
                                      next[0] = {
                                        ...next[0],
                                        fullName: p.teamCaptain.fullName,
                                        email: p.teamCaptain.email,
                                        phoneNo: p.teamCaptain.phoneNo,
                                        roleLabel: 'Captain / Player',
                                      };
                                    }
                                    return { ...p, teamMembers: next };
                                  })
                                }
                                className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                              >
                                Copy Captain into Team Member 1
                              </button>
                            </div>
                            <div className="grid gap-2.5 sm:grid-cols-3">
                              <input
                                type="text"
                                required
                                placeholder="Captain Full Name *"
                                value={regForm.teamCaptain.fullName}
                                onChange={(e) =>
                                  setRegForm((p) => ({
                                    ...p,
                                    teamCaptain: { ...p.teamCaptain, fullName: e.target.value },
                                  }))
                                }
                                className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                              />
                              <input
                                type="email"
                                required
                                placeholder="Captain Email *"
                                value={regForm.teamCaptain.email}
                                onChange={(e) =>
                                  setRegForm((p) => ({
                                    ...p,
                                    teamCaptain: { ...p.teamCaptain, email: e.target.value },
                                  }))
                                }
                                className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                              />
                              <input
                                type="tel"
                                required
                                placeholder="Captain Phone *"
                                value={regForm.teamCaptain.phoneNo}
                                onChange={(e) =>
                                  setRegForm((p) => ({
                                    ...p,
                                    teamCaptain: { ...p.teamCaptain, phoneNo: e.target.value },
                                  }))
                                }
                                className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          </div>

                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between">
                              <p className="font-bold text-slate-900">
                                Team Roster ({regForm.teamMembers.length} of{' '}
                                {minSize === maxSize ? minSize : `${minSize}–${maxSize}`} Members)
                              </p>
                              {maxSize > minSize && regForm.teamMembers.length < maxSize && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRegForm((p) => ({
                                      ...p,
                                      teamMembers: [
                                        ...p.teamMembers,
                                        { fullName: '', email: '', phoneNo: '', roleLabel: 'Player' },
                                      ],
                                    }))
                                  }
                                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                  + Add Team Member
                                </button>
                              )}
                            </div>

                            <div className="space-y-2">
                              {regForm.teamMembers.map((member, idx) => (
                                <div
                                  key={idx}
                                  className="rounded-lg border border-slate-200 bg-white p-2.5"
                                >
                                  <div className="mb-1.5 flex items-center justify-between">
                                    <span className="font-bold text-slate-800">
                                      Team Member {idx + 1} *
                                    </span>
                                    {regForm.teamMembers.length > minSize && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setRegForm((p) => ({
                                            ...p,
                                            teamMembers: p.teamMembers.filter((_, i) => i !== idx),
                                          }))
                                        }
                                        className="text-[11px] font-semibold text-rose-600 hover:underline"
                                      >
                                        Remove
                                      </button>
                                    )}
                                  </div>
                                  <div className="grid gap-2 sm:grid-cols-4">
                                    <input
                                      type="text"
                                      required
                                      placeholder="Full Name *"
                                      value={member.fullName}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setRegForm((p) => ({
                                          ...p,
                                          teamMembers: p.teamMembers.map((m, i) =>
                                            i === idx ? { ...m, fullName: val } : m
                                          ),
                                        }));
                                      }}
                                      className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                                    />
                                    <input
                                      type="email"
                                      required
                                      placeholder="Email *"
                                      value={member.email}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setRegForm((p) => ({
                                          ...p,
                                          teamMembers: p.teamMembers.map((m, i) =>
                                            i === idx ? { ...m, email: val } : m
                                          ),
                                        }));
                                      }}
                                      className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                                    />
                                    <input
                                      type="tel"
                                      required
                                      placeholder="Phone (10+ digits) *"
                                      value={member.phoneNo}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setRegForm((p) => ({
                                          ...p,
                                          teamMembers: p.teamMembers.map((m, i) =>
                                            i === idx ? { ...m, phoneNo: val } : m
                                          ),
                                        }));
                                      }}
                                      className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                                    />
                                    <input
                                      type="text"
                                      placeholder="Role / Position"
                                      value={member.roleLabel}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setRegForm((p) => ({
                                          ...p,
                                          teamMembers: p.teamMembers.map((m, i) =>
                                            i === idx ? { ...m, roleLabel: val } : m
                                          ),
                                        }));
                                      }}
                                      className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>

                          {!inlineCheck.valid && (
                            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
                              {inlineCheck.error}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-semibold text-slate-700">Kit / Jersey Size</label>
                    <select
                      value={regForm.jerseySize}
                      onChange={(e) => setRegForm((p) => ({ ...p, jerseySize: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700">Notes (Optional)</label>
                    <input
                      type="text"
                      value={regForm.notes}
                      onChange={(e) => setRegForm((p) => ({ ...p, notes: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {event.registrationFields?.length > 0 && (
                  <div className="space-y-2.5 border-t border-slate-100 pt-2">
                    <p className="font-semibold text-slate-700">Event-Specific Questions</p>
                    {event.registrationFields.map((rf) => (
                      <div key={rf.id}>
                        <label className="block font-medium text-slate-700">
                          {rf.label} {rf.isRequired ? '*' : ''}
                        </label>
                        {rf.fieldType === 'select' ? (
                          <select
                            required={rf.isRequired}
                            value={regForm.fieldAnswers[rf.fieldKey] || ''}
                            onChange={(e) =>
                              setRegForm((p) => ({
                                ...p,
                                fieldAnswers: {
                                  ...p.fieldAnswers,
                                  [rf.fieldKey]: e.target.value,
                                },
                              }))
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                          >
                            <option value="">Select...</option>
                            {(rf.options || []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={rf.fieldType === 'number' ? 'number' : 'text'}
                            required={rf.isRequired}
                            value={regForm.fieldAnswers[rf.fieldKey] || ''}
                            onChange={(e) =>
                              setRegForm((p) => ({
                                ...p,
                                fieldAnswers: {
                                  ...p.fieldAnswers,
                                  [rf.fieldKey]: e.target.value,
                                },
                              }))
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <label className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-slate-700">
                  <input
                    type="checkbox"
                    checked={regForm.acceptRules}
                    onChange={(e) => setRegForm((p) => ({ ...p, acceptRules: e.target.checked }))}
                  />
                  <span>
                    I accept the event rules, eligibility requirements, and cancellation/refund
                    policy. Total payable: <strong>{event.isFree ? 'Free' : `₹${event.totalFee}`}</strong>
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={
                    submittingReg ||
                    !regForm.acceptRules ||
                    (regForm.participationMode === 'Team' &&
                      regForm.teamEntryMode === 'inline' &&
                      !validateInlineTeamClient().valid)
                  }
                  className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {submittingReg
                    ? 'Processing...'
                    : event.isFree
                      ? 'Confirm Free Registration'
                      : `Proceed to Pay ₹${event.totalFee}`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

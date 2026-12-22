import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { toIdString } from '../utils/crypto.js';
import { budgetService } from './budget.service.js';
import { reportsAnalyticsService } from './reportsAnalytics.service.js';

const METRO_CITIES = new Set([
  'Mumbai',
  'Delhi',
  'New Delhi',
  'Bengaluru',
  'Bangalore',
  'Hyderabad',
  'Chennai',
  'Pune',
  'Kolkata',
]);

async function assertAuthorizedEvent(actorId, actorRoles = [], eventId) {
  const event = await prisma.event.findFirst({
    where: { id: BigInt(eventId), deletedAt: null },
    include: {
      category: { select: { name: true } },
      venue: { select: { name: true, city: true } },
    },
  });
  if (!event) {
    throw new AppError('Event not found', 404, { code: 'EVENT_NOT_FOUND' });
  }
  if (!actorRoles.includes('Admin') && event.organizerId !== BigInt(actorId)) {
    throw new AppError('You do not have permission to access AI tools for this event', 403, {
      code: 'FORBIDDEN',
    });
  }
  return event;
}

function buildBudgetSplit(budgetAmount, participantCount, sport, eventType) {
  const effectiveBudget = Math.max(Number(budgetAmount || 0), participantCount * 250);
  const isEndurance = /marathon|running|athletics|cycling|triathlon/i.test(sport);
  const weights = isEndurance
    ? {
        Venue: 0.16,
        Equipment: 0.12,
        StaffAndOfficials: 0.14,
        VolunteerSupport: 0.1,
        Marketing: 0.1,
        Medical: 0.12,
        Hospitality: 0.12,
        Awards: 0.08,
        Technology: 0.04,
        Miscellaneous: 0.02,
      }
    : eventType === 'Team'
      ? {
          Venue: 0.24,
          Equipment: 0.15,
          StaffAndOfficials: 0.18,
          VolunteerSupport: 0.08,
          Marketing: 0.08,
          Medical: 0.07,
          Hospitality: 0.08,
          Awards: 0.07,
          Technology: 0.03,
          Miscellaneous: 0.02,
        }
      : {
          Venue: 0.2,
          Equipment: 0.14,
          StaffAndOfficials: 0.16,
          VolunteerSupport: 0.09,
          Marketing: 0.1,
          Medical: 0.09,
          Hospitality: 0.1,
          Awards: 0.07,
          Technology: 0.03,
          Miscellaneous: 0.02,
        };

  return Object.entries(weights).map(([category, share]) => ({
    category,
    sharePct: Math.round(share * 100),
    suggestedAmount: Math.round(effectiveBudget * share),
  }));
}

function buildSportChecklist({ sport, participantCount, durationDays, city, budgetAmount, eventType }) {
  const items = [
    {
      title: `Confirm venue booking & local municipal permissions in ${city}`,
      category: 'Venue',
      notes: `${durationDays}-day permit and ground/court markings for ${sport}.`,
    },
    {
      title: `Verify medical team, first-aid kit & standby ambulance (${participantCount} capacity)`,
      category: 'Safety',
      notes: participantCount >= 200 ? 'Dedicated ambulance & 2+ paramedics recommended.' : 'Certified first-aid station at main ground.',
    },
    {
      title: `Prepare BIB / QR check-in desk for ${participantCount} ${eventType === 'Team' ? 'team & athlete' : 'participant'} entries`,
      category: 'Check-In',
      notes: 'Test QR scanner devices and print backup registration roster.',
    },
    {
      title: `Assign ${Math.max(4, Math.ceil(participantCount / 25))} volunteers across check-in, hydration, and field desks`,
      category: 'Staffing',
      notes: 'Publish shift reporting times 48 hours prior to kickoff.',
    },
    {
      title: 'Confirm hydration stations, refreshments & volunteer meal kits',
      category: 'Hospitality',
      notes: 'Plan ~1.5L water/electrolytes per athlete per competition day.',
    },
    {
      title: 'Lock sponsor branding placements, stage backdrop & certificate templates',
      category: 'Branding',
      notes: `Budget cap target: ₹${Number(budgetAmount || 0).toLocaleString('en-IN')}.`,
    },
    {
      title: 'Check PA sound system, scoreboards & emergency contact escalation sheet',
      category: 'Technical',
      notes: 'Run rehearsal 1 day prior to opening session.',
    },
  ];

  if (/cricket|football|hockey|volleyball|basketball|kabaddi/i.test(sport) || eventType === 'Team') {
    items.push(
      {
        title: `Publish ${sport} tournament bracket, match fixtures & referee panel`,
        category: 'Technical',
        notes: 'Confirm match balls, score sheets, and knockout/round-robin tie-breaker rules.',
      },
      {
        title: `Inspect field dimensions, goalposts/nets & reserve ${sport} match equipment`,
        category: 'Equipment',
        notes: 'Keep backup whistles, bibs/jerseys, and linesman flags ready.',
      }
    );
  } else if (/marathon|athletics|running|cycling|swimming/i.test(sport)) {
    items.push(
      {
        title: `Verify route barricades, distance markers & checkpoint timing mats for ${sport}`,
        category: 'Venue',
        notes: 'Coordinate traffic clearance and hydration splits every 2.5 km.',
      },
      {
        title: 'Pre-allocate BIB numbers by age/category wave starts',
        category: 'Check-In',
        notes: 'Export BIB sheet and publish wave reporting schedule.',
      }
    );
  } else {
    items.push({
      title: `Inspect court/ring surfaces, scoring equipment & certified match officials for ${sport}`,
      category: 'Equipment',
      notes: 'Confirm rulebook enforcement and warmup zones.',
    });
  }

  if (durationDays >= 2) {
    items.push({
      title: 'Arrange multi-day overnight equipment storage & day-2 schedule reset plan',
      category: 'Venue',
      notes: `Covers ${durationDays} consecutive event days.`,
    });
  }

  return items;
}

export const aiIntelligenceService = {
  /**
   * 16.1 AI Event Planner preview (rule-driven planning draft for Organizer review).
   */
  async generateEventPlannerPreview(actorId, actorRoles, input) {
    let linkedEvent = null;
    if (input.eventId) {
      linkedEvent = await assertAuthorizedEvent(actorId, actorRoles, input.eventId);
    }

    const sport = input.sport || linkedEvent?.category?.name || 'Sports';
    const participantCount = Number(input.participantCount || linkedEvent?.maxCapacity || 100);
    const durationDays = Number(
      input.durationDays ||
        (linkedEvent
          ? Math.max(
              1,
              Math.ceil(
                (new Date(linkedEvent.endDate).getTime() -
                  new Date(linkedEvent.startDate).getTime()) /
                  86400000
              ) || 1
            )
          : 1)
    );
    const city = input.city || linkedEvent?.venue?.city || 'Host City';
    const eventType = input.eventType || linkedEvent?.participationType || 'Individual';
    const budgetAmount = Number(input.budgetAmount || 50000);

    const cityMultiplier = METRO_CITIES.has(city) ? 1.25 : 1.0;
    const recommendedMinBudget = Math.round(
      (participantCount * 320 * durationDays + durationDays * 12000) * cityMultiplier
    );
    const recommendedVolunteers = Math.max(4, Math.ceil(participantCount / 25));
    const checklistDraft = buildSportChecklist({
      sport,
      participantCount,
      durationDays,
      city,
      budgetAmount,
      eventType,
    });
    const suggestedBudgetSplit = buildBudgetSplit(
      budgetAmount,
      participantCount,
      sport,
      eventType
    );

    const milestones = [
      { window: 'T-21 Days', milestone: 'Lock venue permit, rules, and open registrations on KhelSetu' },
      { window: 'T-10 Days', milestone: 'Review registration velocity, confirm sponsors, and onboard volunteers' },
      { window: 'T-3 Days', milestone: 'Finalize BIB allocations, publish match/session schedule, send briefing' },
      { window: 'Event Day', milestone: 'Run QR check-in, volunteer shift tracking, and live incident desk' },
      { window: 'T+2 Days', milestone: 'Publish official results, issue digital certificates, settle expenses' },
    ];

    return {
      linkedEvent: linkedEvent
        ? { id: toIdString(linkedEvent.id), title: linkedEvent.title }
        : null,
      parameters: {
        sport,
        participantCount,
        durationDays,
        city,
        eventType,
        budgetAmount,
      },
      estimates: {
        recommendedVolunteers,
        recommendedMinBudget,
        budgetAdequacy:
          budgetAmount === 0
            ? 'Unset'
            : budgetAmount >= recommendedMinBudget
              ? 'Adequate'
              : 'Tight — consider sponsorships or tiered fees',
      },
      checklistDraft,
      suggestedBudgetSplit,
      milestones,
      disclaimer:
        'Rule-based operational plan generated for organizer review. Review items before saving to your event checklist.',
    };
  },

  /**
   * 16.1 Apply approved AI checklist items into EventChecklistItem for an owned event.
   */
  async applyPlannerChecklist(actorId, actorRoles, eventId, items, { ipAddress } = {}) {
    const event = await assertAuthorizedEvent(actorId, actorRoles, eventId);

    const existing = await prisma.eventChecklistItem.findMany({
      where: { eventId: event.id },
      select: { title: true, displayOrder: true },
    });
    const existingTitles = new Set(existing.map((i) => i.title.trim().toLowerCase()));
    let nextOrder = existing.reduce((max, i) => Math.max(max, i.displayOrder), 0) + 1;

    const toCreate = [];
    for (const item of items) {
      const normalized = item.title.trim().toLowerCase();
      if (existingTitles.has(normalized)) continue;
      existingTitles.add(normalized);
      toCreate.push({
        eventId: event.id,
        title: item.title.trim(),
        category: item.category.trim() || 'Logistics',
        notes: item.notes?.trim() || null,
        displayOrder: nextOrder++,
      });
    }

    if (toCreate.length > 0) {
      await prisma.eventChecklistItem.createMany({ data: toCreate });
      await recordAuditLog({
        actorId,
        action: 'AI_PLANNER_APPLIED',
        entityType: 'Event',
        entityId: event.id,
        details: { addedChecklistItems: toCreate.length },
        ipAddress,
      });
    }

    return {
      eventId: toIdString(event.id),
      addedCount: toCreate.length,
      skippedDuplicates: items.length - toCreate.length,
    };
  },

  /**
   * 16.2 AI Budget Assistant wrapper (reuses deterministic budget & benchmark figures).
   */
  async getBudgetAssistantInsights(actorId, actorRoles, eventId) {
    const ws = await budgetService.getEventBudgetWorkspace(actorId, actorRoles, eventId);
    return {
      event: ws.event,
      summary: ws.summary,
      aiInsights: ws.aiInsights,
    };
  },

  /**
   * 16.3 Transparent rule-based Event Recommendations.
   */
  async getEventRecommendations(actor, { limit = 6, sport = '', city = '' } = {}) {
    const now = new Date();
    let sportsInterests = [];
    let preferredCity = city.trim();
    let registeredEventIds = [];
    let pastCategoryNames = [];

    if (actor?.id) {
      const uid = BigInt(actor.id);
      const [user, profile, regs] = await Promise.all([
        prisma.user.findUnique({ where: { id: uid }, select: { city: true } }),
        prisma.participantProfile.findUnique({
          where: { userId: uid },
          select: { sportsInterests: true, preferredCity: true },
        }),
        prisma.registration.findMany({
          where: { participantId: uid, status: { not: 'Cancelled' } },
          select: {
            eventId: true,
            event: { select: { category: { select: { name: true } } } },
          },
        }),
      ]);
      sportsInterests = profile?.sportsInterests || [];
      if (!preferredCity) preferredCity = profile?.preferredCity || user?.city || '';
      registeredEventIds = regs.map((r) => r.eventId);
      pastCategoryNames = [
        ...new Set(regs.map((r) => r.event?.category?.name).filter(Boolean)),
      ];
    }

    const candidates = await prisma.event.findMany({
      where: {
        deletedAt: null,
        approvalStatus: 'Approved',
        publicationStatus: 'Published',
        executionStatus: 'Upcoming',
        regCloseDate: { gte: now },
        ...(registeredEventIds.length ? { id: { notIn: registeredEventIds } } : {}),
        ...(sport
          ? { category: { name: { contains: sport, mode: 'insensitive' } } }
          : {}),
      },
      orderBy: [{ isFeatured: 'desc' }, { startDate: 'asc' }],
      take: 40,
      include: {
        category: { select: { id: true, name: true } },
        venue: { select: { name: true, city: true, state: true } },
      },
    });

    const interestSet = new Set(sportsInterests.map((s) => s.toLowerCase()));
    const pastSet = new Set(pastCategoryNames.map((s) => s.toLowerCase()));
    const targetCity = preferredCity.toLowerCase();

    const scored = candidates
      .filter((ev) => ev.maxCapacity > ev.registeredCount || ev.waitlistEnabled)
      .map((ev) => {
        let score = 20;
        const reasons = [];
        const catName = ev.category?.name || '';
        const evCity = ev.venue?.city || '';
        const remaining = Math.max(0, ev.maxCapacity - ev.registeredCount);

        if (catName && interestSet.has(catName.toLowerCase())) {
          score += 35;
          reasons.push(`Matches your interest in ${catName}`);
        } else if (catName && pastSet.has(catName.toLowerCase())) {
          score += 25;
          reasons.push(`Similar to your past ${catName} registrations`);
        }

        if (targetCity && evCity.toLowerCase() === targetCity) {
          score += 25;
          reasons.push(`Hosted in ${evCity}`);
        }

        if (ev.isFeatured) {
          score += 10;
          reasons.push('Featured KhelSetu event');
        }

        if (remaining > 0) {
          score += 10;
          reasons.push(`${remaining} spot${remaining === 1 ? '' : 's'} remaining`);
        } else {
          reasons.push('Waitlist open');
        }

        if (ev.isFree) {
          reasons.push('Free entry');
        }

        return {
          id: toIdString(ev.id),
          title: ev.title,
          slug: ev.slug,
          shortSummary: ev.shortSummary,
          bannerUrl: ev.bannerUrl,
          thumbnailUrl: ev.thumbnailUrl,
          category: catName,
          city: evCity,
          venueName: ev.venue?.name || null,
          startDate: ev.startDate,
          regCloseDate: ev.regCloseDate,
          participationType: ev.participationType,
          isFree: ev.isFree,
          registrationFee: Number(ev.registrationFee || 0),
          maxCapacity: ev.maxCapacity,
          registeredCount: ev.registeredCount,
          matchScore: Math.min(100, score),
          matchReasons: reasons,
        };
      })
      .sort((a, b) => b.matchScore - a.matchScore || new Date(a.startDate) - new Date(b.startDate))
      .slice(0, limit);

    return {
      mode: actor?.id ? 'personalized_rules' : 'public_discovery_rules',
      profileSignals: {
        sportsInterests,
        pastCategories: pastCategoryNames,
        preferredCity: preferredCity || null,
      },
      recommendations: scored,
    };
  },

  /**
   * 16.5 Transparent Rule-Based Risk Alerts scoped to Organizer or Admin.
   */
  async getRiskAlerts(actorId, actorRoles = [], { eventId } = {}) {
    const isAdmin = actorRoles.includes('Admin');
    if (eventId) {
      await assertAuthorizedEvent(actorId, actorRoles, eventId);
    }

    const where = {
      deletedAt: null,
      executionStatus: { in: ['Upcoming', 'Ongoing'] },
      ...(isAdmin ? {} : { organizerId: BigInt(actorId) }),
      ...(eventId ? { id: BigInt(eventId) } : {}),
    };

    const events = await prisma.event.findMany({
      where,
      orderBy: { startDate: 'asc' },
      take: 30,
      include: {
        category: { select: { name: true } },
        venue: { select: { name: true, city: true } },
        budget: true,
        expenses: { where: { isArchived: false }, select: { actualCost: true } },
        volunteerAssignments: { select: { status: true } },
        checklistItems: { select: { isCompleted: true } },
      },
    });

    const nowMs = Date.now();
    const alerts = [];

    for (const ev of events) {
      const evIdStr = toIdString(ev.id);
      const daysUntilStart = Math.ceil((new Date(ev.startDate).getTime() - nowMs) / 86400000);
      const daysUntilRegClose = Math.ceil((new Date(ev.regCloseDate).getTime() - nowMs) / 86400000);
      const fillPct = ev.maxCapacity > 0 ? Math.round((ev.registeredCount / ev.maxCapacity) * 100) : 0;

      // 1. Low Registration Pace
      if (
        ev.publicationStatus === 'Published' &&
        daysUntilStart >= 0 &&
        (daysUntilRegClose <= 7 || daysUntilStart <= 10) &&
        fillPct < 30
      ) {
        alerts.push({
          id: `reg-low-${evIdStr}`,
          eventId: evIdStr,
          eventTitle: ev.title,
          category: 'Registrations',
          severity: daysUntilStart <= 4 ? 'high' : 'medium',
          title: 'Low registration fill rate before deadline',
          detail: `Only ${ev.registeredCount}/${ev.maxCapacity} (${fillPct}%) registered with ${Math.max(0, daysUntilStart)} day(s) until event start.`,
          ruleTriggered: 'Published event within 10 days of start / 7 days of reg close with <30% capacity filled',
          recommendedAction: 'Send targeted announcement or request Featured placement on homepage.',
        });
      }

      // 2. Budget Overrun
      const targetBudget = Number(ev.budget?.targetBudget || 0);
      const actualExpenses = ev.expenses.reduce((sum, x) => sum + Number(x.actualCost || 0), 0);
      if (targetBudget > 0 && actualExpenses > targetBudget) {
        alerts.push({
          id: `budget-over-${evIdStr}`,
          eventId: evIdStr,
          eventTitle: ev.title,
          category: 'Budget',
          severity: 'high',
          title: 'Budget overrun detected',
          detail: `Actual expenses (₹${actualExpenses.toLocaleString('en-IN')}) exceed target budget (₹${targetBudget.toLocaleString('en-IN')}).`,
          ruleTriggered: 'actualExpenses > targetBudget',
          recommendedAction: 'Review line items in Event Budget tab or secure additional sponsorship.',
        });
      } else if (targetBudget > 0 && actualExpenses >= targetBudget * 0.85) {
        alerts.push({
          id: `budget-warn-${evIdStr}`,
          eventId: evIdStr,
          eventTitle: ev.title,
          category: 'Budget',
          severity: 'medium',
          title: 'Budget utilization above 85%',
          detail: `₹${actualExpenses.toLocaleString('en-IN')} spent out of ₹${targetBudget.toLocaleString('en-IN')} target.`,
          ruleTriggered: 'actualExpenses >= 85% of targetBudget',
          recommendedAction: 'Pause non-essential discretionary spend until registration revenue settles.',
        });
      }

      // 3. Volunteer Staffing Shortfall
      const recommendedVols = Math.max(2, Math.ceil((ev.maxCapacity || 50) / 25));
      const activeVols = ev.volunteerAssignments.filter((v) =>
        ['Assigned', 'Accepted', 'InProgress'].includes(v.status)
      ).length;
      if (
        ev.approvalStatus === 'Approved' &&
        daysUntilStart >= 0 &&
        daysUntilStart <= 14 &&
        activeVols < recommendedVols
      ) {
        alerts.push({
          id: `vol-gap-${evIdStr}`,
          eventId: evIdStr,
          eventTitle: ev.title,
          category: 'Staffing',
          severity: daysUntilStart <= 5 ? 'high' : 'medium',
          title: 'Volunteer staffing shortfall',
          detail: `${activeVols} active volunteer(s) assigned vs recommended ${recommendedVols} for capacity ${ev.maxCapacity}.`,
          ruleTriggered: 'Approved event within 14 days with activeVolunteers < ceil(maxCapacity / 25)',
          recommendedAction: 'Review pending volunteer applications or invite volunteers from directory.',
        });
      }

      // 4. Checklist Readiness Gap
      const totalChecklist = ev.checklistItems.length;
      const pendingChecklist = ev.checklistItems.filter((c) => !c.isCompleted).length;
      if (
        ev.approvalStatus === 'Approved' &&
        daysUntilStart >= 0 &&
        daysUntilStart <= 7 &&
        (totalChecklist === 0 || pendingChecklist > 0)
      ) {
        alerts.push({
          id: `chk-gap-${evIdStr}`,
          eventId: evIdStr,
          eventTitle: ev.title,
          category: 'Operations',
          severity: daysUntilStart <= 2 ? 'high' : 'medium',
          title: totalChecklist === 0 ? 'Operations checklist not initialized' : 'Incomplete operations checklist items',
          detail:
            totalChecklist === 0
              ? 'No operational checklist items exist yet with kickoff in <=7 days.'
              : `${pendingChecklist} of ${totalChecklist} checklist items remain incomplete.`,
          ruleTriggered: 'Approved event within 7 days of start with pending/missing checklist items',
          recommendedAction: 'Use AI Event Planner or Operations tab to complete readiness checks.',
        });
      }

      // 5. Venue or Approval Bottleneck
      if (daysUntilStart >= 0 && daysUntilStart <= 10 && (!ev.venueId || ev.approvalStatus === 'Pending')) {
        alerts.push({
          id: `ready-lag-${evIdStr}`,
          eventId: evIdStr,
          eventTitle: ev.title,
          category: 'Approval & Venue',
          severity: 'high',
          title: !ev.venueId ? 'Missing confirmed venue near kickoff' : 'Event still awaiting Admin approval',
          detail: `Event starts in ${daysUntilStart} day(s) with status ${ev.approvalStatus}${!ev.venueId ? ' and no venue selected' : ''}.`,
          ruleTriggered: 'Upcoming event within 10 days missing venue or stuck in Pending approval',
          recommendedAction: !ev.venueId ? 'Select a verified venue in Event Wizard.' : 'Review submission notes or contact Admin reviewer.',
        });
      }
    }

    const severityRank = { high: 0, medium: 1, low: 2 };
    alerts.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

    return {
      generatedAt: new Date().toISOString(),
      scope: isAdmin ? 'Admin Platform Scope' : 'Organizer Events Scope',
      eventsEvaluated: events.length,
      summary: {
        total: alerts.length,
        high: alerts.filter((a) => a.severity === 'high').length,
        medium: alerts.filter((a) => a.severity === 'medium').length,
      },
      alerts,
    };
  },

  /**
   * 16.4 AI Report Generator (summarizes verified analytics data with explicit timestamp & filters).
   */
  async generateAiReportSummary(actorId, actorRoles = [], filters = {}) {
    const isAdmin = actorRoles.includes('Admin');
    const summaryData = await reportsAnalyticsService.getAnalyticsSummary(filters, {
      organizerId: isAdmin ? null : actorId,
    });
    const t = summaryData.totals || {};
    const topSports = (summaryData.registrationsBySport || []).slice(0, 3);
    const topCity = (summaryData.eventsByLocation || [])[0] || null;
    const riskData = await this.getRiskAlerts(actorId, actorRoles, {
      eventId: filters.eventId,
    });

    const headline = `${t.totalEvents || 0} event(s), ${t.totalRegistrations || 0} registration(s), and ₹${Number(t.totalRevenue || 0).toLocaleString('en-IN')} verified revenue across the selected scope.`;

    const narrative = [
      `Across ${t.totalEvents || 0} analyzed event(s), KhelSetu recorded ${t.totalRegistrations || 0} registration(s) with an overall check-in attendance rate of ${t.attendanceRate || 0}% (${t.checkedInCount || 0} checked in).`,
      `Verified payment collections reached ₹${Number(t.totalRevenue || 0).toLocaleString('en-IN')} alongside ₹${Number(t.totalSponsorship || 0).toLocaleString('en-IN')} in sponsorship commitments against ₹${Number(t.totalActualExpenses || 0).toLocaleString('en-IN')} in tracked expenses.`,
      t.feedbackCount > 0
        ? `Participants submitted ${t.feedbackCount} review(s) averaging ${t.averageRating}/5.0.`
        : 'No participant feedback ratings have been recorded yet for these filters.',
      topSports.length
        ? `Top active sports by registration volume: ${topSports.map((s) => `${s.sport} (${s.count})`).join(', ')}.`
        : 'No sport registration breakdown matched the current filter criteria.',
    ].join(' ');

    const highlights = [];
    if (topSports[0]) {
      highlights.push(`Leading Sport: ${topSports[0].sport} (${topSports[0].count} registrations)`);
    }
    if (topCity) {
      highlights.push(`Top Host Location: ${topCity.city} (${topCity.count} events)`);
    }
    if ((t.attendanceRate || 0) >= 75) {
      highlights.push(`Strong Turnout: ${t.attendanceRate}% QR check-in completion rate`);
    }
    if (t.averageRating > 0) {
      highlights.push(`Participant Satisfaction: ${t.averageRating}/5 across ${t.feedbackCount} rating(s)`);
    }

    const attentionPoints = riskData.alerts.slice(0, 5).map((a) => ({
      severity: a.severity,
      eventTitle: a.eventTitle,
      issue: a.title,
      action: a.recommendedAction,
    }));

    return {
      generatedAt: summaryData.generatedAt,
      scope: isAdmin ? 'Admin Platform Reports' : 'Organizer Owned Events Reports',
      filtersApplied: summaryData.filtersApplied,
      headline,
      narrative,
      kpis: t,
      highlights,
      attentionPoints,
      disclaimer:
        'Narrative synthesized strictly from live PostgreSQL analytics aggregates and rule-based operational checks.',
    };
  },

  /**
   * 16.6 Permission-Aware Context Assistant across Visitor, Participant, Volunteer, Organizer & Admin.
   */
  async askContextAssistant(actor, { question, eventId } = {}) {
    const q = String(question || '').trim().toLowerCase();
    const roles = actor?.roles || [];
    const roleScope = roles.includes('Admin')
      ? 'Admin'
      : roles.includes('Organizer')
        ? 'Organizer'
        : roles.includes('Volunteer')
          ? 'Volunteer'
          : roles.includes('Participant')
            ? 'Participant'
            : 'Visitor';

    const links = [{ label: 'Browse Public Events', to: '/events' }];
    const facts = [];
    let answer = '';

    // 1. Optional specific event lookup (permission-checked)
    if (eventId) {
      const ev = await prisma.event.findFirst({
        where: { id: BigInt(eventId), deletedAt: null },
        include: {
          category: { select: { name: true } },
          venue: { select: { name: true, city: true } },
        },
      });
      if (!ev) {
        throw new AppError('Event not found', 404, { code: 'EVENT_NOT_FOUND' });
      }
      const isPublic = ev.approvalStatus === 'Approved' && ev.publicationStatus === 'Published';
      const isOwner = actor?.id && ev.organizerId === BigInt(actor.id);
      if (!isPublic && roleScope !== 'Admin' && !isOwner) {
        throw new AppError('You do not have permission to query details about this event', 403, {
          code: 'FORBIDDEN',
        });
      }
      facts.push(
        `Event: ${ev.title} (${ev.category?.name || 'Sports'})`,
        `Status: ${ev.approvalStatus} / ${ev.publicationStatus} (${ev.executionStatus})`,
        `Capacity: ${ev.registeredCount}/${ev.maxCapacity} (${ev.participationType}${ev.teamSize ? `, team size ${ev.teamSize}` : ''})`,
        `Venue: ${ev.venue ? `${ev.venue.name}, ${ev.venue.city}` : 'TBD'}`
      );
      if (isPublic) {
        links.unshift({ label: 'Open Event Page', to: `/events/${ev.slug}` });
      } else if (isOwner) {
        links.unshift({ label: 'Edit Event Draft', to: `/organizer/events/${ev.id}/edit` });
      }
    }

    // 2. Role-scoped answers
    if (roleScope === 'Admin' && /approval|pending|refund|user|platform|stat|metric/.test(q)) {
      const [pendingApprovals, pendingRefunds, totalUsers, publishedEvents] = await Promise.all([
        prisma.event.count({ where: { deletedAt: null, approvalStatus: 'Pending' } }),
        prisma.refundRequest.count({ where: { status: 'Requested' } }),
        prisma.user.count({ where: { deletedAt: null } }),
        prisma.event.count({ where: { deletedAt: null, publicationStatus: 'Published' } }),
      ]);
      answer = `Platform status (${roleScope} view): there are ${pendingApprovals} pending event approval request(s), ${pendingRefunds} pending refund request(s), ${publishedEvents} published event(s), and ${totalUsers} active user account(s).`;
      facts.push(
        `Pending Approvals: ${pendingApprovals}`,
        `Pending Refunds: ${pendingRefunds}`,
        `Published Events: ${publishedEvents}`
      );
      links.unshift(
        { label: 'Admin Approvals', to: '/admin/events' },
        { label: 'Admin Finance & Refunds', to: '/admin/finance' }
      );
    } else if (roleScope === 'Organizer' && /my event|draft|risk|budget|volunteer|registration|payout|revenue/.test(q)) {
      const uid = BigInt(actor.id);
      const [myTotal, myDrafts, myPending, myPublished, riskRes] = await Promise.all([
        prisma.event.count({ where: { organizerId: uid, deletedAt: null } }),
        prisma.event.count({ where: { organizerId: uid, deletedAt: null, approvalStatus: 'Draft' } }),
        prisma.event.count({ where: { organizerId: uid, deletedAt: null, approvalStatus: 'Pending' } }),
        prisma.event.count({ where: { organizerId: uid, deletedAt: null, publicationStatus: 'Published' } }),
        this.getRiskAlerts(actor.id, roles),
      ]);
      answer = `Your Organizer summary: you own ${myTotal} event(s) (${myDrafts} Draft, ${myPending} Pending review, ${myPublished} Published) and have ${riskRes.summary.total} active risk alert(s) (${riskRes.summary.high} high severity).`;
      facts.push(
        `Owned Events: ${myTotal}`,
        `Drafts: ${myDrafts}`,
        `Active Risk Alerts: ${riskRes.summary.total}`
      );
      links.unshift(
        { label: 'Organizer Dashboard', to: '/organizer' },
        { label: 'AI Intelligence Hub', to: '/organizer/intelligence' }
      );
    } else if (roleScope === 'Participant' && /my registration|bib|qr|certificate|team|payment|refund|recommend/.test(q)) {
      const uid = BigInt(actor.id);
      const [regs, certs, recs] = await Promise.all([
        prisma.registration.findMany({
          where: { participantId: uid, status: { not: 'Cancelled' } },
          take: 5,
          orderBy: { registeredAt: 'desc' },
          include: { event: { select: { title: true, startDate: true } } },
        }),
        prisma.certificate.count({ where: { participantId: uid } }),
        this.getEventRecommendations(actor, { limit: 3 }),
      ]);
      answer = `Your Participant summary: you have ${regs.length} active registration(s), ${certs} issued certificate(s), and ${recs.recommendations.length} personalized upcoming event match(es).`;
      for (const r of regs.slice(0, 3)) {
        facts.push(`${r.event.title}: ${r.status}${r.bibNumber ? ` (BIB ${r.bibNumber})` : ''}`);
      }
      links.unshift(
        { label: 'Participant Dashboard', to: '/participant' },
        { label: 'Teams & Invites', to: '/participant/teams' }
      );
    } else if (roleScope === 'Volunteer' && /shift|task|assign|volunteer|schedule/.test(q)) {
      const uid = BigInt(actor.id);
      const [assignments, openTasks] = await Promise.all([
        prisma.volunteerAssignment.count({ where: { volunteerId: uid } }),
        prisma.volunteerTask.count({
          where: { assignment: { volunteerId: uid }, status: { in: ['Assigned', 'Accepted', 'InProgress'] } },
        }),
      ]);
      answer = `Your Volunteer summary: you have ${assignments} event assignment(s) and ${openTasks} active task(s).`;
      facts.push(`Assignments: ${assignments}`, `Open Tasks: ${openTasks}`);
      links.unshift({ label: 'Volunteer Dashboard', to: '/volunteer' });
    } else {
      // Public-safe Visitor & general platform query
      const now = new Date();
      const [upcomingEvents, faqs, categories] = await Promise.all([
        prisma.event.findMany({
          where: {
            deletedAt: null,
            approvalStatus: 'Approved',
            publicationStatus: 'Published',
            executionStatus: 'Upcoming',
            startDate: { gte: now },
          },
          orderBy: { startDate: 'asc' },
          take: 4,
          include: {
            category: { select: { name: true } },
            venue: { select: { city: true } },
          },
        }),
        prisma.faq.findMany({
          where: { isPublished: true, eventId: null },
          orderBy: { displayOrder: 'asc' },
          take: 10,
        }),
        prisma.eventCategory.findMany({
          where: { isActive: true },
          select: { name: true },
          take: 10,
        }),
      ]);

      const matchingFaq = faqs.find((f) => {
        const words = q.split(/\s+/).filter((w) => w.length >= 4);
        return words.some((w) => `${f.question} ${f.answer}`.toLowerCase().includes(w));
      });

      if (matchingFaq) {
        answer = `${matchingFaq.question} — ${matchingFaq.answer}`;
      } else if (/certificate|verify/.test(q)) {
        answer = 'You can verify any KhelSetu achievement certificate on the public Verify Certificate page using its unique certificate number or verification code.';
        links.unshift({ label: 'Verify Certificate', to: '/certificates/verify' });
      } else if (/refund|cancel/.test(q)) {
        answer = 'Cancellation and refund eligibility depends on each event\'s published cancellation policy. Signed-in participants can submit eligible refund requests from their Registration Detail view.';
      } else {
        answer = `KhelSetu currently lists ${upcomingEvents.length} highlighted upcoming public event(s) across ${categories.length} active sports categories (${categories.map((c) => c.name).slice(0, 5).join(', ')}).${eventId ? ' See specific event facts below.' : ''}`;
      }

      for (const ev of upcomingEvents.slice(0, 3)) {
        facts.push(
          `${ev.title} · ${ev.category?.name || 'Sports'} · ${ev.venue?.city || 'TBD'} (${new Date(ev.startDate).toLocaleDateString('en-IN')})`
        );
      }
      if (/faq|help|support/.test(q)) {
        links.unshift({ label: 'FAQs', to: '/faq' }, { label: 'Contact Support', to: '/contact' });
      }
    }

    return {
      scope: `${roleScope} Permission Scope`,
      answer: answer || 'Here is the verified information available for your current permission scope.',
      facts,
      links: links.slice(0, 4),
      answeredAt: new Date().toISOString(),
    };
  },

  /**
   * 16.7 Consent-Gated Gallery Photo Finder (returns ONLY participantConsentConfirmed = true published media).
   */
  async findConsentedPhotos({ q = '', tag = '', eventId, limit = 24 } = {}) {
    const cleanQ = String(q || '').trim();
    const cleanTag = String(tag || '').trim();

    const where = {
      isPublished: true,
      isArchived: false,
      participantConsentConfirmed: true,
      album: { isPublished: true },
      ...(eventId ? { eventId: BigInt(eventId) } : {}),
      ...(cleanTag ? { tags: { has: cleanTag } } : {}),
      ...(cleanQ
        ? {
            OR: [
              { title: { contains: cleanQ, mode: 'insensitive' } },
              { caption: { contains: cleanQ, mode: 'insensitive' } },
              { event: { title: { contains: cleanQ, mode: 'insensitive' } } },
              { album: { title: { contains: cleanQ, mode: 'insensitive' } } },
              { tags: { has: cleanQ } },
            ],
          }
        : {}),
    };

    const items = await prisma.galleryMedia.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { displayOrder: 'asc' }],
      take: limit,
      include: {
        album: { select: { id: true, title: true, slug: true } },
        event: { select: { id: true, title: true, slug: true } },
      },
    });

    return {
      consentEnforced: true,
      total: items.length,
      media: items.map((m) => ({
        id: toIdString(m.id),
        title: m.title,
        caption: m.caption,
        imageUrl: m.imageUrl,
        tags: m.tags || [],
        participantConsentConfirmed: m.participantConsentConfirmed,
        album: m.album ? { id: toIdString(m.album.id), title: m.album.title, slug: m.album.slug } : null,
        event: m.event ? { id: toIdString(m.event.id), title: m.event.title, slug: m.event.slug } : null,
      })),
    };
  },
};

import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { toIdString } from '../utils/crypto.js';
import { notificationService } from './notification.service.js';

export const DEFAULT_CHECKLIST_ITEMS = [
  { title: 'Venue booked and permissions confirmed', category: 'Venue' },
  { title: 'Medical / first-aid arrangements checked', category: 'Safety' },
  { title: 'Equipment arranged and inspected', category: 'Equipment' },
  { title: 'Officials and volunteers assigned', category: 'Staffing' },
  { title: 'Participant verification and BIB desk prepared', category: 'Check-In' },
  { title: 'Water / refreshments and hospitality arranged', category: 'Hospitality' },
  { title: 'Sponsors and signage confirmed', category: 'Branding' },
  { title: 'Sound, timing and scoreboard systems checked', category: 'Technical' },
  { title: 'Emergency contacts and incident process available', category: 'Safety' },
];

export function computeTournamentPointsTable(matches = []) {
  const table = new Map();

  function ensureEntry(label, groupName) {
    const clean = String(label || '').trim();
    if (!clean || clean === 'BYE' || clean === 'TBD') return null;
    const key = `${groupName || 'Overall'}::${clean}`;
    if (!table.has(key)) {
      table.set(key, {
        competitor: clean,
        groupName: groupName || 'Overall',
        played: 0,
        won: 0,
        draw: 0,
        lost: 0,
        scored: 0,
        conceded: 0,
        diff: 0,
        points: 0,
      });
    }
    return table.get(key);
  }

  for (const m of matches) {
    if (!['Completed', 'Walkover'].includes(m.status)) continue;
    const rowA = ensureEntry(m.competitorALabel, m.groupName);
    const rowB = ensureEntry(m.competitorBLabel, m.groupName);
    const sA = Number(m.scoreA || 0);
    const sB = Number(m.scoreB || 0);

    if (rowA && rowB) {
      rowA.played += 1;
      rowB.played += 1;
      rowA.scored += sA;
      rowA.conceded += sB;
      rowB.scored += sB;
      rowB.conceded += sA;

      if (m.winnerSlot === 'A' || (!m.winnerSlot && sA > sB)) {
        rowA.won += 1;
        rowA.points += 3;
        rowB.lost += 1;
      } else if (m.winnerSlot === 'B' || (!m.winnerSlot && sB > sA)) {
        rowB.won += 1;
        rowB.points += 3;
        rowA.lost += 1;
      } else if (m.winnerSlot === 'Draw' || sA === sB) {
        rowA.draw += 1;
        rowB.draw += 1;
        rowA.points += 1;
        rowB.points += 1;
      }

      rowA.diff = rowA.scored - rowA.conceded;
      rowB.diff = rowB.scored - rowB.conceded;
    }
  }

  return Array.from(table.values()).sort(
    (a, b) => b.points - a.points || b.diff - a.diff || b.scored - a.scored
  );
}

export function serializeMatch(m) {
  return {
    id: toIdString(m.id),
    eventId: toIdString(m.eventId),
    roundId: toIdString(m.roundId),
    matchNumber: m.matchNumber,
    groupName: m.groupName,
    venueArea: m.venueArea,
    scheduledAt: m.scheduledAt,
    status: m.status,
    teamAId: toIdString(m.teamAId),
    participantAId: toIdString(m.participantAId),
    competitorALabel: m.competitorALabel || 'TBD',
    teamBId: toIdString(m.teamBId),
    participantBId: toIdString(m.participantBId),
    competitorBLabel: m.competitorBLabel || 'TBD',
    scoreA: m.scoreA,
    scoreB: m.scoreB,
    scoreDetail: m.scoreDetail,
    winnerSlot: m.winnerSlot,
    winnerLabel: m.winnerLabel,
    nextMatchId: toIdString(m.nextMatchId),
    nextMatchSlot: m.nextMatchSlot,
    notes: m.notes,
  };
}

function serializeSession(s) {
  return {
    id: toIdString(s.id),
    eventId: toIdString(s.eventId),
    title: s.title,
    sessionType: s.sessionType,
    status: s.status,
    description: s.description,
    sessionDate: s.sessionDate ? new Date(s.sessionDate).toISOString().slice(0, 10) : '',
    startTime: s.startTime,
    endTime: s.endTime,
    venueArea: s.venueArea,
    assignedOfficialId: toIdString(s.assignedOfficialId),
    officialName:
      s.officialName ||
      (s.assignedOfficial
        ? `${s.assignedOfficial.firstName} ${s.assignedOfficial.lastName}`
        : null),
    isPublished: s.isPublished,
    displayOrder: s.displayOrder,
  };
}

function serializeVenue(v) {
  if (!v) return null;
  return {
    id: toIdString(v.id),
    name: v.name,
    addressLine: v.addressLine,
    city: v.city,
    state: v.state,
    postalCode: v.postalCode,
    mapLink: v.mapLink,
    contactPerson: v.contactPerson,
    contactPhone: v.contactPhone,
    capacity: v.capacity,
    courtIdentifiers: v.courtIdentifiers || [],
    facilities: v.facilities,
    accessibilityInfo: v.accessibilityInfo,
    bookingStatus: v.bookingStatus || 'Available',
    imageUrls: v.imageUrls || [],
    instructions: v.instructions,
    isActive: v.isActive,
  };
}

async function assertOperationsAccess(actorId, actorRoles = [], eventId) {
  const eid = BigInt(eventId);
  const event = await prisma.event.findFirst({
    where: { id: eid, deletedAt: null },
    include: {
      venue: true,
      category: { select: { id: true, name: true } },
    },
  });
  if (!event) {
    throw new AppError('Event not found', 404, { code: 'EVENT_NOT_FOUND' });
  }
  if (actorRoles.includes('Admin') || event.organizerId === BigInt(actorId)) {
    return {
      event,
      roleScope: actorRoles.includes('Admin') ? 'Admin' : 'Organizer',
    };
  }
  throw new AppError('You do not have permission to manage operations for this event', 403, {
    code: 'FORBIDDEN',
  });
}

async function ensureDefaultChecklist(eventId) {
  const count = await prisma.eventChecklistItem.count({ where: { eventId } });
  if (count === 0) {
    await prisma.eventChecklistItem.createMany({
      data: DEFAULT_CHECKLIST_ITEMS.map((item, idx) => ({
        eventId,
        title: item.title,
        category: item.category,
        displayOrder: idx + 1,
      })),
    });
  }
}

export const operationsService = {
  // === 10.5 CONSOLIDATED EVENT-DAY CONTROL PANEL ===
  async getControlPanel(actorId, actorRoles, eventId) {
    const { event, roleScope } = await assertOperationsAccess(actorId, actorRoles, eventId);
    await ensureDefaultChecklist(event.id);

    const [
      registrations,
      volunteers,
      schedules,
      rounds,
      matches,
      announcements,
      checklistItems,
      incidents,
      venues,
    ] = await Promise.all([
      prisma.registration.findMany({
        where: { eventId: event.id, status: { not: 'Cancelled' } },
        orderBy: { registeredAt: 'asc' },
        include: {
          participant: {
            select: { id: true, firstName: true, lastName: true, email: true, phoneNo: true },
          },
          team: { select: { id: true, teamName: true } },
        },
      }),
      prisma.volunteerAssignment.findMany({
        where: { eventId: event.id },
        include: {
          tasks: true,
          volunteer: { select: { id: true, firstName: true, lastName: true, phoneNo: true } },
        },
      }),
      prisma.eventSchedule.findMany({
        where: { eventId: event.id },
        orderBy: [{ sessionDate: 'asc' }, { startTime: 'asc' }, { displayOrder: 'asc' }],
        include: { assignedOfficial: { select: { firstName: true, lastName: true } } },
      }),
      prisma.tournamentRound.findMany({
        where: { eventId: event.id },
        orderBy: [{ roundNumber: 'asc' }, { id: 'asc' }],
      }),
      prisma.tournamentMatch.findMany({
        where: { eventId: event.id },
        orderBy: [{ roundId: 'asc' }, { matchNumber: 'asc' }],
      }),
      prisma.eventAnnouncement.findMany({
        where: { eventId: event.id },
        orderBy: { sentAt: 'desc' },
        take: 15,
      }),
      prisma.eventChecklistItem.findMany({
        where: { eventId: event.id },
        orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }],
        include: { completedBy: { select: { firstName: true, lastName: true } } },
      }),
      prisma.eventIncident.findMany({
        where: { eventId: event.id },
        orderBy: { createdAt: 'desc' },
        include: { reportedBy: { select: { firstName: true, lastName: true } } },
      }),
      prisma.venue.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    const confirmedRegs = registrations.filter((r) => r.status === 'Confirmed');
    const presentParticipants = confirmedRegs
      .filter((r) => r.attendanceStatus === 'CheckedIn')
      .map((r) => ({
        id: toIdString(r.id),
        registrationCode: r.registrationCode,
        bibNumber: r.bibNumber,
        name: `${r.participant.firstName} ${r.participant.lastName}`,
        teamName: r.team?.teamName || null,
      }));
    const pendingParticipants = confirmedRegs
      .filter((r) => r.attendanceStatus === 'NotCheckedIn')
      .map((r) => ({
        id: toIdString(r.id),
        registrationCode: r.registrationCode,
        bibNumber: r.bibNumber,
        name: `${r.participant.firstName} ${r.participant.lastName}`,
        phoneNo: r.participant.phoneNo,
        teamName: r.team?.teamName || null,
      }));

    const activeVolunteers = volunteers.filter((v) =>
      ['Assigned', 'Accepted', 'InProgress', 'Completed'].includes(v.status)
    );
    const allVolTasks = volunteers.flatMap((v) => v.tasks || []);
    const completedChecklistCount = checklistItems.filter((c) => c.isCompleted).length;

    const serializedMatches = matches.map(serializeMatch);
    const pointsTable = computeTournamentPointsTable(serializedMatches);

    const emergencyContacts = Array.isArray(event.emergencyContactsJson)
      ? event.emergencyContactsJson
      : [
          ...(event.venue?.contactPerson
            ? [
                {
                  role: 'Venue Coordinator',
                  name: event.venue.contactPerson,
                  phone: event.venue.contactPhone || 'On-site Desk',
                },
              ]
            : []),
        ];

    return {
      roleScope,
      event: {
        id: toIdString(event.id),
        title: event.title,
        slug: event.slug,
        participationType: event.participationType,
        tournamentFormat: event.tournamentFormat,
        executionStatus: event.executionStatus,
        startDate: event.startDate,
        endDate: event.endDate,
        categoryName: event.category?.name || null,
      },
      venue: serializeVenue(event.venue),
      venues: venues.map(serializeVenue),
      metrics: {
        totalActiveRegistrations: registrations.length,
        confirmedCount: confirmedRegs.length,
        checkedInCount: presentParticipants.length,
        pendingCheckInCount: pendingParticipants.length,
        absentCount: confirmedRegs.filter((r) => r.attendanceStatus === 'Absent').length,
        volunteersAssigned: activeVolunteers.length,
        volunteersCheckedIn: activeVolunteers.filter((v) => Boolean(v.checkedInAt)).length,
        volunteerTasksTotal: allVolTasks.length,
        volunteerTasksCompleted: allVolTasks.filter((t) => t.status === 'Completed').length,
        checklistTotal: checklistItems.length,
        checklistCompleted: completedChecklistCount,
        checklistPercent:
          checklistItems.length > 0
            ? Math.round((completedChecklistCount / checklistItems.length) * 100)
            : 0,
        openIncidentsCount: incidents.filter((i) => i.status !== 'Resolved').length,
      },
      presentParticipants,
      pendingParticipants,
      volunteerSummary: volunteers.map((v) => ({
        id: toIdString(v.id),
        name: `${v.volunteer.firstName} ${v.volunteer.lastName}`,
        phoneNo: v.volunteer.phoneNo,
        roleTitle: v.roleTitle,
        department: v.department,
        status: v.status,
        checkedInAt: v.checkedInAt,
        checkedOutAt: v.checkedOutAt,
        tasksCount: (v.tasks || []).length,
        tasksCompleted: (v.tasks || []).filter((t) => t.status === 'Completed').length,
      })),
      schedules: schedules.map(serializeSession),
      tournament: {
        rounds: rounds.map((r) => ({
          id: toIdString(r.id),
          name: r.name,
          roundNumber: r.roundNumber,
          format: r.format,
          groupName: r.groupName,
          matches: serializedMatches.filter((m) => m.roundId === toIdString(r.id)),
        })),
        pointsTable,
        eligibleCompetitors: [
          ...new Map(
            confirmedRegs.map((r) =>
              r.team
                ? [
                    `team-${r.team.id}`,
                    {
                      label: r.team.teamName,
                      teamId: toIdString(r.team.id),
                      participantId: null,
                    },
                  ]
                : [
                    `user-${r.participant.id}`,
                    {
                      label: `${r.participant.firstName} ${r.participant.lastName}`,
                      teamId: null,
                      participantId: toIdString(r.participant.id),
                    },
                  ]
            )
          ).values(),
        ],
      },
      announcements: announcements.map((a) => ({
        id: toIdString(a.id),
        title: a.title,
        message: a.message,
        audience: a.audience,
        sentAt: a.sentAt,
      })),
      checklist: checklistItems.map((c) => ({
        id: toIdString(c.id),
        title: c.title,
        category: c.category,
        isCompleted: c.isCompleted,
        ownerName: c.ownerName,
        notes: c.notes,
        completedAt: c.completedAt,
        completedByName: c.completedBy
          ? `${c.completedBy.firstName} ${c.completedBy.lastName}`
          : null,
      })),
      emergencyContacts,
      incidents: incidents.map((i) => ({
        id: toIdString(i.id),
        title: i.title,
        severity: i.severity,
        category: i.category,
        location: i.location,
        description: i.description,
        emergencyContactUsed: i.emergencyContactUsed,
        status: i.status,
        resolutionNotes: i.resolutionNotes,
        resolvedAt: i.resolvedAt,
        reportedByName: i.reportedBy
          ? `${i.reportedBy.firstName} ${i.reportedBy.lastName}`
          : 'Staff',
        createdAt: i.createdAt,
      })),
    };
  },

  // === 10.1 EVENT SCHEDULE ===
  async createSession(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const { event } = await assertOperationsAccess(actorId, actorRoles, eventId);
    const maxOrder = await prisma.eventSchedule.count({ where: { eventId: event.id } });
    const created = await prisma.eventSchedule.create({
      data: {
        eventId: event.id,
        title: payload.title,
        sessionType: payload.sessionType,
        status: payload.status,
        description: payload.description || null,
        sessionDate: new Date(payload.sessionDate),
        startTime: payload.startTime,
        endTime: payload.endTime || null,
        venueArea: payload.venueArea || null,
        assignedOfficialId: payload.assignedOfficialId ? BigInt(payload.assignedOfficialId) : null,
        officialName: payload.officialName || null,
        isPublished: payload.isPublished ?? true,
        displayOrder: maxOrder + 1,
      },
      include: { assignedOfficial: { select: { firstName: true, lastName: true } } },
    });

    await recordAuditLog({
      actorId,
      action: 'OPS_CREATED_SCHEDULE_SESSION',
      entityType: 'EventSchedule',
      entityId: created.id,
      details: { eventId, title: created.title, sessionType: created.sessionType },
      ipAddress,
    });
    return serializeSession(created);
  },

  async updateSession(actorId, actorRoles, eventId, sessionId, payload, { ipAddress } = {}) {
    const { event } = await assertOperationsAccess(actorId, actorRoles, eventId);
    const existing = await prisma.eventSchedule.findFirst({
      where: { id: BigInt(sessionId), eventId: event.id },
    });
    if (!existing) {
      throw new AppError('Schedule session not found', 404, { code: 'SESSION_NOT_FOUND' });
    }

    const updated = await prisma.eventSchedule.update({
      where: { id: existing.id },
      data: {
        ...(payload.title !== undefined ? { title: payload.title } : {}),
        ...(payload.sessionType !== undefined ? { sessionType: payload.sessionType } : {}),
        ...(payload.status !== undefined ? { status: payload.status } : {}),
        ...(payload.description !== undefined ? { description: payload.description } : {}),
        ...(payload.sessionDate !== undefined
          ? { sessionDate: new Date(payload.sessionDate) }
          : {}),
        ...(payload.startTime !== undefined ? { startTime: payload.startTime } : {}),
        ...(payload.endTime !== undefined ? { endTime: payload.endTime } : {}),
        ...(payload.venueArea !== undefined ? { venueArea: payload.venueArea } : {}),
        ...(payload.officialName !== undefined ? { officialName: payload.officialName } : {}),
        ...(payload.isPublished !== undefined ? { isPublished: payload.isPublished } : {}),
      },
      include: { assignedOfficial: { select: { firstName: true, lastName: true } } },
    });

    await recordAuditLog({
      actorId,
      action: 'OPS_UPDATED_SCHEDULE_SESSION',
      entityType: 'EventSchedule',
      entityId: updated.id,
      details: payload,
      ipAddress,
    });
    return serializeSession(updated);
  },

  async deleteSession(actorId, actorRoles, eventId, sessionId) {
    const { event } = await assertOperationsAccess(actorId, actorRoles, eventId);
    const existing = await prisma.eventSchedule.findFirst({
      where: { id: BigInt(sessionId), eventId: event.id },
    });
    if (!existing) {
      throw new AppError('Schedule session not found', 404, { code: 'SESSION_NOT_FOUND' });
    }
    await prisma.eventSchedule.delete({ where: { id: existing.id } });
    return { deletedId: toIdString(existing.id) };
  },

  async publishScheduleAndNotify(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const { event } = await assertOperationsAccess(actorId, actorRoles, eventId);

    const announcement = await prisma.$transaction(async (tx) => {
      await tx.eventSchedule.updateMany({
        where: { eventId: event.id },
        data: { isPublished: true },
      });
      return tx.eventAnnouncement.create({
        data: {
          eventId: event.id,
          authorId: BigInt(actorId),
          title: payload.announcementTitle,
          message: payload.message,
          audience: 'All',
        },
      });
    });

    await recordAuditLog({
      actorId,
      action: 'OPS_PUBLISHED_SCHEDULE_NOTIFIED',
      entityType: 'Event',
      entityId: event.id,
      details: { announcementId: toIdString(announcement.id) },
      ipAddress,
    });

    const [regs, vols] = await Promise.all([
      prisma.registration.findMany({
        where: { eventId: event.id, status: { in: ['Confirmed', 'Waitlisted'] } },
        select: { participantId: true },
      }),
      prisma.volunteerAssignment.findMany({
        where: { eventId: event.id, status: { in: ['Assigned', 'Accepted', 'InProgress'] } },
        select: { volunteerId: true },
      }),
    ]);
    await notificationService
      .dispatchMany(
        [...regs.map((r) => r.participantId), ...vols.map((v) => v.volunteerId)],
        {
          eventId: event.id,
          actorId,
          triggerType: 'ScheduleChanged',
          title: `${event.title}: ${payload.announcementTitle}`,
          message: payload.message,
          linkUrl: `/events/${event.slug}`,
        }
      )
      .catch(() => null);

    return {
      published: true,
      announcement: {
        id: toIdString(announcement.id),
        title: announcement.title,
        message: announcement.message,
        sentAt: announcement.sentAt,
      },
    };
  },

  // === 10.2 TOURNAMENT & MATCH MANAGEMENT ===
  async createRound(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const { event } = await assertOperationsAccess(actorId, actorRoles, eventId);
    const round = await prisma.tournamentRound.create({
      data: {
        eventId: event.id,
        name: payload.name,
        roundNumber: payload.roundNumber,
        format: payload.format,
        groupName: payload.groupName || null,
      },
    });
    await prisma.event.update({
      where: { id: event.id },
      data: { tournamentFormat: payload.format },
    });
    await recordAuditLog({
      actorId,
      action: 'OPS_CREATED_TOURNAMENT_ROUND',
      entityType: 'TournamentRound',
      entityId: round.id,
      details: { eventId, name: round.name, format: round.format },
      ipAddress,
    });
    return {
      id: toIdString(round.id),
      eventId: toIdString(round.eventId),
      name: round.name,
      roundNumber: round.roundNumber,
      format: round.format,
      groupName: round.groupName,
    };
  },

  async createMatch(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const { event } = await assertOperationsAccess(actorId, actorRoles, eventId);
    const round = await prisma.tournamentRound.findFirst({
      where: { id: BigInt(payload.roundId), eventId: event.id },
    });
    if (!round) {
      throw new AppError('Tournament round not found for this event', 404, {
        code: 'ROUND_NOT_FOUND',
      });
    }

    const match = await prisma.tournamentMatch.create({
      data: {
        eventId: event.id,
        roundId: round.id,
        matchNumber: payload.matchNumber,
        groupName: payload.groupName || round.groupName || null,
        venueArea: payload.venueArea || null,
        scheduledAt: payload.scheduledAt ? new Date(payload.scheduledAt) : null,
        teamAId: payload.teamAId ? BigInt(payload.teamAId) : null,
        participantAId: payload.participantAId ? BigInt(payload.participantAId) : null,
        competitorALabel: payload.competitorALabel || 'TBD',
        teamBId: payload.teamBId ? BigInt(payload.teamBId) : null,
        participantBId: payload.participantBId ? BigInt(payload.participantBId) : null,
        competitorBLabel: payload.competitorBLabel || 'TBD',
        notes: payload.notes || null,
      },
    });

    await recordAuditLog({
      actorId,
      action: 'OPS_CREATED_MATCH',
      entityType: 'TournamentMatch',
      entityId: match.id,
      details: { eventId, roundId: toIdString(round.id) },
      ipAddress,
    });

    return serializeMatch(match);
  },

  async generateFixtures(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const { event } = await assertOperationsAccess(actorId, actorRoles, eventId);

    let competitors = Array.isArray(payload.competitors) ? [...payload.competitors] : [];
    if (competitors.length === 0) {
      const confirmedRegs = await prisma.registration.findMany({
        where: { eventId: event.id, status: 'Confirmed' },
        include: {
          participant: { select: { id: true, firstName: true, lastName: true } },
          team: { select: { id: true, teamName: true } },
        },
        orderBy: { registeredAt: 'asc' },
      });
      const seen = new Set();
      for (const r of confirmedRegs) {
        if (r.team && !seen.has(`t-${r.team.id}`)) {
          seen.add(`t-${r.team.id}`);
          competitors.push({
            label: r.team.teamName,
            teamId: Number(r.team.id),
            participantId: null,
          });
        } else if (!r.team && !seen.has(`p-${r.participant.id}`)) {
          seen.add(`p-${r.participant.id}`);
          competitors.push({
            label: `${r.participant.firstName} ${r.participant.lastName}`,
            teamId: null,
            participantId: Number(r.participant.id),
          });
        }
      }
    }

    if (competitors.length < 2) {
      throw new AppError(
        'Provide at least 2 competitors/teams or ensure at least 2 confirmed registrations exist',
        400,
        { code: 'NOT_ENOUGH_COMPETITORS' }
      );
    }

    const baseDate = payload.startTimeIso ? new Date(payload.startTimeIso) : new Date(event.startDate);

    const createdResult = await prisma.$transaction(async (tx) => {
      if (payload.clearExisting) {
        await tx.tournamentRound.deleteMany({ where: { eventId: event.id } });
      }
      await tx.event.update({
        where: { id: event.id },
        data: { tournamentFormat: payload.format },
      });

      if (payload.format === 'Knockout') {
        // Build power-of-2 single elimination tree with auto-linked nextMatchId
        let size = 2;
        while (size < competitors.length) size *= 2;
        const padded = [...competitors];
        while (padded.length < size) padded.push({ label: 'BYE', teamId: null, participantId: null });

        const totalRounds = Math.log2(size);
        const roundsList = [];
        for (let rIdx = 0; rIdx < totalRounds; rIdx += 1) {
          const roundNum = rIdx + 1;
          const remaining = totalRounds - rIdx;
          const name =
            remaining === 1
              ? 'Final'
              : remaining === 2
                ? 'Semi-Finals'
                : remaining === 3
                  ? 'Quarter-Finals'
                  : `Round ${roundNum}`;
          const roundRow = await tx.tournamentRound.create({
            data: {
              eventId: event.id,
              name,
              roundNumber: roundNum,
              format: 'Knockout',
              groupName: payload.groupName || null,
            },
          });
          roundsList.push({ roundRow, matchCount: size / 2 ** roundNum });
        }

        // Create rounds top-down (Final -> Semis -> Round 1) so nextMatchId is known immediately
        const createdByRound = new Array(totalRounds);
        for (let rIdx = totalRounds - 1; rIdx >= 0; rIdx -= 1) {
          const { roundRow, matchCount } = roundsList[rIdx];
          createdByRound[rIdx] = [];
          for (let m = 0; m < matchCount; m += 1) {
            const nextParent = rIdx < totalRounds - 1 ? createdByRound[rIdx + 1][Math.floor(m / 2)] : null;
            const nextSlot = nextParent ? (m % 2 === 0 ? 'A' : 'B') : null;
            const isFirstRound = rIdx === 0;
            const compA = isFirstRound ? padded[m * 2] : { label: 'TBD', teamId: null, participantId: null };
            const compB = isFirstRound ? padded[m * 2 + 1] : { label: 'TBD', teamId: null, participantId: null };

            const createdMatch = await tx.tournamentMatch.create({
              data: {
                eventId: event.id,
                roundId: roundRow.id,
                matchNumber: m + 1,
                groupName: payload.groupName || null,
                venueArea: payload.venueArea || event.venue?.courtIdentifiers?.[0] || null,
                scheduledAt: new Date(baseDate.getTime() + (rIdx * 60 + m * 20) * 60000),
                teamAId: compA.teamId ? BigInt(compA.teamId) : null,
                participantAId: compA.participantId ? BigInt(compA.participantId) : null,
                competitorALabel: compA.label,
                teamBId: compB.teamId ? BigInt(compB.teamId) : null,
                participantBId: compB.participantId ? BigInt(compB.participantId) : null,
                competitorBLabel: compB.label,
                nextMatchId: nextParent ? nextParent.id : null,
                nextMatchSlot: nextSlot,
              },
            });
            createdByRound[rIdx].push(createdMatch);
          }
        }

        // Auto-advance Round 1 BYE matchups
        for (const r1m of createdByRound[0]) {
          const isByeB = r1m.competitorBLabel === 'BYE' && r1m.competitorALabel !== 'BYE';
          const isByeA = r1m.competitorALabel === 'BYE' && r1m.competitorBLabel !== 'BYE';
          if (isByeB || isByeA) {
            const winSlot = isByeB ? 'A' : 'B';
            const winLabel = winSlot === 'A' ? r1m.competitorALabel : r1m.competitorBLabel;
            const winTeamId = winSlot === 'A' ? r1m.teamAId : r1m.teamBId;
            const winPartId = winSlot === 'A' ? r1m.participantAId : r1m.participantBId;

            await tx.tournamentMatch.update({
              where: { id: r1m.id },
              data: {
                status: 'Walkover',
                winnerSlot: winSlot,
                winnerLabel: winLabel,
                scoreDetail: 'BYE Walkover',
              },
            });
            if (r1m.nextMatchId) {
              await tx.tournamentMatch.update({
                where: { id: r1m.nextMatchId },
                data:
                  r1m.nextMatchSlot === 'A'
                    ? { competitorALabel: winLabel, teamAId: winTeamId, participantAId: winPartId }
                    : { competitorBLabel: winLabel, teamBId: winTeamId, participantBId: winPartId },
              });
            }
          }
        }

        return { roundsCount: roundsList.length, matchesCount: size - 1 };
      }

      // RoundRobin or GroupStage
      const groupName = payload.groupName || (payload.format === 'GroupStage' ? 'Group A' : 'League');
      const roundRow = await tx.tournamentRound.create({
        data: {
          eventId: event.id,
          name: `${groupName} Fixtures`,
          roundNumber: 1,
          format: payload.format,
          groupName,
        },
      });
      let matchNo = 1;
      for (let i = 0; i < competitors.length; i += 1) {
        for (let j = i + 1; j < competitors.length; j += 1) {
          const a = competitors[i];
          const b = competitors[j];
          await tx.tournamentMatch.create({
            data: {
              eventId: event.id,
              roundId: roundRow.id,
              matchNumber: matchNo,
              groupName,
              venueArea: payload.venueArea || event.venue?.courtIdentifiers?.[0] || null,
              scheduledAt: new Date(baseDate.getTime() + (matchNo - 1) * 30 * 60000),
              teamAId: a.teamId ? BigInt(a.teamId) : null,
              participantAId: a.participantId ? BigInt(a.participantId) : null,
              competitorALabel: a.label,
              teamBId: b.teamId ? BigInt(b.teamId) : null,
              participantBId: b.participantId ? BigInt(b.participantId) : null,
              competitorBLabel: b.label,
            },
          });
          matchNo += 1;
        }
      }
      return { roundsCount: 1, matchesCount: matchNo - 1 };
    });

    await recordAuditLog({
      actorId,
      action: 'OPS_GENERATED_FIXTURES',
      entityType: 'Event',
      entityId: event.id,
      details: { format: payload.format, ...createdResult },
      ipAddress,
    });
    return createdResult;
  },

  async updateMatch(actorId, actorRoles, eventId, matchId, payload, { ipAddress } = {}) {
    const { event } = await assertOperationsAccess(actorId, actorRoles, eventId);
    const existing = await prisma.tournamentMatch.findFirst({
      where: { id: BigInt(matchId), eventId: event.id },
    });
    if (!existing) {
      throw new AppError('Tournament match not found', 404, { code: 'MATCH_NOT_FOUND' });
    }

    const nextA = payload.competitorALabel ?? existing.competitorALabel;
    const nextB = payload.competitorBLabel ?? existing.competitorBLabel;
    let nextWinnerSlot = payload.winnerSlot !== undefined ? payload.winnerSlot : existing.winnerSlot;
    let nextStatus = payload.status ?? existing.status;

    if (nextWinnerSlot && nextStatus !== 'Completed' && nextStatus !== 'Walkover') {
      nextStatus = 'Completed';
    }

    let winnerLabel = existing.winnerLabel;
    let winTeamId = null;
    let winPartId = null;

    if (nextWinnerSlot === 'A') {
      winnerLabel = nextA;
      winTeamId = existing.teamAId;
      winPartId = existing.participantAId;
    } else if (nextWinnerSlot === 'B') {
      winnerLabel = nextB;
      winTeamId = existing.teamBId;
      winPartId = existing.participantBId;
    } else if (nextWinnerSlot === 'Draw') {
      winnerLabel = 'Draw';
    }

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.tournamentMatch.update({
        where: { id: existing.id },
        data: {
          ...(payload.status !== undefined || nextWinnerSlot ? { status: nextStatus } : {}),
          ...(payload.venueArea !== undefined ? { venueArea: payload.venueArea } : {}),
          ...(payload.scheduledAt !== undefined
            ? { scheduledAt: payload.scheduledAt ? new Date(payload.scheduledAt) : null }
            : {}),
          ...(payload.competitorALabel !== undefined ? { competitorALabel: nextA } : {}),
          ...(payload.competitorBLabel !== undefined ? { competitorBLabel: nextB } : {}),
          ...(payload.scoreA !== undefined ? { scoreA: payload.scoreA } : {}),
          ...(payload.scoreB !== undefined ? { scoreB: payload.scoreB } : {}),
          ...(payload.scoreDetail !== undefined ? { scoreDetail: payload.scoreDetail } : {}),
          ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
          ...(nextWinnerSlot !== undefined
            ? { winnerSlot: nextWinnerSlot, winnerLabel }
            : {}),
        },
      });

      // Advance knockout bracket winner to nextMatchId automatically
      if (existing.nextMatchId && (nextWinnerSlot === 'A' || nextWinnerSlot === 'B')) {
        await tx.tournamentMatch.update({
          where: { id: existing.nextMatchId },
          data:
            existing.nextMatchSlot === 'A'
              ? {
                  competitorALabel: winnerLabel,
                  teamAId: winTeamId,
                  participantAId: winPartId,
                }
              : {
                  competitorBLabel: winnerLabel,
                  teamBId: winTeamId,
                  participantBId: winPartId,
                },
        });
      }

      return saved;
    });

    await recordAuditLog({
      actorId,
      action: 'OPS_UPDATED_MATCH',
      entityType: 'TournamentMatch',
      entityId: updated.id,
      details: { eventId, status: updated.status, winnerSlot: updated.winnerSlot },
      ipAddress,
    });

    return {
      match: serializeMatch(updated),
      advancedToNextMatchId:
        existing.nextMatchId && (nextWinnerSlot === 'A' || nextWinnerSlot === 'B')
          ? toIdString(existing.nextMatchId)
          : null,
    };
  },

  // === 10.3 VENUE MANAGEMENT ===
  async listVenues() {
    const venues = await prisma.venue.findMany({ orderBy: { name: 'asc' } });
    return venues.map(serializeVenue);
  },

  async createVenue(actorId, payload, { ipAddress } = {}) {
    const saved = await prisma.venue.create({
      data: {
        name: payload.name,
        addressLine: payload.addressLine,
        city: payload.city,
        state: payload.state,
        postalCode: payload.postalCode || null,
        mapLink: payload.mapLink || null,
        contactPerson: payload.contactPerson || null,
        contactPhone: payload.contactPhone || null,
        capacity: payload.capacity ?? null,
        courtIdentifiers: payload.courtIdentifiers || [],
        facilities: payload.facilities || null,
        accessibilityInfo: payload.accessibilityInfo || null,
        bookingStatus: payload.bookingStatus || 'Available',
        imageUrls: payload.imageUrls || [],
        instructions: payload.instructions || null,
        isActive: payload.isActive ?? true,
      },
    });
    await recordAuditLog({
      actorId,
      action: 'OPS_CREATED_VENUE',
      entityType: 'Venue',
      entityId: saved.id,
      details: { name: saved.name, city: saved.city },
      ipAddress,
    });
    return serializeVenue(saved);
  },

  async updateVenue(actorId, venueId, payload, { ipAddress } = {}) {
    const existing = await prisma.venue.findUnique({ where: { id: BigInt(venueId) } });
    if (!existing) throw new AppError('Venue not found', 404, { code: 'VENUE_NOT_FOUND' });

    const updated = await prisma.venue.update({
      where: { id: existing.id },
      data: {
        ...(payload.name !== undefined ? { name: payload.name } : {}),
        ...(payload.addressLine !== undefined ? { addressLine: payload.addressLine } : {}),
        ...(payload.city !== undefined ? { city: payload.city } : {}),
        ...(payload.state !== undefined ? { state: payload.state } : {}),
        ...(payload.postalCode !== undefined ? { postalCode: payload.postalCode } : {}),
        ...(payload.mapLink !== undefined ? { mapLink: payload.mapLink } : {}),
        ...(payload.contactPerson !== undefined ? { contactPerson: payload.contactPerson } : {}),
        ...(payload.contactPhone !== undefined ? { contactPhone: payload.contactPhone } : {}),
        ...(payload.capacity !== undefined ? { capacity: payload.capacity } : {}),
        ...(payload.courtIdentifiers !== undefined
          ? { courtIdentifiers: payload.courtIdentifiers }
          : {}),
        ...(payload.facilities !== undefined ? { facilities: payload.facilities } : {}),
        ...(payload.accessibilityInfo !== undefined
          ? { accessibilityInfo: payload.accessibilityInfo }
          : {}),
        ...(payload.bookingStatus !== undefined ? { bookingStatus: payload.bookingStatus } : {}),
        ...(payload.imageUrls !== undefined ? { imageUrls: payload.imageUrls } : {}),
        ...(payload.instructions !== undefined ? { instructions: payload.instructions } : {}),
        ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}),
      },
    });
    await recordAuditLog({
      actorId,
      action: 'OPS_UPDATED_VENUE',
      entityType: 'Venue',
      entityId: updated.id,
      details: { name: updated.name },
      ipAddress,
    });
    return serializeVenue(updated);
  },

  // === 10.4 OPERATIONS CHECKLIST ===
  async createChecklistItem(actorId, actorRoles, eventId, payload) {
    const { event } = await assertOperationsAccess(actorId, actorRoles, eventId);
    const count = await prisma.eventChecklistItem.count({ where: { eventId: event.id } });
    const created = await prisma.eventChecklistItem.create({
      data: {
        eventId: event.id,
        title: payload.title,
        category: payload.category || 'Logistics',
        ownerName: payload.ownerName || null,
        notes: payload.notes || null,
        displayOrder: count + 1,
      },
    });
    return {
      id: toIdString(created.id),
      title: created.title,
      category: created.category,
      isCompleted: created.isCompleted,
      ownerName: created.ownerName,
      notes: created.notes,
    };
  },

  async updateChecklistItem(actorId, actorRoles, eventId, itemId, payload, { ipAddress } = {}) {
    const { event } = await assertOperationsAccess(actorId, actorRoles, eventId);
    const existing = await prisma.eventChecklistItem.findFirst({
      where: { id: BigInt(itemId), eventId: event.id },
    });
    if (!existing) throw new AppError('Checklist item not found', 404, { code: 'NOT_FOUND' });

    const completedFlag =
      payload.isCompleted !== undefined ? payload.isCompleted : existing.isCompleted;

    const updated = await prisma.eventChecklistItem.update({
      where: { id: existing.id },
      data: {
        ...(payload.isCompleted !== undefined
          ? {
              isCompleted: completedFlag,
              completedById: completedFlag ? BigInt(actorId) : null,
              completedAt: completedFlag ? new Date() : null,
            }
          : {}),
        ...(payload.ownerName !== undefined ? { ownerName: payload.ownerName } : {}),
        ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
      },
    });

    await recordAuditLog({
      actorId,
      action: 'OPS_UPDATED_CHECKLIST_ITEM',
      entityType: 'EventChecklistItem',
      entityId: updated.id,
      details: { isCompleted: updated.isCompleted },
      ipAddress,
    });

    return {
      id: toIdString(updated.id),
      title: updated.title,
      isCompleted: updated.isCompleted,
      ownerName: updated.ownerName,
      notes: updated.notes,
      completedAt: updated.completedAt,
    };
  },

  // === 10.5 EMERGENCY CONTACTS & INCIDENTS ===
  async updateEmergencyContacts(actorId, actorRoles, eventId, payload) {
    const { event } = await assertOperationsAccess(actorId, actorRoles, eventId);
    await prisma.event.update({
      where: { id: event.id },
      data: { emergencyContactsJson: payload.contacts },
    });
    return { contacts: payload.contacts };
  },

  async reportIncident(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const { event } = await assertOperationsAccess(actorId, actorRoles, eventId);
    const created = await prisma.eventIncident.create({
      data: {
        eventId: event.id,
        reportedById: BigInt(actorId),
        title: payload.title,
        severity: payload.severity,
        category: payload.category,
        location: payload.location || null,
        description: payload.description,
        emergencyContactUsed: payload.emergencyContactUsed || null,
        status: 'Open',
      },
    });
    await recordAuditLog({
      actorId,
      action: 'OPS_REPORTED_INCIDENT',
      entityType: 'EventIncident',
      entityId: created.id,
      details: { eventId, severity: created.severity, category: created.category },
      ipAddress,
    });
    return {
      id: toIdString(created.id),
      title: created.title,
      severity: created.severity,
      category: created.category,
      status: created.status,
      createdAt: created.createdAt,
    };
  },

  async updateIncident(actorId, actorRoles, eventId, incidentId, payload, { ipAddress } = {}) {
    const { event } = await assertOperationsAccess(actorId, actorRoles, eventId);
    const existing = await prisma.eventIncident.findFirst({
      where: { id: BigInt(incidentId), eventId: event.id },
    });
    if (!existing) throw new AppError('Incident report not found', 404, { code: 'NOT_FOUND' });

    const updated = await prisma.eventIncident.update({
      where: { id: existing.id },
      data: {
        status: payload.status,
        ...(payload.resolutionNotes !== undefined
          ? { resolutionNotes: payload.resolutionNotes }
          : {}),
        resolvedAt: payload.status === 'Resolved' ? new Date() : null,
      },
    });
    await recordAuditLog({
      actorId,
      action: 'OPS_UPDATED_INCIDENT',
      entityType: 'EventIncident',
      entityId: updated.id,
      details: { status: updated.status },
      ipAddress,
    });
    return {
      id: toIdString(updated.id),
      status: updated.status,
      resolutionNotes: updated.resolutionNotes,
      resolvedAt: updated.resolvedAt,
    };
  },
};

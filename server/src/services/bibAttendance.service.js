import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { toIdString } from '../utils/crypto.js';
import { makeQrTokenBundle, verifySignedQrPassToken } from '../utils/qrPass.js';

function csvCell(v) {
  const s = String(v ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function defaultPrefixForEvent(event) {
  const words = String(event?.title || 'KS')
    .replace(/[^A-Za-z0-9\s]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (words[0] || 'KS').slice(0, 3).toUpperCase();
}

export function normalizeBibConfig(event) {
  const raw =
    event?.bibConfigJson && typeof event.bibConfigJson === 'object' ? event.bibConfigJson : {};
  const checkpoints =
    Array.isArray(event?.checkpointsJson) && event.checkpointsJson.length > 0
      ? event.checkpointsJson.map((c) => String(c).trim()).filter(Boolean)
      : ['Main Entry'];

  return {
    prefix: String(raw.prefix || defaultPrefixForEvent(event))
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 12) || 'KS',
    separator: ['-', '', '_'].includes(raw.separator) ? raw.separator : '-',
    padding: Number(raw.padding) >= 2 && Number(raw.padding) <= 6 ? Number(raw.padding) : 4,
    startNumber: Number(raw.startNumber) >= 1 ? Number(raw.startNumber) : 101,
    groupBy: ['none', 'category', 'division', 'ageGroup'].includes(raw.groupBy)
      ? raw.groupBy
      : 'none',
    groupRules: Array.isArray(raw.groupRules) ? raw.groupRules : [],
    checkpoints,
  };
}

function computeAgeBucket(dob) {
  if (!dob) return null;
  const age = Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 60 * 60 * 1000));
  if (!Number.isFinite(age) || age < 0) return null;
  if (age < 19) return 'U-19';
  if (age <= 35) return '19-35';
  return '35+';
}

function findAnswerByKeywords(reg, keywords) {
  const answers = Array.isArray(reg.answers) ? reg.answers : [];
  for (const ans of answers) {
    const key = `${ans.field?.fieldKey || ''} ${ans.field?.label || ''}`.toLowerCase();
    if (keywords.some((kw) => key.includes(kw)) && ans.valueText) {
      return String(ans.valueText).trim();
    }
  }
  const custom = reg.customAnswersJson && typeof reg.customAnswersJson === 'object' ? reg.customAnswersJson : {};
  for (const [k, v] of Object.entries(custom)) {
    if (keywords.some((kw) => k.toLowerCase().includes(kw)) && v) {
      return String(v).trim();
    }
  }
  return null;
}

function resolveRegistrationGroup({ reg, event, groupBy, config }) {
  if (!groupBy || groupBy === 'none') {
    return {
      groupLabel: null,
      prefix: config.prefix,
      startNumber: config.startNumber,
    };
  }

  let value = null;
  if (groupBy === 'category') {
    value =
      findAnswerByKeywords(reg, ['category', 'distance', 'race', 'event_type']) ||
      event.participationCategory ||
      event.category?.name ||
      null;
  } else if (groupBy === 'division') {
    value =
      findAnswerByKeywords(reg, ['division', 'gender', 'wing']) ||
      reg.participant?.gender ||
      event.genderDivision ||
      null;
  } else if (groupBy === 'ageGroup') {
    value =
      findAnswerByKeywords(reg, ['age', 'age_group']) ||
      computeAgeBucket(reg.participant?.dob) ||
      event.ageGroup ||
      null;
  }

  if (!value) {
    return {
      groupLabel: null,
      prefix: config.prefix,
      startNumber: config.startNumber,
    };
  }

  const normalizedVal = String(value).trim();
  const matchedRule = (config.groupRules || []).find(
    (r) => String(r.matchValue || '').trim().toLowerCase() === normalizedVal.toLowerCase()
  );

  if (matchedRule) {
    return {
      groupLabel: normalizedVal,
      prefix: matchedRule.prefix,
      startNumber: matchedRule.startNumber || config.startNumber,
    };
  }

  const shortCode = normalizedVal
    .split(/[\s/-]+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

  const derivedCode =
    shortCode.length >= 2
      ? shortCode.slice(0, 4)
      : normalizedVal.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase();

  return {
    groupLabel: normalizedVal,
    prefix: derivedCode || config.prefix,
    startNumber: config.startNumber,
  };
}

function formatBibCode({ prefix, separator, seq, padding }) {
  const numPart = String(seq).padStart(padding, '0');
  return `${prefix}${separator}${numPart}`;
}

async function resolveEventAccess(actorId, actorRoles = [], eventId, { allowVolunteer = false } = {}) {
  const eid = BigInt(eventId);
  const uid = BigInt(actorId);
  const event = await prisma.event.findFirst({
    where: { id: eid, deletedAt: null },
    include: {
      category: { select: { id: true, name: true } },
      venue: { select: { id: true, name: true, city: true } },
      organizer: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
  });

  if (!event) {
    throw new AppError('Event not found', 404, { code: 'EVENT_NOT_FOUND' });
  }

  if (actorRoles.includes('Admin')) {
    return { event, roleScope: 'Admin', canManageBib: true, canOverride: true };
  }

  if (actorRoles.includes('Organizer') && event.organizerId === uid) {
    return { event, roleScope: 'Organizer', canManageBib: true, canOverride: true };
  }

  if (allowVolunteer && actorRoles.includes('Volunteer')) {
    const assignment = await prisma.volunteerAssignment.findFirst({
      where: {
        eventId: eid,
        volunteerId: uid,
        status: { in: ['Assigned', 'Accepted', 'InProgress', 'Completed'] },
      },
    });
    if (assignment) {
      return {
        event,
        roleScope: 'Volunteer',
        canManageBib: false,
        canOverride: false,
        volunteerAssignment: assignment,
      };
    }
  }

  throw new AppError('You do not have permission to manage BIBs or check-in for this event', 403, {
    code: 'FORBIDDEN',
  });
}

export const bibAttendanceService = {
  async getEventBibAndAttendanceWorkspace(
    actorId,
    actorRoles,
    eventId,
    { search, status, attendanceStatus, bibState } = {}
  ) {
    const access = await resolveEventAccess(actorId, actorRoles, eventId, { allowVolunteer: true });
    const event = access.event;
    const config = normalizeBibConfig(event);

    const searchTrimmed = String(search || '').trim();
    const whereReg = {
      eventId: event.id,
      ...(status ? { status } : { status: { not: 'Cancelled' } }),
      ...(attendanceStatus ? { attendanceStatus } : {}),
      ...(bibState === 'assigned'
        ? { bibNumber: { not: null } }
        : bibState === 'unassigned'
          ? { bibNumber: null }
          : {}),
      ...(searchTrimmed
        ? {
            OR: [
              { registrationCode: { contains: searchTrimmed, mode: 'insensitive' } },
              { bibNumber: { contains: searchTrimmed, mode: 'insensitive' } },
              { participant: { firstName: { contains: searchTrimmed, mode: 'insensitive' } } },
              { participant: { lastName: { contains: searchTrimmed, mode: 'insensitive' } } },
              { participant: { email: { contains: searchTrimmed, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [registrations, allEventRegs, bibHistories, attendanceLogs] = await Promise.all([
      prisma.registration.findMany({
        where: whereReg,
        orderBy: [{ bibNumber: 'asc' }, { registeredAt: 'asc' }],
        include: {
          participant: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phoneNo: true,
              gender: true,
              dob: true,
            },
          },
          answers: { include: { field: { select: { fieldKey: true, label: true } } } },
          attendanceLogs: {
            orderBy: { scannedAt: 'desc' },
            take: 10,
            include: {
              scannedBy: { select: { id: true, firstName: true, lastName: true } },
            },
          },
        },
      }),
      prisma.registration.findMany({
        where: { eventId: event.id },
        select: { id: true, status: true, bibNumber: true, attendanceStatus: true },
      }),
      prisma.bibAllocationHistory.findMany({
        where: { eventId: event.id },
        orderBy: { createdAt: 'desc' },
        take: 40,
        include: {
          actor: { select: { firstName: true, lastName: true } },
          registration: {
            select: {
              registrationCode: true,
              participant: { select: { firstName: true, lastName: true } },
            },
          },
        },
      }),
      prisma.attendanceLog.findMany({
        where: { eventId: event.id },
        orderBy: { scannedAt: 'desc' },
        take: 50,
        include: {
          scannedBy: { select: { firstName: true, lastName: true } },
          registration: {
            select: {
              registrationCode: true,
              bibNumber: true,
              participant: { select: { firstName: true, lastName: true } },
            },
          },
        },
      }),
    ]);

    const confirmedRegs = allEventRegs.filter((r) => r.status === 'Confirmed');
    const summary = {
      totalActive: allEventRegs.filter((r) => r.status !== 'Cancelled').length,
      totalConfirmed: confirmedRegs.length,
      bibAssignedCount: confirmedRegs.filter((r) => Boolean(r.bibNumber)).length,
      bibPendingCount: confirmedRegs.filter((r) => !r.bibNumber).length,
      checkedInCount: confirmedRegs.filter((r) => r.attendanceStatus === 'CheckedIn').length,
      absentCount: confirmedRegs.filter((r) => r.attendanceStatus === 'Absent').length,
      notCheckedInCount: confirmedRegs.filter((r) => r.attendanceStatus === 'NotCheckedIn').length,
    };

    return {
      roleScope: access.roleScope,
      permissions: {
        canManageBib: access.canManageBib,
        canOverride: access.canOverride,
      },
      event: {
        id: toIdString(event.id),
        title: event.title,
        slug: event.slug,
        startDate: event.startDate,
        endDate: event.endDate,
        approvalStatus: event.approvalStatus,
        publicationStatus: event.publicationStatus,
        executionStatus: event.executionStatus,
        categoryName: event.category?.name || null,
        genderDivision: event.genderDivision,
        ageGroup: event.ageGroup,
        participationCategory: event.participationCategory,
        venue: event.venue ? `${event.venue.name}, ${event.venue.city}` : null,
      },
      bibConfig: config,
      summary,
      registrations: registrations.map((r) => {
        const groupInfo = resolveRegistrationGroup({
          reg: r,
          event,
          groupBy: config.groupBy,
          config,
        });
        const checkpointsVisited = Array.from(
          new Set(
            (r.attendanceLogs || [])
              .filter((l) => l.newStatus === 'CheckedIn')
              .map((l) => l.checkpointName)
          )
        );
        return {
          id: toIdString(r.id),
          registrationCode: r.registrationCode,
          status: r.status,
          participationMode: r.participationMode,
          bibNumber: r.bibNumber,
          attendanceStatus: r.attendanceStatus,
          suggestedGroup: groupInfo.groupLabel,
          checkpointsVisited,
          lastScanAt: r.attendanceLogs?.[0]?.scannedAt || null,
          participant: {
            id: toIdString(r.participant.id),
            name: `${r.participant.firstName} ${r.participant.lastName}`,
            email: r.participant.email,
            phoneNo: r.participant.phoneNo,
            gender: r.participant.gender,
          },
        };
      }),
      bibHistories: bibHistories.map((h) => ({
        id: toIdString(h.id),
        registrationCode: h.registration?.registrationCode,
        participantName: h.registration?.participant
          ? `${h.registration.participant.firstName} ${h.registration.participant.lastName}`
          : 'Unknown',
        previousBib: h.previousBib,
        newBib: h.newBib,
        allocationMode: h.allocationMode,
        groupLabel: h.groupLabel,
        remarks: h.remarks,
        actorName: h.actor ? `${h.actor.firstName} ${h.actor.lastName}` : 'System',
        createdAt: h.createdAt,
      })),
      attendanceLogs: attendanceLogs.map((l) => ({
        id: toIdString(l.id),
        registrationId: toIdString(l.registrationId),
        registrationCode: l.registration?.registrationCode,
        bibNumber: l.registration?.bibNumber,
        participantName: l.registration?.participant
          ? `${l.registration.participant.firstName} ${l.registration.participant.lastName}`
          : 'Unknown',
        checkpointName: l.checkpointName,
        actionType: l.actionType,
        previousStatus: l.previousStatus,
        newStatus: l.newStatus,
        isOverride: l.isOverride,
        deviceInfo: l.deviceInfo,
        remarks: l.remarks,
        scannedByName: l.scannedBy ? `${l.scannedBy.firstName} ${l.scannedBy.lastName}` : 'System',
        scannedAt: l.scannedAt,
      })),
    };
  },

  async updateBibConfig(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const access = await resolveEventAccess(actorId, actorRoles, eventId);
    if (!access.canManageBib) {
      throw new AppError('Only event Organizer or Admin can configure BIB rules', 403, {
        code: 'FORBIDDEN',
      });
    }

    const nextConfig = {
      prefix: payload.prefix,
      separator: payload.separator ?? '-',
      padding: payload.padding ?? 4,
      startNumber: payload.startNumber ?? 1001,
      groupBy: payload.groupBy ?? 'none',
      groupRules: payload.groupRules || [],
    };
    const nextCheckpoints =
      Array.isArray(payload.checkpoints) && payload.checkpoints.length > 0
        ? Array.from(new Set(payload.checkpoints.map((c) => c.trim()).filter(Boolean)))
        : normalizeBibConfig(access.event).checkpoints;

    const updated = await prisma.event.update({
      where: { id: access.event.id },
      data: {
        bibConfigJson: nextConfig,
        checkpointsJson: nextCheckpoints,
      },
    });

    await recordAuditLog({
      actorId,
      action: `${access.roleScope.toUpperCase()}_UPDATED_BIB_CONFIG`,
      entityType: 'Event',
      entityId: access.event.id,
      details: { bibConfig: nextConfig, checkpoints: nextCheckpoints },
      ipAddress,
    });

    return normalizeBibConfig(updated);
  },

  async assignSingleBib(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const access = await resolveEventAccess(actorId, actorRoles, eventId);
    if (!access.canManageBib) {
      throw new AppError('Only Organizer or Admin can allocate BIB numbers', 403, {
        code: 'FORBIDDEN',
      });
    }

    const regId = BigInt(payload.registrationId);
    const reg = await prisma.registration.findFirst({
      where: { id: regId, eventId: access.event.id },
      include: {
        participant: { select: { id: true, firstName: true, lastName: true, gender: true, dob: true } },
        answers: { include: { field: { select: { fieldKey: true, label: true } } } },
      },
    });
    if (!reg) {
      throw new AppError('Registration not found for this event', 404, {
        code: 'REGISTRATION_NOT_FOUND',
      });
    }
    if (reg.status === 'Cancelled') {
      throw new AppError('Cannot assign a BIB number to a cancelled registration', 400, {
        code: 'REGISTRATION_CANCELLED',
      });
    }

    const config = normalizeBibConfig(access.event);
    const groupInfo = resolveRegistrationGroup({
      reg,
      event: access.event,
      groupBy: config.groupBy,
      config,
    });

    let targetBib = payload.bibNumber ? payload.bibNumber.trim().toUpperCase() : null;
    if (!targetBib) {
      const usedRows = await prisma.registration.findMany({
        where: { eventId: access.event.id, bibNumber: { not: null } },
        select: { bibNumber: true },
      });
      const usedSet = new Set(usedRows.map((r) => String(r.bibNumber).toUpperCase()));
      let seq = groupInfo.startNumber;
      while (
        usedSet.has(
          formatBibCode({
            prefix: groupInfo.prefix,
            separator: config.separator,
            seq,
            padding: config.padding,
          })
        )
      ) {
        seq += 1;
      }
      targetBib = formatBibCode({
        prefix: groupInfo.prefix,
        separator: config.separator,
        seq,
        padding: config.padding,
      });
    }

    if (reg.bibNumber === targetBib) {
      return { id: toIdString(reg.id), bibNumber: reg.bibNumber, unchanged: true };
    }

    const duplicate = await prisma.registration.findFirst({
      where: {
        eventId: access.event.id,
        bibNumber: targetBib,
        id: { not: reg.id },
      },
    });
    if (duplicate) {
      throw new AppError(`BIB number "${targetBib}" is already assigned in this event`, 409, {
        code: 'BIB_ALREADY_ASSIGNED',
      });
    }

    const mode = reg.bibNumber ? 'Reassigned' : 'Manual';
    try {
      await prisma.$transaction(async (tx) => {
        await tx.registration.update({
          where: { id: reg.id },
          data: { bibNumber: targetBib },
        });
        await tx.bibAllocationHistory.create({
          data: {
            eventId: access.event.id,
            registrationId: reg.id,
            actorId: BigInt(actorId),
            previousBib: reg.bibNumber || null,
            newBib: targetBib,
            allocationMode: mode,
            groupLabel: payload.groupLabel || groupInfo.groupLabel || null,
            remarks:
              payload.remarks ||
              (mode === 'Reassigned'
                ? `Reassigned from ${reg.bibNumber} to ${targetBib}.`
                : `Manually assigned ${targetBib}.`),
          },
        });
      });
    } catch (err) {
      if (err?.code === 'P2002') {
        throw new AppError(`BIB number "${targetBib}" is already assigned in this event`, 409, {
          code: 'BIB_ALREADY_ASSIGNED',
        });
      }
      throw err;
    }

    await recordAuditLog({
      actorId,
      action: mode === 'Reassigned' ? 'BIB_REASSIGNED' : 'BIB_ASSIGNED',
      entityType: 'Registration',
      entityId: reg.id,
      details: { eventId, previousBib: reg.bibNumber, newBib: targetBib },
      ipAddress,
    });

    return {
      id: toIdString(reg.id),
      registrationCode: reg.registrationCode,
      previousBib: reg.bibNumber,
      bibNumber: targetBib,
      allocationMode: mode,
    };
  },

  async bulkAllocateBibs(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const access = await resolveEventAccess(actorId, actorRoles, eventId);
    if (!access.canManageBib) {
      throw new AppError('Only Organizer or Admin can bulk allocate BIB numbers', 403, {
        code: 'FORBIDDEN',
      });
    }

    const baseConfig = normalizeBibConfig(access.event);
    const effectiveConfig = {
      ...baseConfig,
      prefix: payload.prefixOverride || baseConfig.prefix,
      startNumber: payload.startNumberOverride || baseConfig.startNumber,
      groupBy: payload.groupBy || baseConfig.groupBy,
    };

    const allowedStatuses = payload.includePending ? ['Confirmed', 'Pending'] : ['Confirmed'];
    const allRegs = await prisma.registration.findMany({
      where: {
        eventId: access.event.id,
        status: { in: allowedStatuses },
      },
      orderBy: [{ registeredAt: 'asc' }, { id: 'asc' }],
      include: {
        participant: { select: { id: true, firstName: true, lastName: true, gender: true, dob: true } },
        answers: { include: { field: { select: { fieldKey: true, label: true } } } },
      },
    });

    const isReallocate = payload.mode === 'reallocate_all';
    const targets = isReallocate ? allRegs : allRegs.filter((r) => !r.bibNumber);

    const usedSet = new Set(
      isReallocate
        ? []
        : allRegs
            .filter((r) => Boolean(r.bibNumber))
            .map((r) => String(r.bibNumber).toUpperCase())
    );
    const countersByPrefix = new Map();

    const assignments = [];
    for (const reg of targets) {
      const groupInfo = resolveRegistrationGroup({
        reg,
        event: access.event,
        groupBy: effectiveConfig.groupBy,
        config: effectiveConfig,
      });

      const prefixKey = `${groupInfo.prefix}:${groupInfo.startNumber}`;
      let seq = countersByPrefix.get(prefixKey) ?? groupInfo.startNumber;
      let candidate = formatBibCode({
        prefix: groupInfo.prefix,
        separator: effectiveConfig.separator,
        seq,
        padding: effectiveConfig.padding,
      });

      while (usedSet.has(candidate)) {
        seq += 1;
        candidate = formatBibCode({
          prefix: groupInfo.prefix,
          separator: effectiveConfig.separator,
          seq,
          padding: effectiveConfig.padding,
        });
      }

      usedSet.add(candidate);
      countersByPrefix.set(prefixKey, seq + 1);

      assignments.push({
        reg,
        previousBib: reg.bibNumber || null,
        newBib: candidate,
        groupLabel: groupInfo.groupLabel,
      });
    }

    if (assignments.length === 0) {
      return { allocatedCount: 0, skippedCount: allRegs.length, allocations: [] };
    }

    await prisma.$transaction(async (tx) => {
      if (isReallocate) {
        // Clear existing BIBs on reallocated targets first so swaps cannot trigger unique constraint collisions
        await tx.registration.updateMany({
          where: { id: { in: assignments.map((a) => a.reg.id) } },
          data: { bibNumber: null },
        });
      }

      for (const item of assignments) {
        await tx.registration.update({
          where: { id: item.reg.id },
          data: { bibNumber: item.newBib },
        });
      }

      await tx.bibAllocationHistory.createMany({
        data: assignments.map((item) => ({
          eventId: access.event.id,
          registrationId: item.reg.id,
          actorId: BigInt(actorId),
          previousBib: item.previousBib,
          newBib: item.newBib,
          allocationMode: isReallocate && item.previousBib ? 'Reassigned' : 'Bulk',
          groupLabel: item.groupLabel,
          remarks: payload.remarks || `Bulk BIB allocation (${effectiveConfig.groupBy}).`,
        })),
      });
    });

    await recordAuditLog({
      actorId,
      action: 'BULK_BIB_ALLOCATED',
      entityType: 'Event',
      entityId: access.event.id,
      details: {
        mode: payload.mode,
        groupBy: effectiveConfig.groupBy,
        allocatedCount: assignments.length,
      },
      ipAddress,
    });

    return {
      allocatedCount: assignments.length,
      skippedCount: allRegs.length - assignments.length,
      allocations: assignments.map((a) => ({
        registrationId: toIdString(a.reg.id),
        registrationCode: a.reg.registrationCode,
        previousBib: a.previousBib,
        bibNumber: a.newBib,
        groupLabel: a.groupLabel,
      })),
    };
  },

  async checkInByQrToken(
    actorId,
    actorRoles,
    eventId,
    payload,
    { ipAddress, userAgent } = {}
  ) {
    const access = await resolveEventAccess(actorId, actorRoles, eventId, { allowVolunteer: true });
    const event = access.event;

    if (event.approvalStatus !== 'Approved' || event.publicationStatus !== 'Published') {
      throw new AppError('Check-in is open only for approved published events', 400, {
        code: 'EVENT_NOT_ACTIVE_FOR_CHECKIN',
      });
    }
    if (event.executionStatus === 'Cancelled') {
      throw new AppError('Cannot check in participants for a cancelled event', 400, {
        code: 'EVENT_CANCELLED',
      });
    }

    const tokenTrimmed = String(payload.token || '').trim();
    const idMatch = /^KSQR\.(\d+)\.[a-f0-9]{32}$/i.exec(tokenTrimmed);
    if (!idMatch) {
      throw new AppError('Invalid or malformed QR pass token', 400, {
        code: 'INVALID_QR_TOKEN',
      });
    }

    const reg = await prisma.registration.findUnique({
      where: { id: BigInt(idMatch[1]) },
      include: {
        participant: {
          select: { id: true, firstName: true, lastName: true, email: true, phoneNo: true },
        },
        event: { select: { id: true, title: true } },
      },
    });

    if (!reg || !verifySignedQrPassToken(tokenTrimmed, reg)) {
      throw new AppError('QR verification signature failed or pass has been revoked', 401, {
        code: 'QR_SIGNATURE_INVALID',
      });
    }

    if (reg.eventId !== event.id) {
      throw new AppError(
        `This QR pass belongs to "${reg.event?.title || 'another event'}", not "${event.title}"`,
        400,
        { code: 'QR_EVENT_MISMATCH' }
      );
    }

    if (reg.status !== 'Confirmed') {
      throw new AppError(
        `Check-in blocked: registration status is "${reg.status}" (must be Confirmed)`,
        400,
        { code: 'REGISTRATION_NOT_CONFIRMED' }
      );
    }

    const checkpoint = payload.checkpointName.trim();
    const existingCheckpointScan = await prisma.attendanceLog.findFirst({
      where: {
        eventId: event.id,
        registrationId: reg.id,
        checkpointName: checkpoint,
        newStatus: 'CheckedIn',
      },
      orderBy: { scannedAt: 'desc' },
    });

    if (existingCheckpointScan) {
      if (!payload.allowOverride) {
        throw new AppError(
          `Duplicate check-in blocked at "${checkpoint}" (already scanned at ${new Date(
            existingCheckpointScan.scannedAt
          ).toLocaleString()})`,
          409,
          { code: 'DUPLICATE_CHECKIN', previousScanAt: existingCheckpointScan.scannedAt }
        );
      }
      if (!access.canOverride) {
        throw new AppError(
          'Only Event Organizer or Admin can authorize a duplicate check-in override',
          403,
          { code: 'OVERRIDE_NOT_AUTHORIZED' }
        );
      }
      if (!payload.overrideReason || payload.overrideReason.trim().length < 3) {
        throw new AppError('Override reason is required to log a duplicate check-in override', 400, {
          code: 'OVERRIDE_REASON_REQUIRED',
        });
      }
    }

    const isOverride = Boolean(existingCheckpointScan && payload.allowOverride);
    const deviceLabel = payload.deviceInfo || userAgent || null;

    const result = await prisma.$transaction(async (tx) => {
      const updatedReg = await tx.registration.update({
        where: { id: reg.id },
        data: { attendanceStatus: 'CheckedIn' },
      });

      const log = await tx.attendanceLog.create({
        data: {
          eventId: event.id,
          registrationId: reg.id,
          scannedById: BigInt(actorId),
          checkpointName: checkpoint,
          actionType: isOverride ? 'OverrideScan' : 'QRScan',
          previousStatus: reg.attendanceStatus,
          newStatus: 'CheckedIn',
          isOverride,
          deviceInfo: deviceLabel ? String(deviceLabel).slice(0, 200) : null,
          remarks: isOverride
            ? `Authorized duplicate override: ${payload.overrideReason.trim()}`
            : `Verified QR scan at ${checkpoint}.`,
        },
        include: {
          scannedBy: { select: { firstName: true, lastName: true } },
        },
      });

      return { updatedReg, log };
    });

    await recordAuditLog({
      actorId,
      action: isOverride ? 'QR_CHECKIN_OVERRIDE' : 'QR_CHECKIN_VERIFIED',
      entityType: 'Registration',
      entityId: reg.id,
      details: { eventId, checkpoint, isOverride },
      ipAddress,
    });

    return {
      isOverride,
      checkpointName: checkpoint,
      registration: {
        id: toIdString(reg.id),
        registrationCode: reg.registrationCode,
        bibNumber: reg.bibNumber,
        status: reg.status,
        attendanceStatus: result.updatedReg.attendanceStatus,
        participantName: `${reg.participant.firstName} ${reg.participant.lastName}`,
      },
      log: {
        id: toIdString(result.log.id),
        checkpointName: result.log.checkpointName,
        actionType: result.log.actionType,
        isOverride: result.log.isOverride,
        deviceInfo: result.log.deviceInfo,
        scannedByName: result.log.scannedBy
          ? `${result.log.scannedBy.firstName} ${result.log.scannedBy.lastName}`
          : 'Staff',
        scannedAt: result.log.scannedAt,
      },
    };
  },

  async manualCorrectAttendance(
    actorId,
    actorRoles,
    eventId,
    payload,
    { ipAddress, userAgent } = {}
  ) {
    const access = await resolveEventAccess(actorId, actorRoles, eventId);
    if (!access.canOverride) {
      throw new AppError(
        'Only Event Organizer or Admin can manually correct attendance records',
        403,
        { code: 'FORBIDDEN' }
      );
    }

    const reg = await prisma.registration.findFirst({
      where: { id: BigInt(payload.registrationId), eventId: access.event.id },
      include: { participant: { select: { firstName: true, lastName: true } } },
    });
    if (!reg) {
      throw new AppError('Registration not found for this event', 404, {
        code: 'REGISTRATION_NOT_FOUND',
      });
    }
    if (reg.status === 'Cancelled') {
      throw new AppError('Cannot update attendance for a cancelled registration', 400, {
        code: 'REGISTRATION_CANCELLED',
      });
    }

    const log = await prisma.$transaction(async (tx) => {
      await tx.registration.update({
        where: { id: reg.id },
        data: { attendanceStatus: payload.attendanceStatus },
      });

      return tx.attendanceLog.create({
        data: {
          eventId: access.event.id,
          registrationId: reg.id,
          scannedById: BigInt(actorId),
          checkpointName: payload.checkpointName || 'Manual Correction Desk',
          actionType: 'ManualCorrection',
          previousStatus: reg.attendanceStatus,
          newStatus: payload.attendanceStatus,
          isOverride: true,
          deviceInfo: userAgent ? String(userAgent).slice(0, 200) : null,
          remarks: payload.remarks,
        },
        include: {
          scannedBy: { select: { firstName: true, lastName: true } },
        },
      });
    });

    await recordAuditLog({
      actorId,
      action: 'MANUAL_ATTENDANCE_CORRECTION',
      entityType: 'Registration',
      entityId: reg.id,
      details: {
        eventId,
        previousStatus: reg.attendanceStatus,
        newStatus: payload.attendanceStatus,
        remarks: payload.remarks,
      },
      ipAddress,
    });

    return {
      registration: {
        id: toIdString(reg.id),
        registrationCode: reg.registrationCode,
        bibNumber: reg.bibNumber,
        participantName: `${reg.participant.firstName} ${reg.participant.lastName}`,
        previousStatus: reg.attendanceStatus,
        attendanceStatus: payload.attendanceStatus,
      },
      log: {
        id: toIdString(log.id),
        checkpointName: log.checkpointName,
        actionType: log.actionType,
        remarks: log.remarks,
        scannedAt: log.scannedAt,
      },
    };
  },

  async regenerateQrToken(actorId, actorRoles, eventId, registrationId, { ipAddress } = {}) {
    const access = await resolveEventAccess(actorId, actorRoles, eventId);
    if (!access.canOverride) {
      throw new AppError('Only Organizer or Admin can reissue a QR pass token', 403, {
        code: 'FORBIDDEN',
      });
    }
    const reg = await prisma.registration.findFirst({
      where: { id: BigInt(registrationId), eventId: access.event.id, status: 'Confirmed' },
    });
    if (!reg) {
      throw new AppError('Confirmed registration not found for this event', 404, {
        code: 'REGISTRATION_NOT_FOUND',
      });
    }
    const bundle = makeQrTokenBundle(reg.registrationCode);
    await prisma.registration.update({
      where: { id: reg.id },
      data: {
        qrTokenHash: bundle.qrTokenHash,
        qrTokenPreview: bundle.qrTokenPreview,
      },
    });
    await recordAuditLog({
      actorId,
      action: 'QR_PASS_REISSUED',
      entityType: 'Registration',
      entityId: reg.id,
      details: { eventId },
      ipAddress,
    });
    return {
      id: toIdString(reg.id),
      qrTokenPreview: bundle.qrTokenPreview,
    };
  },

  async exportBibCsv(actorId, actorRoles, eventId) {
    const ws = await this.getEventBibAndAttendanceWorkspace(actorId, actorRoles, eventId, {});
    const header = [
      'Registration Code',
      'BIB Number',
      'Participant Name',
      'Email',
      'Phone',
      'Gender',
      'Status',
      'Mode',
      'Suggested Group',
    ];
    const rows = ws.registrations.map((r) => [
      csvCell(r.registrationCode),
      csvCell(r.bibNumber || 'UNASSIGNED'),
      csvCell(r.participant.name),
      csvCell(r.participant.email),
      csvCell(r.participant.phoneNo || ''),
      csvCell(r.participant.gender || ''),
      csvCell(r.status),
      csvCell(r.participationMode),
      csvCell(r.suggestedGroup || ''),
    ]);
    return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  },

  async exportAttendanceCsv(actorId, actorRoles, eventId) {
    const ws = await this.getEventBibAndAttendanceWorkspace(actorId, actorRoles, eventId, {});
    const header = [
      'Registration Code',
      'BIB Number',
      'Participant Name',
      'Email',
      'Registration Status',
      'Attendance Status',
      'Checkpoints Visited',
      'Last Scan At',
    ];
    const rows = ws.registrations.map((r) => [
      csvCell(r.registrationCode),
      csvCell(r.bibNumber || ''),
      csvCell(r.participant.name),
      csvCell(r.participant.email),
      csvCell(r.status),
      csvCell(r.attendanceStatus),
      csvCell((r.checkpointsVisited || []).join(' | ')),
      csvCell(r.lastScanAt ? new Date(r.lastScanAt).toISOString() : ''),
    ]);
    return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  },

  async getVolunteerWorkspace(volunteerUserId) {
    const uid = BigInt(volunteerUserId);
    const [assignments, recentScans] = await Promise.all([
      prisma.volunteerAssignment.findMany({
        where: { volunteerId: uid },
        orderBy: { createdAt: 'desc' },
        include: {
          event: {
            include: {
              venue: { select: { name: true, city: true } },
              category: { select: { name: true } },
            },
          },
        },
      }),
      prisma.attendanceLog.findMany({
        where: { scannedById: uid },
        orderBy: { scannedAt: 'desc' },
        take: 25,
        include: {
          event: { select: { id: true, title: true } },
          registration: {
            select: {
              registrationCode: true,
              bibNumber: true,
              participant: { select: { firstName: true, lastName: true } },
            },
          },
        },
      }),
    ]);

    return {
      assignments: assignments.map((a) => ({
        id: toIdString(a.id),
        eventId: toIdString(a.eventId),
        department: a.department,
        roleTitle: a.roleTitle,
        shiftTime: a.shiftTime,
        status: a.status,
        canScan: ['Assigned', 'Accepted', 'InProgress', 'Completed'].includes(a.status),
        event: {
          id: toIdString(a.event.id),
          title: a.event.title,
          slug: a.event.slug,
          startDate: a.event.startDate,
          endDate: a.event.endDate,
          executionStatus: a.event.executionStatus,
          categoryName: a.event.category?.name || null,
          venue: a.event.venue ? `${a.event.venue.name}, ${a.event.venue.city}` : null,
          checkpoints: normalizeBibConfig(a.event).checkpoints,
        },
      })),
      recentScans: recentScans.map((s) => ({
        id: toIdString(s.id),
        eventTitle: s.event?.title,
        registrationCode: s.registration?.registrationCode,
        bibNumber: s.registration?.bibNumber,
        participantName: s.registration?.participant
          ? `${s.registration.participant.firstName} ${s.registration.participant.lastName}`
          : 'Unknown',
        checkpointName: s.checkpointName,
        actionType: s.actionType,
        scannedAt: s.scannedAt,
      })),
    };
  },
};

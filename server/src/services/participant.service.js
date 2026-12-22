import fs from 'node:fs/promises';
import path from 'node:path';
import { isCloudinaryConfigured, uploadToCloudinary } from '../config/cloudinary.js';
import {
  createPaymentOrder,
  isPaymentGatewayConfigured,
  verifyRazorpaySignature,
} from '../config/payment.js';
import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { generateOpaqueToken, toIdString } from '../utils/crypto.js';
import { saveUploadedImage } from '../utils/mediaStorage.js';
import { buildSignedQrPassToken, makeQrTokenBundle } from '../utils/qrPass.js';
import { notificationService } from './notification.service.js';

function serializeRegistration(reg, includeDetails = false) {
  const latestPayment = Array.isArray(reg.payments) && reg.payments.length > 0 ? reg.payments[0] : null;
  const base = {
    id: toIdString(reg.id),
    registrationCode: reg.registrationCode,
    participationMode: reg.participationMode,
    status: reg.status,
    attendanceStatus: reg.attendanceStatus,
    bibNumber: reg.bibNumber,
    qrTokenPreview: reg.status === 'Confirmed' ? reg.qrTokenPreview : null,
    qrVerificationToken:
      reg.status === 'Confirmed' && reg.qrTokenHash
        ? buildSignedQrPassToken({
            registrationId: reg.id,
            eventId: reg.eventId,
            qrTokenHash: reg.qrTokenHash,
          })
        : null,
    feeAmount: Number(reg.feeAmount),
    registeredAt: reg.registeredAt,
    cancelledAt: reg.cancelledAt,
    event: reg.event
      ? {
          id: toIdString(reg.event.id),
          title: reg.event.title,
          slug: reg.event.slug,
          bannerUrl: reg.event.bannerUrl,
          startDate: reg.event.startDate,
          endDate: reg.event.endDate,
          executionStatus: reg.event.executionStatus,
          cancellationPolicy: reg.event.cancellationPolicy,
          category: reg.event.category?.name || null,
          venue: reg.event.venue
            ? {
                name: reg.event.venue.name,
                addressLine: reg.event.venue.addressLine,
                city: reg.event.venue.city,
                mapLink: reg.event.venue.mapLink,
              }
            : null,
        }
      : null,
    team: reg.team ? { id: toIdString(reg.team.id), teamName: reg.team.teamName } : null,
    teamRegistration: reg.customAnswersJson?.teamRegistration || null,
    latestPayment: latestPayment
      ? {
          id: toIdString(latestPayment.id),
          amount: Number(latestPayment.amount),
          status: latestPayment.status,
          gatewayOrderId: latestPayment.gatewayOrderId,
          gatewayPaymentId: latestPayment.gatewayPaymentId,
          paidAt: latestPayment.paidAt,
        }
      : null,
  };

  if (!includeDetails) return base;

  return {
    ...base,
    rulesAcceptedAt: reg.rulesAcceptedAt,
    requiredDocUrl: reg.requiredDocUrl,
    customAnswers: reg.customAnswersJson,
    answers: (reg.answers || []).map((a) => ({
      id: toIdString(a.id),
      fieldKey: a.field?.fieldKey,
      label: a.field?.label,
      valueText: a.valueText,
    })),
    statusHistory: (reg.statusHistory || []).map((h) => ({
      id: toIdString(h.id),
      previousStatus: h.previousStatus,
      newStatus: h.newStatus,
      remarks: h.remarks,
      createdAt: h.createdAt,
    })),
    schedules: (reg.event?.schedules || []).map((s) => ({
      id: toIdString(s.id),
      title: s.title,
      sessionDate: s.sessionDate,
      startTime: s.startTime,
      endTime: s.endTime,
      venueArea: s.venueArea,
    })),
    announcements: (reg.event?.announcements || []).map((a) => ({
      id: toIdString(a.id),
      title: a.title,
      message: a.message,
      audience: a.audience,
      sentAt: a.sentAt,
    })),
    payments: (reg.payments || []).map((p) => ({
      id: toIdString(p.id),
      amount: Number(p.amount),
      currency: p.currency,
      gateway: p.gateway,
      gatewayOrderId: p.gatewayOrderId,
      gatewayPaymentId: p.gatewayPaymentId,
      status: p.status,
      paidAt: p.paidAt,
      createdAt: p.createdAt,
      refundRequests: (p.refundRequests || []).map((rf) => ({
        id: toIdString(rf.id),
        amount: Number(rf.amount),
        reason: rf.reason,
        status: rf.status,
        createdAt: rf.createdAt,
      })),
    })),
  };
}

async function assertRegistrationOwnership(participantId, registrationId) {
  const reg = await prisma.registration.findUnique({
    where: { id: BigInt(registrationId) },
    include: {
      event: {
        include: {
          category: true,
          venue: true,
          schedules: { orderBy: [{ displayOrder: 'asc' }, { sessionDate: 'asc' }] },
          announcements: {
            where: { audience: { in: ['All', 'Participants'] } },
            orderBy: { sentAt: 'desc' },
          },
        },
      },
      team: true,
      answers: { include: { field: true } },
      statusHistory: { orderBy: { createdAt: 'asc' } },
      payments: {
        orderBy: { createdAt: 'desc' },
        include: { refundRequests: { orderBy: { createdAt: 'desc' } } },
      },
    },
  });

  if (!reg) {
    throw new AppError('Registration record not found', 404, { code: 'REGISTRATION_NOT_FOUND' });
  }
  if (reg.participantId !== BigInt(participantId)) {
    throw new AppError('You cannot access another participant’s registration', 403, {
      code: 'FORBIDDEN',
    });
  }
  if (reg.status === 'Confirmed' && !reg.qrTokenHash) {
    const bundle = makeQrTokenBundle(reg.registrationCode);
    await prisma.registration.update({
      where: { id: reg.id },
      data: {
        qrTokenHash: bundle.qrTokenHash,
        ...(reg.qrTokenPreview ? {} : { qrTokenPreview: bundle.qrTokenPreview }),
      },
    });
    reg.qrTokenHash = bundle.qrTokenHash;
    reg.qrTokenPreview = reg.qrTokenPreview || bundle.qrTokenPreview;
  }
  return reg;
}

export const participantService = {
  // --- 6.1 Participant Profile & History ---
  async getProfile(participantId) {
    const uid = BigInt(participantId);
    const [user, history] = await Promise.all([
      prisma.user.findUnique({
        where: { id: uid },
        include: { participantProfile: true },
      }),
      prisma.registration.findMany({
        where: { participantId: uid },
        orderBy: { registeredAt: 'desc' },
        include: {
          event: { select: { id: true, title: true, slug: true, startDate: true, executionStatus: true } },
        },
      }),
    ]);

    if (!user) throw new AppError('Participant account not found', 404, { code: 'USER_NOT_FOUND' });
    const pp = user.participantProfile;

    return {
      user: {
        id: toIdString(user.id),
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: `${user.firstName} ${user.lastName}`,
        email: user.email,
        phoneNo: user.phoneNo,
        gender: user.gender,
        dob: user.dob ? new Date(user.dob).toISOString().slice(0, 10) : '',
        address: user.address || '',
        city: user.city || '',
        state: user.state || '',
        profilePhoto: user.profilePhoto,
        isVerified: user.isVerified,
      },
      participantProfile: pp
        ? {
            emergencyContactName: pp.emergencyContactName || '',
            emergencyContactPhone: pp.emergencyContactPhone || '',
            bloodGroup: pp.bloodGroup || '',
            medicalNotes: pp.medicalNotes || '',
            sportsInterests: pp.sportsInterests || [],
            preferredCity: pp.preferredCity || '',
            idDocumentUrl: pp.idDocumentUrl || '',
            verificationStatus: pp.verificationStatus || 'Unverified',
          }
        : null,
      participationHistory: history.map((h) => ({
        id: toIdString(h.id),
        registrationCode: h.registrationCode,
        status: h.status,
        attendanceStatus: h.attendanceStatus,
        bibNumber: h.bibNumber,
        registeredAt: h.registeredAt,
        event: h.event ? { ...h.event, id: toIdString(h.event.id) } : null,
      })),
    };
  },

  async updateProfile(participantId, payload, { ipAddress } = {}) {
    const uid = BigInt(participantId);
    const userFields = {};
    for (const k of ['firstName', 'lastName', 'phoneNo', 'gender', 'address', 'city', 'state']) {
      if (payload[k] !== undefined) userFields[k] = payload[k];
    }
    if (payload.dob !== undefined) {
      userFields.dob = payload.dob ? new Date(payload.dob) : null;
    }

    const ppFields = {};
    for (const k of [
      'emergencyContactName',
      'emergencyContactPhone',
      'bloodGroup',
      'medicalNotes',
      'sportsInterests',
      'preferredCity',
    ]) {
      if (payload[k] !== undefined) ppFields[k] = payload[k];
    }

    await prisma.$transaction(async (tx) => {
      if (Object.keys(userFields).length > 0) {
        await tx.user.update({ where: { id: uid }, data: userFields });
      }
      if (Object.keys(ppFields).length > 0) {
        await tx.participantProfile.upsert({
          where: { userId: uid },
          update: ppFields,
          create: { userId: uid, ...ppFields },
        });
      }
    });

    await recordAuditLog({
      actorId: participantId,
      action: 'PARTICIPANT_UPDATED_PROFILE',
      entityType: 'ParticipantProfile',
      entityId: participantId,
      ipAddress,
    });

    return this.getProfile(participantId);
  },

  async uploadIdDocument(participantId, file, { ipAddress } = {}) {
    if (!file) {
      throw new AppError('Attach an ID document (PDF, JPEG, PNG, or WebP)', 400, {
        code: 'FILE_REQUIRED',
      });
    }
    let docUrl;
    if (isCloudinaryConfigured()) {
      const up = await uploadToCloudinary(file.buffer, {
        folder: 'khelsetu/participant-docs',
        resourceType: 'auto',
      });
      docUrl = up.secure_url;
    } else {
      const dir = path.resolve(process.cwd(), 'uploads', 'participant-docs');
      await fs.mkdir(dir, { recursive: true });
      const ext = file.mimetype === 'application/pdf' ? 'pdf' : 'png';
      const fname = `id_${participantId}_${Date.now()}.${ext}`;
      await fs.writeFile(path.join(dir, fname), file.buffer);
      docUrl = `/uploads/participant-docs/${fname}`;
    }

    await prisma.participantProfile.upsert({
      where: { userId: BigInt(participantId) },
      update: { idDocumentUrl: docUrl, verificationStatus: 'PendingReview' },
      create: {
        userId: BigInt(participantId),
        idDocumentUrl: docUrl,
        verificationStatus: 'PendingReview',
      },
    });

    await recordAuditLog({
      actorId: participantId,
      action: 'PARTICIPANT_UPLOADED_ID_DOC',
      entityType: 'ParticipantProfile',
      entityId: participantId,
      ipAddress,
    });

    return this.getProfile(participantId);
  },

  // --- 6.2 Participant Dashboard Overview ---
  async getDashboardOverview(participantId) {
    const uid = BigInt(participantId);
    const [profileBundle, registrations, results, certificates] = await Promise.all([
      this.getProfile(participantId),
      prisma.registration.findMany({
        where: { participantId: uid },
        orderBy: { registeredAt: 'desc' },
        include: {
          event: {
            include: {
              category: { select: { name: true } },
              venue: true,
              announcements: {
                where: { audience: { in: ['All', 'Participants'] } },
                orderBy: { sentAt: 'desc' },
                take: 3,
              },
            },
          },
          team: { select: { id: true, teamName: true } },
          payments: { orderBy: { createdAt: 'desc' }, take: 1 },
        },
      }),
      prisma.eventResult.findMany({
        where: { participantId: uid },
        orderBy: { publishedAt: 'desc' },
        include: { event: { select: { id: true, title: true, slug: true } } },
      }),
      prisma.certificate.findMany({
        where: { participantId: uid },
        orderBy: { issuedAt: 'desc' },
        include: { event: { select: { id: true, title: true, slug: true } } },
      }),
    ]);

    const registeredEventIds = registrations.map((r) => r.eventId);
    const interests = profileBundle.participantProfile?.sportsInterests || [];
    const prefCity = profileBundle.participantProfile?.preferredCity || profileBundle.user.city;

    const recommendations = await prisma.event.findMany({
      where: {
        deletedAt: null,
        approvalStatus: 'Approved',
        publicationStatus: 'Published',
        executionStatus: 'Upcoming',
        ...(registeredEventIds.length ? { id: { notIn: registeredEventIds } } : {}),
        ...(interests.length || prefCity
          ? {
              OR: [
                ...(interests.length ? [{ category: { name: { in: interests } } }] : []),
                ...(prefCity ? [{ venue: { city: { equals: prefCity, mode: 'insensitive' } } }] : []),
              ],
            }
          : {}),
      },
      orderBy: { startDate: 'asc' },
      take: 4,
      include: {
        category: { select: { name: true } },
        venue: { select: { name: true, city: true } },
      },
    });

    const serializedRegs = registrations.map((r) => serializeRegistration(r, false));
    const upcoming = serializedRegs.filter(
      (r) =>
        r.status !== 'Cancelled' &&
        ['Upcoming', 'Ongoing'].includes(r.event?.executionStatus)
    );
    const completedOrCancelled = serializedRegs.filter(
      (r) =>
        r.status === 'Cancelled' ||
        ['Completed', 'Cancelled'].includes(r.event?.executionStatus)
    );
    const pendingOrFailedPayments = serializedRegs.filter(
      (r) => r.latestPayment && ['Pending', 'Failed'].includes(r.latestPayment.status)
    );

    const notifications = [];
    for (const r of registrations) {
      for (const a of r.event?.announcements || []) {
        notifications.push({
          id: toIdString(a.id),
          eventTitle: r.event.title,
          eventSlug: r.event.slug,
          title: a.title,
          message: a.message,
          sentAt: a.sentAt,
        });
      }
    }
    notifications.sort((a, b) => new Date(b.sentAt) - new Date(a.sentAt));

    return {
      profile: profileBundle,
      summary: {
        upcomingCount: upcoming.length,
        completedCount: completedOrCancelled.length,
        pendingPaymentsCount: pendingOrFailedPayments.length,
        certificatesCount: certificates.length,
        resultsCount: results.length,
      },
      upcoming,
      completedOrCancelled,
      pendingOrFailedPayments,
      results: results.map((res) => ({
        id: toIdString(res.id),
        rank: res.rank,
        scoreOrTime: res.scoreOrTime,
        medal: res.medal,
        remarks: res.remarks,
        publishedAt: res.publishedAt,
        event: res.event ? { ...res.event, id: toIdString(res.event.id) } : null,
      })),
      certificates: certificates.map((c) => ({
        id: toIdString(c.id),
        certificateNo: c.certificateNo,
        verificationCode: c.verificationCode,
        type: c.type,
        issuedAt: c.issuedAt,
        event: c.event ? { ...c.event, id: toIdString(c.event.id) } : null,
      })),
      notifications: notifications.slice(0, 8),
      recommendations: recommendations.map((ev) => ({
        id: toIdString(ev.id),
        title: ev.title,
        slug: ev.slug,
        bannerUrl: ev.bannerUrl,
        startDate: ev.startDate,
        isFree: ev.isFree,
        registrationFee: Number(ev.registrationFee),
        maxCapacity: ev.maxCapacity,
        registeredCount: ev.registeredCount,
        category: ev.category?.name || null,
        venue: ev.venue ? `${ev.venue.name}, ${ev.venue.city}` : null,
      })),
    };
  },

  // --- 6.3 Registration & Payment Order / Verification ---
  async registerForEvent(participantId, eventId, payload, { ipAddress } = {}) {
    const uid = BigInt(participantId);
    const eid = BigInt(eventId);
    const now = new Date();

    const event = await prisma.event.findFirst({
      where: {
        id: eid,
        deletedAt: null,
        approvalStatus: 'Approved',
        publicationStatus: 'Published',
      },
      include: {
        registrationFields: { orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }] },
      },
    });
    if (!event) {
      throw new AppError('Published event not found', 404, { code: 'EVENT_NOT_FOUND' });
    }
    if (!['Upcoming', 'Ongoing'].includes(event.executionStatus)) {
      throw new AppError('Event is not open for registration', 400, { code: 'EVENT_NOT_OPEN' });
    }
    if (now < new Date(event.regOpenDate) || now > new Date(event.regCloseDate)) {
      throw new AppError('Registration window is closed for this event', 400, {
        code: 'REG_WINDOW_CLOSED',
      });
    }

    const isAtCapacity = event.registeredCount >= event.maxCapacity;
    if (isAtCapacity && !event.waitlistEnabled) {
      throw new AppError('Event has reached maximum capacity', 400, { code: 'EVENT_FULL' });
    }
    if (event.participationType === 'Individual' && payload.participationMode === 'Team') {
      throw new AppError('This event accepts individual registrations only', 400, {
        code: 'MODE_NOT_SUPPORTED',
      });
    }
    if (event.participationType === 'Team' && payload.participationMode === 'Individual') {
      throw new AppError('This event requires team registration', 400, {
        code: 'TEAM_REQUIRED',
      });
    }

    const existingActive = await prisma.registration.findFirst({
      where: {
        eventId: eid,
        participantId: uid,
        status: { in: ['Pending', 'Confirmed', 'Waitlisted'] },
      },
    });
    if (existingActive) {
      throw new AppError('You already have an active or waitlisted registration for this event', 409, {
        code: 'ALREADY_REGISTERED',
      });
    }

    // Validate required custom event fields
    const fieldAnswersMap = payload.fieldAnswers || {};
    const answerRecords = [];
    for (const rf of event.registrationFields || []) {
      const val = String(fieldAnswersMap[rf.fieldKey] || '').trim();
      if (rf.isRequired && !val) {
        throw new AppError(`Required registration field missing: ${rf.label}`, 400, {
          code: 'MISSING_CUSTOM_FIELD',
        });
      }
      if (val) {
        answerRecords.push({ fieldId: rf.id, valueText: val });
      }
    }

    let preparedInlineTeam = null;
    let resolvedCustomAnswers = payload.customAnswers || {};

    if (payload.participationMode === 'Team') {
      const minRequired = event.minTeamSize ?? event.teamSize ?? null;
      const maxAllowed = event.maxTeamSize ?? event.teamSize ?? null;

      if (payload.teamId) {
        const team = await prisma.eventTeam.findFirst({
          where: { id: BigInt(payload.teamId), eventId: eid, captainId: uid },
          include: {
            _count: { select: { members: true } },
            registrations: {
              where: { status: { in: ['Pending', 'Confirmed', 'Waitlisted'] } },
              select: { id: true },
            },
          },
        });
        if (!team) {
          throw new AppError('You must be the team captain of a valid team for this event', 400, {
            code: 'INVALID_TEAM',
          });
        }
        if (team.registrations.length > 0) {
          throw new AppError(`Team "${team.teamName}" is already registered for this event`, 409, {
            code: 'DUPLICATE_TEAM_REGISTRATION',
          });
        }
        const memberCount = team._count.members;
        if (minRequired !== null && memberCount < minRequired) {
          throw new AppError(
            `Team "${team.teamName}" needs at least ${minRequired} member(s) before registering (currently ${memberCount}).`,
            400,
            { code: 'TEAM_SIZE_TOO_SMALL' }
          );
        }
        if (maxAllowed !== null && memberCount > maxAllowed) {
          throw new AppError(
            `Team "${team.teamName}" exceeds the maximum allowed ${maxAllowed} member(s) (currently ${memberCount}).`,
            400,
            { code: 'TEAM_SIZE_EXCEEDED' }
          );
        }
      } else {
        const cleanTeamName = String(payload.teamName || '').trim();
        const submittedMembers = payload.teamMembers || [];
        const memberCount = submittedMembers.length;

        if (minRequired !== null && maxAllowed !== null) {
          if (memberCount < minRequired || memberCount > maxAllowed) {
            throw new AppError(
              minRequired === maxAllowed
                ? `Exact team size of ${minRequired} member(s) is required for this event (submitted ${memberCount}).`
                : `Team size must be between ${minRequired} and ${maxAllowed} member(s) (submitted ${memberCount}).`,
              400,
              { code: 'INVALID_TEAM_SIZE' }
            );
          }
        } else if (memberCount < 1) {
          throw new AppError('At least 1 team member is required', 400, {
            code: 'INVALID_TEAM_SIZE',
          });
        }

        // Prevent duplicate participants within the same team (matching email or phone digits)
        const seenEmails = new Set();
        const seenPhones = new Set();
        const normalizedMembers = [];
        for (let idx = 0; idx < submittedMembers.length; idx += 1) {
          const m = submittedMembers[idx];
          const emailNorm = String(m.email || '').trim().toLowerCase();
          const phoneNorm = String(m.phoneNo || '').trim();
          const phoneDigits = phoneNorm.replace(/\D/g, '');

          if (seenEmails.has(emailNorm) || (phoneDigits.length >= 7 && seenPhones.has(phoneDigits))) {
            throw new AppError(
              `Duplicate participant detected within the team at Team Member #${idx + 1} (${m.fullName}). Each member must be unique.`,
              400,
              { code: 'DUPLICATE_TEAM_MEMBER' }
            );
          }
          seenEmails.add(emailNorm);
          if (phoneDigits.length >= 7) seenPhones.add(phoneDigits);
          normalizedMembers.push({
            slot: idx + 1,
            fullName: String(m.fullName || '').trim(),
            email: emailNorm,
            phoneNo: phoneNorm,
            roleLabel: m.roleLabel || 'Player',
          });
        }

        // Prevent duplicate team name or duplicate participant across active event registrations
        const [existingTeamName, existingCaptainMembership, activeEventRegs] = await Promise.all([
          prisma.eventTeam.findFirst({
            where: { eventId: eid, teamName: { equals: cleanTeamName, mode: 'insensitive' } },
            include: {
              registrations: {
                where: { status: { in: ['Pending', 'Confirmed', 'Waitlisted'] } },
                select: { id: true },
              },
            },
          }),
          prisma.teamMember.findUnique({
            where: { eventId_userId: { eventId: eid, userId: uid } },
          }),
          prisma.registration.findMany({
            where: {
              eventId: eid,
              status: { in: ['Pending', 'Confirmed', 'Waitlisted'] },
            },
            select: { id: true, customAnswersJson: true },
          }),
        ]);

        if (existingTeamName && existingTeamName.registrations.length > 0) {
          throw new AppError(`Team name "${cleanTeamName}" is already registered for this event`, 409, {
            code: 'DUPLICATE_TEAM_NAME',
          });
        }
        if (existingCaptainMembership) {
          throw new AppError('You are already part of another team for this event', 409, {
            code: 'ALREADY_IN_EVENT_TEAM',
          });
        }

        for (const r of activeEventRegs) {
          const priorMembers = r.customAnswersJson?.teamRegistration?.members || [];
          for (const pm of priorMembers) {
            const priorEmail = String(pm.email || '').trim().toLowerCase();
            if (priorEmail && seenEmails.has(priorEmail)) {
              throw new AppError(
                `Participant ${priorEmail} is already included in another active team registration for this event`,
                409,
                { code: 'DUPLICATE_EVENT_PARTICIPANT' }
              );
            }
          }
        }

        const teamSnapshot = {
          teamName: cleanTeamName,
          configuredMinSize: minRequired,
          configuredMaxSize: maxAllowed,
          captain: {
            fullName: String(payload.teamCaptain.fullName).trim(),
            email: String(payload.teamCaptain.email).trim().toLowerCase(),
            phoneNo: String(payload.teamCaptain.phoneNo).trim(),
          },
          members: normalizedMembers,
        };
        resolvedCustomAnswers = {
          ...resolvedCustomAnswers,
          teamRegistration: teamSnapshot,
        };
        preparedInlineTeam = {
          cleanTeamName,
          reuseTeamId: existingTeamName ? existingTeamName.id : null,
        };
      }
    }

    async function resolveTeamIdInTx(tx, isConfirmed) {
      if (payload.teamId) {
        if (isConfirmed) {
          await tx.eventTeam.update({
            where: { id: BigInt(payload.teamId) },
            data: { status: 'Confirmed' },
          });
        }
        return BigInt(payload.teamId);
      }
      if (!preparedInlineTeam) return null;
      if (preparedInlineTeam.reuseTeamId) {
        const updatedTeam = await tx.eventTeam.update({
          where: { id: preparedInlineTeam.reuseTeamId },
          data: {
            captainId: uid,
            status: isConfirmed ? 'Confirmed' : 'Draft',
          },
        });
        await tx.teamMember.upsert({
          where: { eventId_userId: { eventId: eid, userId: uid } },
          update: { teamId: updatedTeam.id, roleLabel: 'Captain' },
          create: { teamId: updatedTeam.id, eventId: eid, userId: uid, roleLabel: 'Captain' },
        });
        return updatedTeam.id;
      }
      const createdTeam = await tx.eventTeam.create({
        data: {
          eventId: eid,
          captainId: uid,
          teamName: preparedInlineTeam.cleanTeamName,
          status: isConfirmed ? 'Confirmed' : 'Draft',
        },
      });
      await tx.teamMember.create({
        data: { teamId: createdTeam.id, eventId: eid, userId: uid, roleLabel: 'Captain' },
      });
      return createdTeam.id;
    }

    const totalFee = event.isFree
      ? 0
      : Number(event.registrationFee) + Number(event.platformCharge);
    const codeSuffix = generateOpaqueToken(3).toUpperCase();
    const registrationCode = `KS-${new Date().getFullYear()}-${eventId}-${codeSuffix}`;

    if (isAtCapacity && event.waitlistEnabled) {
      const created = await prisma.$transaction(async (tx) => {
        const resolvedTeamId = await resolveTeamIdInTx(tx, false);
        const reg = await tx.registration.create({
          data: {
            eventId: eid,
            participantId: uid,
            teamId: resolvedTeamId,
            participationMode: payload.participationMode,
            registrationCode,
            status: 'Waitlisted',
            attendanceStatus: 'NotCheckedIn',
            requiredDocUrl: payload.requiredDocUrl || null,
            customAnswersJson: resolvedCustomAnswers,
            rulesAcceptedAt: now,
            feeAmount: totalFee,
          },
        });
        if (answerRecords.length > 0) {
          await tx.registrationAnswer.createMany({
            data: answerRecords.map((a) => ({ registrationId: reg.id, ...a })),
          });
        }
        await tx.registrationStatusHistory.create({
          data: {
            registrationId: reg.id,
            changedById: uid,
            newStatus: 'Waitlisted',
            remarks: 'Added to event waitlist (event at capacity).',
          },
        });
        return reg;
      });

      await recordAuditLog({
        actorId: participantId,
        action: 'PARTICIPANT_JOINED_WAITLIST',
        entityType: 'Registration',
        entityId: created.id,
        details: { eventId, registrationCode },
        ipAddress,
      });

      const full = await assertRegistrationOwnership(participantId, created.id);
      return {
        requiresPayment: false,
        waitlisted: true,
        registration: serializeRegistration(full, true),
      };
    }

    if (event.isFree || totalFee === 0) {
      const qr = makeQrTokenBundle(registrationCode);
      const created = await prisma.$transaction(async (tx) => {
        const resolvedTeamId = await resolveTeamIdInTx(tx, true);
        const reg = await tx.registration.create({
          data: {
            eventId: eid,
            participantId: uid,
            teamId: resolvedTeamId,
            participationMode: payload.participationMode,
            registrationCode,
            status: 'Confirmed',
            attendanceStatus: 'NotCheckedIn',
            qrTokenHash: qr.qrTokenHash,
            qrTokenPreview: qr.qrTokenPreview,
            requiredDocUrl: payload.requiredDocUrl || null,
            customAnswersJson: resolvedCustomAnswers,
            rulesAcceptedAt: now,
            feeAmount: 0,
          },
        });
        if (answerRecords.length > 0) {
          await tx.registrationAnswer.createMany({
            data: answerRecords.map((a) => ({ registrationId: reg.id, ...a })),
          });
        }
        await tx.registrationStatusHistory.create({
          data: {
            registrationId: reg.id,
            changedById: uid,
            newStatus: 'Confirmed',
            remarks: 'Confirmed free registration.',
          },
        });
        await tx.event.update({
          where: { id: eid },
          data: { registeredCount: { increment: 1 } },
        });
        return reg;
      });

      await recordAuditLog({
        actorId: participantId,
        action: 'PARTICIPANT_REGISTERED_FREE_EVENT',
        entityType: 'Registration',
        entityId: created.id,
        details: { eventId, registrationCode },
        ipAddress,
      });

      const full = await assertRegistrationOwnership(participantId, created.id);
      await notificationService
        .dispatch({
          userId: participantId,
          eventId: event.id,
          triggerType: 'RegistrationConfirmed',
          title: `Registration Confirmed: ${event.title}`,
          message: `Your registration (${registrationCode}) for ${event.title} is confirmed and your QR pass is ready.`,
          linkUrl: `/participant/registrations/${toIdString(created.id)}`,
        })
        .catch(() => null);
      await notificationService
        .dispatch({
          userId: event.organizerId,
          eventId: event.id,
          actorId: participantId,
          triggerType: 'RegistrationConfirmed',
          title: `New Confirmed Registration (${registrationCode})`,
          message: `A participant registered and was confirmed for ${event.title}.`,
          linkUrl: `/organizer/events/${toIdString(event.id)}/manage`,
        })
        .catch(() => null);
      return {
        requiresPayment: false,
        registration: serializeRegistration(full, true),
      };
    }

    // Paid flow: create Pending registration + backend Payment order (Razorpay or sandbox)
    const order = await createPaymentOrder({
      amountInr: totalFee,
      currency: event.currency,
      receipt: registrationCode,
    });
    const created = await prisma.$transaction(async (tx) => {
      const resolvedTeamId = await resolveTeamIdInTx(tx, false);
      const reg = await tx.registration.create({
        data: {
          eventId: eid,
          participantId: uid,
          teamId: resolvedTeamId,
          participationMode: payload.participationMode,
          registrationCode,
          status: 'Pending',
          attendanceStatus: 'NotCheckedIn',
          requiredDocUrl: payload.requiredDocUrl || null,
          customAnswersJson: resolvedCustomAnswers,
          rulesAcceptedAt: now,
          feeAmount: totalFee,
        },
      });
      if (answerRecords.length > 0) {
        await tx.registrationAnswer.createMany({
          data: answerRecords.map((a) => ({ registrationId: reg.id, ...a })),
        });
      }
      await tx.registrationStatusHistory.create({
        data: {
          registrationId: reg.id,
          changedById: uid,
          newStatus: 'Pending',
          remarks: `Created payment order ${order.orderId}.`,
        },
      });
      await tx.payment.create({
        data: {
          registrationId: reg.id,
          eventId: eid,
          userId: uid,
          amount: totalFee,
          currency: event.currency,
          gateway: order.gateway,
          gatewayOrderId: order.orderId,
          status: 'Pending',
        },
      });
      return reg;
    });

    await recordAuditLog({
      actorId: participantId,
      action: 'PARTICIPANT_CREATED_PAYMENT_ORDER',
      entityType: 'Registration',
      entityId: created.id,
      details: { eventId, orderId: order.orderId, totalFee },
      ipAddress,
    });

    const full = await assertRegistrationOwnership(participantId, created.id);
    await notificationService
      .dispatch({
        userId: participantId,
        eventId: event.id,
        triggerType: 'RegistrationSubmitted',
        title: `Registration Submitted: ${event.title}`,
        message: `Registration ${registrationCode} created. Complete payment (₹${totalFee}) to confirm your spot.`,
        linkUrl: `/participant/registrations/${toIdString(created.id)}`,
      })
      .catch(() => null);
    return {
      requiresPayment: true,
      gatewayMode: order.mode,
      registration: serializeRegistration(full, true),
    };
  },

  async verifyPaymentAndConfirm(participantId, registrationId, payload, { ipAddress } = {}) {
    const reg = await assertRegistrationOwnership(participantId, registrationId);
    if (reg.status === 'Confirmed') {
      return serializeRegistration(reg, true);
    }
    if (reg.status === 'Cancelled') {
      throw new AppError('Cancelled registrations cannot be confirmed', 400, {
        code: 'REGISTRATION_CANCELLED',
      });
    }

    const pendingPayment = reg.payments.find(
      (p) => p.gatewayOrderId === payload.gatewayOrderId && p.status === 'Pending'
    );
    if (!pendingPayment) {
      throw new AppError('Matching pending backend payment order not found', 400, {
        code: 'PAYMENT_ORDER_NOT_FOUND',
      });
    }

    if (isPaymentGatewayConfigured()) {
      const validSig = verifyRazorpaySignature({
        orderId: payload.gatewayOrderId,
        paymentId: payload.gatewayPaymentId,
        signature: payload.gatewaySignature,
      });
      if (!validSig) {
        throw new AppError('Payment gateway signature verification failed', 400, {
          code: 'INVALID_PAYMENT_SIGNATURE',
        });
      }
    }

    const now = new Date();
    const qr = makeQrTokenBundle(reg.registrationCode);

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: pendingPayment.id },
        data: {
          gatewayPaymentId: payload.gatewayPaymentId,
          status: 'Success',
          paidAt: now,
        },
      });
      await tx.registration.update({
        where: { id: reg.id },
        data: {
          status: 'Confirmed',
          qrTokenHash: qr.qrTokenHash,
          qrTokenPreview: qr.qrTokenPreview,
        },
      });
      if (reg.teamId) {
        await tx.eventTeam.update({
          where: { id: reg.teamId },
          data: { status: 'Confirmed' },
        });
      }
      await tx.registrationStatusHistory.create({
        data: {
          registrationId: reg.id,
          changedById: BigInt(participantId),
          previousStatus: reg.status,
          newStatus: 'Confirmed',
          remarks: `Verified payment ${payload.gatewayPaymentId}.`,
        },
      });
      await tx.event.update({
        where: { id: reg.eventId },
        data: { registeredCount: { increment: 1 } },
      });
    });

    await recordAuditLog({
      actorId: participantId,
      action: 'PARTICIPANT_PAYMENT_VERIFIED_CONFIRMED',
      entityType: 'Registration',
      entityId: reg.id,
      details: {
        paymentId: toIdString(pendingPayment.id),
        gatewayPaymentId: payload.gatewayPaymentId,
      },
      ipAddress,
    });

    const refreshed = await assertRegistrationOwnership(participantId, registrationId);
    await notificationService
      .dispatch({
        userId: participantId,
        eventId: reg.eventId,
        triggerType: 'PaymentSuccess',
        title: `Payment Verified & Confirmed: ${reg.event?.title || 'Event'}`,
        message: `Payment ${payload.gatewayPaymentId} succeeded. Your registration ${reg.registrationCode} is now confirmed.`,
        linkUrl: `/participant/registrations/${toIdString(reg.id)}`,
      })
      .catch(() => null);
    if (reg.event?.organizerId) {
      await notificationService
        .dispatch({
          userId: reg.event.organizerId,
          eventId: reg.eventId,
          actorId: participantId,
          triggerType: 'RegistrationConfirmed',
          title: `Paid Registration Confirmed (${reg.registrationCode})`,
          message: `Participant completed payment for ${reg.event.title}.`,
          linkUrl: `/organizer/events/${toIdString(reg.eventId)}/manage`,
        })
        .catch(() => null);
    }
    return serializeRegistration(refreshed, true);
  },

  async failPayment(participantId, registrationId, { gatewayOrderId, reason }, { ipAddress } = {}) {
    const reg = await assertRegistrationOwnership(participantId, registrationId);
    const pending = reg.payments.find(
      (p) => p.gatewayOrderId === gatewayOrderId && p.status === 'Pending'
    );
    if (!pending) {
      throw new AppError('Pending payment order not found', 404, {
        code: 'PAYMENT_ORDER_NOT_FOUND',
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: pending.id },
        data: { status: 'Failed' },
      });
      await tx.registrationStatusHistory.create({
        data: {
          registrationId: reg.id,
          changedById: BigInt(participantId),
          previousStatus: reg.status,
          newStatus: reg.status,
          remarks: `Payment attempt failed (${gatewayOrderId}): ${reason}`,
        },
      });
    });

    await recordAuditLog({
      actorId: participantId,
      action: 'PARTICIPANT_PAYMENT_FAILED',
      entityType: 'Payment',
      entityId: pending.id,
      details: { gatewayOrderId, reason },
      ipAddress,
    });

    const refreshed = await assertRegistrationOwnership(participantId, registrationId);
    await notificationService
      .dispatch({
        userId: participantId,
        eventId: reg.eventId,
        triggerType: 'PaymentFailed',
        title: `Payment Failed (${reg.event?.title || 'Event'})`,
        message: `Payment attempt for ${reg.registrationCode} failed (${reason}). You can retry from your registration card.`,
        linkUrl: `/participant/registrations/${toIdString(reg.id)}`,
      })
      .catch(() => null);
    return serializeRegistration(refreshed, true);
  },

  async retryPayment(participantId, registrationId, { ipAddress } = {}) {
    const reg = await assertRegistrationOwnership(participantId, registrationId);
    if (reg.status === 'Confirmed') {
      throw new AppError('Registration is already confirmed', 400, { code: 'ALREADY_CONFIRMED' });
    }
    if (reg.status === 'Cancelled') {
      throw new AppError('Cancelled registrations cannot retry payment', 400, {
        code: 'REGISTRATION_CANCELLED',
      });
    }
    if (Number(reg.feeAmount) <= 0) {
      throw new AppError('No fee balance due for this registration', 400, { code: 'NO_FEE_DUE' });
    }

    // Create a brand new immutable Payment attempt row without overwriting historical attempts
    const order = await createPaymentOrder({
      amountInr: Number(reg.feeAmount),
      currency: reg.event?.currency || 'INR',
      receipt: `${reg.registrationCode}-R`,
    });

    const newPayment = await prisma.$transaction(async (tx) => {
      const createdPay = await tx.payment.create({
        data: {
          registrationId: reg.id,
          eventId: reg.eventId,
          userId: BigInt(participantId),
          amount: reg.feeAmount,
          currency: reg.event?.currency || 'INR',
          gateway: order.gateway,
          gatewayOrderId: order.orderId,
          status: 'Pending',
        },
      });
      await tx.registrationStatusHistory.create({
        data: {
          registrationId: reg.id,
          changedById: BigInt(participantId),
          previousStatus: reg.status,
          newStatus: 'Pending',
          remarks: `Created retry payment order ${order.orderId}.`,
        },
      });
      return createdPay;
    });

    await recordAuditLog({
      actorId: participantId,
      action: 'PARTICIPANT_RETRIED_PAYMENT',
      entityType: 'Payment',
      entityId: newPayment.id,
      details: { orderId: order.orderId },
      ipAddress,
    });

    const refreshed = await assertRegistrationOwnership(participantId, registrationId);
    return {
      gatewayMode: order.mode,
      registration: serializeRegistration(refreshed, true),
    };
  },

  async getVerifiedReceipt(participantId, registrationId) {
    const reg = await assertRegistrationOwnership(participantId, registrationId);
    if (reg.status !== 'Confirmed') {
      throw new AppError('Receipt is generated only after verified registration confirmation', 403, {
        code: 'RECEIPT_UNAVAILABLE',
      });
    }
    const paidTx = reg.payments.find((p) => p.status === 'Success');
    if (Number(reg.feeAmount) > 0 && !paidTx) {
      throw new AppError('Verified payment transaction required for receipt', 403, {
        code: 'PAYMENT_NOT_VERIFIED',
      });
    }

    return {
      receiptNumber: `RCPT-${reg.registrationCode}`,
      registrationCode: reg.registrationCode,
      eventTitle: reg.event?.title,
      venue: reg.event?.venue ? `${reg.event.venue.name}, ${reg.event.venue.city}` : null,
      participationMode: reg.participationMode,
      teamName: reg.team?.teamName || null,
      bibNumber: reg.bibNumber,
      qrTokenPreview: reg.qrTokenPreview,
      qrVerificationToken: buildSignedQrPassToken({
        registrationId: reg.id,
        eventId: reg.eventId,
        qrTokenHash: reg.qrTokenHash,
      }),
      amountPaid: Number(reg.feeAmount),
      currency: paidTx?.currency || reg.event?.currency || 'INR',
      gatewayOrderId: paidTx?.gatewayOrderId || 'FREE_ENTRY',
      gatewayPaymentId: paidTx?.gatewayPaymentId || 'FREE_ENTRY',
      paidAt: paidTx?.paidAt || reg.registeredAt,
    };
  },

  // --- 6.4 Registration Management, Receipt, Cancel, Refund, Feedback ---
  async getRegistrationDetails(participantId, registrationId) {
    const reg = await assertRegistrationOwnership(participantId, registrationId);
    return serializeRegistration(reg, true);
  },

  async cancelRegistration(participantId, registrationId, { reason }, { ipAddress } = {}) {
    const reg = await assertRegistrationOwnership(participantId, registrationId);
    if (reg.status === 'Cancelled') {
      throw new AppError('Registration is already cancelled', 400, { code: 'ALREADY_CANCELLED' });
    }
    if (reg.event && new Date(reg.event.startDate) <= new Date()) {
      throw new AppError('Cannot cancel after the event has started', 400, {
        code: 'EVENT_ALREADY_STARTED',
      });
    }

    const wasConfirmed = reg.status === 'Confirmed';
    await prisma.$transaction(async (tx) => {
      await tx.registration.update({
        where: { id: reg.id },
        data: {
          status: 'Cancelled',
          cancelledAt: new Date(),
          cancellationReason: reason || null,
        },
      });
      await tx.registrationStatusHistory.create({
        data: {
          registrationId: reg.id,
          changedById: BigInt(participantId),
          previousStatus: reg.status,
          newStatus: 'Cancelled',
          remarks: reason || 'Cancelled by participant',
        },
      });
      if (wasConfirmed) {
        await tx.event.update({
          where: { id: reg.eventId },
          data: { registeredCount: { decrement: 1 } },
        });
      }
    });

    await recordAuditLog({
      actorId: participantId,
      action: 'PARTICIPANT_CANCELLED_REGISTRATION',
      entityType: 'Registration',
      entityId: reg.id,
      details: { reason },
      ipAddress,
    });

    const refreshed = await assertRegistrationOwnership(participantId, registrationId);
    return serializeRegistration(refreshed, true);
  },

  async submitRefundRequest(participantId, registrationId, { reason }, { ipAddress } = {}) {
    const reg = await assertRegistrationOwnership(participantId, registrationId);
    const paidTx = reg.payments.find((p) => p.status === 'Success');
    if (!paidTx) {
      throw new AppError('No successful payment transaction is eligible for a refund', 400, {
        code: 'NO_ELIGIBLE_PAYMENT',
      });
    }

    const existingReq = await prisma.refundRequest.findFirst({
      where: {
        paymentId: paidTx.id,
        status: { in: ['Requested', 'Approved', 'Processed'] },
      },
    });
    if (existingReq) {
      throw new AppError('A refund request already exists for this payment', 409, {
        code: 'REFUND_ALREADY_REQUESTED',
      });
    }

    const saved = await prisma.refundRequest.create({
      data: {
        paymentId: paidTx.id,
        eventId: reg.eventId,
        userId: BigInt(participantId),
        amount: paidTx.amount,
        reason,
        status: 'Requested',
      },
    });

    await recordAuditLog({
      actorId: participantId,
      action: 'PARTICIPANT_SUBMITTED_REFUND',
      entityType: 'RefundRequest',
      entityId: saved.id,
      details: { registrationId, amount: Number(saved.amount) },
      ipAddress,
    });

    return {
      id: toIdString(saved.id),
      amount: Number(saved.amount),
      reason: saved.reason,
      status: saved.status,
    };
  },

  async submitFeedback(participantId, eventId, { rating, comment }, { ipAddress } = {}) {
    const uid = BigInt(participantId);
    const eid = BigInt(eventId);
    const reg = await prisma.registration.findFirst({
      where: { eventId: eid, participantId: uid, status: 'Confirmed' },
      include: { event: true, participant: true },
    });
    if (!reg) {
      throw new AppError('Only confirmed participants can submit feedback for an event', 403, {
        code: 'NOT_REGISTERED',
      });
    }
    if (reg.event.executionStatus !== 'Completed') {
      throw new AppError('Feedback opens after event completion', 400, {
        code: 'EVENT_NOT_COMPLETED',
      });
    }

    const saved = await prisma.feedback.create({
      data: {
        eventId: eid,
        userId: uid,
        authorName: `${reg.participant.firstName} ${reg.participant.lastName}`,
        authorRoleLabel: 'Participant',
        rating,
        comment,
        isPublic: true,
        isApproved: false,
      },
    });

    await recordAuditLog({
      actorId: participantId,
      action: 'PARTICIPANT_SUBMITTED_FEEDBACK',
      entityType: 'Feedback',
      entityId: saved.id,
      details: { eventId, rating },
      ipAddress,
    });

    return { id: toIdString(saved.id), rating: saved.rating, isApproved: saved.isApproved };
  },

  async uploadRegistrationDoc(participantId, file) {
    const asset = await saveUploadedImage(file, {
      folder: 'registration-docs',
      prefix: `reg_doc_${participantId}`,
    });
    return asset;
  },

  // --- 6.5 Team Management & Invitations ---
  async listTeamsAndInvitations(participantId) {
    const uid = BigInt(participantId);
    const user = await prisma.user.findUnique({ where: { id: uid }, select: { email: true } });

    const [memberships, incomingInvitations, eligibleEvents] = await Promise.all([
      prisma.teamMember.findMany({
        where: { userId: uid },
        include: {
          team: {
            include: {
              event: {
                select: {
                  id: true,
                  title: true,
                  slug: true,
                  startDate: true,
                  teamSize: true,
                  minTeamSize: true,
                  maxTeamSize: true,
                },
              },
              members: {
                include: {
                  user: { select: { id: true, firstName: true, lastName: true, email: true } },
                },
              },
              invitations: { orderBy: { createdAt: 'desc' } },
            },
          },
        },
      }),
      prisma.teamInvitation.findMany({
        where: {
          OR: [{ invitedUserId: uid }, ...(user?.email ? [{ invitedEmail: user.email }] : [])],
          status: 'Pending',
        },
        include: {
          team: {
            include: {
              captain: { select: { firstName: true, lastName: true, email: true } },
            },
          },
          event: { select: { id: true, title: true, slug: true } },
        },
      }),
      prisma.event.findMany({
        where: {
          deletedAt: null,
          approvalStatus: 'Approved',
          publicationStatus: 'Published',
          executionStatus: 'Upcoming',
          participationType: { in: ['Team', 'Both'] },
        },
        select: { id: true, title: true, slug: true, teamSize: true, minTeamSize: true, maxTeamSize: true },
      }),
    ]);

    return {
      teams: memberships.map((m) => ({
        id: toIdString(m.team.id),
        teamName: m.team.teamName,
        status: m.team.status,
        myRole: m.roleLabel,
        isCaptain: m.team.captainId === uid,
        event: { ...m.team.event, id: toIdString(m.team.event.id) },
        members: m.team.members.map((mem) => ({
          id: toIdString(mem.id),
          userId: toIdString(mem.user.id),
          name: `${mem.user.firstName} ${mem.user.lastName}`,
          email: mem.user.email,
          roleLabel: mem.roleLabel,
        })),
        invitations: m.team.invitations.map((inv) => ({
          id: toIdString(inv.id),
          invitedEmail: inv.invitedEmail,
          status: inv.status,
        })),
      })),
      incomingInvitations: incomingInvitations.map((inv) => ({
        id: toIdString(inv.id),
        teamId: toIdString(inv.teamId),
        teamName: inv.team.teamName,
        captainName: `${inv.team.captain.firstName} ${inv.team.captain.lastName}`,
        event: { ...inv.event, id: toIdString(inv.event.id) },
        status: inv.status,
      })),
      teamEligibleEvents: eligibleEvents.map((e) => ({ ...e, id: toIdString(e.id) })),
    };
  },

  async createTeam(participantId, { eventId, teamName }, { ipAddress } = {}) {
    const uid = BigInt(participantId);
    const eid = BigInt(eventId);

    const event = await prisma.event.findFirst({
      where: {
        id: eid,
        deletedAt: null,
        approvalStatus: 'Approved',
        publicationStatus: 'Published',
      },
    });
    if (!event || !['Team', 'Both'].includes(event.participationType)) {
      throw new AppError('Selected event does not support team registration', 400, {
        code: 'TEAM_NOT_SUPPORTED',
      });
    }

    const existingMembership = await prisma.teamMember.findUnique({
      where: { eventId_userId: { eventId: eid, userId: uid } },
    });
    if (existingMembership) {
      throw new AppError('You are already part of a team for this event', 409, {
        code: 'ALREADY_IN_EVENT_TEAM',
      });
    }

    const team = await prisma.$transaction(async (tx) => {
      const createdTeam = await tx.eventTeam.create({
        data: { eventId: eid, captainId: uid, teamName, status: 'Draft' },
      });
      await tx.teamMember.create({
        data: { teamId: createdTeam.id, eventId: eid, userId: uid, roleLabel: 'Captain' },
      });
      return createdTeam;
    });

    await recordAuditLog({
      actorId: participantId,
      action: 'PARTICIPANT_CREATED_TEAM',
      entityType: 'EventTeam',
      entityId: team.id,
      details: { eventId, teamName },
      ipAddress,
    });

    return { id: toIdString(team.id), teamName: team.teamName, eventId: toIdString(team.eventId) };
  },

  async inviteTeamMember(participantId, teamId, { invitedEmail }, { ipAddress } = {}) {
    const uid = BigInt(participantId);
    const tid = BigInt(teamId);

    const team = await prisma.eventTeam.findUnique({
      where: { id: tid },
      include: {
        event: { select: { id: true, teamSize: true, minTeamSize: true, maxTeamSize: true } },
        _count: { select: { members: true } },
      },
    });
    if (!team) throw new AppError('Team not found', 404, { code: 'TEAM_NOT_FOUND' });
    if (team.captainId !== uid) {
      throw new AppError('Only the team captain can invite members', 403, { code: 'FORBIDDEN' });
    }
    const maxAllowed = team.event?.maxTeamSize ?? team.event?.teamSize ?? null;
    if (maxAllowed !== null && team._count.members >= maxAllowed) {
      throw new AppError(
        `This team has already reached the maximum team size (${maxAllowed} member(s)) for this event`,
        400,
        { code: 'TEAM_FULL' }
      );
    }

    const invitedUser = await prisma.user.findUnique({ where: { email: invitedEmail } });
    if (invitedUser) {
      const conflict = await prisma.teamMember.findUnique({
        where: { eventId_userId: { eventId: team.eventId, userId: invitedUser.id } },
      });
      if (conflict) {
        throw new AppError('This user is already on a team for this event', 409, {
          code: 'CONFLICTING_TEAM_MEMBERSHIP',
        });
      }
    }

    const inv = await prisma.teamInvitation.upsert({
      where: { teamId_invitedEmail: { teamId: tid, invitedEmail } },
      update: { status: 'Pending', invitedUserId: invitedUser?.id || null, respondedAt: null },
      create: {
        teamId: tid,
        eventId: team.eventId,
        invitedEmail,
        invitedUserId: invitedUser?.id || null,
        status: 'Pending',
      },
    });

    await recordAuditLog({
      actorId: participantId,
      action: 'CAPTAIN_SENT_TEAM_INVITE',
      entityType: 'TeamInvitation',
      entityId: inv.id,
      details: { teamId, invitedEmail },
      ipAddress,
    });

    return { id: toIdString(inv.id), invitedEmail: inv.invitedEmail, status: inv.status };
  },

  async respondToInvitation(participantId, invitationId, { decision }, { ipAddress } = {}) {
    const uid = BigInt(participantId);
    const user = await prisma.user.findUnique({ where: { id: uid }, select: { email: true } });
    const inv = await prisma.teamInvitation.findUnique({
      where: { id: BigInt(invitationId) },
      include: {
        team: {
          include: {
            event: { select: { teamSize: true, minTeamSize: true, maxTeamSize: true } },
            _count: { select: { members: true } },
          },
        },
      },
    });

    if (!inv || inv.status !== 'Pending') {
      throw new AppError('Pending invitation not found', 404, { code: 'INVITATION_NOT_FOUND' });
    }
    const matchesUser = inv.invitedUserId === uid || (user?.email && inv.invitedEmail === user.email);
    if (!matchesUser) {
      throw new AppError('This invitation does not belong to your account', 403, {
        code: 'FORBIDDEN',
      });
    }

    if (decision === 'Accepted') {
      const maxAllowed = inv.team?.event?.maxTeamSize ?? inv.team?.event?.teamSize ?? null;
      if (maxAllowed !== null && (inv.team?._count?.members || 0) >= maxAllowed) {
        throw new AppError(
          `Cannot join: team has already reached the maximum team size of ${maxAllowed} member(s)`,
          400,
          { code: 'TEAM_FULL' }
        );
      }
      const conflict = await prisma.teamMember.findUnique({
        where: { eventId_userId: { eventId: inv.eventId, userId: uid } },
      });
      if (conflict) {
        throw new AppError('You are already registered on another team for this event', 409, {
          code: 'CONFLICTING_TEAM_MEMBERSHIP',
        });
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.teamInvitation.update({
        where: { id: inv.id },
        data: { status: decision, invitedUserId: uid, respondedAt: new Date() },
      });
      if (decision === 'Accepted') {
        await tx.teamMember.create({
          data: { teamId: inv.teamId, eventId: inv.eventId, userId: uid, roleLabel: 'Player' },
        });
      }
    });

    await recordAuditLog({
      actorId: participantId,
      action: `PARTICIPANT_TEAM_INVITE_${decision.toUpperCase()}`,
      entityType: 'TeamInvitation',
      entityId: inv.id,
      ipAddress,
    });

    return { id: toIdString(inv.id), status: decision };
  },
};

import fs from 'node:fs/promises';
import path from 'node:path';
import { isCloudinaryConfigured, uploadToCloudinary } from '../config/cloudinary.js';
import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { serializeAuditLog, toIdString } from '../utils/crypto.js';
import { saveUploadedImage } from '../utils/mediaStorage.js';
import { notificationService } from './notification.service.js';

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
}

function validateEventDatesAndCapacity(payload, registeredCount = 0) {
  const start = new Date(payload.startDate);
  const end = new Date(payload.endDate);
  const regOpen = new Date(payload.regOpenDate);
  const regClose = new Date(payload.regCloseDate);

  if (end <= start) {
    throw new AppError('Event end date/time must be after start date/time', 400, {
      code: 'INVALID_EVENT_DATES',
    });
  }
  if (regClose <= regOpen) {
    throw new AppError('Registration closing date must be after opening date', 400, {
      code: 'INVALID_REG_WINDOW',
    });
  }
  if (regClose > end) {
    throw new AppError('Registration closing date cannot be after event end date', 400, {
      code: 'INVALID_REG_WINDOW',
    });
  }
  if (Number(payload.maxCapacity) < Number(registeredCount)) {
    throw new AppError(
      `Capacity cannot be below current registrations (${registeredCount})`,
      400,
      { code: 'CAPACITY_BELOW_REGISTRATIONS' }
    );
  }
}

function normalizeTeamSizeConfig(payload, existing = null) {
  const effectiveType = payload.participationType ?? existing?.participationType ?? 'Individual';
  if (effectiveType === 'Individual') {
    return { teamSize: null, minTeamSize: null, maxTeamSize: null };
  }

  const fixed = payload.teamSize !== undefined ? payload.teamSize : existing?.teamSize ?? null;
  const minT =
    payload.minTeamSize !== undefined ? payload.minTeamSize : existing?.minTeamSize ?? null;
  const maxT =
    payload.maxTeamSize !== undefined ? payload.maxTeamSize : existing?.maxTeamSize ?? null;

  if (minT !== null && maxT !== null) {
    if (!Number.isInteger(minT) || minT < 1 || !Number.isInteger(maxT) || maxT < minT) {
      throw new AppError(
        'Minimum and maximum team sizes must be positive whole numbers with max >= min',
        400,
        { code: 'INVALID_TEAM_SIZE' }
      );
    }
    return {
      teamSize: minT === maxT ? minT : fixed,
      minTeamSize: minT,
      maxTeamSize: maxT,
    };
  }

  if (fixed !== null) {
    if (!Number.isInteger(fixed) || fixed < 1) {
      throw new AppError('Team size must be a positive whole number', 400, {
        code: 'INVALID_TEAM_SIZE',
      });
    }
    return {
      teamSize: fixed,
      minTeamSize: fixed,
      maxTeamSize: fixed,
    };
  }

  throw new AppError('Team size is required when Team participation is enabled', 400, {
    code: 'TEAM_SIZE_REQUIRED',
  });
}

function computeWizardProgress(event) {
  const teamConfigOk =
    event.participationType === 'Individual' ||
    Boolean(
      (event.teamSize && event.teamSize >= 1) ||
        (event.minTeamSize && event.maxTeamSize && event.minTeamSize <= event.maxTeamSize)
    );
  const checks = [
    { key: 'Basic Info', ok: Boolean(event.title && event.categoryId && event.description) },
    { key: 'Dates & Window', ok: Boolean(event.startDate && event.endDate && event.regOpenDate && event.regCloseDate) },
    { key: 'Venue', ok: Boolean(event.venueId) },
    {
      key: 'Participation, Team Size & Capacity',
      ok: Boolean(event.participationType && event.maxCapacity > 0 && teamConfigOk),
    },
    { key: 'Pricing', ok: event.isFree || Number(event.registrationFee) >= 0 },
    { key: 'Banner Media', ok: Boolean(event.bannerUrl) },
    { key: 'Rules & Refund Policy', ok: Boolean(event.rules && event.cancellationPolicy) },
    { key: 'Budget Estimate', ok: Boolean(event.budget) },
  ];

  const completed = checks.filter((c) => c.ok).length;
  const missingFields = checks.filter((c) => !c.ok).map((c) => c.key);

  return {
    percent: Math.round((completed / checks.length) * 100),
    completedSteps: completed,
    totalSteps: checks.length,
    missingFields,
  };
}

async function assertEventOwnership(organizerId, eventId) {
  const event = await prisma.event.findFirst({
    where: { id: BigInt(eventId), deletedAt: null },
    include: {
      category: true,
      subcategory: true,
      venue: true,
      budget: true,
      schedules: { orderBy: [{ displayOrder: 'asc' }, { sessionDate: 'asc' }] },
      registrationFields: { orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }] },
      approvals: {
        orderBy: { createdAt: 'desc' },
        include: {
          reviewer: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
      },
      eventSponsors: {
        include: { sponsor: true },
      },
      galleryMedia: { orderBy: { displayOrder: 'asc' } },
      announcements: { orderBy: { sentAt: 'desc' } },
    },
  });

  if (!event) {
    throw new AppError('Event not found', 404, { code: 'EVENT_NOT_FOUND' });
  }
  if (event.organizerId !== BigInt(organizerId)) {
    throw new AppError('You do not have permission to manage another organizer’s event', 403, {
      code: 'FORBIDDEN',
    });
  }
  return event;
}

function serializeOrganizerEvent(event) {
  return {
    id: toIdString(event.id),
    title: event.title,
    slug: event.slug,
    shortSummary: event.shortSummary,
    description: event.description,
    categoryId: toIdString(event.categoryId),
    subcategoryId: toIdString(event.subcategoryId),
    venueId: toIdString(event.venueId),
    eventType: event.eventType,
    participationType: event.participationType,
    teamSize: event.teamSize ?? null,
    minTeamSize: event.minTeamSize ?? null,
    maxTeamSize: event.maxTeamSize ?? null,
    eligibility: event.eligibility,
    ageGroup: event.ageGroup,
    genderDivision: event.genderDivision,
    participationCategory: event.participationCategory,
    rules: event.rules,
    participantInstructions: event.participantInstructions,
    requiredDocuments: event.requiredDocuments,
    facilitiesInfo: event.facilitiesInfo,
    accessibilityInfo: event.accessibilityInfo,
    cancellationPolicy: event.cancellationPolicy,
    cancellationReason: event.cancellationReason,
    timeZone: event.timeZone,
    startDate: event.startDate,
    endDate: event.endDate,
    regOpenDate: event.regOpenDate,
    regCloseDate: event.regCloseDate,
    isFree: event.isFree,
    registrationFee: Number(event.registrationFee),
    platformCharge: Number(event.platformCharge),
    earlyBirdFee: event.earlyBirdFee !== null ? Number(event.earlyBirdFee) : null,
    earlyBirdEndDate: event.earlyBirdEndDate,
    bannerUrl: event.bannerUrl,
    thumbnailUrl: event.thumbnailUrl,
    maxCapacity: event.maxCapacity,
    registeredCount: event.registeredCount,
    waitlistEnabled: Boolean(event.waitlistEnabled),
    approvalStatus: event.approvalStatus,
    publicationStatus: event.publicationStatus,
    executionStatus: event.executionStatus,
    isFeatured: event.isFeatured,
    wizardProgress: computeWizardProgress(event),
    category: event.category ? { id: toIdString(event.category.id), name: event.category.name } : null,
    subcategory: event.subcategory
      ? { id: toIdString(event.subcategory.id), name: event.subcategory.name }
      : null,
    venue: event.venue ? { ...event.venue, id: toIdString(event.venue.id) } : null,
    schedules: (event.schedules || []).map((s) => ({
      id: toIdString(s.id),
      title: s.title,
      sessionType: s.sessionType,
      status: s.status,
      description: s.description,
      sessionDate: s.sessionDate ? new Date(s.sessionDate).toISOString().slice(0, 10) : '',
      startTime: s.startTime,
      endTime: s.endTime,
      venueArea: s.venueArea,
      officialName: s.officialName,
      isPublished: s.isPublished,
    })),
    registrationFields: (event.registrationFields || []).map((rf) => ({
      id: toIdString(rf.id),
      label: rf.label,
      fieldKey: rf.fieldKey,
      fieldType: rf.fieldType,
      options: rf.options,
      isRequired: rf.isRequired,
      displayOrder: rf.displayOrder,
    })),
    budget: event.budget
      ? {
          targetBudget: Number(event.budget.targetBudget),
          estimatedRevenue: Number(event.budget.estimatedRevenue),
          estimatedSponsorship: Number(event.budget.estimatedSponsorship),
          expectedRegistrations: event.budget.expectedRegistrations,
          actualExpenses: Number(event.budget.actualExpenses),
          expenseItems: Array.isArray(event.budget.expenseItemsJson)
            ? event.budget.expenseItemsJson
            : [],
          notes: event.budget.notes,
        }
      : null,
    approvals: (event.approvals || []).map((a) => ({
      id: toIdString(a.id),
      previousStatus: a.previousStatus,
      decision: a.decision,
      remarks: a.remarks,
      createdAt: a.createdAt,
      reviewer: a.reviewer
        ? { id: toIdString(a.reviewer.id), name: `${a.reviewer.firstName} ${a.reviewer.lastName}` }
        : null,
    })),
    sponsors: (event.eventSponsors || []).map((es) => ({
      id: toIdString(es.id),
      sponsorId: toIdString(es.sponsor.id),
      name: es.sponsor.name,
      tier: es.tier,
      amount: es.amount ? Number(es.amount) : null,
    })),
    gallery: (event.galleryMedia || []).map((m) => ({
      id: toIdString(m.id),
      title: m.title,
      caption: m.caption,
      imageUrl: m.imageUrl,
    })),
    announcements: (event.announcements || []).map((an) => ({
      id: toIdString(an.id),
      title: an.title,
      message: an.message,
      audience: an.audience,
      sentAt: an.sentAt,
    })),
    updatedAt: event.updatedAt,
  };
}

export const organizerService = {
  // --- 5.1 Profile ---
  async getProfile(organizerId) {
    const user = await prisma.user.findUnique({
      where: { id: BigInt(organizerId) },
      include: { organizerProfile: true },
    });
    if (!user) throw new AppError('Organizer not found', 404, { code: 'USER_NOT_FOUND' });

    const op = user.organizerProfile;
    return {
      user: {
        id: toIdString(user.id),
        fullName: `${user.firstName} ${user.lastName}`,
        email: user.email,
        phoneNo: user.phoneNo,
        isVerified: user.isVerified,
      },
      profile: op
        ? {
            id: toIdString(op.id),
            organizationName: op.organizationName,
            organizationType: op.organizationType,
            contactPerson: op.contactPerson,
            contactEmail: op.contactEmail,
            contactPhone: op.contactPhone,
            address: op.address,
            website: op.website,
            logoUrl: op.logoUrl,
            verificationDocUrl: op.verificationDocUrl,
            verificationRemarks: op.verificationRemarks,
            payoutAccountName: op.payoutAccountName,
            payoutAccountLast4: op.payoutAccountLast4,
            payoutIfsc: op.payoutIfsc,
            description: op.description,
            isApproved: op.isApproved,
          }
        : null,
    };
  },

  async updateProfile(organizerId, payload, { ipAddress } = {}) {
    const uid = BigInt(organizerId);
    await prisma.organizerProfile.upsert({
      where: { userId: uid },
      update: {
        ...payload,
        contactEmail: payload.contactEmail || null,
        website: payload.website || null,
      },
      create: {
        userId: uid,
        ...payload,
        contactEmail: payload.contactEmail || null,
        website: payload.website || null,
      },
    });
    await recordAuditLog({
      actorId: organizerId,
      action: 'ORGANIZER_UPDATED_PROFILE',
      entityType: 'OrganizerProfile',
      entityId: organizerId,
      ipAddress,
    });
    return this.getProfile(organizerId);
  },

  async uploadLogo(organizerId, file, { ipAddress } = {}) {
    const { url } = await saveUploadedImage(file, {
      folder: 'organizers',
      prefix: `org_${organizerId}`,
    });
    await prisma.organizerProfile.upsert({
      where: { userId: BigInt(organizerId) },
      update: { logoUrl: url },
      create: { userId: BigInt(organizerId), organizationName: 'Organizer', logoUrl: url },
    });
    await recordAuditLog({
      actorId: organizerId,
      action: 'ORGANIZER_UPLOADED_LOGO',
      entityType: 'OrganizerProfile',
      entityId: organizerId,
      ipAddress,
    });
    return this.getProfile(organizerId);
  },

  async uploadVerificationDoc(organizerId, file, { ipAddress } = {}) {
    if (!file) {
      throw new AppError('Attach a verification document (PDF, JPEG, PNG, or WebP)', 400, {
        code: 'FILE_REQUIRED',
      });
    }
    let docUrl;
    if (isCloudinaryConfigured()) {
      const up = await uploadToCloudinary(file.buffer, {
        folder: 'khelsetu/organizer-docs',
        resourceType: 'auto',
      });
      docUrl = up.secure_url;
    } else {
      const dir = path.resolve(process.cwd(), 'uploads', 'organizer-docs');
      await fs.mkdir(dir, { recursive: true });
      const ext = file.mimetype === 'application/pdf' ? 'pdf' : 'png';
      const fname = `verify_${organizerId}_${Date.now()}.${ext}`;
      await fs.writeFile(path.join(dir, fname), file.buffer);
      docUrl = `/uploads/organizer-docs/${fname}`;
    }

    await prisma.organizerProfile.upsert({
      where: { userId: BigInt(organizerId) },
      update: { verificationDocUrl: docUrl },
      create: {
        userId: BigInt(organizerId),
        organizationName: 'Organizer',
        verificationDocUrl: docUrl,
      },
    });
    await recordAuditLog({
      actorId: organizerId,
      action: 'ORGANIZER_UPLOADED_VERIFICATION_DOC',
      entityType: 'OrganizerProfile',
      entityId: organizerId,
      ipAddress,
    });
    return this.getProfile(organizerId);
  },

  // --- 5.2 Dashboard Overview ---
  async getDashboardOverview(organizerId) {
    const oid = BigInt(organizerId);
    const [profileBundle, myEvents, paymentAgg, volunteerCount, recentLogs] = await Promise.all([
      this.getProfile(organizerId),
      prisma.event.findMany({
        where: { organizerId: oid, deletedAt: null },
        orderBy: { startDate: 'asc' },
        include: {
          category: { select: { name: true } },
          venue: { select: { name: true, city: true } },
          _count: { select: { registrations: true, volunteerAssignments: true } },
        },
      }),
      prisma.payment.groupBy({
        by: ['status'],
        where: { event: { organizerId: oid, deletedAt: null } },
        _count: { _all: true },
        _sum: { amount: true },
      }),
      prisma.volunteerAssignment.count({
        where: { event: { organizerId: oid, deletedAt: null } },
      }),
      prisma.auditLog.findMany({
        where: { actorId: oid },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
    ]);

    const byApproval = { Draft: 0, Pending: 0, ChangesRequested: 0, Approved: 0, Rejected: 0 };
    const byExecution = { Upcoming: 0, Ongoing: 0, Completed: 0, Cancelled: 0 };
    let publishedCount = 0;
    let totalRegistrations = 0;

    for (const ev of myEvents) {
      byApproval[ev.approvalStatus] = (byApproval[ev.approvalStatus] || 0) + 1;
      byExecution[ev.executionStatus] = (byExecution[ev.executionStatus] || 0) + 1;
      if (ev.publicationStatus === 'Published') publishedCount += 1;
      totalRegistrations += ev.registeredCount;
    }

    const paymentCounts = { Pending: 0, Success: 0, Failed: 0, Refunded: 0 };
    let totalRevenue = 0;
    for (const p of paymentAgg) {
      paymentCounts[p.status] = p._count._all;
      if (p.status === 'Success') totalRevenue += Number(p._sum.amount || 0);
    }

    return {
      profile: profileBundle.profile,
      metrics: {
        totalEvents: myEvents.length,
        publishedEvents: publishedCount,
        byApproval,
        byExecution,
        totalRegistrations,
        totalRevenue,
        paymentCounts,
        volunteerAssignments: volunteerCount,
      },
      eventPerformance: myEvents.map((ev) => ({
        id: toIdString(ev.id),
        title: ev.title,
        slug: ev.slug,
        category: ev.category?.name || null,
        city: ev.venue?.city || null,
        startDate: ev.startDate,
        approvalStatus: ev.approvalStatus,
        publicationStatus: ev.publicationStatus,
        executionStatus: ev.executionStatus,
        registeredCount: ev.registeredCount,
        maxCapacity: ev.maxCapacity,
        volunteerCount: ev._count.volunteerAssignments,
      })),
      recentActivity: recentLogs.map(serializeAuditLog),
    };
  },

  // --- 5.3 Wizard Reference & CRUD ---
  async getWizardReferenceData() {
    const [categories, venues, sponsors] = await Promise.all([
      prisma.eventCategory.findMany({
        where: { isActive: true },
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
        include: { subcategories: { where: { isActive: true }, orderBy: { name: 'asc' } } },
      }),
      prisma.venue.findMany({
        where: { isActive: true },
        orderBy: [{ city: 'asc' }, { name: 'asc' }],
      }),
      prisma.sponsor.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, tier: true },
      }),
    ]);

    return {
      categories: categories.map((c) => ({
        id: toIdString(c.id),
        name: c.name,
        subcategories: c.subcategories.map((s) => ({ id: toIdString(s.id), name: s.name })),
      })),
      venues: venues.map((v) => ({ ...v, id: toIdString(v.id) })),
      sponsors: sponsors.map((s) => ({ ...s, id: toIdString(s.id) })),
    };
  },

  async listMyEvents(organizerId, { approvalStatus, search }) {
    const events = await prisma.event.findMany({
      where: {
        organizerId: BigInt(organizerId),
        deletedAt: null,
        ...(approvalStatus ? { approvalStatus } : {}),
        ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}),
      },
      orderBy: { updatedAt: 'desc' },
      include: {
        category: true,
        subcategory: true,
        venue: true,
        budget: true,
        approvals: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { reviewer: { select: { id: true, firstName: true, lastName: true } } },
        },
      },
    });
    return events.map(serializeOrganizerEvent);
  },

  async saveEventDraft(organizerId, eventIdOrNull, payload, { ipAddress } = {}) {
    let existing = null;
    if (eventIdOrNull) {
      existing = await assertEventOwnership(organizerId, eventIdOrNull);
      if (existing.approvalStatus === 'Approved') {
        throw new AppError(
          'Approved events must be edited through the Post-Approval Event Manager',
          400,
          { code: 'USE_POST_APPROVAL_MANAGER' }
        );
      }
    }

    validateEventDatesAndCapacity(payload, existing?.registeredCount || 0);
    const teamConfig = normalizeTeamSizeConfig(payload);

    let resolvedVenueId = payload.venueId ? BigInt(payload.venueId) : null;
    if (!resolvedVenueId && payload.customVenue) {
      const savedVenue = await prisma.venue.upsert({
        where: {
          name_city: {
            name: payload.customVenue.name,
            city: payload.customVenue.city,
          },
        },
        update: {
          addressLine: payload.customVenue.addressLine,
          state: payload.customVenue.state,
          postalCode: payload.customVenue.postalCode || null,
          mapLink: payload.customVenue.mapLink || null,
        },
        create: {
          name: payload.customVenue.name,
          addressLine: payload.customVenue.addressLine,
          city: payload.customVenue.city,
          state: payload.customVenue.state,
          postalCode: payload.customVenue.postalCode || null,
          mapLink: payload.customVenue.mapLink || null,
        },
      });
      resolvedVenueId = savedVenue.id;
    }

    const baseData = {
      categoryId: BigInt(payload.categoryId),
      subcategoryId: payload.subcategoryId ? BigInt(payload.subcategoryId) : null,
      venueId: resolvedVenueId,
      title: payload.title,
      shortSummary: payload.shortSummary || null,
      description: payload.description,
      eventType: payload.eventType || null,
      participationType: payload.participationType,
      teamSize: teamConfig.teamSize,
      minTeamSize: teamConfig.minTeamSize,
      maxTeamSize: teamConfig.maxTeamSize,
      eligibility: payload.eligibility || null,
      ageGroup: payload.ageGroup || null,
      genderDivision: payload.genderDivision || null,
      participationCategory: payload.participationCategory || null,
      rules: payload.rules || null,
      participantInstructions: payload.participantInstructions || null,
      requiredDocuments: payload.requiredDocuments || null,
      facilitiesInfo: payload.facilitiesInfo || null,
      accessibilityInfo: payload.accessibilityInfo || null,
      cancellationPolicy: payload.cancellationPolicy || null,
      timeZone: payload.timeZone || 'Asia/Kolkata',
      startDate: new Date(payload.startDate),
      endDate: new Date(payload.endDate),
      regOpenDate: new Date(payload.regOpenDate),
      regCloseDate: new Date(payload.regCloseDate),
      isFree: payload.isFree,
      registrationFee: payload.isFree ? 0 : payload.registrationFee,
      platformCharge: payload.isFree ? 0 : payload.platformCharge,
      earlyBirdFee: payload.isFree ? null : payload.earlyBirdFee ?? null,
      earlyBirdEndDate: payload.earlyBirdEndDate ? new Date(payload.earlyBirdEndDate) : null,
      bannerUrl: payload.bannerUrl || null,
      thumbnailUrl: payload.thumbnailUrl || null,
      maxCapacity: payload.maxCapacity,
      waitlistEnabled: Boolean(payload.waitlistEnabled),
    };

    const savedId = await prisma.$transaction(async (tx) => {
      let ev;
      if (existing) {
        ev = await tx.event.update({
          where: { id: existing.id },
          data: baseData,
        });
      } else {
        const slug = `${slugify(payload.title)}-${Date.now().toString().slice(-5)}`;
        ev = await tx.event.create({
          data: {
            organizerId: BigInt(organizerId),
            slug,
            approvalStatus: 'Draft',
            publicationStatus: 'Unpublished',
            executionStatus: 'Upcoming',
            ...baseData,
          },
        });
      }

      if (Array.isArray(payload.schedules)) {
        await tx.eventSchedule.deleteMany({ where: { eventId: ev.id } });
        if (payload.schedules.length > 0) {
          await tx.eventSchedule.createMany({
            data: payload.schedules.map((s, idx) => ({
              eventId: ev.id,
              title: s.title,
              description: s.description || null,
              sessionDate: new Date(s.sessionDate),
              startTime: s.startTime,
              endTime: s.endTime || null,
              venueArea: s.venueArea || null,
              displayOrder: idx + 1,
            })),
          });
        }
      }

      if (payload.budget) {
        await tx.eventBudget.upsert({
          where: { eventId: ev.id },
          update: {
            targetBudget: payload.budget.targetBudget,
            estimatedRevenue: payload.budget.estimatedRevenue,
            estimatedSponsorship: payload.budget.estimatedSponsorship,
            expectedRegistrations: payload.budget.expectedRegistrations,
            actualExpenses: payload.budget.actualExpenses,
            expenseItemsJson: payload.budget.expenseItems || [],
            notes: payload.budget.notes || null,
          },
          create: {
            eventId: ev.id,
            targetBudget: payload.budget.targetBudget,
            estimatedRevenue: payload.budget.estimatedRevenue,
            estimatedSponsorship: payload.budget.estimatedSponsorship,
            expectedRegistrations: payload.budget.expectedRegistrations,
            actualExpenses: payload.budget.actualExpenses,
            expenseItemsJson: payload.budget.expenseItems || [],
            notes: payload.budget.notes || null,
          },
        });
      }

      return ev.id;
    });

    await recordAuditLog({
      actorId: organizerId,
      action: existing ? 'ORGANIZER_UPDATED_DRAFT_EVENT' : 'ORGANIZER_CREATED_DRAFT_EVENT',
      entityType: 'Event',
      entityId: savedId,
      ipAddress,
    });

    const full = await assertEventOwnership(organizerId, savedId);
    return serializeOrganizerEvent(full);
  },

  async submitForApproval(organizerId, eventId, { ipAddress } = {}) {
    const existing = await assertEventOwnership(organizerId, eventId);
    if (!['Draft', 'ChangesRequested', 'Rejected'].includes(existing.approvalStatus)) {
      throw new AppError(
        `Event in "${existing.approvalStatus}" state cannot be submitted from draft workflow`,
        400,
        { code: 'INVALID_SUBMISSION_STATE' }
      );
    }

    const progress = computeWizardProgress(existing);
    const missingTeamSize =
      existing.participationType !== 'Individual' &&
      !existing.teamSize &&
      !(existing.minTeamSize && existing.maxTeamSize);
    if (!existing.venueId || !existing.rules || !existing.cancellationPolicy || missingTeamSize) {
      throw new AppError(
        `Complete required sections before submission: ${progress.missingFields.join(', ')}`,
        400,
        { code: 'INCOMPLETE_EVENT_SUBMISSION', errors: progress.missingFields }
      );
    }

    validateEventDatesAndCapacity(existing, existing.registeredCount);

    await prisma.$transaction(async (tx) => {
      await tx.event.update({
        where: { id: existing.id },
        data: { approvalStatus: 'Pending', publicationStatus: 'Unpublished' },
      });
      await tx.eventApproval.create({
        data: {
          eventId: existing.id,
          previousStatus: existing.approvalStatus,
          decision: 'Pending',
          remarks: 'Submitted by organizer for Admin review.',
        },
      });
    });

    await recordAuditLog({
      actorId: organizerId,
      action: 'ORGANIZER_SUBMITTED_EVENT',
      entityType: 'Event',
      entityId: existing.id,
      details: { previousStatus: existing.approvalStatus },
      ipAddress,
    });

    const updated = await assertEventOwnership(organizerId, eventId);
    return serializeOrganizerEvent(updated);
  },

  async deleteDraftEvent(organizerId, eventId, { ipAddress } = {}) {
    const existing = await assertEventOwnership(organizerId, eventId);

    if (existing.approvalStatus !== 'Draft' || existing.publicationStatus !== 'Unpublished') {
      throw new AppError(
        'Only unpublished draft events can be deleted. Approved, submitted, or published events cannot be deleted.',
        400,
        { code: 'DRAFT_DELETE_NOT_ALLOWED' }
      );
    }

    const [
      registrationCount,
      paymentCount,
      refundCount,
      resultCount,
      certificateCount,
      bibHistoryCount,
      attendanceCount,
      feedbackCount,
      incidentCount,
    ] = await Promise.all([
      prisma.registration.count({ where: { eventId: existing.id } }),
      prisma.payment.count({ where: { eventId: existing.id } }),
      prisma.refundRequest.count({ where: { eventId: existing.id } }),
      prisma.eventResult.count({ where: { eventId: existing.id } }),
      prisma.certificate.count({ where: { eventId: existing.id } }),
      prisma.bibAllocationHistory.count({ where: { eventId: existing.id } }),
      prisma.attendanceLog.count({ where: { eventId: existing.id } }),
      prisma.feedback.count({ where: { eventId: existing.id } }),
      prisma.eventIncident.count({ where: { eventId: existing.id } }),
    ]);

    if (
      registrationCount > 0 ||
      paymentCount > 0 ||
      refundCount > 0 ||
      resultCount > 0 ||
      certificateCount > 0 ||
      bibHistoryCount > 0 ||
      attendanceCount > 0 ||
      feedbackCount > 0 ||
      incidentCount > 0
    ) {
      throw new AppError(
        'Cannot delete draft event because historical participant, payment, or event records exist.',
        400,
        { code: 'HISTORICAL_RECORDS_EXIST' }
      );
    }

    const [draftMediaRows, draftAlbumRows] = await Promise.all([
      prisma.galleryMedia.findMany({
        where: { eventId: existing.id },
        select: { imageUrl: true },
      }),
      prisma.galleryAlbum.findMany({
        where: { eventId: existing.id },
        select: { coverImageUrl: true },
      }),
    ]);

    const candidateLocalUploadUrls = [
      ...new Set(
        [
          existing.bannerUrl,
          existing.thumbnailUrl,
          ...draftMediaRows.map((m) => m.imageUrl),
          ...draftAlbumRows.map((a) => a.coverImageUrl),
        ].filter((u) => typeof u === 'string' && u.startsWith('/uploads/'))
      ),
    ];

    await prisma.$transaction(async (tx) => {
      await tx.notification.deleteMany({ where: { eventId: existing.id } });
      await tx.teamInvitation.deleteMany({ where: { eventId: existing.id } });
      await tx.teamMember.deleteMany({ where: { eventId: existing.id } });
      await tx.eventTeam.deleteMany({ where: { eventId: existing.id } });
      await tx.tournamentMatch.deleteMany({ where: { eventId: existing.id } });
      await tx.tournamentRound.deleteMany({ where: { eventId: existing.id } });
      await tx.volunteerTask.deleteMany({ where: { eventId: existing.id } });
      await tx.volunteerAssignment.deleteMany({ where: { eventId: existing.id } });
      await tx.eventSchedule.deleteMany({ where: { eventId: existing.id } });
      await tx.eventExpense.deleteMany({ where: { eventId: existing.id } });
      await tx.eventBudget.deleteMany({ where: { eventId: existing.id } });
      await tx.registrationField.deleteMany({ where: { eventId: existing.id } });
      await tx.eventChecklistItem.deleteMany({ where: { eventId: existing.id } });
      await tx.eventAnnouncement.deleteMany({ where: { eventId: existing.id } });
      await tx.eventSponsor.deleteMany({ where: { eventId: existing.id } });
      await tx.galleryMedia.deleteMany({ where: { eventId: existing.id } });
      await tx.galleryAlbum.deleteMany({ where: { eventId: existing.id } });
      await tx.eventApproval.deleteMany({ where: { eventId: existing.id } });
      await tx.faq.deleteMany({ where: { eventId: existing.id } });
      await tx.contactInquiry.deleteMany({ where: { eventId: existing.id } });
      await tx.event.delete({ where: { id: existing.id } });
    });

    await recordAuditLog({
      actorId: organizerId,
      action: 'ORGANIZER_DELETED_DRAFT_EVENT',
      entityType: 'Event',
      entityId: existing.id,
      details: {
        title: existing.title,
        slug: existing.slug,
        approvalStatus: existing.approvalStatus,
        publicationStatus: existing.publicationStatus,
      },
      ipAddress,
    });

    const uploadsRoot = path.resolve(process.cwd(), 'uploads');
    for (const url of candidateLocalUploadUrls) {
      const [otherEventRefs, otherGalleryRefs, otherAlbumRefs] = await Promise.all([
        prisma.event.count({
          where: { OR: [{ bannerUrl: url }, { thumbnailUrl: url }] },
        }),
        prisma.galleryMedia.count({
          where: { imageUrl: url },
        }),
        prisma.galleryAlbum.count({
          where: { coverImageUrl: url },
        }),
      ]);
      if (otherEventRefs === 0 && otherGalleryRefs === 0 && otherAlbumRefs === 0) {
        const relativePath = url.replace(/^\/uploads\//, '');
        const resolvedPath = path.resolve(uploadsRoot, relativePath);
        if (resolvedPath.startsWith(uploadsRoot + path.sep)) {
          await fs.unlink(resolvedPath).catch(() => {});
        }
      }
    }

    return {
      deletedId: toIdString(existing.id),
      title: existing.title,
    };
  },

  // --- 5.4 & 5.5 Post-Approval Management Workspace ---
  async getEventWorkspace(organizerId, eventId, { search, status } = {}) {
    const event = await assertEventOwnership(organizerId, eventId);

    const [registrations, volunteers, payments, refunds] = await Promise.all([
      prisma.registration.findMany({
        where: {
          eventId: event.id,
          ...(status ? { status } : {}),
          ...(search
            ? {
                OR: [
                  { registrationCode: { contains: search, mode: 'insensitive' } },
                  { bibNumber: { contains: search, mode: 'insensitive' } },
                  { participant: { firstName: { contains: search, mode: 'insensitive' } } },
                  { participant: { lastName: { contains: search, mode: 'insensitive' } } },
                  { participant: { email: { contains: search, mode: 'insensitive' } } },
                ],
              }
            : {}),
        },
        orderBy: { registeredAt: 'desc' },
        include: {
          participant: {
            select: { id: true, firstName: true, lastName: true, email: true, phoneNo: true },
          },
          team: { select: { id: true, teamName: true, status: true } },
        },
      }),
      prisma.volunteerAssignment.findMany({
        where: { eventId: event.id },
        orderBy: { createdAt: 'desc' },
        include: {
          tasks: { orderBy: { createdAt: 'asc' } },
          volunteer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phoneNo: true,
              volunteerProfile: true,
            },
          },
        },
      }),
      prisma.payment.findMany({
        where: { eventId: event.id },
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { firstName: true, lastName: true, email: true } },
        },
      }),
      prisma.refundRequest.findMany({
        where: { eventId: event.id },
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { firstName: true, lastName: true, email: true } },
        },
      }),
    ]);

    const regRevenue = payments
      .filter((p) => p.status === 'Success')
      .reduce((acc, p) => acc + Number(p.amount), 0);
    const sponsorRevenue = event.eventSponsors.reduce(
      (acc, es) => acc + Number(es.amount || 0),
      0
    );
    const actualExpenses = Number(event.budget?.actualExpenses || 0);

    return {
      event: serializeOrganizerEvent(event),
      registrations: registrations.map((r) => ({
        id: toIdString(r.id),
        registrationCode: r.registrationCode,
        status: r.status,
        attendanceStatus: r.attendanceStatus,
        bibNumber: r.bibNumber,
        feeAmount: Number(r.feeAmount),
        registeredAt: r.registeredAt,
        participant: {
          id: toIdString(r.participant.id),
          name: `${r.participant.firstName} ${r.participant.lastName}`,
          email: r.participant.email,
          phoneNo: r.participant.phoneNo,
        },
        participationMode: r.participationMode,
        team: r.team ? { id: toIdString(r.team.id), teamName: r.team.teamName, status: r.team.status } : null,
        teamRegistration: r.customAnswersJson?.teamRegistration || null,
      })),
      volunteers: volunteers.map((v) => ({
        id: toIdString(v.id),
        department: v.department,
        roleTitle: v.roleTitle,
        shiftTime: v.shiftTime,
        reportingTime: v.reportingTime,
        reportingLocation: v.reportingLocation,
        source: v.source,
        status: v.status,
        checkedInAt: v.checkedInAt,
        checkedOutAt: v.checkedOutAt,
        decisionRemarks: v.decisionRemarks,
        performanceRating: v.performanceRating,
        performanceNotes: v.performanceNotes,
        notes: v.notes,
        tasks: (v.tasks || []).map((t) => ({
          id: toIdString(t.id),
          title: t.title,
          category: t.category,
          description: t.description,
          location: t.location,
          dueTime: t.dueTime,
          status: t.status,
          remarks: t.remarks,
        })),
        volunteer: {
          id: toIdString(v.volunteer.id),
          name: `${v.volunteer.firstName} ${v.volunteer.lastName}`,
          email: v.volunteer.email,
          phoneNo: v.volunteer.phoneNo,
          skills: v.volunteer.volunteerProfile?.skills || null,
          availability: v.volunteer.volunteerProfile?.availability || null,
          preferredShifts: v.volunteer.volunteerProfile?.preferredShifts || null,
        },
      })),
      payments: payments.map((p) => ({
        id: toIdString(p.id),
        amount: Number(p.amount),
        status: p.status,
        gatewayOrderId: p.gatewayOrderId,
        gatewayPaymentId: p.gatewayPaymentId,
        userName: `${p.user.firstName} ${p.user.lastName}`,
        userEmail: p.user.email,
        createdAt: p.createdAt,
      })),
      refunds: refunds.map((rf) => ({
        id: toIdString(rf.id),
        amount: Number(rf.amount),
        reason: rf.reason,
        status: rf.status,
        userName: `${rf.user.firstName} ${rf.user.lastName}`,
        userEmail: rf.user.email,
        createdAt: rf.createdAt,
      })),
      financialReport: {
        registrationRevenue: regRevenue,
        sponsorshipRevenue: sponsorRevenue,
        totalIncome: regRevenue + sponsorRevenue,
        actualExpenses,
        netBalance: regRevenue + sponsorRevenue - actualExpenses,
      },
    };
  },

  async updateManagedEvent(organizerId, eventId, payload, { ipAddress } = {}) {
    const existing = await assertEventOwnership(organizerId, eventId);

    if (payload.maxCapacity !== undefined && payload.maxCapacity < existing.registeredCount) {
      throw new AppError(
        `Capacity cannot be below current registrations (${existing.registeredCount})`,
        400,
        { code: 'CAPACITY_BELOW_REGISTRATIONS' }
      );
    }

    const nextStart = payload.startDate ? new Date(payload.startDate) : existing.startDate;
    const nextEnd = payload.endDate ? new Date(payload.endDate) : existing.endDate;
    const nextRegClose = payload.regCloseDate ? new Date(payload.regCloseDate) : existing.regCloseDate;

    if (nextEnd <= nextStart || nextRegClose <= existing.regOpenDate || nextRegClose > nextEnd) {
      throw new AppError('Invalid event or registration closing dates', 400, {
        code: 'INVALID_EVENT_DATES',
      });
    }

    const criticalChanged =
      (payload.venueId !== undefined && BigInt(payload.venueId) !== existing.venueId) ||
      (payload.startDate !== undefined && nextStart.getTime() !== existing.startDate.getTime()) ||
      (payload.endDate !== undefined && nextEnd.getTime() !== existing.endDate.getTime()) ||
      (payload.registrationFee !== undefined &&
        Number(payload.registrationFee) !== Number(existing.registrationFee)) ||
      (payload.isFree !== undefined && payload.isFree !== existing.isFree) ||
      (payload.eligibility !== undefined && payload.eligibility !== existing.eligibility);

    const nextTeamConfig =
      payload.teamSize !== undefined ||
      payload.minTeamSize !== undefined ||
      payload.maxTeamSize !== undefined
        ? normalizeTeamSizeConfig(payload, existing)
        : null;

    const triggersReapproval = existing.approvalStatus === 'Approved' && criticalChanged;

    await prisma.$transaction(async (tx) => {
      await tx.event.update({
        where: { id: existing.id },
        data: {
          ...(payload.maxCapacity !== undefined ? { maxCapacity: payload.maxCapacity } : {}),
          ...(nextTeamConfig ? nextTeamConfig : {}),
          ...(payload.waitlistEnabled !== undefined
            ? { waitlistEnabled: Boolean(payload.waitlistEnabled) }
            : {}),
          ...(payload.regCloseDate !== undefined ? { regCloseDate: nextRegClose } : {}),
          ...(payload.rules !== undefined ? { rules: payload.rules } : {}),
          ...(payload.participantInstructions !== undefined
            ? { participantInstructions: payload.participantInstructions }
            : {}),
          ...(payload.requiredDocuments !== undefined
            ? { requiredDocuments: payload.requiredDocuments }
            : {}),
          ...(payload.cancellationPolicy !== undefined
            ? { cancellationPolicy: payload.cancellationPolicy }
            : {}),
          ...(payload.venueId !== undefined ? { venueId: BigInt(payload.venueId) } : {}),
          ...(payload.startDate !== undefined ? { startDate: nextStart } : {}),
          ...(payload.endDate !== undefined ? { endDate: nextEnd } : {}),
          ...(payload.registrationFee !== undefined
            ? { registrationFee: payload.registrationFee }
            : {}),
          ...(payload.isFree !== undefined ? { isFree: payload.isFree } : {}),
          ...(payload.eligibility !== undefined ? { eligibility: payload.eligibility } : {}),
          ...(triggersReapproval
            ? { approvalStatus: 'Pending', publicationStatus: 'Unpublished' }
            : {}),
        },
      });

      if (triggersReapproval) {
        await tx.eventApproval.create({
          data: {
            eventId: existing.id,
            previousStatus: existing.approvalStatus,
            decision: 'Pending',
            remarks:
              'Critical change to venue, schedule dates, fee, or eligibility triggered Admin re-approval.',
          },
        });
      }
    });

    await recordAuditLog({
      actorId: organizerId,
      action: triggersReapproval
        ? 'ORGANIZER_CRITICAL_EDIT_REAPPROVAL'
        : 'ORGANIZER_UPDATED_EVENT',
      entityType: 'Event',
      entityId: existing.id,
      details: { triggersReapproval, fields: Object.keys(payload) },
      ipAddress,
    });

    const refreshed = await assertEventOwnership(organizerId, eventId);
    if (
      payload.startDate !== undefined ||
      payload.endDate !== undefined ||
      payload.venueId !== undefined
    ) {
      const [regs, vols] = await Promise.all([
        prisma.registration.findMany({
          where: { eventId: existing.id, status: { in: ['Confirmed', 'Waitlisted'] } },
          select: { participantId: true },
        }),
        prisma.volunteerAssignment.findMany({
          where: { eventId: existing.id, status: { in: ['Assigned', 'Accepted', 'InProgress'] } },
          select: { volunteerId: true },
        }),
      ]);
      await notificationService
        .dispatchMany(
          [...regs.map((r) => r.participantId), ...vols.map((v) => v.volunteerId)],
          {
            eventId: existing.id,
            actorId: organizerId,
            triggerType: 'ScheduleChanged',
            title: `Schedule or Venue Updated: ${existing.title}`,
            message: `Important date/venue updates were saved for ${existing.title}. Please review event details.`,
            linkUrl: `/events/${existing.slug}`,
          }
        )
        .catch(() => null);
    }
    return {
      reapprovalTriggered: triggersReapproval,
      event: serializeOrganizerEvent(refreshed),
    };
  },

  async assignVolunteer(organizerId, eventId, payload, { ipAddress } = {}) {
    const existing = await assertEventOwnership(organizerId, eventId);
    const volunteerUser = await prisma.user.findUnique({
      where: { email: payload.volunteerEmail },
      include: { userRoles: { include: { role: true } } },
    });

    if (!volunteerUser || volunteerUser.deletedAt || volunteerUser.status !== 'Active') {
      throw new AppError('Active volunteer user with that email was not found', 404, {
        code: 'VOLUNTEER_NOT_FOUND',
      });
    }

    const hasVolunteerRole = volunteerUser.userRoles.some((ur) => ur.role.name === 'Volunteer');
    if (!hasVolunteerRole) {
      throw new AppError('The specified user does not hold the Volunteer role', 400, {
        code: 'USER_NOT_VOLUNTEER',
      });
    }

    const isInvite = payload.mode === 'Invite';
    const nextStatus = isInvite ? 'Invited' : 'Assigned';
    const repTime = payload.reportingTime ? new Date(payload.reportingTime) : null;

    const saved = await prisma.volunteerAssignment.upsert({
      where: {
        eventId_volunteerId: {
          eventId: existing.id,
          volunteerId: volunteerUser.id,
        },
      },
      update: {
        department: payload.department || null,
        roleTitle: payload.roleTitle,
        shiftTime: payload.shiftTime || null,
        reportingTime: repTime,
        reportingLocation: payload.reportingLocation || null,
        notes: payload.notes || null,
        source: isInvite ? 'Invited' : 'Assigned',
        status: nextStatus,
      },
      create: {
        eventId: existing.id,
        volunteerId: volunteerUser.id,
        department: payload.department || null,
        roleTitle: payload.roleTitle,
        shiftTime: payload.shiftTime || null,
        reportingTime: repTime,
        reportingLocation: payload.reportingLocation || null,
        notes: payload.notes || null,
        source: isInvite ? 'Invited' : 'Assigned',
        status: nextStatus,
      },
    });

    await recordAuditLog({
      actorId: organizerId,
      action: 'ORGANIZER_ASSIGNED_VOLUNTEER',
      entityType: 'VolunteerAssignment',
      entityId: saved.id,
      details: { eventId, volunteerEmail: payload.volunteerEmail },
      ipAddress,
    });

    await notificationService
      .dispatch({
        userId: volunteerUser.id,
        eventId: existing.id,
        actorId: organizerId,
        triggerType: 'VolunteerAssigned',
        title: `Volunteer Shift ${isInvite ? 'Invitation' : 'Assignment'}: ${existing.title}`,
        message: `Role: ${payload.roleTitle}${payload.shiftTime ? ` (${payload.shiftTime})` : ''}.`,
        linkUrl: '/volunteer',
      })
      .catch(() => null);

    return { ...saved, id: toIdString(saved.id), eventId: toIdString(saved.eventId), volunteerId: toIdString(saved.volunteerId) };
  },

  async updateVolunteerAssignment(organizerId, eventId, assignmentId, payload, { ipAddress } = {}) {
    await assertEventOwnership(organizerId, eventId);
    const existing = await prisma.volunteerAssignment.findFirst({
      where: { id: BigInt(assignmentId), eventId: BigInt(eventId) },
    });
    if (!existing) {
      throw new AppError('Volunteer assignment not found for this event', 404, {
        code: 'ASSIGNMENT_NOT_FOUND',
      });
    }

    const updateData = { ...payload };
    if (payload.reportingTime !== undefined) {
      updateData.reportingTime = payload.reportingTime ? new Date(payload.reportingTime) : null;
    }

    const updated = await prisma.volunteerAssignment.update({
      where: { id: existing.id },
      data: updateData,
    });

    await recordAuditLog({
      actorId: organizerId,
      action: 'ORGANIZER_UPDATED_VOLUNTEER_ASSIGNMENT',
      entityType: 'VolunteerAssignment',
      entityId: updated.id,
      details: payload,
      ipAddress,
    });

    await notificationService
      .dispatch({
        userId: updated.volunteerId,
        eventId: updated.eventId,
        actorId: organizerId,
        triggerType: 'VolunteerTaskChanged',
        title: 'Volunteer Assignment Updated',
        message: `Your shift assignment status is now ${updated.status} (${updated.roleTitle}).`,
        linkUrl: '/volunteer',
      })
      .catch(() => null);

    return { ...updated, id: toIdString(updated.id), eventId: toIdString(updated.eventId), volunteerId: toIdString(updated.volunteerId) };
  },

  async createAnnouncement(organizerId, eventId, payload, { ipAddress } = {}) {
    const existing = await assertEventOwnership(organizerId, eventId);
    const saved = await prisma.eventAnnouncement.create({
      data: {
        eventId: existing.id,
        authorId: BigInt(organizerId),
        title: payload.title,
        message: payload.message,
        audience: payload.audience,
      },
    });

    await recordAuditLog({
      actorId: organizerId,
      action: 'ORGANIZER_SENT_ANNOUNCEMENT',
      entityType: 'EventAnnouncement',
      entityId: saved.id,
      details: { eventId, audience: payload.audience, title: payload.title },
      ipAddress,
    });

    const audienceTargets = [];
    if (['All', 'Participants'].includes(payload.audience)) {
      const regs = await prisma.registration.findMany({
        where: { eventId: existing.id, status: { in: ['Confirmed', 'Waitlisted'] } },
        select: { participantId: true },
      });
      regs.forEach((r) => audienceTargets.push(r.participantId));
    }
    if (['All', 'Volunteers'].includes(payload.audience)) {
      const vols = await prisma.volunteerAssignment.findMany({
        where: { eventId: existing.id, status: { in: ['Assigned', 'Accepted', 'InProgress'] } },
        select: { volunteerId: true },
      });
      vols.forEach((v) => audienceTargets.push(v.volunteerId));
    }
    await notificationService
      .dispatchMany(audienceTargets, {
        eventId: existing.id,
        actorId: organizerId,
        triggerType: 'EventAnnouncement',
        title: `${existing.title}: ${payload.title}`,
        message: payload.message,
        linkUrl: `/events/${existing.slug}`,
      })
      .catch(() => null);

    return {
      ...saved,
      id: toIdString(saved.id),
      eventId: toIdString(saved.eventId),
      authorId: toIdString(saved.authorId),
    };
  },

  async decideRefundRequest(organizerId, eventId, refundId, status, { ipAddress } = {}) {
    await assertEventOwnership(organizerId, eventId);
    const rf = await prisma.refundRequest.findFirst({
      where: { id: BigInt(refundId), eventId: BigInt(eventId) },
    });
    if (!rf) {
      throw new AppError('Refund request not found for this event', 404, {
        code: 'REFUND_NOT_FOUND',
      });
    }
    if (rf.status !== 'Requested') {
      throw new AppError('Only pending refund requests can be decided', 400, {
        code: 'REFUND_ALREADY_DECIDED',
      });
    }

    const updated = await prisma.refundRequest.update({
      where: { id: rf.id },
      data: { status, processedAt: new Date() },
    });

    await recordAuditLog({
      actorId: organizerId,
      action: `ORGANIZER_REFUND_${status.toUpperCase()}`,
      entityType: 'RefundRequest',
      entityId: updated.id,
      details: { eventId, amount: Number(updated.amount) },
      ipAddress,
    });

    await notificationService
      .dispatch({
        userId: updated.userId,
        eventId: updated.eventId,
        actorId: organizerId,
        triggerType: 'RefundStatusChanged',
        title: `Refund ${status}: ₹${Number(updated.amount).toLocaleString('en-IN')}`,
        message: `Organizer marked your refund request as ${status}.`,
        linkUrl: '/participant',
      })
      .catch(() => null);

    return {
      ...updated,
      id: toIdString(updated.id),
      paymentId: toIdString(updated.paymentId),
      eventId: toIdString(updated.eventId),
      userId: toIdString(updated.userId),
      reviewedById: toIdString(updated.reviewedById),
      amount: Number(updated.amount),
    };
  },

  async addScheduleSession(organizerId, eventId, payload, { ipAddress } = {}) {
    const existing = await assertEventOwnership(organizerId, eventId);
    const saved = await prisma.eventSchedule.create({
      data: {
        eventId: existing.id,
        title: payload.title,
        description: payload.description || null,
        sessionDate: new Date(payload.sessionDate),
        startTime: payload.startTime,
        endTime: payload.endTime || null,
        venueArea: payload.venueArea || null,
        displayOrder: existing.schedules.length + 1,
      },
    });
    await recordAuditLog({
      actorId: organizerId,
      action: 'ORGANIZER_ADDED_SCHEDULE',
      entityType: 'EventSchedule',
      entityId: saved.id,
      ipAddress,
    });
    return { ...saved, id: toIdString(saved.id), eventId: toIdString(saved.eventId) };
  },

  async linkSponsor(organizerId, eventId, payload, { ipAddress } = {}) {
    const existing = await assertEventOwnership(organizerId, eventId);
    const saved = await prisma.eventSponsor.upsert({
      where: {
        eventId_sponsorId: {
          eventId: existing.id,
          sponsorId: BigInt(payload.sponsorId),
        },
      },
      update: { tier: payload.tier, amount: payload.amount ?? null },
      create: {
        eventId: existing.id,
        sponsorId: BigInt(payload.sponsorId),
        tier: payload.tier,
        amount: payload.amount ?? null,
      },
    });
    await recordAuditLog({
      actorId: organizerId,
      action: 'ORGANIZER_LINKED_SPONSOR',
      entityType: 'EventSponsor',
      entityId: saved.id,
      ipAddress,
    });
    return {
      ...saved,
      id: toIdString(saved.id),
      eventId: toIdString(saved.eventId),
      sponsorId: toIdString(saved.sponsorId),
      amount: saved.amount !== null ? Number(saved.amount) : null,
    };
  },

  async uploadEventImage(organizerId, file, { ipAddress } = {}) {
    const asset = await saveUploadedImage(file, {
      folder: 'events',
      prefix: `ev_org_${organizerId}`,
    });
    await recordAuditLog({
      actorId: organizerId,
      action: 'ORGANIZER_UPLOADED_EVENT_IMAGE',
      entityType: 'MediaAsset',
      ipAddress,
    });
    return asset;
  },

  async addRegistrationField(organizerId, eventId, payload, { ipAddress } = {}) {
    const existing = await assertEventOwnership(organizerId, eventId);
    const saved = await prisma.registrationField.upsert({
      where: {
        eventId_fieldKey: {
          eventId: existing.id,
          fieldKey: payload.fieldKey.toLowerCase(),
        },
      },
      update: {
        label: payload.label,
        fieldType: payload.fieldType,
        options: payload.options,
        isRequired: payload.isRequired,
        displayOrder: payload.displayOrder,
      },
      create: {
        eventId: existing.id,
        label: payload.label,
        fieldKey: payload.fieldKey.toLowerCase(),
        fieldType: payload.fieldType,
        options: payload.options,
        isRequired: payload.isRequired,
        displayOrder: payload.displayOrder,
      },
    });
    await recordAuditLog({
      actorId: organizerId,
      action: 'ORGANIZER_ADDED_REG_FIELD',
      entityType: 'RegistrationField',
      entityId: saved.id,
      ipAddress,
    });
    return {
      ...saved,
      id: toIdString(saved.id),
      eventId: toIdString(saved.eventId),
      sponsorId: toIdString(saved.sponsorId),
      amount: saved.amount !== null ? Number(saved.amount) : null,
    };
  },

  async removeRegistrationField(organizerId, eventId, fieldId) {
    await assertEventOwnership(organizerId, eventId);
    await prisma.registrationField.deleteMany({
      where: { id: BigInt(fieldId), eventId: BigInt(eventId) },
    });
  },

  async promoteWaitlistRegistration(organizerId, eventId, registrationId, { ipAddress } = {}) {
    const existing = await assertEventOwnership(organizerId, eventId);
    const reg = await prisma.registration.findFirst({
      where: {
        id: BigInt(registrationId),
        eventId: existing.id,
        status: 'Waitlisted',
      },
    });
    if (!reg) {
      throw new AppError('Waitlisted registration not found for this event', 404, {
        code: 'WAITLIST_ENTRY_NOT_FOUND',
      });
    }
    if (existing.registeredCount >= existing.maxCapacity) {
      throw new AppError('Increase event capacity or cancel a confirmed slot before promoting', 400, {
        code: 'EVENT_AT_CAPACITY',
      });
    }

    const isFree = existing.isFree || Number(reg.feeAmount) <= 0;
    const nextStatus = isFree ? 'Confirmed' : 'Pending';

    await prisma.$transaction(async (tx) => {
      await tx.registration.update({
        where: { id: reg.id },
        data: { status: nextStatus },
      });
      await tx.registrationStatusHistory.create({
        data: {
          registrationId: reg.id,
          changedById: BigInt(organizerId),
          previousStatus: 'Waitlisted',
          newStatus: nextStatus,
          remarks: isFree
            ? 'Promoted from waitlist and confirmed by organizer.'
            : 'Promoted from waitlist by organizer; payment completion required.',
        },
      });
      if (isFree) {
        await tx.event.update({
          where: { id: existing.id },
          data: { registeredCount: { increment: 1 } },
        });
      }
    });

    await recordAuditLog({
      actorId: organizerId,
      action: 'ORGANIZER_PROMOTED_WAITLIST',
      entityType: 'Registration',
      entityId: reg.id,
      details: { eventId, nextStatus },
      ipAddress,
    });

    return { id: toIdString(reg.id), status: nextStatus };
  },
};

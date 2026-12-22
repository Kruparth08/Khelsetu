import { processGatewayRefund } from '../config/payment.js';
import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { serializeAuditLog, serializeUser, toIdString } from '../utils/crypto.js';
import { saveUploadedImage } from '../utils/mediaStorage.js';
import { notificationService } from './notification.service.js';

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function getLastNMonths(count = 6) {
  const now = new Date();
  const buckets = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
    buckets.push({ key, label, events: 0, registrations: 0, revenue: 0 });
  }
  return buckets;
}

function toMonthKey(dateVal) {
  const d = new Date(dateVal);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export const adminCoreService = {
  async getDashboardOverview() {
    const sixMonths = getLastNMonths(6);
    const earliestDate = new Date();
    earliestDate.setUTCMonth(earliestDate.getUTCMonth() - 5, 1);
    earliestDate.setUTCHours(0, 0, 0, 0);

    const [
      roleCountsRaw,
      totalUsers,
      activeUsers,
      blockedUsers,
      inactiveUsers,
      eventCountsRaw,
      execCountsRaw,
      regTotal,
      regCheckedIn,
      paymentGroups,
      refundAgg,
      recentAuditLogs,
      recentEvents,
      recentRegs,
      recentSuccessPayments,
      categoriesWithCount,
    ] = await Promise.all([
      prisma.role.findMany({
        include: {
          _count: {
            select: { userRoles: true },
          },
        },
      }),
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.user.count({ where: { deletedAt: null, status: 'Active' } }),
      prisma.user.count({ where: { deletedAt: null, status: 'Blocked' } }),
      prisma.user.count({ where: { deletedAt: null, status: 'Inactive' } }),
      prisma.event.groupBy({
        by: ['approvalStatus'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      prisma.event.groupBy({
        by: ['executionStatus'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      prisma.registration.count(),
      prisma.registration.count({ where: { attendanceStatus: 'CheckedIn' } }),
      prisma.payment.groupBy({
        by: ['status'],
        _count: { _all: true },
        _sum: { amount: true },
      }),
      prisma.refundRequest.aggregate({
        _count: { _all: true },
        _sum: { amount: true },
      }),
      prisma.auditLog.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          actor: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
      }),
      prisma.event.findMany({
        where: { deletedAt: null, createdAt: { gte: earliestDate } },
        select: { createdAt: true },
      }),
      prisma.registration.findMany({
        where: { registeredAt: { gte: earliestDate } },
        select: { registeredAt: true },
      }),
      prisma.payment.findMany({
        where: { status: 'Success', createdAt: { gte: earliestDate } },
        select: { amount: true, paidAt: true, createdAt: true },
      }),
      prisma.eventCategory.findMany({
        orderBy: { displayOrder: 'asc' },
        include: {
          _count: { select: { events: { where: { deletedAt: null } } } },
        },
      }),
    ]);

    const usersByRole = {};
    for (const r of roleCountsRaw) {
      usersByRole[r.name] = r._count.userRoles;
    }

    const eventsByApproval = { Draft: 0, Pending: 0, Approved: 0, Rejected: 0, ChangesRequested: 0 };
    for (const row of eventCountsRaw) {
      eventsByApproval[row.approvalStatus] = row._count._all;
    }

    const eventsByExecution = { Upcoming: 0, Ongoing: 0, Completed: 0, Cancelled: 0 };
    for (const row of execCountsRaw) {
      eventsByExecution[row.executionStatus] = row._count._all;
    }

    const paymentsByStatus = { Pending: 0, Success: 0, Failed: 0, Refunded: 0 };
    let totalRevenue = 0;
    for (const row of paymentGroups) {
      paymentsByStatus[row.status] = row._count._all;
      if (row.status === 'Success') {
        totalRevenue += Number(row._sum.amount || 0);
      }
    }

    const monthIndex = Object.fromEntries(sixMonths.map((b) => [b.key, b]));
    for (const ev of recentEvents) {
      const b = monthIndex[toMonthKey(ev.createdAt)];
      if (b) b.events += 1;
    }
    for (const reg of recentRegs) {
      const b = monthIndex[toMonthKey(reg.registeredAt)];
      if (b) b.registrations += 1;
    }
    for (const pay of recentSuccessPayments) {
      const b = monthIndex[toMonthKey(pay.paidAt || pay.createdAt)];
      if (b) b.revenue += Number(pay.amount || 0);
    }

    return {
      users: {
        totalUsers,
        activeUsers,
        blockedUsers,
        inactiveUsers,
        byRole: usersByRole,
      },
      events: {
        totalEvents: Object.values(eventsByExecution).reduce((a, b) => a + b, 0),
        pendingApprovals: eventsByApproval.Pending || 0,
        byApproval: eventsByApproval,
        byExecution: eventsByExecution,
      },
      registrations: {
        total: regTotal,
        checkedIn: regCheckedIn,
      },
      payments: {
        byStatus: paymentsByStatus,
        totalRevenue,
        refundRequestsCount: refundAgg._count._all || 0,
        totalRefundRequested: Number(refundAgg._sum.amount || 0),
      },
      charts: {
        monthly: sixMonths,
        sportDistribution: categoriesWithCount.map((c) => ({
          name: c.name,
          events: c._count.events,
        })),
      },
      recentActivity: recentAuditLogs.map(serializeAuditLog),
    };
  },

  async getUserDetailsWithActivity(userId) {
    const id = BigInt(userId);
    const user = await prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: {
        userRoles: { include: { role: true } },
        organizerProfile: true,
        participantProfile: true,
        volunteerProfile: true,
        organizedEvents: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            title: true,
            slug: true,
            approvalStatus: true,
            publicationStatus: true,
            executionStatus: true,
            startDate: true,
            registeredCount: true,
            maxCapacity: true,
          },
        },
        registrations: {
          orderBy: { registeredAt: 'desc' },
          take: 10,
          include: {
            event: { select: { id: true, title: true, slug: true, startDate: true } },
          },
        },
        auditLogs: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!user) {
      throw new AppError('User not found', 404, { code: 'USER_NOT_FOUND' });
    }

    return {
      user: serializeUser(user),
      activity: {
        organizedEvents: user.organizedEvents.map((e) => ({
          ...e,
          id: toIdString(e.id),
        })),
        registrations: user.registrations.map((r) => ({
          id: toIdString(r.id),
          registrationCode: r.registrationCode,
          status: r.status,
          attendanceStatus: r.attendanceStatus,
          bibNumber: r.bibNumber,
          feeAmount: Number(r.feeAmount),
          registeredAt: r.registeredAt,
          event: r.event ? { ...r.event, id: toIdString(r.event.id) } : null,
        })),
        recentAuditLogs: user.auditLogs.map(serializeAuditLog),
      },
    };
  },

  async adminEditUserDetails(actorId, targetId, payload, { ipAddress } = {}) {
    const id = BigInt(targetId);
    const existing = await prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: { organizerProfile: true },
    });
    if (!existing) {
      throw new AppError('User not found', 404, { code: 'USER_NOT_FOUND' });
    }

    const userUpdate = {};
    for (const key of ['firstName', 'lastName', 'phoneNo', 'city', 'state', 'isVerified']) {
      if (payload[key] !== undefined) userUpdate[key] = payload[key];
    }
    if (payload.isVerified === true && !existing.emailVerifiedAt) {
      userUpdate.emailVerifiedAt = new Date();
    }

    await prisma.$transaction(async (tx) => {
      if (Object.keys(userUpdate).length > 0) {
        await tx.user.update({ where: { id }, data: userUpdate });
      }
      if (payload.organizerApproved !== undefined && existing.organizerProfile) {
        await tx.organizerProfile.update({
          where: { userId: id },
          data: { isApproved: payload.organizerApproved },
        });
      }
    });

    await recordAuditLog({
      actorId,
      action: 'ADMIN_EDITED_USER_DETAILS',
      entityType: 'User',
      entityId: targetId,
      details: payload,
      ipAddress,
    });

    return this.getUserDetailsWithActivity(targetId);
  },

  async exportPermittedUsersCsv(query = {}) {
    const where = {
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.role
        ? { userRoles: { some: { role: { name: query.role } } } }
        : {}),
    };

    const users = await prisma.user.findMany({
      where,
      include: { userRoles: { include: { role: true } } },
      orderBy: { createdAt: 'desc' },
      take: 1000,
    });

    const header = [
      'user_id',
      'full_name',
      'email',
      'phone_no',
      'roles',
      'status',
      'is_verified',
      'city',
      'state',
      'created_at',
    ].join(',');

    const rows = users.map((u) => {
      const roles = u.userRoles.map((ur) => ur.role.name).join('|');
      return [
        escapeCsvCell(toIdString(u.id)),
        escapeCsvCell(`${u.firstName} ${u.lastName}`),
        escapeCsvCell(u.email),
        escapeCsvCell(u.phoneNo || ''),
        escapeCsvCell(roles),
        escapeCsvCell(u.status),
        escapeCsvCell(u.isVerified ? 'Yes' : 'No'),
        escapeCsvCell(u.city || ''),
        escapeCsvCell(u.state || ''),
        escapeCsvCell(u.createdAt.toISOString()),
      ].join(',');
    });

    return [header, ...rows].join('\n');
  },

  // --- 4.3 Category Management ---
  async listCategories() {
    const cats = await prisma.eventCategory.findMany({
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        subcategories: {
          orderBy: { name: 'asc' },
          include: { _count: { select: { events: true } } },
        },
        _count: { select: { events: true } },
      },
    });
    return cats.map((c) => ({
      id: toIdString(c.id),
      name: c.name,
      description: c.description,
      imageUrl: c.imageUrl,
      displayOrder: c.displayOrder,
      isActive: c.isActive,
      eventsCount: c._count.events,
      subcategories: c.subcategories.map((s) => ({
        id: toIdString(s.id),
        categoryId: toIdString(s.categoryId),
        name: s.name,
        description: s.description,
        isActive: s.isActive,
        eventsCount: s._count.events,
      })),
    }));
  },

  async createCategory(actorId, payload, { ipAddress } = {}) {
    const saved = await prisma.eventCategory.create({ data: payload });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_CREATED_CATEGORY',
      entityType: 'EventCategory',
      entityId: saved.id,
      details: { name: saved.name },
      ipAddress,
    });
    return { ...saved, id: toIdString(saved.id) };
  },

  async updateCategory(actorId, categoryId, payload, { ipAddress } = {}) {
    const saved = await prisma.eventCategory.update({
      where: { id: BigInt(categoryId) },
      data: payload,
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_UPDATED_CATEGORY',
      entityType: 'EventCategory',
      entityId: saved.id,
      details: { name: saved.name, isActive: saved.isActive },
      ipAddress,
    });
    return { ...saved, id: toIdString(saved.id) };
  },

  async uploadCategoryImage(actorId, categoryId, file, { ipAddress } = {}) {
    const { url } = await saveUploadedImage(file, {
      folder: 'categories',
      prefix: `cat_${categoryId}`,
    });
    const saved = await prisma.eventCategory.update({
      where: { id: BigInt(categoryId) },
      data: { imageUrl: url },
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_UPLOADED_CATEGORY_IMAGE',
      entityType: 'EventCategory',
      entityId: saved.id,
      ipAddress,
    });
    return { ...saved, id: toIdString(saved.id) };
  },

  async deleteCategory(actorId, categoryId, { ipAddress } = {}) {
    const id = BigInt(categoryId);
    const linkedEvents = await prisma.event.count({ where: { categoryId: id } });
    if (linkedEvents > 0) {
      throw new AppError(
        `Cannot delete category because ${linkedEvents} event(s) reference it. Deactivate it instead.`,
        409,
        { code: 'CATEGORY_IN_USE' }
      );
    }
    await prisma.$transaction(async (tx) => {
      await tx.eventSubcategory.deleteMany({ where: { categoryId: id } });
      await tx.eventCategory.delete({ where: { id } });
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_DELETED_CATEGORY',
      entityType: 'EventCategory',
      entityId: categoryId,
      ipAddress,
    });
  },

  async createSubcategory(actorId, categoryId, payload, { ipAddress } = {}) {
    const saved = await prisma.eventSubcategory.create({
      data: { categoryId: BigInt(categoryId), ...payload },
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_CREATED_SUBCATEGORY',
      entityType: 'EventSubcategory',
      entityId: saved.id,
      details: { categoryId, name: saved.name },
      ipAddress,
    });
    return {
      ...saved,
      id: toIdString(saved.id),
      categoryId: toIdString(saved.categoryId),
    };
  },

  async updateSubcategory(actorId, subcategoryId, payload, { ipAddress } = {}) {
    const saved = await prisma.eventSubcategory.update({
      where: { id: BigInt(subcategoryId) },
      data: payload,
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_UPDATED_SUBCATEGORY',
      entityType: 'EventSubcategory',
      entityId: saved.id,
      ipAddress,
    });
    return {
      ...saved,
      id: toIdString(saved.id),
      categoryId: toIdString(saved.categoryId),
    };
  },

  // --- 4.4 Event Administration ---
  async listEvents(query) {
    const where = {
      deletedAt: null,
      ...(query.organizerId ? { organizerId: BigInt(query.organizerId) } : {}),
      ...(query.categoryId ? { categoryId: BigInt(query.categoryId) } : {}),
      ...(query.approvalStatus ? { approvalStatus: query.approvalStatus } : {}),
      ...(query.publicationStatus ? { publicationStatus: query.publicationStatus } : {}),
      ...(query.executionStatus ? { executionStatus: query.executionStatus } : {}),
      ...(query.dateFrom || query.dateTo
        ? {
            startDate: {
              ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
              ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { slug: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.event.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: {
          category: { select: { id: true, name: true } },
          venue: { select: { id: true, name: true, city: true } },
          organizer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              organizerProfile: { select: { organizationName: true } },
            },
          },
          _count: { select: { registrations: true, payments: true } },
        },
      }),
      prisma.event.count({ where }),
    ]);

    return {
      events: items.map((e) => ({
        id: toIdString(e.id),
        title: e.title,
        slug: e.slug,
        startDate: e.startDate,
        endDate: e.endDate,
        isFree: e.isFree,
        registrationFee: Number(e.registrationFee),
        participationType: e.participationType,
        teamSize: e.teamSize ?? null,
        minTeamSize: e.minTeamSize ?? null,
        maxTeamSize: e.maxTeamSize ?? null,
        maxCapacity: e.maxCapacity,
        registeredCount: e.registeredCount,
        approvalStatus: e.approvalStatus,
        publicationStatus: e.publicationStatus,
        executionStatus: e.executionStatus,
        isFeatured: e.isFeatured,
        category: e.category ? { id: toIdString(e.category.id), name: e.category.name } : null,
        venue: e.venue ? { ...e.venue, id: toIdString(e.venue.id) } : null,
        organizer: {
          id: toIdString(e.organizer.id),
          name:
            e.organizer.organizerProfile?.organizationName ||
            `${e.organizer.firstName} ${e.organizer.lastName}`,
          email: e.organizer.email,
        },
        counts: e._count,
      })),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  },

  async getEventAdminDetails(eventId) {
    const id = BigInt(eventId);
    const event = await prisma.event.findFirst({
      where: { id, deletedAt: null },
      include: {
        category: true,
        subcategory: true,
        venue: true,
        organizer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            organizerProfile: true,
          },
        },
        approvals: {
          orderBy: { createdAt: 'desc' },
          include: {
            reviewer: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
        },
        budget: true,
        registrations: {
          take: 25,
          orderBy: { registeredAt: 'desc' },
          include: {
            participant: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
          take: 25,
        },
        eventSponsors: {
          include: { sponsor: { select: { id: true, name: true, tier: true } } },
        },
      },
    });

    if (!event) {
      throw new AppError('Event not found', 404, { code: 'EVENT_NOT_FOUND' });
    }

    const totalRevenue = event.payments
      .filter((p) => p.status === 'Success')
      .reduce((sum, p) => sum + Number(p.amount), 0);

    return {
      id: toIdString(event.id),
      title: event.title,
      slug: event.slug,
      shortSummary: event.shortSummary,
      description: event.description,
      requiredDocuments: event.requiredDocuments,
      rules: event.rules,
      cancellationPolicy: event.cancellationPolicy,
      cancellationReason: event.cancellationReason,
      startDate: event.startDate,
      endDate: event.endDate,
      isFree: event.isFree,
      registrationFee: Number(event.registrationFee),
      platformCharge: Number(event.platformCharge),
      participationType: event.participationType,
      teamSize: event.teamSize ?? null,
      minTeamSize: event.minTeamSize ?? null,
      maxTeamSize: event.maxTeamSize ?? null,
      maxCapacity: event.maxCapacity,
      registeredCount: event.registeredCount,
      approvalStatus: event.approvalStatus,
      publicationStatus: event.publicationStatus,
      executionStatus: event.executionStatus,
      isFeatured: event.isFeatured,
      category: event.category?.name || null,
      subcategory: event.subcategory?.name || null,
      venue: event.venue ? { ...event.venue, id: toIdString(event.venue.id) } : null,
      organizer: {
        id: toIdString(event.organizer.id),
        name:
          event.organizer.organizerProfile?.organizationName ||
          `${event.organizer.firstName} ${event.organizer.lastName}`,
        email: event.organizer.email,
      },
      approvals: event.approvals.map((a) => ({
        id: toIdString(a.id),
        previousStatus: a.previousStatus,
        decision: a.decision,
        remarks: a.remarks,
        createdAt: a.createdAt,
        reviewer: a.reviewer
          ? {
              id: toIdString(a.reviewer.id),
              name: `${a.reviewer.firstName} ${a.reviewer.lastName}`,
              email: a.reviewer.email,
            }
          : null,
      })),
      budget: event.budget
        ? {
            targetBudget: Number(event.budget.targetBudget),
            estimatedRevenue: Number(event.budget.estimatedRevenue),
            actualExpenses: Number(event.budget.actualExpenses),
            notes: event.budget.notes,
          }
        : null,
      paymentSummary: {
        totalRevenue,
        paymentsCount: event.payments.length,
        recentPayments: event.payments.map((p) => ({
          id: toIdString(p.id),
          amount: Number(p.amount),
          status: p.status,
          gatewayOrderId: p.gatewayOrderId,
          createdAt: p.createdAt,
        })),
      },
      registrations: event.registrations.map((r) => ({
        id: toIdString(r.id),
        registrationCode: r.registrationCode,
        status: r.status,
        attendanceStatus: r.attendanceStatus,
        bibNumber: r.bibNumber,
        participantName: `${r.participant.firstName} ${r.participant.lastName}`,
        participantEmail: r.participant.email,
      })),
      sponsors: event.eventSponsors.map((es) => ({
        id: toIdString(es.id),
        sponsorId: toIdString(es.sponsor.id),
        name: es.sponsor.name,
        tier: es.tier,
        amount: es.amount ? Number(es.amount) : null,
      })),
    };
  },

  async reviewEventDecision(
    actorId,
    eventId,
    { decision, remarks, publishNow },
    { ipAddress } = {}
  ) {
    const id = BigInt(eventId);
    const existing = await prisma.event.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      throw new AppError('Event not found', 404, { code: 'EVENT_NOT_FOUND' });
    }

    const updateData = {
      approvalStatus: decision,
      ...(decision !== 'Approved' ? { publicationStatus: 'Unpublished' } : {}),
      ...(decision === 'Approved' && publishNow
        ? { publicationStatus: 'Published', publishedAt: existing.publishedAt || new Date() }
        : {}),
    };

    await prisma.$transaction(async (tx) => {
      await tx.event.update({ where: { id }, data: updateData });
      await tx.eventApproval.create({
        data: {
          eventId: id,
          reviewerId: BigInt(actorId),
          previousStatus: existing.approvalStatus,
          decision,
          remarks: remarks || null,
        },
      });
    });

    await recordAuditLog({
      actorId,
      action: `ADMIN_EVENT_${decision.toUpperCase()}`,
      entityType: 'Event',
      entityId: eventId,
      details: { previousStatus: existing.approvalStatus, decision, remarks, publishNow },
      ipAddress,
    });

    await notificationService
      .dispatch({
        userId: existing.organizerId,
        eventId: existing.id,
        actorId,
        triggerType: 'EventDecision',
        title: `Event ${decision}: ${existing.title}`,
        message: remarks
          ? `Admin reviewed "${existing.title}" (${decision}). Remarks: ${remarks}`
          : `Admin marked your event "${existing.title}" as ${decision}.`,
        linkUrl: `/organizer/events/${eventId}/manage`,
      })
      .catch(() => null);

    return this.getEventAdminDetails(eventId);
  },

  async updateEventVisibility(actorId, eventId, payload, { ipAddress } = {}) {
    const id = BigInt(eventId);
    const existing = await prisma.event.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      throw new AppError('Event not found', 404, { code: 'EVENT_NOT_FOUND' });
    }

    if (payload.publicationStatus === 'Published' && existing.approvalStatus !== 'Approved') {
      throw new AppError('Only approved events can be published', 400, {
        code: 'EVENT_NOT_APPROVED',
      });
    }

    await prisma.event.update({
      where: { id },
      data: {
        ...(payload.publicationStatus !== undefined
          ? {
              publicationStatus: payload.publicationStatus,
              publishedAt:
                payload.publicationStatus === 'Published'
                  ? existing.publishedAt || new Date()
                  : existing.publishedAt,
            }
          : {}),
        ...(payload.isFeatured !== undefined ? { isFeatured: payload.isFeatured } : {}),
      },
    });

    await recordAuditLog({
      actorId,
      action: 'ADMIN_UPDATED_EVENT_VISIBILITY',
      entityType: 'Event',
      entityId: eventId,
      details: payload,
      ipAddress,
    });

    return this.getEventAdminDetails(eventId);
  },

  async cancelEventControlled(actorId, eventId, { reason }, { ipAddress } = {}) {
    const id = BigInt(eventId);
    const existing = await prisma.event.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      throw new AppError('Event not found', 404, { code: 'EVENT_NOT_FOUND' });
    }
    if (existing.executionStatus === 'Cancelled') {
      throw new AppError('Event is already cancelled', 400, { code: 'ALREADY_CANCELLED' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.event.update({
        where: { id },
        data: {
          executionStatus: 'Cancelled',
          publicationStatus: 'Unpublished',
          cancellationReason: reason,
        },
      });
      await tx.eventApproval.create({
        data: {
          eventId: id,
          reviewerId: BigInt(actorId),
          previousStatus: existing.approvalStatus,
          decision: existing.approvalStatus,
          remarks: `Controlled Event Cancellation: ${reason}`,
        },
      });
    });

    await recordAuditLog({
      actorId,
      action: 'ADMIN_CANCELLED_EVENT',
      entityType: 'Event',
      entityId: eventId,
      details: { reason },
      ipAddress,
    });

    const [regs, vols] = await Promise.all([
      prisma.registration.findMany({
        where: { eventId: id, status: { in: ['Confirmed', 'Pending', 'Waitlisted'] } },
        select: { participantId: true },
      }),
      prisma.volunteerAssignment.findMany({
        where: { eventId: id, status: { in: ['Assigned', 'Accepted', 'InProgress'] } },
        select: { volunteerId: true },
      }),
    ]);
    await notificationService
      .dispatchMany(
        [existing.organizerId, ...regs.map((r) => r.participantId), ...vols.map((v) => v.volunteerId)],
        {
          eventId: id,
          actorId,
          triggerType: 'EventCancelled',
          title: `Event Cancelled: ${existing.title}`,
          message: `"${existing.title}" has been cancelled. Reason: ${reason}`,
          linkUrl: `/events/${existing.slug}`,
        }
      )
      .catch(() => null);

    return this.getEventAdminDetails(eventId);
  },

  // --- 4.7 Financial Administration ---
  async listFinanceTransactions({ page = 1, limit = 25, status, search }) {
    const where = {
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { gatewayOrderId: { contains: search, mode: 'insensitive' } },
              { gatewayPaymentId: { contains: search, mode: 'insensitive' } },
              { user: { email: { contains: search, mode: 'insensitive' } } },
              { event: { title: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [items, total, summaryGroups] = await Promise.all([
      prisma.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          event: { select: { id: true, title: true } },
          user: { select: { id: true, firstName: true, lastName: true, email: true } },
          registration: { select: { id: true, registrationCode: true, status: true } },
        },
      }),
      prisma.payment.count({ where }),
      prisma.payment.groupBy({
        by: ['status'],
        _count: { _all: true },
        _sum: { amount: true },
      }),
    ]);

    const totals = { Success: 0, Pending: 0, Failed: 0, Refunded: 0 };
    for (const g of summaryGroups) {
      totals[g.status] = Number(g._sum.amount || 0);
    }

    return {
      transactions: items.map((p) => ({
        id: toIdString(p.id),
        amount: Number(p.amount),
        currency: p.currency,
        gateway: p.gateway,
        gatewayOrderId: p.gatewayOrderId,
        gatewayPaymentId: p.gatewayPaymentId,
        status: p.status,
        paidAt: p.paidAt,
        createdAt: p.createdAt,
        event: p.event ? { id: toIdString(p.event.id), title: p.event.title } : null,
        user: {
          id: toIdString(p.user.id),
          name: `${p.user.firstName} ${p.user.lastName}`,
          email: p.user.email,
        },
        registrationCode: p.registration?.registrationCode || null,
      })),
      totals,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  async listRefundRequests() {
    const items = await prisma.refundRequest.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        event: { select: { id: true, title: true } },
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
        payment: { select: { id: true, gatewayOrderId: true, gatewayPaymentId: true, amount: true } },
        reviewedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    return items.map((rf) => ({
      id: toIdString(rf.id),
      amount: Number(rf.amount),
      reason: rf.reason,
      decisionRemarks: rf.decisionRemarks,
      gatewayRefundId: rf.gatewayRefundId,
      status: rf.status,
      processedAt: rf.processedAt,
      createdAt: rf.createdAt,
      event: rf.event ? { id: toIdString(rf.event.id), title: rf.event.title } : null,
      user: {
        id: toIdString(rf.user.id),
        name: `${rf.user.firstName} ${rf.user.lastName}`,
        email: rf.user.email,
      },
      payment: rf.payment
        ? {
            id: toIdString(rf.payment.id),
            gatewayOrderId: rf.payment.gatewayOrderId,
            gatewayPaymentId: rf.payment.gatewayPaymentId,
          }
        : null,
      reviewedBy: rf.reviewedBy ? `${rf.reviewedBy.firstName} ${rf.reviewedBy.lastName}` : null,
    }));
  },

  async decideOrProcessRefund(
    actorId,
    refundId,
    { status, decisionRemarks },
    { ipAddress } = {}
  ) {
    const id = BigInt(refundId);
    const rf = await prisma.refundRequest.findUnique({
      where: { id },
      include: { payment: true },
    });
    if (!rf) {
      throw new AppError('Refund request not found', 404, { code: 'REFUND_NOT_FOUND' });
    }
    if (rf.status === 'Processed' || rf.status === 'Rejected') {
      throw new AppError(`Refund is already finalized (${rf.status})`, 400, {
        code: 'REFUND_FINALIZED',
      });
    }

    let gatewayRefundId = rf.gatewayRefundId;
    if (status === 'Processed') {
      const gwResult = await processGatewayRefund({
        gatewayPaymentId: rf.payment?.gatewayPaymentId,
        amountInr: Number(rf.amount),
      });
      gatewayRefundId = gwResult.refundId;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.refundRequest.update({
        where: { id },
        data: {
          status,
          reviewedById: BigInt(actorId),
          decisionRemarks: decisionRemarks || rf.decisionRemarks,
          gatewayRefundId,
          processedAt: ['Processed', 'Rejected'].includes(status) ? new Date() : rf.processedAt,
        },
      });
      if (status === 'Processed' && rf.paymentId) {
        await tx.payment.update({
          where: { id: rf.paymentId },
          data: { status: 'Refunded' },
        });
      }
      return saved;
    });

    await recordAuditLog({
      actorId,
      action: `ADMIN_REFUND_${status.toUpperCase()}`,
      entityType: 'RefundRequest',
      entityId: refundId,
      details: { amount: Number(rf.amount), gatewayRefundId, decisionRemarks },
      ipAddress,
    });

    await notificationService
      .dispatch({
        userId: rf.userId,
        eventId: rf.eventId,
        actorId,
        triggerType: 'RefundStatusChanged',
        title: `Refund ${status}: ₹${Number(rf.amount).toLocaleString('en-IN')}`,
        message: decisionRemarks
          ? `Your refund status is now ${status}. Notes: ${decisionRemarks}`
          : `Your refund request of ₹${Number(rf.amount).toLocaleString('en-IN')} is ${status}.`,
        linkUrl: '/participant',
      })
      .catch(() => null);

    return {
      id: toIdString(updated.id),
      status: updated.status,
      gatewayRefundId: updated.gatewayRefundId,
      decisionRemarks: updated.decisionRemarks,
    };
  },

  async exportFinanceCsv() {
    const items = await prisma.payment.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        event: { select: { title: true } },
        user: { select: { firstName: true, lastName: true, email: true } },
        registration: { select: { registrationCode: true } },
      },
      take: 2000,
    });

    const header = [
      'payment_id',
      'registration_code',
      'event_title',
      'payer_name',
      'payer_email',
      'amount',
      'currency',
      'status',
      'gateway_order_id',
      'gateway_payment_id',
      'created_at',
    ].join(',');

    const rows = items.map((p) =>
      [
        escapeCsvCell(toIdString(p.id)),
        escapeCsvCell(p.registration?.registrationCode || ''),
        escapeCsvCell(p.event?.title || ''),
        escapeCsvCell(`${p.user.firstName} ${p.user.lastName}`),
        escapeCsvCell(p.user.email),
        escapeCsvCell(Number(p.amount).toFixed(2)),
        escapeCsvCell(p.currency),
        escapeCsvCell(p.status),
        escapeCsvCell(p.gatewayOrderId || ''),
        escapeCsvCell(p.gatewayPaymentId || ''),
        escapeCsvCell(p.createdAt.toISOString()),
      ].join(',')
    );

    return [header, ...rows].join('\n');
  },
};

import { isEmailConfigured, sendMail } from '../config/email.js';
import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { generateOpaqueToken, toIdString } from '../utils/crypto.js';
import logger from '../utils/logger.js';

const TRIGGER_TO_PREF_KEY = {
  RegistrationSubmitted: 'registrationUpdates',
  RegistrationConfirmed: 'registrationUpdates',
  PaymentSuccess: 'paymentUpdates',
  PaymentFailed: 'paymentUpdates',
  RefundStatusChanged: 'paymentUpdates',
  EventDecision: 'eventUpdates',
  ScheduleChanged: 'eventUpdates',
  EventCancelled: 'eventUpdates',
  VolunteerAssigned: 'volunteerUpdates',
  VolunteerTaskChanged: 'volunteerUpdates',
  CertificateIssued: 'certificateUpdates',
  EventAnnouncement: 'announcementsEnabled',
  BulkMessage: 'announcementsEnabled',
  InquiryUpdate: 'eventUpdates',
};

function defaultPrefShape(userId) {
  return {
    userId: toIdString(userId),
    inAppEnabled: true,
    emailEnabled: true,
    registrationUpdates: true,
    paymentUpdates: true,
    eventUpdates: true,
    volunteerUpdates: true,
    certificateUpdates: true,
    announcementsEnabled: true,
  };
}

function serializeNotification(n) {
  return {
    id: toIdString(n.id),
    userId: toIdString(n.userId),
    eventId: toIdString(n.eventId),
    eventTitle: n.event?.title || null,
    actorId: toIdString(n.actorId),
    triggerType: n.triggerType,
    title: n.title,
    message: n.message,
    linkUrl: n.linkUrl,
    isRead: n.isRead,
    readAt: n.readAt,
    sendEmail: n.sendEmail,
    emailStatus: n.emailStatus,
    emailError: n.emailError,
    emailAttempts: n.emailAttempts,
    emailedAt: n.emailedAt,
    createdAt: n.createdAt,
  };
}

function serializeTicket(t) {
  return {
    id: toIdString(t.id),
    ticketCode: t.ticketCode,
    eventId: toIdString(t.eventId),
    eventTitle: t.event?.title || null,
    assignedRole: t.assignedRole,
    name: t.name,
    email: t.email,
    phoneNo: t.phoneNo,
    subject: t.subject,
    message: t.message,
    status: t.status,
    responseNotes: t.responseNotes,
    respondedAt: t.respondedAt,
    respondedBy: t.respondedBy ? `${t.respondedBy.firstName} ${t.respondedBy.lastName}` : null,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

async function attemptEmailDelivery({ notificationId, toEmail, subject, text, html }) {
  if (!toEmail) return { emailStatus: 'Skipped', emailError: 'Missing recipient email' };
  try {
    const result = await sendMail({ to: toEmail, subject, text, html });
    if (result?.delivered) {
      await prisma.notification.update({
        where: { id: BigInt(notificationId) },
        data: {
          emailStatus: 'Delivered',
          emailError: null,
          emailAttempts: { increment: 1 },
          emailedAt: new Date(),
        },
      });
      return { emailStatus: 'Delivered' };
    }
    await prisma.notification.update({
      where: { id: BigInt(notificationId) },
      data: {
        emailStatus: 'Skipped',
        emailError: result?.reason || 'EMAIL_NOT_CONFIGURED',
        emailAttempts: { increment: 1 },
      },
    });
    return { emailStatus: 'Skipped' };
  } catch (err) {
    logger.warn('Notification email delivery failed', { notificationId, error: err.message });
    await prisma.notification.update({
      where: { id: BigInt(notificationId) },
      data: {
        emailStatus: 'Failed',
        emailError: err.message?.slice(0, 500) || 'Email delivery failed',
        emailAttempts: { increment: 1 },
      },
    });
    return { emailStatus: 'Failed', error: err.message };
  }
}

export const notificationService = {
  /**
   * Central notification dispatcher checking user preferences, storing in-app row, and sending email safely.
   */
  async dispatch({
    userId,
    eventId = null,
    actorId = null,
    triggerType,
    title,
    message,
    linkUrl = null,
    sendEmail = true,
  }) {
    if (!userId) return null;
    const targetUserId = BigInt(userId);
    const user = await prisma.user.findUnique({
      where: { id: targetUserId },
      include: { notificationPreference: true },
    });
    if (!user) return null;

    const pref = user.notificationPreference || defaultPrefShape(user.id);
    const prefKey = TRIGGER_TO_PREF_KEY[triggerType];
    const topicAllowed = prefKey ? pref[prefKey] !== false : true;
    if (!topicAllowed) return null;

    const wantsInApp = pref.inAppEnabled !== false;
    const wantsEmail = Boolean(sendEmail && pref.emailEnabled !== false);
    if (!wantsInApp && !wantsEmail) return null;

    const created = await prisma.notification.create({
      data: {
        userId: user.id,
        eventId: eventId ? BigInt(eventId) : null,
        actorId: actorId ? BigInt(actorId) : null,
        triggerType,
        title: String(title).slice(0, 180),
        message: String(message),
        linkUrl,
        sendEmail: wantsEmail,
        emailStatus: wantsEmail ? (isEmailConfigured() ? 'Retrying' : 'Skipped') : 'Skipped',
      },
      include: { event: { select: { title: true } } },
    });

    if (wantsEmail) {
      await attemptEmailDelivery({
        notificationId: created.id,
        toEmail: user.email,
        subject: `[KhelSetu] ${title}`,
        text: `${title}\n\n${message}`,
        html: `<h3>${title}</h3><p>${message}</p>`,
      });
    }

    const refreshed = await prisma.notification.findUnique({
      where: { id: created.id },
      include: { event: { select: { title: true } } },
    });
    return serializeNotification(refreshed);
  },

  async dispatchMany(userIds = [], basePayload) {
    const uniqueIds = Array.from(new Set(userIds.filter(Boolean).map((id) => BigInt(id))));
    const results = [];
    for (const uid of uniqueIds) {
      const sent = await this.dispatch({ ...basePayload, userId: uid }).catch(() => null);
      if (sent) results.push(sent);
    }
    return results;
  },

  async listForUser(userId, { unreadOnly = false, page = 1, limit = 20 } = {}) {
    const bigUserId = BigInt(userId);
    const where = {
      userId: bigUserId,
      ...(unreadOnly ? { isRead: false } : {}),
    };

    const [items, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: { event: { select: { title: true } } },
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId: bigUserId, isRead: false } }),
    ]);

    return {
      notifications: items.map(serializeNotification),
      unreadCount,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  },

  async markRead(userId, notificationId) {
    const existing = await prisma.notification.findFirst({
      where: { id: BigInt(notificationId), userId: BigInt(userId) },
    });
    if (!existing) throw new AppError('Notification not found', 404, { code: 'NOT_FOUND' });

    const updated = await prisma.notification.update({
      where: { id: existing.id },
      data: { isRead: true, readAt: existing.readAt || new Date() },
      include: { event: { select: { title: true } } },
    });
    return serializeNotification(updated);
  },

  async markAllRead(userId) {
    const res = await prisma.notification.updateMany({
      where: { userId: BigInt(userId), isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { markedCount: res.count };
  },

  async getPreferences(userId) {
    const pref = await prisma.notificationPreference.upsert({
      where: { userId: BigInt(userId) },
      update: {},
      create: { userId: BigInt(userId) },
    });
    return {
      ...pref,
      id: toIdString(pref.id),
      userId: toIdString(pref.userId),
    };
  },

  async updatePreferences(userId, payload) {
    const pref = await prisma.notificationPreference.upsert({
      where: { userId: BigInt(userId) },
      update: payload,
      create: { userId: BigInt(userId), ...payload },
    });
    return {
      ...pref,
      id: toIdString(pref.id),
      userId: toIdString(pref.userId),
    };
  },

  async retryEmailDelivery(actorId, actorRoles = [], notificationId, { ipAddress } = {}) {
    const existing = await prisma.notification.findUnique({
      where: { id: BigInt(notificationId) },
      include: { user: { select: { email: true } } },
    });
    if (!existing) throw new AppError('Notification not found', 404, { code: 'NOT_FOUND' });
    if (!actorRoles.includes('Admin') && existing.userId !== BigInt(actorId)) {
      throw new AppError('Forbidden', 403, { code: 'FORBIDDEN' });
    }

    await attemptEmailDelivery({
      notificationId: existing.id,
      toEmail: existing.user?.email,
      subject: `[KhelSetu] ${existing.title}`,
      text: `${existing.title}\n\n${existing.message}`,
      html: `<h3>${existing.title}</h3><p>${existing.message}</p>`,
    });

    await recordAuditLog({
      actorId,
      action: 'NOTIFICATION_EMAIL_RETRIED',
      entityType: 'Notification',
      entityId: existing.id,
      ipAddress,
    });

    const refreshed = await prisma.notification.findUnique({
      where: { id: existing.id },
      include: { event: { select: { title: true } } },
    });
    return serializeNotification(refreshed);
  },

  // === 14.2 BULK MESSAGES TO EVENT PARTICIPANTS / VOLUNTEERS ===
  async sendBulkEventMessage(actorId, actorRoles = [], eventId, payload, { ipAddress } = {}) {
    const event = await prisma.event.findFirst({
      where: { id: BigInt(eventId), deletedAt: null },
    });
    if (!event) throw new AppError('Event not found', 404, { code: 'EVENT_NOT_FOUND' });
    if (!actorRoles.includes('Admin') && event.organizerId !== BigInt(actorId)) {
      throw new AppError('You do not have permission to message participants for this event', 403, {
        code: 'FORBIDDEN',
      });
    }

    const announcement = await prisma.eventAnnouncement.create({
      data: {
        eventId: event.id,
        authorId: BigInt(actorId),
        title: payload.title,
        message: payload.message,
        audience: payload.audience,
      },
    });

    const recipientIds = [];
    if (['All', 'Participants', 'CheckedIn'].includes(payload.audience)) {
      const regs = await prisma.registration.findMany({
        where: {
          eventId: event.id,
          status: { in: ['Confirmed', 'Waitlisted'] },
          ...(payload.audience === 'CheckedIn' ? { attendanceStatus: 'CheckedIn' } : {}),
        },
        select: { participantId: true },
      });
      regs.forEach((r) => recipientIds.push(r.participantId));
    }
    if (['All', 'Volunteers'].includes(payload.audience)) {
      const vols = await prisma.volunteerAssignment.findMany({
        where: {
          eventId: event.id,
          status: { in: ['Assigned', 'Accepted', 'InProgress', 'Completed'] },
        },
        select: { volunteerId: true },
      });
      vols.forEach((v) => recipientIds.push(v.volunteerId));
    }

    const dispatched = await this.dispatchMany(recipientIds, {
      eventId: event.id,
      actorId,
      triggerType: 'BulkMessage',
      title: `${event.title}: ${payload.title}`,
      message: payload.message,
      linkUrl: `/events/${event.slug}`,
      sendEmail: payload.sendEmail !== false,
    });

    await recordAuditLog({
      actorId,
      action: 'BULK_EVENT_MESSAGE_SENT',
      entityType: 'EventAnnouncement',
      entityId: announcement.id,
      details: { eventId, audience: payload.audience, notifiedCount: dispatched.length },
      ipAddress,
    });

    return {
      announcement: {
        ...announcement,
        id: toIdString(announcement.id),
        eventId: toIdString(announcement.eventId),
        authorId: toIdString(announcement.authorId),
      },
      sentCount: dispatched.length,
    };
  },

  // === 14.3 SUPPORT TICKETS / INQUIRY ROUTING & RESPONSE ===
  async listSupportTickets(actorId, actorRoles = []) {
    const bigId = BigInt(actorId);
    let where = { userId: bigId };

    if (actorRoles.includes('Admin')) {
      where = {};
    } else if (actorRoles.includes('Organizer')) {
      where = {
        OR: [{ userId: bigId }, { event: { organizerId: bigId } }],
      };
    }

    const items = await prisma.contactInquiry.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        event: { select: { id: true, title: true } },
        respondedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    return { tickets: items.map(serializeTicket) };
  },

  async createSupportTicket(actorId, payload, { ipAddress } = {}) {
    const user = await prisma.user.findUnique({ where: { id: BigInt(actorId) } });
    if (!user) throw new AppError('User not found', 404, { code: 'USER_NOT_FOUND' });

    let event = null;
    if (payload.eventId) {
      event = await prisma.event.findFirst({ where: { id: BigInt(payload.eventId), deletedAt: null } });
      if (!event) throw new AppError('Event not found', 404, { code: 'EVENT_NOT_FOUND' });
    }

    const assignedRole = payload.assignedRole === 'Organizer' && event ? 'Organizer' : 'Admin';
    const ticketCode = `KS-TKT-${generateOpaqueToken(3).toUpperCase()}`;

    const created = await prisma.contactInquiry.create({
      data: {
        ticketCode,
        eventId: event ? event.id : null,
        userId: user.id,
        assignedRole,
        name: `${user.firstName} ${user.lastName}`.trim(),
        email: user.email,
        phoneNo: payload.phoneNo || user.phoneNo || null,
        subject: payload.subject,
        message: payload.message,
        ipAddress: ipAddress || null,
      },
      include: {
        event: { select: { id: true, title: true, organizerId: true } },
        respondedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    if (assignedRole === 'Organizer' && event) {
      await this.dispatch({
        userId: event.organizerId,
        eventId: event.id,
        actorId: user.id,
        triggerType: 'InquiryUpdate',
        title: `New Event Inquiry [${ticketCode}]`,
        message: `${user.firstName} ${user.lastName} sent inquiry "${payload.subject}" for ${event.title}.`,
        linkUrl: '/notifications',
      }).catch(() => null);
    } else {
      const admins = await prisma.user.findMany({
        where: { userRoles: { some: { role: { name: 'Admin' } } }, deletedAt: null },
        select: { id: true },
        take: 5,
      });
      await this.dispatchMany(
        admins.map((a) => a.id),
        {
          eventId: event?.id || null,
          actorId: user.id,
          triggerType: 'InquiryUpdate',
          title: `Support Ticket [${ticketCode}]`,
          message: `${user.firstName} ${user.lastName} submitted: ${payload.subject}`,
          linkUrl: '/notifications',
        }
      );
    }

    await recordAuditLog({
      actorId,
      action: 'SUPPORT_TICKET_CREATED',
      entityType: 'ContactInquiry',
      entityId: created.id,
      details: { ticketCode, assignedRole, eventId: toIdString(event?.id) },
      ipAddress,
    });

    return serializeTicket(created);
  },

  async respondSupportTicket(actorId, actorRoles = [], ticketId, payload, { ipAddress } = {}) {
    const ticket = await prisma.contactInquiry.findUnique({
      where: { id: BigInt(ticketId) },
      include: { event: { select: { id: true, title: true, organizerId: true } } },
    });
    if (!ticket) throw new AppError('Support ticket not found', 404, { code: 'NOT_FOUND' });

    const isAdmin = actorRoles.includes('Admin');
    const isEventOrganizer =
      actorRoles.includes('Organizer') &&
      ticket.event &&
      ticket.event.organizerId === BigInt(actorId);
    if (!isAdmin && !isEventOrganizer) {
      throw new AppError('You do not have permission to respond to this support ticket', 403, {
        code: 'FORBIDDEN',
      });
    }

    const updated = await prisma.contactInquiry.update({
      where: { id: ticket.id },
      data: {
        status: payload.status,
        responseNotes: payload.responseNotes,
        respondedById: BigInt(actorId),
        respondedAt: new Date(),
      },
      include: {
        event: { select: { id: true, title: true } },
        respondedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    if (ticket.userId) {
      await this.dispatch({
        userId: ticket.userId,
        eventId: ticket.eventId,
        actorId,
        triggerType: 'InquiryUpdate',
        title: `Ticket ${ticket.ticketCode || `#${toIdString(ticket.id)}`} Updated (${payload.status})`,
        message: payload.responseNotes,
        linkUrl: '/notifications',
      }).catch(() => null);
    } else {
      await sendMail({
        to: ticket.email,
        subject: `[KhelSetu Support ${ticket.ticketCode || ''}] ${ticket.subject}`,
        text: `Status: ${payload.status}\n\nResponse:\n${payload.responseNotes}`,
        html: `<p><strong>Status:</strong> ${payload.status}</p><p>${payload.responseNotes}</p>`,
      }).catch(() => null);
    }

    await recordAuditLog({
      actorId,
      action: 'SUPPORT_TICKET_RESPONDED',
      entityType: 'ContactInquiry',
      entityId: updated.id,
      details: { status: payload.status },
      ipAddress,
    });

    return serializeTicket(updated);
  },
};

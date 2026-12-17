import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { serializeUser, toIdString } from '../utils/crypto.js';
import { bibAttendanceService, normalizeBibConfig } from './bibAttendance.service.js';
import { notificationService } from './notification.service.js';

const ACTIVE_VOL_STATUSES = ['Assigned', 'Accepted', 'InProgress', 'Completed'];

function serializeTask(t) {
  return {
    id: toIdString(t.id),
    assignmentId: toIdString(t.assignmentId),
    eventId: toIdString(t.eventId),
    title: t.title,
    category: t.category,
    description: t.description,
    location: t.location,
    dueTime: t.dueTime,
    status: t.status,
    remarks: t.remarks,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

function serializeAssignment(a) {
  return {
    id: toIdString(a.id),
    eventId: toIdString(a.eventId),
    volunteerId: toIdString(a.volunteerId),
    department: a.department,
    roleTitle: a.roleTitle,
    shiftTime: a.shiftTime,
    reportingTime: a.reportingTime,
    reportingLocation: a.reportingLocation,
    source: a.source,
    status: a.status,
    canRespond: ['Invited', 'Assigned'].includes(a.status),
    canCheckIn: ['Assigned', 'Accepted'].includes(a.status) && !a.checkedInAt,
    canCheckOut: Boolean(a.checkedInAt) && !a.checkedOutAt,
    canScan: ACTIVE_VOL_STATUSES.includes(a.status),
    checkedInAt: a.checkedInAt,
    checkedOutAt: a.checkedOutAt,
    decisionRemarks: a.decisionRemarks,
    performanceRating: a.performanceRating,
    performanceNotes: a.performanceNotes,
    notes: a.notes,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
    event: a.event
      ? {
          id: toIdString(a.event.id),
          title: a.event.title,
          slug: a.event.slug,
          startDate: a.event.startDate,
          endDate: a.event.endDate,
          executionStatus: a.event.executionStatus,
          categoryName: a.event.category?.name || null,
          venue: a.event.venue
            ? `${a.event.venue.name}, ${a.event.venue.city}`
            : null,
          venueAddress: a.event.venue?.addressLine || null,
          checkpoints: normalizeBibConfig(a.event).checkpoints,
          announcements: (a.event.announcements || []).map((ann) => ({
            id: toIdString(ann.id),
            title: ann.title,
            message: ann.message,
            audience: ann.audience,
            sentAt: ann.sentAt,
          })),
        }
      : null,
    tasks: Array.isArray(a.tasks) ? a.tasks.map(serializeTask) : [],
  };
}

export const volunteerService = {
  // === 9.1 & 9.3 VOLUNTEER DASHBOARD & PROFILE ===
  async getProfile(userId) {
    const user = await prisma.user.findUnique({
      where: { id: BigInt(userId) },
      include: {
        userRoles: { include: { role: true } },
        volunteerProfile: true,
      },
    });
    if (!user) throw new AppError('Volunteer account not found', 404, { code: 'USER_NOT_FOUND' });
    return serializeUser(user);
  },

  async updateProfile(userId, payload, { ipAddress } = {}) {
    const uid = BigInt(userId);
    const userFields = {};
    for (const k of ['firstName', 'lastName', 'phoneNo', 'address', 'city', 'state']) {
      if (payload[k] !== undefined) userFields[k] = payload[k];
    }

    const vpFields = {};
    for (const k of [
      'skills',
      'experienceSummary',
      'preferredSports',
      'availability',
      'preferredShifts',
      'preferredRole',
      'tshirtSize',
      'emergencyContactName',
      'emergencyContactPhone',
      'bio',
    ]) {
      if (payload[k] !== undefined) vpFields[k] = payload[k];
    }

    await prisma.$transaction(async (tx) => {
      if (Object.keys(userFields).length > 0) {
        await tx.user.update({ where: { id: uid }, data: userFields });
      }
      if (Object.keys(vpFields).length > 0) {
        await tx.volunteerProfile.upsert({
          where: { userId: uid },
          update: vpFields,
          create: { userId: uid, ...vpFields },
        });
      }
    });

    await recordAuditLog({
      actorId: userId,
      action: 'VOLUNTEER_UPDATED_PROFILE',
      entityType: 'VolunteerProfile',
      entityId: userId,
      ipAddress,
    });

    return this.getProfile(userId);
  },

  async getOverviewBundle(volunteerId) {
    const uid = BigInt(volunteerId);
    const [profile, rawAssignments, bibWorkspace, openEvents, feedbacks] = await Promise.all([
      this.getProfile(volunteerId),
      prisma.volunteerAssignment.findMany({
        where: { volunteerId: uid },
        orderBy: { createdAt: 'desc' },
        include: {
          tasks: { orderBy: [{ createdAt: 'asc' }] },
          event: {
            include: {
              category: { select: { name: true } },
              venue: true,
              announcements: {
                where: { audience: { in: ['All', 'Volunteers'] } },
                orderBy: { sentAt: 'desc' },
                take: 15,
              },
            },
          },
        },
      }),
      bibAttendanceService.getVolunteerWorkspace(volunteerId),
      prisma.event.findMany({
        where: {
          deletedAt: null,
          approvalStatus: 'Approved',
          publicationStatus: 'Published',
          executionStatus: { in: ['Upcoming', 'Ongoing'] },
        },
        orderBy: { startDate: 'asc' },
        take: 25,
        include: {
          category: { select: { name: true } },
          venue: { select: { name: true, city: true } },
        },
      }),
      prisma.feedback.findMany({
        where: { userId: uid },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { event: { select: { id: true, title: true } } },
      }),
    ]);

    const assignments = rawAssignments.map(serializeAssignment);
    const assignedEventMap = new Map(assignments.map((a) => [a.eventId, a]));

    const announcements = [];
    for (const a of assignments) {
      for (const ann of a.event?.announcements || []) {
        announcements.push({
          ...ann,
          eventId: a.event.id,
          eventTitle: a.event.title,
        });
      }
    }
    announcements.sort((a, b) => new Date(b.sentAt) - new Date(a.sentAt));

    return {
      role: 'Volunteer',
      user: profile,
      assignments,
      recentScans: bibWorkspace.recentScans,
      announcements: announcements.slice(0, 20),
      availableEvents: openEvents.map((ev) => {
        const eid = toIdString(ev.id);
        const existing = assignedEventMap.get(eid);
        return {
          id: eid,
          title: ev.title,
          slug: ev.slug,
          startDate: ev.startDate,
          endDate: ev.endDate,
          executionStatus: ev.executionStatus,
          categoryName: ev.category?.name || null,
          venue: ev.venue ? `${ev.venue.name}, ${ev.venue.city}` : null,
          myAssignmentStatus: existing?.status || null,
        };
      }),
      feedbacks: feedbacks.map((f) => ({
        id: toIdString(f.id),
        eventId: toIdString(f.eventId),
        eventTitle: f.event?.title || null,
        rating: f.rating,
        comment: f.comment,
        createdAt: f.createdAt,
      })),
    };
  },

  async applyForEvent(volunteerId, eventId, payload, { ipAddress } = {}) {
    const uid = BigInt(volunteerId);
    const eid = BigInt(eventId);

    const event = await prisma.event.findFirst({
      where: {
        id: eid,
        deletedAt: null,
        approvalStatus: 'Approved',
        publicationStatus: 'Published',
        executionStatus: { in: ['Upcoming', 'Ongoing'] },
      },
    });
    if (!event) {
      throw new AppError('Published upcoming or ongoing event not found', 404, {
        code: 'EVENT_NOT_FOUND',
      });
    }

    const existing = await prisma.volunteerAssignment.findUnique({
      where: { eventId_volunteerId: { eventId: eid, volunteerId: uid } },
    });
    if (existing && !['Declined', 'Rejected', 'Cancelled'].includes(existing.status)) {
      throw new AppError(
        `You already have an active volunteer record (${existing.status}) for this event`,
        409,
        { code: 'ALREADY_APPLIED_OR_ASSIGNED' }
      );
    }

    const saved = await prisma.volunteerAssignment.upsert({
      where: { eventId_volunteerId: { eventId: eid, volunteerId: uid } },
      update: {
        department: payload.department || null,
        roleTitle: payload.roleTitle || 'Event Volunteer',
        shiftTime: payload.shiftTime || null,
        notes: payload.notes || null,
        source: 'Applied',
        status: 'Applied',
        decisionRemarks: null,
      },
      create: {
        eventId: eid,
        volunteerId: uid,
        department: payload.department || null,
        roleTitle: payload.roleTitle || 'Event Volunteer',
        shiftTime: payload.shiftTime || null,
        notes: payload.notes || null,
        source: 'Applied',
        status: 'Applied',
      },
      include: { event: { select: { id: true, title: true } } },
    });

    await recordAuditLog({
      actorId: volunteerId,
      action: 'VOLUNTEER_APPLIED_TO_EVENT',
      entityType: 'VolunteerAssignment',
      entityId: saved.id,
      details: { eventId, roleTitle: saved.roleTitle },
      ipAddress,
    });

    return serializeAssignment(saved);
  },

  async respondToAssignment(volunteerId, assignmentId, { decision, remarks }, { ipAddress } = {}) {
    const uid = BigInt(volunteerId);
    const existing = await prisma.volunteerAssignment.findFirst({
      where: { id: BigInt(assignmentId), volunteerId: uid },
    });
    if (!existing) {
      throw new AppError('Volunteer assignment not found', 404, { code: 'ASSIGNMENT_NOT_FOUND' });
    }
    if (!['Invited', 'Assigned'].includes(existing.status)) {
      throw new AppError(
        `Assignment in "${existing.status}" state cannot be responded to`,
        400,
        { code: 'INVALID_ASSIGNMENT_STATE' }
      );
    }

    const nextStatus = decision === 'Accepted' ? 'Accepted' : decision;
    const updated = await prisma.volunteerAssignment.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        ...(remarks ? { decisionRemarks: remarks } : {}),
      },
    });

    await recordAuditLog({
      actorId: volunteerId,
      action: 'VOLUNTEER_RESPONDED_ASSIGNMENT',
      entityType: 'VolunteerAssignment',
      entityId: updated.id,
      details: { previousStatus: existing.status, nextStatus },
      ipAddress,
    });

    return serializeAssignment(updated);
  },

  async checkInOrOut(volunteerId, assignmentId, { action, remarks }, { ipAddress } = {}) {
    const uid = BigInt(volunteerId);
    const existing = await prisma.volunteerAssignment.findFirst({
      where: { id: BigInt(assignmentId), volunteerId: uid },
    });
    if (!existing) {
      throw new AppError('Volunteer assignment not found', 404, { code: 'ASSIGNMENT_NOT_FOUND' });
    }

    const now = new Date();
    let updateData;
    if (action === 'checkin') {
      if (!['Assigned', 'Accepted', 'InProgress'].includes(existing.status)) {
        throw new AppError(
          `Cannot check in while assignment status is "${existing.status}"`,
          400,
          { code: 'CHECKIN_NOT_ALLOWED' }
        );
      }
      if (existing.checkedInAt) {
        throw new AppError('You have already checked in for this shift', 409, {
          code: 'ALREADY_CHECKED_IN',
        });
      }
      updateData = {
        checkedInAt: now,
        status: 'InProgress',
        ...(remarks ? { notes: remarks } : {}),
      };
    } else {
      if (!existing.checkedInAt) {
        throw new AppError('Check in before checking out of your shift', 400, {
          code: 'NOT_CHECKED_IN',
        });
      }
      if (existing.checkedOutAt) {
        throw new AppError('You have already checked out of this shift', 409, {
          code: 'ALREADY_CHECKED_OUT',
        });
      }
      updateData = {
        checkedOutAt: now,
        status: 'Completed',
        ...(remarks ? { notes: remarks } : {}),
      };
    }

    const updated = await prisma.volunteerAssignment.update({
      where: { id: existing.id },
      data: updateData,
    });

    await recordAuditLog({
      actorId: volunteerId,
      action: action === 'checkin' ? 'VOLUNTEER_SHIFT_CHECKED_IN' : 'VOLUNTEER_SHIFT_CHECKED_OUT',
      entityType: 'VolunteerAssignment',
      entityId: updated.id,
      details: { eventId: toIdString(updated.eventId), action },
      ipAddress,
    });

    return serializeAssignment(updated);
  },

  async updateMyTaskStatus(volunteerId, taskId, { status, remarks }, { ipAddress } = {}) {
    const uid = BigInt(volunteerId);
    const task = await prisma.volunteerTask.findFirst({
      where: {
        id: BigInt(taskId),
        assignment: { volunteerId: uid },
      },
    });
    if (!task) {
      throw new AppError('Assigned volunteer task not found', 404, { code: 'TASK_NOT_FOUND' });
    }
    if (['Cancelled', 'Reassigned'].includes(task.status)) {
      throw new AppError(`Task is "${task.status}" and can no longer be updated`, 400, {
        code: 'TASK_LOCKED',
      });
    }

    const updated = await prisma.volunteerTask.update({
      where: { id: task.id },
      data: {
        status,
        ...(remarks ? { remarks } : {}),
      },
    });

    await recordAuditLog({
      actorId: volunteerId,
      action: 'VOLUNTEER_UPDATED_TASK_STATUS',
      entityType: 'VolunteerTask',
      entityId: updated.id,
      details: { previousStatus: task.status, newStatus: status },
      ipAddress,
    });

    return serializeTask(updated);
  },

  async submitFeedback(volunteerId, { eventId, rating, comment }, { ipAddress } = {}) {
    const uid = BigInt(volunteerId);
    const eid = BigInt(eventId);
    const [assignment, volUser] = await Promise.all([
      prisma.volunteerAssignment.findFirst({
        where: {
          eventId: eid,
          volunteerId: uid,
          status: { in: ['Assigned', 'Accepted', 'InProgress', 'Completed'] },
        },
      }),
      prisma.user.findUnique({
        where: { id: uid },
        select: { firstName: true, lastName: true },
      }),
    ]);
    if (!assignment) {
      throw new AppError('Feedback can only be submitted for events you volunteered in', 403, {
        code: 'NO_VOLUNTEER_ASSIGNMENT',
      });
    }

    const authorName = volUser ? `${volUser.firstName} ${volUser.lastName}`.trim() : 'Volunteer';
    const created = await prisma.feedback.create({
      data: {
        eventId: eid,
        userId: uid,
        authorName,
        rating,
        comment,
        isPublic: true,
        isApproved: false,
      },
    });

    await recordAuditLog({
      actorId: volunteerId,
      action: 'VOLUNTEER_SUBMITTED_FEEDBACK',
      entityType: 'Feedback',
      entityId: created.id,
      details: { eventId, rating },
      ipAddress,
    });

    return {
      id: toIdString(created.id),
      eventId: toIdString(created.eventId),
      rating: created.rating,
      comment: created.comment,
      createdAt: created.createdAt,
    };
  },

  // === 9.2 ORGANIZER VOLUNTEER DIRECTORY, HISTORY & TASK MANAGEMENT ===
  async browseDirectory({ search, skill, availability, sport } = {}) {
    const s = String(search || '').trim();
    const sk = String(skill || '').trim();
    const av = String(availability || '').trim();
    const sp = String(sport || '').trim();

    const users = await prisma.user.findMany({
      where: {
        deletedAt: null,
        status: 'Active',
        userRoles: { some: { role: { name: 'Volunteer' } } },
        ...(s
          ? {
              OR: [
                { firstName: { contains: s, mode: 'insensitive' } },
                { lastName: { contains: s, mode: 'insensitive' } },
                { email: { contains: s, mode: 'insensitive' } },
                { city: { contains: s, mode: 'insensitive' } },
              ],
            }
          : {}),
        ...(sk || av || sp
          ? {
              volunteerProfile: {
                is: {
                  ...(sk ? { skills: { contains: sk, mode: 'insensitive' } } : {}),
                  ...(av
                    ? {
                        OR: [
                          { availability: { contains: av, mode: 'insensitive' } },
                          { preferredShifts: { contains: av, mode: 'insensitive' } },
                        ],
                      }
                    : {}),
                  ...(sp ? { preferredSports: { has: sp } } : {}),
                },
              },
            }
          : {}),
      },
      orderBy: { firstName: 'asc' },
      take: 60,
      include: {
        volunteerProfile: true,
        volunteerAssignments: {
          select: { id: true, status: true, performanceRating: true },
        },
      },
    });

    return users.map((u) => {
      const ratings = u.volunteerAssignments
        .map((a) => a.performanceRating)
        .filter((r) => typeof r === 'number');
      const avgRating =
        ratings.length > 0
          ? Number((ratings.reduce((acc, r) => acc + r, 0) / ratings.length).toFixed(1))
          : null;
      const completedCount = u.volunteerAssignments.filter((a) => a.status === 'Completed').length;

      return {
        id: toIdString(u.id),
        name: `${u.firstName} ${u.lastName}`,
        email: u.email,
        phoneNo: u.phoneNo,
        city: u.city,
        skills: u.volunteerProfile?.skills || null,
        experienceSummary: u.volunteerProfile?.experienceSummary || null,
        preferredSports: u.volunteerProfile?.preferredSports || [],
        availability: u.volunteerProfile?.availability || null,
        preferredShifts: u.volunteerProfile?.preferredShifts || null,
        preferredRole: u.volunteerProfile?.preferredRole || null,
        tshirtSize: u.volunteerProfile?.tshirtSize || null,
        totalAssignments: u.volunteerAssignments.length,
        completedCount,
        avgRating,
      };
    });
  },

  async getVolunteerHistory(volunteerUserId) {
    const uid = BigInt(volunteerUserId);
    const user = await prisma.user.findUnique({
      where: { id: uid },
      include: {
        volunteerProfile: true,
        volunteerAssignments: {
          orderBy: { createdAt: 'desc' },
          include: {
            event: { select: { id: true, title: true, startDate: true, executionStatus: true } },
            tasks: true,
          },
        },
      },
    });
    if (!user) throw new AppError('Volunteer user not found', 404, { code: 'USER_NOT_FOUND' });

    const ratings = user.volunteerAssignments
      .map((a) => a.performanceRating)
      .filter((r) => typeof r === 'number');

    return {
      volunteer: {
        id: toIdString(user.id),
        name: `${user.firstName} ${user.lastName}`,
        email: user.email,
        phoneNo: user.phoneNo,
        city: user.city,
        skills: user.volunteerProfile?.skills || null,
        experienceSummary: user.volunteerProfile?.experienceSummary || null,
        preferredSports: user.volunteerProfile?.preferredSports || [],
        availability: user.volunteerProfile?.availability || null,
        preferredShifts: user.volunteerProfile?.preferredShifts || null,
        emergencyContactName: user.volunteerProfile?.emergencyContactName || null,
        emergencyContactPhone: user.volunteerProfile?.emergencyContactPhone || null,
      },
      summary: {
        totalEvents: user.volunteerAssignments.length,
        completedEvents: user.volunteerAssignments.filter((a) => a.status === 'Completed').length,
        checkedInShifts: user.volunteerAssignments.filter((a) => Boolean(a.checkedInAt)).length,
        averageRating:
          ratings.length > 0
            ? Number((ratings.reduce((acc, r) => acc + r, 0) / ratings.length).toFixed(1))
            : null,
      },
      assignments: user.volunteerAssignments.map(serializeAssignment),
    };
  },

  async createTask(organizerId, eventId, assignmentId, payload, { ipAddress } = {}) {
    const assignment = await prisma.volunteerAssignment.findFirst({
      where: {
        id: BigInt(assignmentId),
        eventId: BigInt(eventId),
        event: { organizerId: BigInt(organizerId), deletedAt: null },
      },
    });
    if (!assignment) {
      throw new AppError('Volunteer assignment not found for your event', 404, {
        code: 'ASSIGNMENT_NOT_FOUND',
      });
    }

    const created = await prisma.volunteerTask.create({
      data: {
        assignmentId: assignment.id,
        eventId: assignment.eventId,
        assignedById: BigInt(organizerId),
        title: payload.title,
        category: payload.category || null,
        description: payload.description || null,
        location: payload.location || null,
        dueTime: payload.dueTime || null,
        status: 'Assigned',
      },
    });

    await recordAuditLog({
      actorId: organizerId,
      action: 'ORGANIZER_CREATED_VOLUNTEER_TASK',
      entityType: 'VolunteerTask',
      entityId: created.id,
      details: { eventId, assignmentId, title: created.title },
      ipAddress,
    });

    await notificationService
      .dispatch({
        userId: assignment.volunteerId,
        eventId: assignment.eventId,
        actorId: organizerId,
        triggerType: 'VolunteerTaskChanged',
        title: `New Task Assigned: ${created.title}`,
        message: `${created.location ? `Location: ${created.location}. ` : ''}${created.dueTime ? `Due: ${created.dueTime}.` : ''}`.trim() || 'Check your Volunteer Dashboard for task details.',
        linkUrl: '/volunteer',
      })
      .catch(() => null);

    return serializeTask(created);
  },

  async updateOrReassignTask(organizerId, eventId, taskId, payload, { ipAddress } = {}) {
    const existing = await prisma.volunteerTask.findFirst({
      where: {
        id: BigInt(taskId),
        eventId: BigInt(eventId),
        event: { organizerId: BigInt(organizerId), deletedAt: null },
      },
    });
    if (!existing) {
      throw new AppError('Volunteer task not found for your event', 404, {
        code: 'TASK_NOT_FOUND',
      });
    }

    if (
      payload.reassignToAssignmentId &&
      BigInt(payload.reassignToAssignmentId) !== existing.assignmentId
    ) {
      const targetAssign = await prisma.volunteerAssignment.findFirst({
        where: {
          id: BigInt(payload.reassignToAssignmentId),
          eventId: BigInt(eventId),
        },
      });
      if (!targetAssign) {
        throw new AppError('Target volunteer assignment not found in this event', 404, {
          code: 'ASSIGNMENT_NOT_FOUND',
        });
      }

      const reassigned = await prisma.$transaction(async (tx) => {
        await tx.volunteerTask.update({
          where: { id: existing.id },
          data: {
            status: 'Reassigned',
            remarks: payload.remarks || 'Reassigned to another volunteer.',
          },
        });
        return tx.volunteerTask.create({
          data: {
            assignmentId: targetAssign.id,
            eventId: existing.eventId,
            assignedById: BigInt(organizerId),
            title: payload.title || existing.title,
            category: payload.category ?? existing.category,
            description: payload.description ?? existing.description,
            location: payload.location ?? existing.location,
            dueTime: payload.dueTime ?? existing.dueTime,
            status: 'Assigned',
            remarks: payload.remarks || 'Task transferred cleanly.',
          },
        });
      });

      await recordAuditLog({
        actorId: organizerId,
        action: 'ORGANIZER_REASSIGNED_VOLUNTEER_TASK',
        entityType: 'VolunteerTask',
        entityId: reassigned.id,
        details: { previousTaskId: toIdString(existing.id), newAssignmentId: toIdString(targetAssign.id) },
        ipAddress,
      });

      return serializeTask(reassigned);
    }

    const updated = await prisma.volunteerTask.update({
      where: { id: existing.id },
      data: {
        ...(payload.status !== undefined ? { status: payload.status } : {}),
        ...(payload.title !== undefined ? { title: payload.title } : {}),
        ...(payload.category !== undefined ? { category: payload.category } : {}),
        ...(payload.description !== undefined ? { description: payload.description } : {}),
        ...(payload.location !== undefined ? { location: payload.location } : {}),
        ...(payload.dueTime !== undefined ? { dueTime: payload.dueTime } : {}),
        ...(payload.remarks !== undefined ? { remarks: payload.remarks } : {}),
      },
    });

    await recordAuditLog({
      actorId: organizerId,
      action: 'ORGANIZER_UPDATED_VOLUNTEER_TASK',
      entityType: 'VolunteerTask',
      entityId: updated.id,
      details: payload,
      ipAddress,
    });

    return serializeTask(updated);
  },
};

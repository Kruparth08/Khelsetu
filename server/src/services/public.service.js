import { sendMail } from '../config/email.js';
import env from '../config/env.js';
import prisma from '../config/prisma.js';
import { publicRepository } from '../repositories/public.repository.js';
import AppError from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { generateOpaqueToken, toIdString } from '../utils/crypto.js';
import { computeTournamentPointsTable, serializeMatch } from './operations.service.js';
import { notificationService } from './notification.service.js';

function computeRegistrationState(event) {
  const now = new Date();
  const remainingSlots = Math.max(0, Number(event.maxCapacity) - Number(event.registeredCount));
  if (event.executionStatus === 'Completed' || event.executionStatus === 'Cancelled') {
    return { registrationStatus: event.executionStatus, remainingSlots: 0 };
  }
  if (now < new Date(event.regOpenDate)) {
    return { registrationStatus: 'Opening Soon', remainingSlots };
  }
  if (now > new Date(event.regCloseDate)) {
    return { registrationStatus: 'Closed', remainingSlots };
  }
  if (remainingSlots <= 0) {
    return { registrationStatus: 'Full', remainingSlots: 0 };
  }
  return { registrationStatus: 'Open', remainingSlots };
}

function serializePublicEvent(event, detailed = false) {
  const { registrationStatus, remainingSlots } = computeRegistrationState(event);
  const fee = Number(event.registrationFee || 0);
  const charge = Number(event.platformCharge || 0);

  const organizerName =
    event.organizer?.organizerProfile?.organizationName ||
    `${event.organizer?.firstName || ''} ${event.organizer?.lastName || ''}`.trim() ||
    'Verified Organizer';

  const base = {
    id: toIdString(event.id),
    title: event.title,
    slug: event.slug,
    shortSummary: event.shortSummary,
    description: event.description,
    bannerUrl: event.bannerUrl,
    eventType: event.eventType,
    participationType: event.participationType,
    teamSize: event.teamSize ?? null,
    minTeamSize: event.minTeamSize ?? null,
    maxTeamSize: event.maxTeamSize ?? null,
    eligibility: event.eligibility,
    ageGroup: event.ageGroup,
    participationCategory: event.participationCategory,
    startDate: event.startDate,
    endDate: event.endDate,
    regOpenDate: event.regOpenDate,
    regCloseDate: event.regCloseDate,
    isFree: event.isFree,
    registrationFee: fee,
    platformCharge: charge,
    totalFee: fee + charge,
    currency: event.currency,
    maxCapacity: event.maxCapacity,
    registeredCount: event.registeredCount,
    remainingSlots,
    registrationStatus,
    waitlistEnabled: Boolean(event.waitlistEnabled),
    executionStatus: event.executionStatus,
    isFeatured: event.isFeatured,
    publishedAt: event.publishedAt,
    category: event.category
      ? { id: toIdString(event.category.id), name: event.category.name }
      : null,
    subcategory: event.subcategory
      ? { id: toIdString(event.subcategory.id), name: event.subcategory.name }
      : null,
    venue: event.venue
      ? {
          id: toIdString(event.venue.id),
          name: event.venue.name,
          addressLine: event.venue.addressLine,
          city: event.venue.city,
          state: event.venue.state,
          postalCode: event.venue.postalCode,
          mapLink: event.venue.mapLink,
          ...(detailed
            ? {
                facilities: event.venue.facilities,
                accessibilityInfo: event.venue.accessibilityInfo,
                contactPerson: event.venue.contactPerson,
                contactPhone: event.venue.contactPhone,
                capacity: event.venue.capacity,
                courtIdentifiers: event.venue.courtIdentifiers || [],
                bookingStatus: event.venue.bookingStatus || 'Available',
                imageUrls: event.venue.imageUrls || [],
                instructions: event.venue.instructions,
              }
            : {}),
        }
      : null,
    organizer: {
      name: organizerName,
      organizationType: event.organizer?.organizerProfile?.organizationType || null,
      website: event.organizer?.organizerProfile?.website || null,
      contactRoute: `/contact?eventId=${toIdString(event.id)}`,
    },
  };

  if (!detailed) return base;

  return {
    ...base,
    rules: event.rules,
    requiredDocuments: event.requiredDocuments,
    facilitiesInfo: event.facilitiesInfo || event.venue?.facilities || null,
    accessibilityInfo: event.accessibilityInfo || event.venue?.accessibilityInfo || null,
    cancellationPolicy: event.cancellationPolicy,
    schedules: (event.schedules || []).map((s) => ({
      id: toIdString(s.id),
      title: s.title,
      sessionType: s.sessionType,
      status: s.status,
      description: s.description,
      sessionDate: s.sessionDate,
      startTime: s.startTime,
      endTime: s.endTime,
      venueArea: s.venueArea,
      officialName: s.officialName,
    })),
    tournament:
      (event.tournamentRounds || []).length > 0
        ? {
            format: event.tournamentFormat,
            rounds: event.tournamentRounds.map((r) => ({
              id: toIdString(r.id),
              name: r.name,
              roundNumber: r.roundNumber,
              format: r.format,
              groupName: r.groupName,
              matches: (r.matches || []).map(serializeMatch),
            })),
            pointsTable: computeTournamentPointsTable(
              (event.tournamentMatches || []).map(serializeMatch)
            ),
          }
        : null,
    registrationFields: (event.registrationFields || []).map((rf) => ({
      id: toIdString(rf.id),
      label: rf.label,
      fieldKey: rf.fieldKey,
      fieldType: rf.fieldType,
      options: rf.options,
      isRequired: rf.isRequired,
    })),
    sponsors: (event.eventSponsors || []).map((es) => ({
      id: toIdString(es.sponsor.id),
      name: es.sponsor.name,
      slug: es.sponsor.slug,
      logoUrl: es.sponsor.logoUrl,
      website: es.sponsor.website,
      tier: es.tier || es.sponsor.tier,
    })),
    gallery: (event.galleryMedia || []).map((m) => ({
      id: toIdString(m.id),
      title: m.title,
      caption: m.caption,
      imageUrl: m.imageUrl,
      tags: m.tags,
    })),
    faqs: (event.faqs || []).map((f) => ({
      id: toIdString(f.id),
      category: f.category,
      question: f.question,
      answer: f.answer,
    })),
  };
}

function serializeCategory(cat) {
  return {
    id: toIdString(cat.id),
    name: cat.name,
    description: cat.description,
    imageUrl: cat.imageUrl,
    eventCount: cat._count?.events || 0,
    subcategories: (cat.subcategories || []).map((s) => ({
      id: toIdString(s.id),
      name: s.name,
      description: s.description,
    })),
  };
}

function serializeBlog(post, includeContent = false) {
  return {
    id: toIdString(post.id),
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    ...(includeContent ? { content: post.content } : {}),
    featuredImageUrl: post.featuredImageUrl,
    tags: post.tags,
    publishedAt: post.publishedAt,
    authorName: post.author
      ? `${post.author.firstName} ${post.author.lastName}`.trim()
      : 'KhelSetu Editorial',
  };
}

export const publicService = {
  async getHomepageData() {
    const [
      stats,
      categories,
      featuredResult,
      pastResult,
      galleryResult,
      sponsors,
      blogsResult,
      feedbacks,
    ] = await Promise.all([
      publicRepository.getHomepageAggregates(),
      publicRepository.getCategoriesWithSubcategories(),
      publicRepository.findPublishedEvents({
        page: 1,
        limit: 4,
        executionStatus: 'Upcoming',
        sort: 'upcoming',
      }),
      publicRepository.findPublishedEvents({
        page: 1,
        limit: 3,
        executionStatus: 'Completed',
        sort: 'recent',
      }),
      publicRepository.findGallery({}),
      publicRepository.findSponsors(),
      publicRepository.findPublishedBlogs({ page: 1, limit: 3 }),
      publicRepository.findPublicFeedbacks(6),
    ]);

    return {
      stats,
      categories: categories.map(serializeCategory),
      featuredEvents: featuredResult.items.map((e) => serializePublicEvent(e, false)),
      pastHighlights: pastResult.items.map((e) => serializePublicEvent(e, false)),
      galleryPreview: galleryResult.media.slice(0, 6).map((m) => ({
        id: toIdString(m.id),
        title: m.title,
        caption: m.caption,
        imageUrl: m.imageUrl,
        albumTitle: m.album?.title || null,
        eventSlug: m.event?.slug || null,
      })),
      sponsors: sponsors.map((sp) => ({
        id: toIdString(sp.id),
        name: sp.name,
        slug: sp.slug,
        logoUrl: sp.logoUrl,
        website: sp.website,
        tier: sp.tier,
        description: sp.description,
      })),
      latestBlogs: blogsResult.items.map((b) => serializeBlog(b, false)),
      testimonials: feedbacks.map((f) => ({
        id: toIdString(f.id),
        authorName: f.authorName,
        authorRoleLabel: f.authorRoleLabel,
        rating: f.rating,
        comment: f.comment,
        eventTitle: f.event?.title || null,
        eventSlug: f.event?.slug || null,
      })),
    };
  },

  async listCategories() {
    const cats = await publicRepository.getCategoriesWithSubcategories();
    return cats.map(serializeCategory);
  },

  async listEvents(query) {
    const [{ items, total }, facets] = await Promise.all([
      publicRepository.findPublishedEvents(query),
      publicRepository.getEventFilterFacets(),
    ]);

    return {
      events: items.map((e) => serializePublicEvent(e, false)),
      facets,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  },

  async getEventDetails(slugOrId) {
    const event = await publicRepository.findPublishedEventBySlugOrId(slugOrId);
    if (!event) {
      throw new AppError('Published event not found', 404, { code: 'EVENT_NOT_FOUND' });
    }
    return serializePublicEvent(event, true);
  },

  async listBlogs(query) {
    const { items, total } = await publicRepository.findPublishedBlogs(query);
    return {
      blogs: items.map((b) => serializeBlog(b, false)),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  },

  async getBlogBySlug(slug) {
    const post = await publicRepository.findPublishedBlogBySlug(slug);
    if (!post) {
      throw new AppError('Published blog article not found', 404, { code: 'BLOG_NOT_FOUND' });
    }
    return serializeBlog(post, true);
  },

  async listGallery(query) {
    const { albums, media } = await publicRepository.findGallery(query);
    return {
      albums: albums.map((a) => ({
        id: toIdString(a.id),
        title: a.title,
        slug: a.slug,
        description: a.description,
        coverImageUrl: a.coverImageUrl,
        mediaCount: a._count?.media || 0,
        event: a.event
          ? { id: toIdString(a.event.id), title: a.event.title, slug: a.event.slug }
          : null,
      })),
      media: media.map((m) => ({
        id: toIdString(m.id),
        title: m.title,
        caption: m.caption,
        imageUrl: m.imageUrl,
        tags: m.tags,
        album: m.album
          ? { id: toIdString(m.album.id), title: m.album.title, slug: m.album.slug }
          : null,
        event: m.event
          ? { id: toIdString(m.event.id), title: m.event.title, slug: m.event.slug }
          : null,
      })),
    };
  },

  async listSponsors() {
    const sponsors = await publicRepository.findSponsors();
    return sponsors.map((sp) => ({
      id: toIdString(sp.id),
      name: sp.name,
      slug: sp.slug,
      logoUrl: sp.logoUrl,
      website: sp.website,
      tier: sp.tier,
      description: sp.description,
      events: (sp.eventSponsors || []).map((es) => ({
        id: toIdString(es.event.id),
        title: es.event.title,
        slug: es.event.slug,
        startDate: es.event.startDate,
        tier: es.tier,
      })),
    }));
  },

  async listFaqs() {
    const faqs = await publicRepository.findPlatformFaqs();
    return faqs.map((f) => ({
      id: toIdString(f.id),
      category: f.category,
      question: f.question,
      answer: f.answer,
    }));
  },

  async submitContactInquiry(payload, { ipAddress } = {}) {
    let event = null;
    if (payload.eventId) {
      event = await publicRepository.findPublishedEventBySlugOrId(payload.eventId);
      if (!event) {
        throw new AppError('Referenced event was not found', 404, { code: 'EVENT_NOT_FOUND' });
      }
    }

    const assignedRole = payload.assignedRole === 'Organizer' && event ? 'Organizer' : 'Admin';
    const ticketCode = `KS-TKT-${generateOpaqueToken(3).toUpperCase()}`;

    const inquiry = await publicRepository.createContactInquiry({
      ticketCode,
      eventId: event ? event.id : null,
      assignedRole,
      name: payload.name,
      email: payload.email,
      phoneNo: payload.phoneNo || null,
      subject: payload.subject,
      message: payload.message,
      ipAddress: ipAddress || null,
    });

    if (assignedRole === 'Organizer' && event?.organizerId) {
      await notificationService
        .dispatch({
          userId: event.organizerId,
          eventId: event.id,
          triggerType: 'InquiryUpdate',
          title: `Event Inquiry [${ticketCode}]`,
          message: `${payload.name} (${payload.email}) asked: ${payload.subject}`,
          linkUrl: '/notifications',
        })
        .catch(() => null);
    } else {
      const admins = await prisma.user.findMany({
        where: { userRoles: { some: { role: { name: 'Admin' } } }, deletedAt: null },
        select: { id: true },
        take: 3,
      });
      await notificationService
        .dispatchMany(
          admins.map((a) => a.id),
          {
            eventId: event?.id || null,
            triggerType: 'InquiryUpdate',
            title: `Public Support Inquiry [${ticketCode}]`,
            message: `${payload.name} (${payload.email}): ${payload.subject}`,
            linkUrl: '/admin/settings',
          }
        )
        .catch(() => null);
    }

    await sendMail({
      to: env.EMAIL_FROM,
      subject: `[KhelSetu Inquiry ${ticketCode}] ${payload.subject}`,
      text: `Ticket: ${ticketCode}\nFrom: ${payload.name} (${payload.email})\nPhone: ${payload.phoneNo || 'N/A'}\n\n${payload.message}`,
      html: `<p><strong>Ticket:</strong> ${ticketCode}</p><p><strong>From:</strong> ${payload.name} (${payload.email})</p><p>${payload.message}</p>`,
    }).catch(() => null);

    await recordAuditLog({
      action: 'CONTACT_INQUIRY_SUBMITTED',
      entityType: 'ContactInquiry',
      entityId: inquiry.id,
      details: { ticketCode, assignedRole, email: payload.email, eventId: toIdString(event?.id) },
      ipAddress,
    });

    return {
      id: toIdString(inquiry.id),
      ticketCode: inquiry.ticketCode,
      assignedRole: inquiry.assignedRole,
      status: inquiry.status,
      createdAt: inquiry.createdAt,
    };
  },
};

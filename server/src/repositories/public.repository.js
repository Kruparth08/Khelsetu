import prisma from '../config/prisma.js';

export const PUBLIC_EVENT_BASE_WHERE = {
  deletedAt: null,
  approvalStatus: 'Approved',
  publicationStatus: 'Published',
  executionStatus: { not: 'Cancelled' },
};

const PUBLIC_EVENT_LIST_INCLUDE = {
  category: { select: { id: true, name: true } },
  subcategory: { select: { id: true, name: true } },
  venue: {
    select: {
      id: true,
      name: true,
      addressLine: true,
      city: true,
      state: true,
      postalCode: true,
      mapLink: true,
    },
  },
  organizer: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      organizerProfile: {
        select: {
          organizationName: true,
          organizationType: true,
          website: true,
        },
      },
    },
  },
};

export const publicRepository = {
  async getCategoriesWithSubcategories() {
    return prisma.eventCategory.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        subcategories: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
        },
        _count: {
          select: {
            events: {
              where: PUBLIC_EVENT_BASE_WHERE,
            },
          },
        },
      },
    });
  },

  async getHomepageAggregates() {
    const [publishedEvents, upcomingEvents, categoriesCount, aggregateRegistrations, venues] =
      await Promise.all([
        prisma.event.count({ where: PUBLIC_EVENT_BASE_WHERE }),
        prisma.event.count({
          where: { ...PUBLIC_EVENT_BASE_WHERE, executionStatus: 'Upcoming' },
        }),
        prisma.eventCategory.count({ where: { isActive: true } }),
        prisma.event.aggregate({
          where: PUBLIC_EVENT_BASE_WHERE,
          _sum: { registeredCount: true },
        }),
        prisma.venue.findMany({
          where: { isActive: true },
          select: { city: true },
          distinct: ['city'],
        }),
      ]);

    return {
      publishedEvents,
      upcomingEvents,
      activeCategories: categoriesCount,
      totalParticipants: aggregateRegistrations._sum.registeredCount || 0,
      citiesCovered: venues.length,
    };
  },

  async findPublishedEvents({
    page = 1,
    limit = 9,
    search,
    categoryId,
    subcategoryId,
    city,
    dateFrom,
    dateTo,
    pricing,
    eventType,
    participationType,
    eligibility,
    executionStatus,
    featured,
    sort = 'upcoming',
  }) {
    const where = {
      ...PUBLIC_EVENT_BASE_WHERE,
      ...(categoryId ? { categoryId: BigInt(categoryId) } : {}),
      ...(subcategoryId ? { subcategoryId: BigInt(subcategoryId) } : {}),
      ...(pricing === 'free' ? { isFree: true } : pricing === 'paid' ? { isFree: false } : {}),
      ...(eventType ? { eventType: { equals: eventType, mode: 'insensitive' } } : {}),
      ...(participationType ? { participationType } : {}),
      ...(eligibility ? { eligibility: { contains: eligibility, mode: 'insensitive' } } : {}),
      ...(executionStatus && executionStatus !== 'all' ? { executionStatus } : {}),
      ...(featured ? { isFeatured: true } : {}),
      ...(city ? { venue: { city: { equals: city, mode: 'insensitive' } } } : {}),
      ...(dateFrom || dateTo
        ? {
            startDate: {
              ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
              ...(dateTo ? { lte: new Date(dateTo) } : {}),
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { shortSummary: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
              { eventType: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const orderBy =
      sort === 'recent'
        ? [{ publishedAt: 'desc' }, { createdAt: 'desc' }]
        : [{ startDate: 'asc' }];

    const [items, total] = await Promise.all([
      prisma.event.findMany({
        where,
        include: PUBLIC_EVENT_LIST_INCLUDE,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.event.count({ where }),
    ]);

    return { items, total };
  },

  async getEventFilterFacets() {
    const [events, venues] = await Promise.all([
      prisma.event.findMany({
        where: PUBLIC_EVENT_BASE_WHERE,
        select: { eventType: true },
        distinct: ['eventType'],
      }),
      prisma.venue.findMany({
        where: {
          isActive: true,
          events: { some: PUBLIC_EVENT_BASE_WHERE },
        },
        select: { city: true },
        distinct: ['city'],
        orderBy: { city: 'asc' },
      }),
    ]);

    return {
      cities: venues.map((v) => v.city),
      eventTypes: events.map((e) => e.eventType).filter(Boolean),
    };
  },

  async findPublishedEventBySlugOrId(slugOrId) {
    const isNumeric = /^\d+$/.test(String(slugOrId));
    return prisma.event.findFirst({
      where: {
        ...PUBLIC_EVENT_BASE_WHERE,
        ...(isNumeric ? { id: BigInt(slugOrId) } : { slug: String(slugOrId) }),
      },
      include: {
        ...PUBLIC_EVENT_LIST_INCLUDE,
        venue: true,
        schedules: {
          where: { isPublished: true },
          orderBy: [{ displayOrder: 'asc' }, { sessionDate: 'asc' }, { startTime: 'asc' }],
        },
        tournamentRounds: {
          orderBy: [{ roundNumber: 'asc' }, { id: 'asc' }],
          include: {
            matches: {
              orderBy: [{ matchNumber: 'asc' }],
            },
          },
        },
        tournamentMatches: {
          orderBy: [{ roundId: 'asc' }, { matchNumber: 'asc' }],
        },
        registrationFields: { orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }] },
        eventSponsors: {
          where: { sponsor: { isActive: true } },
          orderBy: { displayPosition: 'asc' },
          include: { sponsor: true },
        },
        galleryMedia: {
          where: { isPublished: true, isArchived: false },
          orderBy: { displayOrder: 'asc' },
        },
        faqs: {
          where: { isPublished: true },
          orderBy: { displayOrder: 'asc' },
        },
      },
    });
  },

  async findPublishedBlogs({ page = 1, limit = 9, search, tag }) {
    const where = {
      status: 'Published',
      ...(tag ? { tags: { has: tag } } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { excerpt: { contains: search, mode: 'insensitive' } },
              { content: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.blogPost.findMany({
        where,
        include: {
          author: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.blogPost.count({ where }),
    ]);

    return { items, total };
  },

  async findPublishedBlogBySlug(slug) {
    return prisma.blogPost.findFirst({
      where: { slug: String(slug), status: 'Published' },
      include: {
        author: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });
  },

  async findGallery({ albumSlug, eventId }) {
    const [albums, media] = await Promise.all([
      prisma.galleryAlbum.findMany({
        where: {
          isPublished: true,
          ...(eventId ? { eventId: BigInt(eventId) } : {}),
        },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
        include: {
          event: { select: { id: true, title: true, slug: true } },
          _count: { select: { media: { where: { isPublished: true, isArchived: false } } } },
        },
      }),
      prisma.galleryMedia.findMany({
        where: {
          isPublished: true,
          isArchived: false,
          album: { isPublished: true, ...(albumSlug ? { slug: albumSlug } : {}) },
          ...(eventId ? { eventId: BigInt(eventId) } : {}),
        },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
        include: {
          album: { select: { id: true, title: true, slug: true } },
          event: { select: { id: true, title: true, slug: true } },
        },
      }),
    ]);

    return { albums, media };
  },

  async findSponsors() {
    return prisma.sponsor.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        eventSponsors: {
          where: { event: PUBLIC_EVENT_BASE_WHERE },
          include: {
            event: { select: { id: true, title: true, slug: true, startDate: true } },
          },
        },
      },
    });
  },

  async findPlatformFaqs() {
    return prisma.faq.findMany({
      where: { isPublished: true, eventId: null },
      orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }],
    });
  },

  async findPublicFeedbacks(limit = 6) {
    return prisma.feedback.findMany({
      where: { isPublic: true, isApproved: true },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        event: { select: { id: true, title: true, slug: true } },
      },
    });
  },

  async createContactInquiry(data) {
    return prisma.contactInquiry.create({ data });
  },
};

import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { toIdString } from '../utils/crypto.js';
import { saveUploadedImage } from '../utils/mediaStorage.js';

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function assertMediaSponsorAccess(actorId, actorRoles = [], eventId) {
  const event = await prisma.event.findFirst({
    where: { id: BigInt(eventId), deletedAt: null },
  });
  if (!event) throw new AppError('Event not found', 404, { code: 'EVENT_NOT_FOUND' });
  if (actorRoles.includes('Admin') || event.organizerId === BigInt(actorId)) {
    return { event, roleScope: actorRoles.includes('Admin') ? 'Admin' : 'Organizer' };
  }
  throw new AppError('You do not have permission to manage sponsors or gallery for this event', 403, {
    code: 'FORBIDDEN',
  });
}

export const mediaSponsorService = {
  // === 12.1 & 12.2 CONSOLIDATED EVENT SPONSOR + GALLERY WORKSPACE ===
  async getEventMediaAndSponsorWorkspace(actorId, actorRoles, eventId) {
    const { event } = await assertMediaSponsorAccess(actorId, actorRoles, eventId);

    const [allSponsors, eventSponsors, albums, media] = await Promise.all([
      prisma.sponsor.findMany({
        where: { isActive: true },
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      }),
      prisma.eventSponsor.findMany({
        where: { eventId: event.id },
        orderBy: [{ displayPosition: 'asc' }, { id: 'asc' }],
        include: { sponsor: true },
      }),
      prisma.galleryAlbum.findMany({
        where: { eventId: event.id },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
        include: { _count: { select: { media: true } } },
      }),
      prisma.galleryMedia.findMany({
        where: { eventId: event.id },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
        include: { album: { select: { id: true, title: true } } },
      }),
    ]);

    return {
      event: { id: toIdString(event.id), title: event.title },
      availableSponsors: allSponsors.map((s) => ({
        id: toIdString(s.id),
        name: s.name,
        tier: s.tier,
        logoUrl: s.logoUrl,
        website: s.website,
        contactName: s.contactName,
        contactEmail: s.contactEmail,
        contactPhone: s.contactPhone,
      })),
      eventSponsors: eventSponsors.map((es) => ({
        id: toIdString(es.id),
        sponsorId: toIdString(es.sponsorId),
        name: es.sponsor.name,
        logoUrl: es.sponsor.logoUrl,
        website: es.sponsor.website,
        tier: es.tier,
        amount: es.amount !== null ? Number(es.amount) : null,
        agreementUrl: es.agreementUrl,
        notes: es.notes,
        displayPosition: es.displayPosition,
        contactName: es.sponsor.contactName,
        contactEmail: es.sponsor.contactEmail,
        contactPhone: es.sponsor.contactPhone,
      })),
      albums: albums.map((a) => ({
        id: toIdString(a.id),
        title: a.title,
        slug: a.slug,
        description: a.description,
        coverImageUrl: a.coverImageUrl,
        isPublished: a.isPublished,
        displayOrder: a.displayOrder,
        mediaCount: a._count.media,
      })),
      media: media.map((m) => ({
        id: toIdString(m.id),
        albumId: toIdString(m.albumId),
        albumTitle: m.album?.title || null,
        title: m.title,
        caption: m.caption,
        imageUrl: m.imageUrl,
        tags: m.tags,
        displayOrder: m.displayOrder,
        isPublished: m.isPublished,
        isBanner: m.isBanner,
        isArchived: m.isArchived,
        archivedAt: m.archivedAt,
        participantConsentConfirmed: m.participantConsentConfirmed,
        createdAt: m.createdAt,
      })),
    };
  },

  async linkEventSponsor(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const { event } = await assertMediaSponsorAccess(actorId, actorRoles, eventId);
    const saved = await prisma.eventSponsor.upsert({
      where: {
        eventId_sponsorId: { eventId: event.id, sponsorId: BigInt(payload.sponsorId) },
      },
      update: {
        tier: payload.tier,
        amount: payload.amount ?? null,
        agreementUrl: payload.agreementUrl || null,
        displayPosition: payload.displayPosition ?? 0,
        notes: payload.notes || null,
      },
      create: {
        eventId: event.id,
        sponsorId: BigInt(payload.sponsorId),
        tier: payload.tier,
        amount: payload.amount ?? null,
        agreementUrl: payload.agreementUrl || null,
        displayPosition: payload.displayPosition ?? 0,
        notes: payload.notes || null,
      },
      include: { sponsor: true },
    });

    await recordAuditLog({
      actorId,
      action: 'EVENT_SPONSOR_UPDATED',
      entityType: 'EventSponsor',
      entityId: saved.id,
      details: { eventId, sponsorId: payload.sponsorId, displayPosition: saved.displayPosition },
      ipAddress,
    });

    return {
      id: toIdString(saved.id),
      eventId: toIdString(saved.eventId),
      sponsorId: toIdString(saved.sponsorId),
      name: saved.sponsor.name,
      tier: saved.tier,
      amount: saved.amount !== null ? Number(saved.amount) : null,
      agreementUrl: saved.agreementUrl,
      displayPosition: saved.displayPosition,
      notes: saved.notes,
    };
  },

  async getSponsorHistory(sponsorId) {
    const sponsor = await prisma.sponsor.findUnique({
      where: { id: BigInt(sponsorId) },
      include: {
        eventSponsors: {
          orderBy: { createdAt: 'desc' },
          include: {
            event: { select: { id: true, title: true, slug: true, startDate: true, executionStatus: true } },
          },
        },
      },
    });
    if (!sponsor) throw new AppError('Sponsor not found', 404, { code: 'SPONSOR_NOT_FOUND' });

    const totalCommitted = sponsor.eventSponsors.reduce(
      (sum, es) => sum + Number(es.amount || 0),
      0
    );

    return {
      sponsor: {
        id: toIdString(sponsor.id),
        name: sponsor.name,
        tier: sponsor.tier,
        contactName: sponsor.contactName,
        contactEmail: sponsor.contactEmail,
        contactPhone: sponsor.contactPhone,
      },
      totalCommitted,
      eventsCount: sponsor.eventSponsors.length,
      sponsorships: sponsor.eventSponsors.map((es) => ({
        id: toIdString(es.id),
        tier: es.tier,
        amount: es.amount !== null ? Number(es.amount) : null,
        agreementUrl: es.agreementUrl,
        displayPosition: es.displayPosition,
        createdAt: es.createdAt,
        event: { ...es.event, id: toIdString(es.event.id) },
      })),
    };
  },

  async createEventAlbum(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const { event } = await assertMediaSponsorAccess(actorId, actorRoles, eventId);
    const slug = `${slugify(payload.title)}-${Date.now().toString().slice(-5)}`;
    const saved = await prisma.galleryAlbum.create({
      data: {
        eventId: event.id,
        title: payload.title,
        slug,
        description: payload.description || null,
        coverImageUrl: payload.coverImageUrl || null,
        isPublished: payload.isPublished ?? true,
        displayOrder: payload.displayOrder ?? 0,
      },
    });
    await recordAuditLog({
      actorId,
      action: 'GALLERY_ALBUM_CREATED',
      entityType: 'GalleryAlbum',
      entityId: saved.id,
      details: { eventId },
      ipAddress,
    });
    return { ...saved, id: toIdString(saved.id), eventId: toIdString(saved.eventId) };
  },

  async addEventMedia(actorId, actorRoles, eventId, payload, { ipAddress } = {}) {
    const { event } = await assertMediaSponsorAccess(actorId, actorRoles, eventId);
    const album = await prisma.galleryAlbum.findFirst({
      where: { id: BigInt(payload.albumId), eventId: event.id },
    });
    if (!album) {
      throw new AppError('Album not found for this event', 404, { code: 'ALBUM_NOT_FOUND' });
    }

    const saved = await prisma.$transaction(async (tx) => {
      const mediaRow = await tx.galleryMedia.create({
        data: {
          albumId: album.id,
          eventId: event.id,
          uploadedById: BigInt(actorId),
          title: payload.title || null,
          caption: payload.caption || null,
          imageUrl: payload.imageUrl,
          tags: payload.tags || [],
          displayOrder: payload.displayOrder ?? 0,
          isPublished: payload.isPublished ?? true,
          isBanner: Boolean(payload.isBanner),
          participantConsentConfirmed: Boolean(payload.participantConsentConfirmed),
        },
      });
      if (payload.setAsAlbumCover || !album.coverImageUrl) {
        await tx.galleryAlbum.update({
          where: { id: album.id },
          data: { coverImageUrl: payload.imageUrl },
        });
      }
      return mediaRow;
    });

    await recordAuditLog({
      actorId,
      action: 'GALLERY_MEDIA_ADDED',
      entityType: 'GalleryMedia',
      entityId: saved.id,
      details: { eventId, consent: saved.participantConsentConfirmed },
      ipAddress,
    });

    return {
      ...saved,
      id: toIdString(saved.id),
      albumId: toIdString(saved.albumId),
      eventId: toIdString(saved.eventId),
      uploadedById: toIdString(saved.uploadedById),
    };
  },

  async bulkUploadEventMedia(
    actorId,
    actorRoles,
    eventId,
    { albumId, files = [], participantConsentConfirmed, tags = [] },
    { ipAddress } = {}
  ) {
    const { event } = await assertMediaSponsorAccess(actorId, actorRoles, eventId);
    if (!participantConsentConfirmed) {
      throw new AppError('Confirm participant imagery consent before bulk upload', 400, {
        code: 'CONSENT_REQUIRED',
      });
    }
    if (!files || files.length === 0) {
      throw new AppError('Attach one or more image files to upload', 400, {
        code: 'FILES_REQUIRED',
      });
    }

    const album = await prisma.galleryAlbum.findFirst({
      where: { id: BigInt(albumId), eventId: event.id },
    });
    if (!album) {
      throw new AppError('Album not found for this event', 404, { code: 'ALBUM_NOT_FOUND' });
    }

    const uploadedAssets = [];
    for (let i = 0; i < files.length; i += 1) {
      const f = files[i];
      const savedAsset = await saveUploadedImage(f, {
        folder: `khelsetu/events/${toIdString(event.id)}/gallery`,
        prefix: `ev_${toIdString(event.id)}`,
      });
      const media = await prisma.galleryMedia.create({
        data: {
          albumId: album.id,
          eventId: event.id,
          uploadedById: BigInt(actorId),
          title: f.originalname.replace(/\.[^.]+$/, '').slice(0, 120),
          imageUrl: savedAsset.url,
          tags,
          displayOrder: i + 1,
          isPublished: true,
          participantConsentConfirmed: true,
        },
      });
      uploadedAssets.push({
        id: toIdString(media.id),
        title: media.title,
        imageUrl: media.imageUrl,
      });
    }

    if (!album.coverImageUrl && uploadedAssets[0]) {
      await prisma.galleryAlbum.update({
        where: { id: album.id },
        data: { coverImageUrl: uploadedAssets[0].imageUrl },
      });
    }

    await recordAuditLog({
      actorId,
      action: 'GALLERY_BULK_MEDIA_UPLOADED',
      entityType: 'GalleryAlbum',
      entityId: album.id,
      details: { count: uploadedAssets.length, eventId },
      ipAddress,
    });

    return { uploadedCount: uploadedAssets.length, media: uploadedAssets };
  },

  async updateEventMedia(actorId, actorRoles, eventId, mediaId, payload, { ipAddress } = {}) {
    const { event } = await assertMediaSponsorAccess(actorId, actorRoles, eventId);
    const existing = await prisma.galleryMedia.findFirst({
      where: { id: BigInt(mediaId), eventId: event.id },
    });
    if (!existing) throw new AppError('Gallery media item not found', 404, { code: 'NOT_FOUND' });

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.galleryMedia.update({
        where: { id: existing.id },
        data: {
          ...(payload.title !== undefined ? { title: payload.title } : {}),
          ...(payload.caption !== undefined ? { caption: payload.caption } : {}),
          ...(payload.tags !== undefined ? { tags: payload.tags } : {}),
          ...(payload.displayOrder !== undefined ? { displayOrder: payload.displayOrder } : {}),
          ...(payload.isPublished !== undefined ? { isPublished: payload.isPublished } : {}),
          ...(payload.isBanner !== undefined ? { isBanner: payload.isBanner } : {}),
          ...(payload.participantConsentConfirmed !== undefined
            ? { participantConsentConfirmed: payload.participantConsentConfirmed }
            : {}),
          ...(payload.isArchived !== undefined
            ? {
                isArchived: payload.isArchived,
                isPublished: payload.isArchived ? false : existing.isPublished,
                archivedAt: payload.isArchived ? new Date() : null,
              }
            : {}),
        },
      });
      if (payload.setAsAlbumCover) {
        await tx.galleryAlbum.update({
          where: { id: existing.albumId },
          data: { coverImageUrl: row.imageUrl },
        });
      }
      return row;
    });

    await recordAuditLog({
      actorId,
      action: payload.isArchived ? 'GALLERY_MEDIA_ARCHIVED' : 'GALLERY_MEDIA_UPDATED',
      entityType: 'GalleryMedia',
      entityId: updated.id,
      details: payload,
      ipAddress,
    });

    return {
      ...updated,
      id: toIdString(updated.id),
      albumId: toIdString(updated.albumId),
      eventId: toIdString(updated.eventId),
      uploadedById: toIdString(updated.uploadedById),
    };
  },

  async deleteEventMedia(actorId, actorRoles, eventId, mediaId, { ipAddress } = {}) {
    const { event } = await assertMediaSponsorAccess(actorId, actorRoles, eventId);
    const existing = await prisma.galleryMedia.findFirst({
      where: { id: BigInt(mediaId), eventId: event.id },
    });
    if (!existing) throw new AppError('Gallery media item not found', 404, { code: 'NOT_FOUND' });

    if (!existing.isArchived && existing.isPublished) {
      throw new AppError(
        'Unpublish or archive this photo under media retention policy before permanent deletion',
        400,
        { code: 'ARCHIVE_BEFORE_DELETE_REQUIRED' }
      );
    }

    await prisma.galleryMedia.delete({ where: { id: existing.id } });
    await recordAuditLog({
      actorId,
      action: 'GALLERY_MEDIA_DELETED',
      entityType: 'GalleryMedia',
      entityId: existing.id,
      details: { eventId },
      ipAddress,
    });
    return { deletedId: toIdString(existing.id) };
  },
};

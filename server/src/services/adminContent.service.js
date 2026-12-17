import { isCloudinaryConfigured } from '../config/cloudinary.js';
import { isEmailConfigured } from '../config/email.js';
import { isPaymentGatewayConfigured } from '../config/payment.js';
import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { recordAuditLog } from '../utils/audit.js';
import { toIdString } from '../utils/crypto.js';
import { saveUploadedImage } from '../utils/mediaStorage.js';

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
}

export const adminContentService = {
  // --- 4.5 Sponsors ---
  async listSponsors() {
    const items = await prisma.sponsor.findMany({
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
      include: {
        eventSponsors: {
          include: { event: { select: { id: true, title: true } } },
        },
      },
    });
    return items.map((s) => ({
      id: toIdString(s.id),
      name: s.name,
      slug: s.slug,
      logoUrl: s.logoUrl,
      website: s.website,
      tier: s.tier,
      contactName: s.contactName,
      contactEmail: s.contactEmail,
      contactPhone: s.contactPhone,
      description: s.description,
      displayOrder: s.displayOrder,
      isActive: s.isActive,
      events: s.eventSponsors.map((es) => ({
        id: toIdString(es.id),
        eventId: toIdString(es.event.id),
        eventTitle: es.event.title,
        tier: es.tier,
        amount: es.amount ? Number(es.amount) : null,
      })),
    }));
  },

  async createSponsor(actorId, payload, { ipAddress } = {}) {
    const slug = payload.slug || `${slugify(payload.name)}-${Date.now().toString().slice(-4)}`;
    const saved = await prisma.sponsor.create({
      data: {
        ...payload,
        slug,
        website: payload.website || null,
        contactEmail: payload.contactEmail || null,
      },
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_CREATED_SPONSOR',
      entityType: 'Sponsor',
      entityId: saved.id,
      details: { name: saved.name },
      ipAddress,
    });
    return { ...saved, id: toIdString(saved.id) };
  },

  async updateSponsor(actorId, sponsorId, payload, { ipAddress } = {}) {
    const saved = await prisma.sponsor.update({
      where: { id: BigInt(sponsorId) },
      data: {
        ...payload,
        website: payload.website || null,
        contactEmail: payload.contactEmail || null,
      },
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_UPDATED_SPONSOR',
      entityType: 'Sponsor',
      entityId: saved.id,
      ipAddress,
    });
    return { ...saved, id: toIdString(saved.id) };
  },

  async uploadSponsorLogo(actorId, sponsorId, file, { ipAddress } = {}) {
    const { url } = await saveUploadedImage(file, {
      folder: 'sponsors',
      prefix: `sponsor_${sponsorId}`,
    });
    const saved = await prisma.sponsor.update({
      where: { id: BigInt(sponsorId) },
      data: { logoUrl: url },
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_UPLOADED_SPONSOR_LOGO',
      entityType: 'Sponsor',
      entityId: saved.id,
      ipAddress,
    });
    return { ...saved, id: toIdString(saved.id) };
  },

  async assignSponsorToEvent(actorId, eventId, payload, { ipAddress } = {}) {
    const evId = BigInt(eventId);
    const spId = BigInt(payload.sponsorId);
    const saved = await prisma.eventSponsor.upsert({
      where: { eventId_sponsorId: { eventId: evId, sponsorId: spId } },
      update: {
        tier: payload.tier,
        amount: payload.amount ?? null,
        ...(payload.agreementUrl !== undefined ? { agreementUrl: payload.agreementUrl || null } : {}),
        displayPosition: payload.displayPosition,
        ...(payload.notes !== undefined ? { notes: payload.notes || null } : {}),
      },
      create: {
        eventId: evId,
        sponsorId: spId,
        tier: payload.tier,
        amount: payload.amount ?? null,
        agreementUrl: payload.agreementUrl || null,
        displayPosition: payload.displayPosition,
        notes: payload.notes || null,
      },
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_ASSIGNED_EVENT_SPONSOR',
      entityType: 'EventSponsor',
      entityId: saved.id,
      details: { eventId, sponsorId: payload.sponsorId, amount: payload.amount },
      ipAddress,
    });
    return {
      id: toIdString(saved.id),
      eventId: toIdString(saved.eventId),
      sponsorId: toIdString(saved.sponsorId),
      tier: saved.tier,
      amount: saved.amount ? Number(saved.amount) : null,
    };
  },

  // --- 4.5 Gallery ---
  async listGalleryAdmin() {
    const [albums, media] = await Promise.all([
      prisma.galleryAlbum.findMany({
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
        include: {
          event: { select: { id: true, title: true } },
          _count: { select: { media: true } },
        },
      }),
      prisma.galleryMedia.findMany({
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
        include: { album: { select: { id: true, title: true } } },
      }),
    ]);

    return {
      albums: albums.map((a) => ({
        id: toIdString(a.id),
        title: a.title,
        slug: a.slug,
        description: a.description,
        coverImageUrl: a.coverImageUrl,
        isPublished: a.isPublished,
        displayOrder: a.displayOrder,
        mediaCount: a._count.media,
        event: a.event ? { id: toIdString(a.event.id), title: a.event.title } : null,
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
      })),
    };
  },

  async createAlbum(actorId, payload, { ipAddress } = {}) {
    const slug = payload.slug || `${slugify(payload.title)}-${Date.now().toString().slice(-4)}`;
    const saved = await prisma.galleryAlbum.create({
      data: {
        title: payload.title,
        slug,
        eventId: payload.eventId ? BigInt(payload.eventId) : null,
        description: payload.description || null,
        coverImageUrl: payload.coverImageUrl || null,
        isPublished: payload.isPublished,
        displayOrder: payload.displayOrder,
      },
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_CREATED_GALLERY_ALBUM',
      entityType: 'GalleryAlbum',
      entityId: saved.id,
      ipAddress,
    });
    return { ...saved, id: toIdString(saved.id), eventId: toIdString(saved.eventId) };
  },

  async createGalleryMedia(actorId, payload, { ipAddress } = {}) {
    const saved = await prisma.galleryMedia.create({
      data: {
        albumId: BigInt(payload.albumId),
        eventId: payload.eventId ? BigInt(payload.eventId) : null,
        title: payload.title || null,
        caption: payload.caption || null,
        imageUrl: payload.imageUrl,
        tags: payload.tags,
        displayOrder: payload.displayOrder,
        isPublished: payload.isPublished,
      },
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_ADDED_GALLERY_MEDIA',
      entityType: 'GalleryMedia',
      entityId: saved.id,
      ipAddress,
    });
    return {
      ...saved,
      id: toIdString(saved.id),
      albumId: toIdString(saved.albumId),
      eventId: toIdString(saved.eventId),
    };
  },

  async uploadImageAsset(actorId, file, folder = 'gallery', { ipAddress } = {}) {
    const result = await saveUploadedImage(file, { folder, prefix: folder });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_UPLOADED_MEDIA_FILE',
      entityType: 'MediaAsset',
      details: { folder, storage: result.storage },
      ipAddress,
    });
    return result;
  },

  async toggleGalleryMediaPublish(actorId, mediaId, isPublished, { ipAddress } = {}) {
    const saved = await prisma.galleryMedia.update({
      where: { id: BigInt(mediaId) },
      data: { isPublished },
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_UPDATED_GALLERY_MEDIA',
      entityType: 'GalleryMedia',
      entityId: saved.id,
      details: { isPublished },
      ipAddress,
    });
    return { ...saved, id: toIdString(saved.id), albumId: toIdString(saved.albumId) };
  },

  // --- 4.5 Blogs ---
  async listBlogsAdmin() {
    const posts = await prisma.blogPost.findMany({
      orderBy: [{ updatedAt: 'desc' }],
      include: { author: { select: { id: true, firstName: true, lastName: true } } },
    });
    return posts.map((p) => ({
      id: toIdString(p.id),
      title: p.title,
      slug: p.slug,
      excerpt: p.excerpt,
      content: p.content,
      featuredImageUrl: p.featuredImageUrl,
      tags: p.tags,
      status: p.status,
      publishedAt: p.publishedAt,
      authorName: p.author ? `${p.author.firstName} ${p.author.lastName}` : 'Admin',
      updatedAt: p.updatedAt,
    }));
  },

  async createBlog(actorId, payload, { ipAddress } = {}) {
    const slug = payload.slug || `${slugify(payload.title)}-${Date.now().toString().slice(-4)}`;
    const saved = await prisma.blogPost.create({
      data: {
        authorId: BigInt(actorId),
        title: payload.title,
        slug,
        excerpt: payload.excerpt || null,
        content: payload.content,
        featuredImageUrl: payload.featuredImageUrl || null,
        tags: payload.tags,
        status: payload.status,
        publishedAt: payload.status === 'Published' ? new Date() : null,
      },
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_CREATED_BLOG',
      entityType: 'BlogPost',
      entityId: saved.id,
      details: { status: saved.status },
      ipAddress,
    });
    return { ...saved, id: toIdString(saved.id), authorId: toIdString(saved.authorId) };
  },

  async updateBlog(actorId, blogId, payload, { ipAddress } = {}) {
    const id = BigInt(blogId);
    const existing = await prisma.blogPost.findUnique({ where: { id } });
    if (!existing) throw new AppError('Blog post not found', 404, { code: 'BLOG_NOT_FOUND' });

    const saved = await prisma.blogPost.update({
      where: { id },
      data: {
        title: payload.title,
        slug: payload.slug || existing.slug,
        excerpt: payload.excerpt || null,
        content: payload.content,
        featuredImageUrl: payload.featuredImageUrl || null,
        tags: payload.tags,
        status: payload.status,
        publishedAt:
          payload.status === 'Published'
            ? existing.publishedAt || new Date()
            : existing.publishedAt,
      },
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_UPDATED_BLOG',
      entityType: 'BlogPost',
      entityId: saved.id,
      details: { status: saved.status },
      ipAddress,
    });
    return { ...saved, id: toIdString(saved.id), authorId: toIdString(saved.authorId) };
  },

  // --- 4.6 Feedback Moderation, Inquiries & Settings ---
  async listFeedbacks({ status }) {
    const where =
      status === 'pending'
        ? { isApproved: false, isHidden: false }
        : status === 'approved'
          ? { isApproved: true, isHidden: false }
          : status === 'hidden'
            ? { isHidden: true }
            : {};
    const items = await prisma.feedback.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        event: { select: { id: true, title: true } },
        repliedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    return items.map((f) => ({
      id: toIdString(f.id),
      authorName: f.authorName,
      authorRoleLabel: f.authorRoleLabel,
      rating: f.rating,
      comment: f.comment,
      isPublic: f.isPublic,
      isApproved: f.isApproved,
      isHidden: f.isHidden,
      adminReply: f.adminReply,
      repliedAt: f.repliedAt,
      repliedBy: f.repliedBy ? `${f.repliedBy.firstName} ${f.repliedBy.lastName}` : null,
      event: f.event ? { id: toIdString(f.event.id), title: f.event.title } : null,
      createdAt: f.createdAt,
    }));
  },

  async moderateFeedback(actorId, feedbackId, payload, { ipAddress } = {}) {
    const saved = await prisma.feedback.update({
      where: { id: BigInt(feedbackId) },
      data: {
        ...(payload.isApproved !== undefined ? { isApproved: payload.isApproved } : {}),
        ...(payload.isPublic !== undefined ? { isPublic: payload.isPublic } : {}),
        ...(payload.isHidden !== undefined ? { isHidden: payload.isHidden } : {}),
        ...(payload.adminReply !== undefined
          ? {
              adminReply: payload.adminReply || null,
              repliedById: payload.adminReply ? BigInt(actorId) : null,
              repliedAt: payload.adminReply ? new Date() : null,
            }
          : {}),
      },
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_MODERATED_FEEDBACK',
      entityType: 'Feedback',
      entityId: saved.id,
      details: payload,
      ipAddress,
    });
    return { ...saved, id: toIdString(saved.id), eventId: toIdString(saved.eventId) };
  },

  async listInquiries() {
    const items = await prisma.contactInquiry.findMany({
      orderBy: { createdAt: 'desc' },
      include: { event: { select: { id: true, title: true } } },
      take: 100,
    });
    return items.map((i) => ({
      id: toIdString(i.id),
      name: i.name,
      email: i.email,
      phoneNo: i.phoneNo,
      subject: i.subject,
      message: i.message,
      status: i.status,
      event: i.event ? { id: toIdString(i.event.id), title: i.event.title } : null,
      createdAt: i.createdAt,
    }));
  },

  async updateInquiryStatus(actorId, inquiryId, status, { ipAddress } = {}) {
    const saved = await prisma.contactInquiry.update({
      where: { id: BigInt(inquiryId) },
      data: { status },
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_UPDATED_INQUIRY_STATUS',
      entityType: 'ContactInquiry',
      entityId: saved.id,
      details: { status },
      ipAddress,
    });
    return { ...saved, id: toIdString(saved.id) };
  },

  async getPlatformSettingsBundle() {
    const [settingsRow, certificateTemplates, notificationTemplates] = await Promise.all([
      prisma.platformSetting.upsert({
        where: { key: 'default' },
        update: {},
        create: { key: 'default' },
      }),
      prisma.certificateTemplate.findMany({ orderBy: { id: 'asc' } }),
      prisma.notificationTemplate.findMany({ orderBy: { id: 'asc' } }),
    ]);

    return {
      settings: {
        id: toIdString(settingsRow.id),
        platformName: settingsRow.platformName,
        tagline: settingsRow.tagline,
        logoUrl: settingsRow.logoUrl,
        supportEmail: settingsRow.supportEmail,
        supportPhone: settingsRow.supportPhone,
        address: settingsRow.address,
        emailSenderName: settingsRow.emailSenderName,
        emailSenderAddress: settingsRow.emailSenderAddress,
        paymentGatewayMode: settingsRow.paymentGatewayMode,
        defaultPlatformFeePercent: Number(settingsRow.defaultPlatformFeePercent),
      },
      integrations: {
        cloudinaryConfigured: isCloudinaryConfigured(),
        emailConfigured: isEmailConfigured(),
        razorpayConfigured: isPaymentGatewayConfigured(),
      },
      certificateTemplates: certificateTemplates.map((t) => ({
        ...t,
        id: toIdString(t.id),
      })),
      notificationTemplates: notificationTemplates.map((t) => ({
        ...t,
        id: toIdString(t.id),
      })),
    };
  },

  async updatePlatformSettings(actorId, payload, { ipAddress } = {}) {
    const updated = await prisma.platformSetting.upsert({
      where: { key: 'default' },
      update: payload,
      create: { key: 'default', ...payload },
    });
    await recordAuditLog({
      actorId,
      action: 'ADMIN_UPDATED_PLATFORM_SETTINGS',
      entityType: 'PlatformSetting',
      entityId: updated.id,
      details: { platformName: updated.platformName, paymentGatewayMode: updated.paymentGatewayMode },
      ipAddress,
    });
    return this.getPlatformSettingsBundle();
  },

  async upsertCertificateTemplate(actorId, templateId, payload, { ipAddress } = {}) {
    const saved = templateId
      ? await prisma.certificateTemplate.update({
          where: { id: BigInt(templateId) },
          data: payload,
        })
      : await prisma.certificateTemplate.create({ data: payload });
    await recordAuditLog({
      actorId,
      action: templateId ? 'ADMIN_UPDATED_CERT_TEMPLATE' : 'ADMIN_CREATED_CERT_TEMPLATE',
      entityType: 'CertificateTemplate',
      entityId: saved.id,
      ipAddress,
    });
    return { ...saved, id: toIdString(saved.id) };
  },

  async upsertNotificationTemplate(actorId, templateId, payload, { ipAddress } = {}) {
    const saved = templateId
      ? await prisma.notificationTemplate.update({
          where: { id: BigInt(templateId) },
          data: payload,
        })
      : await prisma.notificationTemplate.create({ data: payload });
    await recordAuditLog({
      actorId,
      action: templateId ? 'ADMIN_UPDATED_NOTIF_TEMPLATE' : 'ADMIN_CREATED_NOTIF_TEMPLATE',
      entityType: 'NotificationTemplate',
      entityId: saved.id,
      ipAddress,
    });
    return { ...saved, id: toIdString(saved.id) };
  },
};

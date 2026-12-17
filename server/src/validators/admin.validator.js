import { z } from 'zod';

const optionalPositiveInt = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || /^\d+$/.test(v), 'Must be a valid ID');

export const adminUpdateUserDetailsSchema = z.object({
  firstName: z.string().trim().min(2).max(100).optional(),
  lastName: z.string().trim().min(2).max(100).optional(),
  phoneNo: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine(
      (v) => !v || /^[+]?[0-9]{10,15}$/.test(v.replace(/[\s()-]/g, '')),
      'Invalid phone number'
    ),
  city: z.string().trim().max(100).nullable().optional(),
  state: z.string().trim().max(100).nullable().optional(),
  isVerified: z.boolean().optional(),
  organizerApproved: z.boolean().optional(),
});

export const categoryBodySchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters').max(100),
  description: z.string().trim().max(500).nullable().optional(),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  displayOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const subcategoryBodySchema = z.object({
  name: z.string().trim().min(2, 'Subcategory name must be at least 2 characters').max(100),
  description: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().default(true),
});

export const adminListEventsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  organizerId: optionalPositiveInt,
  categoryId: optionalPositiveInt,
  approvalStatus: z
    .enum(['Draft', 'Pending', 'Approved', 'Rejected', 'ChangesRequested'])
    .optional(),
  publicationStatus: z.enum(['Unpublished', 'Published', 'Archived']).optional(),
  executionStatus: z.enum(['Upcoming', 'Ongoing', 'Completed', 'Cancelled']).optional(),
  dateFrom: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid dateFrom'),
  dateTo: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid dateTo'),
});

export const adminEventDecisionSchema = z.object({
  decision: z.enum(['Approved', 'Rejected', 'ChangesRequested']),
  remarks: z.string().trim().max(1000).optional().default(''),
  publishNow: z.boolean().optional().default(false),
});

export const adminEventVisibilitySchema = z.object({
  publicationStatus: z.enum(['Unpublished', 'Published', 'Archived']).optional(),
  isFeatured: z.boolean().optional(),
});

export const adminEventCancelSchema = z.object({
  reason: z.string().trim().min(5, 'Provide a cancellation reason (min 5 characters)').max(1000),
});

export const sponsorBodySchema = z.object({
  name: z.string().trim().min(2).max(150),
  slug: z.string().trim().min(2).max(160).optional(),
  logoUrl: z.string().trim().max(500).nullable().optional(),
  website: z.string().trim().url('Enter a valid URL').nullable().optional().or(z.literal('')),
  tier: z.string().trim().min(2).max(50).default('Partner'),
  contactName: z.string().trim().max(120).nullable().optional(),
  contactEmail: z.string().trim().email().nullable().optional().or(z.literal('')),
  contactPhone: z.string().trim().max(25).nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const eventSponsorAssignSchema = z.object({
  sponsorId: z.coerce.number().int().positive(),
  tier: z.string().trim().min(2).max(50).default('Partner'),
  amount: z.coerce.number().min(0).optional().nullable(),
  agreementUrl: z.string().trim().max(500).nullable().optional(),
  displayPosition: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const galleryAlbumBodySchema = z.object({
  title: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(180).optional(),
  eventId: z.coerce.number().int().positive().nullable().optional(),
  description: z.string().trim().max(600).nullable().optional(),
  coverImageUrl: z.string().trim().max(500).nullable().optional(),
  isPublished: z.boolean().default(true),
  displayOrder: z.coerce.number().int().min(0).default(0),
});

export const galleryMediaBodySchema = z.object({
  albumId: z.coerce.number().int().positive(),
  eventId: z.coerce.number().int().positive().nullable().optional(),
  title: z.string().trim().max(160).nullable().optional(),
  caption: z.string().trim().max(500).nullable().optional(),
  imageUrl: z.string().trim().min(1, 'Image URL is required').max(500),
  tags: z.array(z.string().trim().max(40)).default([]),
  displayOrder: z.coerce.number().int().min(0).default(0),
  isPublished: z.boolean().default(true),
  isBanner: z.boolean().optional().default(false),
  participantConsentConfirmed: z.boolean().optional().default(true),
});

export const blogPostBodySchema = z.object({
  title: z.string().trim().min(3).max(200),
  slug: z.string().trim().min(2).max(220).optional(),
  excerpt: z.string().trim().max(360).nullable().optional(),
  content: z.string().trim().min(10, 'Article content must be at least 10 characters'),
  featuredImageUrl: z.string().trim().max(500).nullable().optional(),
  tags: z.array(z.string().trim().max(40)).default([]),
  status: z.enum(['Draft', 'Published', 'Archived']).default('Draft'),
});

export const feedbackModerationSchema = z.object({
  isApproved: z.boolean().optional(),
  isPublic: z.boolean().optional(),
  isHidden: z.boolean().optional(),
  adminReply: z.string().trim().max(1000).nullable().optional(),
});

export const inquiryStatusSchema = z.object({
  status: z.enum(['New', 'InReview', 'Resolved']),
});

export const platformSettingBodySchema = z.object({
  platformName: z.string().trim().min(2).max(120),
  tagline: z.string().trim().max(200).nullable().optional(),
  logoUrl: z.string().trim().max(500).nullable().optional(),
  supportEmail: z.string().trim().email(),
  supportPhone: z.string().trim().max(20).nullable().optional(),
  address: z.string().trim().max(500).nullable().optional(),
  emailSenderName: z.string().trim().min(2).max(120),
  emailSenderAddress: z.string().trim().email(),
  paymentGatewayMode: z.enum(['test', 'live']),
  defaultPlatformFeePercent: z.coerce.number().min(0).max(50),
});

export const certificateTemplateBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  type: z.enum(['Participation', 'Merit', 'Volunteer']),
  titleText: z.string().trim().min(2).max(180),
  bodyTemplate: z.string().trim().min(5).max(1000),
  signatureName: z.string().trim().max(120).nullable().optional(),
  signatureTitle: z.string().trim().max(120).nullable().optional(),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const notificationTemplateBodySchema = z.object({
  code: z.string().trim().min(2).max(80).toUpperCase(),
  name: z.string().trim().min(2).max(120),
  channel: z.enum(['Email', 'InApp', 'Both']),
  subject: z.string().trim().min(2).max(200),
  bodyTemplate: z.string().trim().min(5).max(2000),
  isActive: z.boolean().default(true),
});

export const adminFinanceQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: z.enum(['Pending', 'Success', 'Failed', 'Refunded']).optional(),
  search: z.string().trim().max(120).optional(),
});

export const adminRefundDecisionSchema = z.object({
  status: z.enum(['Approved', 'Rejected', 'Processed']),
  decisionRemarks: z.string().trim().max(500).optional().default(''),
});

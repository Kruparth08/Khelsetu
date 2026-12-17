import { z } from 'zod';

const optionalPositiveIntString = z
  .string()
  .trim()
  .optional()
  .refine((val) => !val || /^\d+$/.test(val), 'Must be a valid numeric ID');

export const publicEventsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(9),
  search: z.string().trim().max(120).optional(),
  categoryId: optionalPositiveIntString,
  subcategoryId: optionalPositiveIntString,
  city: z.string().trim().max(100).optional(),
  dateFrom: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || !Number.isNaN(Date.parse(val)), 'Invalid dateFrom'),
  dateTo: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || !Number.isNaN(Date.parse(val)), 'Invalid dateTo'),
  pricing: z.enum(['all', 'free', 'paid']).default('all'),
  eventType: z.string().trim().max(80).optional(),
  participationType: z.enum(['Individual', 'Team', 'Both']).optional(),
  eligibility: z.string().trim().max(120).optional(),
  executionStatus: z.enum(['all', 'Upcoming', 'Ongoing', 'Completed']).default('all'),
  featured: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  sort: z.enum(['upcoming', 'recent']).default('upcoming'),
});

export const publicBlogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(30).default(9),
  search: z.string().trim().max(120).optional(),
  tag: z.string().trim().max(60).optional(),
});

export const publicGalleryQuerySchema = z.object({
  albumSlug: z.string().trim().max(180).optional(),
  eventId: optionalPositiveIntString,
});

export const contactInquirySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(255),
  phoneNo: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine(
      (val) => !val || /^[+]?[0-9\s()-]{10,18}$/.test(val),
      'Enter a valid phone number'
    ),
  subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(180),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(2000),
  eventId: optionalPositiveIntString,
  assignedRole: z.enum(['Admin', 'Organizer']).default('Admin'),
});

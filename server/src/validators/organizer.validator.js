import { z } from 'zod';
import { VOLUNTEER_ASSIGNMENT_STATUSES } from './volunteer.validator.js';

const phoneRegex = /^[+]?[0-9\s()-]{10,18}$/;

const optionalWholeTeamSize = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : v),
  z.coerce
    .number({ invalid_type_error: 'Team size must be a positive whole number' })
    .int('Team size must be a positive whole number')
    .min(1, 'Team size must be a positive whole number (minimum 1)')
    .max(25, 'Team size cannot exceed 25')
    .nullable()
    .optional()
);

export const organizerProfileSchema = z.object({
  organizationType: z.string().trim().max(80).nullable().optional(),
  organizationName: z.string().trim().min(2, 'Organization name is required').max(150),
  contactPerson: z.string().trim().max(120).nullable().optional(),
  contactEmail: z.string().trim().toLowerCase().email().nullable().optional().or(z.literal('')),
  contactPhone: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine((v) => !v || phoneRegex.test(v), 'Enter a valid phone number'),
  address: z.string().trim().max(400).nullable().optional(),
  website: z.string().trim().url('Enter a valid URL').nullable().optional().or(z.literal('')),
  description: z.string().trim().max(1500).nullable().optional(),
  payoutAccountName: z.string().trim().max(120).nullable().optional(),
  payoutAccountLast4: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine((v) => !v || /^\d{4}$/.test(v), 'Enter only the last 4 digits of your account'),
  payoutIfsc: z
    .string()
    .trim()
    .toUpperCase()
    .nullable()
    .optional()
    .refine((v) => !v || /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v), 'Enter a valid 11-character IFSC'),
});

export const scheduleItemSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(500).nullable().optional(),
  sessionDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid session date'),
  startTime: z.string().trim().min(2).max(20),
  endTime: z.string().trim().max(20).nullable().optional(),
  venueArea: z.string().trim().max(120).nullable().optional(),
});

export const eventDraftSchema = z.object({
  title: z.string().trim().min(3, 'Event title must be at least 3 characters').max(180),
  categoryId: z.coerce.number().int().positive('Select a sports category'),
  subcategoryId: z.coerce.number().int().positive().nullable().optional(),
  eventType: z.string().trim().max(80).nullable().optional(),
  shortSummary: z.string().trim().max(320).nullable().optional(),
  description: z.string().trim().min(10, 'Description must be at least 10 characters'),

  timeZone: z.string().trim().max(60).default('Asia/Kolkata'),
  startDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid start date'),
  endDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid end date'),
  regOpenDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid registration open date'),
  regCloseDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid registration close date'),
  schedules: z.array(scheduleItemSchema).optional(),

  venueId: z.coerce.number().int().positive().nullable().optional(),
  customVenue: z
    .object({
      name: z.string().trim().min(2).max(150),
      addressLine: z.string().trim().min(3).max(300),
      city: z.string().trim().min(2).max(100),
      state: z.string().trim().min(2).max(100),
      postalCode: z.string().trim().max(20).nullable().optional(),
      mapLink: z.string().trim().max(400).nullable().optional(),
    })
    .optional(),

  participationType: z.enum(['Individual', 'Team', 'Both']).default('Individual'),
  teamSize: optionalWholeTeamSize,
  minTeamSize: optionalWholeTeamSize,
  maxTeamSize: optionalWholeTeamSize,
  eligibility: z.string().trim().max(200).nullable().optional(),
  ageGroup: z.string().trim().max(100).nullable().optional(),
  genderDivision: z.string().trim().max(80).nullable().optional(),
  participationCategory: z.string().trim().max(120).nullable().optional(),
  maxCapacity: z.coerce.number().int().positive('Capacity must be positive').max(100000),
  waitlistEnabled: z.boolean().default(false),

  isFree: z.boolean().default(false),
  registrationFee: z.coerce.number().min(0).default(0),
  platformCharge: z.coerce.number().min(0).default(0),
  earlyBirdFee: z.coerce.number().min(0).nullable().optional(),
  earlyBirdEndDate: z
    .string()
    .nullable()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid early-bird date'),

  bannerUrl: z.string().trim().max(500).nullable().optional(),
  thumbnailUrl: z.string().trim().max(500).nullable().optional(),

  rules: z.string().trim().max(4000).nullable().optional(),
  participantInstructions: z.string().trim().max(2000).nullable().optional(),
  requiredDocuments: z.string().trim().max(1000).nullable().optional(),
  facilitiesInfo: z.string().trim().max(1000).nullable().optional(),
  accessibilityInfo: z.string().trim().max(1000).nullable().optional(),
  cancellationPolicy: z.string().trim().max(2000).nullable().optional(),

  budget: z
    .object({
      targetBudget: z.coerce.number().min(0).default(0),
      estimatedRevenue: z.coerce.number().min(0).default(0),
      estimatedSponsorship: z.coerce.number().min(0).default(0),
      expectedRegistrations: z.coerce.number().int().min(0).default(0),
      actualExpenses: z.coerce.number().min(0).default(0),
      notes: z.string().trim().max(1000).nullable().optional(),
      expenseItems: z
        .array(
          z.object({
            category: z.string().trim().min(1).max(80),
            description: z.string().trim().min(1).max(160),
            estimatedCost: z.coerce.number().min(0),
          })
        )
        .optional(),
    })
    .optional(),
}).superRefine((data, ctx) => {
  if (data.participationType === 'Team' || data.participationType === 'Both') {
    const hasFixed = typeof data.teamSize === 'number' && data.teamSize >= 1;
    const hasRange = typeof data.minTeamSize === 'number' && typeof data.maxTeamSize === 'number';
    if (!hasFixed && !hasRange) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['teamSize'],
        message: 'Team Size is required when Team participation is enabled',
      });
    }
    if (
      typeof data.minTeamSize === 'number' &&
      typeof data.maxTeamSize === 'number' &&
      data.minTeamSize > data.maxTeamSize
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxTeamSize'],
        message: 'Maximum team size must be greater than or equal to minimum team size',
      });
    }
  }
});

export const postApprovalManageSchema = z.object({
  maxCapacity: z.coerce.number().int().positive().optional(),
  teamSize: optionalWholeTeamSize,
  minTeamSize: optionalWholeTeamSize,
  maxTeamSize: optionalWholeTeamSize,
  waitlistEnabled: z.boolean().optional(),
  regCloseDate: z
    .string()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid regCloseDate'),
  rules: z.string().trim().max(4000).nullable().optional(),
  participantInstructions: z.string().trim().max(2000).nullable().optional(),
  requiredDocuments: z.string().trim().max(1000).nullable().optional(),
  cancellationPolicy: z.string().trim().max(2000).nullable().optional(),
  // Critical fields (changing on Approved event triggers controlled re-approval)
  venueId: z.coerce.number().int().positive().optional(),
  startDate: z
    .string()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid startDate'),
  endDate: z
    .string()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid endDate'),
  registrationFee: z.coerce.number().min(0).optional(),
  isFree: z.boolean().optional(),
  eligibility: z.string().trim().max(200).nullable().optional(),
});

export const volunteerAssignBodySchema = z.object({
  volunteerEmail: z.string().trim().toLowerCase().email('Enter valid volunteer email'),
  mode: z.enum(['Assign', 'Invite']).optional().default('Assign'),
  department: z.string().trim().max(80).nullable().optional(),
  roleTitle: z.string().trim().min(2).max(120),
  shiftTime: z.string().trim().max(100).nullable().optional(),
  reportingTime: z
    .string()
    .nullable()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid reporting time'),
  reportingLocation: z.string().trim().max(180).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const volunteerAssignStatusSchema = z.object({
  status: z.enum(VOLUNTEER_ASSIGNMENT_STATUSES).optional(),
  department: z.string().trim().max(80).nullable().optional(),
  roleTitle: z.string().trim().min(2).max(120).optional(),
  shiftTime: z.string().trim().max(100).nullable().optional(),
  reportingTime: z
    .string()
    .nullable()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid reporting time'),
  reportingLocation: z.string().trim().max(180).nullable().optional(),
  decisionRemarks: z.string().trim().max(400).nullable().optional(),
  performanceRating: z.coerce.number().int().min(1).max(5).nullable().optional(),
  performanceNotes: z.string().trim().max(600).nullable().optional(),
});

export const eventAnnouncementBodySchema = z.object({
  title: z.string().trim().min(3).max(180),
  message: z.string().trim().min(5).max(2000),
  audience: z.enum(['All', 'Participants', 'Volunteers']).default('All'),
});

export const organizerRefundDecisionSchema = z.object({
  status: z.enum(['Approved', 'Rejected']),
});

export const organizerEventSponsorSchema = z.object({
  sponsorId: z.coerce.number().int().positive(),
  tier: z.string().trim().min(2).max(50).default('Partner'),
  amount: z.coerce.number().min(0).nullable().optional(),
});

export const registrationFieldBodySchema = z.object({
  label: z.string().trim().min(2).max(120),
  fieldKey: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9_]+$/i, 'Field key must use letters, numbers, or underscores'),
  fieldType: z.enum(['text', 'number', 'select', 'textarea']).default('text'),
  options: z.array(z.string().trim().max(80)).default([]),
  isRequired: z.boolean().default(false),
  displayOrder: z.coerce.number().int().min(0).default(0),
});

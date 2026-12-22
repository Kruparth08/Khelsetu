import { z } from 'zod';

const optionalPositiveInt = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : v),
  z.coerce.number().int().positive().optional()
);

export const eventPlannerPreviewSchema = z.object({
  eventId: optionalPositiveInt,
  sport: z.string().trim().min(2).max(100),
  participantCount: z.coerce.number().int().min(10).max(50000).default(100),
  durationDays: z.coerce.number().int().min(1).max(30).default(1),
  city: z.string().trim().min(2).max(100).default('Ahmedabad'),
  budgetAmount: z.coerce.number().min(0).max(100000000).default(50000),
  eventType: z.enum(['Individual', 'Team']).default('Individual'),
});

export const applyPlannerChecklistSchema = z.object({
  items: z
    .array(
      z.object({
        title: z.string().trim().min(3).max(200),
        category: z.string().trim().min(2).max(60).default('Logistics'),
        notes: z.string().trim().max(500).optional().default(''),
      })
    )
    .min(1)
    .max(30),
});

export const recommendationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(12).default(6),
  sport: z.string().trim().max(80).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
});

export const riskAlertsQuerySchema = z.object({
  eventId: optionalPositiveInt,
});

export const aiReportSummaryBodySchema = z.object({
  eventId: optionalPositiveInt,
  sport: z.string().trim().max(80).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  status: z.enum(['', 'Upcoming', 'Ongoing', 'Completed', 'Cancelled']).optional().default(''),
  startDate: z.string().trim().max(40).optional().default(''),
  endDate: z.string().trim().max(40).optional().default(''),
});

export const contextAssistantBodySchema = z.object({
  question: z.string().trim().min(2).max(500),
  eventId: optionalPositiveInt,
});

export const photoFinderQuerySchema = z.object({
  q: z.string().trim().max(100).optional().default(''),
  tag: z.string().trim().max(60).optional().default(''),
  eventId: optionalPositiveInt,
  limit: z.coerce.number().int().min(1).max(48).default(24),
});

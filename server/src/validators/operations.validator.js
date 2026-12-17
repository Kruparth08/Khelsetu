import { z } from 'zod';

export const SESSION_TYPES = [
  'Reporting',
  'Opening',
  'WarmUp',
  'Competition',
  'Break',
  'AwardCeremony',
  'Other',
];

export const SESSION_STATUSES = [
  'Scheduled',
  'InProgress',
  'Completed',
  'Delayed',
  'Cancelled',
];

export const scheduleSessionBodySchema = z.object({
  title: z.string().trim().min(2, 'Session title is required').max(160),
  sessionType: z.enum(SESSION_TYPES).default('Competition'),
  status: z.enum(SESSION_STATUSES).default('Scheduled'),
  description: z.string().trim().max(500).nullable().optional(),
  sessionDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid session date'),
  startTime: z.string().trim().min(2).max(20),
  endTime: z.string().trim().max(20).nullable().optional(),
  venueArea: z.string().trim().max(120).nullable().optional(),
  assignedOfficialId: z.coerce.number().int().positive().nullable().optional(),
  officialName: z.string().trim().max(120).nullable().optional(),
  isPublished: z.boolean().optional().default(true),
});

export const schedulePublishNotifySchema = z.object({
  announcementTitle: z.string().trim().min(3).max(180).default('Event Schedule Updated & Published'),
  message: z
    .string()
    .trim()
    .min(5)
    .max(2000)
    .default('The latest event schedule and session timings have been published. Please check your venue reporting areas.'),
});

export const TOURNAMENT_FORMATS = ['Knockout', 'RoundRobin', 'GroupStage'];
export const MATCH_STATUSES = ['Scheduled', 'Live', 'Completed', 'Walkover', 'Postponed', 'Cancelled'];

export const tournamentRoundBodySchema = z.object({
  name: z.string().trim().min(2, 'Round name is required').max(120),
  roundNumber: z.coerce.number().int().min(1).max(32).default(1),
  format: z.enum(TOURNAMENT_FORMATS).default('Knockout'),
  groupName: z.string().trim().max(60).nullable().optional(),
});

export const autoGenerateBracketSchema = z.object({
  format: z.enum(TOURNAMENT_FORMATS).default('Knockout'),
  groupName: z.string().trim().max(60).nullable().optional(),
  competitors: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(160),
        teamId: z.coerce.number().int().positive().nullable().optional(),
        participantId: z.coerce.number().int().positive().nullable().optional(),
      })
    )
    .optional(),
  venueArea: z.string().trim().max(120).nullable().optional(),
  startTimeIso: z
    .string()
    .nullable()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid start time'),
  clearExisting: z.boolean().optional().default(false),
});

export const tournamentMatchBodySchema = z.object({
  roundId: z.coerce.number().int().positive(),
  matchNumber: z.coerce.number().int().min(1).max(500).default(1),
  groupName: z.string().trim().max(60).nullable().optional(),
  venueArea: z.string().trim().max(120).nullable().optional(),
  scheduledAt: z
    .string()
    .nullable()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid match schedule'),
  teamAId: z.coerce.number().int().positive().nullable().optional(),
  participantAId: z.coerce.number().int().positive().nullable().optional(),
  competitorALabel: z.string().trim().max(160).nullable().optional(),
  teamBId: z.coerce.number().int().positive().nullable().optional(),
  participantBId: z.coerce.number().int().positive().nullable().optional(),
  competitorBLabel: z.string().trim().max(160).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const tournamentMatchUpdateSchema = z.object({
  status: z.enum(MATCH_STATUSES).optional(),
  venueArea: z.string().trim().max(120).nullable().optional(),
  scheduledAt: z
    .string()
    .nullable()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid match schedule'),
  competitorALabel: z.string().trim().max(160).nullable().optional(),
  competitorBLabel: z.string().trim().max(160).nullable().optional(),
  scoreA: z.coerce.number().int().min(0).max(9999).optional(),
  scoreB: z.coerce.number().int().min(0).max(9999).optional(),
  scoreDetail: z.string().trim().max(120).nullable().optional(),
  winnerSlot: z.enum(['A', 'B', 'Draw']).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const venueBodySchema = z.object({
  name: z.string().trim().min(2, 'Venue name is required').max(150),
  addressLine: z.string().trim().min(3, 'Address is required').max(300),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().max(20).nullable().optional(),
  mapLink: z.string().trim().max(500).nullable().optional(),
  contactPerson: z.string().trim().max(120).nullable().optional(),
  contactPhone: z.string().trim().max(20).nullable().optional(),
  capacity: z.coerce.number().int().positive().max(500000).nullable().optional(),
  courtIdentifiers: z.array(z.string().trim().min(1).max(80)).max(30).optional().default([]),
  facilities: z.string().trim().max(1000).nullable().optional(),
  accessibilityInfo: z.string().trim().max(1000).nullable().optional(),
  bookingStatus: z.enum(['Available', 'Booked', 'Maintenance']).optional().default('Available'),
  imageUrls: z.array(z.string().trim().max(500)).max(12).optional().default([]),
  instructions: z.string().trim().max(2000).nullable().optional(),
  isActive: z.boolean().optional().default(true),
});

export const checklistItemBodySchema = z.object({
  title: z.string().trim().min(3).max(200),
  category: z.string().trim().max(60).optional().default('Logistics'),
  ownerName: z.string().trim().max(120).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const checklistToggleBodySchema = z.object({
  isCompleted: z.boolean().optional(),
  ownerName: z.string().trim().max(120).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const emergencyContactsBodySchema = z.object({
  contacts: z
    .array(
      z.object({
        role: z.string().trim().min(2).max(80),
        name: z.string().trim().min(2).max(120),
        phone: z.string().trim().min(3).max(30),
        notes: z.string().trim().max(200).optional(),
      })
    )
    .max(15),
});

export const incidentReportBodySchema = z.object({
  title: z.string().trim().min(3, 'Incident title is required').max(180),
  severity: z.enum(['Low', 'Medium', 'High', 'Critical']).default('Medium'),
  category: z.enum(['Medical', 'Safety', 'ScheduleDelay', 'Logistics', 'Other']).default('Logistics'),
  location: z.string().trim().max(160).nullable().optional(),
  description: z.string().trim().min(5, 'Provide brief incident details').max(1500),
  emergencyContactUsed: z.string().trim().max(120).nullable().optional(),
});

export const incidentUpdateBodySchema = z.object({
  status: z.enum(['Open', 'InProgress', 'Resolved']),
  resolutionNotes: z.string().trim().max(1000).nullable().optional(),
});

import { z } from 'zod';

const phoneRegex = /^[+]?[0-9\s()-]{10,18}$/;

export const volunteerProfileBodySchema = z.object({
  firstName: z.string().trim().min(2).max(100).optional(),
  lastName: z.string().trim().min(2).max(100).optional(),
  phoneNo: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine((v) => !v || phoneRegex.test(v), 'Enter a valid phone number'),
  address: z.string().trim().max(300).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  state: z.string().trim().max(100).nullable().optional(),
  skills: z.string().trim().max(500).nullable().optional(),
  experienceSummary: z.string().trim().max(1000).nullable().optional(),
  preferredSports: z.array(z.string().trim().max(60)).max(15).optional(),
  availability: z.string().trim().max(150).nullable().optional(),
  preferredShifts: z.string().trim().max(150).nullable().optional(),
  preferredRole: z.string().trim().max(100).nullable().optional(),
  tshirtSize: z.enum(['XS', 'S', 'M', 'L', 'XL', 'XXL']).nullable().optional(),
  emergencyContactName: z.string().trim().max(120).nullable().optional(),
  emergencyContactPhone: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine((v) => !v || phoneRegex.test(v), 'Enter a valid emergency contact phone'),
  bio: z.string().trim().max(1000).nullable().optional(),
});

export const volunteerApplyEventSchema = z.object({
  department: z.string().trim().max(80).nullable().optional(),
  roleTitle: z.string().trim().min(2).max(120).optional().default('Event Volunteer'),
  shiftTime: z.string().trim().max(100).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const volunteerRespondAssignmentSchema = z.object({
  decision: z.enum(['Accepted', 'Declined', 'Rejected']),
  remarks: z.string().trim().max(400).nullable().optional(),
});

export const volunteerCheckInOutSchema = z.object({
  action: z.enum(['checkin', 'checkout']),
  remarks: z.string().trim().max(300).nullable().optional(),
});

export const volunteerTaskStatusSchema = z.object({
  status: z.enum(['Accepted', 'InProgress', 'Completed', 'Rejected']),
  remarks: z.string().trim().max(400).nullable().optional(),
});

export const volunteerFeedbackBodySchema = z.object({
  eventId: z.coerce.number().int().positive(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(5, 'Feedback must be at least 5 characters').max(1500),
});

export const VOLUNTEER_ASSIGNMENT_STATUSES = [
  'Applied',
  'Invited',
  'Assigned',
  'Accepted',
  'InProgress',
  'Completed',
  'Declined',
  'Rejected',
  'Cancelled',
  'Reassigned',
];

export const VOLUNTEER_TASK_STATUSES = [
  'Assigned',
  'Accepted',
  'InProgress',
  'Completed',
  'Rejected',
  'Cancelled',
  'Reassigned',
];

export const organizerCreateTaskSchema = z.object({
  title: z.string().trim().min(2, 'Task title is required').max(160),
  category: z.string().trim().max(80).nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  dueTime: z.string().trim().max(100).nullable().optional(),
});

export const organizerUpdateTaskSchema = z.object({
  status: z.enum(VOLUNTEER_TASK_STATUSES).optional(),
  title: z.string().trim().min(2).max(160).optional(),
  category: z.string().trim().max(80).nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  dueTime: z.string().trim().max(100).nullable().optional(),
  reassignToAssignmentId: z.coerce.number().int().positive().nullable().optional(),
  remarks: z.string().trim().max(400).nullable().optional(),
});

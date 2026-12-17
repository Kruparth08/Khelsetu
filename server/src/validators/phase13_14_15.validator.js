import { z } from 'zod';

// === Phase 13: Event Budget & Expense Management ===
export const EXPENSE_CATEGORIES = [
  'Venue',
  'Equipment',
  'StaffAndOfficials',
  'VolunteerSupport',
  'Marketing',
  'Medical',
  'Hospitality',
  'Awards',
  'Technology',
  'Miscellaneous',
];

export const EXPENSE_PAYMENT_STATUSES = ['Planned', 'Approved', 'Paid', 'Rejected'];

export const budgetSettingsBodySchema = z.object({
  targetBudget: z.coerce.number().min(0),
  estimatedRevenue: z.coerce.number().min(0).default(0),
  estimatedSponsorship: z.coerce.number().min(0).default(0),
  expectedRegistrations: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const createExpenseBodySchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES).default('Miscellaneous'),
  title: z.string().trim().min(2, 'Expense title is required').max(180),
  vendorName: z.string().trim().max(150).nullable().optional(),
  expenseDate: z.string().trim().nullable().optional(),
  quantity: z.coerce.number().int().min(1).max(100000).default(1),
  estimatedCost: z.coerce.number().min(0).default(0),
  actualCost: z.coerce.number().min(0).default(0),
  receiptUrl: z.string().trim().max(500).nullable().optional(),
  paymentStatus: z.enum(EXPENSE_PAYMENT_STATUSES).default('Planned'),
  remarks: z.string().trim().max(500).nullable().optional(),
});

export const updateExpenseBodySchema = createExpenseBodySchema.partial().extend({
  isArchived: z.boolean().optional(),
});

// === Phase 14: Notifications & Support Tickets ===
export const notificationPreferenceBodySchema = z.object({
  inAppEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  registrationUpdates: z.boolean().optional(),
  paymentUpdates: z.boolean().optional(),
  eventUpdates: z.boolean().optional(),
  volunteerUpdates: z.boolean().optional(),
  certificateUpdates: z.boolean().optional(),
  announcementsEnabled: z.boolean().optional(),
});

export const bulkEventMessageBodySchema = z.object({
  title: z.string().trim().min(3, 'Title is required').max(180),
  message: z.string().trim().min(5, 'Message body is required').max(4000),
  audience: z.enum(['All', 'Participants', 'Volunteers', 'CheckedIn']).default('Participants'),
  sendEmail: z.boolean().optional().default(true),
});

export const supportTicketCreateBodySchema = z.object({
  eventId: z.coerce.number().int().positive().nullable().optional(),
  assignedRole: z.enum(['Admin', 'Organizer']).default('Admin'),
  phoneNo: z.string().trim().max(20).nullable().optional(),
  subject: z.string().trim().min(3, 'Subject is required').max(180),
  message: z.string().trim().min(5, 'Describe your question or issue').max(2500),
});

export const supportTicketRespondBodySchema = z.object({
  status: z.enum(['New', 'InReview', 'Resolved']),
  responseNotes: z.string().trim().min(2, 'Enter a response note').max(2000),
});

// === Phase 15: Reports & Analytics ===
export const reportQuerySchema = z.object({
  reportType: z.string().trim().min(2).max(60).optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  eventId: z.coerce.number().int().positive().optional(),
  sport: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  status: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(25),
  format: z.enum(['json', 'csv', 'pdf']).default('json'),
});

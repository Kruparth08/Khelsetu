import { z } from 'zod';

const phoneRegex = /^[+]?[0-9\s()-]{10,18}$/;

export const participantProfileUpdateSchema = z.object({
  firstName: z.string().trim().min(2).max(100).optional(),
  lastName: z.string().trim().min(2).max(100).optional(),
  phoneNo: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine((v) => !v || phoneRegex.test(v), 'Invalid phone number'),
  gender: z.enum(['Male', 'Female', 'Other']).nullable().optional(),
  dob: z
    .string()
    .nullable()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid DOB'),
  address: z.string().trim().max(300).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  state: z.string().trim().max(100).nullable().optional(),
  emergencyContactName: z.string().trim().max(120).nullable().optional(),
  emergencyContactPhone: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine((v) => !v || phoneRegex.test(v), 'Invalid emergency phone'),
  bloodGroup: z.string().trim().max(10).nullable().optional(),
  medicalNotes: z.string().trim().max(500).nullable().optional(),
  sportsInterests: z.array(z.string().trim().max(60)).max(12).optional(),
  preferredCity: z.string().trim().max(100).nullable().optional(),
});

const teamCaptainSchema = z.object({
  fullName: z.string().trim().min(2, 'Captain full name is required').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid captain email'),
  phoneNo: z
    .string()
    .trim()
    .refine((v) => phoneRegex.test(v), 'Enter a valid captain phone number'),
});

const teamRosterMemberSchema = z.object({
  fullName: z.string().trim().min(2, 'Member full name is required').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid member email'),
  phoneNo: z
    .string()
    .trim()
    .refine((v) => phoneRegex.test(v), 'Enter a valid member phone number'),
  roleLabel: z.string().trim().max(50).optional().default('Player'),
});

export const registerEventBodySchema = z
  .object({
    participationMode: z.enum(['Individual', 'Team']).default('Individual'),
    teamId: z.coerce.number().int().positive().nullable().optional(),
    teamName: z.string().trim().min(2, 'Team name must be at least 2 characters').max(120).optional(),
    teamCaptain: teamCaptainSchema.optional(),
    teamMembers: z.array(teamRosterMemberSchema).max(500).optional(),
    acceptRules: z.literal(true, {
      errorMap: () => ({ message: 'You must accept event rules and terms before registering' }),
    }),
    requiredDocUrl: z.string().trim().max(500).nullable().optional(),
    fieldAnswers: z.record(z.string().max(500)).optional().default({}),
    customAnswers: z
      .object({
        jerseySize: z.string().trim().max(20).optional(),
        experienceLevel: z.string().trim().max(60).optional(),
        emergencyConfirmed: z.boolean().optional(),
        notes: z.string().trim().max(400).optional(),
      })
      .optional(),
  })
  .superRefine((d, ctx) => {
    if (d.participationMode === 'Team') {
      const hasExistingTeam = Boolean(d.teamId);
      const hasInlineRoster =
        Boolean(d.teamName) && Boolean(d.teamCaptain) && Array.isArray(d.teamMembers) && d.teamMembers.length > 0;
      if (!hasExistingTeam && !hasInlineRoster) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['teamMembers'],
          message: 'Provide Team Name, Captain details, and required Team Members (or select an existing team)',
        });
      }
    }
  });

export const failPaymentBodySchema = z.object({
  gatewayOrderId: z.string().trim().min(5),
  reason: z.string().trim().max(300).optional().default('Gateway payment failed'),
});

export const verifyPaymentBodySchema = z.object({
  gatewayOrderId: z.string().trim().min(5),
  gatewayPaymentId: z.string().trim().min(3),
  gatewaySignature: z.string().trim().optional().default(''),
});

export const cancelRegBodySchema = z.object({
  reason: z.string().trim().max(500).optional().default('Cancelled by participant'),
});

export const refundRequestBodySchema = z.object({
  reason: z.string().trim().min(5, 'Provide a refund reason (at least 5 characters)').max(1000),
});

export const submitFeedbackBodySchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(5, 'Feedback must be at least 5 characters').max(1500),
});

export const createTeamBodySchema = z.object({
  eventId: z.coerce.number().int().positive(),
  teamName: z.string().trim().min(2, 'Team name must be at least 2 characters').max(120),
});

export const inviteMemberBodySchema = z.object({
  invitedEmail: z.string().trim().toLowerCase().email('Enter a valid teammate email'),
});

export const respondInviteBodySchema = z.object({
  decision: z.enum(['Accepted', 'Declined']),
});

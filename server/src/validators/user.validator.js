import { z } from 'zod';

const nameRegex = /^[A-Za-z][A-Za-z\s.'-]{1,98}$/;
const phoneRegex = /^[+]?[0-9]{10,15}$/;

export const updateProfileSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(2, 'First name must be at least 2 characters')
    .max(100)
    .regex(nameRegex, 'First name contains invalid characters')
    .optional(),
  lastName: z
    .string()
    .trim()
    .min(2, 'Last name must be at least 2 characters')
    .max(100)
    .regex(nameRegex, 'Last name contains invalid characters')
    .optional(),
  phoneNo: z
    .string()
    .trim()
    .transform((val) => val.replace(/[\s()-]/g, ''))
    .refine((val) => phoneRegex.test(val), 'Enter a valid 10-15 digit phone number')
    .optional(),
  gender: z.enum(['Male', 'Female', 'Other']).nullable().optional(),
  dob: z
    .string()
    .nullable()
    .optional()
    .refine((val) => !val || !Number.isNaN(Date.parse(val)), 'Invalid date of birth'),
  address: z.string().trim().max(300).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  state: z.string().trim().max(100).nullable().optional(),
  country: z.string().trim().max(100).optional(),
  organizerProfile: z
    .object({
      organizationName: z.string().trim().min(2).max(150).optional(),
      organizationType: z.string().trim().max(80).nullable().optional(),
      contactEmail: z.string().trim().toLowerCase().email().nullable().optional().or(z.literal('')),
      contactPhone: z
        .string()
        .trim()
        .nullable()
        .optional()
        .refine((v) => !v || phoneRegex.test(v.replace(/[\s()-]/g, '')), 'Invalid phone'),
      website: z.string().trim().url('Enter a valid URL').nullable().optional().or(z.literal('')),
      description: z.string().trim().max(1000).nullable().optional(),
    })
    .optional(),
  participantProfile: z
    .object({
      emergencyContactName: z.string().trim().max(120).nullable().optional(),
      emergencyContactPhone: z
        .string()
        .trim()
        .nullable()
        .optional()
        .refine((v) => !v || phoneRegex.test(v.replace(/[\s()-]/g, '')), 'Invalid emergency phone'),
      bloodGroup: z.string().trim().max(10).nullable().optional(),
      medicalNotes: z.string().trim().max(500).nullable().optional(),
    })
    .optional(),
  volunteerProfile: z
    .object({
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
        .refine((v) => !v || phoneRegex.test(v.replace(/[\s()-]/g, '')), 'Invalid emergency phone'),
      bio: z.string().trim().max(1000).nullable().optional(),
    })
    .optional(),
});

export const adminListUsersQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  role: z.enum(['Admin', 'Organizer', 'Participant', 'Volunteer']).optional(),
  status: z.enum(['Active', 'Inactive', 'Blocked']).optional(),
});

export const adminUpdateUserStatusSchema = z.object({
  status: z.enum(['Active', 'Inactive', 'Blocked']),
  reason: z.string().trim().max(300).optional(),
});

export const adminUpdateUserRolesSchema = z.object({
  roles: z
    .array(z.enum(['Admin', 'Organizer', 'Participant', 'Volunteer']))
    .min(1, 'Assign at least one role'),
});

export const adminAuditLogsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  action: z.string().trim().max(120).optional(),
});

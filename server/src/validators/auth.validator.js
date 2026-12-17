import { z } from 'zod';

const nameRegex = /^[A-Za-z][A-Za-z\s.'-]{1,98}$/;
const phoneRegex = /^[+]?[0-9]{10,15}$/;
const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(72, 'Password cannot exceed 72 characters')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter')
  .regex(/[0-9]/, 'Password must include at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character');

export const SELF_REGISTER_ROLES = ['Participant', 'Organizer', 'Volunteer'];

export const registerSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(2, 'First name must be at least 2 characters')
      .max(100)
      .regex(nameRegex, 'First name contains invalid characters'),
    lastName: z
      .string()
      .trim()
      .min(2, 'Last name must be at least 2 characters')
      .max(100)
      .regex(nameRegex, 'Last name contains invalid characters'),
    email: z.string().trim().toLowerCase().email('Enter a valid email address').max(255),
    phoneNo: z
      .string()
      .trim()
      .transform((val) => val.replace(/[\s()-]/g, ''))
      .refine((val) => phoneRegex.test(val), 'Enter a valid 10-15 digit phone number'),
    password: strongPasswordSchema,
    confirmPassword: z.string(),
    role: z.enum(SELF_REGISTER_ROLES, {
      errorMap: () => ({ message: 'Select Participant, Organizer, or Volunteer' }),
    }),
    organizationName: z.string().trim().max(150).optional().or(z.literal('')),
    gender: z.enum(['Male', 'Female', 'Other']).optional(),
    dob: z
      .string()
      .optional()
      .or(z.literal(''))
      .refine((val) => !val || !Number.isNaN(Date.parse(val)), 'Invalid date of birth'),
    city: z.string().trim().max(100).optional().or(z.literal('')),
    state: z.string().trim().max(100).optional().or(z.literal('')),
    acceptTerms: z.literal(true, {
      errorMap: () => ({ message: 'You must accept the Terms of Service and Privacy Policy' }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  .refine(
    (data) =>
      data.role !== 'Organizer' ||
      (typeof data.organizationName === 'string' && data.organizationName.trim().length >= 2),
    {
      message: 'Organization name is required when registering as an Organizer',
      path: ['organizationName'],
    }
  );

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(16, 'Valid verification token is required'),
});

export const resendVerificationSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16, 'Valid reset token is required'),
    password: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New passwords do not match',
    path: ['confirmPassword'],
  });

export const deactivateAccountSchema = z.object({
  password: z.string().min(1, 'Current password is required to deactivate your account'),
  reason: z.string().trim().max(300).optional().or(z.literal('')),
});

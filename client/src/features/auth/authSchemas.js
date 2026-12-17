import { z } from 'zod';

const strongPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72)
  .regex(/[A-Z]/, 'Include at least one uppercase letter')
  .regex(/[a-z]/, 'Include at least one lowercase letter')
  .regex(/[0-9]/, 'Include at least one number')
  .regex(/[^A-Za-z0-9]/, 'Include at least one special character');

const phoneRegex = /^[+]?[0-9]{10,15}$/;

export const loginFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const registerFormSchema = z
  .object({
    firstName: z.string().trim().min(2, 'First name must be at least 2 characters').max(100),
    lastName: z.string().trim().min(2, 'Last name must be at least 2 characters').max(100),
    email: z.string().trim().email('Enter a valid email address'),
    phoneNo: z
      .string()
      .trim()
      .transform((val) => val.replace(/[\s()-]/g, ''))
      .refine((val) => phoneRegex.test(val), 'Enter a valid 10-15 digit phone number'),
    role: z.enum(['Participant', 'Organizer', 'Volunteer']),
    organizationName: z.string().trim().max(150).optional().or(z.literal('')),
    city: z.string().trim().max(100).optional().or(z.literal('')),
    state: z.string().trim().max(100).optional().or(z.literal('')),
    password: strongPassword,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, {
      errorMap: () => ({ message: 'Accept Terms & Privacy Policy to register' }),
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
      message: 'Organization name is required for Organizer accounts',
      path: ['organizationName'],
    }
  );

export const forgotPasswordFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

export const resetPasswordFormSchema = z
  .object({
    token: z.string().trim().min(16, 'Paste a valid reset token'),
    password: strongPassword,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: strongPassword,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New passwords do not match',
    path: ['confirmPassword'],
  });

export const deactivateAccountFormSchema = z.object({
  password: z.string().min(1, 'Enter your password to confirm deactivation'),
  reason: z.string().trim().max(300).optional().or(z.literal('')),
});

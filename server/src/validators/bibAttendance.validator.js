import { z } from 'zod';

const bibTokenRegex = /^[A-Za-z0-9][A-Za-z0-9\-_/]{0,28}[A-Za-z0-9]?$/;

export const bibConfigGroupRuleSchema = z.object({
  matchValue: z.string().trim().min(1).max(60),
  prefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{1,12}$/, 'Group prefix must be 1–12 alphanumeric characters'),
  startNumber: z.coerce.number().int().min(1).max(999999).optional(),
});

export const bibConfigBodySchema = z.object({
  prefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{1,12}$/, 'BIB prefix must be 1–12 alphanumeric characters'),
  separator: z.enum(['-', '', '_']).default('-'),
  padding: z.coerce.number().int().min(2).max(6).default(4),
  startNumber: z.coerce.number().int().min(1).max(999999).default(1001),
  groupBy: z.enum(['none', 'category', 'division', 'ageGroup']).default('none'),
  groupRules: z.array(bibConfigGroupRuleSchema).max(30).optional().default([]),
  checkpoints: z
    .array(z.string().trim().min(2).max(100))
    .min(1, 'At least one check-in checkpoint is required')
    .max(12)
    .optional(),
});

export const assignSingleBibBodySchema = z
  .object({
    registrationId: z.coerce.number().int().positive('Select a valid registration'),
    autoGenerate: z.boolean().optional().default(false),
    bibNumber: z
      .string()
      .trim()
      .toUpperCase()
      .max(30)
      .regex(bibTokenRegex, 'BIB number can contain letters, numbers, -, _, /')
      .optional(),
    groupLabel: z.string().trim().max(120).optional().nullable(),
    remarks: z.string().trim().max(300).optional().nullable(),
  })
  .refine((d) => d.autoGenerate || Boolean(d.bibNumber && d.bibNumber.length > 0), {
    message: 'Enter a BIB number or select auto-generate',
    path: ['bibNumber'],
  });

export const bulkAllocateBibBodySchema = z.object({
  mode: z.enum(['unassigned_only', 'reallocate_all']).default('unassigned_only'),
  groupBy: z.enum(['none', 'category', 'division', 'ageGroup']).optional(),
  prefixOverride: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{1,12}$/)
    .optional()
    .or(z.literal('')),
  startNumberOverride: z.coerce.number().int().min(1).max(999999).optional(),
  includePending: z.boolean().optional().default(false),
  remarks: z.string().trim().max(300).optional().nullable(),
});

export const qrVerifyScanBodySchema = z.object({
  token: z.string().trim().min(8, 'Scan or paste a valid QR verification token').max(250),
  checkpointName: z.string().trim().min(2).max(100).default('Main Entry'),
  deviceInfo: z.string().trim().max(200).optional().nullable(),
  allowOverride: z.boolean().optional().default(false),
  overrideReason: z.string().trim().max(300).optional().nullable(),
});

export const manualAttendanceBodySchema = z.object({
  registrationId: z.coerce.number().int().positive('Select a valid registration'),
  attendanceStatus: z.enum(['NotCheckedIn', 'CheckedIn', 'Absent']),
  checkpointName: z.string().trim().min(2).max(100).default('Manual Correction Desk'),
  remarks: z
    .string()
    .trim()
    .min(3, 'Provide a brief reason for manual attendance correction')
    .max(300),
});

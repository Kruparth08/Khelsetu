import { z } from 'zod';

export const upsertResultBodySchema = z
  .object({
    resultId: z.coerce.number().int().positive().optional(),
    participantId: z.coerce.number().int().positive().nullable().optional(),
    teamId: z.coerce.number().int().positive().nullable().optional(),
    competitorLabel: z.string().trim().max(160).nullable().optional(),
    categoryLabel: z.string().trim().max(100).nullable().optional(),
    divisionLabel: z.string().trim().max(80).nullable().optional(),
    rank: z.coerce.number().int().min(1).max(10000).nullable().optional(),
    scoreOrTime: z.string().trim().max(80).nullable().optional(),
    numericScore: z.coerce.number().nullable().optional(),
    medal: z.enum(['Gold', 'Silver', 'Bronze', 'Finisher', 'Special', '']).nullable().optional(),
    remarks: z.string().trim().max(500).nullable().optional(),
    isPublished: z.boolean().optional().default(true),
    editReason: z.string().trim().max(300).nullable().optional(),
  })
  .refine(
    (d) => Boolean(d.participantId || d.teamId || d.resultId),
    { message: 'Select a participant or team to record a result' }
  )
  .refine(
    (d) => !d.isPublished || Boolean(d.rank || (d.scoreOrTime && d.scoreOrTime.trim().length > 0)),
    {
      message: 'Published results require at least a rank or score/time value for completeness',
      path: ['scoreOrTime'],
    }
  );

export const publishResultsBodySchema = z.object({
  isPublished: z.boolean(),
});

export const certificateEligibilityBodySchema = z.object({
  eligibleMode: z.enum(['Confirmed', 'CheckedIn', 'ResultPublished']).default('Confirmed'),
  defaultTemplateId: z.coerce.number().int().positive().nullable().optional(),
});

export const issueCertificatesBodySchema = z.object({
  templateId: z.coerce.number().int().positive().nullable().optional(),
  type: z.enum(['Participation', 'Merit', 'Winner', 'Volunteer']).default('Participation'),
  participantIds: z.array(z.coerce.number().int().positive()).optional(),
  bulkEligible: z.boolean().optional().default(false),
  achievementText: z.string().trim().max(200).nullable().optional(),
});

export const reissueCertificateBodySchema = z.object({
  recipientName: z.string().trim().min(2).max(160).optional(),
  type: z.enum(['Participation', 'Merit', 'Winner', 'Volunteer']).optional(),
  achievementText: z.string().trim().max(200).nullable().optional(),
  categoryLabel: z.string().trim().max(100).nullable().optional(),
  status: z.enum(['Reissued', 'Revoked']).optional().default('Reissued'),
  remarks: z.string().trim().min(3, 'Provide a brief reason for reissue or status update').max(400),
});

export const organizerEventSponsorBodySchema = z.object({
  sponsorId: z.coerce.number().int().positive(),
  tier: z.string().trim().min(2).max(50).default('Partner'),
  amount: z.coerce.number().min(0).optional().nullable(),
  agreementUrl: z.string().trim().max(500).nullable().optional(),
  displayPosition: z.coerce.number().int().min(0).default(0),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const eventAlbumBodySchema = z.object({
  title: z.string().trim().min(2, 'Album title is required').max(160),
  description: z.string().trim().max(600).nullable().optional(),
  coverImageUrl: z.string().trim().max(500).nullable().optional(),
  isPublished: z.boolean().optional().default(true),
  displayOrder: z.coerce.number().int().min(0).default(0),
});

export const eventMediaBodySchema = z.object({
  albumId: z.coerce.number().int().positive(),
  title: z.string().trim().max(160).nullable().optional(),
  caption: z.string().trim().max(500).nullable().optional(),
  imageUrl: z.string().trim().min(1, 'Image URL is required').max(500),
  tags: z.array(z.string().trim().max(40)).optional().default([]),
  displayOrder: z.coerce.number().int().min(0).optional().default(0),
  isPublished: z.boolean().optional().default(true),
  isBanner: z.boolean().optional().default(false),
  setAsAlbumCover: z.boolean().optional().default(false),
  participantConsentConfirmed: z.boolean().refine((v) => v === true, {
    message: 'Participant imagery consent confirmation is required before storing event media',
  }),
});

export const updateGalleryMediaBodySchema = z.object({
  title: z.string().trim().max(160).nullable().optional(),
  caption: z.string().trim().max(500).nullable().optional(),
  tags: z.array(z.string().trim().max(40)).optional(),
  displayOrder: z.coerce.number().int().min(0).optional(),
  isPublished: z.boolean().optional(),
  isBanner: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  setAsAlbumCover: z.boolean().optional(),
  participantConsentConfirmed: z.boolean().optional(),
});

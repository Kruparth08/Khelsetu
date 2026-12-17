import { Router } from 'express';
import { z } from 'zod';
import { phase11And12Controller } from '../controllers/phase11_12.controller.js';
import { handleBulkGalleryUpload } from '../middleware/upload.middleware.js';
import validate from '../middleware/validate.js';
import { positiveIntParamSchema } from '../validators/common.validator.js';
import {
  certificateEligibilityBodySchema,
  eventAlbumBodySchema,
  eventMediaBodySchema,
  issueCertificatesBodySchema,
  organizerEventSponsorBodySchema,
  publishResultsBodySchema,
  reissueCertificateBodySchema,
  updateGalleryMediaBodySchema,
  upsertResultBodySchema,
} from '../validators/resultsCertificates.validator.js';

const certParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  certId: z.coerce.number().int().positive(),
});

const mediaParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  mediaId: z.coerce.number().int().positive(),
});

const sponsorIdParam = z.object({
  sponsorId: z.coerce.number().int().positive(),
});

/**
 * Shared Phase 11 & 12 sub-router for Event Organizers and Admins.
 */
export function createPhase11And12Router() {
  const router = Router();

  // Phase 11: Results & Certificates
  router.get(
    '/events/:id/results-workspace',
    validate({ params: positiveIntParamSchema }),
    phase11And12Controller.getResultsWorkspace
  );
  router.post(
    '/events/:id/results',
    validate({ params: positiveIntParamSchema, body: upsertResultBodySchema }),
    phase11And12Controller.upsertResult
  );
  router.post(
    '/events/:id/results/import-winners',
    validate({ params: positiveIntParamSchema }),
    phase11And12Controller.importWinners
  );
  router.patch(
    '/events/:id/results/publish',
    validate({ params: positiveIntParamSchema, body: publishResultsBodySchema }),
    phase11And12Controller.togglePublishResults
  );
  router.get(
    '/events/:id/results/export/csv',
    validate({ params: positiveIntParamSchema }),
    phase11And12Controller.exportResultsCsv
  );
  router.patch(
    '/events/:id/certificate-rules',
    validate({ params: positiveIntParamSchema, body: certificateEligibilityBodySchema }),
    phase11And12Controller.updateCertificateRules
  );
  router.post(
    '/events/:id/certificates/issue',
    validate({ params: positiveIntParamSchema, body: issueCertificatesBodySchema }),
    phase11And12Controller.issueCertificates
  );
  router.post(
    '/events/:id/certificates/:certId/reissue',
    validate({ params: certParamSchema, body: reissueCertificateBodySchema }),
    phase11And12Controller.reissueCertificate
  );
  router.get(
    '/events/:id/certificates/:certId/pdf',
    validate({ params: certParamSchema }),
    phase11And12Controller.downloadCertificatePdf
  );

  // Phase 12: Sponsors & Event Gallery
  router.get(
    '/sponsors/:sponsorId/history',
    validate({ params: sponsorIdParam }),
    phase11And12Controller.getSponsorHistory
  );
  router.get(
    '/events/:id/media-sponsors',
    validate({ params: positiveIntParamSchema }),
    phase11And12Controller.getMediaSponsorWorkspace
  );
  router.post(
    '/events/:id/sponsorships',
    validate({ params: positiveIntParamSchema, body: organizerEventSponsorBodySchema }),
    phase11And12Controller.linkEventSponsor
  );
  router.post(
    '/events/:id/gallery/albums',
    validate({ params: positiveIntParamSchema, body: eventAlbumBodySchema }),
    phase11And12Controller.createEventAlbum
  );
  router.post(
    '/events/:id/gallery/media',
    validate({ params: positiveIntParamSchema, body: eventMediaBodySchema }),
    phase11And12Controller.addEventMedia
  );
  router.post(
    '/events/:id/gallery/bulk-upload',
    validate({ params: positiveIntParamSchema }),
    handleBulkGalleryUpload,
    phase11And12Controller.bulkUploadEventMedia
  );
  router.patch(
    '/events/:id/gallery/media/:mediaId',
    validate({ params: mediaParamSchema, body: updateGalleryMediaBodySchema }),
    phase11And12Controller.updateEventMedia
  );
  router.delete(
    '/events/:id/gallery/media/:mediaId',
    validate({ params: mediaParamSchema }),
    phase11And12Controller.deleteEventMedia
  );

  return router;
}

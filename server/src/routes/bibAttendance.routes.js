import { Router } from 'express';
import { z } from 'zod';
import { bibAttendanceController } from '../controllers/bibAttendance.controller.js';
import validate from '../middleware/validate.js';
import {
  assignSingleBibBodySchema,
  bibConfigBodySchema,
  bulkAllocateBibBodySchema,
  manualAttendanceBodySchema,
  qrVerifyScanBodySchema,
} from '../validators/bibAttendance.validator.js';
import { positiveIntParamSchema } from '../validators/common.validator.js';

const regParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  regId: z.coerce.number().int().positive(),
});

/**
 * Shared sub-router for Phase 8 Event BIB Allocation & QR Attendance operations.
 * Access authorization is enforced inside bibAttendanceService per event and role.
 */
export function createEventBibAttendanceRouter() {
  const router = Router();

  router.get(
    '/events/:id/bib-attendance',
    validate({ params: positiveIntParamSchema }),
    bibAttendanceController.getWorkspace
  );
  router.patch(
    '/events/:id/bib-config',
    validate({ params: positiveIntParamSchema, body: bibConfigBodySchema }),
    bibAttendanceController.updateBibConfig
  );
  router.post(
    '/events/:id/bibs/assign',
    validate({ params: positiveIntParamSchema, body: assignSingleBibBodySchema }),
    bibAttendanceController.assignSingleBib
  );
  router.post(
    '/events/:id/bibs/bulk-allocate',
    validate({ params: positiveIntParamSchema, body: bulkAllocateBibBodySchema }),
    bibAttendanceController.bulkAllocateBibs
  );
  router.get(
    '/events/:id/bibs/export/csv',
    validate({ params: positiveIntParamSchema }),
    bibAttendanceController.exportBibCsv
  );
  router.post(
    '/events/:id/attendance/scan',
    validate({ params: positiveIntParamSchema, body: qrVerifyScanBodySchema }),
    bibAttendanceController.checkInByQr
  );
  router.post(
    '/events/:id/attendance/manual',
    validate({ params: positiveIntParamSchema, body: manualAttendanceBodySchema }),
    bibAttendanceController.manualCorrectAttendance
  );
  router.post(
    '/events/:id/registrations/:regId/reissue-qr',
    validate({ params: regParamSchema }),
    bibAttendanceController.reissueQrPass
  );
  router.get(
    '/events/:id/attendance/export/csv',
    validate({ params: positiveIntParamSchema }),
    bibAttendanceController.exportAttendanceCsv
  );

  return router;
}

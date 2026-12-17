import { Router } from 'express';
import { z } from 'zod';
import { phase13_14_15Controller } from '../controllers/phase13_14_15.controller.js';
import { handleVerificationDocUpload } from '../middleware/upload.middleware.js';
import validate from '../middleware/validate.js';
import { positiveIntParamSchema } from '../validators/common.validator.js';
import {
  budgetSettingsBodySchema,
  bulkEventMessageBodySchema,
  createExpenseBodySchema,
  updateExpenseBodySchema,
} from '../validators/phase13_14_15.validator.js';

const expenseParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  expenseId: z.coerce.number().int().positive(),
});

/**
 * Shared Phase 13 (Budget/Expenses) & Phase 14 (Bulk Participant Messaging) router for Organizers and Admins.
 */
export function createPhase13And14EventRouter() {
  const router = Router();

  router.get(
    '/events/:id/budget',
    validate({ params: positiveIntParamSchema }),
    phase13_14_15Controller.getBudgetWorkspace
  );
  router.put(
    '/events/:id/budget',
    validate({ params: positiveIntParamSchema, body: budgetSettingsBodySchema }),
    phase13_14_15Controller.updateBudgetSettings
  );
  router.post(
    '/events/:id/budget/expenses',
    validate({ params: positiveIntParamSchema, body: createExpenseBodySchema }),
    phase13_14_15Controller.createExpense
  );
  router.patch(
    '/events/:id/budget/expenses/:expenseId',
    validate({ params: expenseParamSchema, body: updateExpenseBodySchema }),
    phase13_14_15Controller.updateExpense
  );
  router.post(
    '/events/:id/budget/expenses/:expenseId/receipt',
    validate({ params: expenseParamSchema }),
    handleVerificationDocUpload,
    phase13_14_15Controller.uploadExpenseReceipt
  );

  router.post(
    '/events/:id/bulk-message',
    validate({ params: positiveIntParamSchema, body: bulkEventMessageBodySchema }),
    phase13_14_15Controller.sendBulkEventMessage
  );

  return router;
}

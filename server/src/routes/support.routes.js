import { Router } from 'express';
import { phase13_14_15Controller } from '../controllers/phase13_14_15.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import validate from '../middleware/validate.js';
import { positiveIntParamSchema } from '../validators/common.validator.js';
import {
  supportTicketCreateBodySchema,
  supportTicketRespondBodySchema,
} from '../validators/phase13_14_15.validator.js';

const router = Router();

router.use(authenticate);

router.get('/tickets', phase13_14_15Controller.listSupportTickets);
router.post(
  '/tickets',
  validate({ body: supportTicketCreateBodySchema }),
  phase13_14_15Controller.createSupportTicket
);
router.patch(
  '/tickets/:id/respond',
  validate({ params: positiveIntParamSchema, body: supportTicketRespondBodySchema }),
  phase13_14_15Controller.respondSupportTicket
);

export default router;

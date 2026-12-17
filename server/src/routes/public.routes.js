import { Router } from 'express';
import { phase11And12Controller } from '../controllers/phase11_12.controller.js';
import { publicController } from '../controllers/public.controller.js';
import { sensitiveAuthRateLimiter } from '../middleware/rateLimit.middleware.js';
import validate from '../middleware/validate.js';
import {
  contactInquirySchema,
  publicBlogsQuerySchema,
  publicEventsQuerySchema,
  publicGalleryQuerySchema,
} from '../validators/public.validator.js';

const router = Router();

router.get('/home', publicController.getHome);
router.get('/categories', publicController.listCategories);
router.get('/events', validate({ query: publicEventsQuerySchema }), publicController.listEvents);
router.get('/events/:slugOrId', publicController.getEventDetails);
router.get('/blogs', validate({ query: publicBlogsQuerySchema }), publicController.listBlogs);
router.get('/blogs/:slug', publicController.getBlogBySlug);
router.get('/gallery', validate({ query: publicGalleryQuerySchema }), publicController.listGallery);
router.get('/sponsors', publicController.listSponsors);
router.get('/faqs', publicController.listFaqs);
router.get('/leaderboards', phase11And12Controller.getPublicLeaderboards);
router.get('/certificates/verify/:code', phase11And12Controller.verifyCertificatePublic);
router.post(
  '/contact',
  sensitiveAuthRateLimiter,
  validate({ body: contactInquirySchema }),
  publicController.submitContactInquiry
);

export default router;

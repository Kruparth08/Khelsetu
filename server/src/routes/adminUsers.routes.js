import { Router } from 'express';
import { adminController } from '../controllers/admin.controller.js';
import { phase13_14_15Controller } from '../controllers/phase13_14_15.controller.js';
import { userController } from '../controllers/user.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { handleAdminImageUpload } from '../middleware/upload.middleware.js';
import validate from '../middleware/validate.js';
import { createEventBibAttendanceRouter } from './bibAttendance.routes.js';
import { createPhase13And14EventRouter } from './budgetAndMessaging.routes.js';
import { createOperationsRouter } from './operations.routes.js';
import { createPhase11And12Router } from './phase11_12.routes.js';
import { reportQuerySchema } from '../validators/phase13_14_15.validator.js';
import {
  adminEventCancelSchema,
  adminEventDecisionSchema,
  adminEventVisibilitySchema,
  adminFinanceQuerySchema,
  adminListEventsQuerySchema,
  adminRefundDecisionSchema,
  adminUpdateUserDetailsSchema,
  blogPostBodySchema,
  categoryBodySchema,
  certificateTemplateBodySchema,
  eventSponsorAssignSchema,
  feedbackModerationSchema,
  galleryAlbumBodySchema,
  galleryMediaBodySchema,
  inquiryStatusSchema,
  notificationTemplateBodySchema,
  platformSettingBodySchema,
  sponsorBodySchema,
  subcategoryBodySchema,
} from '../validators/admin.validator.js';
import { positiveIntParamSchema } from '../validators/common.validator.js';
import {
  adminAuditLogsQuerySchema,
  adminListUsersQuerySchema,
  adminUpdateUserRolesSchema,
  adminUpdateUserStatusSchema,
} from '../validators/user.validator.js';
import { z } from 'zod';

const categoryIdParam = z.object({
  categoryId: z.coerce.number().int().positive('Invalid category ID'),
});

const router = Router();

router.use(authenticate, authorize('Admin'));

// 4.1 Dashboard KPIs & Charts
router.get('/overview', adminController.getOverview);

// 4.2 User Management, Activity & Export
router.get('/users', validate({ query: adminListUsersQuerySchema }), userController.adminListUsers);
router.get('/users/export/csv', adminController.exportUsersCsv);
router.get('/users/:id', validate({ params: positiveIntParamSchema }), userController.adminGetUser);
router.get('/users/:id/activity', validate({ params: positiveIntParamSchema }), adminController.getUserDetails);
router.patch(
  '/users/:id/details',
  validate({ params: positiveIntParamSchema, body: adminUpdateUserDetailsSchema }),
  adminController.editUserDetails
);
router.patch(
  '/users/:id/status',
  validate({ params: positiveIntParamSchema, body: adminUpdateUserStatusSchema }),
  userController.adminUpdateStatus
);
router.patch(
  '/users/:id/roles',
  validate({ params: positiveIntParamSchema, body: adminUpdateUserRolesSchema }),
  userController.adminUpdateRoles
);
router.get('/audit-logs', validate({ query: adminAuditLogsQuerySchema }), userController.adminListAuditLogs);

// 4.3 Category & Subcategory Management
router.get('/categories', adminController.listCategories);
router.post('/categories', validate({ body: categoryBodySchema }), adminController.createCategory);
router.patch(
  '/categories/:id',
  validate({ params: positiveIntParamSchema, body: categoryBodySchema.partial() }),
  adminController.updateCategory
);
router.post(
  '/categories/:id/image',
  validate({ params: positiveIntParamSchema }),
  handleAdminImageUpload,
  adminController.uploadCategoryImage
);
router.delete('/categories/:id', validate({ params: positiveIntParamSchema }), adminController.deleteCategory);
router.post(
  '/categories/:categoryId/subcategories',
  validate({ params: categoryIdParam, body: subcategoryBodySchema }),
  adminController.createSubcategory
);
router.patch(
  '/subcategories/:id',
  validate({ params: positiveIntParamSchema, body: subcategoryBodySchema.partial() }),
  adminController.updateSubcategory
);

// 4.4 Event Administration & Approval Workflow
router.get('/events', validate({ query: adminListEventsQuerySchema }), adminController.listEvents);
router.get('/events/:id', validate({ params: positiveIntParamSchema }), adminController.getEventDetails);
router.post(
  '/events/:id/review',
  validate({ params: positiveIntParamSchema, body: adminEventDecisionSchema }),
  adminController.reviewEvent
);
router.patch(
  '/events/:id/visibility',
  validate({ params: positiveIntParamSchema, body: adminEventVisibilitySchema }),
  adminController.updateEventVisibility
);
router.post(
  '/events/:id/cancel',
  validate({ params: positiveIntParamSchema, body: adminEventCancelSchema }),
  adminController.cancelEvent
);
router.post(
  '/events/:id/sponsors',
  validate({ params: positiveIntParamSchema, body: eventSponsorAssignSchema }),
  adminController.assignEventSponsor
);

// 4.5 Sponsors, Gallery & Blogs
router.get('/sponsors', adminController.listSponsors);
router.post('/sponsors', validate({ body: sponsorBodySchema }), adminController.createSponsor);
router.patch(
  '/sponsors/:id',
  validate({ params: positiveIntParamSchema, body: sponsorBodySchema.partial() }),
  adminController.updateSponsor
);
router.post(
  '/sponsors/:id/logo',
  validate({ params: positiveIntParamSchema }),
  handleAdminImageUpload,
  adminController.uploadSponsorLogo
);

router.get('/gallery', adminController.listGallery);
router.post('/gallery/albums', validate({ body: galleryAlbumBodySchema }), adminController.createAlbum);
router.post('/gallery/media', validate({ body: galleryMediaBodySchema }), adminController.createGalleryMedia);
router.patch(
  '/gallery/media/:id',
  validate({ params: positiveIntParamSchema }),
  adminController.toggleGalleryMedia
);

router.post('/uploads/image', handleAdminImageUpload, adminController.uploadMediaAsset);

router.get('/blogs', adminController.listBlogs);
router.post('/blogs', validate({ body: blogPostBodySchema }), adminController.createBlog);
router.patch(
  '/blogs/:id',
  validate({ params: positiveIntParamSchema, body: blogPostBodySchema.partial() }),
  adminController.updateBlog
);

// 4.6 Feedback, Contact Inquiries & Platform Settings
router.get('/feedbacks', adminController.listFeedbacks);
router.patch(
  '/feedbacks/:id',
  validate({ params: positiveIntParamSchema, body: feedbackModerationSchema }),
  adminController.moderateFeedback
);
router.get('/inquiries', adminController.listInquiries);
router.patch(
  '/inquiries/:id',
  validate({ params: positiveIntParamSchema, body: inquiryStatusSchema }),
  adminController.updateInquiryStatus
);

router.get('/settings', adminController.getSettings);
router.patch('/settings', validate({ body: platformSettingBodySchema }), adminController.updateSettings);
router.post(
  '/certificate-templates',
  validate({ body: certificateTemplateBodySchema }),
  adminController.saveCertificateTemplate
);
router.patch(
  '/certificate-templates/:id',
  validate({ params: positiveIntParamSchema, body: certificateTemplateBodySchema.partial() }),
  adminController.saveCertificateTemplate
);
router.post(
  '/notification-templates',
  validate({ body: notificationTemplateBodySchema }),
  adminController.saveNotificationTemplate
);
router.patch(
  '/notification-templates/:id',
  validate({ params: positiveIntParamSchema, body: notificationTemplateBodySchema.partial() }),
  adminController.saveNotificationTemplate
);

// 4.7 Financial Administration
router.get(
  '/finance/transactions',
  validate({ query: adminFinanceQuerySchema }),
  adminController.listFinanceTransactions
);
router.get('/finance/refunds', adminController.listFinanceRefunds);
router.patch(
  '/finance/refunds/:refundId',
  validate({
    params: z.object({ refundId: z.coerce.number().int().positive() }),
    body: adminRefundDecisionSchema,
  }),
  adminController.decideFinanceRefund
);
router.get('/finance/export/csv', adminController.exportFinanceCsv);

// 15.1 & 15.3 Admin Reports & Analytics
router.get(
  '/analytics',
  validate({ query: reportQuerySchema }),
  phase13_14_15Controller.getAdminAnalytics
);
router.get(
  '/reports',
  validate({ query: reportQuerySchema }),
  phase13_14_15Controller.getAdminReport
);

router.use('/', createEventBibAttendanceRouter());
router.use('/', createOperationsRouter());
router.use('/', createPhase11And12Router());
router.use('/', createPhase13And14EventRouter());

export default router;

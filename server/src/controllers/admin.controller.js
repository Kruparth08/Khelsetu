import { adminContentService } from '../services/adminContent.service.js';
import { adminCoreService } from '../services/adminCore.service.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';

export const adminController = {
  async getOverview(_req, res, next) {
    try {
      const overview = await adminCoreService.getDashboardOverview();
      return sendSuccess(res, { message: 'Admin dashboard overview fetched', data: overview });
    } catch (err) {
      return next(err);
    }
  },

  async getUserDetails(req, res, next) {
    try {
      const data = await adminCoreService.getUserDetailsWithActivity(req.params.id);
      return sendSuccess(res, { message: 'User details and activity fetched', data });
    } catch (err) {
      return next(err);
    }
  },

  async editUserDetails(req, res, next) {
    try {
      const data = await adminCoreService.adminEditUserDetails(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'User details updated successfully', data });
    } catch (err) {
      return next(err);
    }
  },

  async exportUsersCsv(req, res, next) {
    try {
      const csv = await adminCoreService.exportPermittedUsersCsv(req.query);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="khelsetu-users.csv"');
      return res.status(200).send(csv);
    } catch (err) {
      return next(err);
    }
  },

  // --- Categories ---
  async listCategories(_req, res, next) {
    try {
      const categories = await adminCoreService.listCategories();
      return sendSuccess(res, { message: 'Categories fetched', data: { categories } });
    } catch (err) {
      return next(err);
    }
  },

  async createCategory(req, res, next) {
    try {
      const category = await adminCoreService.createCategory(req.user.id, req.body, {
        ipAddress: req.ip,
      });
      return sendCreated(res, { message: 'Category created', data: { category } });
    } catch (err) {
      return next(err);
    }
  },

  async updateCategory(req, res, next) {
    try {
      const category = await adminCoreService.updateCategory(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Category updated', data: { category } });
    } catch (err) {
      return next(err);
    }
  },

  async uploadCategoryImage(req, res, next) {
    try {
      const category = await adminCoreService.uploadCategoryImage(
        req.user.id,
        req.params.id,
        req.file,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Category image updated', data: { category } });
    } catch (err) {
      return next(err);
    }
  },

  async deleteCategory(req, res, next) {
    try {
      await adminCoreService.deleteCategory(req.user.id, req.params.id, {
        ipAddress: req.ip,
      });
      return sendSuccess(res, { message: 'Category deleted' });
    } catch (err) {
      return next(err);
    }
  },

  async createSubcategory(req, res, next) {
    try {
      const subcategory = await adminCoreService.createSubcategory(
        req.user.id,
        req.params.categoryId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, { message: 'Subcategory created', data: { subcategory } });
    } catch (err) {
      return next(err);
    }
  },

  async updateSubcategory(req, res, next) {
    try {
      const subcategory = await adminCoreService.updateSubcategory(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Subcategory updated', data: { subcategory } });
    } catch (err) {
      return next(err);
    }
  },

  // --- Events Administration ---
  async listEvents(req, res, next) {
    try {
      const { events, meta } = await adminCoreService.listEvents(req.query);
      return sendSuccess(res, { message: 'Events fetched', data: { events }, meta });
    } catch (err) {
      return next(err);
    }
  },

  async getEventDetails(req, res, next) {
    try {
      const event = await adminCoreService.getEventAdminDetails(req.params.id);
      return sendSuccess(res, { message: 'Event administration details fetched', data: { event } });
    } catch (err) {
      return next(err);
    }
  },

  async reviewEvent(req, res, next) {
    try {
      const event = await adminCoreService.reviewEventDecision(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: `Event decision recorded: ${req.body.decision}`,
        data: { event },
      });
    } catch (err) {
      return next(err);
    }
  },

  async updateEventVisibility(req, res, next) {
    try {
      const event = await adminCoreService.updateEventVisibility(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Event visibility updated', data: { event } });
    } catch (err) {
      return next(err);
    }
  },

  async cancelEvent(req, res, next) {
    try {
      const event = await adminCoreService.cancelEventControlled(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Event cancelled via controlled workflow', data: { event } });
    } catch (err) {
      return next(err);
    }
  },

  // --- Sponsors, Gallery, Blogs ---
  async listSponsors(_req, res, next) {
    try {
      const sponsors = await adminContentService.listSponsors();
      return sendSuccess(res, { message: 'Sponsors fetched', data: { sponsors } });
    } catch (err) {
      return next(err);
    }
  },

  async createSponsor(req, res, next) {
    try {
      const sponsor = await adminContentService.createSponsor(req.user.id, req.body, {
        ipAddress: req.ip,
      });
      return sendCreated(res, { message: 'Sponsor created', data: { sponsor } });
    } catch (err) {
      return next(err);
    }
  },

  async updateSponsor(req, res, next) {
    try {
      const sponsor = await adminContentService.updateSponsor(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Sponsor updated', data: { sponsor } });
    } catch (err) {
      return next(err);
    }
  },

  async uploadSponsorLogo(req, res, next) {
    try {
      const sponsor = await adminContentService.uploadSponsorLogo(
        req.user.id,
        req.params.id,
        req.file,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Sponsor logo updated', data: { sponsor } });
    } catch (err) {
      return next(err);
    }
  },

  async assignEventSponsor(req, res, next) {
    try {
      const assignment = await adminContentService.assignSponsorToEvent(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Event sponsor assigned', data: { assignment } });
    } catch (err) {
      return next(err);
    }
  },

  async listGallery(_req, res, next) {
    try {
      const data = await adminContentService.listGalleryAdmin();
      return sendSuccess(res, { message: 'Gallery fetched', data });
    } catch (err) {
      return next(err);
    }
  },

  async createAlbum(req, res, next) {
    try {
      const album = await adminContentService.createAlbum(req.user.id, req.body, {
        ipAddress: req.ip,
      });
      return sendCreated(res, { message: 'Gallery album created', data: { album } });
    } catch (err) {
      return next(err);
    }
  },

  async createGalleryMedia(req, res, next) {
    try {
      const media = await adminContentService.createGalleryMedia(req.user.id, req.body, {
        ipAddress: req.ip,
      });
      return sendCreated(res, { message: 'Gallery media added', data: { media } });
    } catch (err) {
      return next(err);
    }
  },

  async uploadMediaAsset(req, res, next) {
    try {
      const folder = String(req.query.folder || 'gallery').replace(/[^a-z0-9_-]/gi, '');
      const asset = await adminContentService.uploadImageAsset(
        req.user.id,
        req.file,
        folder || 'gallery',
        { ipAddress: req.ip }
      );
      return sendCreated(res, { message: 'Image asset uploaded', data: asset });
    } catch (err) {
      return next(err);
    }
  },

  async toggleGalleryMedia(req, res, next) {
    try {
      const media = await adminContentService.toggleGalleryMediaPublish(
        req.user.id,
        req.params.id,
        Boolean(req.body?.isPublished),
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Gallery media updated', data: { media } });
    } catch (err) {
      return next(err);
    }
  },

  async listBlogs(_req, res, next) {
    try {
      const blogs = await adminContentService.listBlogsAdmin();
      return sendSuccess(res, { message: 'Blogs fetched', data: { blogs } });
    } catch (err) {
      return next(err);
    }
  },

  async createBlog(req, res, next) {
    try {
      const blog = await adminContentService.createBlog(req.user.id, req.body, {
        ipAddress: req.ip,
      });
      return sendCreated(res, { message: 'Blog created', data: { blog } });
    } catch (err) {
      return next(err);
    }
  },

  async updateBlog(req, res, next) {
    try {
      const blog = await adminContentService.updateBlog(req.user.id, req.params.id, req.body, {
        ipAddress: req.ip,
      });
      return sendSuccess(res, { message: 'Blog updated', data: { blog } });
    } catch (err) {
      return next(err);
    }
  },

  // --- Feedback, Inquiries & Platform Settings ---
  async listFeedbacks(req, res, next) {
    try {
      const feedbacks = await adminContentService.listFeedbacks(req.query);
      return sendSuccess(res, { message: 'Feedbacks fetched', data: { feedbacks } });
    } catch (err) {
      return next(err);
    }
  },

  async moderateFeedback(req, res, next) {
    try {
      const feedback = await adminContentService.moderateFeedback(
        req.user.id,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Feedback moderated', data: { feedback } });
    } catch (err) {
      return next(err);
    }
  },

  async listInquiries(_req, res, next) {
    try {
      const inquiries = await adminContentService.listInquiries();
      return sendSuccess(res, { message: 'Inquiries fetched', data: { inquiries } });
    } catch (err) {
      return next(err);
    }
  },

  async updateInquiryStatus(req, res, next) {
    try {
      const inquiry = await adminContentService.updateInquiryStatus(
        req.user.id,
        req.params.id,
        req.body.status,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Inquiry status updated', data: { inquiry } });
    } catch (err) {
      return next(err);
    }
  },

  async getSettings(_req, res, next) {
    try {
      const bundle = await adminContentService.getPlatformSettingsBundle();
      return sendSuccess(res, { message: 'Platform settings fetched', data: bundle });
    } catch (err) {
      return next(err);
    }
  },

  async updateSettings(req, res, next) {
    try {
      const bundle = await adminContentService.updatePlatformSettings(req.user.id, req.body, {
        ipAddress: req.ip,
      });
      return sendSuccess(res, { message: 'Platform settings updated', data: bundle });
    } catch (err) {
      return next(err);
    }
  },

  async saveCertificateTemplate(req, res, next) {
    try {
      const template = await adminContentService.upsertCertificateTemplate(
        req.user.id,
        req.params.id || null,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Certificate template saved', data: { template } });
    } catch (err) {
      return next(err);
    }
  },

  async saveNotificationTemplate(req, res, next) {
    try {
      const template = await adminContentService.upsertNotificationTemplate(
        req.user.id,
        req.params.id || null,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Notification template saved', data: { template } });
    } catch (err) {
      return next(err);
    }
  },

  async listFinanceTransactions(req, res, next) {
    try {
      const data = await adminCoreService.listFinanceTransactions(req.query);
      return sendSuccess(res, {
        message: 'Financial transactions fetched',
        data: { transactions: data.transactions, totals: data.totals },
        meta: data.meta,
      });
    } catch (err) {
      return next(err);
    }
  },

  async listFinanceRefunds(_req, res, next) {
    try {
      const refunds = await adminCoreService.listRefundRequests();
      return sendSuccess(res, { message: 'Refund requests fetched', data: { refunds } });
    } catch (err) {
      return next(err);
    }
  },

  async decideFinanceRefund(req, res, next) {
    try {
      const refund = await adminCoreService.decideOrProcessRefund(
        req.user.id,
        req.params.refundId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: `Refund ${req.body.status.toLowerCase()}`,
        data: { refund },
      });
    } catch (err) {
      return next(err);
    }
  },

  async exportFinanceCsv(_req, res, next) {
    try {
      const csv = await adminCoreService.exportFinanceCsv();
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="khelsetu-finance.csv"');
      return res.status(200).send(csv);
    } catch (err) {
      return next(err);
    }
  },
};

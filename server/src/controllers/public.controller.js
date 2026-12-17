import { publicService } from '../services/public.service.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';

export const publicController = {
  async getHome(_req, res, next) {
    try {
      const data = await publicService.getHomepageData();
      return sendSuccess(res, { message: 'Homepage data fetched', data });
    } catch (err) {
      return next(err);
    }
  },

  async listCategories(_req, res, next) {
    try {
      const categories = await publicService.listCategories();
      return sendSuccess(res, {
        message: 'Categories fetched',
        data: { categories },
      });
    } catch (err) {
      return next(err);
    }
  },

  async listEvents(req, res, next) {
    try {
      const { events, facets, meta } = await publicService.listEvents(req.query);
      return sendSuccess(res, {
        message: 'Published events fetched',
        data: { events, facets },
        meta,
      });
    } catch (err) {
      return next(err);
    }
  },

  async getEventDetails(req, res, next) {
    try {
      const event = await publicService.getEventDetails(req.params.slugOrId);
      return sendSuccess(res, {
        message: 'Event details fetched',
        data: { event },
      });
    } catch (err) {
      return next(err);
    }
  },

  async listBlogs(req, res, next) {
    try {
      const { blogs, meta } = await publicService.listBlogs(req.query);
      return sendSuccess(res, {
        message: 'Published blogs fetched',
        data: { blogs },
        meta,
      });
    } catch (err) {
      return next(err);
    }
  },

  async getBlogBySlug(req, res, next) {
    try {
      const blog = await publicService.getBlogBySlug(req.params.slug);
      return sendSuccess(res, {
        message: 'Blog article fetched',
        data: { blog },
      });
    } catch (err) {
      return next(err);
    }
  },

  async listGallery(req, res, next) {
    try {
      const gallery = await publicService.listGallery(req.query);
      return sendSuccess(res, {
        message: 'Public gallery fetched',
        data: gallery,
      });
    } catch (err) {
      return next(err);
    }
  },

  async listSponsors(_req, res, next) {
    try {
      const sponsors = await publicService.listSponsors();
      return sendSuccess(res, {
        message: 'Sponsors fetched',
        data: { sponsors },
      });
    } catch (err) {
      return next(err);
    }
  },

  async listFaqs(_req, res, next) {
    try {
      const faqs = await publicService.listFaqs();
      return sendSuccess(res, {
        message: 'FAQs fetched',
        data: { faqs },
      });
    } catch (err) {
      return next(err);
    }
  },

  async submitContactInquiry(req, res, next) {
    try {
      const inquiry = await publicService.submitContactInquiry(req.body, {
        ipAddress: req.ip,
      });
      return sendCreated(res, {
        message: 'Thank you! Your inquiry has been received by the KhelSetu support team.',
        data: { inquiry },
      });
    } catch (err) {
      return next(err);
    }
  },
};

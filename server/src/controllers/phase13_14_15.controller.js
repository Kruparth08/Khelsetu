import { budgetService } from '../services/budget.service.js';
import { notificationService } from '../services/notification.service.js';
import { reportsAnalyticsService } from '../services/reportsAnalytics.service.js';
import { sendCreated, sendSuccess } from '../utils/apiResponse.js';

export const phase13_14_15Controller = {
  // === Phase 13: Event Budget & Expense Management ===
  async getBudgetWorkspace(req, res, next) {
    try {
      const includeArchived = req.query.includeArchived === 'true';
      const data = await budgetService.getEventBudgetWorkspace(
        req.user.id,
        req.user.roles,
        req.params.id,
        { includeArchived }
      );
      return sendSuccess(res, { message: 'Event budget workspace loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async updateBudgetSettings(req, res, next) {
    try {
      const budget = await budgetService.updateBudgetSettings(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Event target budget & projections saved', data: { budget } });
    } catch (err) {
      return next(err);
    }
  },

  async createExpense(req, res, next) {
    try {
      const expense = await budgetService.createExpense(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, { message: 'Expense line recorded', data: { expense } });
    } catch (err) {
      return next(err);
    }
  },

  async updateExpense(req, res, next) {
    try {
      const expense = await budgetService.updateExpense(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.params.expenseId,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Expense record updated', data: { expense } });
    } catch (err) {
      return next(err);
    }
  },

  async uploadExpenseReceipt(req, res, next) {
    try {
      const expense = await budgetService.uploadExpenseReceipt(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.params.expenseId,
        req.file,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Expense invoice/receipt uploaded', data: { expense } });
    } catch (err) {
      return next(err);
    }
  },

  // === Phase 14: Notifications, Preferences, Bulk Messaging & Support ===
  async listNotifications(req, res, next) {
    try {
      const data = await notificationService.listForUser(req.user.id, {
        unreadOnly: req.query.unreadOnly === 'true',
        page: Number(req.query.page || 1),
        limit: Number(req.query.limit || 20),
      });
      return sendSuccess(res, { message: 'Notifications loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async markNotificationRead(req, res, next) {
    try {
      const notification = await notificationService.markRead(req.user.id, req.params.id);
      return sendSuccess(res, { message: 'Notification marked read', data: { notification } });
    } catch (err) {
      return next(err);
    }
  },

  async markAllNotificationsRead(req, res, next) {
    try {
      const data = await notificationService.markAllRead(req.user.id);
      return sendSuccess(res, { message: 'All notifications marked read', data });
    } catch (err) {
      return next(err);
    }
  },

  async getNotificationPreferences(req, res, next) {
    try {
      const preferences = await notificationService.getPreferences(req.user.id);
      return sendSuccess(res, { message: 'Notification preferences loaded', data: { preferences } });
    } catch (err) {
      return next(err);
    }
  },

  async updateNotificationPreferences(req, res, next) {
    try {
      const preferences = await notificationService.updatePreferences(req.user.id, req.body);
      return sendSuccess(res, { message: 'Notification preferences updated', data: { preferences } });
    } catch (err) {
      return next(err);
    }
  },

  async retryNotificationEmail(req, res, next) {
    try {
      const notification = await notificationService.retryEmailDelivery(
        req.user.id,
        req.user.roles,
        req.params.id,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, {
        message: `Email delivery attempt status: ${notification.emailStatus}`,
        data: { notification },
      });
    } catch (err) {
      return next(err);
    }
  },

  async sendBulkEventMessage(req, res, next) {
    try {
      const data = await notificationService.sendBulkEventMessage(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendCreated(res, {
        message: `Dispatched notification to ${data.sentCount} recipient(s)`,
        data,
      });
    } catch (err) {
      return next(err);
    }
  },

  async listSupportTickets(req, res, next) {
    try {
      const data = await notificationService.listSupportTickets(req.user.id, req.user.roles);
      return sendSuccess(res, { message: 'Support tickets loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async createSupportTicket(req, res, next) {
    try {
      const ticket = await notificationService.createSupportTicket(req.user.id, req.body, {
        ipAddress: req.ip,
      });
      return sendCreated(res, {
        message: `Support ticket ${ticket.ticketCode} submitted`,
        data: { ticket },
      });
    } catch (err) {
      return next(err);
    }
  },

  async respondSupportTicket(req, res, next) {
    try {
      const ticket = await notificationService.respondSupportTicket(
        req.user.id,
        req.user.roles,
        req.params.id,
        req.body,
        { ipAddress: req.ip }
      );
      return sendSuccess(res, { message: 'Support ticket response recorded', data: { ticket } });
    } catch (err) {
      return next(err);
    }
  },

  // === Phase 15: Admin & Organizer Reports & Analytics ===
  async getAdminAnalytics(req, res, next) {
    try {
      const data = await reportsAnalyticsService.getAnalyticsSummary(req.query);
      return sendSuccess(res, { message: 'Admin analytics loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async getOrganizerAnalytics(req, res, next) {
    try {
      const data = await reportsAnalyticsService.getAnalyticsSummary(req.query, {
        organizerId: req.user.id,
      });
      return sendSuccess(res, { message: 'Organizer analytics loaded', data });
    } catch (err) {
      return next(err);
    }
  },

  async getAdminReport(req, res, next) {
    try {
      const result = await reportsAnalyticsService.buildRoleReport({
        roleScope: 'Admin',
        actorId: req.user.id,
        query: req.query,
      });
      if (result.format === 'csv') {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
        return res.status(200).send(result.csv);
      }
      if (result.format === 'pdf') {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
        return res.status(200).send(result.pdfBuffer);
      }
      return sendSuccess(res, { message: 'Report generated', data: { report: result.report } });
    } catch (err) {
      return next(err);
    }
  },

  async getOrganizerReport(req, res, next) {
    try {
      const result = await reportsAnalyticsService.buildRoleReport({
        roleScope: 'Organizer',
        actorId: req.user.id,
        query: req.query,
      });
      if (result.format === 'csv') {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
        return res.status(200).send(result.csv);
      }
      if (result.format === 'pdf') {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
        return res.status(200).send(result.pdfBuffer);
      }
      return sendSuccess(res, { message: 'Report generated', data: { report: result.report } });
    } catch (err) {
      return next(err);
    }
  },
};

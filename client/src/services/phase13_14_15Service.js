import { apiRequest } from './apiClient';

function buildQs(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export function createBudgetApi(basePrefix = '/api/organizer') {
  return {
    getWorkspace: (eventId, includeArchived = false) =>
      apiRequest(
        `${basePrefix}/events/${eventId}/budget${includeArchived ? '?includeArchived=true' : ''}`
      ),
    updateSettings: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/budget`, {
        method: 'PUT',
        body: payload,
      }),
    createExpense: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/budget/expenses`, {
        method: 'POST',
        body: payload,
      }),
    updateExpense: (eventId, expenseId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/budget/expenses/${expenseId}`, {
        method: 'PATCH',
        body: payload,
      }),
    uploadReceipt: (eventId, expenseId, file) => {
      const fd = new FormData();
      fd.append('document', file);
      return apiRequest(`${basePrefix}/events/${eventId}/budget/expenses/${expenseId}/receipt`, {
        method: 'POST',
        body: fd,
      });
    },
    sendBulkMessage: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/bulk-message`, {
        method: 'POST',
        body: payload,
      }),
  };
}

export const notificationService = {
  list: (params = {}) => apiRequest(`/api/notifications${buildQs(params)}`),
  markRead: (id) => apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => apiRequest('/api/notifications/read-all', { method: 'PATCH' }),
  getPreferences: () => apiRequest('/api/notifications/preferences'),
  updatePreferences: (payload) =>
    apiRequest('/api/notifications/preferences', { method: 'PUT', body: payload }),
  retryEmail: (id) => apiRequest(`/api/notifications/${id}/retry-email`, { method: 'POST' }),
};

export const supportService = {
  listTickets: () => apiRequest('/api/support/tickets'),
  createTicket: (payload) =>
    apiRequest('/api/support/tickets', { method: 'POST', body: payload }),
  respondTicket: (id, payload) =>
    apiRequest(`/api/support/tickets/${id}/respond`, { method: 'PATCH', body: payload }),
};

export function createReportsApi(role = 'organizer') {
  const prefix = role === 'admin' ? '/api/admin' : '/api/organizer';
  return {
    getAnalytics: (params = {}) => apiRequest(`${prefix}/analytics${buildQs(params)}`),
    getReport: (params = {}) => apiRequest(`${prefix}/reports${buildQs({ ...params, format: 'json' })}`),
    exportUrl: (params = {}, format = 'csv') =>
      `${prefix}/reports${buildQs({ ...params, format })}`,
  };
}

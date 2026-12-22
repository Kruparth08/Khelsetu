import { apiRequest } from './apiClient';

function qs(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== '' && v !== null && v !== undefined) sp.set(k, String(v));
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export const aiService = {
  previewEventPlanner: (payload) =>
    apiRequest('/api/ai/event-planner/preview', { method: 'POST', body: payload }),

  applyPlannerChecklist: (eventId, items) =>
    apiRequest(`/api/ai/events/${eventId}/planner/apply`, {
      method: 'POST',
      body: { items },
    }),

  getBudgetAssistant: (eventId) =>
    apiRequest(`/api/ai/events/${eventId}/budget-assistant`),

  getRecommendations: (params = {}) =>
    apiRequest(`/api/ai/recommendations${qs(params)}`),

  getRiskAlerts: (params = {}) =>
    apiRequest(`/api/ai/risk-alerts${qs(params)}`),

  generateReportSummary: (payload = {}) =>
    apiRequest('/api/ai/report-summary', { method: 'POST', body: payload }),

  askContextAssistant: (payload) =>
    apiRequest('/api/ai/assistant', { method: 'POST', body: payload }),

  findConsentedPhotos: (params = {}) =>
    apiRequest(`/api/ai/photo-finder${qs(params)}`),
};

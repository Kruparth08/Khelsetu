import { apiRequest } from './apiClient';

export const participantService = {
  getProfile: () => apiRequest('/api/participant/profile'),
  updateProfile: (payload) =>
    apiRequest('/api/participant/profile', { method: 'PATCH', body: payload }),
  uploadIdDocument: (file) => {
    const fd = new FormData();
    fd.append('document', file);
    return apiRequest('/api/participant/profile/id-document', { method: 'POST', body: fd });
  },

  getOverview: () => apiRequest('/api/participant/overview'),

  registerForEvent: (eventId, payload) =>
    apiRequest(`/api/participant/events/${eventId}/register`, {
      method: 'POST',
      body: payload,
    }),
  uploadRegistrationDoc: (file) => {
    const fd = new FormData();
    fd.append('image', file);
    return apiRequest('/api/participant/uploads/document', { method: 'POST', body: fd });
  },
  verifyPayment: (registrationId, payload) =>
    apiRequest(`/api/participant/registrations/${registrationId}/verify-payment`, {
      method: 'POST',
      body: payload,
    }),
  failPayment: (registrationId, payload) =>
    apiRequest(`/api/participant/registrations/${registrationId}/fail-payment`, {
      method: 'POST',
      body: payload,
    }),
  retryPayment: (registrationId) =>
    apiRequest(`/api/participant/registrations/${registrationId}/retry-payment`, {
      method: 'POST',
    }),
  getReceipt: (registrationId) =>
    apiRequest(`/api/participant/registrations/${registrationId}/receipt`),

  getRegistrationDetails: (id) => apiRequest(`/api/participant/registrations/${id}`),
  cancelRegistration: (id, reason) =>
    apiRequest(`/api/participant/registrations/${id}/cancel`, {
      method: 'POST',
      body: { reason },
    }),
  submitRefund: (id, reason) =>
    apiRequest(`/api/participant/registrations/${id}/refund`, {
      method: 'POST',
      body: { reason },
    }),
  submitFeedback: (eventId, payload) =>
    apiRequest(`/api/participant/events/${eventId}/feedback`, {
      method: 'POST',
      body: payload,
    }),

  listTeams: () => apiRequest('/api/participant/teams'),
  createTeam: (payload) =>
    apiRequest('/api/participant/teams', { method: 'POST', body: payload }),
  inviteMember: (teamId, invitedEmail) =>
    apiRequest(`/api/participant/teams/${teamId}/invite`, {
      method: 'POST',
      body: { invitedEmail },
    }),
  respondInvitation: (invitationId, decision) =>
    apiRequest(`/api/participant/invitations/${invitationId}/respond`, {
      method: 'POST',
      body: { decision },
    }),
};

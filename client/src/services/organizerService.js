import { apiRequest } from './apiClient';

function qs(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export const organizerService = {
  getProfile: () => apiRequest('/api/organizer/profile'),
  updateProfile: (payload) =>
    apiRequest('/api/organizer/profile', { method: 'PATCH', body: payload }),
  uploadLogo: (file) => {
    const fd = new FormData();
    fd.append('image', file);
    return apiRequest('/api/organizer/profile/logo', { method: 'POST', body: fd });
  },
  uploadVerificationDoc: (file) => {
    const fd = new FormData();
    fd.append('document', file);
    return apiRequest('/api/organizer/profile/verification-doc', { method: 'POST', body: fd });
  },

  getOverview: () => apiRequest('/api/organizer/overview'),
  getWizardRefData: () => apiRequest('/api/organizer/wizard-ref'),

  listEvents: (params = {}) => apiRequest(`/api/organizer/events${qs(params)}`),
  createDraft: (payload) =>
    apiRequest('/api/organizer/events', { method: 'POST', body: payload }),
  updateDraft: (id, payload) =>
    apiRequest(`/api/organizer/events/${id}/draft`, { method: 'PUT', body: payload }),
  deleteDraft: (id) =>
    apiRequest(`/api/organizer/events/${id}/draft`, { method: 'DELETE' }),
  submitEvent: (id) =>
    apiRequest(`/api/organizer/events/${id}/submit`, { method: 'POST' }),
  uploadEventImage: (file) => {
    const fd = new FormData();
    fd.append('image', file);
    return apiRequest('/api/organizer/uploads/image', { method: 'POST', body: fd });
  },

  getEventWorkspace: (id, params = {}) =>
    apiRequest(`/api/organizer/events/${id}/workspace${qs(params)}`),
  updateManagedEvent: (id, payload) =>
    apiRequest(`/api/organizer/events/${id}/manage`, { method: 'PATCH', body: payload }),
  addSchedule: (id, payload) =>
    apiRequest(`/api/organizer/events/${id}/schedules`, { method: 'POST', body: payload }),
  assignVolunteer: (id, payload) =>
    apiRequest(`/api/organizer/events/${id}/volunteers`, { method: 'POST', body: payload }),
  updateVolunteerAssignment: (id, assignmentId, payload) =>
    apiRequest(`/api/organizer/events/${id}/volunteers/${assignmentId}`, {
      method: 'PATCH',
      body: payload,
    }),
  sendAnnouncement: (id, payload) =>
    apiRequest(`/api/organizer/events/${id}/announcements`, { method: 'POST', body: payload }),
  decideRefund: (id, refundId, status) =>
    apiRequest(`/api/organizer/events/${id}/refunds/${refundId}`, {
      method: 'PATCH',
      body: { status },
    }),
  linkSponsor: (id, payload) =>
    apiRequest(`/api/organizer/events/${id}/sponsors`, { method: 'POST', body: payload }),
  addRegistrationField: (id, payload) =>
    apiRequest(`/api/organizer/events/${id}/registration-fields`, {
      method: 'POST',
      body: payload,
    }),
  removeRegistrationField: (id, fieldId) =>
    apiRequest(`/api/organizer/events/${id}/registration-fields/${fieldId}`, {
      method: 'DELETE',
    }),
  promoteWaitlist: (id, regId) =>
    apiRequest(`/api/organizer/events/${id}/waitlist/${regId}/promote`, {
      method: 'POST',
    }),

  // Phase 9 Volunteer Directory, History & Tasks
  browseVolunteerDirectory: (params = {}) =>
    apiRequest(`/api/organizer/volunteers/directory${qs(params)}`),
  getVolunteerHistory: (volunteerId) =>
    apiRequest(`/api/organizer/volunteers/${volunteerId}/history`),
  createVolunteerTask: (eventId, assignmentId, payload) =>
    apiRequest(`/api/organizer/events/${eventId}/volunteers/${assignmentId}/tasks`, {
      method: 'POST',
      body: payload,
    }),
  updateVolunteerTask: (eventId, taskId, payload) =>
    apiRequest(`/api/organizer/events/${eventId}/tasks/${taskId}`, {
      method: 'PATCH',
      body: payload,
    }),
};

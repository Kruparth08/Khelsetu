import { apiRequest } from './apiClient';

function qs(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
}

/**
 * Shared BIB Allocation & QR Attendance API client builder for Organizer and Admin portals.
 */
export function createBibAttendanceApi(basePrefix = '/api/organizer') {
  return {
    getWorkspace: (eventId, params = {}) =>
      apiRequest(`${basePrefix}/events/${eventId}/bib-attendance${qs(params)}`),
    updateBibConfig: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/bib-config`, {
        method: 'PATCH',
        body: payload,
      }),
    assignSingleBib: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/bibs/assign`, {
        method: 'POST',
        body: payload,
      }),
    bulkAllocateBibs: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/bibs/bulk-allocate`, {
        method: 'POST',
        body: payload,
      }),
    scanQrCheckIn: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/attendance/scan`, {
        method: 'POST',
        body: payload,
      }),
    manualCorrectAttendance: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/attendance/manual`, {
        method: 'POST',
        body: payload,
      }),
    reissueQrPass: (eventId, regId) =>
      apiRequest(`${basePrefix}/events/${eventId}/registrations/${regId}/reissue-qr`, {
        method: 'POST',
      }),
    exportBibCsvUrl: (eventId) => `${basePrefix}/events/${eventId}/bibs/export/csv`,
    exportAttendanceCsvUrl: (eventId) => `${basePrefix}/events/${eventId}/attendance/export/csv`,
  };
}

export const volunteerService = {
  getOverview: () => apiRequest('/api/volunteer/overview'),
  getProfile: () => apiRequest('/api/volunteer/profile'),
  updateProfile: (payload) =>
    apiRequest('/api/volunteer/profile', { method: 'PATCH', body: payload }),
  applyForEvent: (eventId, payload = {}) =>
    apiRequest(`/api/volunteer/events/${eventId}/apply`, { method: 'POST', body: payload }),
  respondAssignment: (assignmentId, payload) =>
    apiRequest(`/api/volunteer/assignments/${assignmentId}/respond`, {
      method: 'POST',
      body: payload,
    }),
  checkInOrOut: (assignmentId, payload) =>
    apiRequest(`/api/volunteer/assignments/${assignmentId}/check-in-out`, {
      method: 'POST',
      body: payload,
    }),
  updateTaskStatus: (taskId, payload) =>
    apiRequest(`/api/volunteer/tasks/${taskId}/status`, { method: 'PATCH', body: payload }),
  submitFeedback: (payload) =>
    apiRequest('/api/volunteer/feedback', { method: 'POST', body: payload }),
  getEventAttendance: (eventId, params = {}) =>
    apiRequest(`/api/volunteer/events/${eventId}/attendance${qs(params)}`),
  scanQrCheckIn: (eventId, payload) =>
    apiRequest(`/api/volunteer/events/${eventId}/attendance/scan`, {
      method: 'POST',
      body: payload,
    }),
};

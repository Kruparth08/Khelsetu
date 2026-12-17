import { apiRequest } from './apiClient';

/**
 * Shared Phase 10 Operations, Scheduling, Tournament, Venue, Checklist & Control Panel API client.
 */
export function createOperationsApi(basePrefix = '/api/organizer') {
  return {
    getControlPanel: (eventId) => apiRequest(`${basePrefix}/events/${eventId}/control-panel`),

    // 10.1 Schedule
    createSession: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/schedule/sessions`, {
        method: 'POST',
        body: payload,
      }),
    updateSession: (eventId, sessionId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/schedule/sessions/${sessionId}`, {
        method: 'PATCH',
        body: payload,
      }),
    deleteSession: (eventId, sessionId) =>
      apiRequest(`${basePrefix}/events/${eventId}/schedule/sessions/${sessionId}`, {
        method: 'DELETE',
      }),
    publishSchedule: (eventId, payload = {}) =>
      apiRequest(`${basePrefix}/events/${eventId}/schedule/publish`, {
        method: 'POST',
        body: payload,
      }),

    // 10.2 Tournament & Matches
    createRound: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/tournament/rounds`, {
        method: 'POST',
        body: payload,
      }),
    generateFixtures: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/tournament/generate`, {
        method: 'POST',
        body: payload,
      }),
    createMatch: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/tournament/matches`, {
        method: 'POST',
        body: payload,
      }),
    updateMatch: (eventId, matchId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/tournament/matches/${matchId}`, {
        method: 'PATCH',
        body: payload,
      }),

    // 10.3 Venues
    listVenues: () => apiRequest(`${basePrefix}/venues`),
    createVenue: (payload) =>
      apiRequest(`${basePrefix}/venues`, { method: 'POST', body: payload }),
    updateVenue: (venueId, payload) =>
      apiRequest(`${basePrefix}/venues/${venueId}`, { method: 'PATCH', body: payload }),

    // 10.4 Checklist
    createChecklistItem: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/checklist`, { method: 'POST', body: payload }),
    updateChecklistItem: (eventId, itemId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/checklist/${itemId}`, {
        method: 'PATCH',
        body: payload,
      }),

    // 10.5 Emergency Contacts & Incidents
    updateEmergencyContacts: (eventId, contacts) =>
      apiRequest(`${basePrefix}/events/${eventId}/emergency-contacts`, {
        method: 'PATCH',
        body: { contacts },
      }),
    reportIncident: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/incidents`, { method: 'POST', body: payload }),
    updateIncident: (eventId, incidentId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/incidents/${incidentId}`, {
        method: 'PATCH',
        body: payload,
      }),
  };
}

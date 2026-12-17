import { apiRequest } from './apiClient';

function qs(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export function createPhase11And12Api(basePrefix = '/api/organizer') {
  return {
    // 11.1 & 11.3
    getResultsWorkspace: (eventId) =>
      apiRequest(`${basePrefix}/events/${eventId}/results-workspace`),
    upsertResult: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/results`, { method: 'POST', body: payload }),
    importTournamentWinners: (eventId) =>
      apiRequest(`${basePrefix}/events/${eventId}/results/import-winners`, { method: 'POST' }),
    togglePublishResults: (eventId, isPublished) =>
      apiRequest(`${basePrefix}/events/${eventId}/results/publish`, {
        method: 'PATCH',
        body: { isPublished },
      }),
    exportResultsCsvUrl: (eventId) => `${basePrefix}/events/${eventId}/results/export/csv`,
    updateCertificateRules: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/certificate-rules`, {
        method: 'PATCH',
        body: payload,
      }),
    issueCertificates: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/certificates/issue`, {
        method: 'POST',
        body: payload,
      }),
    reissueCertificate: (eventId, certId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/certificates/${certId}/reissue`, {
        method: 'POST',
        body: payload,
      }),
    certificatePdfUrl: (eventId, certId) =>
      `${basePrefix}/events/${eventId}/certificates/${certId}/pdf`,

    // 12.1 & 12.2
    getSponsorHistory: (sponsorId) =>
      apiRequest(`${basePrefix}/sponsors/${sponsorId}/history`),
    getMediaSponsorWorkspace: (eventId) =>
      apiRequest(`${basePrefix}/events/${eventId}/media-sponsors`),
    linkEventSponsor: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/sponsorships`, {
        method: 'POST',
        body: payload,
      }),
    createAlbum: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/gallery/albums`, {
        method: 'POST',
        body: payload,
      }),
    addMedia: (eventId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/gallery/media`, {
        method: 'POST',
        body: payload,
      }),
    bulkUploadMedia: (eventId, { albumId, files, participantConsentConfirmed, tags }) => {
      const fd = new FormData();
      fd.append('albumId', String(albumId));
      fd.append('participantConsentConfirmed', String(Boolean(participantConsentConfirmed)));
      if (tags) fd.append('tags', tags);
      for (const f of files) {
        fd.append('images', f);
      }
      return apiRequest(`${basePrefix}/events/${eventId}/gallery/bulk-upload`, {
        method: 'POST',
        body: fd,
      });
    },
    updateMedia: (eventId, mediaId, payload) =>
      apiRequest(`${basePrefix}/events/${eventId}/gallery/media/${mediaId}`, {
        method: 'PATCH',
        body: payload,
      }),
    deleteMedia: (eventId, mediaId) =>
      apiRequest(`${basePrefix}/events/${eventId}/gallery/media/${mediaId}`, {
        method: 'DELETE',
      }),
  };
}

export const publicPhase11Service = {
  getLeaderboards: (params = {}) => apiRequest(`/api/public/leaderboards${qs(params)}`),
  verifyCertificate: (code) =>
    apiRequest(`/api/public/certificates/verify/${encodeURIComponent(code)}`),
};

export const participantPhase11Service = {
  getAchievements: () => apiRequest('/api/participant/achievements'),
  certificatePdfUrl: (certId) => `/api/participant/certificates/${certId}/pdf`,
};

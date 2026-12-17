import { apiRequest } from './apiClient';

export const authService = {
  register: (payload) =>
    apiRequest('/api/auth/register', { method: 'POST', body: payload }),

  login: (payload) =>
    apiRequest('/api/auth/login', { method: 'POST', body: payload }),

  refresh: () =>
    apiRequest('/api/auth/refresh', { method: 'POST' }),

  logout: () =>
    apiRequest('/api/auth/logout', { method: 'POST' }),

  me: () =>
    apiRequest('/api/auth/me'),

  verifyEmail: (payload) =>
    apiRequest('/api/auth/verify-email', { method: 'POST', body: payload }),

  resendVerification: (payload) =>
    apiRequest('/api/auth/resend-verification', { method: 'POST', body: payload }),

  forgotPassword: (payload) =>
    apiRequest('/api/auth/forgot-password', { method: 'POST', body: payload }),

  resetPassword: (payload) =>
    apiRequest('/api/auth/reset-password', { method: 'POST', body: payload }),

  changePassword: (payload) =>
    apiRequest('/api/auth/change-password', { method: 'POST', body: payload }),

  deactivateAccount: (payload) =>
    apiRequest('/api/auth/deactivate', { method: 'POST', body: payload }),

  getProfile: () =>
    apiRequest('/api/users/profile'),

  updateProfile: (payload) =>
    apiRequest('/api/users/profile', { method: 'PATCH', body: payload }),

  uploadProfilePhoto: (file) => {
    const formData = new FormData();
    formData.append('photo', file);
    return apiRequest('/api/users/profile-photo', {
      method: 'POST',
      body: formData,
    });
  },

  adminListUsers: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/api/admin/users${suffix}`);
  },

  adminUpdateUserStatus: (userId, payload) =>
    apiRequest(`/api/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: payload,
    }),

  adminUpdateUserRoles: (userId, payload) =>
    apiRequest(`/api/admin/users/${userId}/roles`, {
      method: 'PATCH',
      body: payload,
    }),

  adminListAuditLogs: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/api/admin/audit-logs${suffix}`);
  },
};

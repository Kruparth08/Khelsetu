import { apiRequest } from './apiClient';

function qs(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export const adminService = {
  // 4.1 Overview
  getOverview: () => apiRequest('/api/admin/overview'),

  // 4.2 User Details, Activity & CSV Export
  getUserActivity: (userId) => apiRequest(`/api/admin/users/${userId}/activity`),
  editUserDetails: (userId, payload) =>
    apiRequest(`/api/admin/users/${userId}/details`, { method: 'PATCH', body: payload }),
  exportUsersCsvUrl: (params = {}) => `/api/admin/users/export/csv${qs(params)}`,

  // 4.3 Categories & Subcategories
  listCategories: () => apiRequest('/api/admin/categories'),
  createCategory: (payload) =>
    apiRequest('/api/admin/categories', { method: 'POST', body: payload }),
  updateCategory: (id, payload) =>
    apiRequest(`/api/admin/categories/${id}`, { method: 'PATCH', body: payload }),
  uploadCategoryImage: (id, file) => {
    const fd = new FormData();
    fd.append('image', file);
    return apiRequest(`/api/admin/categories/${id}/image`, { method: 'POST', body: fd });
  },
  deleteCategory: (id) =>
    apiRequest(`/api/admin/categories/${id}`, { method: 'DELETE' }),
  createSubcategory: (categoryId, payload) =>
    apiRequest(`/api/admin/categories/${categoryId}/subcategories`, {
      method: 'POST',
      body: payload,
    }),
  updateSubcategory: (id, payload) =>
    apiRequest(`/api/admin/subcategories/${id}`, { method: 'PATCH', body: payload }),

  // 4.4 Event Administration
  listEvents: (params = {}) => apiRequest(`/api/admin/events${qs(params)}`),
  getEventDetails: (id) => apiRequest(`/api/admin/events/${id}`),
  reviewEvent: (id, payload) =>
    apiRequest(`/api/admin/events/${id}/review`, { method: 'POST', body: payload }),
  updateEventVisibility: (id, payload) =>
    apiRequest(`/api/admin/events/${id}/visibility`, { method: 'PATCH', body: payload }),
  cancelEvent: (id, payload) =>
    apiRequest(`/api/admin/events/${id}/cancel`, { method: 'POST', body: payload }),
  assignEventSponsor: (eventId, payload) =>
    apiRequest(`/api/admin/events/${eventId}/sponsors`, { method: 'POST', body: payload }),

  // 4.5 Sponsors, Gallery, Blogs
  listSponsors: () => apiRequest('/api/admin/sponsors'),
  createSponsor: (payload) =>
    apiRequest('/api/admin/sponsors', { method: 'POST', body: payload }),
  updateSponsor: (id, payload) =>
    apiRequest(`/api/admin/sponsors/${id}`, { method: 'PATCH', body: payload }),
  uploadSponsorLogo: (id, file) => {
    const fd = new FormData();
    fd.append('image', file);
    return apiRequest(`/api/admin/sponsors/${id}/logo`, { method: 'POST', body: fd });
  },

  listGallery: () => apiRequest('/api/admin/gallery'),
  createAlbum: (payload) =>
    apiRequest('/api/admin/gallery/albums', { method: 'POST', body: payload }),
  createGalleryMedia: (payload) =>
    apiRequest('/api/admin/gallery/media', { method: 'POST', body: payload }),
  toggleGalleryMedia: (id, isPublished) =>
    apiRequest(`/api/admin/gallery/media/${id}`, {
      method: 'PATCH',
      body: { isPublished },
    }),
  uploadImageAsset: (file, folder = 'gallery') => {
    const fd = new FormData();
    fd.append('image', file);
    return apiRequest(`/api/admin/uploads/image${qs({ folder })}`, {
      method: 'POST',
      body: fd,
    });
  },

  listBlogs: () => apiRequest('/api/admin/blogs'),
  createBlog: (payload) =>
    apiRequest('/api/admin/blogs', { method: 'POST', body: payload }),
  updateBlog: (id, payload) =>
    apiRequest(`/api/admin/blogs/${id}`, { method: 'PATCH', body: payload }),

  // 4.6 Feedback, Inquiries & Settings
  listFeedbacks: (params = {}) => apiRequest(`/api/admin/feedbacks${qs(params)}`),
  moderateFeedback: (id, payload) =>
    apiRequest(`/api/admin/feedbacks/${id}`, { method: 'PATCH', body: payload }),
  listInquiries: () => apiRequest('/api/admin/inquiries'),
  updateInquiryStatus: (id, status) =>
    apiRequest(`/api/admin/inquiries/${id}`, { method: 'PATCH', body: { status } }),
  getSettings: () => apiRequest('/api/admin/settings'),
  updateSettings: (payload) =>
    apiRequest('/api/admin/settings', { method: 'PATCH', body: payload }),
  saveCertificateTemplate: (id, payload) =>
    apiRequest(
      id ? `/api/admin/certificate-templates/${id}` : '/api/admin/certificate-templates',
      { method: id ? 'PATCH' : 'POST', body: payload }
    ),
  saveNotificationTemplate: (id, payload) =>
    apiRequest(
      id ? `/api/admin/notification-templates/${id}` : '/api/admin/notification-templates',
      { method: id ? 'PATCH' : 'POST', body: payload }
    ),

  // 4.7 Financial Administration
  listFinanceTransactions: (params = {}) =>
    apiRequest(`/api/admin/finance/transactions${qs(params)}`),
  listFinanceRefunds: () => apiRequest('/api/admin/finance/refunds'),
  decideFinanceRefund: (refundId, payload) =>
    apiRequest(`/api/admin/finance/refunds/${refundId}`, {
      method: 'PATCH',
      body: payload,
    }),
  exportFinanceCsvUrl: () => '/api/admin/finance/export/csv',
};

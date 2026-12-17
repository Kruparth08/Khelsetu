import { apiRequest } from './apiClient';

function toQueryString(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== false) {
      qs.set(key, String(val));
    }
  });
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export const publicService = {
  getHome: () => apiRequest('/api/public/home'),
  getCategories: () => apiRequest('/api/public/categories'),
  listEvents: (params = {}) => apiRequest(`/api/public/events${toQueryString(params)}`),
  getEventDetails: (slugOrId) => apiRequest(`/api/public/events/${encodeURIComponent(slugOrId)}`),
  listBlogs: (params = {}) => apiRequest(`/api/public/blogs${toQueryString(params)}`),
  getBlogBySlug: (slug) => apiRequest(`/api/public/blogs/${encodeURIComponent(slug)}`),
  getGallery: (params = {}) => apiRequest(`/api/public/gallery${toQueryString(params)}`),
  listSponsors: () => apiRequest('/api/public/sponsors'),
  listFaqs: () => apiRequest('/api/public/faqs'),
  submitContactInquiry: (payload) =>
    apiRequest('/api/public/contact', { method: 'POST', body: payload }),
};

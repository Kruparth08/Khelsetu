const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export class ApiClientError extends Error {
  constructor(message, { status = 500, code = 'API_ERROR', errors = null } = {}) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export async function apiRequest(path, options = {}) {
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const shouldJsonStringify =
    options.body !== undefined &&
    options.body !== null &&
    !isFormData &&
    typeof options.body !== 'string' &&
    !(typeof Blob !== 'undefined' && options.body instanceof Blob) &&
    !(typeof URLSearchParams !== 'undefined' && options.body instanceof URLSearchParams);

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  const response = await fetch(url, {
    credentials: 'include',
    ...options,
    body: shouldJsonStringify ? JSON.stringify(options.body) : options.body,
    headers,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiClientError(payload?.message || `Request failed with status ${response.status}`, {
      status: response.status,
      code: payload?.code || 'REQUEST_FAILED',
      errors: payload?.errors || null,
    });
  }

  return payload;
}

export default apiRequest;

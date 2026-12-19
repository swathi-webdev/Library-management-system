import axios from 'axios';

const rawApiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '');

// Ignore protected Vercel preview URLs (Frontend/vercel.json proxies /api/* on the same origin)
const isProtectedPreviewUrl = /^https?:\/\/library-management-system-4sb7-[a-z0-9]+\.vercel\.app$/i.test(
  rawApiBaseUrl
);

export const apiBaseUrl = isProtectedPreviewUrl ? '' : rawApiBaseUrl;

let unauthorizedHandler = null;

/**
 * Register a callback invoked when a protected API request returns 401 Unauthorized.
 */
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

/**
 * Centralized Axios instance configured for HttpOnly cookie JWT authentication.
 */
const apiClient = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// Intercept 401 responses on protected endpoints so expired sessions redirect to /login
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    // Skip redirect callback during login attempts or initial session restoration
    const isAuthCheckOrLogin =
      requestUrl.includes('/api/auth/login') || requestUrl.includes('/api/auth/me');

    if (status === 401 && !isAuthCheckOrLogin && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler();
    }

    return Promise.reject(error);
  }
);

export async function fetchSystemHealth() {
  const response = await apiClient.get('/api/health');
  return response.data;
}

export default apiClient;

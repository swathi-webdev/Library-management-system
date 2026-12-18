import apiClient from './api';

/** Authenticate an admin user and receive an HttpOnly JWT cookie. */
export async function loginAdmin(credentials) {
  const response = await apiClient.post('/api/auth/login', credentials);
  return response.data;
}

/** Clear the HttpOnly authentication cookie on the server. */
export async function logoutAdmin() {
  const response = await apiClient.post('/api/auth/logout');
  return response.data;
}

/** Fetch the currently signed-in admin profile using the active cookie session. */
export async function fetchCurrentUser() {
  const response = await apiClient.get('/api/auth/me');
  return response.data;
}

/** Update the authenticated admin user's password after verifying the current one. */
export async function changePassword(payload) {
  const response = await apiClient.post('/api/auth/change-password', payload);
  return response.data;
}

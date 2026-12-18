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

/** List administrator accounts (requires authenticated admin session). */
export async function fetchAdminAccounts() {
  const response = await apiClient.get('/api/auth/admins');
  return response.data;
}

/** Create a new administrator login account securely with bcrypt hashing. */
export async function createAdminAccount(payload) {
  const response = await apiClient.post('/api/auth/admins', payload);
  return response.data;
}

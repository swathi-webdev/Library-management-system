import apiClient from './api';

/** Fetch paginated library members filtered by search, program level, department, or status. */
export async function fetchMembers(params = {}) {
  const response = await apiClient.get('/api/members', { params });
  return response.data;
}

/** Fetch distinct departments, optionally scoped by UG/PG program level. */
export async function fetchMemberDepartments(params = {}) {
  const response = await apiClient.get('/api/members/departments', { params });
  return response.data;
}

/** Fetch a member's profile along with borrowing history and fine summary. */
export async function fetchMemberById(memberId) {
  const response = await apiClient.get(`/api/members/${memberId}`);
  return response.data;
}

/** Register a new library member. */
export async function createMember(payload) {
  const response = await apiClient.post('/api/members', payload);
  return response.data;
}

/** Update an existing member's profile or membership status. */
export async function updateMember(memberId, payload) {
  const response = await apiClient.put(`/api/members/${memberId}`, payload);
  return response.data;
}

/** Delete a member if they have no active loans or borrowing history. */
export async function deleteMember(memberId) {
  const response = await apiClient.delete(`/api/members/${memberId}`);
  return response.data;
}

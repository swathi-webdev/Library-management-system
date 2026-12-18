import apiClient from './api';

/** Fetch paginated book issue records filtered by search, status, or overdue flag. */
export async function fetchIssues(params = {}) {
  const response = await apiClient.get('/api/issues', { params });
  return response.data;
}

/** Fetch currently issued books whose return_due_date has passed. */
export async function fetchOverdueIssues(params = {}) {
  const response = await apiClient.get('/api/issues/overdue', { params });
  return response.data;
}

/** Fetch a single book issue record by issue_id. */
export async function fetchIssueById(issueId) {
  const response = await apiClient.get(`/api/issues/${issueId}`);
  return response.data;
}

/** Issue an available book copy to an active member inside a DB transaction. */
export async function issueBook(payload) {
  const response = await apiClient.post('/api/issues', payload);
  return response.data;
}

/** Process a book return, restore inventory, and store any ₹5/day overdue fine. */
export async function returnBook(issueId, payload) {
  const response = await apiClient.post(`/api/issues/${issueId}/return`, payload);
  return response.data;
}

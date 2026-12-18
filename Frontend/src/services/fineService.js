import apiClient from './api';

/** Fetch outstanding or paid fine records along with aggregate fine totals. */
export async function fetchFines(params = {}) {
  const response = await apiClient.get('/api/fines', { params });
  return response.data;
}

/** Fetch the append-only ledger of all fine payment transactions. */
export async function fetchFinePayments(params = {}) {
  const response = await apiClient.get('/api/fines/payments', { params });
  return response.data;
}

/** Fetch fine issues and payment history scoped to a single member. */
export async function fetchMemberFines(memberId) {
  const response = await apiClient.get(`/api/fines/member/${memberId}`);
  return response.data;
}

/** Record a full or partial fine payment without overwriting older payments. */
export async function recordFinePayment(payload) {
  const response = await apiClient.post('/api/fines/payments', payload);
  return response.data;
}

import apiClient from './api';

/** Fetch live dashboard KPIs, 6-month circulation data, top books, and recent activity. */
export async function fetchDashboardData() {
  const response = await apiClient.get('/api/reports/dashboard');
  return response.data;
}

/** Fetch All Books or Available Books report with optional search and date range. */
export async function fetchBooksReport(params = {}) {
  const response = await apiClient.get('/api/reports/books', { params });
  return response.data;
}

/** Fetch currently issued books report. */
export async function fetchIssuedBooksReport(params = {}) {
  const response = await apiClient.get('/api/reports/issued-books', { params });
  return response.data;
}

/** Fetch overdue books report with accrued ₹5/day fine estimates. */
export async function fetchOverdueBooksReport(params = {}) {
  const response = await apiClient.get('/api/reports/overdue-books', { params });
  return response.data;
}

/** Fetch complete member borrowing history report. */
export async function fetchMemberHistoryReport(params = {}) {
  const response = await apiClient.get('/api/reports/member-history', { params });
  return response.data;
}

/** Fetch fine collections report filtered by payment date range and search. */
export async function fetchFineCollectionsReport(params = {}) {
  const response = await apiClient.get('/api/reports/fine-collections', { params });
  return response.data;
}

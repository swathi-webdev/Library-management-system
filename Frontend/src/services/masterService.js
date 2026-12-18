import apiClient from './api';

/** Fetch setup readiness counts and all Departments, Designations, and Book Categories. */
export async function fetchMastersOverview() {
  const response = await apiClient.get('/api/masters/overview');
  return response.data;
}

/** Fetch department/degree course masters (optionally active-only and filtered by program_level). */
export async function fetchMasterDepartments(activeOnly = false, programLevel = '') {
  const params = { active_only: activeOnly };
  if (programLevel) {
    params.program_level = programLevel;
  }
  const response = await apiClient.get('/api/masters/departments', { params });
  return response.data;
}

export async function createMasterDepartment(payload) {
  const response = await apiClient.post('/api/masters/departments', payload);
  return response.data;
}

export async function updateMasterDepartment(departmentId, payload) {
  const response = await apiClient.put(`/api/masters/departments/${departmentId}`, payload);
  return response.data;
}

export async function deleteMasterDepartment(departmentId) {
  const response = await apiClient.delete(`/api/masters/departments/${departmentId}`);
  return response.data;
}

/** Fetch designation masters (optionally active-only for member registration). */
export async function fetchMasterDesignations(activeOnly = false) {
  const response = await apiClient.get('/api/masters/designations', {
    params: { active_only: activeOnly },
  });
  return response.data;
}

export async function createMasterDesignation(payload) {
  const response = await apiClient.post('/api/masters/designations', payload);
  return response.data;
}

export async function updateMasterDesignation(designationId, payload) {
  const response = await apiClient.put(`/api/masters/designations/${designationId}`, payload);
  return response.data;
}

export async function deleteMasterDesignation(designationId) {
  const response = await apiClient.delete(`/api/masters/designations/${designationId}`);
  return response.data;
}

/** Fetch book category masters (optionally active-only for book forms). */
export async function fetchMasterCategories(activeOnly = false) {
  const response = await apiClient.get('/api/masters/categories', {
    params: { active_only: activeOnly },
  });
  return response.data;
}

export async function createMasterCategory(payload) {
  const response = await apiClient.post('/api/masters/categories', payload);
  return response.data;
}

export async function updateMasterCategory(categoryId, payload) {
  const response = await apiClient.put(`/api/masters/categories/${categoryId}`, payload);
  return response.data;
}

export async function deleteMasterCategory(categoryId) {
  const response = await apiClient.delete(`/api/masters/categories/${categoryId}`);
  return response.data;
}

import apiClient from './api';

/** Fetch paginated books filtered by search query, category, or availability. */
export async function fetchBooks(params = {}) {
  const response = await apiClient.get('/api/books', { params });
  return response.data;
}

/** Fetch distinct book categories from the catalog for filter dropdowns. */
export async function fetchBookCategories() {
  const response = await apiClient.get('/api/books/categories');
  return response.data;
}

/** Fetch full details for a single book by primary key. */
export async function fetchBookById(bookId) {
  const response = await apiClient.get(`/api/books/${bookId}`);
  return response.data;
}

/** Resolve a scanned library barcode (LIB-XXXXXX), QR code payload, or ISBN to a book record. */
export async function lookupBookByBarcode(scanCode) {
  const response = await apiClient.get('/api/books/lookup', {
    params: { code: String(scanCode).trim() },
  });
  return response.data;
}

/** Create a new book entry in MySQL. */
export async function createBook(payload) {
  const response = await apiClient.post('/api/books', payload);
  return response.data;
}

/** Update an existing book's metadata and copy quantities. */
export async function updateBook(bookId, payload) {
  const response = await apiClient.put(`/api/books/${bookId}`, payload);
  return response.data;
}

/** Delete a book if it has no active or historical borrowing records. */
export async function deleteBook(bookId) {
  const response = await apiClient.delete(`/api/books/${bookId}`);
  return response.data;
}

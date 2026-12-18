/**
 * Format numeric monetary amounts in Indian Rupees.
 */
export function formatCurrency(amount) {
  const numeric = Number(amount || 0);
  return `₹${numeric.toFixed(2)}`;
}

/**
 * Format an ISO date string (YYYY-MM-DD or timestamp) for clean table display.
 */
export function formatDate(value) {
  if (!value) {
    return '-';
  }
  const dateObj = new Date(value);
  if (Number.isNaN(dateObj.getTime())) {
    return String(value);
  }
  return new Intl.DateTimeFormat('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(dateObj);
}

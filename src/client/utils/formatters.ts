// Centralized formatting utilities for Loyalty Program Web Application
// Author: Khairulanuar Khaidir
// Monetary presentation standard: Malaysian Ringgit (RM / MYR)

/**
 * Format numeric value to Malaysian Ringgit standard currency (e.g. RM149.50)
 */
export function formatCurrency(amount: number | string | undefined | null): string {
  if (amount === undefined || amount === null || isNaN(Number(amount))) {
    return 'RM0.00';
  }
  const numeric = Number(amount);
  return `RM${numeric.toLocaleString('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

/**
 * Format ISO date string into readable format (e.g. 27 Aug 2026)
 */
export function formatDate(dateString: string | undefined | null): string {
  if (!dateString) return '—';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return String(dateString);
    return d.toLocaleDateString('en-MY', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return String(dateString);
  }
}

/**
 * Format ISO date with timestamp (e.g. 27 Aug 2026, 03:45 PM)
 */
export function formatDateTime(dateString: string | undefined | null): string {
  if (!dateString) return '—';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return String(dateString);
    return d.toLocaleDateString('en-MY', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return String(dateString);
  }
}

import type { BillingFrequency } from '@/types/domain';

export function parseIsoDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function formatIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysInUtcMonth(year: number, monthIndexZero: number): number {
  return new Date(Date.UTC(year, monthIndexZero + 1, 0)).getUTCDate();
}

/**
 * Adds months with month-end & leap-year clamping (e.g., Jan 31 + 1 mo -> Feb 28 or Feb 29).
 */
export function addMonthsClamped(dateStr: string, months: number, anchorDay?: number): string {
  const base = parseIsoDate(dateStr);
  const originalDay = anchorDay ?? base.getUTCDate();
  const targetTotalMonths = base.getUTCFullYear() * 12 + base.getUTCMonth() + months;
  const targetYear = Math.floor(targetTotalMonths / 12);
  const targetMonth = ((targetTotalMonths % 12) + 12) % 12;
  const maxDay = daysInUtcMonth(targetYear, targetMonth);
  const clampedDay = Math.min(originalDay, maxDay);
  return formatIsoDate(new Date(Date.UTC(targetYear, targetMonth, clampedDay)));
}

export function addDaysUtc(dateStr: string, days: number): string {
  const d = parseIsoDate(dateStr);
  d.setUTCDate(d.getUTCDate() + days);
  return formatIsoDate(d);
}

export function advanceBillingDate(
  currentDate: string,
  frequency: BillingFrequency,
  customIntervalDays?: number,
  anchorDay?: number,
): string {
  switch (frequency) {
    case 'WEEKLY':
      return addDaysUtc(currentDate, 7);
    case 'MONTHLY':
      return addMonthsClamped(currentDate, 1, anchorDay);
    case 'QUARTERLY':
      return addMonthsClamped(currentDate, 3, anchorDay);
    case 'HALF_YEARLY':
      return addMonthsClamped(currentDate, 6, anchorDay);
    case 'YEARLY':
      return addMonthsClamped(currentDate, 12, anchorDay);
    case 'CUSTOM':
      return addDaysUtc(currentDate, Math.max(1, customIntervalDays ?? 30));
  }
}

export function diffDays(fromIso: string, toIso: string): number {
  const from = parseIsoDate(fromIso).getTime();
  const to = parseIsoDate(toIso).getTime();
  return Math.round((to - from) / (1000 * 60 * 60 * 24));
}

export function formatShortDate(dateStr: string): string {
  const date = parseIsoDate(dateStr);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatMonthLabel(year: number, monthIndexZero: number): string {
  return new Date(Date.UTC(year, monthIndexZero, 1)).toLocaleDateString('en-IN', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  });
}


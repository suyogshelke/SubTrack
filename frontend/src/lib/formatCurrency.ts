import type { BillingFrequency, CurrencyCode } from '@/types/domain';

/**
 * Reference FX rates relative to INR (base).
 * Production backend fetches timestamped ECB/RBI reference rates into PostgreSQL/Redis.
 */
const INR_PER_UNIT: Record<CurrencyCode, number> = {
  INR: 1,
  USD: 84.5,
  EUR: 91.2,
  GBP: 107.4,
};

export const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; locale: string; label: string }
> = {
  INR: { symbol: '₹', locale: 'en-IN', label: 'Indian Rupee (₹)' },
  USD: { symbol: '$', locale: 'en-US', label: 'US Dollar ($)' },
  EUR: { symbol: '€', locale: 'de-DE', label: 'Euro (€)' },
  GBP: { symbol: '£', locale: 'en-GB', label: 'British Pound (£)' },
};

/**
 * Integer-paise/cent safe rounding to 2 decimal places to prevent floating-point drift.
 */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
): number {
  if (from === to) return roundMoney(amount);
  const inInr = amount * INR_PER_UNIT[from];
  return roundMoney(inInr / INR_PER_UNIT[to]);
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode = 'INR',
  options?: { compact?: boolean; decimals?: number },
): string {
  const meta = CURRENCY_META[currency];
  const decimals = options?.decimals ?? (Math.abs(amount) >= 1000 && currency === 'INR' ? 0 : 2);
  return new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency,
    notation: options?.compact ? 'compact' : 'standard',
    minimumFractionDigits: options?.compact ? 0 : decimals,
    maximumFractionDigits: options?.compact ? 1 : decimals,
  }).format(roundMoney(amount));
}

export function toMonthlyEquivalent(
  amount: number,
  frequency: BillingFrequency,
  customIntervalDays?: number,
): number {
  switch (frequency) {
    case 'WEEKLY':
      return roundMoney((amount * 52) / 12);
    case 'MONTHLY':
      return roundMoney(amount);
    case 'QUARTERLY':
      return roundMoney(amount / 3);
    case 'HALF_YEARLY':
      return roundMoney(amount / 6);
    case 'YEARLY':
      return roundMoney(amount / 12);
    case 'CUSTOM': {
      const days = customIntervalDays && customIntervalDays > 0 ? customIntervalDays : 30;
      return roundMoney((amount * (365.25 / 12)) / days);
    }
  }
}

export function toAnnualEquivalent(
  amount: number,
  frequency: BillingFrequency,
  customIntervalDays?: number,
): number {
  return roundMoney(toMonthlyEquivalent(amount, frequency, customIntervalDays) * 12);
}

export function frequencyLabel(
  frequency: BillingFrequency,
  customIntervalDays?: number,
): string {
  switch (frequency) {
    case 'WEEKLY':
      return 'Weekly';
    case 'MONTHLY':
      return 'Monthly';
    case 'QUARTERLY':
      return 'Quarterly';
    case 'HALF_YEARLY':
      return 'Half-Yearly';
    case 'YEARLY':
      return 'Yearly';
    case 'CUSTOM':
      return `Every ${customIntervalDays ?? 30}d`;
  }
}


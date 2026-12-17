import { formatMoney } from './formatCurrency';
import type { Subscription } from '@/types/domain';

function escapeIcsText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\n/g, '\\n');
}

export function buildSubscriptionsIcs(subscriptions: Subscription[]): string {
  const active = subscriptions.filter(
    (s) => s.status === 'ACTIVE' || s.status === 'TRIAL',
  );
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const events = active.map((sub) => {
    const dt = sub.nextBillingDate.replace(/-/g, '');
    const title =
      sub.status === 'TRIAL'
        ? `[Trial Ending] ${sub.name} (${formatMoney(sub.amount, sub.currency)})`
        : `[Renewal] ${sub.name} (${formatMoney(sub.amount, sub.currency)})`;

    return [
      'BEGIN:VEVENT',
      `UID:subtrack-${sub.id}@subtrack.io`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dt}`,
      `SUMMARY:${escapeIcsText(title)}`,
      `DESCRIPTION:${escapeIcsText(`Provider: ${sub.provider} | Cycle: ${sub.billingFrequency} | Payment: ${sub.paymentMethodLabel}`)}`,
      'END:VEVENT',
    ].join('\r\n');
  });

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SubTrack//Smart Renewal Calendar//EN',
    'CALSCALE:GREGORIAN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');
}

export function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}


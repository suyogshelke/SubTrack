import { addMonthsClamped, diffDays } from './dateUtils';
import type { BillingFrequency, CapabilityGroup, CurrencyCode } from '@/types/domain';

export interface DiscoveredCsvSubscription {
  merchantKey: string;
  suggestedName: string;
  provider: string;
  categoryId: string;
  capabilityGroup: CapabilityGroup;
  amount: number;
  currency: CurrencyCode;
  billingFrequency: BillingFrequency;
  lastChargedDate: string;
  predictedNextBilling: string;
  occurrences: number;
  confidence: 'High' | 'Medium';
}

interface ParsedRow {
  date: string;
  description: string;
  amount: number;
  currency: CurrencyCode;
}

const KNOWN_CATALOG: Array<{
  pattern: RegExp;
  name: string;
  provider: string;
  categoryId: string;
  capabilityGroup: CapabilityGroup;
}> = [
  { pattern: /jio\s*hotstar|jiohotstar|hotstar/i, name: 'JioHotstar (Disney+ Hotstar)', provider: 'Reliance Jio / Hotstar', categoryId: 'cat-entertainment', capabilityGroup: 'VIDEO_STREAMING' },
  { pattern: /jio\s*fiber|jio\s*postpaid|airtel/i, name: 'Telecom / Broadband Bundle', provider: 'Telecom Provider', categoryId: 'cat-entertainment', capabilityGroup: 'VIDEO_STREAMING' },
  { pattern: /canva/i, name: 'Canva Pro', provider: 'Canva', categoryId: 'cat-design', capabilityGroup: 'DESIGN_SUITE' },
  { pattern: /netflix/i, name: 'Netflix', provider: 'Netflix', categoryId: 'cat-entertainment', capabilityGroup: 'VIDEO_STREAMING' },
  { pattern: /spotify/i, name: 'Spotify Premium', provider: 'Spotify', categoryId: 'cat-music', capabilityGroup: 'MUSIC_STREAMING' },
  { pattern: /google\s*\*?one|google storage/i, name: 'Google One', provider: 'Google', categoryId: 'cat-cloud', capabilityGroup: 'CLOUD_STORAGE' },
  { pattern: /dropbox/i, name: 'Dropbox Plus', provider: 'Dropbox', categoryId: 'cat-cloud', capabilityGroup: 'CLOUD_STORAGE' },
  { pattern: /github/i, name: 'GitHub Pro', provider: 'GitHub', categoryId: 'cat-developer', capabilityGroup: 'DEV_PLATFORM' },
  { pattern: /adobe/i, name: 'Adobe Creative Cloud', provider: 'Adobe', categoryId: 'cat-design', capabilityGroup: 'DESIGN_SUITE' },
  { pattern: /figma/i, name: 'Figma Professional', provider: 'Figma', categoryId: 'cat-design', capabilityGroup: 'DESIGN_SUITE' },
  { pattern: /chatgpt|openai/i, name: 'ChatGPT Plus', provider: 'OpenAI', categoryId: 'cat-ai', capabilityGroup: 'AI_COPILOT' },
  { pattern: /microsoft\s*365|office\s*365/i, name: 'Microsoft 365', provider: 'Microsoft', categoryId: 'cat-productivity', capabilityGroup: 'PRODUCTIVITY_SUITE' },
  { pattern: /slack/i, name: 'Slack Business+', provider: 'Slack', categoryId: 'cat-productivity', capabilityGroup: 'TEAM_CHAT' },
  { pattern: /zoom/i, name: 'Zoom Workplace', provider: 'Zoom', categoryId: 'cat-productivity', capabilityGroup: 'PRODUCTIVITY_SUITE' },
  { pattern: /notion/i, name: 'Notion Plus', provider: 'Notion', categoryId: 'cat-productivity', capabilityGroup: 'PRODUCTIVITY_SUITE' },
  { pattern: /amazon\s*prime/i, name: 'Amazon Prime', provider: 'Amazon', categoryId: 'cat-entertainment', capabilityGroup: 'VIDEO_STREAMING' },
];

export const SAMPLE_BANK_STATEMENT_CSV = `date,description,amount,currency
2026-10-05,NETFLIX.COM ENTERTAINMENT MUMBAI,649.00,INR
2026-11-05,NETFLIX.COM ENTERTAINMENT MUMBAI,649.00,INR
2026-12-05,NETFLIX.COM ENTERTAINMENT MUMBAI,649.00,INR
2026-10-12,SPOTIFY INDIA RECURRING,119.00,INR
2026-11-12,SPOTIFY INDIA RECURRING,119.00,INR
2026-12-12,SPOTIFY INDIA RECURRING,119.00,INR
2026-10-18,OPENAI *CHATGPT SUBSCR,20.00,USD
2026-11-18,OPENAI *CHATGPT SUBSCR,20.00,USD
2026-12-18,OPENAI *CHATGPT SUBSCR,20.00,USD
2026-11-22,ZOMATO ORDER #98213,485.00,INR
2026-12-01,SWIGGY INSTAMART,312.00,INR
`;

function normalizeMerchant(desc: string): string {
  return desc
    .toUpperCase()
    .replace(/[#*\d]+/g, ' ')
    .replace(/\b(MUMBAI|BANGALORE|BENGALURU|INDIA|RECURRING|SUBSCR|AUTOPAY)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function discoverRecurringFromCsv(csvText: string): DiscoveredCsvSubscription[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const rows: ParsedRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(',').map((p) => p.trim().replace(/^"|"$/g, ''));
    if (parts.length < 3) continue;
    const [date, description, rawAmount, rawCurrency] = parts;
    const amount = Math.abs(Number(rawAmount));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(amount) || amount <= 0) {
      continue;
    }
    const currency: CurrencyCode =
      rawCurrency === 'USD' || rawCurrency === 'EUR' || rawCurrency === 'GBP'
        ? rawCurrency
        : 'INR';
    rows.push({ date, description, amount, currency });
  }

  const grouped = new Map<string, ParsedRow[]>();
  for (const row of rows) {
    const key = normalizeMerchant(row.description);
    if (!key) continue;
    const list = grouped.get(key) ?? [];
    list.push(row);
    grouped.set(key, list);
  }

  const discovered: DiscoveredCsvSubscription[] = [];
  for (const [merchantKey, txns] of grouped.entries()) {
    if (txns.length < 2) continue;
    const sorted = [...txns].sort((a, b) => a.date.localeCompare(b.date));
    const intervals: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      intervals.push(diffDays(sorted[i - 1].date, sorted[i].date));
    }
    const avgGap = intervals.reduce((a, b) => a + b, 0) / intervals.length;

    let frequency: BillingFrequency | null = null;
    if (avgGap >= 5 && avgGap <= 9) frequency = 'WEEKLY';
    else if (avgGap >= 26 && avgGap <= 33) frequency = 'MONTHLY';
    else if (avgGap >= 85 && avgGap <= 95) frequency = 'QUARTERLY';
    else if (avgGap >= 355 && avgGap <= 370) frequency = 'YEARLY';

    if (!frequency) continue;

    const latest = sorted[sorted.length - 1];
    const catalogMatch = KNOWN_CATALOG.find((k) => k.pattern.test(latest.description));
    const predictedNext = addMonthsClamped(
      latest.date,
      frequency === 'MONTHLY' ? 1 : frequency === 'QUARTERLY' ? 3 : frequency === 'YEARLY' ? 12 : 0,
    );

    discovered.push({
      merchantKey,
      suggestedName: catalogMatch?.name ?? merchantKey,
      provider: catalogMatch?.provider ?? merchantKey,
      categoryId: catalogMatch?.categoryId ?? 'cat-productivity',
      capabilityGroup: catalogMatch?.capabilityGroup ?? 'OTHER',
      amount: latest.amount,
      currency: latest.currency,
      billingFrequency: frequency,
      lastChargedDate: latest.date,
      predictedNextBilling: frequency === 'WEEKLY' ? latest.date : predictedNext,
      occurrences: sorted.length,
      confidence: sorted.length >= 3 ? 'High' : 'Medium',
    });
  }

  return discovered;
}


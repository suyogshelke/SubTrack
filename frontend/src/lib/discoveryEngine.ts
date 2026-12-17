import type {
  BillingFrequency,
  BusinessLicense,
  CapabilityGroup,
  CurrencyCode,
  DiscoveredSubscriptionItem,
  DiscoverySearchResponse,
  Subscription,
  SubscriptionStatus,
} from '@/types/domain';

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const CONSUMER_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.in',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'icloud.com',
  'me.com',
  'proton.me',
  'protonmail.com',
]);

interface TemplateItem {
  serviceName: string;
  provider: string;
  categoryId: string;
  capabilityGroup: CapabilityGroup;
  amount: number;
  currency: CurrencyCode;
  billingFrequency: BillingFrequency;
  offsetDays: number;
  status: SubscriptionStatus;
  paymentMethodLabel: string;
  sourceLabel: string;
  targetScope: 'PERSONAL' | 'BUSINESS';
  suggestedSeats: number;
  notes: string;
}

const MOBILE_CATALOG: TemplateItem[] = [
  {
    serviceName: 'JioFiber Home + OTT',
    provider: 'Reliance Jio',
    categoryId: 'cat-entertainment',
    capabilityGroup: 'VIDEO_STREAMING',
    amount: 999,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    offsetDays: 6,
    status: 'ACTIVE',
    paymentMethodLabel: 'Jio AutoPay UPI',
    sourceLabel: 'Telecom & UPI Mandate',
    targetScope: 'PERSONAL',
    suggestedSeats: 1,
    notes: 'Active broadband & OTT bundle linked to mobile number',
  },
  {
    serviceName: 'Disney+ Hotstar Super',
    provider: 'Hotstar',
    categoryId: 'cat-entertainment',
    capabilityGroup: 'VIDEO_STREAMING',
    amount: 899,
    currency: 'INR',
    billingFrequency: 'YEARLY',
    offsetDays: 18,
    status: 'ACTIVE',
    paymentMethodLabel: 'PhonePe AutoPay',
    sourceLabel: 'UPI AutoPay Registry',
    targetScope: 'PERSONAL',
    suggestedSeats: 1,
    notes: 'Annual streaming plan registered to mobile number',
  },
  {
    serviceName: 'Spotify Premium Individual',
    provider: 'Spotify',
    categoryId: 'cat-music',
    capabilityGroup: 'MUSIC_STREAMING',
    amount: 119,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    offsetDays: 9,
    status: 'ACTIVE',
    paymentMethodLabel: 'GPay AutoPay',
    sourceLabel: 'UPI AutoPay Registry',
    targetScope: 'PERSONAL',
    suggestedSeats: 1,
    notes: 'Audio plan active on mobile mandate',
  },
  {
    serviceName: 'Google One 2 TB',
    provider: 'Google',
    categoryId: 'cat-cloud',
    capabilityGroup: 'CLOUD_STORAGE',
    amount: 650,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    offsetDays: 13,
    status: 'ACTIVE',
    paymentMethodLabel: 'Play Store UPI',
    sourceLabel: 'Carrier & Play Billing',
    targetScope: 'PERSONAL',
    suggestedSeats: 1,
    notes: 'Cloud backup tied to primary mobile number',
  },
  {
    serviceName: 'YouTube Premium',
    provider: 'Google',
    categoryId: 'cat-entertainment',
    capabilityGroup: 'VIDEO_STREAMING',
    amount: 149,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    offsetDays: 11,
    status: 'ACTIVE',
    paymentMethodLabel: 'GPay AutoPay',
    sourceLabel: 'UPI AutoPay Registry',
    targetScope: 'PERSONAL',
    suggestedSeats: 1,
    notes: 'Ad-free YouTube + YouTube Music recurring mandate',
  },
];

const PERSONAL_EMAIL_CATALOG: TemplateItem[] = [
  {
    serviceName: 'Netflix Premium 4K',
    provider: 'Netflix',
    categoryId: 'cat-entertainment',
    capabilityGroup: 'VIDEO_STREAMING',
    amount: 649,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    offsetDays: 5,
    status: 'ACTIVE',
    paymentMethodLabel: 'HDFC Visa ••4219',
    sourceLabel: 'Email Receipt Match',
    targetScope: 'PERSONAL',
    suggestedSeats: 1,
    notes: 'Recurring video streaming billing receipt detected',
  },
  {
    serviceName: 'Spotify Premium Duo',
    provider: 'Spotify',
    categoryId: 'cat-music',
    capabilityGroup: 'MUSIC_STREAMING',
    amount: 149,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    offsetDays: 8,
    status: 'ACTIVE',
    paymentMethodLabel: 'GPay AutoPay',
    sourceLabel: 'Email Receipt Match',
    targetScope: 'PERSONAL',
    suggestedSeats: 1,
    notes: 'Music plan linked to email ID',
  },
  {
    serviceName: 'ChatGPT Plus',
    provider: 'OpenAI',
    categoryId: 'cat-ai',
    capabilityGroup: 'AI_COPILOT',
    amount: 20,
    currency: 'USD',
    billingFrequency: 'MONTHLY',
    offsetDays: 10,
    status: 'ACTIVE',
    paymentMethodLabel: 'ICICI Visa ••8812',
    sourceLabel: 'Email Invoice Match',
    targetScope: 'PERSONAL',
    suggestedSeats: 1,
    notes: 'AI Copilot plan tied to email ID',
  },
  {
    serviceName: 'Amazon Prime Annual',
    provider: 'Amazon',
    categoryId: 'cat-entertainment',
    capabilityGroup: 'VIDEO_STREAMING',
    amount: 1499,
    currency: 'INR',
    billingFrequency: 'YEARLY',
    offsetDays: 25,
    status: 'ACTIVE',
    paymentMethodLabel: 'Amazon Pay ICICI',
    sourceLabel: 'Email Order Receipt',
    targetScope: 'PERSONAL',
    suggestedSeats: 1,
    notes: 'Annual Prime membership active on email',
  },
  {
    serviceName: 'Apple One Individual',
    provider: 'Apple',
    categoryId: 'cat-music',
    capabilityGroup: 'MUSIC_STREAMING',
    amount: 195,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    offsetDays: 14,
    status: 'ACTIVE',
    paymentMethodLabel: 'Apple Pay UPI',
    sourceLabel: 'Email Receipt Match',
    targetScope: 'PERSONAL',
    suggestedSeats: 1,
    notes: 'Apple services bundle detected on email',
  },
];

const BUSINESS_EMAIL_CATALOG: TemplateItem[] = [
  {
    serviceName: 'Microsoft 365 Business Standard',
    provider: 'Microsoft',
    categoryId: 'cat-productivity',
    capabilityGroup: 'PRODUCTIVITY_SUITE',
    amount: 660,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    offsetDays: 12,
    status: 'ACTIVE',
    paymentMethodLabel: 'Corporate Visa ••9104',
    sourceLabel: 'Corporate SSO Directory',
    targetScope: 'BUSINESS',
    suggestedSeats: 20,
    notes: 'Organization suite seats active on work domain',
  },
  {
    serviceName: 'Slack Business+',
    provider: 'Slack',
    categoryId: 'cat-productivity',
    capabilityGroup: 'TEAM_CHAT',
    amount: 12.5,
    currency: 'USD',
    billingFrequency: 'MONTHLY',
    offsetDays: 17,
    status: 'ACTIVE',
    paymentMethodLabel: 'Corporate Visa ••9104',
    sourceLabel: 'Corporate SSO Directory',
    targetScope: 'BUSINESS',
    suggestedSeats: 25,
    notes: 'Team communication workspace seats',
  },
  {
    serviceName: 'Figma Professional',
    provider: 'Figma',
    categoryId: 'cat-design',
    capabilityGroup: 'DESIGN_SUITE',
    amount: 15,
    currency: 'USD',
    billingFrequency: 'MONTHLY',
    offsetDays: 20,
    status: 'ACTIVE',
    paymentMethodLabel: 'Corporate Visa ••9104',
    sourceLabel: 'Vendor Billing Sync',
    targetScope: 'BUSINESS',
    suggestedSeats: 10,
    notes: 'Design editor seats',
  },
  {
    serviceName: 'GitHub Team',
    provider: 'GitHub',
    categoryId: 'cat-developer',
    capabilityGroup: 'DEV_PLATFORM',
    amount: 4,
    currency: 'USD',
    billingFrequency: 'MONTHLY',
    offsetDays: 24,
    status: 'ACTIVE',
    paymentMethodLabel: 'Corporate Visa ••9104',
    sourceLabel: 'Developer Org Directory',
    targetScope: 'BUSINESS',
    suggestedSeats: 18,
    notes: 'Engineering repository and CI seats',
  },
];

export function normalizeDiscoveryIdentifier(rawInput: string): {
  lookupType: 'EMAIL' | 'MOBILE';
  lookupValue: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Enter an email ID or mobile number to search subscriptions.');
  }
  if (trimmed.includes('@')) {
    if (!EMAIL_RE.test(trimmed)) {
      throw new Error('Enter a valid email address (e.g. name@domain.com).');
    }
    return { lookupType: 'EMAIL', lookupValue: trimmed.toLowerCase() };
  }
  let digits = trimmed.replace(/[\s\-().]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (!/^\d{7,15}$/.test(digits)) {
    throw new Error('Enter a valid mobile number (7 to 15 digits) or email ID.');
  }
  const canonical =
    digits.length === 10 && /^[6-9]/.test(digits) ? `+91${digits}` : `+${digits}`;
  return { lookupType: 'MOBILE', lookupValue: canonical };
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function stableHash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i += 1) {
    h = (Math.imul(31, h) + value.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function itemKey(provider: string, name: string): string {
  return `${provider.trim().toLowerCase()}::${name.trim().toLowerCase()}`;
}

export function searchLocalDiscovery(
  rawQuery: string,
  scope: 'PERSONAL' | 'BUSINESS',
  existingSubs: Subscription[],
  existingLicenses: BusinessLicense[],
): DiscoverySearchResponse {
  const { lookupType, lookupValue } = normalizeDiscoveryIdentifier(rawQuery);
  let pool: TemplateItem[] = MOBILE_CATALOG;
  if (lookupType === 'EMAIL') {
    const domain = lookupValue.split('@')[1] ?? '';
    if (!CONSUMER_DOMAINS.has(domain)) {
      pool = BUSINESS_EMAIL_CATALOG;
    } else if (scope === 'BUSINESS') {
      pool = [...BUSINESS_EMAIL_CATALOG.slice(0, 2), ...PERSONAL_EMAIL_CATALOG.slice(0, 3)];
    } else {
      pool = PERSONAL_EMAIL_CATALOG;
    }
  }

  const seed = stableHash(lookupValue);
  const count = Math.min(pool.length, 4 + (seed % 2));
  const start = seed % pool.length;

  const personalKeys = new Set(
    existingSubs
      .filter((s) => s.status !== 'CANCELLED')
      .map((s) => itemKey(s.provider, s.name)),
  );
  const personalNames = new Set(
    existingSubs
      .filter((s) => s.status !== 'CANCELLED')
      .map((s) => s.name.trim().toLowerCase()),
  );
  const bizKeys = new Set(existingLicenses.map((l) => itemKey(l.vendorName, l.softwareName)));
  const bizNames = new Set(existingLicenses.map((l) => l.softwareName.trim().toLowerCase()));

  const results: DiscoveredSubscriptionItem[] = [];
  for (let i = 0; i < count; i += 1) {
    const tpl = pool[(start + i) % pool.length];
    results.push({
      id: `disc-${lookupType.toLowerCase()}-${i}-${seed}`,
      serviceName: tpl.serviceName,
      provider: tpl.provider,
      categoryId: tpl.categoryId,
      capabilityGroup: tpl.capabilityGroup,
      amount: tpl.amount,
      currency: tpl.currency,
      billingFrequency: tpl.billingFrequency,
      nextBillingDate: addDaysIso(tpl.offsetDays),
      status: tpl.status,
      paymentMethodLabel: tpl.paymentMethodLabel,
      sourceLabel: tpl.sourceLabel,
      targetScope: tpl.targetScope,
      suggestedSeats: tpl.suggestedSeats,
      notes: tpl.notes,
      alreadyTrackedPersonal:
        personalKeys.has(itemKey(tpl.provider, tpl.serviceName)) ||
        personalNames.has(tpl.serviceName.trim().toLowerCase()),
      alreadyTrackedBusiness:
        bizKeys.has(itemKey(tpl.provider, tpl.serviceName)) ||
        bizNames.has(tpl.serviceName.trim().toLowerCase()),
    });
  }

  const alreadyTrackedCount = results.filter((r) => r.alreadyTrackedPersonal).length;
  return {
    normalizedQuery: lookupValue,
    lookupType,
    matchedCount: results.length,
    alreadyTrackedCount,
    discoveryNote: `Matched ${results.length} active recurring service(s) for ${lookupValue} in the SubTrack Discovery Directory.`,
    results,
  };
}


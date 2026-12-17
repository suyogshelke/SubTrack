import type {
  BillingFrequency,
  BusinessLicense,
  CapabilityGroup,
  CurrencyCode,
  DiscoveredSubscriptionItem,
  DiscoverySearchResponse,
  LicenseAssignment,
  OrganizationMember,
  ScanTextResponse,
  Subscription,
  SubscriptionStatus,
  VendorContract,
} from '@/types/domain';

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

interface BrandRule {
  keywords: string[];
  serviceName: string;
  provider: string;
  categoryId: string;
  capabilityGroup: CapabilityGroup;
  defaultAmount: number;
  currency: CurrencyCode;
  billingFrequency: BillingFrequency;
  sourceLabel: string;
}

const KNOWN_BRANDS: BrandRule[] = [
  {
    keywords: ['jiohotstar', 'jio hotstar', 'disney+ hotstar', 'hotstar'],
    serviceName: 'JioHotstar (Disney+ Hotstar)',
    provider: 'Reliance Jio / Hotstar',
    categoryId: 'cat-entertainment',
    capabilityGroup: 'VIDEO_STREAMING',
    defaultAmount: 399,
    currency: 'INR',
    billingFrequency: 'QUARTERLY',
    sourceLabel: 'Telecom Recharge / OTT Alert',
  },
  {
    keywords: ['jiofiber', 'jio fiber', 'jio postpaid', 'jio airfiber'],
    serviceName: 'JioFiber / Telecom Plan',
    provider: 'Reliance Jio',
    categoryId: 'cat-entertainment',
    capabilityGroup: 'VIDEO_STREAMING',
    defaultAmount: 999,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'Telecom Billing Match',
  },
  {
    keywords: ['airtel'],
    serviceName: 'Airtel Black / Xstream',
    provider: 'Bharti Airtel',
    categoryId: 'cat-entertainment',
    capabilityGroup: 'VIDEO_STREAMING',
    defaultAmount: 699,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'Telecom Billing Match',
  },
  {
    keywords: ['google one', 'google storage'],
    serviceName: 'Google One',
    provider: 'Google',
    categoryId: 'cat-cloud',
    capabilityGroup: 'CLOUD_STORAGE',
    defaultAmount: 130,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'Google Billing Receipt',
  },
  {
    keywords: ['canva pro', 'canva'],
    serviceName: 'Canva Pro',
    provider: 'Canva',
    categoryId: 'cat-design',
    capabilityGroup: 'DESIGN_SUITE',
    defaultAmount: 499,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'Subscription Receipt',
  },
  {
    keywords: ['netflix'],
    serviceName: 'Netflix',
    provider: 'Netflix',
    categoryId: 'cat-entertainment',
    capabilityGroup: 'VIDEO_STREAMING',
    defaultAmount: 649,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'Subscription Receipt',
  },
  {
    keywords: ['spotify'],
    serviceName: 'Spotify Premium',
    provider: 'Spotify',
    categoryId: 'cat-music',
    capabilityGroup: 'MUSIC_STREAMING',
    defaultAmount: 119,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'Subscription Receipt',
  },
  {
    keywords: ['youtube premium', 'yt music'],
    serviceName: 'YouTube Premium',
    provider: 'Google',
    categoryId: 'cat-entertainment',
    capabilityGroup: 'VIDEO_STREAMING',
    defaultAmount: 149,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'Subscription Receipt',
  },
  {
    keywords: ['amazon prime', 'prime video'],
    serviceName: 'Amazon Prime',
    provider: 'Amazon',
    categoryId: 'cat-entertainment',
    capabilityGroup: 'VIDEO_STREAMING',
    defaultAmount: 1499,
    currency: 'INR',
    billingFrequency: 'YEARLY',
    sourceLabel: 'Subscription Receipt',
  },
  {
    keywords: ['chatgpt', 'openai'],
    serviceName: 'ChatGPT Plus',
    provider: 'OpenAI',
    categoryId: 'cat-ai',
    capabilityGroup: 'AI_COPILOT',
    defaultAmount: 20,
    currency: 'USD',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'AI Subscription Receipt',
  },
  {
    keywords: ['apple one'],
    serviceName: 'Apple One',
    provider: 'Apple',
    categoryId: 'cat-music',
    capabilityGroup: 'MUSIC_STREAMING',
    defaultAmount: 195,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'Apple Receipt',
  },
  {
    keywords: ['icloud'],
    serviceName: 'Apple iCloud+',
    provider: 'Apple',
    categoryId: 'cat-cloud',
    capabilityGroup: 'CLOUD_STORAGE',
    defaultAmount: 75,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'Apple Receipt',
  },
  {
    keywords: ['microsoft 365', 'office 365'],
    serviceName: 'Microsoft 365',
    provider: 'Microsoft',
    categoryId: 'cat-productivity',
    capabilityGroup: 'PRODUCTIVITY_SUITE',
    defaultAmount: 489,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'Microsoft Invoice',
  },
  {
    keywords: ['slack'],
    serviceName: 'Slack Business+',
    provider: 'Slack',
    categoryId: 'cat-productivity',
    capabilityGroup: 'TEAM_CHAT',
    defaultAmount: 12.5,
    currency: 'USD',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'SaaS Invoice',
  },
  {
    keywords: ['figma'],
    serviceName: 'Figma Professional',
    provider: 'Figma',
    categoryId: 'cat-design',
    capabilityGroup: 'DESIGN_SUITE',
    defaultAmount: 15,
    currency: 'USD',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'SaaS Invoice',
  },
  {
    keywords: ['github'],
    serviceName: 'GitHub Pro / Team',
    provider: 'GitHub',
    categoryId: 'cat-developer',
    capabilityGroup: 'DEV_PLATFORM',
    defaultAmount: 4,
    currency: 'USD',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'Developer Billing',
  },
  {
    keywords: ['zoom'],
    serviceName: 'Zoom Workplace',
    provider: 'Zoom',
    categoryId: 'cat-productivity',
    capabilityGroup: 'PRODUCTIVITY_SUITE',
    defaultAmount: 1300,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'SaaS Invoice',
  },
  {
    keywords: ['notion'],
    serviceName: 'Notion Plus',
    provider: 'Notion',
    categoryId: 'cat-productivity',
    capabilityGroup: 'PRODUCTIVITY_SUITE',
    defaultAmount: 10,
    currency: 'USD',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'SaaS Invoice',
  },
  {
    keywords: ['adobe'],
    serviceName: 'Adobe Creative Cloud',
    provider: 'Adobe',
    categoryId: 'cat-design',
    capabilityGroup: 'DESIGN_SUITE',
    defaultAmount: 1675,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'Adobe Invoice',
  },
  {
    keywords: ['cult.fit', 'cultfit', 'cure.fit'],
    serviceName: 'Cult.fit Membership',
    provider: 'Cure.fit',
    categoryId: 'cat-fitness',
    capabilityGroup: 'FITNESS_WELLNESS',
    defaultAmount: 1499,
    currency: 'INR',
    billingFrequency: 'MONTHLY',
    sourceLabel: 'Membership Receipt',
  },
];

export function normalizeMobileOrNull(rawPhone?: string | null): string | null {
  if (!rawPhone || !rawPhone.trim()) return null;
  let digits = rawPhone.trim().replace(/[\s\-().]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (!/^\d{7,15}$/.test(digits)) return null;
  return digits.length === 10 && /^[6-9]/.test(digits) ? `+91${digits}` : `+${digits}`;
}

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
  const canonical = normalizeMobileOrNull(trimmed);
  if (!canonical) {
    throw new Error('Enter a valid mobile number (7 to 15 digits) or email ID.');
  }
  return { lookupType: 'MOBILE', lookupValue: canonical };
}

function itemKey(provider: string, name: string): string {
  return `${provider.trim().toLowerCase()}::${name.trim().toLowerCase()}`;
}

export function searchLocalDiscovery(
  rawQuery: string,
  _scope: 'PERSONAL' | 'BUSINESS',
  existingSubs: Subscription[],
  existingLicenses: BusinessLicense[],
  existingMembers: OrganizationMember[] = [],
  existingAssignments: LicenseAssignment[] = [],
  existingContracts: VendorContract[] = [],
  accountEmail?: string,
): DiscoverySearchResponse {
  const { lookupType, lookupValue } = normalizeDiscoveryIdentifier(rawQuery);
  const resultsMap = new Map<string, DiscoveredSubscriptionItem>();

  const matchesPrimaryEmail =
    lookupType === 'EMAIL' &&
    Boolean(accountEmail) &&
    accountEmail!.trim().toLowerCase() === lookupValue;
  const rawMobileDigits =
    lookupType === 'MOBILE' && lookupValue.length > 10
      ? lookupValue.slice(-10)
      : lookupValue;

  for (const sub of existingSubs) {
    if (sub.status === 'CANCELLED' || sub.status === 'EXPIRED') continue;
    let matched = false;
    let sourceLabel = 'Account Subscription';
    const subLinkedEmail = sub.linkedEmail?.trim().toLowerCase() || null;
    const subLinkedPhone = normalizeMobileOrNull(sub.linkedPhone);

    if (lookupType === 'EMAIL') {
      if (subLinkedEmail === lookupValue) {
        matched = true;
        sourceLabel = `Linked to ${lookupValue}`;
      } else if (!subLinkedEmail && !subLinkedPhone && matchesPrimaryEmail) {
        matched = true;
        sourceLabel = `Primary Account (${lookupValue})`;
      } else if (sub.notes?.toLowerCase().includes(lookupValue)) {
        matched = true;
        sourceLabel = `Matched Note · ${lookupValue}`;
      }
    } else {
      if (subLinkedPhone === lookupValue) {
        matched = true;
        sourceLabel = `Linked to ${lookupValue}`;
      } else if (
        sub.notes &&
        (sub.notes.includes(lookupValue) ||
          (rawMobileDigits.length >= 7 && sub.notes.includes(rawMobileDigits)))
      ) {
        matched = true;
        sourceLabel = `Matched Note · ${lookupValue}`;
      }
    }

    if (!matched) continue;
    const key = itemKey(sub.provider, sub.name);
    if (!resultsMap.has(key)) {
      resultsMap.set(key, {
        id: sub.id,
        serviceName: sub.name,
        provider: sub.provider,
        categoryId: sub.categoryId,
        capabilityGroup: sub.capabilityGroup,
        amount: sub.amount,
        currency: sub.currency,
        billingFrequency: sub.billingFrequency,
        customIntervalDays: sub.customIntervalDays ?? null,
        nextBillingDate: sub.nextBillingDate,
        status: sub.status,
        paymentMethodLabel: sub.paymentMethodLabel,
        sourceLabel,
        targetScope: 'PERSONAL',
        suggestedSeats: 1,
        notes: sub.notes,
        linkedIdentifier: lookupValue,
        alreadyTrackedPersonal: true,
        alreadyTrackedBusiness: false,
      });
    }
  }

  if (lookupType === 'EMAIL') {
    const licById = new Map(existingLicenses.map((l) => [l.id, l]));
    const matchingMembers = existingMembers.filter(
      (m) => m.email.trim().toLowerCase() === lookupValue,
    );
    const memberIds = new Set(matchingMembers.map((m) => m.id));
    for (const asg of existingAssignments) {
      if (!memberIds.has(asg.employeeId)) continue;
      const lic = licById.get(asg.licenseId);
      if (!lic || lic.status === 'CANCELLED') continue;
      const key = itemKey(lic.vendorName, lic.softwareName);
      if (!resultsMap.has(key)) {
        resultsMap.set(key, {
          id: lic.id,
          serviceName: lic.softwareName,
          provider: lic.vendorName,
          categoryId: 'cat-productivity',
          capabilityGroup: 'PRODUCTIVITY_SUITE',
          amount: lic.costPerLicense,
          currency: lic.currency,
          billingFrequency: lic.billingCycle,
          customIntervalDays: null,
        nextBillingDate: lic.renewalDate,
        status: lic.status === 'PENDING_RENEWAL' ? 'ACTIVE' : lic.status,
        paymentMethodLabel: 'Corporate Billing',
          sourceLabel: 'Assigned Seat · Org Directory',
          targetScope: 'BUSINESS',
          suggestedSeats: lic.totalLicenses,
          notes: `Active license assigned to ${lookupValue}`,
          linkedIdentifier: lookupValue,
          alreadyTrackedPersonal: existingSubs.some(
            (s) => s.status !== 'CANCELLED' && s.name.toLowerCase() === lic.softwareName.toLowerCase(),
          ),
          alreadyTrackedBusiness: true,
        });
      }
    }

    for (const c of existingContracts) {
      if (c.contactEmail.trim().toLowerCase() !== lookupValue) continue;
      const key = itemKey(c.vendorName, c.contractName);
      if (!resultsMap.has(key)) {
        resultsMap.set(key, {
          id: c.id,
          serviceName: c.contractName,
          provider: c.vendorName,
          categoryId: 'cat-productivity',
          capabilityGroup: 'PRODUCTIVITY_SUITE',
          amount: c.contractValue,
          currency: c.currency,
          billingFrequency: 'YEARLY',
          customIntervalDays: null,
          nextBillingDate: c.renewalDate,
          status: 'ACTIVE',
          paymentMethodLabel: 'Vendor Contract Invoice',
          sourceLabel: 'Vendor Contract Directory',
          targetScope: 'BUSINESS',
          suggestedSeats: 1,
          notes: `Contract contact ${lookupValue}`,
          linkedIdentifier: lookupValue,
          alreadyTrackedPersonal: false,
          alreadyTrackedBusiness: true,
        });
      }
    }
  }

  const results = Array.from(resultsMap.values());
  const alreadyTrackedCount = results.filter((r) => r.alreadyTrackedPersonal).length;

  return {
    normalizedQuery: lookupValue,
    lookupType,
    matchedCount: results.length,
    alreadyTrackedCount,
    discoveryNote:
      results.length === 0
        ? `No active subscriptions linked to ${lookupValue} were found in your SubTrack account or org directory. SubTrack never fabricates services — scan a real Jio/telecom SMS, email receipt, or bank CSV below to add your real active plans.`
        : `Found ${results.length} verified active subscription(s) linked to ${lookupValue} in your SubTrack records.`,
    results,
  };
}

function extractMoney(
  segment: string,
  defaultAmount: number,
  defaultCurrency: CurrencyCode,
): { amount: number; currency: CurrencyCode } {
  const usdMatch = segment.match(/\$\s*([0-9]+(?:\.[0-9]{1,2})?)/);
  if (usdMatch) return { amount: Number(usdMatch[1]), currency: 'USD' };

  const inrMatch = segment.match(/(?:₹|rs\.?|inr)\s*([0-9]+(?:\.[0-9]{1,2})?)/i);
  if (inrMatch) return { amount: Number(inrMatch[1]), currency: 'INR' };

  const plainMatches = segment.match(/\b([1-9][0-9]{1,5}(?:\.[0-9]{1,2})?)\b/g);
  if (plainMatches) {
    for (const candidate of plainMatches) {
      const n = Number(candidate);
      if (n >= 2000 && n <= 2035) continue;
      if (n > 1000000) continue;
      return { amount: n, currency: defaultCurrency };
    }
  }
  return { amount: defaultAmount, currency: defaultCurrency };
}

function extractCycle(
  lower: string,
  fallback: BillingFrequency,
): { frequency: BillingFrequency; customIntervalDays: number | null } {
  if (lower.includes('year') || lower.includes('annual')) {
    return { frequency: 'YEARLY', customIntervalDays: null };
  }
  if (lower.includes('quarter')) {
    return { frequency: 'QUARTERLY', customIntervalDays: null };
  }
  if (lower.includes('week')) {
    return { frequency: 'WEEKLY', customIntervalDays: null };
  }
  const dayMatch = lower.match(/(\d{1,3})\s*days?/);
  if (dayMatch) {
    const days = Number(dayMatch[1]);
    if (days >= 1 && days <= 365) {
      return { frequency: 'CUSTOM', customIntervalDays: days };
    }
  }
  if (lower.includes('month') || lower.includes('/mo')) {
    return { frequency: 'MONTHLY', customIntervalDays: null };
  }
  return { frequency: fallback, customIntervalDays: null };
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function scanTextLocal(
  rawText: string,
  linkedIdentifier: string | null | undefined,
  existingSubs: Subscription[],
): ScanTextResponse {
  const cleanText = rawText.trim();
  if (!cleanText) {
    throw new Error('Paste a receipt, SMS recharge alert, or billing note to scan.');
  }
  let normalizedId: string | null = null;
  let lookupType = 'UNSPECIFIED';
  if (linkedIdentifier && linkedIdentifier.trim()) {
    const parsed = normalizeDiscoveryIdentifier(linkedIdentifier);
    normalizedId = parsed.lookupValue;
    lookupType = parsed.lookupType;
  }

  const existingNames = new Set(
    existingSubs.filter((s) => s.status !== 'CANCELLED').map((s) => s.name.trim().toLowerCase()),
  );
  const todayIso = new Date().toISOString().slice(0, 10);
  const segments = cleanText.split(/[\r\n,;]+/);
  const found = new Map<string, DiscoveredSubscriptionItem>();

  for (const seg of segments) {
    const cleanSeg = seg.trim();
    if (!cleanSeg) continue;
    const lower = cleanSeg.toLowerCase();

    for (const rule of KNOWN_BRANDS) {
      if (!rule.keywords.some((kw) => lower.includes(kw))) continue;
      const money = extractMoney(cleanSeg, rule.defaultAmount, rule.currency);
      const { frequency, customIntervalDays } = extractCycle(lower, rule.billingFrequency);
      const isRechargeBundle =
        lower.includes('recharge') || lower.includes('claimed') || lower.includes('jio');
      const displayName =
        rule.serviceName.startsWith('JioHotstar') && lower.includes('jio')
          ? 'JioHotstar (Jio Recharge Bundle)'
          : rule.serviceName;
      const offsetDays = customIntervalDays ?? (frequency === 'YEARLY' ? 365 : frequency === 'QUARTERLY' ? 84 : 30);
      const status: SubscriptionStatus = lower.includes('trial') ? 'TRIAL' : 'ACTIVE';

      if (!found.has(displayName.toLowerCase())) {
        found.set(displayName.toLowerCase(), {
          id: `scan-${crypto.randomUUID().slice(0, 8)}`,
          serviceName: displayName,
          provider: rule.provider,
          categoryId: rule.categoryId,
          capabilityGroup: rule.capabilityGroup,
          amount: money.amount,
          currency: money.currency,
          billingFrequency: frequency,
          customIntervalDays,
          nextBillingDate: addDaysIso(todayIso, offsetDays),
          status,
          paymentMethodLabel: isRechargeBundle ? 'Jio / Telecom Recharge' : 'Scanned Receipt',
          sourceLabel: rule.sourceLabel,
          targetScope: 'PERSONAL',
          suggestedSeats: 1,
          notes: cleanSeg.slice(0, 180),
          linkedIdentifier: normalizedId,
          alreadyTrackedPersonal: existingNames.has(displayName.toLowerCase()),
          alreadyTrackedBusiness: false,
        });
      }
    }
  }

  const items = Array.from(found.values());
  return {
    linkedIdentifier: normalizedId,
    lookupType,
    extractorUsed: 'deterministic_receipt_parser',
    note:
      items.length === 0
        ? 'No recognized active subscription was found in the text you provided. Check the service name or use + Add Subscription to enter it manually.'
        : `Extracted ${items.length} subscription(s) strictly from your provided text. Review price & cycle below before saving.`,
    items,
  };
}

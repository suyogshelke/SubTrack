import {
  advanceBillingDate,
  diffDays,
  formatMonthLabel,
  parseIsoDate,
} from './dateUtils';
import {
  convertCurrency,
  roundMoney,
  toAnnualEquivalent,
  toMonthlyEquivalent,
} from './formatCurrency';
import type {
  BusinessLicense,
  CapabilityGroup,
  CategoryMeta,
  CurrencyCode,
  Department,
  LicenseAssignment,
  OrganizationMember,
  PaymentRecord,
  Subscription,
  VendorContract,
} from '@/types/domain';

export interface DuplicateGroup {
  capabilityGroup: CapabilityGroup;
  label: string;
  subscriptions: Subscription[];
  monthlyOverlapWaste: number;
  annualOverlapWaste: number;
  recommendation: string;
}

export interface PriceIncreaseAlert {
  subscription: Subscription;
  previousMonthly: number;
  currentMonthly: number;
  percentIncrease: number;
  annualImpact: number;
  changedAt: string;
}

export interface HealthScoreBreakdown {
  score: number;
  grade: 'Excellent' | 'Good' | 'Fair' | 'Needs Attention';
  factors: Array<{
    id: string;
    label: string;
    impact: number;
    detail: string;
    status: 'positive' | 'warning' | 'danger';
  }>;
}

const CAPABILITY_LABELS: Record<CapabilityGroup, string> = {
  CLOUD_STORAGE: 'Cloud Storage & Backup',
  VIDEO_STREAMING: 'Video Streaming',
  MUSIC_STREAMING: 'Music & Audio Streaming',
  AI_COPILOT: 'AI Assistants & Copilots',
  DESIGN_SUITE: 'Design & Creative Tools',
  DEV_PLATFORM: 'Developer Infrastructure',
  PRODUCTIVITY_SUITE: 'Productivity & Notes',
  TEAM_CHAT: 'Team Messaging',
  FITNESS_WELLNESS: 'Fitness & Wellness',
  SECURITY_VPN: 'Security & VPN',
  CRM_REVENUE: 'CRM & Sales Stack',
  OTHER: 'General Services',
};

export function computePersonalOverview(
  subscriptions: Subscription[],
  displayCurrency: CurrencyCode,
  referenceDate: string,
) {
  const active = subscriptions.filter((s) => s.status === 'ACTIVE');
  const trials = subscriptions.filter((s) => s.status === 'TRIAL');
  const paused = subscriptions.filter((s) => s.status === 'PAUSED');

  const monthlySpend = roundMoney(
    active.reduce((sum, s) => {
      const converted = convertCurrency(s.amount, s.currency, displayCurrency);
      return sum + toMonthlyEquivalent(converted, s.billingFrequency, s.customIntervalDays);
    }, 0),
  );

  const annualSpend = roundMoney(monthlySpend * 12);

  const upcoming14 = subscriptions
    .filter((s) => s.status === 'ACTIVE' || s.status === 'TRIAL')
    .filter((s) => {
      const delta = diffDays(referenceDate, s.nextBillingDate);
      return delta >= 0 && delta <= 14;
    })
    .sort((a, b) => a.nextBillingDate.localeCompare(b.nextBillingDate));

  const upcoming14Total = roundMoney(
    upcoming14.reduce(
      (sum, s) => sum + convertCurrency(s.amount, s.currency, displayCurrency),
      0,
    ),
  );

  const duplicates = detectContextDuplicates(subscriptions, displayCurrency);
  const priceIncreases = detectPriceIncreases(subscriptions, displayCurrency);

  const duplicateAnnualSavings = duplicates.reduce((s, d) => s + d.annualOverlapWaste, 0);
  const trialPotentialAnnual = trials.reduce((sum, t) => {
    const converted = convertCurrency(t.amount, t.currency, displayCurrency);
    return sum + toAnnualEquivalent(converted, t.billingFrequency, t.customIntervalDays);
  }, 0);

  const potentialAnnualSavings = roundMoney(
    duplicateAnnualSavings + trialPotentialAnnual * 0.5,
  );

  const health = computeHealthScore(
    subscriptions,
    duplicates,
    priceIncreases,
    referenceDate,
  );

  return {
    activeCount: active.length,
    trialCount: trials.length,
    pausedCount: paused.length,
    monthlySpend,
    annualSpend,
    upcoming14,
    upcoming14Total,
    duplicates,
    priceIncreases,
    potentialAnnualSavings,
    health,
  };
}

export function detectContextDuplicates(
  subscriptions: Subscription[],
  displayCurrency: CurrencyCode,
): DuplicateGroup[] {
  const activeOrTrial = subscriptions.filter(
    (s) => s.status === 'ACTIVE' || s.status === 'TRIAL',
  );
  const groups = new Map<CapabilityGroup, Subscription[]>();

  for (const sub of activeOrTrial) {
    if (sub.capabilityGroup === 'OTHER') continue;
    const list = groups.get(sub.capabilityGroup) ?? [];
    list.push(sub);
    groups.set(sub.capabilityGroup, list);
  }

  const results: DuplicateGroup[] = [];
  for (const [capability, items] of groups.entries()) {
    if (items.length < 2) continue;
    const sortedByMonthly = [...items].sort((a, b) => {
      const ma = toMonthlyEquivalent(
        convertCurrency(a.amount, a.currency, displayCurrency),
        a.billingFrequency,
        a.customIntervalDays,
      );
      const mb = toMonthlyEquivalent(
        convertCurrency(b.amount, b.currency, displayCurrency),
        b.billingFrequency,
        b.customIntervalDays,
      );
      return mb - ma;
    });

    // Keep highest-tier primary tool, estimate consolidating redundant secondary subscriptions
    const redundantMonthly = roundMoney(
      sortedByMonthly.slice(1).reduce((sum, s) => {
        const conv = convertCurrency(s.amount, s.currency, displayCurrency);
        return sum + toMonthlyEquivalent(conv, s.billingFrequency, s.customIntervalDays);
      }, 0),
    );

    const label = CAPABILITY_LABELS[capability];
    results.push({
      capabilityGroup: capability,
      label,
      subscriptions: sortedByMonthly,
      monthlyOverlapWaste: redundantMonthly,
      annualOverlapWaste: roundMoney(redundantMonthly * 12),
      recommendation: `You run ${sortedByMonthly.length} overlapping ${label.toLowerCase()} plans (${sortedByMonthly.map((i) => i.name).join(' + ')}). Consolidating onto one primary plan saves recurring overhead.`,
    });
  }

  return results.sort((a, b) => b.annualOverlapWaste - a.annualOverlapWaste);
}

export function detectPriceIncreases(
  subscriptions: Subscription[],
  displayCurrency: CurrencyCode,
): PriceIncreaseAlert[] {
  const alerts: PriceIncreaseAlert[] = [];

  for (const sub of subscriptions) {
    if (sub.status === 'CANCELLED' || sub.status === 'EXPIRED') continue;
    const latest = sub.priceHistory?.[0];
    if (!latest || latest.newAmount <= latest.previousAmount || latest.previousAmount <= 0) {
      continue;
    }

    const prevConv = convertCurrency(latest.previousAmount, latest.currency, displayCurrency);
    const currConv = convertCurrency(latest.newAmount, latest.currency, displayCurrency);
    const prevMonthly = toMonthlyEquivalent(prevConv, sub.billingFrequency, sub.customIntervalDays);
    const currMonthly = toMonthlyEquivalent(currConv, sub.billingFrequency, sub.customIntervalDays);
    const pct = Math.round(((latest.newAmount - latest.previousAmount) / latest.previousAmount) * 1000) / 10;
    const annualImpact = roundMoney((currMonthly - prevMonthly) * 12);

    alerts.push({
      subscription: sub,
      previousMonthly: prevMonthly,
      currentMonthly: currMonthly,
      percentIncrease: pct,
      annualImpact,
      changedAt: latest.changedAt,
    });
  }

  return alerts.sort((a, b) => b.annualImpact - a.annualImpact);
}

export function computeHealthScore(
  subscriptions: Subscription[],
  duplicates: DuplicateGroup[],
  priceIncreases: PriceIncreaseAlert[],
  referenceDate: string,
): HealthScoreBreakdown {
  let score = 96;
  const factors: HealthScoreBreakdown['factors'] = [];

  if (subscriptions.length === 0) {
    return {
      score: 100,
      grade: 'Excellent',
      factors: [
        {
          id: 'empty',
          label: 'Clean slate',
          impact: 0,
          detail: 'Add subscriptions or import a CSV statement to start tracking health.',
          status: 'positive',
        },
      ],
    };
  }

  if (duplicates.length > 0) {
    const penalty = Math.min(20, duplicates.length * 9);
    score -= penalty;
    factors.push({
      id: 'duplicates',
      label: 'Overlapping capabilities detected',
      impact: -penalty,
      detail: `${duplicates.length} functional overlap group(s) identified across active plans.`,
      status: 'danger',
    });
  } else {
    factors.push({
      id: 'no-duplicates',
      label: 'Zero service overlaps',
      impact: 0,
      detail: 'No redundant tools detected across functional categories.',
      status: 'positive',
    });
  }

  if (priceIncreases.length > 0) {
    const penalty = Math.min(15, priceIncreases.length * 7);
    score -= penalty;
    factors.push({
      id: 'price-hikes',
      label: 'Unreviewed vendor price hikes',
      impact: -penalty,
      detail: `${priceIncreases.length} service(s) increased pricing vs historical baseline.`,
      status: 'warning',
    });
  }

  const expiringTrials = subscriptions.filter(
    (s) => s.status === 'TRIAL' && diffDays(referenceDate, s.nextBillingDate) <= 7,
  );
  if (expiringTrials.length > 0) {
    const penalty = Math.min(14, expiringTrials.length * 7);
    score -= penalty;
    factors.push({
      id: 'trials',
      label: 'Trials converting soon',
      impact: -penalty,
      detail: `${expiringTrials.length} free trial(s) renew within 7 days.`,
      status: 'warning',
    });
  }

  const active = subscriptions.filter((s) => s.status === 'ACTIVE');
  const reminderCovered = active.filter((s) => s.reminderEnabled).length;
  if (active.length > 0 && reminderCovered < active.length) {
    const missing = active.length - reminderCovered;
    const penalty = Math.min(10, missing * 3);
    score -= penalty;
    factors.push({
      id: 'reminders',
      label: 'Missing renewal reminders',
      impact: -penalty,
      detail: `${missing} active subscription(s) lack advance billing alerts.`,
      status: 'warning',
    });
  } else if (active.length > 0) {
    factors.push({
      id: 'reminder-hygiene',
      label: 'Full reminder coverage',
      impact: 4,
      detail: 'All active recurring charges have advance reminders enabled.',
      status: 'positive',
    });
    score = Math.min(100, score + 4);
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const grade =
    clamped >= 85
      ? 'Excellent'
      : clamped >= 70
        ? 'Good'
        : clamped >= 50
          ? 'Fair'
          : 'Needs Attention';

  return { score: clamped, grade, factors };
}

export function computeCategoryBreakdown(
  subscriptions: Subscription[],
  categories: CategoryMeta[],
  displayCurrency: CurrencyCode,
) {
  const active = subscriptions.filter((s) => s.status === 'ACTIVE');
  const catMap = new Map<string, number>();

  for (const sub of active) {
    const conv = convertCurrency(sub.amount, sub.currency, displayCurrency);
    const monthly = toMonthlyEquivalent(conv, sub.billingFrequency, sub.customIntervalDays);
    catMap.set(sub.categoryId, roundMoney((catMap.get(sub.categoryId) ?? 0) + monthly));
  }

  const total = Array.from(catMap.values()).reduce((a, b) => a + b, 0) || 1;

  return categories
    .map((c) => {
      const value = roundMoney(catMap.get(c.id) ?? 0);
      return {
        categoryId: c.id,
        name: c.name,
        color: c.color,
        monthlyAmount: value,
        annualAmount: roundMoney(value * 12),
        sharePercent: Math.round((value / total) * 1000) / 10,
      };
    })
    .filter((x) => x.monthlyAmount > 0)
    .sort((a, b) => b.monthlyAmount - a.monthlyAmount);
}

/**
 * Generates 6 historical months (from payment ledger + baseline) + 6 forecasted months
 * directly from active subscription billing schedules.
 */
export function buildSpendingTimeline(
  subscriptions: Subscription[],
  payments: PaymentRecord[],
  displayCurrency: CurrencyCode,
  referenceDate: string,
  forecastMonths = 6,
) {
  const ref = parseIsoDate(referenceDate);
  const refYear = ref.getUTCFullYear();
  const refMonth = ref.getUTCMonth();

  const points: Array<{
    key: string;
    label: string;
    actual: number | null;
    forecast: number | null;
    kind: 'ACTUAL' | 'FORECAST';
  }> = [];

  // Past 6 months (including current month up to reference date)
  for (let offset = -5; offset <= 0; offset++) {
    const d = new Date(Date.UTC(refYear, refMonth + offset, 1));
    const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = formatMonthLabel(d.getUTCFullYear(), d.getUTCMonth());

    const monthPaid = payments
      .filter((p) => p.status === 'PAID' && p.paymentDate.startsWith(ym))
      .reduce((sum, p) => sum + convertCurrency(p.amount, p.currency, displayCurrency), 0);

    points.push({
      key: ym,
      label,
      actual: roundMoney(monthPaid),
      forecast: offset === 0 ? roundMoney(monthPaid) : null,
      kind: 'ACTUAL',
    });
  }

  // Forward forecast strictly from ACTIVE schedules (excludes CANCELLED, PAUSED, EXPIRED)
  const activeSubs = subscriptions.filter((s) => s.status === 'ACTIVE');
  const futureTotals = new Map<string, number>();

  const endHorizon = new Date(Date.UTC(refYear, refMonth + forecastMonths + 1, 0));
  const horizonIso = `${endHorizon.getUTCFullYear()}-${String(endHorizon.getUTCMonth() + 1).padStart(2, '0')}-${String(endHorizon.getUTCDate()).padStart(2, '0')}`;

  for (const sub of activeSubs) {
    const anchorDay = parseIsoDate(sub.startDate).getUTCDate();
    let cursor = sub.nextBillingDate;
    let guard = 0;

    while (cursor <= horizonIso && guard < 120) {
      if (cursor > referenceDate) {
        const ym = cursor.slice(0, 7);
        const conv = convertCurrency(sub.amount, sub.currency, displayCurrency);
        futureTotals.set(ym, roundMoney((futureTotals.get(ym) ?? 0) + conv));
      }
      cursor = advanceBillingDate(
        cursor,
        sub.billingFrequency,
        sub.customIntervalDays,
        anchorDay,
      );
      guard++;
    }
  }

  for (let offset = 1; offset <= forecastMonths; offset++) {
    const d = new Date(Date.UTC(refYear, refMonth + offset, 1));
    const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = formatMonthLabel(d.getUTCFullYear(), d.getUTCMonth());
    points.push({
      key: ym,
      label,
      actual: null,
      forecast: roundMoney(futureTotals.get(ym) ?? 0),
      kind: 'FORECAST',
    });
  }

  return points;
}

export function computeBusinessOverview(
  licenses: BusinessLicense[],
  assignments: LicenseAssignment[],
  departments: Department[],
  members: OrganizationMember[],
  contracts: VendorContract[],
  displayCurrency: CurrencyCode,
) {
  let totalSeats = 0;
  let assignedSeats = 0;
  let monthlyRunRate = 0;
  let monthlyUnusedWaste = 0;

  const licenseSummaries = licenses
    .filter((l) => l.status !== 'CANCELLED')
    .map((lic) => {
      const activeAssignments = assignments.filter((a) => a.licenseId === lic.id);
      const dormantCount = activeAssignments.filter((a) => a.status === 'DORMANT').length;
      const used = Math.min(lic.totalLicenses, Math.max(lic.usedLicenses, activeAssignments.length));
      const unused = Math.max(0, lic.totalLicenses - used);

      const unitConv = convertCurrency(lic.costPerLicense, lic.currency, displayCurrency);
      const unitMonthly = toMonthlyEquivalent(unitConv, lic.billingCycle);
      const licMonthly =
        lic.licenseType === 'TEAM_FLAT'
          ? unitMonthly
          : roundMoney(unitMonthly * lic.totalLicenses);
      const unusedMonthly =
        lic.licenseType === 'TEAM_FLAT' ? 0 : roundMoney(unitMonthly * unused);
      const dormantMonthly =
        lic.licenseType === 'TEAM_FLAT' ? 0 : roundMoney(unitMonthly * dormantCount);

      totalSeats += lic.totalLicenses;
      assignedSeats += used;
      monthlyRunRate = roundMoney(monthlyRunRate + licMonthly);
      monthlyUnusedWaste = roundMoney(monthlyUnusedWaste + unusedMonthly + dormantMonthly);

      const utilizationPct =
        lic.totalLicenses > 0 ? Math.round((used / lic.totalLicenses) * 100) : 100;

      return {
        ...lic,
        usedSeatsComputed: used,
        unusedSeats: unused,
        dormantSeats: dormantCount,
        utilizationPct,
        monthlyTotal: licMonthly,
        annualRecoverableWaste: roundMoney((unusedMonthly + dormantMonthly) * 12),
      };
    });

  const deptSpend = departments.map((dept) => {
    const deptMonthly = licenseSummaries
      .filter((l) => l.departmentId === dept.id)
      .reduce((sum, l) => sum + l.monthlyTotal, 0);
    const budgetConv = convertCurrency(dept.monthlyBudget, dept.currency, displayCurrency);
    const memberCount = members.filter((m) => m.departmentId === dept.id).length;

    return {
      ...dept,
      monthlySpend: roundMoney(deptMonthly),
      monthlyBudgetConverted: budgetConv,
      budgetUtilizationPct: budgetConv > 0 ? Math.round((deptMonthly / budgetConv) * 100) : 0,
      memberCount,
    };
  });

  const pendingApprovals = contracts.filter(
    (c) => c.approvalStatus === 'PENDING_REVIEW' || c.approvalStatus === 'RENEGOTIATE',
  );

  return {
    totalSeats,
    assignedSeats,
    unusedSeats: Math.max(0, totalSeats - assignedSeats),
    overallUtilizationPct: totalSeats > 0 ? Math.round((assignedSeats / totalSeats) * 100) : 0,
    monthlyRunRate,
    annualRunRate: roundMoney(monthlyRunRate * 12),
    monthlyRecoverableWaste: monthlyUnusedWaste,
    annualRecoverableWaste: roundMoney(monthlyUnusedWaste * 12),
    licenseSummaries,
    deptSpend,
    pendingApprovals,
  };
}


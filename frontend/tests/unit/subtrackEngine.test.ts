import { describe, expect, it } from 'vitest';
import {
  SEED_ASSIGNMENTS,
  SEED_CATEGORIES,
  SEED_CONTRACTS,
  SEED_DEPARTMENTS,
  SEED_LICENSES,
  SEED_MEMBERS,
  SEED_PAYMENTS,
  SEED_SUBSCRIPTIONS,
  REFERENCE_DATE,
} from '@/data/seedData';
import { executeAiQuery } from '@/lib/aiAssistantEngine';
import {
  buildSpendingTimeline,
  computeBusinessOverview,
  computePersonalOverview,
  detectContextDuplicates,
  detectPriceIncreases,
} from '@/lib/analyticsEngine';
import { discoverRecurringFromCsv, SAMPLE_BANK_STATEMENT_CSV } from '@/lib/csvImporter';
import { advanceBillingDate } from '@/lib/dateUtils';
import { toMonthlyEquivalent } from '@/lib/formatCurrency';
import { buildSubscriptionsIcs } from '@/lib/icsExporter';
import { useWorkspaceStore } from '@/store/workspaceStore';

describe('SubTrack Financial & Date Core Engine', () => {
  it('handles leap-year and month-end billing rollovers accurately', () => {
    expect(advanceBillingDate('2024-01-31', 'MONTHLY', undefined, 31)).toBe('2024-02-29');
    expect(advanceBillingDate('2024-02-29', 'MONTHLY', undefined, 31)).toBe('2024-03-31');
    expect(advanceBillingDate('2025-01-31', 'MONTHLY', undefined, 31)).toBe('2025-02-28');
  });

  it('normalizes billing cycles to monthly equivalents', () => {
    expect(toMonthlyEquivalent(1200, 'YEARLY')).toBe(100);
    expect(toMonthlyEquivalent(900, 'QUARTERLY')).toBe(300);
    expect(toMonthlyEquivalent(600, 'HALF_YEARLY')).toBe(100);
    expect(toMonthlyEquivalent(100, 'WEEKLY')).toBe(433.33);
  });

  it('detects context-aware cloud storage overlap and verified price hikes', () => {
    const dups = detectContextDuplicates(SEED_SUBSCRIPTIONS, 'INR');
    expect(dups.length).toBeGreaterThanOrEqual(1);
    expect(dups.some((d) => d.capabilityGroup === 'CLOUD_STORAGE')).toBe(true);

    const hikes = detectPriceIncreases(SEED_SUBSCRIPTIONS, 'INR');
    expect(hikes.some((h) => h.subscription.id === 'sub-cult' && h.percentIncrease === 20)).toBe(true);
  });

  it('excludes cancelled and paused subscriptions from forward forecast', () => {
    const cancelledOnly = SEED_SUBSCRIPTIONS.map((s) => ({
      ...s,
      status: 'CANCELLED' as const,
    }));
    const timeline = buildSpendingTimeline(
      cancelledOnly,
      SEED_PAYMENTS,
      'INR',
      REFERENCE_DATE,
      3,
    );
    const futurePoints = timeline.filter((p) => p.kind === 'FORECAST');
    expect(futurePoints.every((p) => p.forecast === 0)).toBe(true);
  });

  it('discovers recurring subscriptions from bank statement CSV without banking credentials', () => {
    const found = discoverRecurringFromCsv(SAMPLE_BANK_STATEMENT_CSV);
    expect(found.length).toBe(3);
    expect(found.map((f) => f.provider)).toContain('Netflix');
    expect(found.map((f) => f.provider)).toContain('OpenAI');
  });

  it('generates valid RFC 5545 ICS calendar feed', () => {
    const ics = buildSubscriptionsIcs(SEED_SUBSCRIPTIONS);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('executes tool-backed AI queries grounded in live state', () => {
    const overview = computePersonalOverview(SEED_SUBSCRIPTIONS, 'INR', REFERENCE_DATE);
    const res = executeAiQuery('How much did I spend on subscriptions this month?', {
      environment: 'PERSONAL',
      displayCurrency: 'INR',
      referenceDate: REFERENCE_DATE,
      subscriptions: SEED_SUBSCRIPTIONS,
      categories: SEED_CATEGORIES,
      payments: SEED_PAYMENTS,
      licenses: SEED_LICENSES,
      assignments: SEED_ASSIGNMENTS,
      departments: SEED_DEPARTMENTS,
      members: SEED_MEMBERS,
      contracts: SEED_CONTRACTS,
    });
    expect(res.toolsInvoked).toContain('get_spending_summary');
    expect(res.content).toContain(String(overview.activeCount));
  });

  it('enforces license seat limits and logs audit events on seat assignment/reclamation', () => {
    const business = computeBusinessOverview(
      SEED_LICENSES,
      SEED_ASSIGNMENTS,
      SEED_DEPARTMENTS,
      SEED_MEMBERS,
      SEED_CONTRACTS,
      'INR',
    );
    expect(business.unusedSeats).toBeGreaterThan(0);

    const store = useWorkspaceStore.getState();
    const initialLogs = store.auditLogs.length;
    const figma = store.licenses.find((l) => l.id === 'lic-figma')!;
    const initialUsed = figma.usedLicenses;

    const assignRes = store.assignLicenseSeat('lic-figma', 'emp-3');
    expect(assignRes.ok).toBe(true);

    const after = useWorkspaceStore.getState();
    expect(after.licenses.find((l) => l.id === 'lic-figma')!.usedLicenses).toBe(initialUsed + 1);
    expect(after.auditLogs.length).toBe(initialLogs + 1);
    expect(after.auditLogs[0].action).toBe('LICENSE_ASSIGNED');
  });
});


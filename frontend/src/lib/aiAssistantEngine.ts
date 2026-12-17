import {
  computeBusinessOverview,
  computeCategoryBreakdown,
  computePersonalOverview,
} from './analyticsEngine';
import { diffDays, formatShortDate } from './dateUtils';
import {
  convertCurrency,
  formatMoney,
  roundMoney,
  toMonthlyEquivalent,
} from './formatCurrency';
import type {
  AiChatMessage,
  BusinessLicense,
  CategoryMeta,
  CurrencyCode,
  Department,
  LicenseAssignment,
  OrganizationMember,
  PaymentRecord,
  Subscription,
  VendorContract,
  WorkspaceEnvironment,
} from '@/types/domain';

export interface AiEngineContext {
  environment: WorkspaceEnvironment;
  displayCurrency: CurrencyCode;
  referenceDate: string;
  subscriptions: Subscription[];
  categories: CategoryMeta[];
  payments: PaymentRecord[];
  licenses: BusinessLicense[];
  assignments: LicenseAssignment[];
  departments: Department[];
  members: OrganizationMember[];
  contracts: VendorContract[];
}

export function executeAiQuery(
  prompt: string,
  ctx: AiEngineContext,
): Omit<AiChatMessage, 'id' | 'sender' | 'createdAt'> {
  const q = prompt.toLowerCase();
  const cur = ctx.displayCurrency;
  const personal = computePersonalOverview(ctx.subscriptions, cur, ctx.referenceDate);
  const business = computeBusinessOverview(
    ctx.licenses,
    ctx.assignments,
    ctx.departments,
    ctx.members,
    ctx.contracts,
    cur,
  );

  // Business-specific queries
  if (
    q.includes('license') ||
    q.includes('unused') ||
    q.includes('seat') ||
    q.includes('department') ||
    q.includes('contract') ||
    q.includes('saas') ||
    (ctx.environment === 'BUSINESS' && (q.includes('save') || q.includes('spend') || q.includes('cost')))
  ) {
    if (q.includes('department')) {
      const sortedDepts = [...business.deptSpend].sort(
        (a, b) => b.monthlySpend - a.monthlySpend,
      );
      const top = sortedDepts[0];
      return {
        content: top
          ? `Across ${sortedDepts.length} departments, **${top.name}** currently has the highest SaaS spend at **${formatMoney(top.monthlySpend, cur)}/month** (${top.budgetUtilizationPct}% of its ${formatMoney(top.monthlyBudgetConverted, cur)} monthly budget). Total organization run-rate is **${formatMoney(business.monthlyRunRate, cur)}/month**.`
          : 'No department spend records are available yet.',
        toolsInvoked: ['get_department_spending', 'get_org_saas_run_rate'],
        highlights: sortedDepts.slice(0, 3).map((d) => ({
          label: d.name,
          value: `${formatMoney(d.monthlySpend, cur)}/mo`,
        })),
        followUps: [
          'Which software licenses have unused seats?',
          'Which vendor contracts need renewal approval?',
        ],
      };
    }

    if (q.includes('contract') || q.includes('approval') || q.includes('vendor')) {
      const pending = business.pendingApprovals;
      return {
        content:
          pending.length > 0
            ? `There are **${pending.length} vendor contract(s)** awaiting review or renegotiation: ${pending.map((c) => `**${c.contractName}** (${formatMoney(convertCurrency(c.contractValue, c.currency, cur), cur)} renewing ${formatShortDate(c.renewalDate)})`).join(', ')}.`
            : 'All active vendor contracts are currently approved with no pending renewal bottlenecks.',
        toolsInvoked: ['get_pending_contract_approvals'],
        highlights: pending.slice(0, 3).map((c) => ({
          label: c.vendorName,
          value: c.approvalStatus.replace('_', ' '),
        })),
        followUps: ['How much can we save from unused licenses?', 'Show department-wise spending'],
      };
    }

    const wasteful = [...business.licenseSummaries]
      .filter((l) => l.unusedSeats > 0 || l.dormantSeats > 0)
      .sort((a, b) => b.annualRecoverableWaste - a.annualRecoverableWaste);

    return {
      content:
        wasteful.length > 0
          ? `Your organization currently has **${business.unusedSeats} unassigned seats** plus dormant licenses across **${wasteful.length} tools**, representing **${formatMoney(business.annualRecoverableWaste, cur)}/year** in recoverable SaaS waste. Largest opportunity: **${wasteful[0].softwareName}** (${wasteful[0].unusedSeats} unassigned, ${wasteful[0].dormantSeats} dormant).`
          : `License utilization is **${business.overallUtilizationPct}%** with zero unassigned seats detected.`,
      toolsInvoked: ['get_business_license_waste', 'get_authorized_dormant_seats'],
      highlights: [
        { label: 'Unused Seats', value: `${business.unusedSeats} / ${business.totalSeats}` },
        { label: 'Monthly Waste', value: formatMoney(business.monthlyRecoverableWaste, cur) },
        { label: 'Annual Savings', value: formatMoney(business.annualRecoverableWaste, cur) },
      ],
      followUps: [
        'Which department spends the most?',
        'Which vendor contracts need renewal approval?',
      ],
    };
  }

  // Personal: compare this month vs last month
  if (q.includes('compare') || q.includes('last month')) {
    const currentYm = ctx.referenceDate.slice(0, 7);
    const [yr, mo] = currentYm.split('-').map(Number);
    const prevDate = new Date(Date.UTC(yr, mo - 2, 1));
    const prevYm = `${prevDate.getUTCFullYear()}-${String(prevDate.getUTCMonth() + 1).padStart(2, '0')}`;

    const currPaid = roundMoney(
      ctx.payments
        .filter((p) => p.status === 'PAID' && p.paymentDate.startsWith(currentYm))
        .reduce((s, p) => s + convertCurrency(p.amount, p.currency, cur), 0),
    );
    const prevPaid = roundMoney(
      ctx.payments
        .filter((p) => p.status === 'PAID' && p.paymentDate.startsWith(prevYm))
        .reduce((s, p) => s + convertCurrency(p.amount, p.currency, cur), 0),
    );
    const delta = roundMoney(currPaid - prevPaid);
    const pct = prevPaid > 0 ? Math.round((delta / prevPaid) * 1000) / 10 : 0;

    return {
      content: `Recorded subscription spend for **${currentYm}** is **${formatMoney(currPaid, cur)}**, compared to **${formatMoney(prevPaid, cur)}** in **${prevYm}** (${delta >= 0 ? '+' : ''}${formatMoney(delta, cur)}, ${pct >= 0 ? '+' : ''}${pct}%). Active recurring monthly commitment stands at **${formatMoney(personal.monthlySpend, cur)}/mo**.`,
      toolsInvoked: ['compare_monthly_payments', 'get_spending_summary'],
      highlights: [
        { label: currentYm, value: formatMoney(currPaid, cur) },
        { label: prevYm, value: formatMoney(prevPaid, cur) },
        { label: 'Delta', value: `${delta >= 0 ? '+' : ''}${formatMoney(delta, cur)}` },
      ],
      followUps: [
        'Which subscriptions are costing me the most?',
        'How much can I save if I cancel unused services?',
      ],
    };
  }

  // Personal: most expensive subscriptions
  if (q.includes('most') || q.includes('expensive') || q.includes('highest') || q.includes('top')) {
    const ranked = [...ctx.subscriptions]
      .filter((s) => s.status === 'ACTIVE')
      .map((s) => ({
        sub: s,
        monthly: toMonthlyEquivalent(
          convertCurrency(s.amount, s.currency, cur),
          s.billingFrequency,
          s.customIntervalDays,
        ),
      }))
      .sort((a, b) => b.monthly - a.monthly);

    const top3 = ranked.slice(0, 3);
    const categories = computeCategoryBreakdown(ctx.subscriptions, ctx.categories, cur);
    return {
      content:
        top3.length > 0
          ? `Your top active subscriptions by normalized monthly cost are ${top3.map((t, i) => `**#${i + 1} ${t.sub.name}** (${formatMoney(t.monthly, cur)}/mo)`).join(', ')}. Your highest-spend category is **${categories[0]?.name ?? 'N/A'}** at **${formatMoney(categories[0]?.monthlyAmount ?? 0, cur)}/mo**.`
          : 'You currently have no active subscriptions recorded.',
      toolsInvoked: ['rank_subscriptions_by_monthly_cost', 'get_category_breakdown'],
      highlights: top3.map((t) => ({
        label: t.sub.name,
        value: `${formatMoney(t.monthly, cur)}/mo`,
      })),
      followUps: [
        'How much can I save if I cancel unused services?',
        'What are my upcoming payments?',
      ],
    };
  }

  // Personal: savings & duplicates & price hikes
  if (q.includes('save') || q.includes('cancel') || q.includes('duplicate') || q.includes('waste') || q.includes('price')) {
    const dup = personal.duplicates[0];
    const hike = personal.priceIncreases[0];
    return {
      content: `Based on your live subscriptions, you can save approximately **${formatMoney(personal.potentialAnnualSavings, cur)}/year**. ${
        dup
          ? `Primary driver: overlapping **${dup.label}** tools (${dup.subscriptions.map((s) => s.name).join(' & ')}) costing **${formatMoney(dup.annualOverlapWaste, cur)}/yr** in redundant capacity.`
          : 'No overlapping capability duplicates found.'
      }${
        hike
          ? ` Also flagged: **${hike.subscription.name}** increased by **+${hike.percentIncrease}%** (+${formatMoney(hike.annualImpact, cur)}/yr impact).`
          : ''
      }`,
      toolsInvoked: ['detect_overlapping_services', 'detect_price_increases', 'calculate_savings_opportunities'],
      highlights: [
        { label: 'Potential Annual Savings', value: formatMoney(personal.potentialAnnualSavings, cur) },
        { label: 'Overlap Groups', value: String(personal.duplicates.length) },
        { label: 'Health Score', value: `${personal.health.score}/100` },
      ],
      followUps: [
        'What are my upcoming payments?',
        'How much did I spend on subscriptions this month?',
      ],
    };
  }

  // Personal: upcoming payments
  if (q.includes('upcoming') || q.includes('next') || q.includes('due') || q.includes('renew')) {
    const upcoming = personal.upcoming14;
    return {
      content:
        upcoming.length > 0
          ? `You have **${upcoming.length} payment(s)** due in the next 14 days totaling **${formatMoney(personal.upcoming14Total, cur)}**: ${upcoming.slice(0, 4).map((u) => `**${u.name}** on ${formatShortDate(u.nextBillingDate)} (${formatMoney(convertCurrency(u.amount, u.currency, cur), cur)}, in ${diffDays(ctx.referenceDate, u.nextBillingDate)}d)`).join('; ')}.`
          : 'No subscription renewals or trial conversions are scheduled in the next 14 days.',
      toolsInvoked: ['get_upcoming_renewals'],
      highlights: upcoming.slice(0, 3).map((u) => ({
        label: u.name,
        value: formatShortDate(u.nextBillingDate),
      })),
      followUps: [
        'How much did I spend on subscriptions this month?',
        'How much can I save if I cancel unused services?',
      ],
    };
  }

  // Default: Personal spending summary
  return {
    content: `You currently track **${personal.activeCount} active subscriptions** (plus **${personal.trialCount} active trial(s)**). Your normalized monthly recurring spend is **${formatMoney(personal.monthlySpend, cur)}/mo**, projecting **${formatMoney(personal.annualSpend, cur)}/year**. Your Subscription Health Score is **${personal.health.score}/100 (${personal.health.grade})**.`,
    toolsInvoked: ['get_spending_summary', 'compute_health_score'],
    highlights: [
      { label: 'Monthly Spend', value: formatMoney(personal.monthlySpend, cur) },
      { label: 'Annual Projection', value: formatMoney(personal.annualSpend, cur) },
      { label: 'Health Score', value: `${personal.health.score}/100` },
    ],
    followUps: [
      'Which subscriptions are costing me the most?',
      'What are my upcoming payments?',
      'How much can I save if I cancel unused services?',
    ],
  };
}


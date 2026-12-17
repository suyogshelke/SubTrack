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
  AiAction,
  AiChatMessage,
  BillingFrequency,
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

function parseInlineCreate(prompt: string): AiAction | null {
  const match = prompt.trim().match(
    /^add\s+([a-zA-Z0-9 ._-]{2,40}?)\s+(?:for|at|@)?\s*(?:₹|\$|€|£)?(\d+(?:\.\d{1,2})?)\s*(inr|usd|eur|gbp)?\s*(weekly|monthly|quarterly|yearly)?/i,
  );
  if (!match) return null;
  const name = match[1].trim();
  const amount = Number(match[2]);
  if (!name || !Number.isFinite(amount) || amount <= 0) return null;
  const currency = match[3] ? (match[3].toUpperCase() as CurrencyCode) : undefined;
  const freqRaw = match[4] ? (match[4].toUpperCase() as BillingFrequency) : 'MONTHLY';
  const lower = name.toLowerCase();
  const categorySlug =
    lower.includes('netflix') || lower.includes('prime') || lower.includes('hotstar')
      ? 'cat-entertainment'
      : lower.includes('spotify') || lower.includes('music')
        ? 'cat-music'
        : lower.includes('icloud') || lower.includes('drive') || lower.includes('dropbox')
          ? 'cat-cloud'
          : lower.includes('gpt') || lower.includes('claude') || lower.includes('copilot') || lower.includes('gemini')
            ? 'cat-ai'
            : lower.includes('github') || lower.includes('vercel') || lower.includes('aws')
              ? 'cat-developer'
              : 'cat-productivity';

  return {
    type: 'CREATE_SUBSCRIPTION',
    label: `Add ${name}`,
    subscriptionName: name,
    provider: name,
    amount,
    currency,
    billingFrequency: freqRaw,
    categorySlug,
  };
}

export function executeAiQuery(
  prompt: string,
  ctx: AiEngineContext,
): Omit<AiChatMessage, 'id' | 'sender' | 'createdAt'> {
  const trimmed = prompt.trim();
  const q = trimmed.toLowerCase();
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

  // Quick theme/currency/notification controls
  if (q.includes('dark mode') || q === 'dark' || q.includes('switch to dark')) {
    return {
      content: 'Switched SubTrack to **Dark Mode**.',
      toolsInvoked: ['set_theme'],
      highlights: [{ label: 'Theme', value: 'Dark' }],
      actions: [{ type: 'SET_THEME', label: 'Dark Mode', theme: 'dark' }],
      followUps: ['Switch to light mode', 'Show analysis'],
    };
  }

  if (q.includes('light mode') || q === 'light' || q.includes('switch to light')) {
    return {
      content: 'Switched SubTrack to **Light Mode**.',
      toolsInvoked: ['set_theme'],
      highlights: [{ label: 'Theme', value: 'Light' }],
      actions: [{ type: 'SET_THEME', label: 'Light Mode', theme: 'light' }],
      followUps: ['Switch to dark mode', 'My subscriptions'],
    };
  }

  if (/\b(usd|inr|eur|gbp)\b/.test(q)) {
    const nextCur: CurrencyCode = q.includes('usd')
      ? 'USD'
      : q.includes('eur')
        ? 'EUR'
        : q.includes('gbp')
          ? 'GBP'
          : 'INR';
    return {
      content: `Updated your display currency lens to **${nextCur}**.`,
      toolsInvoked: ['set_currency'],
      highlights: [{ label: 'Currency', value: nextCur }],
      actions: [{ type: 'SET_CURRENCY', label: `Currency: ${nextCur}`, currency: nextCur }],
      followUps: ['Show analysis', 'My subscriptions'],
    };
  }

  if (q.includes('mark') && q.includes('read')) {
    return {
      content: 'Marked all notifications and renewal reminders as read.',
      toolsInvoked: ['mark_notifications_read'],
      highlights: [{ label: 'Notifications', value: 'Cleared' }],
      actions: [{ type: 'MARK_NOTIFICATIONS_READ', label: 'Clear Alerts' }],
      followUps: ['Upcoming payments', 'Show dashboard'],
    };
  }

  // Create/Pause/Resume/Cancel subscriptions via chat
  const inlineCreate = parseInlineCreate(trimmed);
  if (inlineCreate) {
    return {
      content: `Added **${inlineCreate.subscriptionName}** (${inlineCreate.currency || cur} ${inlineCreate.amount} / ${inlineCreate.billingFrequency?.toLowerCase()}) to your subscriptions.`,
      toolsInvoked: ['create_subscription'],
      highlights: [
        { label: inlineCreate.subscriptionName || 'Plan', value: `${inlineCreate.currency || cur} ${inlineCreate.amount}` },
      ],
      actions: [
        inlineCreate,
        { type: 'NAVIGATE', label: 'View Subscriptions', route: '/app/subscriptions', environment: 'PERSONAL' },
      ],
      followUps: ['Show my subscriptions', 'Show analysis'],
    };
  }

  if (q === 'add' || q.includes('add subscription') || q.includes('new subscription') || q.includes('add plan')) {
    return {
      content: 'Opening the Add Subscription dialog for you now.',
      toolsInvoked: ['open_add_subscription'],
      highlights: [{ label: 'Current Active', value: String(personal.activeCount) }],
      actions: [{ type: 'OPEN_ADD_SUBSCRIPTION', label: 'Add Subscription', route: '/app/subscriptions?add=1' }],
      followUps: ['Add Netflix 649 monthly', 'Show my subscriptions'],
    };
  }

  const statusActionMatch = q.match(/^(pause|resume|cancel)\s+(.+)$/i);
  if (statusActionMatch) {
    const verb = statusActionMatch[1].toLowerCase();
    const target = statusActionMatch[2].trim();
    const found = ctx.subscriptions.find(
      (s) => s.name.toLowerCase().includes(target) || s.provider.toLowerCase().includes(target),
    );
    if (found) {
      const type =
        verb === 'pause'
          ? 'PAUSE_SUBSCRIPTION'
          : verb === 'resume'
            ? 'RESUME_SUBSCRIPTION'
            : 'CANCEL_SUBSCRIPTION';
      return {
        content: `Updated **${found.name}** status to **${verb === 'pause' ? 'PAUSED' : verb === 'resume' ? 'ACTIVE' : 'CANCELLED'}**.`,
        toolsInvoked: [`${verb}_subscription`],
        highlights: [{ label: found.name, value: verb.toUpperCase() }],
        actions: [{ type, label: `${verb} ${found.name}`, subscriptionName: found.name }],
        followUps: ['Show my subscriptions', 'Show analysis'],
      };
    }
  }

  // Dashboard navigation commands & random project keywords
  if (
    q.includes('analysis') ||
    q.includes('analytics') ||
    q.includes('intelligence') ||
    q.includes('forecast') ||
    q.includes('trend') ||
    q.includes('chart')
  ) {
    const categories = computeCategoryBreakdown(ctx.subscriptions, ctx.categories, cur);
    const topCat = categories[0];
    return {
      content: `Opened **Spending Intelligence**. Active monthly spend is **${formatMoney(personal.monthlySpend, cur)}/mo** (${formatMoney(personal.annualSpend, cur)}/yr), with **${formatMoney(personal.potentialAnnualSavings, cur)}/yr** in potential savings${topCat ? ` and top category **${topCat.name}**` : ''}.`,
      toolsInvoked: ['get_spending_summary', 'get_category_breakdown', 'navigate_analytics'],
      highlights: [
        { label: 'Monthly Spend', value: formatMoney(personal.monthlySpend, cur) },
        { label: 'Potential Savings', value: formatMoney(personal.potentialAnnualSavings, cur) },
        { label: 'Health Score', value: `${personal.health.score}/100` },
      ],
      actions: [{ type: 'NAVIGATE', label: 'Open Spending Intelligence', route: '/app/analytics', environment: 'PERSONAL' }],
      followUps: ['My subscriptions', 'Show renewal calendar'],
    };
  }

  if (q.includes('my subscription') || q === 'subscriptions' || q === 'subs' || q.includes('show subscription')) {
    const listPreview =
      ctx.subscriptions.length > 0
        ? ctx.subscriptions
            .slice(0, 4)
            .map((s) => `**${s.name}** (${formatMoney(s.amount, s.currency)} · ${s.status})`)
            .join(', ')
        : 'You currently have 0 subscriptions saved. Click + Add Subscription or tell me "Add Netflix 649 monthly".';
    return {
      content: `Opened **Subscriptions & Payments** (${ctx.subscriptions.length} total). ${listPreview}`,
      toolsInvoked: ['list_subscriptions', 'navigate_subscriptions'],
      highlights: [
        { label: 'Active', value: String(personal.activeCount) },
        { label: 'Monthly Spend', value: formatMoney(personal.monthlySpend, cur) },
      ],
      actions: [{ type: 'NAVIGATE', label: 'Open Subscriptions', route: '/app/subscriptions', environment: 'PERSONAL' }],
      followUps: ['Add subscription', 'Show analysis'],
    };
  }

  if (q.includes('calendar') || q.includes('schedule')) {
    return {
      content: `Opened **Renewal Calendar**. You have **${personal.upcoming14.length} charge(s)** due in the next 14 days totaling **${formatMoney(personal.upcoming14Total, cur)}**.`,
      toolsInvoked: ['get_upcoming_renewals', 'navigate_calendar'],
      highlights: [{ label: 'Due (14d)', value: formatMoney(personal.upcoming14Total, cur) }],
      actions: [{ type: 'NAVIGATE', label: 'Open Calendar', route: '/app/calendar', environment: 'PERSONAL' }],
      followUps: ['My subscriptions', 'Export reports'],
    };
  }

  if (q.includes('report') || q.includes('export') || q.includes('pdf') || q.includes('csv') || q.includes('excel')) {
    return {
      content: 'Opened **Reports & Exports** — you can export PDF, CSV, or Excel summaries directly here.',
      toolsInvoked: ['navigate_reports'],
      highlights: [{ label: 'Annual Projection', value: formatMoney(personal.annualSpend, cur) }],
      actions: [{ type: 'NAVIGATE', label: 'Open Reports', route: '/app/reports' }],
      followUps: ['Show analysis', 'Show settings'],
    };
  }

  if (q.includes('setting') || q.includes('preferences') || q.includes('accent')) {
    return {
      content: 'Opened **Settings & Theme Studio** for accent colors, layout density, and currency defaults.',
      toolsInvoked: ['navigate_settings'],
      highlights: [{ label: 'Currency', value: cur }],
      actions: [{ type: 'NAVIGATE', label: 'Open Settings', route: '/app/settings' }],
      followUps: ['Switch to light mode', 'Show dashboard'],
    };
  }

  if (q.includes('overview') || q.includes('dashboard') || q === 'home') {
    return {
      content: `Opened **${ctx.environment === 'BUSINESS' ? 'Business SaaS Overview' : 'Personal Overview'}**. Monthly spend: **${formatMoney(personal.monthlySpend, cur)}/mo**, Health Score: **${personal.health.score}/100**.`,
      toolsInvoked: ['navigate_dashboard', 'get_spending_summary'],
      highlights: [
        { label: 'Active', value: String(personal.activeCount) },
        { label: 'Health Score', value: `${personal.health.score}/100` },
      ],
      actions: [
        {
          type: 'NAVIGATE',
          label: 'Open Dashboard',
          route: ctx.environment === 'BUSINESS' ? '/app/business/dashboard' : '/app/dashboard',
        },
      ],
      followUps: ['Show analysis', 'My subscriptions'],
    };
  }

  // Business-specific queries & navigation
  if (
    q.includes('license') ||
    q.includes('unused') ||
    q.includes('seat') ||
    q.includes('department') ||
    q.includes('contract') ||
    q.includes('vendor') ||
    q.includes('audit') ||
    q.includes('employee') ||
    q.includes('business') ||
    q.includes('saas') ||
    (ctx.environment === 'BUSINESS' && (q.includes('save') || q.includes('spend') || q.includes('cost')))
  ) {
    if (q.includes('audit')) {
      return {
        content: 'Opened **Organization Audit Logs** showing member changes, license allocations, and contract approvals.',
        toolsInvoked: ['navigate_business_audit'],
        highlights: [{ label: 'Scope', value: 'Business Audit' }],
        actions: [{ type: 'NAVIGATE', label: 'Open Audit Logs', route: '/app/business/audit', environment: 'BUSINESS' }],
        followUps: ['Show SaaS licenses', 'Switch to Personal'],
      };
    }

    if (q.includes('employee')) {
      return {
        content: 'Opened **Employees & Departments** to manage members and departmental SaaS allocations.',
        toolsInvoked: ['navigate_business_employees'],
        highlights: [{ label: 'Departments', value: String(ctx.departments.length) }],
        actions: [{ type: 'NAVIGATE', label: 'Open Employees', route: '/app/business/employees', environment: 'BUSINESS' }],
        followUps: ['Which department spends the most?', 'Show SaaS licenses'],
      };
    }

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
        actions: [{ type: 'NAVIGATE', label: 'View Employees & Depts', route: '/app/business/employees', environment: 'BUSINESS' }],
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
        actions: [{ type: 'NAVIGATE', label: 'Open Vendors & Renewals', route: '/app/business/vendors', environment: 'BUSINESS' }],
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
      actions: [
        {
          type: 'NAVIGATE',
          label: q.includes('business') && !q.includes('license') ? 'Open Org Dashboard' : 'Open SaaS Licenses',
          route: q.includes('business') && !q.includes('license') ? '/app/business/dashboard' : '/app/business/licenses',
          environment: 'BUSINESS',
        },
      ],
      followUps: [
        'Which department spends the most?',
        'Which vendor contracts need renewal approval?',
      ],
    };
  }

  // Switch back to personal explicitly
  if (q.includes('personal')) {
    return {
      content: `Switched to **Personal Environment**. Monthly recurring spend: **${formatMoney(personal.monthlySpend, cur)}/mo**.`,
      toolsInvoked: ['switch_environment'],
      highlights: [{ label: 'Environment', value: 'Personal' }],
      actions: [{ type: 'SWITCH_ENVIRONMENT', label: 'Personal Dashboard', environment: 'PERSONAL', route: '/app/dashboard' }],
      followUps: ['My subscriptions', 'Show analysis'],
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

  // Personal: savings & duplicates & price hikes & health
  if (q.includes('save') || q.includes('cancel') || q.includes('duplicate') || q.includes('waste') || q.includes('price') || q.includes('health') || q.includes('score')) {
    const dup = personal.duplicates[0];
    const hike = personal.priceIncreases[0];
    return {
      content: `Based on your live subscriptions, you can save approximately **${formatMoney(personal.potentialAnnualSavings, cur)}/year** (Health Score: **${personal.health.score}/100**). ${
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

  // Greetings, help, or random project-related words
  if (/^(hi|hello|hey|help|commands|robo)\b/.test(q)) {
    return {
      content: `Hi! I'm **SubTrack Robo**. Try commands like **"Show analysis"**, **"My subscriptions"**, **"Add Netflix 649 monthly"**, **"Upcoming calendar"**, **"Switch to Business"**, or **"Dark/Light mode"**.`,
      toolsInvoked: ['get_spending_summary', 'robo_help'],
      highlights: [
        { label: 'Monthly Spend', value: formatMoney(personal.monthlySpend, cur) },
        { label: 'Health Score', value: `${personal.health.score}/100` },
      ],
      followUps: ['Show analysis', 'My subscriptions', 'Switch to Business'],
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
      'Show analysis',
      'My subscriptions',
      'What are my upcoming payments?',
    ],
  };
}

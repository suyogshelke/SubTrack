import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Layers,
  PiggyBank,
  Plus,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { AnimatedNumber } from '@/components/animations/AnimatedNumber';
import { TiltGlassCard } from '@/components/animations/TiltGlassCard';
import { CategoryDonutChart } from '@/components/charts/CategoryDonutChart';
import { HealthScoreGauge } from '@/components/charts/HealthScoreGauge';
import { SpendingTrendChart } from '@/components/charts/SpendingTrendChart';
import { SubscriptionDiscoveryBar } from '@/components/discovery/SubscriptionDiscoveryBar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  buildSpendingTimeline,
  computeCategoryBreakdown,
  computePersonalOverview,
} from '@/lib/analyticsEngine';
import { diffDays, formatShortDate } from '@/lib/dateUtils';
import { convertCurrency, formatMoney, toMonthlyEquivalent } from '@/lib/formatCurrency';
import { useThemeStore } from '@/store/themeStore';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { SubscriptionModal } from '@/features/subscriptions/SubscriptionModal';

export function PersonalDashboardPage() {
  const subscriptions = useWorkspaceStore((s) => s.subscriptions);
  const categories = useWorkspaceStore((s) => s.categories);
  const payments = useWorkspaceStore((s) => s.payments);
  const referenceDate = useWorkspaceStore((s) => s.referenceDate);
  const displayCurrency = useThemeStore((s) => s.displayCurrency);

  const [addModalOpen, setAddModalOpen] = useState(false);

  const overview = computePersonalOverview(subscriptions, displayCurrency, referenceDate);
  const categoryBreakdown = computeCategoryBreakdown(subscriptions, categories, displayCurrency);
  const timeline = buildSpendingTimeline(
    subscriptions,
    payments,
    displayCurrency,
    referenceDate,
    6,
  );

  const topExpensive = [...subscriptions]
    .filter((s) => s.status === 'ACTIVE')
    .map((s) => ({
      sub: s,
      monthly: toMonthlyEquivalent(
        convertCurrency(s.amount, s.currency, displayCurrency),
        s.billingFrequency,
        s.customIntervalDays,
      ),
    }))
    .sort((a, b) => b.monthly - a.monthly)
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Personal Overview</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Real-time recurring expenditure, renewal timeline, and savings intelligence.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/app/assistant">
            <Button variant="secondary" size="sm">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              Ask AI Assistant
            </Button>
          </Link>
          <Button size="sm" onClick={() => setAddModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Subscription
          </Button>
        </div>
      </div>

      {/* Primary Discovery Lookup Bar */}
      <SubscriptionDiscoveryBar mode="PERSONAL" />

      {/* Top 6 KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <TiltGlassCard delay={0}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Active Subscriptions
            </span>
            <Layers className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <AnimatedNumber
              value={overview.activeCount}
              formatter={(v) => String(Math.round(v))}
              className="font-numeric text-3xl font-bold"
            />
            {overview.trialCount > 0 && (
              <Badge variant="warning">{overview.trialCount} trial</Badge>
            )}
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            {overview.pausedCount} paused · Tracked in {displayCurrency}
          </p>
        </TiltGlassCard>

        <TiltGlassCard delay={0.04}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Monthly Spending
            </span>
            <CreditCard className="h-4 w-4 text-[var(--accent-secondary)]" />
          </div>
          <div className="mt-3">
            <AnimatedNumber
              value={overview.monthlySpend}
              formatter={(v) => formatMoney(v, displayCurrency)}
              className="font-numeric text-3xl font-bold"
            />
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            Normalized monthly commitment across active cycles
          </p>
        </TiltGlassCard>

        <TiltGlassCard delay={0.08}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Projected Annual Spend
            </span>
            <TrendingUp className="h-4 w-4 text-[var(--accent-highlight)]" />
          </div>
          <div className="mt-3">
            <AnimatedNumber
              value={overview.annualSpend}
              formatter={(v) => formatMoney(v, displayCurrency)}
              className="font-numeric text-3xl font-bold"
            />
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            Excludes paused &amp; cancelled subscriptions
          </p>
        </TiltGlassCard>

        <TiltGlassCard delay={0.12}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Upcoming (Next 14 Days)
            </span>
            <CalendarClock className="h-4 w-4 text-[var(--color-warning)]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <AnimatedNumber
              value={overview.upcoming14Total}
              formatter={(v) => formatMoney(v, displayCurrency)}
              className="font-numeric text-3xl font-bold"
            />
            <Badge variant="default">{overview.upcoming14.length} due</Badge>
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            Next charge:{' '}
            {overview.upcoming14[0]
              ? `${overview.upcoming14[0].name} (${formatShortDate(overview.upcoming14[0].nextBillingDate)})`
              : 'None due soon'}
          </p>
        </TiltGlassCard>

        <TiltGlassCard delay={0.16}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Potential Annual Savings
            </span>
            <PiggyBank className="h-4 w-4 text-[var(--color-success)]" />
          </div>
          <div className="mt-3">
            <AnimatedNumber
              value={overview.potentialAnnualSavings}
              formatter={(v) => formatMoney(v, displayCurrency)}
              className="font-numeric text-3xl font-bold text-[var(--color-success)]"
            />
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            {overview.duplicates.length} overlap group(s) · {overview.priceIncreases.length} price hike(s)
          </p>
        </TiltGlassCard>

        <TiltGlassCard delay={0.2}>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Subscription Health Score
            </span>
            <Link
              to="/app/analytics"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
            >
              Explain
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
          <HealthScoreGauge health={overview.health} />
        </TiltGlassCard>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <GlassCard className="lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Monthly Spend &amp; 6-Month Forecast</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Solid line shows paid history; dashed teal line projects upcoming billing dates.
              </p>
            </div>
            <Badge variant="teal">Live Schedule Projection</Badge>
          </div>
          <SpendingTrendChart data={timeline} currency={displayCurrency} />
        </GlassCard>

        <GlassCard className="lg:col-span-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold">Category Allocation</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Normalized monthly share across active categories.
            </p>
          </div>
          <CategoryDonutChart data={categoryBreakdown} currency={displayCurrency} />
        </GlassCard>
      </div>

      {/* Bottom Intelligence + Timeline + Top Cost */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Upcoming Timeline */}
        <GlassCard className="lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold">Upcoming Payment Timeline</h2>
            <Link
              to="/app/calendar"
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              Open Calendar
            </Link>
          </div>
          <div className="space-y-3">
            {overview.upcoming14.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--text-secondary)]">
                No renewals in the next 14 days.
              </p>
            ) : (
              overview.upcoming14.slice(0, 5).map((sub) => {
                const daysLeft = diffDays(referenceDate, sub.nextBillingDate);
                return (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between rounded-2xl border border-[var(--glass-border)] bg-[var(--bg-primary)]/40 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                        style={{ backgroundColor: sub.logoColor }}
                      >
                        {sub.logoBadge}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{sub.name}</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          {formatShortDate(sub.nextBillingDate)} ·{' '}
                          <span className={sub.status === 'TRIAL' ? 'text-[var(--color-warning)] font-semibold' : ''}>
                            {sub.status === 'TRIAL' ? `Trial ends in ${daysLeft}d` : `in ${daysLeft}d`}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="font-numeric text-sm font-semibold">
                      {formatMoney(
                        convertCurrency(sub.amount, sub.currency, displayCurrency),
                        displayCurrency,
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </GlassCard>

        {/* Most Expensive + Recent Activity */}
        <GlassCard className="lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold">Highest Monthly Impact</h2>
            <Link
              to="/app/subscriptions"
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              Manage All
            </Link>
          </div>
          <div className="space-y-3">
            {topExpensive.map(({ sub, monthly }) => (
              <div key={sub.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-primary)]">{sub.name}</span>
                  <span className="font-numeric font-semibold">
                    {formatMoney(monthly, displayCurrency)}/mo
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--glass-border)]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, Math.round((monthly / (overview.monthlySpend || 1)) * 100))}%`,
                      backgroundColor: sub.logoColor,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-[var(--glass-border)] pt-4">
            <div className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
              Recent Ledger Activity
            </div>
            <div className="space-y-2">
              {payments.slice(0, 3).map((p) => (
                <div key={p.id} className="flex items-center justify-between text-xs">
                  <span className="truncate text-[var(--text-secondary)]">
                    {p.subscriptionName} · {formatShortDate(p.paymentDate)}
                  </span>
                  <span className="font-numeric font-medium">
                    {formatMoney(convertCurrency(p.amount, p.currency, displayCurrency), displayCurrency)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </GlassCard>

        {/* AI Insights */}
        <GlassCard className="lg:col-span-4 flex flex-col justify-between">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
                <h2 className="text-base font-semibold">Smart Financial Insights</h2>
              </div>
              <Badge variant="accent">Verified</Badge>
            </div>

            <div className="space-y-3">
              {overview.duplicates.map((dup) => (
                <div
                  key={dup.capabilityGroup}
                  className="rounded-2xl border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 p-3.5"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--color-danger)]">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Overlap: {dup.label}
                    </span>
                    <span className="font-numeric">
                      Save {formatMoney(dup.annualOverlapWaste, displayCurrency)}/yr
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                    {dup.recommendation}
                  </p>
                </div>
              ))}

              {overview.priceIncreases.slice(0, 2).map((hike) => (
                <div
                  key={hike.subscription.id}
                  className="rounded-2xl border border-[var(--color-warning)]/30 bg-[var(--color-warning)]/10 p-3.5"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--color-warning)]">
                    <span>Price Hike: {hike.subscription.name}</span>
                    <span className="font-numeric">+{hike.percentIncrease}%</span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Increased from {formatMoney(hike.previousMonthly, displayCurrency)} to{' '}
                    {formatMoney(hike.currentMonthly, displayCurrency)}/mo (+
                    {formatMoney(hike.annualImpact, displayCurrency)}/yr impact).
                  </p>
                </div>
              ))}

              {overview.duplicates.length === 0 && overview.priceIncreases.length === 0 && (
                <div className="rounded-2xl border border-[var(--color-success)]/30 bg-[var(--color-success)]/10 p-4 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-[var(--color-success)]">
                    <CheckCircle2 className="h-4 w-4" />
                    No duplicate waste or recent price hikes detected
                  </div>
                </div>
              )}
            </div>
          </div>

          <Link to="/app/analytics" className="mt-4 block">
            <Button variant="secondary" className="w-full" size="sm">
              Open Spending Intelligence
            </Button>
          </Link>
        </GlassCard>
      </div>

      <SubscriptionModal open={addModalOpen} onClose={() => setAddModalOpen(false)} />
    </div>
  );
}


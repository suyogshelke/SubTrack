import { AlertTriangle, CheckCircle2, Pause, TrendingUp } from 'lucide-react';
import { CategoryDonutChart } from '@/components/charts/CategoryDonutChart';
import { HealthScoreGauge } from '@/components/charts/HealthScoreGauge';
import { SpendingTrendChart } from '@/components/charts/SpendingTrendChart';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  buildSpendingTimeline,
  computeCategoryBreakdown,
  computePersonalOverview,
} from '@/lib/analyticsEngine';
import { convertCurrency, formatMoney, toAnnualEquivalent, toMonthlyEquivalent } from '@/lib/formatCurrency';
import { useThemeStore } from '@/store/themeStore';
import { useWorkspaceStore } from '@/store/workspaceStore';

export function AnalyticsPage() {
  const subscriptions = useWorkspaceStore((s) => s.subscriptions);
  const categories = useWorkspaceStore((s) => s.categories);
  const payments = useWorkspaceStore((s) => s.payments);
  const referenceDate = useWorkspaceStore((s) => s.referenceDate);
  const setSubscriptionStatus = useWorkspaceStore((s) => s.setSubscriptionStatus);
  const displayCurrency = useThemeStore((s) => s.displayCurrency);

  const overview = computePersonalOverview(subscriptions, displayCurrency, referenceDate);
  const categoryBreakdown = computeCategoryBreakdown(subscriptions, categories, displayCurrency);
  const timeline = buildSpendingTimeline(
    subscriptions,
    payments,
    displayCurrency,
    referenceDate,
    6,
  );

  const activeRanked = [...subscriptions]
    .filter((s) => s.status === 'ACTIVE')
    .map((s) => {
      const conv = convertCurrency(s.amount, s.currency, displayCurrency);
      return {
        sub: s,
        monthly: toMonthlyEquivalent(conv, s.billingFrequency, s.customIntervalDays),
        annual: toAnnualEquivalent(conv, s.billingFrequency, s.customIntervalDays),
      };
    })
    .sort((a, b) => b.monthly - a.monthly);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold sm:text-3xl">Spending Intelligence</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Context-aware duplicate detection, verified price hike impact, and 6-month forecast.
        </p>
      </div>

      {/* Forecast & Health Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <GlassCard className="lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Historical vs. Forecasted Expenditure</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Forecast reflects active billing schedules and excludes paused/cancelled items.
              </p>
            </div>
            <Badge variant="accent">
              Annual Run-Rate: {formatMoney(overview.annualSpend, displayCurrency)}
            </Badge>
          </div>
          <SpendingTrendChart data={timeline} currency={displayCurrency} height={290} />
        </GlassCard>

        <GlassCard className="lg:col-span-4 space-y-4">
          <h2 className="text-base font-semibold">Health Score Diagnostics</h2>
          <HealthScoreGauge health={overview.health} />
          <div className="space-y-2 border-t border-[var(--glass-border)] pt-3">
            {overview.health.factors.map((f) => (
              <div
                key={f.id}
                className="rounded-xl border border-[var(--glass-border)] bg-[var(--bg-primary)]/40 p-2.5 text-xs"
              >
                <div className="flex items-center justify-between font-semibold">
                  <span>{f.label}</span>
                  <span className="font-numeric">{f.impact > 0 ? `+${f.impact}` : f.impact}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{f.detail}</p>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* Duplicate Detection + Price Increases */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <GlassCard className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Duplicate &amp; Overlap Detection</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Evaluates functional capability overlap—not naive text similarity.
              </p>
            </div>
            <Badge variant={overview.duplicates.length > 0 ? 'danger' : 'success'}>
              {overview.duplicates.length} group(s)
            </Badge>
          </div>

          {overview.duplicates.length === 0 ? (
            <div className="flex items-center gap-2 rounded-2xl border border-[var(--color-success)]/30 bg-[var(--color-success)]/10 p-4 text-xs text-[var(--color-success)]">
              <CheckCircle2 className="h-4 w-4" />
              All active subscriptions cover distinct capabilities.
            </div>
          ) : (
            <div className="space-y-3">
              {overview.duplicates.map((dup) => (
                <div
                  key={dup.capabilityGroup}
                  className="rounded-2xl border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/5 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <AlertTriangle className="h-4 w-4 text-[var(--color-danger)]" />
                      {dup.label}
                    </span>
                    <span className="font-numeric text-sm font-bold text-[var(--color-success)]">
                      Save {formatMoney(dup.annualOverlapWaste, displayCurrency)}/yr
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">{dup.recommendation}</p>
                  <div className="flex flex-wrap gap-2">
                    {dup.subscriptions.slice(1).map((secondary) => (
                      <Button
                        key={secondary.id}
                        size="sm"
                        variant="secondary"
                        onClick={() => setSubscriptionStatus(secondary.id, 'PAUSED')}
                      >
                        <Pause className="h-3.5 w-3.5" />
                        Pause {secondary.name}
                      </Button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        <GlassCard className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Price Increase Detection</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Verified billing increments flagged with annualized impact.
              </p>
            </div>
            <Badge variant={overview.priceIncreases.length > 0 ? 'warning' : 'success'}>
              {overview.priceIncreases.length} alert(s)
            </Badge>
          </div>

          {overview.priceIncreases.length === 0 ? (
            <div className="flex items-center gap-2 rounded-2xl border border-[var(--color-success)]/30 bg-[var(--color-success)]/10 p-4 text-xs text-[var(--color-success)]">
              <CheckCircle2 className="h-4 w-4" />
              No price increases recorded against historical baselines.
            </div>
          ) : (
            <div className="space-y-3">
              {overview.priceIncreases.map((hike) => (
                <div
                  key={hike.subscription.id}
                  className="rounded-2xl border border-[var(--color-warning)]/30 bg-[var(--color-warning)]/5 p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <TrendingUp className="h-4 w-4 text-[var(--color-warning)]" />
                      {hike.subscription.name}
                    </span>
                    <Badge variant="warning">+{hike.percentIncrease}%</Badge>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-[var(--text-secondary)]">
                    <span>
                      {formatMoney(hike.previousMonthly, displayCurrency)}/mo →{' '}
                      <strong className="text-[var(--text-primary)]">
                        {formatMoney(hike.currentMonthly, displayCurrency)}/mo
                      </strong>
                    </span>
                    <span className="font-numeric font-semibold text-[var(--color-warning)]">
                      +{formatMoney(hike.annualImpact, displayCurrency)}/yr
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>

      {/* Category + Service Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <GlassCard className="lg:col-span-5">
          <h2 className="mb-4 text-base font-semibold">Category Share</h2>
          <CategoryDonutChart data={categoryBreakdown} currency={displayCurrency} />
        </GlassCard>

        <GlassCard className="lg:col-span-7">
          <h2 className="mb-4 text-base font-semibold">Service-Wise Monthly vs. Annual Cost</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-table text-xs">
              <thead className="border-b border-[var(--glass-border)] text-[var(--text-muted)] uppercase">
                <tr>
                  <th className="pb-2.5">Service</th>
                  <th className="pb-2.5">Monthly Eq.</th>
                  <th className="pb-2.5">Annual Eq.</th>
                  <th className="pb-2.5 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--glass-border)]">
                {activeRanked.map(({ sub, monthly, annual }) => (
                  <tr key={sub.id}>
                    <td className="py-2.5 font-medium text-[var(--text-primary)]">{sub.name}</td>
                    <td className="py-2.5 font-numeric">{formatMoney(monthly, displayCurrency)}</td>
                    <td className="py-2.5 font-numeric text-[var(--text-secondary)]">
                      {formatMoney(annual, displayCurrency)}
                    </td>
                    <td className="py-2.5 text-right font-numeric">
                      {Math.round((monthly / (overview.monthlySpend || 1)) * 100)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}


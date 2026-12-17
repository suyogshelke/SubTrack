import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  FileCheck2,
  KeyRound,
  PiggyBank,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { AnimatedNumber } from '@/components/animations/AnimatedNumber';
import { TiltGlassCard } from '@/components/animations/TiltGlassCard';
import { DepartmentSpendChart } from '@/components/charts/DepartmentSpendChart';
import { SubscriptionDiscoveryBar } from '@/components/discovery/SubscriptionDiscoveryBar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { computeBusinessOverview } from '@/lib/analyticsEngine';
import { formatShortDate } from '@/lib/dateUtils';
import { convertCurrency, formatMoney } from '@/lib/formatCurrency';
import { useThemeStore } from '@/store/themeStore';
import { useWorkspaceStore } from '@/store/workspaceStore';

export function BusinessDashboardPage() {
  const session = useWorkspaceStore((s) => s.session);
  const licenses = useWorkspaceStore((s) => s.licenses);
  const assignments = useWorkspaceStore((s) => s.assignments);
  const departments = useWorkspaceStore((s) => s.departments);
  const members = useWorkspaceStore((s) => s.members);
  const contracts = useWorkspaceStore((s) => s.contracts);
  const auditLogs = useWorkspaceStore((s) => s.auditLogs);
  const displayCurrency = useThemeStore((s) => s.displayCurrency);

  const overview = computeBusinessOverview(
    licenses,
    assignments,
    departments,
    members,
    contracts,
    displayCurrency,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold sm:text-3xl">
              {session.organizationName}
            </h1>
            <Badge variant="teal">Business SaaS</Badge>
          </div>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Organization-scoped SaaS run-rate, seat utilization, renewal approvals, and waste recovery.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to="/app/assistant">
            <Button variant="secondary" size="sm">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              Ask SaaS AI
            </Button>
          </Link>
          <Link to="/app/business/licenses">
            <Button size="sm">
              <KeyRound className="h-4 w-4" />
              Manage Licenses
            </Button>
          </Link>
        </div>
      </div>

      {/* Primary Discovery Lookup Bar */}
      <SubscriptionDiscoveryBar mode="BUSINESS" />

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <TiltGlassCard delay={0}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Monthly SaaS Run-Rate
            </span>
            <Building2 className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <div className="mt-3">
            <AnimatedNumber
              value={overview.monthlyRunRate}
              formatter={(v) => formatMoney(v, displayCurrency)}
              className="font-numeric text-3xl font-bold"
            />
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            Annualized: {formatMoney(overview.annualRunRate, displayCurrency)}/yr
          </p>
        </TiltGlassCard>

        <TiltGlassCard delay={0.05}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Seat Utilization
            </span>
            <Users className="h-4 w-4 text-[var(--accent-secondary)]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <AnimatedNumber
              value={overview.overallUtilizationPct}
              formatter={(v) => `${Math.round(v)}%`}
              className="font-numeric text-3xl font-bold"
            />
            <span className="font-numeric text-xs text-[var(--text-secondary)]">
              ({overview.assignedSeats}/{overview.totalSeats} seats)
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[var(--color-warning)]">
            {overview.unusedSeats} unassigned seats available
          </p>
        </TiltGlassCard>

        <TiltGlassCard delay={0.1}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Recoverable Annual Waste
            </span>
            <PiggyBank className="h-4 w-4 text-[var(--color-success)]" />
          </div>
          <div className="mt-3">
            <AnimatedNumber
              value={overview.annualRecoverableWaste}
              formatter={(v) => formatMoney(v, displayCurrency)}
              className="font-numeric text-3xl font-bold text-[var(--color-success)]"
            />
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            From unused &amp; dormant SSO seats
          </p>
        </TiltGlassCard>

        <TiltGlassCard delay={0.15}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Renewals Needing Action
            </span>
            <FileCheck2 className="h-4 w-4 text-[var(--color-warning)]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <AnimatedNumber
              value={overview.pendingApprovals.length}
              formatter={(v) => String(Math.round(v))}
              className="font-numeric text-3xl font-bold"
            />
            <Badge variant="warning">Approval Queue</Badge>
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            {members.length} employees across {departments.length} departments
          </p>
        </TiltGlassCard>
      </div>

      {/* Department Spend + Software Utilization */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <GlassCard className="lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Department Spend vs. Budget</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Purple bars show actual SaaS run-rate; teal shows monthly allocation.
              </p>
            </div>
            <Badge variant="accent">Tenant Isolated</Badge>
          </div>
          <DepartmentSpendChart data={overview.deptSpend} currency={displayCurrency} />
        </GlassCard>

        <GlassCard className="lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold">Software License Utilization</h2>
            <Link
              to="/app/business/licenses"
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              Assign / Reclaim →
            </Link>
          </div>

          <div className="space-y-3.5">
            {overview.licenseSummaries.map((lic) => (
              <div key={lic.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: lic.logoColor }}
                    />
                    <span className="font-semibold text-[var(--text-primary)]">
                      {lic.softwareName}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      ({lic.usedSeatsComputed}/{lic.totalLicenses} used · {lic.unusedSeats} unused)
                    </span>
                  </div>
                  <span className="font-numeric font-semibold text-[var(--color-success)]">
                    {lic.annualRecoverableWaste > 0
                      ? `Save ${formatMoney(lic.annualRecoverableWaste, displayCurrency)}/yr`
                      : 'Optimal'}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--glass-border)]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${lic.utilizationPct}%`,
                      backgroundColor:
                        lic.utilizationPct >= 85
                          ? '#39D98A'
                          : lic.utilizationPct >= 70
                            ? '#9B8CFF'
                            : '#FFB86B',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* Pending Contracts + Audit Logs */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <GlassCard>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold">Approaching Renewal Approvals</h2>
            <Link
              to="/app/business/vendors"
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              Review All
            </Link>
          </div>
          <div className="space-y-3">
            {contracts.slice(0, 3).map((ctr) => (
              <div
                key={ctr.id}
                className="flex items-center justify-between rounded-2xl border border-[var(--glass-border)] bg-[var(--bg-primary)]/40 p-3.5"
              >
                <div>
                  <div className="text-sm font-semibold">{ctr.contractName}</div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    Renews {formatShortDate(ctr.renewalDate)} ·{' '}
                    {ctr.autoRenew ? 'Auto-renew enabled' : 'Manual renewal'}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-numeric text-sm font-bold">
                    {formatMoney(
                      convertCurrency(ctr.contractValue, ctr.currency, displayCurrency),
                      displayCurrency,
                    )}
                  </div>
                  <Badge
                    variant={
                      ctr.approvalStatus === 'APPROVED'
                        ? 'success'
                        : ctr.approvalStatus === 'RENEGOTIATE'
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {ctr.approvalStatus.replace('_', ' ')}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--accent-secondary)]" />
              <h2 className="text-base font-semibold">Recent Security &amp; License Audit</h2>
            </div>
            <Link
              to="/app/business/audit"
              className="text-xs font-medium text-[var(--accent-primary)] hover:underline"
            >
              Full Audit Trail
            </Link>
          </div>
          <div className="space-y-2.5">
            {auditLogs.slice(0, 4).map((log) => (
              <div
                key={log.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-[var(--glass-border)] p-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-[var(--text-primary)]">
                    {log.action}{' '}
                    <span className="font-normal text-[var(--text-secondary)]">
                      by {log.actorName} ({log.actorRole})
                    </span>
                  </div>
                  <p className="mt-0.5 text-[var(--text-secondary)]">{log.summary}</p>
                </div>
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}


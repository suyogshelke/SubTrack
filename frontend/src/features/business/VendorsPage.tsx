import { CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { formatShortDate } from '@/lib/dateUtils';
import { convertCurrency, formatMoney } from '@/lib/formatCurrency';
import { useThemeStore } from '@/store/themeStore';
import { useWorkspaceStore } from '@/store/workspaceStore';

export function VendorsPage() {
  const contracts = useWorkspaceStore((s) => s.contracts);
  const members = useWorkspaceStore((s) => s.members);
  const updateContractApproval = useWorkspaceStore((s) => s.updateContractApproval);
  const displayCurrency = useThemeStore((s) => s.displayCurrency);

  const memberMap = new Map(members.map((m) => [m.id, m]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold sm:text-3xl">
          Vendors, Contracts &amp; Renewals
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Compare historical contract pricing, assign renewal owners, and approve or renegotiate
          upcoming SaaS renewals.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {contracts.map((ctr) => {
          const val = convertCurrency(ctr.contractValue, ctr.currency, displayCurrency);
          const prevVal = convertCurrency(
            ctr.previousContractValue,
            ctr.currency,
            displayCurrency,
          );
          const deltaPct =
            prevVal > 0 ? Math.round(((val - prevVal) / prevVal) * 1000) / 10 : 0;
          const owner = memberMap.get(ctr.renewalOwnerId);

          return (
            <GlassCard key={ctr.id} className="flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold">{ctr.contractName}</h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {ctr.vendorName} · {ctr.contactEmail}
                    </p>
                  </div>
                  <Badge
                    variant={
                      ctr.approvalStatus === 'APPROVED'
                        ? 'success'
                        : ctr.approvalStatus === 'RENEGOTIATE'
                          ? 'warning'
                          : ctr.approvalStatus === 'DECLINED'
                            ? 'danger'
                            : 'accent'
                    }
                  >
                    {ctr.approvalStatus.replace('_', ' ')}
                  </Badge>
                </div>

                <div className="grid grid-cols-3 gap-3 rounded-2xl border border-[var(--glass-border)] bg-[var(--bg-primary)]/40 p-3 text-xs">
                  <div>
                    <div className="text-[var(--text-muted)]">Current Quote</div>
                    <div className="mt-0.5 font-numeric font-bold text-[var(--text-primary)]">
                      {formatMoney(val, displayCurrency)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--text-muted)]">Prior Term</div>
                    <div className="mt-0.5 font-numeric text-[var(--text-secondary)]">
                      {formatMoney(prevVal, displayCurrency)}{' '}
                      {deltaPct > 0 && (
                        <span className="text-[var(--color-warning)]">(+{deltaPct}%)</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--text-muted)]">Renewal Date</div>
                    <div className="mt-0.5 font-numeric font-semibold">
                      {formatShortDate(ctr.renewalDate)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span>
                    Renewal Owner: <strong className="text-[var(--text-primary)]">{owner?.fullName ?? 'Unassigned'}</strong>
                  </span>
                  <span>{ctr.autoRenew ? 'Auto-Renew ON' : 'Manual Opt-In'}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--glass-border)] pt-3">
                <Button
                  size="sm"
                  variant={ctr.approvalStatus === 'APPROVED' ? 'primary' : 'secondary'}
                  onClick={() => updateContractApproval(ctr.id, 'APPROVED')}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => updateContractApproval(ctr.id, 'RENEGOTIATE')}
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[var(--color-warning)]" />
                  Renegotiate
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => updateContractApproval(ctr.id, 'DECLINED')}
                >
                  <XCircle className="h-3.5 w-3.5 text-[var(--color-danger)]" />
                  Decline
                </Button>
              </div>
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}


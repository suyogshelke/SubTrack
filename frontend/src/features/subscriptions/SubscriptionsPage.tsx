import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Cloud,
  Edit3,
  FileSpreadsheet,
  Pause,
  Play,
  Plus,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { OPEN_ADD_SUBSCRIPTION_EVENT } from '@/lib/aiActionExecutor';
import { formatShortDate } from '@/lib/dateUtils';
import {
  convertCurrency,
  formatMoney,
  frequencyLabel,
  toMonthlyEquivalent,
} from '@/lib/formatCurrency';
import { useThemeStore } from '@/store/themeStore';
import { useWorkspaceStore } from '@/store/workspaceStore';
import type { Subscription, SubscriptionStatus } from '@/types/domain';
import { CloudVaultModal } from './CloudVaultModal';
import { CsvImportModal } from './CsvImportModal';
import { SubscriptionModal } from './SubscriptionModal';

const STATUS_BADGE: Record<
  SubscriptionStatus,
  'success' | 'warning' | 'danger' | 'default' | 'teal'
> = {
  ACTIVE: 'success',
  TRIAL: 'warning',
  PAUSED: 'default',
  CANCELLED: 'danger',
  EXPIRED: 'danger',
};

export function SubscriptionsPage() {
  const subscriptions = useWorkspaceStore((s) => s.subscriptions);
  const categories = useWorkspaceStore((s) => s.categories);
  const payments = useWorkspaceStore((s) => s.payments);
  const setSubscriptionStatus = useWorkspaceStore((s) => s.setSubscriptionStatus);
  const deleteSubscription = useWorkspaceStore((s) => s.deleteSubscription);
  const displayCurrency = useThemeStore((s) => s.displayCurrency);

  const [tab, setTab] = useState<'SUBS' | 'PAYMENTS'>('SUBS');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | SubscriptionStatus>('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const openModal = () => {
      setEditing(null);
      setModalOpen(true);
    };
    if (searchParams.get('add') === '1') {
      openModal();
      setSearchParams({}, { replace: true });
    }
    window.addEventListener(OPEN_ADD_SUBSCRIPTION_EVENT, openModal);
    return () => window.removeEventListener(OPEN_ADD_SUBSCRIPTION_EVENT, openModal);
  }, [searchParams, setSearchParams]);

  const catMap = new Map(categories.map((c) => [c.id, c]));

  const filtered = subscriptions.filter((sub) => {
    if (statusFilter !== 'ALL' && sub.status !== statusFilter) return false;
    if (categoryFilter !== 'ALL' && sub.categoryId !== categoryFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        sub.name.toLowerCase().includes(q) ||
        sub.provider.toLowerCase().includes(q) ||
        sub.paymentMethodLabel.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">
            Subscriptions &amp; Payments
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Manage recurring plans, billing cycles, trial statuses, and import bank CSV statements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={() => setVaultOpen(true)}>
            <Cloud className="h-4 w-4 text-[var(--accent-primary)]" />
            Cloud Vault
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setCsvOpen(true)}>
            <FileSpreadsheet className="h-4 w-4 text-[var(--accent-secondary)]" />
            Import CSV
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Subscription
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--glass-border)] pb-3">
        <button
          type="button"
          onClick={() => setTab('SUBS')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
            tab === 'SUBS'
              ? 'bg-[var(--accent-primary)] text-[#090B14]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--glass-surface)]'
          }`}
        >
          Subscriptions ({subscriptions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('PAYMENTS')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
            tab === 'PAYMENTS'
              ? 'bg-[var(--accent-primary)] text-[#090B14]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--glass-surface)]'
          }`}
        >
          Payment Ledger ({payments.length})
        </button>
      </div>

      {tab === 'SUBS' ? (
        <>
          {/* Filter Controls */}
          <GlassCard padding="sm" className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by service, provider, or payment label..."
                className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] py-2 pl-9 pr-3 text-sm outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | SubscriptionStatus)}
              className="rounded-xl border border-[var(--glass-border)] bg-[var(--bg-secondary)] px-3 py-2 text-xs font-medium outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="TRIAL">Trial</option>
              <option value="PAUSED">Paused</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="EXPIRED">Expired</option>
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-[var(--glass-border)] bg-[var(--bg-secondary)] px-3 py-2 text-xs font-medium outline-none"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </GlassCard>

          {/* Table */}
          <GlassCard padding="none" className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left font-table text-sm">
                <thead className="border-b border-[var(--glass-border)] bg-[var(--bg-primary)]/40 text-xs uppercase tracking-wider text-[var(--text-muted)]">
                  <tr>
                    <th className="px-5 py-3.5">Service</th>
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5">Amount</th>
                    <th className="px-4 py-3.5">Monthly Eq.</th>
                    <th className="px-4 py-3.5">Cycle</th>
                    <th className="px-4 py-3.5">Next Billing</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--glass-border)]">
                  {filtered.map((sub) => {
                    const cat = catMap.get(sub.categoryId);
                    const monthlyEq = toMonthlyEquivalent(
                      convertCurrency(sub.amount, sub.currency, displayCurrency),
                      sub.billingFrequency,
                      sub.customIntervalDays,
                    );
                    return (
                      <tr
                        key={sub.id}
                        className="transition-colors hover:bg-[var(--glass-surface)]"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                              style={{ backgroundColor: sub.logoColor }}
                            >
                              {sub.logoBadge}
                            </div>
                            <div>
                              <div className="font-semibold text-[var(--text-primary)]">
                                {sub.name}
                              </div>
                              <div className="text-[11px] text-[var(--text-secondary)]">
                                {sub.paymentMethodLabel}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[var(--text-secondary)]">
                          {cat?.name ?? 'General'}
                        </td>
                        <td className="px-4 py-3.5 font-numeric font-medium">
                          {formatMoney(sub.amount, sub.currency)}
                        </td>
                        <td className="px-4 py-3.5 font-numeric text-xs text-[var(--text-secondary)]">
                          {formatMoney(monthlyEq, displayCurrency)}/mo
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[var(--text-secondary)]">
                          {frequencyLabel(sub.billingFrequency, sub.customIntervalDays)}
                        </td>
                        <td className="px-4 py-3.5 font-numeric text-xs">
                          {formatShortDate(sub.nextBillingDate)}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={STATUS_BADGE[sub.status]}>{sub.status}</Badge>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              title="Edit subscription"
                              onClick={() => {
                                setEditing(sub);
                                setModalOpen(true);
                              }}
                              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--glass-surface-hover)] hover:text-[var(--text-primary)]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            {sub.status === 'ACTIVE' ? (
                              <button
                                type="button"
                                title="Pause subscription"
                                onClick={() => setSubscriptionStatus(sub.id, 'PAUSED')}
                                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--glass-surface-hover)] hover:text-[var(--color-warning)]"
                              >
                                <Pause className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                title="Resume subscription"
                                onClick={() => setSubscriptionStatus(sub.id, 'ACTIVE')}
                                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--glass-surface-hover)] hover:text-[var(--color-success)]"
                              >
                                <Play className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {sub.status !== 'CANCELLED' && (
                              <button
                                type="button"
                                title="Cancel subscription"
                                onClick={() => setSubscriptionStatus(sub.id, 'CANCELLED')}
                                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--glass-surface-hover)] hover:text-[var(--color-danger)]"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              title="Delete subscription"
                              onClick={() => deleteSubscription(sub.id)}
                              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--glass-surface-hover)] hover:text-[var(--color-danger)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filtered.length === 0 && (
                <div className="py-12 text-center text-sm text-[var(--text-secondary)]">
                  No subscriptions match your filter criteria.
                </div>
              )}
            </div>
          </GlassCard>
        </>
      ) : (
        <GlassCard padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left font-table text-sm">
              <thead className="border-b border-[var(--glass-border)] bg-[var(--bg-primary)]/40 text-xs uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Subscription</th>
                  <th className="px-4 py-3.5">Original Amount</th>
                  <th className="px-4 py-3.5">Converted ({displayCurrency})</th>
                  <th className="px-4 py-3.5">Reference</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--glass-border)]">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--glass-surface)]">
                    <td className="px-5 py-3 font-numeric text-xs">
                      {formatShortDate(p.paymentDate)}
                    </td>
                    <td className="px-4 py-3 font-medium">{p.subscriptionName}</td>
                    <td className="px-4 py-3 font-numeric">
                      {formatMoney(p.amount, p.currency)}
                    </td>
                    <td className="px-4 py-3 font-numeric text-xs text-[var(--text-secondary)]">
                      {formatMoney(convertCurrency(p.amount, p.currency, displayCurrency), displayCurrency)}
                    </td>
                    <td className="px-4 py-3 font-numeric text-xs text-[var(--text-muted)]">
                      {p.reference}
                    </td>
                    <td className="px-5 py-3">
                      <Badge variant={p.status === 'PAID' ? 'success' : 'warning'}>
                        {p.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      <SubscriptionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editing}
      />
      <CsvImportModal open={csvOpen} onClose={() => setCsvOpen(false)} />
      <CloudVaultModal open={vaultOpen} onClose={() => setVaultOpen(false)} />
    </div>
  );
}


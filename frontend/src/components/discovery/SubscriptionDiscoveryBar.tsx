import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { formatShortDate } from '@/lib/dateUtils';
import { convertCurrency, formatMoney } from '@/lib/formatCurrency';
import { useThemeStore } from '@/store/themeStore';
import { useWorkspaceStore } from '@/store/workspaceStore';
import type { DiscoveredSubscriptionItem, DiscoverySearchResponse } from '@/types/domain';

interface SubscriptionDiscoveryBarProps {
  mode: 'PERSONAL' | 'BUSINESS';
}

export function SubscriptionDiscoveryBar({ mode }: SubscriptionDiscoveryBarProps) {
  const session = useWorkspaceStore((s) => s.session);
  const subscriptions = useWorkspaceStore((s) => s.subscriptions);
  const licenses = useWorkspaceStore((s) => s.licenses);
  const searchDiscovery = useWorkspaceStore((s) => s.searchDiscovery);
  const importDiscoveryItems = useWorkspaceStore((s) => s.importDiscoveryItems);
  const displayCurrency = useThemeStore((s) => s.displayCurrency);

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<DiscoverySearchResponse | null>(null);

  const trimmed = query.trim();
  const looksLikeEmail = trimmed.includes('@');
  const looksLikePhone = !looksLikeEmail && /\d{4,}/.test(trimmed);

  const isTrackedPersonal = (item: DiscoveredSubscriptionItem) => {
    const itemName = item.serviceName.trim().toLowerCase();
    return (
      item.alreadyTrackedPersonal ||
      subscriptions.some(
        (s) => s.status !== 'CANCELLED' && s.name.trim().toLowerCase() === itemName,
      )
    );
  };

  const isTrackedBusiness = (item: DiscoveredSubscriptionItem) => {
    const itemName = item.serviceName.trim().toLowerCase();
    return (
      item.alreadyTrackedBusiness ||
      licenses.some((l) => l.softwareName.trim().toLowerCase() === itemName)
    );
  };

  const runSearch = async (targetQuery: string) => {
    const cleaned = targetQuery.trim();
    if (!cleaned) {
      setError('Enter an email ID or mobile number to search subscriptions.');
      return;
    }
    setError(null);
    setSearching(true);
    try {
      const res = await searchDiscovery(cleaned, mode);
      setResponse(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search subscriptions.');
    } finally {
      setSearching(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  const handleQuickChip = (value: string) => {
    setQuery(value);
    void runSearch(value);
  };

  const handleAddSingle = async (
    item: DiscoveredSubscriptionItem,
    targetMode: 'PERSONAL' | 'BUSINESS_LICENSE',
  ) => {
    setError(null);
    setImportingId(`${item.id}:${targetMode}`);
    try {
      await importDiscoveryItems([item], targetMode);
      setResponse((prev) =>
        prev
          ? {
              ...prev,
              results: prev.results.map((r) =>
                r.id === item.id
                  ? {
                      ...r,
                      alreadyTrackedPersonal:
                        targetMode === 'PERSONAL' ? true : r.alreadyTrackedPersonal,
                      alreadyTrackedBusiness:
                        targetMode === 'BUSINESS_LICENSE' ? true : r.alreadyTrackedBusiness,
                    }
                  : r,
              ),
            }
          : null,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add subscription.');
    } finally {
      setImportingId(null);
    }
  };

  const handleAddAllNew = async () => {
    if (!response) return;
    const untracked = response.results.filter((item) => !isTrackedPersonal(item));
    if (untracked.length === 0) return;
    setError(null);
    setImportingId('ALL_PERSONAL');
    try {
      await importDiscoveryItems(untracked, 'PERSONAL');
      setResponse((prev) =>
        prev
          ? {
              ...prev,
              results: prev.results.map((r) => ({ ...r, alreadyTrackedPersonal: true })),
            }
          : null,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add subscriptions.');
    } finally {
      setImportingId(null);
    }
  };

  const newPersonalItems = response ? response.results.filter((r) => !isTrackedPersonal(r)) : [];

  return (
    <GlassCard
      className="relative overflow-hidden border-[var(--accent-primary)]/25 bg-[linear-gradient(135deg,rgba(155,140,255,0.08),rgba(85,214,190,0.05)_55%,rgba(17,21,38,0.6))]"
      padding="md"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-secondary)] text-[#090B14] shadow-glow">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-bold sm:text-lg">
                Find Active Subscriptions by Email or Mobile
              </h2>
              <Badge variant="accent">Smart Discovery</Badge>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {mode === 'BUSINESS'
                ? 'Enter a registered email ID or mobile number to find active recurring subscriptions and add them to My Subscriptions or your Org SaaS stack.'
                : 'Enter your registered email ID or mobile number to find active recurring subscriptions and add them directly to My Subscriptions.'}
            </p>
          </div>
        </div>

        {response && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setResponse(null);
              setError(null);
            }}
          >
            <X className="h-3.5 w-3.5" />
            Clear Results
          </Button>
        )}
      </div>

      {/* Search Bar */}
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">
            {looksLikeEmail ? (
              <Mail className="h-4 w-4 text-[var(--accent-primary)]" />
            ) : looksLikePhone ? (
              <Phone className="h-4 w-4 text-[var(--accent-secondary)]" />
            ) : (
              <Search className="h-4 w-4" />
            )}
          </span>
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (error) setError(null);
            }}
            aria-label="Search subscriptions by email ID or mobile number"
            placeholder="Enter mobile number (e.g. +91 98765 43210) or email ID (e.g. name@gmail.com)"
            className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-colors focus:border-[var(--accent-primary)]"
          />
        </div>
        <Button type="submit" disabled={searching} className="shrink-0">
          {searching ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Searching...
            </>
          ) : (
            <>
              <Search className="h-4 w-4" />
              Search Subscriptions
            </>
          )}
        </Button>
      </form>

      {/* Quick Chips */}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
        <span className="text-[var(--text-muted)]">Quick lookup:</span>
        {session.userEmail && (
          <button
            type="button"
            onClick={() => handleQuickChip(session.userEmail)}
            className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-surface)] px-2.5 py-1 font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)]"
          >
            My Email ({session.userEmail})
          </button>
        )}
        {session.userPhone && (
          <button
            type="button"
            onClick={() => handleQuickChip(session.userPhone!)}
            className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-surface)] px-2.5 py-1 font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-secondary)]/50 hover:text-[var(--text-primary)]"
          >
            My Mobile ({session.userPhone})
          </button>
        )}
        <button
          type="button"
          onClick={() => handleQuickChip('+91 98765 43210')}
          className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-surface)] px-2.5 py-1 font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-secondary)]/50 hover:text-[var(--text-primary)]"
        >
          Sample Mobile (+91 98765 43210)
        </button>
        {mode === 'BUSINESS' && (
          <button
            type="button"
            onClick={() => handleQuickChip('ops@acme-fintech.in')}
            className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-surface)] px-2.5 py-1 font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)]"
          >
            Work Domain (ops@acme-fintech.in)
          </button>
        )}
      </div>

      {error && (
        <div className="mt-3 rounded-xl border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-3.5 py-2 text-xs text-[var(--color-danger)]">
          {error}
        </div>
      )}

      {/* Results Panel */}
      {response && (
        <div className="mt-4 space-y-3 border-t border-[var(--glass-border)] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Found {response.matchedCount} active subscription(s) for{' '}
                <span className="font-numeric text-[var(--accent-secondary)]">
                  {response.normalizedQuery}
                </span>
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">{response.discoveryNote}</p>
            </div>

            <div className="flex items-center gap-2">
              {newPersonalItems.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  disabled={importingId !== null}
                  onClick={() => void handleAddAllNew()}
                >
                  {importingId === 'ALL_PERSONAL' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  Add All New ({newPersonalItems.length})
                </Button>
              )}
              <Link to="/app/subscriptions">
                <Button type="button" variant="secondary" size="sm">
                  My Subscriptions
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {response.results.map((item) => {
              const trackedPersonal = isTrackedPersonal(item);
              const trackedBusiness = isTrackedBusiness(item);
              const converted = convertCurrency(item.amount, item.currency, displayCurrency);

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--glass-border)] bg-[var(--bg-primary)]/45 p-3.5 transition-colors hover:border-[var(--accent-primary)]/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)]/15 font-display text-xs font-bold text-[var(--accent-highlight)]">
                        {item.serviceName.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{item.serviceName}</p>
                        <p className="truncate text-[11px] text-[var(--text-muted)]">
                          {item.provider} · {item.sourceLabel}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-numeric text-sm font-bold">
                        {formatMoney(item.amount, item.currency)}
                      </p>
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {item.billingFrequency.toLowerCase()}
                        {item.currency !== displayCurrency
                          ? ` (~${formatMoney(converted, displayCurrency)})`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={item.status === 'TRIAL' ? 'warning' : 'success'}>
                        {item.status}
                      </Badge>
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        Next: {formatShortDate(item.nextBillingDate)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {trackedPersonal ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-success)]/15 px-2.5 py-1 text-[11px] font-semibold text-[var(--color-success)]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          In My Subscriptions
                        </span>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          disabled={importingId !== null}
                          onClick={() => void handleAddSingle(item, 'PERSONAL')}
                        >
                          {importingId === `${item.id}:PERSONAL` ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Plus className="h-3.5 w-3.5" />
                          )}
                          Add to My Subscriptions
                        </Button>
                      )}

                      {mode === 'BUSINESS' &&
                        (trackedBusiness ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-secondary)]/15 px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-secondary)]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            In Org Stack
                          </span>
                        ) : (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={importingId !== null}
                            onClick={() => void handleAddSingle(item, 'BUSINESS_LICENSE')}
                          >
                            {importingId === `${item.id}:BUSINESS_LICENSE` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Building2 className="h-3.5 w-3.5" />
                            )}
                            + Org License
                          </Button>
                        ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </GlassCard>
  );
}

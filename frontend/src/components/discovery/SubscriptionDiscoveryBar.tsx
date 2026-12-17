import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  Info,
  Loader2,
  Mail,
  Phone,
  Plus,
  ScanText,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { discoverRecurringFromCsv } from '@/lib/csvImporter';
import { formatShortDate } from '@/lib/dateUtils';
import { convertCurrency, formatMoney } from '@/lib/formatCurrency';
import { useThemeStore } from '@/store/themeStore';
import { useWorkspaceStore } from '@/store/workspaceStore';
import type {
  BillingFrequency,
  DiscoveredSubscriptionItem,
  DiscoverySearchResponse,
} from '@/types/domain';

interface SubscriptionDiscoveryBarProps {
  mode: 'PERSONAL' | 'BUSINESS';
}

type DiscoveryTab = 'SEARCH' | 'SCAN';

export function SubscriptionDiscoveryBar({ mode }: SubscriptionDiscoveryBarProps) {
  const session = useWorkspaceStore((s) => s.session);
  const subscriptions = useWorkspaceStore((s) => s.subscriptions);
  const licenses = useWorkspaceStore((s) => s.licenses);
  const searchDiscovery = useWorkspaceStore((s) => s.searchDiscovery);
  const scanDiscoveryText = useWorkspaceStore((s) => s.scanDiscoveryText);
  const importDiscoveryItems = useWorkspaceStore((s) => s.importDiscoveryItems);
  const displayCurrency = useThemeStore((s) => s.displayCurrency);

  const [tab, setTab] = useState<DiscoveryTab>('SEARCH');
  const [query, setQuery] = useState('');
  const [scanText, setScanText] = useState('');
  const [linkIdentifier, setLinkIdentifier] = useState('');
  const [busy, setBusy] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchResponse, setSearchResponse] = useState<DiscoverySearchResponse | null>(null);
  const [scannedItems, setScannedItems] = useState<DiscoveredSubscriptionItem[]>([]);
  const [scanNote, setScanNote] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
      setError('Enter an email ID or mobile number to search your active subscriptions.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await searchDiscovery(cleaned, mode);
      setSearchResponse(res);
      setLinkIdentifier(res.normalizedQuery);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search subscriptions.');
    } finally {
      setBusy(false);
    }
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  const handleScanSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!scanText.trim()) {
      setError('Paste a Jio/telecom recharge SMS, email receipt, or billing note to extract.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await scanDiscoveryText(scanText, linkIdentifier.trim() || null, mode);
      setScannedItems(res.items);
      setScanNote(res.note);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to scan text.');
    } finally {
      setBusy(false);
    }
  };

  const handleCsvUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const content = await file.text();
      const csvSubs = discoverRecurringFromCsv(content);
      const idTrim = linkIdentifier.trim() || null;
      const mapped: DiscoveredSubscriptionItem[] = csvSubs.map((c) => ({
        id: `csv-${crypto.randomUUID().slice(0, 8)}`,
        serviceName: c.suggestedName,
        provider: c.provider,
        categoryId: c.categoryId,
        capabilityGroup: c.capabilityGroup,
        amount: c.amount,
        currency: c.currency,
        billingFrequency: c.billingFrequency,
        customIntervalDays: null,
        nextBillingDate: c.predictedNextBilling,
        status: 'ACTIVE',
        paymentMethodLabel: 'Bank / UPI CSV Statement',
        sourceLabel: `Statement CSV (${c.occurrences} charges)`,
        targetScope: 'PERSONAL',
        suggestedSeats: 1,
        notes: `Detected ${c.occurrences} recurring debits (${c.confidence} confidence)`,
        linkedIdentifier: idTrim,
        alreadyTrackedPersonal: subscriptions.some(
          (s) =>
            s.status !== 'CANCELLED' &&
            s.name.trim().toLowerCase() === c.suggestedName.trim().toLowerCase(),
        ),
        alreadyTrackedBusiness: false,
      }));
      setScannedItems(mapped);
      setScanNote(
        mapped.length === 0
          ? 'No recurring charges (2+ matching intervals) detected in the uploaded CSV.'
          : `Detected ${mapped.length} recurring subscription(s) from ${file.name}. Verify and add to My Subscriptions.`,
      );
    } catch {
      setError('Unable to read the selected CSV file.');
    } finally {
      e.target.value = '';
    }
  };

  const updateScannedItem = (id: string, patch: Partial<DiscoveredSubscriptionItem>) => {
    setScannedItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleAddSingle = async (
    item: DiscoveredSubscriptionItem,
    targetMode: 'PERSONAL' | 'BUSINESS_LICENSE',
  ) => {
    setError(null);
    setImportingId(`${item.id}:${targetMode}`);
    try {
      await importDiscoveryItems([item], targetMode);
      const mark = (list: DiscoveredSubscriptionItem[]) =>
        list.map((r) =>
          r.id === item.id
            ? {
                ...r,
                alreadyTrackedPersonal:
                  targetMode === 'PERSONAL' ? true : r.alreadyTrackedPersonal,
                alreadyTrackedBusiness:
                  targetMode === 'BUSINESS_LICENSE' ? true : r.alreadyTrackedBusiness,
              }
            : r,
        );
      setSearchResponse((prev) => (prev ? { ...prev, results: mark(prev.results) } : null));
      setScannedItems((prev) => mark(prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save subscription.');
    } finally {
      setImportingId(null);
    }
  };

  const handleAddAllFromList = async (list: DiscoveredSubscriptionItem[]) => {
    const untracked = list.filter((item) => !isTrackedPersonal(item));
    if (untracked.length === 0) return;
    setError(null);
    setImportingId('ALL_PERSONAL');
    try {
      await importDiscoveryItems(untracked, 'PERSONAL');
      const markAll = (items: DiscoveredSubscriptionItem[]) =>
        items.map((r) => ({ ...r, alreadyTrackedPersonal: true }));
      setSearchResponse((prev) => (prev ? { ...prev, results: markAll(prev.results) } : null));
      setScannedItems((prev) => markAll(prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save subscriptions.');
    } finally {
      setImportingId(null);
    }
  };

  const activeItems = tab === 'SEARCH' ? (searchResponse?.results ?? []) : scannedItems;
  const newPersonalItems = activeItems.filter((r) => !isTrackedPersonal(r));

  return (
    <GlassCard
      className="relative overflow-hidden border-[var(--accent-primary)]/25 bg-[linear-gradient(135deg,rgba(155,140,255,0.08),rgba(85,214,190,0.05)_55%,rgba(17,21,38,0.6))]"
      padding="md"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-secondary)] text-[#090B14] shadow-glow">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-bold sm:text-lg">
                Verified Subscription Lookup & Receipt Scanner
              </h2>
              <Badge variant="accent">Real Account Data Only</Badge>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {mode === 'BUSINESS'
                ? 'Search your verified account subscriptions, organization license assignments, and vendor contacts — or scan real billing alerts & CSV statements.'
                : 'Search active subscriptions actually linked to your email ID or mobile number, or scan real Jio/telecom SMS, email receipts & bank CSV statements.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--glass-border)] bg-[var(--bg-primary)]/50 p-1">
          <button
            type="button"
            onClick={() => {
              setTab('SEARCH');
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'SEARCH'
                ? 'bg-[var(--accent-primary)] text-[#090B14]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            Search by Email / Mobile
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('SCAN');
              setError(null);
              if (!linkIdentifier && trimmed) setLinkIdentifier(trimmed);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'SCAN'
                ? 'bg-[var(--accent-secondary)] text-[#090B14]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ScanText className="h-3.5 w-3.5" />
            Scan Receipt / SMS / CSV
          </button>
        </div>
      </div>

      {tab === 'SEARCH' ? (
        <>
          <form onSubmit={handleSearchSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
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
                placeholder="Enter registered mobile number (e.g. 8275853597) or email ID (e.g. suyog2551@gmail.com)"
                className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-colors focus:border-[var(--accent-primary)]"
              />
            </div>
            <Button type="submit" disabled={busy} className="shrink-0">
              {busy ? (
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

          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="text-[var(--text-muted)]">Quick check:</span>
            {session.userEmail && (
              <button
                type="button"
                onClick={() => {
                  setQuery(session.userEmail);
                  void runSearch(session.userEmail);
                }}
                className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-surface)] px-2.5 py-1 font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)]"
              >
                My Email ({session.userEmail})
              </button>
            )}
            {session.userPhone && (
              <button
                type="button"
                onClick={() => {
                  setQuery(session.userPhone!);
                  void runSearch(session.userPhone!);
                }}
                className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-surface)] px-2.5 py-1 font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-secondary)]/50 hover:text-[var(--text-primary)]"
              >
                My Mobile ({session.userPhone})
              </button>
            )}
          </div>
        </>
      ) : (
        <form onSubmit={(e) => void handleScanSubmit(e)} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                Link Extracted Plans To (Email or Mobile)
              </label>
              <input
                type="text"
                value={linkIdentifier}
                onChange={(e) => setLinkIdentifier(e.target.value)}
                placeholder={session.userEmail || '+91 82758 53597'}
                className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-secondary)]"
              />
            </div>
            <div className="sm:col-span-2 flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt"
                onChange={(e) => void handleCsvUpload(e)}
                className="hidden"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                Upload Bank / UPI CSV
              </Button>
              <span className="text-[11px] text-[var(--text-muted)]">
                Or paste real SMS / Jio recharge / Google / Canva receipt text below
              </span>
            </div>
          </div>

          <textarea
            rows={3}
            value={scanText}
            onChange={(e) => {
              setScanText(e.target.value);
              if (error) setError(null);
            }}
            aria-label="Paste receipt SMS or email text to scan"
            placeholder="Example: Claimed JioHotstar on Jio ₹399 mobile recharge 84 days; Google One ₹130 monthly; Canva Pro ₹499 monthly"
            className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-secondary)]"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <Info className="h-3.5 w-3.5 shrink-0" />
              Extracts only subscriptions explicitly mentioned in your text or CSV. Edit prices inline before saving.
            </p>
            <Button type="submit" disabled={busy} size="sm">
              {busy ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Scanning...
                </>
              ) : (
                <>
                  <ScanText className="h-3.5 w-3.5" />
                  Extract Active Subscriptions
                </>
              )}
            </Button>
          </div>
        </form>
      )}

      {error && (
        <div className="mt-3 rounded-xl border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-3.5 py-2 text-xs text-[var(--color-danger)]">
          {error}
        </div>
      )}

      {/* Results Panel (Search or Scanned) */}
      {(tab === 'SEARCH' ? searchResponse !== null : scanNote !== null || scannedItems.length > 0) && (
        <div className="mt-4 space-y-3 border-t border-[var(--glass-border)] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                {tab === 'SEARCH' && searchResponse ? (
                  <>
                    {searchResponse.matchedCount} verified active subscription(s) for{' '}
                    <span className="font-numeric text-[var(--accent-secondary)]">
                      {searchResponse.normalizedQuery}
                    </span>
                  </>
                ) : (
                  <>Extracted {scannedItems.length} subscription(s) from your input</>
                )}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {tab === 'SEARCH' ? searchResponse?.discoveryNote : scanNote}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {newPersonalItems.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  disabled={importingId !== null}
                  onClick={() => void handleAddAllFromList(activeItems)}
                >
                  {importingId === 'ALL_PERSONAL' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  Add All New ({newPersonalItems.length})
                </Button>
              )}
              {tab === 'SEARCH' && searchResponse && searchResponse.matchedCount === 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setLinkIdentifier(searchResponse.normalizedQuery);
                    setTab('SCAN');
                    setError(null);
                  }}
                >
                  <ScanText className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                  Scan SMS / Receipt for This ID
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (tab === 'SEARCH') setSearchResponse(null);
                  else {
                    setScannedItems([]);
                    setScanNote(null);
                  }
                  setError(null);
                }}
              >
                <X className="h-3.5 w-3.5" />
                Clear
              </Button>
            </div>
          </div>

          {activeItems.length > 0 && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {activeItems.map((item) => {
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

                      {tab === 'SCAN' && !trackedPersonal ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <input
                            type="number"
                            min={1}
                            step="0.01"
                            aria-label={`Price for ${item.serviceName}`}
                            value={item.amount}
                            onChange={(e) =>
                              updateScannedItem(item.id, {
                                amount: Math.max(0.01, Number(e.target.value) || 0.01),
                              })
                            }
                            className="w-20 rounded-lg border border-[var(--glass-border)] bg-[var(--input-bg)] px-2 py-1 text-right font-numeric text-xs font-bold outline-none focus:border-[var(--accent-secondary)]"
                          />
                          <select
                            aria-label={`Cycle for ${item.serviceName}`}
                            value={item.billingFrequency}
                            onChange={(e) =>
                              updateScannedItem(item.id, {
                                billingFrequency: e.target.value as BillingFrequency,
                              })
                            }
                            className="rounded-lg border border-[var(--glass-border)] bg-[var(--bg-secondary)] px-1.5 py-1 text-[11px] outline-none"
                          >
                            <option value="MONTHLY">Monthly</option>
                            <option value="QUARTERLY">Quarterly</option>
                            <option value="YEARLY">Yearly</option>
                            <option value="WEEKLY">Weekly</option>
                            <option value="CUSTOM">Custom</option>
                          </select>
                        </div>
                      ) : (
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
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={item.status === 'TRIAL' ? 'warning' : 'success'}>
                          {item.status}
                        </Badge>
                        {item.linkedIdentifier && (
                          <Badge variant="teal">{item.linkedIdentifier}</Badge>
                        )}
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
          )}

          <div className="flex justify-end pt-1">
            <Link
              to="/app/subscriptions"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-highlight)] hover:underline"
            >
              Open My Subscriptions <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      )}
    </GlassCard>
  );
}

import { useState, type ChangeEvent } from 'react';
import { Check, FileSpreadsheet, ShieldAlert, Upload } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  discoverRecurringFromCsv,
  SAMPLE_BANK_STATEMENT_CSV,
  type DiscoveredCsvSubscription,
} from '@/lib/csvImporter';
import { formatMoney, frequencyLabel } from '@/lib/formatCurrency';
import { useWorkspaceStore } from '@/store/workspaceStore';

export function CsvImportModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const importDiscoveredSubscriptions = useWorkspaceStore(
    (s) => s.importDiscoveredSubscriptions,
  );
  const [csvText, setCsvText] = useState(SAMPLE_BANK_STATEMENT_CSV);
  const [selectedKeys, setSelectedKeys] = useState<Record<string, boolean>>({});

  const discovered: DiscoveredCsvSubscription[] = discoverRecurringFromCsv(csvText);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setSelectedKeys({});
  };

  const toggleKey = (key: string) => {
    setSelectedKeys((prev) => ({ ...prev, [key]: !(prev[key] ?? true) }));
  };

  const handleImport = () => {
    const chosen = discovered.filter((d) => selectedKeys[d.merchantKey] ?? true);
    if (chosen.length === 0) return;

    importDiscoveredSubscriptions(
      chosen.map((item) => ({
        name: item.suggestedName,
        provider: item.provider,
        categoryId: item.categoryId,
        capabilityGroup: item.capabilityGroup,
        amount: item.amount,
        currency: item.currency,
        billingFrequency: item.billingFrequency,
        startDate: item.lastChargedDate,
        nextBillingDate: item.predictedNextBilling,
        paymentMethodLabel: 'Imported Statement CSV',
        status: 'ACTIVE',
        reminderEnabled: true,
        reminderDaysBefore: 3,
        notes: `Discovered via CSV (${item.occurrences} recurring transactions)`,
      })),
    );
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Universal Subscription Discovery (CSV)"
      subtitle="Upload a bank or card statement CSV. Processed locally without banking credentials."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--accent-secondary)]/30 bg-[var(--accent-secondary)]/10 p-3 text-xs text-[var(--text-secondary)]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-secondary)]" />
          <span>
            Privacy guarantee: SubTrack analyzes CSV columns (<code>date, description, amount, currency</code>)
            and never collects bank logins or payment card numbers.
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--glass-border-strong)] bg-[var(--glass-surface)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--glass-surface-hover)]">
            <Upload className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Upload Statement CSV
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleFile} />
          </label>
          <button
            type="button"
            onClick={() => setCsvText(SAMPLE_BANK_STATEMENT_CSV)}
            className="text-xs text-[var(--accent-primary)] hover:underline"
          >
            Load Sample Bank Statement
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
            <span className="flex items-center gap-1.5">
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Detected Recurring Merchants ({discovered.length})
            </span>
          </div>

          {discovered.length === 0 ? (
            <div className="rounded-2xl border border-[var(--glass-border)] p-6 text-center text-xs text-[var(--text-secondary)]">
              No repeating cadence (weekly/monthly/quarterly/yearly) detected in current CSV input.
            </div>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {discovered.map((item) => {
                const checked = selectedKeys[item.merchantKey] ?? true;
                return (
                  <button
                    key={item.merchantKey}
                    type="button"
                    onClick={() => toggleKey(item.merchantKey)}
                    className={`flex w-full items-center justify-between rounded-2xl border p-3 text-left transition-colors ${
                      checked
                        ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/10'
                        : 'border-[var(--glass-border)] opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                          checked
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[#090B14]'
                            : 'border-[var(--glass-border-strong)]'
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <div>
                        <div className="text-sm font-semibold">{item.suggestedName}</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          {item.occurrences} charges · {frequencyLabel(item.billingFrequency)} · Next:{' '}
                          {item.predictedNextBilling}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={item.confidence === 'High' ? 'success' : 'warning'}>
                        {item.confidence}
                      </Badge>
                      <span className="font-numeric text-sm font-semibold">
                        {formatMoney(item.amount, item.currency)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2.5 border-t border-[var(--glass-border)] pt-4">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleImport} disabled={discovered.length === 0}>
            Import Selected Subscriptions
          </Button>
        </div>
      </div>
    </Modal>
  );
}


import { useState } from 'react';
import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  computeBusinessOverview,
  computeCategoryBreakdown,
  computePersonalOverview,
} from '@/lib/analyticsEngine';
import { convertCurrency, formatMoney, toAnnualEquivalent, toMonthlyEquivalent } from '@/lib/formatCurrency';
import { triggerDownload } from '@/lib/icsExporter';
import { useThemeStore } from '@/store/themeStore';
import { useWorkspaceStore } from '@/store/workspaceStore';

type ReportType =
  | 'PERSONAL_MONTHLY'
  | 'CATEGORY_SPEND'
  | 'SAVINGS_AUDIT'
  | 'BUSINESS_LICENSES';

export function ReportsPage() {
  const subscriptions = useWorkspaceStore((s) => s.subscriptions);
  const categories = useWorkspaceStore((s) => s.categories);
  const referenceDate = useWorkspaceStore((s) => s.referenceDate);
  const licenses = useWorkspaceStore((s) => s.licenses);
  const assignments = useWorkspaceStore((s) => s.assignments);
  const departments = useWorkspaceStore((s) => s.departments);
  const members = useWorkspaceStore((s) => s.members);
  const contracts = useWorkspaceStore((s) => s.contracts);
  const pushToast = useWorkspaceStore((s) => s.pushToast);
  const displayCurrency = useThemeStore((s) => s.displayCurrency);

  const [reportType, setReportType] = useState<ReportType>('PERSONAL_MONTHLY');

  const personal = computePersonalOverview(subscriptions, displayCurrency, referenceDate);
  const catBreakdown = computeCategoryBreakdown(subscriptions, categories, displayCurrency);
  const business = computeBusinessOverview(
    licenses,
    assignments,
    departments,
    members,
    contracts,
    displayCurrency,
  );

  const rows = (() => {
    switch (reportType) {
      case 'PERSONAL_MONTHLY':
        return subscriptions.map((s) => {
          const conv = convertCurrency(s.amount, s.currency, displayCurrency);
          return {
            col1: s.name,
            col2: s.status,
            col3: formatMoney(toMonthlyEquivalent(conv, s.billingFrequency, s.customIntervalDays), displayCurrency),
            col4: formatMoney(toAnnualEquivalent(conv, s.billingFrequency, s.customIntervalDays), displayCurrency),
          };
        });
      case 'CATEGORY_SPEND':
        return catBreakdown.map((c) => ({
          col1: c.name,
          col2: `${c.sharePercent}%`,
          col3: formatMoney(c.monthlyAmount, displayCurrency),
          col4: formatMoney(c.annualAmount, displayCurrency),
        }));
      case 'SAVINGS_AUDIT':
        return [
          ...personal.duplicates.map((d) => ({
            col1: `Overlap: ${d.label}`,
            col2: 'Duplicate Capability',
            col3: formatMoney(d.monthlyOverlapWaste, displayCurrency),
            col4: formatMoney(d.annualOverlapWaste, displayCurrency),
          })),
          ...personal.priceIncreases.map((p) => ({
            col1: `Price Hike: ${p.subscription.name}`,
            col2: `+${p.percentIncrease}%`,
            col3: formatMoney(p.currentMonthly - p.previousMonthly, displayCurrency),
            col4: formatMoney(p.annualImpact, displayCurrency),
          })),
        ];
      case 'BUSINESS_LICENSES':
        return business.licenseSummaries.map((l) => ({
          col1: l.softwareName,
          col2: `${l.usedSeatsComputed}/${l.totalLicenses} seats (${l.utilizationPct}%)`,
          col3: formatMoney(l.monthlyTotal, displayCurrency),
          col4: formatMoney(l.annualRecoverableWaste, displayCurrency),
        }));
    }
  })();

  const headers =
    reportType === 'BUSINESS_LICENSES'
      ? ['Software', 'Utilization', 'Monthly Cost', 'Annual Recoverable Waste']
      : reportType === 'CATEGORY_SPEND'
        ? ['Category', 'Share', 'Monthly Spend', 'Annual Spend']
        : reportType === 'SAVINGS_AUDIT'
          ? ['Finding', 'Type', 'Monthly Impact', 'Annual Impact']
          : ['Subscription', 'Status', 'Monthly Equivalent', 'Annual Equivalent'];

  const handleExportCsv = () => {
    const csvLines = [
      headers.join(','),
      ...rows.map((r) =>
        [r.col1, r.col2, r.col3, r.col4]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(','),
      ),
    ].join('\n');
    triggerDownload(`subtrack-${reportType.toLowerCase()}.csv`, csvLines, 'text/csv;charset=utf-8');
    pushToast({ title: 'CSV report downloaded', variant: 'success' });
  };

  const handleExportJson = () => {
    triggerDownload(
      `subtrack-${reportType.toLowerCase()}.json`,
      JSON.stringify({ generatedAt: new Date().toISOString(), currency: displayCurrency, rows }, null, 2),
      'application/json',
    );
    pushToast({ title: 'JSON report downloaded', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Reports &amp; Exports</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Generate downloadable CSV, JSON, and print-ready PDF financial summaries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <FileSpreadsheet className="h-4 w-4 text-[var(--accent-secondary)]" />
            Export CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportJson}>
            <Download className="h-4 w-4 text-[var(--accent-primary)]" />
            Export JSON
          </Button>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </Button>
        </div>
      </div>

      {/* Selector */}
      <div className="no-print grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { id: 'PERSONAL_MONTHLY', title: 'Monthly & Annual Spend', desc: 'All personal subscriptions' },
          { id: 'CATEGORY_SPEND', title: 'Category Breakdown', desc: 'Share across categories' },
          { id: 'SAVINGS_AUDIT', title: 'Savings & Price Audit', desc: 'Overlaps & price hikes' },
          { id: 'BUSINESS_LICENSES', title: 'Business SaaS Utilization', desc: 'Seat waste & run-rate' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setReportType(item.id as ReportType)}
            className={`glass-card p-4 text-left transition-all ${
              reportType === item.id ? 'accent-ring' : 'opacity-80 hover:opacity-100'
            }`}
          >
            <div className="flex items-center justify-between">
              <FileText className="h-4 w-4 text-[var(--accent-primary)]" />
              {reportType === item.id && <Badge variant="accent">Selected</Badge>}
            </div>
            <div className="mt-2 text-sm font-semibold">{item.title}</div>
            <div className="text-xs text-[var(--text-secondary)]">{item.desc}</div>
          </button>
        ))}
      </div>

      {/* Report Table Preview */}
      <GlassCard>
        <div className="mb-4 flex items-center justify-between border-b border-[var(--glass-border)] pb-3">
          <div>
            <h2 className="text-lg font-semibold">Report Preview · {displayCurrency}</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Generated from live state on {referenceDate}
            </p>
          </div>
          <Badge variant="teal">{rows.length} row(s)</Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-table text-sm">
            <thead className="border-b border-[var(--glass-border)] text-xs uppercase text-[var(--text-muted)]">
              <tr>
                {headers.map((h) => (
                  <th key={h} className="pb-3 pr-4">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--glass-border)]">
              {rows.map((r, i) => (
                <tr key={i}>
                  <td className="py-3 pr-4 font-medium">{r.col1}</td>
                  <td className="py-3 pr-4 text-xs text-[var(--text-secondary)]">{r.col2}</td>
                  <td className="py-3 pr-4 font-numeric">{r.col3}</td>
                  <td className="py-3 pr-4 font-numeric font-semibold">{r.col4}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}


import { useMemo, useState } from 'react';
import {
  BellRing,
  ChevronLeft,
  ChevronRight,
  Download,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import {
  addDaysUtc,
  advanceBillingDate,
  daysInUtcMonth,
  formatIsoDate,
  formatShortDate,
  parseIsoDate,
} from '@/lib/dateUtils';
import { convertCurrency, formatMoney } from '@/lib/formatCurrency';
import { buildSubscriptionsIcs, triggerDownload } from '@/lib/icsExporter';
import { useThemeStore } from '@/store/themeStore';
import { useWorkspaceStore } from '@/store/workspaceStore';
import type { Subscription } from '@/types/domain';

interface CalendarEvent {
  date: string;
  sub: Subscription;
}

export function CalendarPage() {
  const subscriptions = useWorkspaceStore((s) => s.subscriptions);
  const referenceDate = useWorkspaceStore((s) => s.referenceDate);
  const updateSubscription = useWorkspaceStore((s) => s.updateSubscription);
  const pushToast = useWorkspaceStore((s) => s.pushToast);
  const displayCurrency = useThemeStore((s) => s.displayCurrency);

  const refParsed = parseIsoDate(referenceDate);
  const [cursorYear, setCursorYear] = useState(refParsed.getUTCFullYear());
  const [cursorMonth, setCursorMonth] = useState(refParsed.getUTCMonth()); // 0-indexed
  const [viewMode, setViewMode] = useState<'MONTH' | 'WEEK'>('MONTH');
  const [selectedDay, setSelectedDay] = useState<string>(referenceDate);

  const monthStartIso = formatIsoDate(new Date(Date.UTC(cursorYear, cursorMonth, 1)));
  const monthDays = daysInUtcMonth(cursorYear, cursorMonth);
  const monthEndIso = formatIsoDate(new Date(Date.UTC(cursorYear, cursorMonth, monthDays)));

  // Project billing dates across active/trial subscriptions into current viewed window
  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    const activeSubs = subscriptions.filter(
      (s) => s.status === 'ACTIVE' || s.status === 'TRIAL',
    );

    const windowEnd = addDaysUtc(monthEndIso, 14);
    for (const sub of activeSubs) {
      const anchor = parseIsoDate(sub.startDate).getUTCDate();
      let cursor = sub.nextBillingDate;
      let guard = 0;

      while (cursor <= windowEnd && guard < 48) {
        if (cursor >= monthStartIso && cursor <= windowEnd) {
          const list = map.get(cursor) ?? [];
          list.push({ date: cursor, sub });
          map.set(cursor, list);
        }
        if (sub.status === 'TRIAL') break; // Trial appears once on conversion date
        cursor = advanceBillingDate(
          cursor,
          sub.billingFrequency,
          sub.customIntervalDays,
          anchor,
        );
        guard++;
      }
    }
    return map;
  }, [subscriptions, monthStartIso, monthEndIso]);

  const monthLabel = new Date(Date.UTC(cursorYear, cursorMonth, 1)).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const firstWeekday = new Date(Date.UTC(cursorYear, cursorMonth, 1)).getUTCDay(); // 0=Sun
  const leadingBlanks = Array.from({ length: firstWeekday });

  const weekDates = Array.from({ length: 7 }, (_, i) => addDaysUtc(selectedDay, i));
  const selectedEvents = eventsByDate.get(selectedDay) ?? [];

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(cursorYear, cursorMonth + delta, 1));
    setCursorYear(d.getUTCFullYear());
    setCursorMonth(d.getUTCMonth());
  };

  const handleExportIcs = () => {
    const ics = buildSubscriptionsIcs(subscriptions);
    triggerDownload('subtrack-renewals.ics', ics, 'text/calendar;charset=utf-8');
    pushToast({ title: 'Downloaded subtrack-renewals.ics', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Smart Renewal Calendar</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Track upcoming charges, trial expiration alerts, and export to external calendars.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex rounded-xl border border-[var(--glass-border)] bg-[var(--bg-secondary)] p-1">
            <button
              type="button"
              onClick={() => setViewMode('MONTH')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'MONTH'
                  ? 'bg-[var(--accent-primary)] text-[#090B14]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setViewMode('WEEK')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'WEEK'
                  ? 'bg-[var(--accent-primary)] text-[#090B14]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              7-Day Agenda
            </button>
          </div>
          <Button variant="secondary" size="sm" onClick={handleExportIcs}>
            <Download className="h-4 w-4 text-[var(--accent-secondary)]" />
            Export .ICS
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Calendar Panel */}
        <GlassCard className="lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">{monthLabel}</h2>
            <div className="flex items-center gap-1.5">
              <Button variant="ghost" size="sm" onClick={() => shiftMonth(-1)} aria-label="Previous month">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setCursorYear(refParsed.getUTCFullYear());
                  setCursorMonth(refParsed.getUTCMonth());
                  setSelectedDay(referenceDate);
                }}
              >
                Today
              </Button>
              <Button variant="ghost" size="sm" onClick={() => shiftMonth(1)} aria-label="Next month">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {viewMode === 'MONTH' ? (
            <>
              <div className="grid grid-cols-7 gap-2 pb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-2">
                {leadingBlanks.map((_, i) => (
                  <div key={`blank-${i}`} className="min-h-[82px] rounded-xl bg-transparent" />
                ))}
                {Array.from({ length: monthDays }, (_, idx) => {
                  const day = idx + 1;
                  const iso = formatIsoDate(new Date(Date.UTC(cursorYear, cursorMonth, day)));
                  const dayEvents = eventsByDate.get(iso) ?? [];
                  const isSelected = iso === selectedDay;
                  const isToday = iso === referenceDate;

                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => setSelectedDay(iso)}
                      className={`flex min-h-[84px] flex-col items-start justify-between rounded-2xl border p-2 text-left transition-all ${
                        isSelected
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15'
                          : 'border-[var(--glass-border)] bg-[var(--bg-primary)]/35 hover:border-[var(--glass-border-strong)]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span
                          className={`font-numeric text-xs font-semibold ${
                            isToday
                              ? 'rounded-full bg-[var(--accent-secondary)] px-1.5 py-0.5 text-[#090B14]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {day}
                        </span>
                        {dayEvents.length > 0 && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" />
                        )}
                      </div>
                      <div className="mt-1 w-full space-y-1">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <div
                            key={`${iso}-${ev.sub.id}`}
                            className="truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium text-white"
                            style={{
                              backgroundColor:
                                ev.sub.status === 'TRIAL' ? '#D97706' : ev.sub.logoColor,
                            }}
                          >
                            {ev.sub.name}
                          </div>
                        ))}
                        {dayEvents.length > 2 && (
                          <div className="text-[10px] text-[var(--text-muted)]">
                            +{dayEvents.length - 2} more
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              {weekDates.map((iso) => {
                const evs = eventsByDate.get(iso) ?? [];
                return (
                  <div
                    key={iso}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[var(--glass-border)] p-3.5"
                  >
                    <div>
                      <div className="font-numeric text-sm font-semibold">
                        {formatShortDate(iso)}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {evs.length} scheduled event(s)
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {evs.length === 0 ? (
                        <span className="text-xs text-[var(--text-muted)]">No payments</span>
                      ) : (
                        evs.map((e) => (
                          <Badge
                            key={e.sub.id}
                            variant={e.sub.status === 'TRIAL' ? 'warning' : 'accent'}
                          >
                            {e.sub.name} ·{' '}
                            {formatMoney(
                              convertCurrency(e.sub.amount, e.sub.currency, displayCurrency),
                              displayCurrency,
                            )}
                          </Badge>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </GlassCard>

        {/* Daily Breakdown Drawer */}
        <GlassCard className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--glass-border)] pb-3">
            <div>
              <div className="text-xs text-[var(--text-secondary)]">Selected Date</div>
              <div className="font-numeric text-lg font-bold">{formatShortDate(selectedDay)}</div>
            </div>
            <Badge variant="teal">{selectedEvents.length} due</Badge>
          </div>

          {selectedEvents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--glass-border)] p-6 text-center text-xs text-[var(--text-secondary)]">
              No renewals scheduled on this date. Select any highlighted day to inspect charges and
              toggle reminders.
            </div>
          ) : (
            <div className="space-y-3">
              {selectedEvents.map(({ sub }) => (
                <div
                  key={sub.id}
                  className="rounded-2xl border border-[var(--glass-border)] bg-[var(--bg-primary)]/40 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-xs font-bold text-white"
                        style={{ backgroundColor: sub.logoColor }}
                      >
                        {sub.logoBadge}
                      </span>
                      <div>
                        <div className="text-sm font-semibold">{sub.name}</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          {sub.paymentMethodLabel}
                        </div>
                      </div>
                    </div>
                    <span className="font-numeric text-sm font-bold">
                      {formatMoney(
                        convertCurrency(sub.amount, sub.currency, displayCurrency),
                        displayCurrency,
                      )}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--glass-border)] pt-2">
                    <Badge variant={sub.status === 'TRIAL' ? 'warning' : 'success'}>
                      {sub.status === 'TRIAL' ? 'Trial Conversion Alert' : 'Auto Renewal'}
                    </Badge>
                    <button
                      type="button"
                      onClick={() =>
                        updateSubscription(sub.id, { reminderEnabled: !sub.reminderEnabled })
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
                    >
                      <BellRing className="h-3.5 w-3.5" />
                      {sub.reminderEnabled ? `Alert ${sub.reminderDaysBefore}d before` : 'Enable alert'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-2xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/10 p-3.5 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--accent-highlight)]">
              <Sparkles className="h-3.5 w-3.5" />
              Trial Protection Active
            </div>
            <p className="mt-1 text-[var(--text-secondary)]">
              Daily 09:00 UTC idempotent checks warn you before free trials auto-bill.
            </p>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}


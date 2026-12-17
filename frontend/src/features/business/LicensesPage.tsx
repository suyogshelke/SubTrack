import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, UserMinus, UserPlus, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { Modal } from '@/components/ui/Modal';
import { computeBusinessOverview } from '@/lib/analyticsEngine';
import { formatShortDate } from '@/lib/dateUtils';
import { convertCurrency, formatMoney } from '@/lib/formatCurrency';
import { createLicenseSchema } from '@/lib/validators';
import { useThemeStore } from '@/store/themeStore';
import { useWorkspaceStore } from '@/store/workspaceStore';

export function LicensesPage() {
  const licenses = useWorkspaceStore((s) => s.licenses);
  const assignments = useWorkspaceStore((s) => s.assignments);
  const departments = useWorkspaceStore((s) => s.departments);
  const members = useWorkspaceStore((s) => s.members);
  const contracts = useWorkspaceStore((s) => s.contracts);
  const referenceDate = useWorkspaceStore((s) => s.referenceDate);
  const addLicensePool = useWorkspaceStore((s) => s.addLicensePool);
  const assignLicenseSeat = useWorkspaceStore((s) => s.assignLicenseSeat);
  const unassignLicenseSeat = useWorkspaceStore((s) => s.unassignLicenseSeat);
  const pushToast = useWorkspaceStore((s) => s.pushToast);
  const displayCurrency = useThemeStore((s) => s.displayCurrency);

  const [createOpen, setCreateOpen] = useState(false);
  const [managingLicenseId, setManagingLicenseId] = useState<string | null>(null);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(members[0]?.id ?? '');

  const overview = computeBusinessOverview(
    licenses,
    assignments,
    departments,
    members,
    contracts,
    displayCurrency,
  );

  const form = useForm<z.infer<typeof createLicenseSchema>>({
    resolver: zodResolver(createLicenseSchema),
    defaultValues: {
      softwareName: '',
      vendorName: '',
      departmentId: departments[0]?.id ?? 'dept-eng',
      licenseType: 'PER_SEAT',
      totalLicenses: 10,
      costPerLicense: 1200,
      currency: 'INR',
      billingCycle: 'MONTHLY',
      renewalDate: referenceDate,
    },
  });

  const managingLicense = licenses.find((l) => l.id === managingLicenseId) ?? null;
  const managingAssignments = assignments.filter((a) => a.licenseId === managingLicenseId);
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const deptMap = new Map(departments.map((d) => [d.id, d]));

  const onCreateSubmit = form.handleSubmit((data) => {
    addLicensePool(data);
    form.reset();
    setCreateOpen(false);
  });

  const handleAssign = () => {
    if (!managingLicenseId || !selectedEmployeeId) return;
    const res = assignLicenseSeat(managingLicenseId, selectedEmployeeId);
    if (!res.ok && res.error) {
      pushToast({ title: 'Seat Limit Check', description: res.error, variant: 'danger' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">SaaS License Management</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Track purchased seats, authorized SSO activity, and reclaim unused software spend.
          </p>
        </div>

        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Add License Pool
        </Button>
      </div>

      {/* Table */}
      <GlassCard padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left font-table text-sm">
            <thead className="border-b border-[var(--glass-border)] bg-[var(--bg-primary)]/40 text-xs uppercase tracking-wider text-[var(--text-muted)]">
              <tr>
                <th className="px-5 py-3.5">Software</th>
                <th className="px-4 py-3.5">Department</th>
                <th className="px-4 py-3.5">Seats (Used / Total)</th>
                <th className="px-4 py-3.5">Unused</th>
                <th className="px-4 py-3.5">Cost / Seat</th>
                <th className="px-4 py-3.5">Annual Waste</th>
                <th className="px-4 py-3.5">Renewal</th>
                <th className="px-5 py-3.5 text-right">Seats</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--glass-border)]">
              {overview.licenseSummaries.map((lic) => (
                <tr key={lic.id} className="hover:bg-[var(--glass-surface)]">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: lic.logoColor }}
                      />
                      <div>
                        <div className="font-semibold">{lic.softwareName}</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          {lic.vendorName}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[var(--text-secondary)]">
                    {deptMap.get(lic.departmentId)?.name ?? 'Organization'}
                  </td>
                  <td className="px-4 py-3.5 font-numeric">
                    <span className="font-semibold">{lic.usedSeatsComputed}</span> /{' '}
                    {lic.totalLicenses}{' '}
                    <span className="text-xs text-[var(--text-muted)]">
                      ({lic.utilizationPct}%)
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge variant={lic.unusedSeats > 0 ? 'warning' : 'success'}>
                      {lic.unusedSeats} unused
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 font-numeric text-xs">
                    {formatMoney(
                      convertCurrency(lic.costPerLicense, lic.currency, displayCurrency),
                      displayCurrency,
                    )}
                    /mo
                  </td>
                  <td className="px-4 py-3.5 font-numeric font-semibold text-[var(--color-success)]">
                    {formatMoney(lic.annualRecoverableWaste, displayCurrency)}
                  </td>
                  <td className="px-4 py-3.5 font-numeric text-xs">
                    {formatShortDate(lic.renewalDate)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setManagingLicenseId(lic.id)}
                    >
                      <Users className="h-3.5 w-3.5" />
                      Manage Seats
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* Seat Assignment Modal */}
      <Modal
        open={Boolean(managingLicense)}
        onClose={() => setManagingLicenseId(null)}
        title={managingLicense ? `${managingLicense.softwareName} — Seat Allocation` : ''}
        subtitle={
          managingLicense
            ? `${managingLicense.usedLicenses} of ${managingLicense.totalLicenses} seats assigned. Activity reflects authorized SSO/SCIM sync.`
            : ''
        }
      >
        {managingLicense && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--glass-border)] bg-[var(--bg-primary)]/40 p-3">
              <select
                aria-label="Select employee to assign seat"
                value={selectedEmployeeId}
                onChange={(e) => setSelectedEmployeeId(e.target.value)}
                className="flex-1 rounded-xl border border-[var(--glass-border)] bg-[var(--bg-secondary)] px-3 py-2 text-xs outline-none"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.email})
                  </option>
                ))}
              </select>
              <Button size="sm" onClick={handleAssign}>
                <UserPlus className="h-3.5 w-3.5" />
                Assign Seat
              </Button>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {managingAssignments.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
                  No individual assignments recorded in preview list yet. Assign an employee above.
                </p>
              ) : (
                managingAssignments.map((a) => {
                  const emp = memberMap.get(a.employeeId);
                  return (
                    <div
                      key={a.id}
                      className="flex items-center justify-between rounded-2xl border border-[var(--glass-border)] p-3"
                    >
                      <div>
                        <div className="text-sm font-semibold">{emp?.fullName ?? 'Employee'}</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          Last authorized activity: {a.lastActivityAt.slice(0, 10)} · Source:{' '}
                          {a.activitySource}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={a.status === 'DORMANT' ? 'danger' : 'success'}>
                          {a.status}
                        </Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => unassignLicenseSeat(managingLicense.id, a.id)}
                        >
                          <UserMinus className="h-3.5 w-3.5 text-[var(--color-danger)]" />
                          Reclaim
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Create License Pool Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Register Organization SaaS License Pool"
        subtitle="Track seat capacity, per-seat unit cost, and department ownership."
      >
        <form onSubmit={onCreateSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Software Name
              </label>
              <input
                type="text"
                placeholder="e.g. Linear Plus"
                {...form.register('softwareName')}
                className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">Vendor</label>
              <input
                type="text"
                placeholder="e.g. Linear"
                {...form.register('vendorName')}
                className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">Department</label>
              <select
                {...form.register('departmentId')}
                className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--bg-secondary)] px-3 py-2 text-sm outline-none"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">Total Seats</label>
              <input
                type="number"
                {...form.register('totalLicenses')}
                className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 font-numeric text-sm outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Cost per Seat
              </label>
              <input
                type="number"
                step="0.01"
                {...form.register('costPerLicense')}
                className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 font-numeric text-sm outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">
                Renewal Date
              </label>
              <input
                type="date"
                {...form.register('renewalDate')}
                className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 font-numeric text-sm outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--glass-border)] pt-4">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create License Pool</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}


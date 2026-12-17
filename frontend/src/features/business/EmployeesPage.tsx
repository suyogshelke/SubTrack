import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { Modal } from '@/components/ui/Modal';
import { computeBusinessOverview } from '@/lib/analyticsEngine';
import { convertCurrency, formatMoney } from '@/lib/formatCurrency';
import { inviteMemberSchema } from '@/lib/validators';
import { useThemeStore } from '@/store/themeStore';
import { useWorkspaceStore } from '@/store/workspaceStore';

export function EmployeesPage() {
  const members = useWorkspaceStore((s) => s.members);
  const departments = useWorkspaceStore((s) => s.departments);
  const licenses = useWorkspaceStore((s) => s.licenses);
  const assignments = useWorkspaceStore((s) => s.assignments);
  const contracts = useWorkspaceStore((s) => s.contracts);
  const inviteMember = useWorkspaceStore((s) => s.inviteMember);
  const displayCurrency = useThemeStore((s) => s.displayCurrency);

  const [inviteOpen, setInviteOpen] = useState(false);

  const overview = computeBusinessOverview(
    licenses,
    assignments,
    departments,
    members,
    contracts,
    displayCurrency,
  );

  const deptMap = new Map(departments.map((d) => [d.id, d]));
  const licMap = new Map(licenses.map((l) => [l.id, l]));

  const form = useForm<z.infer<typeof inviteMemberSchema>>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: {
      fullName: '',
      email: '',
      departmentId: departments[0]?.id ?? 'dept-eng',
      role: 'MEMBER',
    },
  });

  const onInvite = form.handleSubmit((data) => {
    inviteMember(data);
    form.reset();
    setInviteOpen(false);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">
            Employees &amp; Departments
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Track department budgets, RBAC roles, and assigned software licenses ethically.
          </p>
        </div>

        <Button size="sm" onClick={() => setInviteOpen(true)}>
          <UserPlus className="h-4 w-4" />
          Invite Employee
        </Button>
      </div>

      {/* Privacy Notice */}
      <GlassCard padding="sm" className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent-secondary)]" />
        <span>
          Privacy-first tracking: Last activity dates come exclusively from authorized SSO/SCIM
          events or administrator imports—SubTrack never conducts covert employee monitoring.
        </span>
      </GlassCard>

      {/* Department Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {overview.deptSpend.map((dept) => (
          <GlassCard key={dept.id} padding="sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">{dept.name}</span>
              <Badge variant={dept.budgetUtilizationPct > 90 ? 'warning' : 'teal'}>
                {dept.budgetUtilizationPct}% budget
              </Badge>
            </div>
            <div className="mt-2 font-numeric text-xl font-bold">
              {formatMoney(dept.monthlySpend, displayCurrency)}
              <span className="text-xs font-normal text-[var(--text-muted)]">/mo</span>
            </div>
            <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
              Budget: {formatMoney(dept.monthlyBudgetConverted, displayCurrency)} ·{' '}
              {dept.memberCount} member(s)
            </div>
          </GlassCard>
        ))}
      </div>

      {/* Employee Directory */}
      <GlassCard padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left font-table text-sm">
            <thead className="border-b border-[var(--glass-border)] bg-[var(--bg-primary)]/40 text-xs uppercase tracking-wider text-[var(--text-muted)]">
              <tr>
                <th className="px-5 py-3.5">Employee</th>
                <th className="px-4 py-3.5">Department</th>
                <th className="px-4 py-3.5">RBAC Role</th>
                <th className="px-4 py-3.5">Assigned Software</th>
                <th className="px-4 py-3.5">Monthly License Cost</th>
                <th className="px-5 py-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--glass-border)]">
              {members.map((m) => {
                const empAssignments = assignments.filter((a) => a.employeeId === m.id);
                const monthlyCost = empAssignments.reduce((sum, a) => {
                  const lic = licMap.get(a.licenseId);
                  if (!lic) return sum;
                  return sum + convertCurrency(lic.costPerLicense, lic.currency, displayCurrency);
                }, 0);

                return (
                  <tr key={m.id} className="hover:bg-[var(--glass-surface)]">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-primary)]/20 text-xs font-bold text-[var(--accent-highlight)]">
                          {m.avatarInitials}
                        </div>
                        <div>
                          <div className="font-semibold">{m.fullName}</div>
                          <div className="text-[11px] text-[var(--text-secondary)]">{m.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--text-secondary)]">
                      {deptMap.get(m.departmentId)?.name ?? 'General'}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={m.role === 'OWNER' || m.role === 'ADMIN' ? 'accent' : 'default'}>
                        {m.role}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {empAssignments.length === 0 ? (
                          <span className="text-xs text-[var(--text-muted)]">No seats</span>
                        ) : (
                          empAssignments.map((a) => (
                            <Badge
                              key={a.id}
                              variant={a.status === 'DORMANT' ? 'danger' : 'teal'}
                            >
                              {licMap.get(a.licenseId)?.softwareName ?? 'Tool'}
                            </Badge>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-numeric font-medium">
                      {formatMoney(monthlyCost, displayCurrency)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={m.inviteStatus === 'ACTIVE' ? 'success' : 'warning'}>
                        {m.inviteStatus}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </GlassCard>

      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite Organization Member"
        subtitle="New member actions are scoped strictly to your organization and recorded in audit logs."
      >
        <form onSubmit={onInvite} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">Full Name</label>
            <input
              type="text"
              placeholder="e.g. Devika Menon"
              {...form.register('fullName')}
              className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 text-sm outline-none"
            />
            {form.formState.errors.fullName && (
              <p className="mt-1 text-xs text-[var(--color-danger)]">
                {form.formState.errors.fullName.message}
              </p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--text-secondary)]">
              Corporate Email
            </label>
            <input
              type="email"
              placeholder="devika@acmefintech.in"
              {...form.register('email')}
              className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 text-sm outline-none"
            />
            {form.formState.errors.email && (
              <p className="mt-1 text-xs text-[var(--color-danger)]">
                {form.formState.errors.email.message}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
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
              <label className="mb-1 block text-xs text-[var(--text-secondary)]">RBAC Role</label>
              <select
                {...form.register('role')}
                className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--bg-secondary)] px-3 py-2 text-sm outline-none"
              >
                <option value="MEMBER">MEMBER</option>
                <option value="MANAGER">MANAGER</option>
                <option value="FINANCE">FINANCE</option>
                <option value="ADMIN">ADMIN</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--glass-border)] pt-4">
            <Button variant="ghost" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Send Invitation</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}


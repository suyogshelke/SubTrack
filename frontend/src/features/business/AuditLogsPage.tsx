import { useState } from 'react';
import { Search, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { GlassCard } from '@/components/ui/GlassCard';
import { useWorkspaceStore } from '@/store/workspaceStore';

export function AuditLogsPage() {
  const auditLogs = useWorkspaceStore((s) => s.auditLogs);
  const [query, setQuery] = useState('');

  const filtered = auditLogs.filter((log) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      log.action.toLowerCase().includes(q) ||
      log.actorName.toLowerCase().includes(q) ||
      log.summary.toLowerCase().includes(q) ||
      log.resourceType.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold sm:text-3xl">
              Organization Audit Logs
            </h1>
            <Badge variant="teal">Immutable Trail</Badge>
          </div>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Every license assignment, reclamation, member invite, and contract approval is captured
            in UTC.
          </p>
        </div>
      </div>

      <GlassCard padding="sm" className="flex items-center gap-3">
        <Search className="h-4 w-4 text-[var(--text-muted)]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter audit logs by actor, action, or resource..."
          className="flex-1 bg-transparent text-sm outline-none"
        />
      </GlassCard>

      <GlassCard padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left font-table text-xs">
            <thead className="border-b border-[var(--glass-border)] bg-[var(--bg-primary)]/40 uppercase tracking-wider text-[var(--text-muted)]">
              <tr>
                <th className="px-5 py-3.5">UTC Timestamp</th>
                <th className="px-4 py-3.5">Actor</th>
                <th className="px-4 py-3.5">Action</th>
                <th className="px-4 py-3.5">Resource</th>
                <th className="px-4 py-3.5">Summary</th>
                <th className="px-5 py-3.5">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--glass-border)]">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-[var(--glass-surface)]">
                  <td className="px-5 py-3 font-numeric text-[var(--text-secondary)]">
                    {log.createdAt.replace('T', ' ').slice(0, 19)}Z
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {log.actorName}
                    </span>{' '}
                    <Badge variant="default">{log.actorRole}</Badge>
                  </td>
                  <td className="px-4 py-3 font-numeric font-semibold text-[var(--accent-secondary)]">
                    {log.action}
                  </td>
                  <td className="px-4 py-3 font-numeric text-[var(--text-muted)]">
                    {log.resourceType}:{log.resourceId}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-primary)]">{log.summary}</td>
                  <td className="px-5 py-3 font-numeric text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="h-3 w-3 text-[var(--color-success)]" />
                      {log.ipAddress}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}


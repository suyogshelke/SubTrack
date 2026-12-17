import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type BadgeVariant = 'default' | 'accent' | 'success' | 'warning' | 'danger' | 'teal';

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  default: 'bg-[var(--glass-surface)] text-[var(--text-secondary)] border-[var(--glass-border)]',
  accent: 'bg-[var(--accent-primary)]/15 text-[var(--accent-highlight)] border-[var(--accent-primary)]/35',
  teal: 'bg-[var(--accent-secondary)]/15 text-[var(--accent-secondary)] border-[var(--accent-secondary)]/35',
  success: 'bg-[var(--color-success)]/15 text-[var(--color-success)] border-[var(--color-success)]/35',
  warning: 'bg-[var(--color-warning)]/15 text-[var(--color-warning)] border-[var(--color-warning)]/35',
  danger: 'bg-[var(--color-danger)]/15 text-[var(--color-danger)] border-[var(--color-danger)]/35',
};

export function Badge({
  children,
  variant = 'default',
  className,
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide',
        BADGE_CLASSES[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}


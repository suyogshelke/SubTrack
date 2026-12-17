import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  interactive?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const PADDING_MAP = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export function GlassCard({
  children,
  interactive = false,
  padding = 'md',
  className,
  ...rest
}: GlassCardProps) {
  return (
    <div
      className={cn(
        'glass-card',
        interactive && 'glass-card-interactive',
        PADDING_MAP[padding],
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}


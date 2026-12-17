import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useWorkspaceStore } from '@/store/workspaceStore';

const ICON_MAP = {
  success: <CheckCircle2 className="h-4 w-4 text-[var(--color-success)]" />,
  warning: <AlertTriangle className="h-4 w-4 text-[var(--color-warning)]" />,
  danger: <XCircle className="h-4 w-4 text-[var(--color-danger)]" />,
  info: <Info className="h-4 w-4 text-[var(--accent-primary)]" />,
};

export function ToastViewport() {
  const toasts = useWorkspaceStore((s) => s.toasts);
  const dismissToast = useWorkspaceStore((s) => s.dismissToast);

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, x: 24, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, scale: 0.96 }}
            className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-[var(--glass-border-strong)] bg-[var(--bg-secondary)]/95 p-3.5 shadow-2xl backdrop-blur-xl"
          >
            <div className="mt-0.5 shrink-0">{ICON_MAP[t.variant]}</div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[var(--text-primary)]">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--glass-surface)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}


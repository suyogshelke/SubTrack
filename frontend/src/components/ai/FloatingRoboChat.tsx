import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Loader2,
  Maximize2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Badge } from '@/components/ui/Badge';
import { executeAiActions } from '@/lib/aiActionExecutor';
import { useThemeStore } from '@/store/themeStore';
import { useWorkspaceStore } from '@/store/workspaceStore';

const QUICK_COMMANDS = [
  'Show analysis',
  'My subscriptions',
  'Upcoming renewals',
  'Add subscription',
  'Switch to Business',
];

function RoboAvatar({ compact = false }: { compact?: boolean }) {
  const size = compact ? 'h-7 w-7' : 'h-9 w-9';
  return (
    <div
      className={`${size} relative flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#9B8CFF] via-[#7C6BFF] to-[#55D6BE] text-[#090B14] shadow-lg shadow-[#9B8CFF]/25`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={compact ? 'h-4 w-4' : 'h-5 w-5'}
        aria-hidden="true"
      >
        <path d="M12 2.5v2.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <circle cx="12" cy="2" r="1.1" fill="currentColor" />
        <rect x="4.5" y="6" width="15" height="12" rx="4" stroke="currentColor" strokeWidth="1.9" />
        <circle cx="9.2" cy="11.5" r="1.35" fill="currentColor" />
        <circle cx="14.8" cy="11.5" r="1.35" fill="currentColor" />
        <path d="M9.5 14.8c1.5 1 3.5 1 5 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function FloatingRoboChat() {
  const navigate = useNavigate();
  const location = useLocation();
  const messages = useWorkspaceStore((s) => s.aiMessages);
  const askAi = useWorkspaceStore((s) => s.askAi);
  const clearAiChat = useWorkspaceStore((s) => s.clearAiChat);
  const displayCurrency = useThemeStore((s) => s.displayCurrency);
  const animationIntensity = useThemeStore((s) => s.animationIntensity);

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [open, messages.length, busy]);

  const sendCommand = async (rawPrompt: string) => {
    const prompt = rawPrompt.trim();
    if (!prompt || busy) return;
    setInput('');
    setBusy(true);
    try {
      const reply = await askAi(prompt, displayCurrency, {
        currentRoute: location.pathname,
      });
      if (reply?.actions?.length) {
        executeAiActions(reply.actions, navigate);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendCommand(input);
  };

  const reduced = animationIntensity === 'minimal';

  return (
    <div className="no-print fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="SubTrack Robo AI Assistant"
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className="flex h-[480px] max-h-[76vh] w-[calc(100vw-2rem)] sm:w-[390px] flex-col overflow-hidden rounded-3xl border border-[var(--glass-border-strong)] bg-[var(--bg-secondary)]/95 shadow-2xl shadow-black/40 backdrop-blur-2xl"
          >
            {/* Compact Header */}
            <div className="flex items-center justify-between border-b border-[var(--glass-border)] px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <RoboAvatar compact />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                      SubTrack Robo
                    </span>
                    <Badge variant="accent">Gemini AI</Badge>
                  </div>
                  <p className="truncate text-[11px] text-[var(--text-secondary)]">
                    Ask analysis, subscriptions, or control dashboard
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate('/app/assistant');
                  }}
                  title="Open full AI workspace"
                  aria-label="Open full AI workspace"
                  className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--glass-surface)] hover:text-[var(--text-primary)]"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={clearAiChat}
                  title="Reset chat"
                  aria-label="Reset robo chat"
                  className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--glass-surface)] hover:text-[var(--text-primary)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  title="Close assistant"
                  aria-label="Close robo chat"
                  className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--glass-surface)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Quick Command Chips */}
            <div className="flex gap-1.5 overflow-x-auto border-b border-[var(--glass-border)] px-3 py-2">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  disabled={busy}
                  onClick={() => void sendCommand(cmd)}
                  className="shrink-0 rounded-full border border-[var(--glass-border)] bg-[var(--glass-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)]"
                >
                  {cmd}
                </button>
              ))}
            </div>

            {/* Message Thread */}
            <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-3.5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-2 ${msg.sender === 'USER' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.sender === 'USER'
                        ? 'bg-[var(--accent-primary)] font-medium text-[#090B14]'
                        : 'border border-[var(--glass-border)] bg-[var(--bg-primary)]/60 text-[var(--text-primary)]'
                    }`}
                  >
                    <p className="whitespace-pre-line">{msg.content.replace(/\*\*/g, '')}</p>

                    {msg.highlights && msg.highlights.length > 0 && (
                      <div className="mt-2 grid grid-cols-2 gap-1.5">
                        {msg.highlights.slice(0, 4).map((h) => (
                          <div
                            key={h.label}
                            className="rounded-lg border border-[var(--glass-border)] bg-[var(--bg-secondary)] px-2 py-1"
                          >
                            <div className="truncate text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                              {h.label}
                            </div>
                            <div className="truncate font-numeric text-[11px] font-bold text-[var(--accent-secondary)]">
                              {h.value}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {msg.actions && msg.actions.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {msg.actions.map((act, idx) => (
                          <button
                            key={`${act.type}-${idx}`}
                            type="button"
                            onClick={() => executeAiActions([act], navigate)}
                            className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-secondary)]/15 px-2.5 py-1 text-[10px] font-semibold text-[var(--accent-secondary)] hover:bg-[var(--accent-secondary)]/25"
                          >
                            <span>{act.label || act.route || act.type}</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        ))}
                      </div>
                    )}

                    {msg.followUps && msg.followUps.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {msg.followUps.slice(0, 2).map((f) => (
                          <button
                            key={f}
                            type="button"
                            disabled={busy}
                            onClick={() => void sendCommand(f)}
                            className="rounded-full border border-[var(--accent-primary)]/35 bg-[var(--accent-primary)]/10 px-2 py-0.5 text-[10px] text-[var(--accent-highlight)] hover:bg-[var(--accent-primary)]/20"
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {busy && (
                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent-primary)]" />
                  <span>Robo is thinking...</span>
                </div>
              )}
            </div>

            {/* Prompt Input */}
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 border-t border-[var(--glass-border)] bg-[var(--bg-primary)]/60 p-3"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder='Ask "analysis", "add Netflix 649", or any keyword...'
                className="flex-1 rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Send command to SubTrack Robo"
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-[#090B14] transition-opacity disabled:opacity-45"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Small Floating Robo Launcher Button */}
      <motion.button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Minimize SubTrack Robo' : 'Open SubTrack Robo AI'}
        whileHover={reduced ? undefined : { scale: 1.05 }}
        whileTap={reduced ? undefined : { scale: 0.96 }}
        className="group flex items-center gap-2.5 rounded-full border border-[var(--glass-border-strong)] bg-[var(--bg-secondary)]/90 py-1.5 pl-1.5 pr-3.5 shadow-xl shadow-black/40 backdrop-blur-xl transition-colors hover:border-[var(--accent-primary)]/60"
      >
        <RoboAvatar />
        <div className="text-left">
          <div className="flex items-center gap-1 text-xs font-semibold text-[var(--text-primary)]">
            <span>Robo AI</span>
            <Sparkles className="h-3 w-3 text-[var(--accent-secondary)]" />
          </div>
          <div className="text-[10px] text-[var(--text-secondary)]">
            {open ? 'Tap to hide' : 'Ask & control'}
          </div>
        </div>
      </motion.button>
    </div>
  );
}


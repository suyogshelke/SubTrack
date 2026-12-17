import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Bot, RotateCcw, Send, Sparkles, Terminal, User } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { executeAiActions } from '@/lib/aiActionExecutor';
import { useThemeStore } from '@/store/themeStore';
import { useWorkspaceStore } from '@/store/workspaceStore';

const SUGGESTED_PROMPTS = [
  'How much did I spend on subscriptions this month?',
  'Which subscriptions are costing me the most?',
  'How much can I save if I cancel unused services?',
  'What are my upcoming payments?',
  'Compare my spending this month with last month.',
  'Which software licenses have unused seats?',
  'Which department spends the most?',
];

export function AiAssistantPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const messages = useWorkspaceStore((s) => s.aiMessages);
  const askAi = useWorkspaceStore((s) => s.askAi);
  const clearAiChat = useWorkspaceStore((s) => s.clearAiChat);
  const displayCurrency = useThemeStore((s) => s.displayCurrency);
  const [input, setInput] = useState('');

  const runPrompt = (prompt: string) => {
    if (!prompt.trim()) return;
    void askAi(prompt, displayCurrency, { currentRoute: location.pathname }).then((reply) => {
      if (reply?.actions?.length) {
        executeAiActions(reply.actions, navigate);
      }
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    runPrompt(input);
    setInput('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold sm:text-3xl">
              AI Financial Assistant
            </h1>
            <Badge variant="accent">Gemini AI · Full Dashboard Copilot</Badge>
          </div>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Every number is computed directly from live Personal &amp; Business state—zero fabricated
            figures.
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={clearAiChat}>
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Thread
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Conversation Panel */}
        <GlassCard className="lg:col-span-8 flex h-[600px] flex-col justify-between p-0 overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.sender === 'USER' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.sender === 'ASSISTANT' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl p-4 text-sm leading-relaxed ${
                    msg.sender === 'USER'
                      ? 'bg-[var(--accent-primary)] text-[#090B14] font-medium'
                      : 'border border-[var(--glass-border)] bg-[var(--bg-primary)]/50 text-[var(--text-primary)]'
                  }`}
                >
                  <p className="whitespace-pre-line">
                    {msg.content.replace(/\*\*/g, '')}
                  </p>

                  {msg.highlights && msg.highlights.length > 0 && (
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {msg.highlights.map((h) => (
                        <div
                          key={h.label}
                          className="rounded-xl border border-[var(--glass-border)] bg-[var(--bg-secondary)] px-3 py-2"
                        >
                          <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                            {h.label}
                          </div>
                          <div className="font-numeric text-xs font-bold text-[var(--accent-secondary)]">
                            {h.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {msg.toolsInvoked && msg.toolsInvoked.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--glass-border)] pt-2.5">
                      <Terminal className="h-3 w-3 text-[var(--text-muted)]" />
                      {msg.toolsInvoked.map((tool) => (
                        <span
                          key={tool}
                          className="rounded-md bg-[var(--glass-surface)] px-2 py-0.5 font-numeric text-[10px] text-[var(--text-secondary)]"
                        >
                          {tool}
                        </span>
                      ))}
                    </div>
                  )}

                  {msg.actions && msg.actions.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {msg.actions.map((act, idx) => (
                        <button
                          key={`${act.type}-${idx}`}
                          type="button"
                          onClick={() => executeAiActions([act], navigate)}
                          className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-secondary)]/15 px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-secondary)] hover:bg-[var(--accent-secondary)]/25"
                        >
                          <span>{act.label || act.route || act.type}</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                  )}

                  {msg.followUps && msg.followUps.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {msg.followUps.map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => runPrompt(f)}
                          className="rounded-full border border-[var(--accent-primary)]/35 bg-[var(--accent-primary)]/10 px-2.5 py-1 text-[11px] font-medium text-[var(--accent-highlight)] hover:bg-[var(--accent-primary)]/20"
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {msg.sender === 'USER' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-secondary)]/20 text-[var(--accent-secondary)]">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-[var(--glass-border)] bg-[var(--bg-secondary)]/80 p-4"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about spending, savings, renewals, or unused SaaS seats..."
              className="flex-1 rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-4 py-2.5 text-sm outline-none focus:border-[var(--accent-primary)]"
            />
            <Button type="submit" size="md">
              <Send className="h-4 w-4" />
              Ask
            </Button>
          </form>
        </GlassCard>

        {/* Suggested Prompts Sidebar */}
        <GlassCard className="lg:col-span-4 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
            <h2 className="text-base font-semibold">Suggested Queries</h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Try adding, pausing, or reclaiming a seat elsewhere and re-running any prompt to watch
            verified figures update instantly.
          </p>
          <div className="space-y-2">
            {SUGGESTED_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => runPrompt(q)}
                className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--bg-primary)]/40 p-3 text-left text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)]/40 hover:bg-[var(--accent-primary)]/10"
              >
                {q}
              </button>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}


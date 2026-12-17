import type { HealthScoreBreakdown } from '@/lib/analyticsEngine';

export function HealthScoreGauge({ health }: { health: HealthScoreBreakdown }) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (health.score / 100) * circumference;

  const strokeColor =
    health.score >= 85
      ? '#39D98A'
      : health.score >= 70
        ? '#55D6BE'
        : health.score >= 50
          ? '#FFB86B'
          : '#FF6B81';

  return (
    <div className="flex items-center gap-4">
      <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
        <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke="var(--glass-border)"
            strokeWidth="8"
          />
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
        </svg>
        <div className="absolute text-center">
          <div className="font-numeric text-xl font-bold text-[var(--text-primary)]">
            {health.score}
          </div>
          <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">/100</div>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[var(--text-primary)]">
            {health.grade}
          </span>
        </div>
        {health.factors.slice(0, 3).map((f) => (
          <div key={f.id} className="flex items-center justify-between gap-2 text-xs">
            <span className="truncate text-[var(--text-secondary)]">{f.label}</span>
            <span
              className="font-numeric shrink-0 font-semibold"
              style={{
                color:
                  f.status === 'positive'
                    ? 'var(--color-success)'
                    : f.status === 'warning'
                      ? 'var(--color-warning)'
                      : 'var(--color-danger)',
              }}
            >
              {f.impact > 0 ? `+${f.impact}` : f.impact === 0 ? 'OK' : f.impact}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}


import { Check, Moon, Palette, RotateCcw, Sparkles, Sun } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { ACCENT_PRESETS, useThemeStore } from '@/store/themeStore';
import { useWorkspaceStore } from '@/store/workspaceStore';
import type { AnimationIntensity, CurrencyCode, InterfaceDensity } from '@/types/domain';

const PLANS = [
  { name: 'Free', price: '₹0/mo', desc: 'Up to 5 subscriptions' },
  { name: 'Personal Pro', price: '₹149/mo', desc: 'Unlimited + AI + Forecast' },
  { name: 'Business Starter', price: '₹999/mo', desc: 'Org & License tracking' },
  { name: 'Business Growth', price: '₹2,999/mo', desc: 'Approvals, SSO & Audit logs' },
] as const;

export function SettingsPage() {
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const accentColor = useThemeStore((s) => s.accentColor);
  const setAccentColor = useThemeStore((s) => s.setAccentColor);
  const density = useThemeStore((s) => s.density);
  const setDensity = useThemeStore((s) => s.setDensity);
  const animationIntensity = useThemeStore((s) => s.animationIntensity);
  const setAnimationIntensity = useThemeStore((s) => s.setAnimationIntensity);
  const displayCurrency = useThemeStore((s) => s.displayCurrency);
  const setDisplayCurrency = useThemeStore((s) => s.setDisplayCurrency);
  const resetPreferences = useThemeStore((s) => s.resetPreferences);

  const session = useWorkspaceStore((s) => s.session);
  const updatePlan = useWorkspaceStore((s) => s.updatePlan);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">
            Settings &amp; Theme Studio
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Customize CSS design tokens, theme mode, motion intensity, display currency, and SaaS
            plan tier.
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={resetPreferences}>
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Defaults
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Appearance & Accent Tokens */}
        <GlassCard className="space-y-5">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-[var(--accent-primary)]" />
            <h2 className="text-base font-semibold">Theme &amp; Accent Colors</h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex items-center justify-center gap-2 rounded-2xl border p-3.5 text-sm font-semibold transition-all ${
                theme === 'dark'
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15'
                  : 'border-[var(--glass-border)] opacity-70'
              }`}
            >
              <Moon className="h-4 w-4" />
              Dark Fintech (#090B14)
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex items-center justify-center gap-2 rounded-2xl border p-3.5 text-sm font-semibold transition-all ${
                theme === 'light'
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15'
                  : 'border-[var(--glass-border)] opacity-70'
              }`}
            >
              <Sun className="h-4 w-4" />
              Warm Light (#F5F4EF)
            </button>
          </div>

          <div>
            <div className="mb-2 text-xs font-medium text-[var(--text-secondary)]">
              Accent Presets &amp; Custom Picker
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.hex}
                  type="button"
                  onClick={() => setAccentColor(preset.hex)}
                  title={preset.name}
                  className="flex items-center gap-2 rounded-xl border border-[var(--glass-border)] bg-[var(--bg-primary)]/40 px-3 py-2 text-xs font-medium"
                >
                  <span
                    className="flex h-4 w-4 items-center justify-center rounded-full"
                    style={{ backgroundColor: preset.hex }}
                  >
                    {accentColor.toUpperCase() === preset.hex.toUpperCase() && (
                      <Check className="h-3 w-3 text-[#090B14]" />
                    )}
                  </span>
                  {preset.name}
                </button>
              ))}
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--glass-border)] px-3 py-1.5 text-xs">
                <span>Custom:</span>
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-5 w-7 cursor-pointer border-0 bg-transparent"
                />
              </label>
            </div>
          </div>
        </GlassCard>

        {/* Density, Motion & Currency */}
        <GlassCard className="space-y-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--accent-secondary)]" />
            <h2 className="text-base font-semibold">Motion, Density &amp; Currency</h2>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
              Animation Intensity (Respects Reduced Motion)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['full', 'reduced', 'minimal'] as AnimationIntensity[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setAnimationIntensity(level)}
                  className={`rounded-xl border py-2 text-xs font-semibold capitalize ${
                    animationIntensity === level
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15'
                      : 'border-[var(--glass-border)] text-[var(--text-secondary)]'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
              Interface Density
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['compact', 'comfortable', 'spacious'] as InterfaceDensity[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDensity(d)}
                  className={`rounded-xl border py-2 text-xs font-semibold capitalize ${
                    density === d
                      ? 'border-[var(--accent-secondary)] bg-[var(--accent-secondary)]/15'
                      : 'border-[var(--glass-border)] text-[var(--text-secondary)]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
              Default Reporting Currency (ISO 4217)
            </label>
            <select
              value={displayCurrency}
              onChange={(e) => setDisplayCurrency(e.target.value as CurrencyCode)}
              className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--bg-secondary)] px-3.5 py-2.5 font-numeric text-sm outline-none"
            >
              <option value="INR">INR (₹) — Indian Rupee (Default)</option>
              <option value="USD">USD ($) — US Dollar</option>
              <option value="EUR">EUR (€) — Euro</option>
              <option value="GBP">GBP (£) — British Pound</option>
            </select>
          </div>
        </GlassCard>
      </div>

      {/* Subscription Plan Switcher */}
      <GlassCard>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">Workspace Subscription Plan</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Active Plan: <strong>{session.planName}</strong> · Switch tiers to preview SaaS
              entitlements.
            </p>
          </div>
          <Badge variant="accent">{session.planName}</Badge>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => updatePlan(p.name)}
              className={`rounded-2xl border p-4 text-left transition-all ${
                session.planName === p.name
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15'
                  : 'border-[var(--glass-border)] hover:border-[var(--glass-border-strong)]'
              }`}
            >
              <div className="text-sm font-semibold">{p.name}</div>
              <div className="mt-1 font-numeric text-lg font-bold text-[var(--accent-secondary)]">
                {p.price}
              </div>
              <div className="mt-1 text-xs text-[var(--text-secondary)]">{p.desc}</div>
            </button>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}


import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  KeyRound,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingDown,
  Zap,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { SubscriptionOrb } from '@/components/three/SubscriptionOrb';
import { GlassCard } from '@/components/ui/GlassCard';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { hasRemoteBackend } from '@/services/api';
import { useThemeStore } from '@/store/themeStore';
import { useWorkspaceStore } from '@/store/workspaceStore';

const FLOATING_CARDS = [
  { name: 'Netflix 4K', price: '₹649/mo', tag: 'Due in 2d', color: '#E50914', pos: 'top-4 left-2 animate-float-slow' },
  { name: 'GitHub Copilot', price: '$10/mo', tag: 'USD Auto-FX', color: '#9B8CFF', pos: 'top-10 right-0 animate-float-alt' },
  { name: 'Microsoft 365', price: '8 unused seats', tag: 'Business Alert', color: '#55D6BE', pos: 'bottom-14 left-0 animate-float-alt' },
  { name: 'Google One 2TB', price: 'Overlap Flagged', tag: 'Save ₹11,880/yr', color: '#FFB86B', pos: 'bottom-4 right-2 animate-float-slow' },
];

const PRICING_TIERS = [
  {
    name: 'Free',
    price: '₹0',
    period: 'forever',
    target: 'Individuals getting started',
    features: [
      'Up to 5 active subscriptions',
      'Basic monthly & annual overview',
      'Renewal reminders',
      'Manual subscription entry',
    ],
    cta: 'Start Free',
    env: 'PERSONAL' as const,
    highlighted: false,
  },
  {
    name: 'Personal Pro',
    price: '₹149',
    period: '/month',
    target: 'Power users & freelancers',
    features: [
      'Unlimited multi-currency subscriptions',
      'CSV statement recurring discovery',
      'Duplicate & price-hike intelligence',
      'Tool-backed AI Financial Assistant',
      'PDF, CSV & .ics calendar exports',
    ],
    cta: 'Launch Personal Pro',
    env: 'PERSONAL' as const,
    highlighted: true,
  },
  {
    name: 'Business Starter',
    price: '₹999',
    period: '/month',
    target: 'Startups & small teams',
    features: [
      'Organization & department dashboard',
      'Employee directory & role permissions',
      'SaaS license pool tracking',
      'Renewal owner assignment',
    ],
    cta: 'Try Business Starter',
    env: 'BUSINESS' as const,
    highlighted: false,
  },
  {
    name: 'Business Growth',
    price: '₹2,999',
    period: '/month',
    target: 'Scaling organizations',
    features: [
      'Unlimited departments & seat pools',
      'Dormant seat waste reclamation',
      'Contract renewal approval workflows',
      'Immutable audit logs & compliance',
    ],
    cta: 'Launch Business Growth',
    env: 'BUSINESS' as const,
    highlighted: false,
  },
] as const;

export function LandingPage() {
  const navigate = useNavigate();
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const signInDemo = useWorkspaceStore((s) => s.signInDemo);
  const demoWithBackend = useWorkspaceStore((s) => s.demoWithBackend);
  const updatePlan = useWorkspaceStore((s) => s.updatePlan);

  const launchWorkspace = async (
    env: 'PERSONAL' | 'BUSINESS',
    plan?: 'Free' | 'Personal Pro' | 'Business Starter' | 'Business Growth',
  ) => {
    if (hasRemoteBackend()) {
      try {
        await demoWithBackend(env);
        if (plan) updatePlan(plan);
        navigate(env === 'BUSINESS' ? '/app/business/dashboard' : '/app/dashboard');
        return;
      } catch {
        // Fallback if backend is sleeping or unavailable
      }
    }
    signInDemo(env);
    if (plan) updatePlan(plan);
    navigate(env === 'BUSINESS' ? '/app/business/dashboard' : '/app/dashboard');
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <div className="hero-aura pointer-events-none fixed inset-0" />

      {/* Top Navigation */}
      <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-secondary)] text-[#090B14] shadow-lg">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display text-xl font-bold">SubTrack</span>
            <span className="ml-2 hidden sm:inline-block rounded-full border border-[var(--glass-border)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
              v1 Prototype
            </span>
          </div>
        </div>

        <nav className="hidden md:flex items-center gap-7 text-sm text-[var(--text-secondary)]">
          <a href="#personal-intel" className="hover:text-[var(--text-primary)] transition-colors">
            Personal
          </a>
          <a href="#business-saas" className="hover:text-[var(--text-primary)] transition-colors">
            Business SaaS
          </a>
          <a href="#pricing" className="hover:text-[var(--text-primary)] transition-colors">
            Pricing
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-surface)] p-2.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>
            Log in
          </Button>
          <Button size="sm" onClick={() => void launchWorkspace('PERSONAL')}>
            Open Prototype
          </Button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 pt-6 pb-20 sm:px-6 lg:grid-cols-12 lg:px-8 lg:pt-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="lg:col-span-6 space-y-6"
        >
          <Badge variant="accent" className="px-3 py-1">
            <Sparkles className="h-3 w-3" />
            Personal &amp; Business Subscription Intelligence
          </Badge>

          <h1 className="font-display text-4xl font-bold leading-[1.08] sm:text-5xl lg:text-6xl">
            Know Where Your{' '}
            <span className="bg-gradient-to-r from-[var(--accent-primary)] via-[var(--accent-highlight)] to-[var(--accent-secondary)] bg-clip-text text-transparent">
              Money Goes.
            </span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
            SubTrack transforms recurring chaos into clarity. Track personal subscriptions, detect
            overlapping tools and price hikes, forecast 12-month cashflow, and eliminate unused
            SaaS seats across your entire organization.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button size="lg" onClick={() => void launchWorkspace('PERSONAL')}>
              Launch Personal Dashboard
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              size="lg"
              variant="secondary"
              onClick={() => void launchWorkspace('BUSINESS')}
            >
              <Building2 className="h-4 w-4 text-[var(--accent-secondary)]" />
              Explore Business SaaS
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[var(--glass-border)]">
            <div>
              <div className="font-numeric text-xl font-bold text-[var(--text-primary)]">₹11,880+</div>
              <div className="text-xs text-[var(--text-secondary)]">Avg Personal Savings/yr</div>
            </div>
            <div>
              <div className="font-numeric text-xl font-bold text-[var(--accent-secondary)]">15–22%</div>
              <div className="text-xs text-[var(--text-secondary)]">Unused SaaS Seats Cut</div>
            </div>
            <div>
              <div className="font-numeric text-xl font-bold text-[var(--color-success)]">100%</div>
              <div className="text-xs text-[var(--text-secondary)]">Tool-Verified AI Facts</div>
            </div>
          </div>
        </motion.div>

        {/* 3D Subscription Orb + Floating Service Cards */}
        <div className="relative lg:col-span-6 h-[380px] sm:h-[440px]">
          <div className="h-full w-full rounded-[32px] border border-[var(--glass-border)] bg-[var(--glass-surface)]/40 backdrop-blur-sm overflow-hidden">
            <SubscriptionOrb />
          </div>

          {FLOATING_CARDS.map((card) => (
            <div
              key={card.name}
              className={`glass-card hidden sm:flex items-center gap-3 px-3.5 py-2.5 absolute ${card.pos} z-20`}
            >
              <span
                className="h-3 w-3 rounded-full shrink-0"
                style={{ backgroundColor: card.color }}
              />
              <div>
                <div className="text-xs font-semibold text-[var(--text-primary)]">{card.name}</div>
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="font-numeric text-[var(--accent-secondary)]">{card.price}</span>
                  <span className="text-[var(--text-muted)]">· {card.tag}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Dual Environment Capabilities */}
      <section
        id="personal-intel"
        className="relative z-10 mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
      >
        <div className="mb-10 max-w-2xl">
          <Badge variant="teal">Two Purpose-Built Environments</Badge>
          <h2 className="mt-3 font-display text-3xl font-bold">
            Built for Individuals. Engineered for Enterprise Finance.
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <GlassCard interactive>
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
              <TrendingDown className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-semibold">Duplicate &amp; Price Hike Radar</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Context-aware overlap detection spots redundant cloud storage or streaming tiers,
              while historical invoice checks surface silent 15–20% vendor price hikes.
            </p>
          </GlassCard>

          <GlassCard interactive>
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-secondary)]/15 text-[var(--accent-secondary)]">
              <CalendarDays className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-semibold">Smart Calendar &amp; 12-Mo Forecast</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              See daily, weekly, and monthly renewals with trial expiration countdowns, CSV
              statement discovery, and one-click `.ics` calendar exports.
            </p>
          </GlassCard>

          <GlassCard interactive id="business-saas">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--color-success)]/15 text-[var(--color-success)]">
              <KeyRound className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-semibold">Business SaaS &amp; Seat Governance</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Reclaim unused Microsoft 365, Slack, Figma, and GitHub seats ethically via authorized
              SSO sync, enforce contract renewal approvals, and log every change.
            </p>
          </GlassCard>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <GlassCard className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold">Tool-Backed AI Financial Assistant</h3>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Ask natural questions about monthly burn, top costs, or unused seats. Every answer
                cites exact deterministic backend tools—never invented numbers.
              </p>
            </div>
          </GlassCard>

          <GlassCard className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-warning)]/15 text-[var(--color-warning)]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold">Zero Credential Scraping &amp; Strict Tenant Isolation</h3>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Never stores bank passwords or raw card numbers. Multi-tenant organization endpoints
                enforce server-side RBAC and immutable audit logs.
              </p>
            </div>
          </GlassCard>
        </div>
      </section>

      {/* Pricing Section */}
      <section
        id="pricing"
        className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="mb-10 text-center">
          <Badge variant="accent">Transparent SaaS Pricing</Badge>
          <h2 className="mt-3 font-display text-3xl font-bold sm:text-4xl">
            Start Free. Scale Across Every Team.
          </h2>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Proposed INR launch tiers with full multi-currency support across Personal and Business plans.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PRICING_TIERS.map((tier) => (
            <GlassCard
              key={tier.name}
              className={`flex flex-col justify-between ${
                tier.highlighted ? 'accent-ring' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">{tier.name}</span>
                  {tier.highlighted && <Badge variant="accent">Most Popular</Badge>}
                </div>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="font-numeric text-3xl font-bold text-[var(--text-primary)]">
                    {tier.price}
                  </span>
                  <span className="text-xs text-[var(--text-secondary)]">{tier.period}</span>
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{tier.target}</p>

                <ul className="mt-5 space-y-2.5 border-t border-[var(--glass-border)] pt-4">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-xs text-[var(--text-secondary)]">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-success)]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Button
                className="mt-6 w-full"
                variant={tier.highlighted ? 'primary' : 'secondary'}
                onClick={() => void launchWorkspace(tier.env, tier.name)}
              >
                <Zap className="h-3.5 w-3.5" />
                {tier.cta}
              </Button>
            </GlassCard>
          ))}
        </div>
      </section>

      <footer className="relative z-10 border-t border-[var(--glass-border)] px-4 py-8 text-center text-xs text-[var(--text-secondary)]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 sm:flex-row">
          <span>
            SubTrack — Know Where Your Money Goes · React + Java 21 Spring Boot + PostgreSQL
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/about" className="hover:text-[var(--text-primary)]">About</Link>
            <Link to="/privacy" className="hover:text-[var(--text-primary)]">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-[var(--text-primary)]">Terms</Link>
            <Link to="/help" className="hover:text-[var(--text-primary)]">Help Center</Link>
            <Link to="/contact" className="hover:text-[var(--text-primary)]">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}


import { Link } from 'react-router-dom';
import { Activity, ArrowLeft, HelpCircle, Lock, Mail, ShieldCheck } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import { Badge } from '@/components/ui/Badge';

type InfoSection = 'about' | 'contact' | 'privacy' | 'terms' | 'help';

const CONTENT: Record<
  InfoSection,
  { badge: string; title: string; subtitle: string; blocks: Array<{ heading: string; body: string }> }
> = {
  about: {
    badge: 'Company & Vision',
    title: 'About SubTrack',
    subtitle: 'Built to give individuals and modern teams complete clarity over recurring expenses.',
    blocks: [
      {
        heading: 'Our Mission',
        body: 'SubTrack replaces fragmented spreadsheets with a unified subscription and SaaS intelligence layer—answering where your money goes, what overlaps, and what can be saved annually.',
      },
      {
        heading: 'Architecture & Accuracy',
        body: 'Powered by Java 21, Spring Boot, PostgreSQL, and React + TypeScript, all financial calculations use fixed-precision BigDecimal arithmetic and ISO 4217 multi-currency rules.',
      },
    ],
  },
  privacy: {
    badge: 'Data & Security',
    title: 'Privacy Policy',
    subtitle: 'Zero credential scraping, strict multi-tenant isolation, and transparent financial handling.',
    blocks: [
      {
        heading: 'Financial Data Boundaries',
        body: 'SubTrack never requests or stores bank login passwords, UPI PINs, or full payment card numbers/CVVs. Bank CSV imports are parsed strictly for transaction date, merchant label, amount, and currency.',
      },
      {
        heading: 'Ethical Business Tracking',
        body: 'Employee license activity relies exclusively on authorized SSO/SCIM timestamps or administrator-provided data—never background keylogging or covert device surveillance.',
      },
      {
        heading: 'Organization Isolation',
        body: 'Business SaaS records are isolated by organization_id and validated server-side against authenticated membership and RBAC permissions.',
      },
    ],
  },
  terms: {
    badge: 'Legal',
    title: 'Terms of Service',
    subtitle: 'Fair terms for individual and business SubTrack workspaces.',
    blocks: [
      {
        heading: 'Account & Plan Entitlements',
        body: 'Free, Personal Pro, Business Starter, and Business Growth tiers govern workspace limits and advanced intelligence features. Users retain ownership of exported CSV, JSON, and .ics calendar records.',
      },
      {
        heading: 'Analytics Disclaimer',
        body: 'Forecasts, savings estimates, and AI assistant answers reflect user-supplied records and verified historical price changes, and should not be construed as regulated tax or legal advice.',
      },
    ],
  },
  contact: {
    badge: 'Support',
    title: 'Contact Us',
    subtitle: 'Questions about Personal Pro, Business SaaS onboarding, or security disclosures?',
    blocks: [
      {
        heading: 'Support & Partnerships',
        body: 'Reach our team at support@subtrack.io or enterprise@subtrack.io. Business Growth accounts receive dedicated onboarding assistance for SSO/SCIM license imports.',
      },
    ],
  },
  help: {
    badge: 'Help Center',
    title: 'SubTrack Help Center',
    subtitle: 'Quick answers for getting the most out of SubTrack.',
    blocks: [
      {
        heading: 'How is the Subscription Health Score calculated?',
        body: 'Your 0–100 score starts from a clean baseline and evaluates overlapping capabilities, verified vendor price hikes, trials renewing within 7 days, and advance renewal reminder coverage.',
      },
      {
        heading: 'How do I connect my external calendar?',
        body: 'Visit Smart Renewal Calendar and click Export .ICS to download an RFC 5545 calendar file compatible with Google Calendar, Apple Calendar, and Outlook.',
      },
    ],
  },
};

export function InfoPage({ section }: { section: InfoSection }) {
  const data = CONTENT[section];

  return (
    <div className="relative min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] px-4 py-10 sm:px-6 lg:px-8">
      <div className="hero-aura pointer-events-none fixed inset-0" />
      <div className="relative z-10 mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to SubTrack
          </Link>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[var(--accent-primary)]" />
            <span className="font-display text-base font-bold">SubTrack</span>
          </div>
        </div>

        <GlassCard padding="lg" className="space-y-6">
          <div>
            <Badge variant="accent">{data.badge}</Badge>
            <h1 className="mt-3 font-display text-3xl font-bold">{data.title}</h1>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">{data.subtitle}</p>
          </div>

          <div className="space-y-4 border-t border-[var(--glass-border)] pt-5">
            {data.blocks.map((b) => (
              <div
                key={b.heading}
                className="rounded-2xl border border-[var(--glass-border)] bg-[var(--bg-primary)]/40 p-4"
              >
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  {section === 'privacy' ? (
                    <Lock className="h-4 w-4 text-[var(--accent-secondary)]" />
                  ) : section === 'contact' ? (
                    <Mail className="h-4 w-4 text-[var(--accent-primary)]" />
                  ) : section === 'help' ? (
                    <HelpCircle className="h-4 w-4 text-[var(--accent-primary)]" />
                  ) : (
                    <ShieldCheck className="h-4 w-4 text-[var(--accent-secondary)]" />
                  )}
                  {b.heading}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {b.body}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-4 border-t border-[var(--glass-border)] pt-4 text-xs text-[var(--text-secondary)]">
            <Link to="/about" className="hover:text-[var(--text-primary)]">About</Link>
            <Link to="/privacy" className="hover:text-[var(--text-primary)]">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-[var(--text-primary)]">Terms of Service</Link>
            <Link to="/help" className="hover:text-[var(--text-primary)]">Help Center</Link>
            <Link to="/contact" className="hover:text-[var(--text-primary)]">Contact</Link>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}


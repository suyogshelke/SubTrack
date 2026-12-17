import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileBarChart2,
  FileCheck2,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useThemeStore, CURRENCY_SELECTOR_LIST } from './navHelpers';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { Badge } from '@/components/ui/Badge';
import { NeonRealtimeBadge } from '@/components/realtime/NeonRealtimeBadge';
import { FloatingRoboChat } from '@/components/ai/FloatingRoboChat';
import { cn } from '@/lib/utils';
import type { CurrencyCode, WorkspaceEnvironment } from '@/types/domain';

interface NavItem {
  label: string;
  to: string;
  icon: ReactNode;
  badge?: string;
}

const PERSONAL_NAV: NavItem[] = [
  { label: 'Overview', to: '/app/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: 'Subscriptions', to: '/app/subscriptions', icon: <CreditCard className="h-4 w-4" /> },
  { label: 'Renewal Calendar', to: '/app/calendar', icon: <CalendarDays className="h-4 w-4" /> },
  { label: 'Spending Intelligence', to: '/app/analytics', icon: <BarChart3 className="h-4 w-4" /> },
  { label: 'AI Assistant', to: '/app/assistant', icon: <Sparkles className="h-4 w-4" />, badge: 'AI' },
  { label: 'Reports', to: '/app/reports', icon: <FileBarChart2 className="h-4 w-4" /> },
  { label: 'Settings & Theme', to: '/app/settings', icon: <Settings className="h-4 w-4" /> },
];

const BUSINESS_NAV: NavItem[] = [
  { label: 'Org Dashboard', to: '/app/business/dashboard', icon: <Building2 className="h-4 w-4" /> },
  { label: 'SaaS Licenses', to: '/app/business/licenses', icon: <KeyRound className="h-4 w-4" /> },
  { label: 'Employees & Depts', to: '/app/business/employees', icon: <Users className="h-4 w-4" /> },
  { label: 'Vendors & Renewals', to: '/app/business/vendors', icon: <FileCheck2 className="h-4 w-4" /> },
  { label: 'Audit Logs', to: '/app/business/audit', icon: <ShieldCheck className="h-4 w-4" /> },
  { label: 'AI Assistant', to: '/app/assistant', icon: <Sparkles className="h-4 w-4" />, badge: 'AI' },
  { label: 'Reports', to: '/app/reports', icon: <FileBarChart2 className="h-4 w-4" /> },
  { label: 'Settings & Theme', to: '/app/settings', icon: <Settings className="h-4 w-4" /> },
];

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const environment = useWorkspaceStore((s) => s.environment);
  const setEnvironment = useWorkspaceStore((s) => s.setEnvironment);
  const session = useWorkspaceStore((s) => s.session);
  const signOut = useWorkspaceStore((s) => s.signOut);
  const notifications = useWorkspaceStore((s) => s.notifications);
  const markNotificationRead = useWorkspaceStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useWorkspaceStore((s) => s.markAllNotificationsRead);

  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const sidebarCollapsed = useThemeStore((s) => s.sidebarCollapsed);
  const setSidebarCollapsed = useThemeStore((s) => s.setSidebarCollapsed);
  const displayCurrency = useThemeStore((s) => s.displayCurrency);
  const setDisplayCurrency = useThemeStore((s) => s.setDisplayCurrency);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const navItems = environment === 'BUSINESS' ? BUSINESS_NAV : PERSONAL_NAV;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const switchEnvironment = (nextEnv: WorkspaceEnvironment) => {
    setEnvironment(nextEnv);
    navigate(nextEnv === 'BUSINESS' ? '/app/business/dashboard' : '/app/dashboard');
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {/* Subtle Ambient Aura */}
      <div className="hero-aura pointer-events-none fixed inset-0 opacity-65" />

      <div className="relative flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside
          className={cn(
            'no-print hidden lg:flex flex-col border-r border-[var(--glass-border)] bg-[var(--bg-secondary)]/80 backdrop-blur-xl transition-all duration-200 sticky top-0 h-screen z-30',
            sidebarCollapsed ? 'w-20' : 'w-68',
          )}
          style={{ width: sidebarCollapsed ? 80 : 268 }}
        >
          <div className="flex items-center justify-between px-4 py-5 border-b border-[var(--glass-border)]">
            <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-secondary)] text-[#090B14] shadow-md">
                <Activity className="h-5 w-5" />
              </div>
              {!sidebarCollapsed && (
                <div>
                  <div className="font-display text-lg font-bold leading-none">SubTrack</div>
                  <div className="text-[10px] text-[var(--text-secondary)]">
                    Spend Intelligence
                  </div>
                </div>
              )}
            </Link>
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              aria-label="Toggle sidebar width"
              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--glass-surface)] hover:text-[var(--text-primary)]"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Environment Switcher */}
          {!sidebarCollapsed && (
            <div className="px-3 pt-4">
              <div className="grid grid-cols-2 rounded-2xl border border-[var(--glass-border)] bg-[var(--bg-primary)]/70 p-1">
                <button
                  type="button"
                  onClick={() => switchEnvironment('PERSONAL')}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all',
                    environment === 'PERSONAL'
                      ? 'bg-[var(--accent-primary)] text-[#090B14] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                  )}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Personal
                </button>
                <button
                  type="button"
                  onClick={() => switchEnvironment('BUSINESS')}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all',
                    environment === 'BUSINESS'
                      ? 'bg-[var(--accent-secondary)] text-[#090B14] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                  )}
                >
                  <Building2 className="h-3.5 w-3.5" />
                  Business
                </button>
              </div>
            </div>
          )}

          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                    isActive
                      ? 'bg-[var(--accent-primary)]/15 text-[var(--text-primary)] border border-[var(--accent-primary)]/30 shadow-sm'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--glass-surface)] hover:text-[var(--text-primary)] border border-transparent',
                  )
                }
              >
                <span className="flex items-center gap-3">
                  <span className="text-[var(--accent-primary)]">{item.icon}</span>
                  {!sidebarCollapsed && <span>{item.label}</span>}
                </span>
                {!sidebarCollapsed && item.badge && (
                  <Badge variant="accent">{item.badge}</Badge>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Footer Profile Card */}
          <div className="border-t border-[var(--glass-border)] p-3">
            {!sidebarCollapsed ? (
              <div className="flex items-center justify-between rounded-2xl bg-[var(--glass-surface)] p-3">
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                    {environment === 'BUSINESS' ? session.organizationName : session.userName}
                  </div>
                  <div className="truncate text-[11px] text-[var(--text-secondary)]">
                    {session.planName} Tier
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    signOut();
                    navigate('/login');
                  }}
                  title="Sign out"
                  aria-label="Sign out"
                  className="rounded-xl p-1.5 text-[var(--text-secondary)] hover:bg-[var(--glass-surface-hover)] hover:text-[var(--color-danger)]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  signOut();
                  navigate('/login');
                }}
                aria-label="Sign out"
                className="flex w-full justify-center rounded-xl p-2 text-[var(--text-secondary)] hover:bg-[var(--glass-surface)]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header */}
          <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[var(--glass-border)] bg-[var(--bg-primary)]/80 px-4 py-3.5 backdrop-blur-xl sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-xl border border-[var(--glass-border)] p-2 text-[var(--text-primary)] lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-2">
                <Badge variant={environment === 'BUSINESS' ? 'teal' : 'accent'}>
                  {environment === 'BUSINESS' ? 'Business SaaS' : 'Personal'}
                </Badge>
                <span className="hidden sm:inline text-xs text-[var(--text-secondary)]">
                  {environment === 'BUSINESS'
                    ? `${session.organizationName} · Role: ${session.organizationRole}`
                    : `${session.userName} · ${session.planName}`}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <NeonRealtimeBadge />
              {/* Quick Environment Toggle on Mobile/Header */}
              <button
                type="button"
                onClick={() =>
                  switchEnvironment(environment === 'PERSONAL' ? 'BUSINESS' : 'PERSONAL')
                }
                className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)]"
              >
                {environment === 'PERSONAL' ? (
                  <>
                    <Building2 className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                    Switch to Business SaaS
                  </>
                ) : (
                  <>
                    <UserCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    Switch to Personal
                  </>
                )}
              </button>

              {/* Currency Lens Selector */}
              <select
                aria-label="Display currency"
                value={displayCurrency}
                onChange={(e) => setDisplayCurrency(e.target.value as CurrencyCode)}
                className="rounded-xl border border-[var(--glass-border)] bg-[var(--bg-secondary)] px-2.5 py-1.5 font-numeric text-xs font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
              >
                {CURRENCY_SELECTOR_LIST.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle dark or light theme"
                className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-surface)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              {/* Notifications Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Toggle notifications"
                  className="relative rounded-xl border border-[var(--glass-border)] bg-[var(--glass-surface)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--color-danger)] text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-[var(--glass-border-strong)] bg-[var(--bg-secondary)] p-4 shadow-2xl z-40">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-sm font-semibold">Alerts & Reminders</span>
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-xs text-[var(--accent-primary)] hover:underline"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="max-h-80 space-y-2 overflow-y-auto">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => markNotificationRead(n.id)}
                          className={cn(
                            'w-full rounded-xl border p-3 text-left transition-colors',
                            n.read
                              ? 'border-[var(--glass-border)] bg-transparent opacity-70'
                              : 'border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/10',
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--text-primary)]">
                              {n.title}
                            </span>
                            <Badge variant={n.scope === 'BUSINESS' ? 'teal' : 'accent'}>
                              {n.scope}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">{n.message}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main View Container */}
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
        </div>
      </div>

      <FloatingRoboChat />

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-72 flex-col bg-[var(--bg-secondary)] p-4 border-r border-[var(--glass-border)]">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--glass-border)]">
              <span className="font-display text-lg font-bold">SubTrack</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-[var(--text-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-[var(--glass-border)] p-1">
              <button
                type="button"
                onClick={() => {
                  switchEnvironment('PERSONAL');
                  setMobileMenuOpen(false);
                }}
                className={cn(
                  'rounded-lg py-1.5 text-xs font-semibold',
                  environment === 'PERSONAL'
                    ? 'bg-[var(--accent-primary)] text-[#090B14]'
                    : 'text-[var(--text-secondary)]',
                )}
              >
                Personal
              </button>
              <button
                type="button"
                onClick={() => {
                  switchEnvironment('BUSINESS');
                  setMobileMenuOpen(false);
                }}
                className={cn(
                  'rounded-lg py-1.5 text-xs font-semibold',
                  environment === 'BUSINESS'
                    ? 'bg-[var(--accent-secondary)] text-[#090B14]'
                    : 'text-[var(--text-secondary)]',
                )}
              >
                Business
              </button>
            </div>
            <nav className="mt-4 space-y-1 flex-1 overflow-y-auto">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium',
                      isActive
                        ? 'bg-[var(--accent-primary)]/15 text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)]',
                    )
                  }
                >
                  <span className="text-[var(--accent-primary)]">{item.icon}</span>
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}


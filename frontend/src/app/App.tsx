import { Suspense, lazy, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/AppShell';
import { ToastViewport } from '@/components/ui/ToastViewport';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { ErrorBoundary } from './ErrorBoundary';

const LandingPage = lazy(() =>
  import('@/features/landing/LandingPage').then((m) => ({ default: m.LandingPage })),
);
const AuthPage = lazy(() =>
  import('@/features/auth/AuthPage').then((m) => ({ default: m.AuthPage })),
);
const PersonalDashboardPage = lazy(() =>
  import('@/features/dashboard/PersonalDashboardPage').then((m) => ({
    default: m.PersonalDashboardPage,
  })),
);
const SubscriptionsPage = lazy(() =>
  import('@/features/subscriptions/SubscriptionsPage').then((m) => ({
    default: m.SubscriptionsPage,
  })),
);
const CalendarPage = lazy(() =>
  import('@/features/calendar/CalendarPage').then((m) => ({ default: m.CalendarPage })),
);
const AnalyticsPage = lazy(() =>
  import('@/features/analytics/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
);
const AiAssistantPage = lazy(() =>
  import('@/features/ai-assistant/AiAssistantPage').then((m) => ({
    default: m.AiAssistantPage,
  })),
);
const ReportsPage = lazy(() =>
  import('@/features/reports/ReportsPage').then((m) => ({ default: m.ReportsPage })),
);
const BusinessDashboardPage = lazy(() =>
  import('@/features/business/BusinessDashboardPage').then((m) => ({
    default: m.BusinessDashboardPage,
  })),
);
const LicensesPage = lazy(() =>
  import('@/features/business/LicensesPage').then((m) => ({ default: m.LicensesPage })),
);
const EmployeesPage = lazy(() =>
  import('@/features/business/EmployeesPage').then((m) => ({ default: m.EmployeesPage })),
);
const VendorsPage = lazy(() =>
  import('@/features/business/VendorsPage').then((m) => ({ default: m.VendorsPage })),
);
const AuditLogsPage = lazy(() =>
  import('@/features/business/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })),
);
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const InfoPage = lazy(() =>
  import('@/features/legal/InfoPages').then((m) => ({ default: m.InfoPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

function RouteLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="glass-card px-6 py-4 text-xs text-[var(--text-secondary)]">
        Loading SubTrack module...
      </div>
    </div>
  );
}

function ProtectedLayout() {
  const authenticated = useWorkspaceStore((s) => s.session.authenticated);
  if (!authenticated) {
    return <Navigate to="/login" replace />;
  }
  return (
    <AppShell>
      <Suspense fallback={<RouteLoader />}>
        <Outlet />
      </Suspense>
    </AppShell>
  );
}

function PublicSuspense({ children }: { children: ReactNode }) {
  return <Suspense fallback={<RouteLoader />}>{children}</Suspense>;
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Routes>
            <Route
              path="/"
              element={
                <PublicSuspense>
                  <LandingPage />
                </PublicSuspense>
              }
            />
            <Route
              path="/login"
              element={
                <PublicSuspense>
                  <AuthPage initialMode="login" />
                </PublicSuspense>
              }
            />
            <Route
              path="/signup"
              element={
                <PublicSuspense>
                  <AuthPage initialMode="signup" />
                </PublicSuspense>
              }
            />
            <Route
              path="/forgot-password"
              element={
                <PublicSuspense>
                  <AuthPage initialMode="forgot" />
                </PublicSuspense>
              }
            />
            <Route path="/about" element={<PublicSuspense><InfoPage section="about" /></PublicSuspense>} />
            <Route path="/privacy" element={<PublicSuspense><InfoPage section="privacy" /></PublicSuspense>} />
            <Route path="/terms" element={<PublicSuspense><InfoPage section="terms" /></PublicSuspense>} />
            <Route path="/help" element={<PublicSuspense><InfoPage section="help" /></PublicSuspense>} />
            <Route path="/contact" element={<PublicSuspense><InfoPage section="contact" /></PublicSuspense>} />

            <Route path="/app" element={<ProtectedLayout />}>
              <Route index element={<Navigate to="/app/dashboard" replace />} />
              <Route path="dashboard" element={<PersonalDashboardPage />} />
              <Route path="subscriptions" element={<SubscriptionsPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="assistant" element={<AiAssistantPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="settings" element={<SettingsPage />} />

              <Route path="business/dashboard" element={<BusinessDashboardPage />} />
              <Route path="business/licenses" element={<LicensesPage />} />
              <Route path="business/employees" element={<EmployeesPage />} />
              <Route path="business/vendors" element={<VendorsPage />} />
              <Route path="business/audit" element={<AuditLogsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <ToastViewport />
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;


import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AiAssistantPage } from '@/features/ai-assistant/AiAssistantPage';
import { AnalyticsPage } from '@/features/analytics/AnalyticsPage';
import { AuthPage } from '@/features/auth/AuthPage';
import { AuditLogsPage } from '@/features/business/AuditLogsPage';
import { BusinessDashboardPage } from '@/features/business/BusinessDashboardPage';
import { EmployeesPage } from '@/features/business/EmployeesPage';
import { LicensesPage } from '@/features/business/LicensesPage';
import { VendorsPage } from '@/features/business/VendorsPage';
import { CalendarPage } from '@/features/calendar/CalendarPage';
import { PersonalDashboardPage } from '@/features/dashboard/PersonalDashboardPage';
import { LandingPage } from '@/features/landing/LandingPage';
import { InfoPage } from '@/features/legal/InfoPages';
import { ReportsPage } from '@/features/reports/ReportsPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { SubscriptionsPage } from '@/features/subscriptions/SubscriptionsPage';

describe('SubTrack All Prototype Screens', () => {
  it('renders Landing Page hero and SaaS pricing tiers', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );
    expect(screen.getAllByText(/Know Where Your/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Personal Pro/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Business Growth/i).length).toBeGreaterThan(0);
  });

  it('renders legal and help center pages', () => {
    const { unmount } = render(
      <MemoryRouter>
        <InfoPage section="privacy" />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: /Privacy Policy/i })).toBeInTheDocument();
    unmount();
  });

  it('renders Authentication page in login and signup modes', () => {
    render(
      <MemoryRouter>
        <AuthPage initialMode="login" />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Sign in to SubTrack/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Create an account/i }));
    expect(screen.getByText(/Create your SubTrack account/i)).toBeInTheDocument();
  });

  it('renders Personal Dashboard, Subscriptions, Calendar, Analytics, Reports, and Settings', () => {
    const pages = [
      { el: <PersonalDashboardPage />, match: /Personal Overview/i },
      { el: <SubscriptionsPage />, match: /Subscriptions & Payments/i },
      { el: <CalendarPage />, match: /Smart Renewal Calendar/i },
      { el: <AnalyticsPage />, match: /Spending Intelligence/i },
      { el: <ReportsPage />, match: /Reports & Exports/i },
      { el: <SettingsPage />, match: /Settings & Theme Studio/i },
    ];

    for (const p of pages) {
      const { unmount } = render(<MemoryRouter>{p.el}</MemoryRouter>);
      expect(screen.getByText(p.match)).toBeInTheDocument();
      unmount();
    }
  });

  it('allows interactive AI Financial Assistant query over live store state', () => {
    render(
      <MemoryRouter>
        <AiAssistantPage />
      </MemoryRouter>,
    );
    fireEvent.click(
      screen.getAllByRole('button', {
        name: /How much did I spend on subscriptions this month\?/i,
      })[0],
    );
    expect(screen.getAllByText(/get_spending_summary/i).length).toBeGreaterThan(0);
  });

  it('renders all Business SaaS management screens', () => {
    const pages = [
      { el: <BusinessDashboardPage />, match: /Acme Fintech Pvt Ltd/i },
      { el: <LicensesPage />, match: /SaaS License Management/i },
      { el: <EmployeesPage />, match: /Employees & Departments/i },
      { el: <VendorsPage />, match: /Vendors, Contracts & Renewals/i },
      { el: <AuditLogsPage />, match: /Organization Audit Logs/i },
    ];

    for (const p of pages) {
      const { unmount } = render(<MemoryRouter>{p.el}</MemoryRouter>);
      expect(screen.getByText(p.match)).toBeInTheDocument();
      unmount();
    }
  });
});

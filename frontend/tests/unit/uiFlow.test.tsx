import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '@/services/api';
import { FloatingRoboChat } from '@/components/ai/FloatingRoboChat';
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
import { isMissingEndpointError, useWorkspaceStore } from '@/store/workspaceStore';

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

  it('opens Floating Robo AI chat and handles dashboard commands', async () => {
    render(
      <MemoryRouter>
        <FloatingRoboChat />
      </MemoryRouter>,
    );

    const launcher = screen.getByRole('button', { name: /Open SubTrack Robo AI/i });
    fireEvent.click(launcher);
    expect(screen.getByRole('dialog', { name: /SubTrack Robo AI Assistant/i })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /^Show analysis$/i })[0]);
    await waitFor(() => {
      expect(screen.getAllByText(/Spending Intelligence/i).length).toBeGreaterThan(0);
    });

    const input = screen.getByPlaceholderText(/Ask "analysis"/i);
    fireEvent.change(input, { target: { value: 'my subscriptions' } });
    fireEvent.click(screen.getByRole('button', { name: /Send command to SubTrack Robo/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/Subscriptions & Payments/i).length).toBeGreaterThan(0);
    });
  });

  it('never fabricates unlinked mobile subscriptions and accurately extracts and links scanned Jio/Google/Canva receipts', async () => {
    const initialSubCount = useWorkspaceStore.getState().subscriptions.length;

    const { unmount } = render(
      <MemoryRouter>
        <PersonalDashboardPage />
      </MemoryRouter>,
    );

    // 1. Unlinked mobile returns 0 (never fake Spotify or YouTube!)
    const searchInput = screen.getByRole('textbox', {
      name: /Search subscriptions by email ID or mobile number/i,
    });
    fireEvent.change(searchInput, { target: { value: '8275853597' } });
    fireEvent.click(screen.getByRole('button', { name: /^Search Subscriptions$/i }));

    await waitFor(() => {
      expect(screen.getByText(/0 verified active subscription\(s\) for/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Spotify Premium Individual/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/YouTube Premium/i)).not.toBeInTheDocument();

    // 2. Scan real Jio ₹399 + JioHotstar SMS -> extracts ONLY JioHotstar and adds linked to mobile
    fireEvent.click(screen.getByRole('button', { name: /Scan Receipt \/ SMS \/ CSV/i }));
    const scanBox = screen.getByRole('textbox', {
      name: /Paste receipt SMS or email text to scan/i,
    });
    fireEvent.change(scanBox, {
      target: { value: 'Claimed JioHotstar on Jio recharge 399; Google One 130 monthly; Canva Pro 499 monthly' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Extract Active Subscriptions$/i }));

    await waitFor(() => {
      expect(screen.getByText(/Extracted 3 subscription\(s\) from your input/i)).toBeInTheDocument();
    });

    const addButtons = screen.getAllByRole('button', { name: /^Add to My Subscriptions$/i });
    expect(addButtons.length).toBe(3);
    fireEvent.click(addButtons[0]);

    await waitFor(() => {
      expect(useWorkspaceStore.getState().subscriptions.length).toBe(initialSubCount + 1);
    });

    // 3. Switching back to Search now finds the newly linked subscription for 8275853597
    fireEvent.click(screen.getByRole('button', { name: /^Search by Email \/ Mobile$/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Search Subscriptions$/i }));

    await waitFor(() => {
      expect(screen.getByText(/1 verified active subscription\(s\) for/i)).toBeInTheDocument();
    });
    unmount();

    // 4. Business dashboard searches teammate email from org directory and finds assigned real licenses
    const bizRender = render(
      <MemoryRouter>
        <BusinessDashboardPage />
      </MemoryRouter>,
    );
    const memberEmail = useWorkspaceStore.getState().members[0]?.email ?? 'aarav@acmefintech.in';
    const bizInput = screen.getByRole('textbox', {
      name: /Search subscriptions by email ID or mobile number/i,
    });
    fireEvent.change(bizInput, { target: { value: memberEmail } });
    fireEvent.click(screen.getByRole('button', { name: /^Search Subscriptions$/i }));

    await waitFor(() => {
      expect(screen.getAllByText(new RegExp(memberEmail, 'i')).length).toBeGreaterThan(0);
    });
    bizRender.unmount();
  });

  it('classifies legacy backend 500/404 responses for discovery fallback without masking validation errors', () => {
    expect(
      isMissingEndpointError(new ApiRequestError('An unexpected error occurred', 500, 'INTERNAL_ERROR')),
    ).toBe(true);
    expect(
      isMissingEndpointError(new ApiRequestError('Endpoint not found', 404, 'NOT_FOUND')),
    ).toBe(true);
    expect(
      isMissingEndpointError(new ApiRequestError('Enter a valid email address', 400, 'INVALID_EMAIL')),
    ).toBe(false);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

import { create } from 'zustand';
import {
  REFERENCE_DATE,
  SEED_AI_MESSAGES,
  SEED_ASSIGNMENTS,
  SEED_AUDIT_LOGS,
  SEED_CATEGORIES,
  SEED_CONTRACTS,
  SEED_DEPARTMENTS,
  SEED_LICENSES,
  SEED_MEMBERS,
  SEED_NOTIFICATIONS,
  SEED_PAYMENTS,
  SEED_SUBSCRIPTIONS,
} from '@/data/seedData';
import { executeAiQuery } from '@/lib/aiAssistantEngine';
import {
  normalizeMobileOrNull,
  scanTextLocal,
  searchLocalDiscovery,
} from '@/lib/discoveryEngine';
import { ApiRequestError, getStoredTokens, hasRemoteBackend } from '@/services/api';
import {
  apiAskAi,
  apiAssignSeat,
  apiCreateLicensePool,
  apiCreateOrganization,
  apiCreateSubscription,
  apiDeleteSubscription,
  apiDemoLogin,
  apiGetAuditLogs,
  apiGetCategories,
  apiGetContracts,
  apiGetDepartments,
  apiGetLicenseAssignments,
  apiGetLicenses,
  apiGetMembers,
  apiGetNotifications,
  apiGetOrganizations,
  apiGetPayments,
  apiGetSubscriptions,
  apiImportBatchSubscriptions,
  apiImportDiscoveredSubscriptions,
  apiInviteMember,
  apiLogin,
  apiLogout,
  apiMarkAllNotificationsRead,
  apiMarkNotificationRead,
  apiPatchSubscriptionAction,
  apiRegister,
  apiScanDiscoveryText,
  apiSearchDiscovery,
  apiUnassignSeat,
  apiUpdateContractApproval,
  apiUpdateSubscription,
  type AuthResponsePayload,
} from '@/services/subtrackApi';
import type {
  AiChatMessage,
  AppNotification,
  AuditLogEntry,
  BusinessLicense,
  CategoryMeta,
  ContractApprovalStatus,
  CurrencyCode,
  Department,
  DiscoveredSubscriptionItem,
  DiscoveryImportResponse,
  DiscoverySearchResponse,
  LicenseAssignment,
  OrganizationMember,
  OrgRole,
  PaymentRecord,
  ScanTextResponse,
  Subscription,
  SubscriptionStatus,
  VendorContract,
  WorkspaceEnvironment,
} from '@/types/domain';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'warning' | 'danger' | 'info';
}

export interface AuthSession {
  authenticated: boolean;
  userName: string;
  userEmail: string;
  userPhone?: string | null;
  planName: 'Free' | 'Personal Pro' | 'Business Starter' | 'Business Growth';
  organizationId: string | null;
  organizationName: string;
  organizationRole: OrgRole;
  backendMode: boolean;
}

interface WorkspaceState {
  referenceDate: string;
  environment: WorkspaceEnvironment;
  session: AuthSession;
  categories: CategoryMeta[];
  subscriptions: Subscription[];
  payments: PaymentRecord[];
  notifications: AppNotification[];
  departments: Department[];
  members: OrganizationMember[];
  licenses: BusinessLicense[];
  assignments: LicenseAssignment[];
  contracts: VendorContract[];
  auditLogs: AuditLogEntry[];
  aiMessages: AiChatMessage[];
  toasts: ToastMessage[];

  setEnvironment: (env: WorkspaceEnvironment) => void;
  signInDemo: (env: WorkspaceEnvironment, userName?: string, email?: string) => void;
  loginWithBackend: (email: string, password: string) => Promise<void>;
  registerWithBackend: (payload: {
    fullName: string;
    email: string;
    password: string;
    accountType: 'PERSONAL' | 'BUSINESS';
    organizationName?: string;
    phoneNumber?: string;
  }) => Promise<void>;
  demoWithBackend: (env: WorkspaceEnvironment) => Promise<void>;
  hydrateFromBackend: () => Promise<void>;
  signOut: () => void;
  updatePlan: (planName: AuthSession['planName']) => void;

  addSubscription: (
    payload: Omit<Subscription, 'id' | 'logoColor' | 'logoBadge' | 'createdAt' | 'updatedAt'>,
  ) => void;
  updateSubscription: (id: string, patch: Partial<Subscription>) => void;
  setSubscriptionStatus: (id: string, status: SubscriptionStatus) => void;
  deleteSubscription: (id: string) => void;
  importDiscoveredSubscriptions: (
    items: Array<Omit<Subscription, 'id' | 'logoColor' | 'logoBadge' | 'createdAt' | 'updatedAt'>>,
  ) => void;
  searchDiscovery: (
    query: string,
    scope?: 'PERSONAL' | 'BUSINESS',
  ) => Promise<DiscoverySearchResponse>;
  scanDiscoveryText: (
    text: string,
    linkedIdentifier?: string | null,
    scope?: 'PERSONAL' | 'BUSINESS',
  ) => Promise<ScanTextResponse>;
  importDiscoveryItems: (
    items: DiscoveredSubscriptionItem[],
    targetMode: 'PERSONAL' | 'BUSINESS_LICENSE',
  ) => Promise<DiscoveryImportResponse>;

  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  inviteMember: (input: {
    fullName: string;
    email: string;
    departmentId: string;
    role: OrgRole;
  }) => void;
  addLicensePool: (
    input: Omit<BusinessLicense, 'id' | 'organizationId' | 'usedLicenses' | 'status' | 'logoColor'>,
  ) => void;
  assignLicenseSeat: (licenseId: string, employeeId: string) => { ok: boolean; error?: string };
  unassignLicenseSeat: (licenseId: string, assignmentId: string) => void;
  updateContractApproval: (
    contractId: string,
    status: ContractApprovalStatus,
    ownerId?: string,
  ) => void;

  askAi: (
    prompt: string,
    displayCurrency: CurrencyCode,
    options?: { currentRoute?: string },
  ) => Promise<AiChatMessage | null>;
  clearAiChat: () => void;

  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const BADGE_PALETTE = ['#9B8CFF', '#55D6BE', '#39D98A', '#FFB86B', '#38BDF8', '#FF6B81'];

function makeBadge(name: string) {
  const words = name.trim().split(/\s+/);
  const badge =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : name.slice(0, 2).toUpperCase();
  const color = BADGE_PALETTE[name.length % BADGE_PALETTE.length];
  return { logoBadge: badge || 'SB', logoColor: color };
}

export function isMissingEndpointError(err: unknown): boolean {
  if (err instanceof ApiRequestError) {
    return (
      err.status === 404 ||
      err.status === 405 ||
      (err.status === 500 && err.code === 'INTERNAL_ERROR')
    );
  }
  return err instanceof Error && /An unexpected error occurred|not found|404/i.test(err.message);
}

function applyAuthResponse(
  res: AuthResponsePayload,
  env: WorkspaceEnvironment,
  set: (fn: (s: WorkspaceState) => Partial<WorkspaceState>) => void,
) {
  set((s) => ({
    environment: env,
    session: {
      ...s.session,
      authenticated: true,
      userName: res.user.fullName,
      userEmail: res.user.email,
      userPhone: res.user.phoneNumber ?? null,
      organizationId: res.user.defaultOrganizationId,
      organizationName: res.user.defaultOrganizationName ?? s.session.organizationName,
      backendMode: true,
    },
  }));
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  referenceDate: REFERENCE_DATE,
  environment: 'PERSONAL',
  session: {
    authenticated: true,
    userName: 'Aarav Mehta',
    userEmail: 'aarav@subtrack.io',
    planName: 'Personal Pro',
    organizationId: null,
    organizationName: 'Acme Fintech Pvt Ltd',
    organizationRole: 'OWNER',
    backendMode: false,
  },
  categories: SEED_CATEGORIES,
  subscriptions: SEED_SUBSCRIPTIONS,
  payments: SEED_PAYMENTS,
  notifications: SEED_NOTIFICATIONS,
  departments: SEED_DEPARTMENTS,
  members: SEED_MEMBERS,
  licenses: SEED_LICENSES,
  assignments: SEED_ASSIGNMENTS,
  contracts: SEED_CONTRACTS,
  auditLogs: SEED_AUDIT_LOGS,
  aiMessages: SEED_AI_MESSAGES,
  toasts: [],

  setEnvironment: (environment) => set({ environment }),

  signInDemo: (env, userName, email) =>
    set((state) => ({
      environment: env,
      session: {
        ...state.session,
        authenticated: true,
        userName: userName ?? (env === 'BUSINESS' ? 'Vikram Nair' : 'Aarav Mehta'),
        userEmail: email ?? (env === 'BUSINESS' ? 'vikram@acmefintech.in' : 'aarav@subtrack.io'),
        planName: env === 'BUSINESS' ? 'Business Growth' : 'Personal Pro',
        backendMode: false,
      },
    })),

  loginWithBackend: async (email, password) => {
    const res = await apiLogin({ email, password });
    applyAuthResponse(res, res.user.defaultOrganizationId ? get().environment : 'PERSONAL', set);
    await get().hydrateFromBackend();
  },

  registerWithBackend: async (payload) => {
    const res = await apiRegister(payload);
    applyAuthResponse(res, payload.accountType, set);
    await get().hydrateFromBackend();
  },

  demoWithBackend: async (env) => {
    const res = await apiDemoLogin();
    applyAuthResponse(res, env, set);
    await get().hydrateFromBackend();
  },

  hydrateFromBackend: async () => {
    if (!hasRemoteBackend() || !getStoredTokens()?.accessToken) return;
    try {
      const [cats, subs, pays, notis, orgs] = await Promise.all([
        apiGetCategories(),
        apiGetSubscriptions(),
        apiGetPayments(),
        apiGetNotifications(),
        apiGetOrganizations(),
      ]);

      const mappedCats: CategoryMeta[] = cats.map((c) => ({
        id: c.slug,
        name: c.name,
        color: c.color,
        capabilityGroup: c.capabilityGroup,
      }));

      const firstOrg = orgs[0];
      if (firstOrg) {
        const [depts, mems, lics, asgs, ctrs, logs] = await Promise.all([
          apiGetDepartments(firstOrg.id),
          apiGetMembers(firstOrg.id),
          apiGetLicenses(firstOrg.id),
          apiGetLicenseAssignments(firstOrg.id),
          apiGetContracts(firstOrg.id),
          apiGetAuditLogs(firstOrg.id).catch(() => []),
        ]);

        set((s) => ({
          categories: mappedCats.length ? mappedCats : s.categories,
          subscriptions: subs,
          payments: pays,
          notifications: notis,
          departments: depts,
          members: mems,
          licenses: lics,
          assignments: asgs,
          contracts: ctrs,
          auditLogs: logs,
          session: {
            ...s.session,
            organizationId: firstOrg.id,
            organizationName: firstOrg.name,
            backendMode: true,
          },
        }));
      } else {
        set((s) => ({
          categories: mappedCats.length ? mappedCats : s.categories,
          subscriptions: subs,
          payments: pays,
          notifications: notis,
          session: { ...s.session, backendMode: true },
        }));
      }
    } catch (err) {
      get().pushToast({
        title: 'Using local preview data',
        description: err instanceof Error ? err.message : 'Backend sync unavailable',
        variant: 'warning',
      });
    }
  },

  signOut: () => {
    if (get().session.backendMode) {
      void apiLogout();
    }
    set((state) => ({
      session: { ...state.session, authenticated: false, backendMode: false },
    }));
  },

  updatePlan: (planName) => {
    set((state) => ({
      session: { ...state.session, planName },
    }));
    get().pushToast({
      title: `Switched workspace tier to ${planName}`,
      variant: 'success',
    });
  },

  addSubscription: (payload) => {
    if (get().session.backendMode) {
      void apiCreateSubscription(payload as unknown as Record<string, unknown>)
        .then((created) => {
          set((s) => ({ subscriptions: [created, ...s.subscriptions] }));
          get().pushToast({ title: `${created.name} saved to PostgreSQL`, variant: 'success' });
        })
        .catch((err) => {
          get().pushToast({
            title: 'Save failed',
            description: err instanceof Error ? err.message : 'API error',
            variant: 'danger',
          });
        });
      return;
    }

    const now = new Date().toISOString();
    const { logoBadge, logoColor } = makeBadge(payload.name);
    const created: Subscription = {
      ...payload,
      id: `sub-${crypto.randomUUID().slice(0, 8)}`,
      logoBadge,
      logoColor,
      createdAt: now,
      updatedAt: now,
    };
    set((state) => ({ subscriptions: [created, ...state.subscriptions] }));
    get().pushToast({
      title: `${created.name} added`,
      description: `Next billing: ${created.nextBillingDate}`,
      variant: 'success',
    });
  },

  updateSubscription: (id, patch) => {
    if (get().session.backendMode) {
      const current = get().subscriptions.find((s) => s.id === id);
      if (current) {
        const merged = { ...current, ...patch };
        void apiUpdateSubscription(id, merged as unknown as Record<string, unknown>)
          .then((updated) => {
            set((s) => ({
              subscriptions: s.subscriptions.map((x) => (x.id === id ? updated : x)),
            }));
            get().pushToast({ title: 'Subscription updated', variant: 'success' });
          })
          .catch((err) =>
            get().pushToast({
              title: 'Update failed',
              description: err instanceof Error ? err.message : 'API error',
              variant: 'danger',
            }),
          );
        return;
      }
    }

    set((state) => ({
      subscriptions: state.subscriptions.map((sub) => {
        if (sub.id !== id) return sub;
        const priceChanged = patch.amount !== undefined && patch.amount !== sub.amount;
        const nextHistory = priceChanged
          ? [
              {
                id: `ph-${crypto.randomUUID().slice(0, 6)}`,
                previousAmount: sub.amount,
                newAmount: patch.amount!,
                currency: patch.currency ?? sub.currency,
                changedAt: new Date().toISOString(),
                source: 'USER_EDIT' as const,
              },
              ...(sub.priceHistory ?? []),
            ]
          : sub.priceHistory;

        return {
          ...sub,
          ...patch,
          priceHistory: nextHistory,
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
    get().pushToast({ title: 'Subscription updated', variant: 'success' });
  },

  setSubscriptionStatus: (id, status) => {
    if (get().session.backendMode && (status === 'PAUSED' || status === 'ACTIVE' || status === 'CANCELLED')) {
      const action = status === 'PAUSED' ? 'pause' : status === 'CANCELLED' ? 'cancel' : 'resume';
      void apiPatchSubscriptionAction(id, action).then((updated) => {
        set((s) => ({
          subscriptions: s.subscriptions.map((x) => (x.id === id ? updated : x)),
        }));
      });
    }
    set((state) => ({
      subscriptions: state.subscriptions.map((s) =>
        s.id === id ? { ...s, status, updatedAt: new Date().toISOString() } : s,
      ),
    }));
    get().pushToast({
      title: `Status updated to ${status}`,
      variant: status === 'CANCELLED' ? 'warning' : 'info',
    });
  },

  deleteSubscription: (id) => {
    if (get().session.backendMode) {
      void apiDeleteSubscription(id);
    }
    set((state) => ({
      subscriptions: state.subscriptions.filter((s) => s.id !== id),
    }));
    get().pushToast({ title: 'Subscription removed', variant: 'info' });
  },

  importDiscoveredSubscriptions: (items) => {
    if (get().session.backendMode) {
      void apiImportBatchSubscriptions(items as unknown as Array<Record<string, unknown>>)
        .then((created) => {
          set((s) => ({ subscriptions: [...created, ...s.subscriptions] }));
          get().pushToast({
            title: `Imported ${created.length} recurring subscription(s)`,
            variant: 'success',
          });
        })
        .catch((err) =>
          get().pushToast({
            title: 'Import failed',
            description: err instanceof Error ? err.message : 'API error',
            variant: 'danger',
          }),
        );
      return;
    }

    const now = new Date().toISOString();
    const created: Subscription[] = items.map((item) => ({
      ...item,
      id: `sub-${crypto.randomUUID().slice(0, 8)}`,
      ...makeBadge(item.name),
      createdAt: now,
      updatedAt: now,
    }));
    set((state) => ({
      subscriptions: [...created, ...state.subscriptions],
    }));
    get().pushToast({
      title: `Imported ${created.length} recurring subscription(s)`,
      variant: 'success',
    });
  },

  searchDiscovery: async (query, scope) => {
    const state = get();
    const resolvedScope = scope ?? state.environment;
    if (state.session.backendMode && hasRemoteBackend()) {
      try {
        return await apiSearchDiscovery({
          query,
          scope: resolvedScope,
          organizationId: state.session.organizationId,
        });
      } catch (err) {
        if (!isMissingEndpointError(err)) {
          throw err;
        }
        return searchLocalDiscovery(
          query,
          resolvedScope,
          state.subscriptions,
          state.licenses,
          state.members,
          state.assignments,
          state.contracts,
          state.session.userEmail,
        );
      }
    }
    return searchLocalDiscovery(
      query,
      resolvedScope,
      state.subscriptions,
      state.licenses,
      state.members,
      state.assignments,
      state.contracts,
      state.session.userEmail,
    );
  },

  scanDiscoveryText: async (text, linkedIdentifier, scope) => {
    const state = get();
    const resolvedScope = scope ?? state.environment;
    if (state.session.backendMode && hasRemoteBackend()) {
      try {
        return await apiScanDiscoveryText({
          text,
          linkedIdentifier: linkedIdentifier || null,
          scope: resolvedScope,
        });
      } catch (err) {
        if (!isMissingEndpointError(err)) {
          throw err;
        }
        return scanTextLocal(text, linkedIdentifier, state.subscriptions);
      }
    }
    return scanTextLocal(text, linkedIdentifier, state.subscriptions);
  },

  importDiscoveryItems: async (items, targetMode) => {
    const state = get();
    const resolveLinkedFields = (item: DiscoveredSubscriptionItem) => {
      const id = item.linkedIdentifier?.trim() || '';
      if (!id) return { linkedEmail: null, linkedPhone: null };
      if (id.includes('@')) return { linkedEmail: id.toLowerCase(), linkedPhone: null };
      return { linkedEmail: null, linkedPhone: normalizeMobileOrNull(id) };
    };

    if (state.session.backendMode && hasRemoteBackend()) {
      const mappedDirectItems = items.map((item) => {
        const { linkedEmail, linkedPhone } = resolveLinkedFields(item);
        return {
          serviceName: item.serviceName,
          provider: item.provider,
          categoryId: item.categoryId,
          capabilityGroup: item.capabilityGroup,
          amount: item.amount,
          currency: item.currency,
          billingFrequency: item.billingFrequency,
          customIntervalDays: item.customIntervalDays ?? null,
          nextBillingDate: item.nextBillingDate,
          status: item.status,
          paymentMethodLabel: item.paymentMethodLabel,
          sourceLabel: item.sourceLabel,
          suggestedSeats: item.suggestedSeats,
          notes:
            linkedEmail || linkedPhone
              ? `${item.notes ? item.notes + ' · ' : ''}Linked account: ${linkedEmail ?? linkedPhone}`
              : item.notes,
          linkedEmail,
          linkedPhone,
        };
      });

      try {
        const res = await apiImportDiscoveredSubscriptions({
          items: mappedDirectItems,
          organizationId: state.session.organizationId,
          targetMode,
        });

        if (res.importedSubscriptions.length > 0) {
          set((s) => ({
            subscriptions: [...res.importedSubscriptions, ...s.subscriptions],
          }));
        }
        if (res.importedLicenses.length > 0 || res.organizationId) {
          set((s) => ({
            licenses: [...res.importedLicenses, ...s.licenses],
            session: res.organizationId
              ? {
                  ...s.session,
                  organizationId: res.organizationId,
                  organizationName: res.organizationName ?? s.session.organizationName,
                }
              : s.session,
          }));
          void get().hydrateFromBackend();
        }
        get().pushToast({
          title:
            res.importedCount > 0
              ? `Added ${res.importedCount} ${targetMode === 'BUSINESS_LICENSE' ? 'license(s)' : 'subscription(s)'}`
              : 'Already tracked on your dashboard',
          description:
            res.skippedDuplicates > 0
              ? `${res.skippedDuplicates} duplicate(s) skipped`
              : 'Saved to PostgreSQL',
          variant: res.importedCount > 0 ? 'success' : 'info',
        });
        return res;
      } catch (err) {
        if (!isMissingEndpointError(err)) {
          throw err;
        }
      }

      if (targetMode === 'BUSINESS_LICENSE') {
        let orgId = state.session.organizationId;
        let orgName = state.session.organizationName;
        if (!orgId) {
          const org = await apiCreateOrganization({
            name: `${state.session.userName} Workspace`,
            companyEmail: state.session.userEmail || 'ops@subtrack.io',
            industry: 'Technology & SaaS',
          });
          orgId = org.id;
          orgName = org.name;
        }
        const existingNames = new Set(
          state.licenses.map((l) => l.softwareName.trim().toLowerCase()),
        );
        const deptId = state.departments[0]?.id ?? null;
        const createdLics: BusinessLicense[] = [];
        let skipped = 0;
        for (const item of items) {
          if (existingNames.has(item.serviceName.trim().toLowerCase())) {
            skipped++;
            continue;
          }
          existingNames.add(item.serviceName.trim().toLowerCase());
          const cycle =
            item.billingFrequency === 'YEARLY' || item.billingFrequency === 'QUARTERLY'
              ? item.billingFrequency
              : 'MONTHLY';
          const lic = await apiCreateLicensePool(orgId, {
            softwareName: item.serviceName,
            vendorName: item.provider,
            departmentId: deptId,
            licenseType: 'PER_SEAT',
            totalLicenses: Math.max(1, item.suggestedSeats),
            costPerLicense: item.amount,
            currency: item.currency,
            billingCycle: cycle,
            renewalDate: item.nextBillingDate,
          });
          createdLics.push(lic);
        }
        set((s) => ({
          licenses: [...createdLics, ...s.licenses],
          session: { ...s.session, organizationId: orgId, organizationName: orgName },
        }));
        void get().hydrateFromBackend();
        get().pushToast({
          title: `Added ${createdLics.length} license(s) to PostgreSQL`,
          variant: createdLics.length > 0 ? 'success' : 'info',
        });
        return {
          importedCount: createdLics.length,
          skippedDuplicates: skipped,
          organizationId: orgId,
          organizationName: orgName,
          importedSubscriptions: [],
          importedLicenses: createdLics,
        };
      }

      const existingSubNames = new Set(
        state.subscriptions
          .filter((s) => s.status !== 'CANCELLED')
          .map((s) => s.name.trim().toLowerCase()),
      );
      const todayIso = new Date().toISOString().slice(0, 10);
      const toCreate: Array<Record<string, unknown>> = [];
      let skipped = 0;
      for (const item of items) {
        if (existingSubNames.has(item.serviceName.trim().toLowerCase())) {
          skipped++;
          continue;
        }
        existingSubNames.add(item.serviceName.trim().toLowerCase());
        const { linkedEmail, linkedPhone } = resolveLinkedFields(item);
        const linkNote =
          linkedEmail || linkedPhone
            ? `Linked account: ${linkedEmail ?? linkedPhone}`
            : item.notes || `Linked via ${item.sourceLabel}`;
        toCreate.push({
          name: item.serviceName,
          provider: item.provider,
          categoryId: item.categoryId,
          capabilityGroup: item.capabilityGroup,
          amount: item.amount,
          currency: item.currency,
          billingFrequency: item.billingFrequency,
          customIntervalDays: item.customIntervalDays ?? null,
          startDate: todayIso,
          nextBillingDate: item.nextBillingDate,
          paymentMethodLabel: item.paymentMethodLabel,
          status: item.status,
          reminderEnabled: true,
          reminderDaysBefore: 3,
          notes: item.notes ? `${item.notes} · ${linkNote}` : linkNote,
          linkedEmail,
          linkedPhone,
        });
      }
      const createdSubs = toCreate.length > 0 ? await apiImportBatchSubscriptions(toCreate) : [];
      if (createdSubs.length > 0) {
        set((s) => ({ subscriptions: [...createdSubs, ...s.subscriptions] }));
      }
      get().pushToast({
        title:
          createdSubs.length > 0
            ? `Added ${createdSubs.length} subscription(s) to PostgreSQL`
            : 'Already tracked in My Subscriptions',
        variant: createdSubs.length > 0 ? 'success' : 'info',
      });
      return {
        importedCount: createdSubs.length,
        skippedDuplicates: skipped,
        organizationId: null,
        organizationName: null,
        importedSubscriptions: createdSubs,
        importedLicenses: [],
      };
    }

    if (targetMode === 'BUSINESS_LICENSE') {
      const existingNames = new Set(state.licenses.map((l) => l.softwareName.trim().toLowerCase()));
      const deptId = state.departments[0]?.id ?? 'dept-eng';
      const createdLics: BusinessLicense[] = [];
      let skipped = 0;
      for (const item of items) {
        if (existingNames.has(item.serviceName.trim().toLowerCase())) {
          skipped++;
          continue;
        }
        existingNames.add(item.serviceName.trim().toLowerCase());
        const cycle =
          item.billingFrequency === 'YEARLY' || item.billingFrequency === 'QUARTERLY'
            ? item.billingFrequency
            : 'MONTHLY';
        const { logoColor } = makeBadge(item.serviceName);
        createdLics.push({
          id: `lic-${crypto.randomUUID().slice(0, 6)}`,
          organizationId: state.session.organizationId ?? 'org-acme',
          departmentId: deptId,
          softwareName: item.serviceName,
          vendorName: item.provider,
          licenseType: 'PER_SEAT',
          totalLicenses: Math.max(1, item.suggestedSeats),
          usedLicenses: 0,
          costPerLicense: item.amount,
          currency: item.currency,
          billingCycle: cycle,
          renewalDate: item.nextBillingDate,
          status: 'ACTIVE',
          logoColor,
        });
      }
      if (createdLics.length > 0) {
        set((s) => ({ licenses: [...createdLics, ...s.licenses] }));
      }
      get().pushToast({
        title: `Added ${createdLics.length} SaaS license pool(s)`,
        variant: createdLics.length > 0 ? 'success' : 'info',
      });
      return {
        importedCount: createdLics.length,
        skippedDuplicates: skipped,
        organizationId: state.session.organizationId ?? 'org-acme',
        organizationName: state.session.organizationName,
        importedSubscriptions: [],
        importedLicenses: createdLics,
      };
    }

    const existingSubNames = new Set(
      state.subscriptions
        .filter((s) => s.status !== 'CANCELLED')
        .map((s) => s.name.trim().toLowerCase()),
    );
    const now = new Date().toISOString();
    const createdSubs: Subscription[] = [];
    let skipped = 0;
    for (const item of items) {
      if (existingSubNames.has(item.serviceName.trim().toLowerCase())) {
        skipped++;
        continue;
      }
      existingSubNames.add(item.serviceName.trim().toLowerCase());
      const { linkedEmail, linkedPhone } = resolveLinkedFields(item);
      createdSubs.push({
        id: `sub-${crypto.randomUUID().slice(0, 8)}`,
        name: item.serviceName,
        provider: item.provider,
        categoryId: item.categoryId,
        capabilityGroup: item.capabilityGroup,
        amount: item.amount,
        currency: item.currency,
        billingFrequency: item.billingFrequency,
        customIntervalDays: item.customIntervalDays ?? undefined,
        startDate: state.referenceDate,
        nextBillingDate: item.nextBillingDate,
        paymentMethodLabel: item.paymentMethodLabel,
        status: item.status,
        reminderEnabled: true,
        reminderDaysBefore: 3,
        notes: item.notes,
        linkedEmail,
        linkedPhone,
        ...makeBadge(item.serviceName),
        createdAt: now,
        updatedAt: now,
      });
    }
    if (createdSubs.length > 0) {
      set((s) => ({ subscriptions: [...createdSubs, ...s.subscriptions] }));
    }
    get().pushToast({
      title:
        createdSubs.length > 0
          ? `Added ${createdSubs.length} subscription(s) to My Subscriptions`
          : 'Already tracked in My Subscriptions',
      variant: createdSubs.length > 0 ? 'success' : 'info',
    });
    return {
      importedCount: createdSubs.length,
      skippedDuplicates: skipped,
      organizationId: null,
      organizationName: null,
      importedSubscriptions: createdSubs,
      importedLicenses: [],
    };
  },

  markNotificationRead: (id) => {
    if (get().session.backendMode) void apiMarkNotificationRead(id);
    set((state) => ({
      notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  },

  markAllNotificationsRead: () => {
    if (get().session.backendMode) void apiMarkAllNotificationsRead();
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    }));
  },

  inviteMember: ({ fullName, email, departmentId, role }) => {
    const orgId = get().session.organizationId;
    if (get().session.backendMode && orgId) {
      void apiInviteMember(orgId, { fullName, email, departmentId, role })
        .then((created) => {
          set((s) => ({ members: [created, ...s.members] }));
          void apiGetAuditLogs(orgId).then((logs) => set({ auditLogs: logs }));
          get().pushToast({ title: `Invitation sent to ${fullName}`, variant: 'success' });
        })
        .catch((err) =>
          get().pushToast({
            title: 'Invite failed',
            description: err instanceof Error ? err.message : 'API error',
            variant: 'danger',
          }),
        );
      return;
    }

    const parts = fullName.trim().split(/\s+/);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
        : fullName.slice(0, 2).toUpperCase();
    const id = `emp-${crypto.randomUUID().slice(0, 6)}`;

    const member: OrganizationMember = {
      id,
      organizationId: 'org-acme',
      fullName,
      email,
      departmentId,
      role,
      inviteStatus: 'INVITED',
      joinedAt: get().referenceDate,
      avatarInitials: initials,
    };

    const audit: AuditLogEntry = {
      id: `aud-${crypto.randomUUID().slice(0, 6)}`,
      organizationId: 'org-acme',
      actorName: get().session.userName,
      actorRole: get().session.organizationRole,
      action: 'MEMBER_INVITED',
      resourceType: 'ORGANIZATION_MEMBER',
      resourceId: id,
      summary: `Invited ${fullName} (${email}) with role ${role}.`,
      ipAddress: '103.21.48.11',
      createdAt: new Date().toISOString(),
    };

    set((state) => ({
      members: [member, ...state.members],
      auditLogs: [audit, ...state.auditLogs],
    }));
    get().pushToast({
      title: `Invitation sent to ${fullName}`,
      variant: 'success',
    });
  },

  addLicensePool: (input) => {
    const orgId = get().session.organizationId;
    if (get().session.backendMode && orgId) {
      void apiCreateLicensePool(orgId, input)
        .then((created) => {
          set((s) => ({ licenses: [created, ...s.licenses] }));
          void apiGetAuditLogs(orgId).then((logs) => set({ auditLogs: logs }));
          get().pushToast({ title: `${input.softwareName} license pool added`, variant: 'success' });
        })
        .catch((err) =>
          get().pushToast({
            title: 'Create license failed',
            description: err instanceof Error ? err.message : 'API error',
            variant: 'danger',
          }),
        );
      return;
    }

    const id = `lic-${crypto.randomUUID().slice(0, 6)}`;
    const { logoColor } = makeBadge(input.softwareName);
    const created: BusinessLicense = {
      ...input,
      id,
      organizationId: 'org-acme',
      usedLicenses: 0,
      status: 'ACTIVE',
      logoColor,
    };
    const audit: AuditLogEntry = {
      id: `aud-${crypto.randomUUID().slice(0, 6)}`,
      organizationId: 'org-acme',
      actorName: get().session.userName,
      actorRole: get().session.organizationRole,
      action: 'LICENSE_POOL_CREATED',
      resourceType: 'BUSINESS_LICENSE',
      resourceId: id,
      summary: `Registered ${input.totalLicenses} seat(s) for ${input.softwareName}.`,
      ipAddress: '103.21.48.11',
      createdAt: new Date().toISOString(),
    };
    set((state) => ({
      licenses: [created, ...state.licenses],
      auditLogs: [audit, ...state.auditLogs],
    }));
    get().pushToast({
      title: `${input.softwareName} license pool added`,
      variant: 'success',
    });
  },

  assignLicenseSeat: (licenseId, employeeId) => {
    const state = get();
    const lic = state.licenses.find((l) => l.id === licenseId);
    const emp = state.members.find((m) => m.id === employeeId);
    if (!lic || !emp) return { ok: false, error: 'License or employee not found.' };

    const already = state.assignments.some(
      (a) => a.licenseId === licenseId && a.employeeId === employeeId,
    );
    if (already) {
      return { ok: false, error: `${emp.fullName} already holds a seat for ${lic.softwareName}.` };
    }

    if (lic.usedLicenses >= lic.totalLicenses) {
      return {
        ok: false,
        error: `Capacity reached: all ${lic.totalLicenses} seats of ${lic.softwareName} are assigned.`,
      };
    }

    const orgId = state.session.organizationId;
    if (state.session.backendMode && orgId) {
      void apiAssignSeat(orgId, licenseId, employeeId)
        .then((asg) => {
          set((s) => ({
            assignments: [asg, ...s.assignments],
            licenses: s.licenses.map((l) =>
              l.id === licenseId ? { ...l, usedLicenses: l.usedLicenses + 1 } : l,
            ),
          }));
          void apiGetAuditLogs(orgId).then((logs) => set({ auditLogs: logs }));
          get().pushToast({ title: `Seat assigned to ${emp.fullName}`, variant: 'success' });
        })
        .catch((err) =>
          get().pushToast({
            title: 'Seat assignment blocked',
            description: err instanceof Error ? err.message : 'API error',
            variant: 'danger',
          }),
        );
      return { ok: true };
    }

    const assignmentId = `asg-${crypto.randomUUID().slice(0, 6)}`;
    const now = new Date().toISOString();
    const assignment: LicenseAssignment = {
      id: assignmentId,
      organizationId: 'org-acme',
      licenseId,
      employeeId,
      assignedAt: now,
      lastActivityAt: now,
      activitySource: 'MANUAL',
      status: 'ACTIVE',
    };

    const audit: AuditLogEntry = {
      id: `aud-${crypto.randomUUID().slice(0, 6)}`,
      organizationId: 'org-acme',
      actorName: state.session.userName,
      actorRole: state.session.organizationRole,
      action: 'LICENSE_ASSIGNED',
      resourceType: 'LICENSE_ASSIGNMENT',
      resourceId: assignmentId,
      summary: `Assigned ${lic.softwareName} seat to ${emp.fullName}.`,
      ipAddress: '103.21.48.11',
      createdAt: now,
    };

    set((s) => ({
      assignments: [assignment, ...s.assignments],
      licenses: s.licenses.map((l) =>
        l.id === licenseId ? { ...l, usedLicenses: l.usedLicenses + 1 } : l,
      ),
      auditLogs: [audit, ...s.auditLogs],
    }));
    get().pushToast({
      title: `Seat assigned to ${emp.fullName}`,
      description: lic.softwareName,
      variant: 'success',
    });
    return { ok: true };
  },

  unassignLicenseSeat: (licenseId, assignmentId) => {
    const state = get();
    const target = state.assignments.find((a) => a.id === assignmentId);
    const lic = state.licenses.find((l) => l.id === licenseId);
    const emp = target ? state.members.find((m) => m.id === target.employeeId) : undefined;
    if (!target || !lic) return;

    const orgId = state.session.organizationId;
    if (state.session.backendMode && orgId) {
      void apiUnassignSeat(orgId, licenseId, assignmentId).then(() => {
        void apiGetAuditLogs(orgId).then((logs) => set({ auditLogs: logs }));
      });
    }

    const audit: AuditLogEntry = {
      id: `aud-${crypto.randomUUID().slice(0, 6)}`,
      organizationId: 'org-acme',
      actorName: state.session.userName,
      actorRole: state.session.organizationRole,
      action: 'LICENSE_UNASSIGNED',
      resourceType: 'LICENSE_ASSIGNMENT',
      resourceId: assignmentId,
      summary: `Reclaimed ${lic.softwareName} seat from ${emp?.fullName ?? 'Employee'}.`,
      ipAddress: '103.21.48.11',
      createdAt: new Date().toISOString(),
    };

    set((s) => ({
      assignments: s.assignments.filter((a) => a.id !== assignmentId),
      licenses: s.licenses.map((l) =>
        l.id === licenseId ? { ...l, usedLicenses: Math.max(0, l.usedLicenses - 1) } : l,
      ),
      auditLogs: [audit, ...s.auditLogs],
    }));
    get().pushToast({
      title: `Reclaimed seat from ${emp?.fullName ?? 'employee'}`,
      description: `${lic.softwareName} pool updated`,
      variant: 'info',
    });
  },

  updateContractApproval: (contractId, status, ownerId) => {
    const state = get();
    const contract = state.contracts.find((c) => c.id === contractId);
    if (!contract) return;

    const orgId = state.session.organizationId;
    if (state.session.backendMode && orgId) {
      void apiUpdateContractApproval(orgId, contractId, status, ownerId).then(() => {
        void apiGetAuditLogs(orgId).then((logs) => set({ auditLogs: logs }));
      });
    }

    const audit: AuditLogEntry = {
      id: `aud-${crypto.randomUUID().slice(0, 6)}`,
      organizationId: 'org-acme',
      actorName: state.session.userName,
      actorRole: state.session.organizationRole,
      action: 'CONTRACT_APPROVAL_UPDATED',
      resourceType: 'CONTRACT',
      resourceId: contractId,
      summary: `Marked ${contract.contractName} as ${status}.`,
      ipAddress: '103.21.48.11',
      createdAt: new Date().toISOString(),
    };

    set((s) => ({
      contracts: s.contracts.map((c) =>
        c.id === contractId
          ? {
              ...c,
              approvalStatus: status,
              renewalOwnerId: ownerId ?? c.renewalOwnerId,
            }
          : c,
      ),
      auditLogs: [audit, ...s.auditLogs],
    }));
    get().pushToast({
      title: `Contract ${status.replace('_', ' ').toLowerCase()}`,
      description: contract.contractName,
      variant: status === 'APPROVED' ? 'success' : 'warning',
    });
  },

  askAi: (prompt, displayCurrency, options) => {
    const trimmed = prompt.trim();
    if (!trimmed) return Promise.resolve(null);
    const state = get();
    const now = new Date().toISOString();

    const userMsg: AiChatMessage = {
      id: `ai-u-${crypto.randomUUID().slice(0, 6)}`,
      sender: 'USER',
      content: trimmed,
      createdAt: now,
    };

    if (state.session.backendMode) {
      set((s) => ({ aiMessages: [...s.aiMessages, userMsg] }));
      return apiAskAi(
        trimmed,
        displayCurrency,
        state.session.organizationId,
        options?.currentRoute,
        state.environment,
      )
        .then(async (reply) => {
          const botMsg: AiChatMessage = {
            id: `ai-a-${crypto.randomUUID().slice(0, 6)}`,
            sender: 'ASSISTANT',
            content: reply.content,
            toolsInvoked: reply.toolsInvoked,
            highlights: reply.highlights,
            followUps: reply.followUps,
            actions: reply.actions,
            modelUsed: reply.modelUsed,
            createdAt: new Date().toISOString(),
          };
          set((s) => ({ aiMessages: [...s.aiMessages, botMsg] }));
          if (reply.stateMutated) {
            await get().hydrateFromBackend();
          }
          return botMsg;
        })
        .catch(() => {
          const fallback = executeAiQuery(trimmed, {
            environment: state.environment,
            displayCurrency,
            referenceDate: state.referenceDate,
            subscriptions: state.subscriptions,
            categories: state.categories,
            payments: state.payments,
            licenses: state.licenses,
            assignments: state.assignments,
            departments: state.departments,
            members: state.members,
            contracts: state.contracts,
          });
          const botMsg: AiChatMessage = {
            id: `ai-a-${crypto.randomUUID().slice(0, 6)}`,
            sender: 'ASSISTANT',
            createdAt: new Date().toISOString(),
            ...fallback,
          };
          set((s) => ({
            aiMessages: [...s.aiMessages, botMsg],
          }));
          return botMsg;
        });
    }

    const reply = executeAiQuery(trimmed, {
      environment: state.environment,
      displayCurrency,
      referenceDate: state.referenceDate,
      subscriptions: state.subscriptions,
      categories: state.categories,
      payments: state.payments,
      licenses: state.licenses,
      assignments: state.assignments,
      departments: state.departments,
      members: state.members,
      contracts: state.contracts,
    });

    const botMsg: AiChatMessage = {
      id: `ai-a-${crypto.randomUUID().slice(0, 6)}`,
      sender: 'ASSISTANT',
      createdAt: new Date().toISOString(),
      ...reply,
    };

    set((s) => ({
      aiMessages: [...s.aiMessages, userMsg, botMsg],
    }));
    return Promise.resolve(botMsg);
  },

  clearAiChat: () => set({ aiMessages: SEED_AI_MESSAGES }),

  pushToast: (toast) => {
    const id = `toast-${crypto.randomUUID().slice(0, 6)}`;
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 3600);
  },

  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

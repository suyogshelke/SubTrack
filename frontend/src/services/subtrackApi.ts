import { API_BASE_URL, apiRequest, getStoredTokens, setStoredTokens } from './api';
import type {
  AiAction,
  AuditLogEntry,
  BillingFrequency,
  BusinessLicense,
  CategoryMeta,
  ContractApprovalStatus,
  CurrencyCode,
  Department,
  DiscoveryImportResponse,
  DiscoverySearchResponse,
  LicenseAssignment,
  OrganizationMember,
  OrgRole,
  PaymentRecord,
  ScanTextResponse,
  Subscription,
  VendorContract,
} from '@/types/domain';

export interface AuthResponsePayload {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  user: {
    id: string;
    fullName: string;
    email: string;
    phoneNumber?: string | null;
    defaultCurrency: CurrencyCode;
    defaultOrganizationId: string | null;
    defaultOrganizationName: string | null;
  };
}

export async function apiRegister(body: {
  fullName: string;
  email: string;
  password: string;
  accountType: 'PERSONAL' | 'BUSINESS';
  organizationName?: string;
  phoneNumber?: string;
}) {
  const res = await apiRequest<AuthResponsePayload>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  setStoredTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
  return res;
}

export async function apiLogin(body: { email: string; password: string }) {
  const res = await apiRequest<AuthResponsePayload>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  setStoredTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
  return res;
}

export async function apiDemoLogin() {
  const res = await apiRequest<AuthResponsePayload>('/auth/demo', {
    method: 'POST',
  });
  setStoredTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
  return res;
}

export async function apiLogout() {
  try {
    await apiRequest<void>('/auth/logout', { method: 'POST' });
  } finally {
    setStoredTokens(null);
  }
}

export const apiGetCategories = () =>
  apiRequest<Array<{ id: string; slug: string; name: string; color: string; capabilityGroup: CategoryMeta['capabilityGroup'] }>>('/categories');

export const apiGetSubscriptions = () => apiRequest<Subscription[]>('/subscriptions');

export const apiCreateSubscription = (payload: Record<string, unknown>) =>
  apiRequest<Subscription>('/subscriptions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const apiImportBatchSubscriptions = (items: Array<Record<string, unknown>>) =>
  apiRequest<Subscription[]>('/subscriptions/import-batch', {
    method: 'POST',
    body: JSON.stringify(items),
  });

export const apiUpdateSubscription = (id: string, payload: Record<string, unknown>) =>
  apiRequest<Subscription>(`/subscriptions/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

export const apiPatchSubscriptionAction = (id: string, action: 'pause' | 'resume' | 'cancel') =>
  apiRequest<Subscription>(`/subscriptions/${id}/${action}`, { method: 'PATCH' });

export const apiDeleteSubscription = (id: string) =>
  apiRequest<void>(`/subscriptions/${id}`, { method: 'DELETE' });

export const apiGetPayments = () => apiRequest<PaymentRecord[]>('/payments');

export const apiGetNotifications = () =>
  apiRequest<
    Array<{
      id: string;
      scope: 'PERSONAL' | 'BUSINESS';
      type: 'RENEWAL_REMINDER' | 'TRIAL_EXPIRING' | 'PRICE_INCREASE' | 'DUPLICATE_DETECTED' | 'LICENSE_IDLE' | 'CONTRACT_APPROVAL';
      title: string;
      message: string;
      createdAt: string;
      read: boolean;
    }>
  >('/notifications');

export const apiMarkNotificationRead = (id: string) =>
  apiRequest<void>(`/notifications/${id}/read`, { method: 'PATCH' });

export const apiMarkAllNotificationsRead = () =>
  apiRequest<void>('/notifications/read-all', { method: 'PATCH' });

export const apiGetOrganizations = () =>
  apiRequest<Array<{ id: string; name: string; companyEmail: string }>>('/organizations');

export const apiCreateOrganization = (payload: {
  name: string;
  companyEmail: string;
  industry?: string;
}) =>
  apiRequest<{ id: string; name: string; companyEmail: string }>('/organizations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const apiGetDepartments = (orgId: string) =>
  apiRequest<Department[]>(`/organizations/${orgId}/departments`);

export const apiGetMembers = (orgId: string) =>
  apiRequest<OrganizationMember[]>(`/organizations/${orgId}/members`);

export const apiInviteMember = (
  orgId: string,
  payload: { fullName: string; email: string; departmentId: string; role: OrgRole },
) =>
  apiRequest<OrganizationMember>(`/organizations/${orgId}/members/invite`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const apiGetLicenses = (orgId: string) =>
  apiRequest<BusinessLicense[]>(`/organizations/${orgId}/licenses`);

export const apiGetLicenseAssignments = (orgId: string) =>
  apiRequest<LicenseAssignment[]>(`/organizations/${orgId}/licenses/assignments`);

export const apiCreateLicensePool = (
  orgId: string,
  payload: {
    softwareName: string;
    vendorName: string;
    departmentId: string | null;
    licenseType: 'PER_SEAT' | 'TEAM_FLAT';
    totalLicenses: number;
    costPerLicense: number;
    currency: CurrencyCode;
    billingCycle: BillingFrequency;
    renewalDate: string;
  },
) =>
  apiRequest<BusinessLicense>(`/organizations/${orgId}/licenses`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const apiAssignSeat = (orgId: string, licenseId: string, employeeId: string) =>
  apiRequest<LicenseAssignment>(`/organizations/${orgId}/licenses/${licenseId}/assign`, {
    method: 'POST',
    body: JSON.stringify({ employeeId }),
  });

export const apiUnassignSeat = (orgId: string, licenseId: string, assignmentId: string) =>
  apiRequest<void>(`/organizations/${orgId}/licenses/${licenseId}/unassign`, {
    method: 'POST',
    body: JSON.stringify({ assignmentId }),
  });

export const apiGetContracts = (orgId: string) =>
  apiRequest<VendorContract[]>(`/organizations/${orgId}/contracts`);

export const apiUpdateContractApproval = (
  orgId: string,
  contractId: string,
  approvalStatus: ContractApprovalStatus,
  renewalOwnerId?: string,
) =>
  apiRequest<VendorContract>(`/organizations/${orgId}/contracts/${contractId}/approval`, {
    method: 'PATCH',
    body: JSON.stringify({ approvalStatus, renewalOwnerId }),
  });

export const apiGetAuditLogs = (orgId: string) =>
  apiRequest<AuditLogEntry[]>(`/organizations/${orgId}/audit-logs`);

export const apiGetAiStatus = () =>
  apiRequest<{ geminiConfigured: boolean; model: string; fallbackModel: string }>('/ai/status');

export const apiAskAi = (
  prompt: string,
  currency: CurrencyCode,
  organizationId?: string | null,
  currentRoute?: string,
  environment?: 'PERSONAL' | 'BUSINESS',
) =>
  apiRequest<{
    content: string;
    toolsInvoked: string[];
    highlights: Array<{ label: string; value: string }>;
    followUps?: string[];
    actions?: AiAction[];
    stateMutated?: boolean;
    modelUsed?: string;
  }>('/ai/chat', {
    method: 'POST',
    body: JSON.stringify({
      prompt,
      currency,
      organizationId: organizationId || undefined,
      currentRoute,
      environment,
    }),
  });

export interface StoredObjectItem {
  key: string;
  fileName: string;
  sizeBytes: number;
  lastModified: string;
  presignedUrl: string;
}

export const apiListStorageUploads = () => apiRequest<StoredObjectItem[]>('/storage/uploads');

export async function apiUploadToNeonStorage(file: File): Promise<StoredObjectItem> {
  if (!API_BASE_URL) {
    throw new Error('VITE_API_URL is not configured');
  }
  const tokens = getStoredTokens();
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${API_BASE_URL}/storage/uploads`, {
    method: 'POST',
    headers: tokens?.accessToken ? { Authorization: `Bearer ${tokens.accessToken}` } : {},
    body: form,
  });
  const payload = (await res.json()) as {
    success: boolean;
    data: StoredObjectItem;
    error?: { message: string };
  };
  if (!res.ok || payload.success === false) {
    throw new Error(payload.error?.message || `Upload failed (${res.status})`);
  }
  return payload.data;
}

export interface SealedLiveQueryDto {
  capability: string;
  queryFingerprint: string;
  expiresAt: number;
}

export const apiSealRealtimeSubscriptions = () =>
  apiRequest<SealedLiveQueryDto>('/realtime/subscriptions/live', { method: 'POST' });

export const apiSealRealtimeNotifications = () =>
  apiRequest<SealedLiveQueryDto>('/realtime/notifications/live', { method: 'POST' });

export const apiSearchDiscovery = (payload: {
  query: string;
  scope?: 'PERSONAL' | 'BUSINESS';
  organizationId?: string | null;
}) =>
  apiRequest<DiscoverySearchResponse>('/discovery/search', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const apiScanDiscoveryText = (payload: {
  text: string;
  linkedIdentifier?: string | null;
  scope?: 'PERSONAL' | 'BUSINESS';
}) =>
  apiRequest<ScanTextResponse>('/discovery/scan-text', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const apiImportDiscoveredSubscriptions = (payload: {
  discoveryIds?: string[];
  items?: Array<{
    serviceName: string;
    provider: string;
    categoryId: string;
    capabilityGroup: string;
    amount: number;
    currency: CurrencyCode;
    billingFrequency: BillingFrequency;
    customIntervalDays?: number | null;
    nextBillingDate?: string;
    status?: string;
    paymentMethodLabel?: string;
    sourceLabel?: string;
    suggestedSeats?: number;
    notes?: string;
    linkedEmail?: string | null;
    linkedPhone?: string | null;
  }>;
  organizationId?: string | null;
  targetMode: 'PERSONAL' | 'BUSINESS_LICENSE';
}) =>
  apiRequest<DiscoveryImportResponse>('/discovery/import', {
    method: 'POST',
    body: JSON.stringify(payload),
  });


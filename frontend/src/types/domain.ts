export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export type BillingFrequency =
  | 'WEEKLY'
  | 'MONTHLY'
  | 'QUARTERLY'
  | 'HALF_YEARLY'
  | 'YEARLY'
  | 'CUSTOM';

export type SubscriptionStatus = 'ACTIVE' | 'PAUSED' | 'CANCELLED' | 'EXPIRED' | 'TRIAL';

export type CapabilityGroup =
  | 'CLOUD_STORAGE'
  | 'VIDEO_STREAMING'
  | 'MUSIC_STREAMING'
  | 'AI_COPILOT'
  | 'DESIGN_SUITE'
  | 'DEV_PLATFORM'
  | 'PRODUCTIVITY_SUITE'
  | 'TEAM_CHAT'
  | 'FITNESS_WELLNESS'
  | 'SECURITY_VPN'
  | 'CRM_REVENUE'
  | 'OTHER';

export interface CategoryMeta {
  id: string;
  name: string;
  color: string;
  capabilityGroup: CapabilityGroup;
}

export interface PriceHistoryEntry {
  id: string;
  previousAmount: number;
  newAmount: number;
  currency: CurrencyCode;
  changedAt: string;
  source: 'USER_EDIT' | 'VERIFIED_INVOICE';
}

export interface Subscription {
  id: string;
  name: string;
  provider: string;
  categoryId: string;
  capabilityGroup: CapabilityGroup;
  amount: number;
  currency: CurrencyCode;
  billingFrequency: BillingFrequency;
  customIntervalDays?: number;
  startDate: string; // YYYY-MM-DD
  nextBillingDate: string; // YYYY-MM-DD
  paymentMethodLabel: string;
  status: SubscriptionStatus;
  reminderEnabled: boolean;
  reminderDaysBefore: number;
  notes?: string;
  linkedEmail?: string | null;
  linkedPhone?: string | null;
  logoColor: string;
  logoBadge: string;
  priceHistory?: PriceHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  subscriptionId: string;
  subscriptionName: string;
  amount: number;
  currency: CurrencyCode;
  paymentDate: string; // YYYY-MM-DD
  status: 'PAID' | 'UPCOMING' | 'FAILED' | 'REFUNDED';
  reference: string;
}

export interface AppNotification {
  id: string;
  scope: 'PERSONAL' | 'BUSINESS';
  type:
    | 'RENEWAL_REMINDER'
    | 'TRIAL_EXPIRING'
    | 'PRICE_INCREASE'
    | 'DUPLICATE_DETECTED'
    | 'LICENSE_IDLE'
    | 'CONTRACT_APPROVAL';
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export type WorkspaceEnvironment = 'PERSONAL' | 'BUSINESS';

export type OrgRole = 'OWNER' | 'ADMIN' | 'FINANCE' | 'MANAGER' | 'MEMBER';

export interface Department {
  id: string;
  organizationId: string;
  name: string;
  monthlyBudget: number;
  currency: CurrencyCode;
}

export interface OrganizationMember {
  id: string;
  organizationId: string;
  fullName: string;
  email: string;
  departmentId: string;
  role: OrgRole;
  inviteStatus: 'ACTIVE' | 'INVITED';
  joinedAt: string;
  avatarInitials: string;
}

export interface BusinessLicense {
  id: string;
  organizationId: string;
  softwareName: string;
  vendorName: string;
  departmentId: string;
  licenseType: 'PER_SEAT' | 'TEAM_FLAT';
  totalLicenses: number;
  usedLicenses: number;
  costPerLicense: number;
  currency: CurrencyCode;
  billingCycle: BillingFrequency;
  renewalDate: string;
  status: 'ACTIVE' | 'PENDING_RENEWAL' | 'CANCELLED';
  logoColor: string;
}

export interface LicenseAssignment {
  id: string;
  organizationId: string;
  licenseId: string;
  employeeId: string;
  assignedAt: string;
  lastActivityAt: string;
  activitySource: 'SSO_SCIM' | 'ADMIN_IMPORT' | 'MANUAL';
  status: 'ACTIVE' | 'DORMANT';
}

export type ContractApprovalStatus = 'PENDING_REVIEW' | 'APPROVED' | 'RENEGOTIATE' | 'DECLINED';

export interface VendorContract {
  id: string;
  organizationId: string;
  vendorName: string;
  contactEmail: string;
  website: string;
  contractName: string;
  contractValue: number;
  previousContractValue: number;
  currency: CurrencyCode;
  startDate: string;
  endDate: string;
  renewalDate: string;
  autoRenew: boolean;
  renewalOwnerId: string;
  approvalStatus: ContractApprovalStatus;
}

export interface AuditLogEntry {
  id: string;
  organizationId: string;
  actorName: string;
  actorRole: OrgRole;
  action: string;
  resourceType: string;
  resourceId: string;
  summary: string;
  ipAddress: string;
  createdAt: string;
}

export interface AiAction {
  type:
    | 'NAVIGATE'
    | 'SWITCH_ENVIRONMENT'
    | 'SET_THEME'
    | 'SET_CURRENCY'
    | 'OPEN_ADD_SUBSCRIPTION'
    | 'CREATE_SUBSCRIPTION'
    | 'PAUSE_SUBSCRIPTION'
    | 'RESUME_SUBSCRIPTION'
    | 'CANCEL_SUBSCRIPTION'
    | 'MARK_NOTIFICATIONS_READ';
  label?: string;
  route?: string;
  environment?: WorkspaceEnvironment;
  theme?: 'dark' | 'light';
  currency?: CurrencyCode;
  subscriptionName?: string;
  provider?: string;
  amount?: number;
  billingFrequency?: BillingFrequency;
  categorySlug?: string;
}

export interface AiChatMessage {
  id: string;
  sender: 'USER' | 'ASSISTANT';
  content: string;
  toolsInvoked?: string[];
  highlights?: Array<{ label: string; value: string }>;
  followUps?: string[];
  actions?: AiAction[];
  modelUsed?: string;
  createdAt: string;
}

export type ThemeMode = 'dark' | 'light';
export type InterfaceDensity = 'compact' | 'comfortable' | 'spacious';
export type AnimationIntensity = 'full' | 'reduced' | 'minimal';

export interface UserPreferences {
  theme: ThemeMode;
  accentColor: string;
  density: InterfaceDensity;
  animationIntensity: AnimationIntensity;
  sidebarCollapsed: boolean;
  displayCurrency: CurrencyCode;
}

export interface DiscoveredSubscriptionItem {
  id: string;
  serviceName: string;
  provider: string;
  categoryId: string;
  capabilityGroup: CapabilityGroup;
  amount: number;
  currency: CurrencyCode;
  billingFrequency: BillingFrequency;
  customIntervalDays?: number | null;
  nextBillingDate: string;
  status: SubscriptionStatus;
  paymentMethodLabel: string;
  sourceLabel: string;
  targetScope: 'PERSONAL' | 'BUSINESS';
  suggestedSeats: number;
  notes?: string;
  linkedIdentifier?: string | null;
  alreadyTrackedPersonal: boolean;
  alreadyTrackedBusiness: boolean;
}

export interface DiscoverySearchResponse {
  normalizedQuery: string;
  lookupType: 'EMAIL' | 'MOBILE';
  matchedCount: number;
  alreadyTrackedCount: number;
  discoveryNote: string;
  results: DiscoveredSubscriptionItem[];
}

export interface ScanTextResponse {
  linkedIdentifier: string | null;
  lookupType: string;
  extractorUsed: string;
  note: string;
  items: DiscoveredSubscriptionItem[];
}

export interface DiscoveryImportResponse {
  importedCount: number;
  skippedDuplicates: number;
  organizationId: string | null;
  organizationName: string | null;
  importedSubscriptions: Subscription[];
  importedLicenses: BusinessLicense[];
}


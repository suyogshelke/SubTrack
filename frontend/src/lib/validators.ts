import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const signupSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Enter a valid email address'),
  phoneNumber: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || v.replace(/[\s\-().+]/g, '').length >= 7,
      'Enter at least 7 digits for mobile number',
    ),
  password: z
    .string()
    .min(8, 'Use at least 8 characters')
    .regex(/[A-Z]/, 'Include at least one uppercase letter')
    .regex(/[0-9]/, 'Include at least one number'),
  accountType: z.enum(['PERSONAL', 'BUSINESS']),
  organizationName: z.string().optional(),
});

export const subscriptionFormSchema = z
  .object({
    name: z.string().min(2, 'Subscription name is required').max(80),
    provider: z.string().min(2, 'Service provider is required').max(60),
    categoryId: z.string().min(1, 'Select a category'),
    capabilityGroup: z.enum([
      'CLOUD_STORAGE',
      'VIDEO_STREAMING',
      'MUSIC_STREAMING',
      'AI_COPILOT',
      'DESIGN_SUITE',
      'DEV_PLATFORM',
      'PRODUCTIVITY_SUITE',
      'TEAM_CHAT',
      'FITNESS_WELLNESS',
      'SECURITY_VPN',
      'CRM_REVENUE',
      'OTHER',
    ]),
    amount: z.coerce
      .number()
      .positive('Amount must be greater than zero')
      .max(10000000, 'Amount exceeds maximum limit'),
    currency: z.enum(['INR', 'USD', 'EUR', 'GBP']),
    billingFrequency: z.enum([
      'WEEKLY',
      'MONTHLY',
      'QUARTERLY',
      'HALF_YEARLY',
      'YEARLY',
      'CUSTOM',
    ]),
    customIntervalDays: z.coerce.number().int().min(1).max(365).optional(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid start date required'),
    nextBillingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid billing date required'),
    paymentMethodLabel: z.string().min(2, 'Add a label (e.g. HDFC ••4219)').max(60),
    status: z.enum(['ACTIVE', 'PAUSED', 'CANCELLED', 'EXPIRED', 'TRIAL']),
    reminderEnabled: z.boolean(),
    reminderDaysBefore: z.coerce.number().int().min(0).max(30),
    notes: z.string().max(400).optional(),
    linkedEmail: z.string().max(190).optional(),
    linkedPhone: z.string().max(32).optional(),
  })
  .refine(
    (data) =>
      data.billingFrequency !== 'CUSTOM' ||
      (data.customIntervalDays !== undefined && data.customIntervalDays >= 1),
    {
      message: 'Custom frequency requires interval days >= 1',
      path: ['customIntervalDays'],
    },
  );

export const inviteMemberSchema = z.object({
  fullName: z.string().min(2, 'Employee name is required'),
  email: z.string().email('Valid corporate email required'),
  departmentId: z.string().min(1, 'Department is required'),
  role: z.enum(['ADMIN', 'FINANCE', 'MANAGER', 'MEMBER']),
});

export const createLicenseSchema = z.object({
  softwareName: z.string().min(2, 'Software name is required'),
  vendorName: z.string().min(2, 'Vendor name is required'),
  departmentId: z.string().min(1, 'Department is required'),
  licenseType: z.enum(['PER_SEAT', 'TEAM_FLAT']),
  totalLicenses: z.coerce.number().int().min(1, 'At least 1 seat required').max(10000),
  costPerLicense: z.coerce.number().positive('Cost must be positive'),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']),
  billingCycle: z.enum(['MONTHLY', 'QUARTERLY', 'YEARLY']),
  renewalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid renewal date required'),
});


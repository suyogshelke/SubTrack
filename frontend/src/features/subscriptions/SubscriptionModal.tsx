import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { subscriptionFormSchema } from '@/lib/validators';
import { useWorkspaceStore } from '@/store/workspaceStore';
import type { Subscription } from '@/types/domain';

type FormValues = z.infer<typeof subscriptionFormSchema>;

export function SubscriptionModal({
  open,
  onClose,
  editing,
}: {
  open: boolean;
  onClose: () => void;
  editing?: Subscription | null;
}) {
  const categories = useWorkspaceStore((s) => s.categories);
  const referenceDate = useWorkspaceStore((s) => s.referenceDate);
  const addSubscription = useWorkspaceStore((s) => s.addSubscription);
  const updateSubscription = useWorkspaceStore((s) => s.updateSubscription);

  const form = useForm<FormValues>({
    resolver: zodResolver(subscriptionFormSchema),
    defaultValues: {
      name: '',
      provider: '',
      categoryId: categories[0]?.id ?? 'cat-entertainment',
      capabilityGroup: 'VIDEO_STREAMING',
      amount: 499,
      currency: 'INR',
      billingFrequency: 'MONTHLY',
      customIntervalDays: 30,
      startDate: referenceDate,
      nextBillingDate: referenceDate,
      paymentMethodLabel: 'HDFC Millennia ••4219',
      status: 'ACTIVE',
      reminderEnabled: true,
      reminderDaysBefore: 3,
      notes: '',
      linkedEmail: '',
      linkedPhone: '',
    },
  });

  useEffect(() => {
    if (editing) {
      form.reset({
        name: editing.name,
        provider: editing.provider,
        categoryId: editing.categoryId,
        capabilityGroup: editing.capabilityGroup,
        amount: editing.amount,
        currency: editing.currency,
        billingFrequency: editing.billingFrequency,
        customIntervalDays: editing.customIntervalDays ?? 30,
        startDate: editing.startDate,
        nextBillingDate: editing.nextBillingDate,
        paymentMethodLabel: editing.paymentMethodLabel,
        status: editing.status,
        reminderEnabled: editing.reminderEnabled,
        reminderDaysBefore: editing.reminderDaysBefore,
        notes: editing.notes ?? '',
        linkedEmail: editing.linkedEmail ?? '',
        linkedPhone: editing.linkedPhone ?? '',
      });
    } else if (open) {
      form.reset({
        name: '',
        provider: '',
        categoryId: categories[0]?.id ?? 'cat-entertainment',
        capabilityGroup: 'OTHER',
        amount: 499,
        currency: 'INR',
        billingFrequency: 'MONTHLY',
        customIntervalDays: 30,
        startDate: referenceDate,
        nextBillingDate: referenceDate,
        paymentMethodLabel: 'HDFC Millennia ••4219',
        status: 'ACTIVE',
        reminderEnabled: true,
        reminderDaysBefore: 3,
        notes: '',
        linkedEmail: '',
        linkedPhone: '',
      });
    }
  }, [editing, open, categories, referenceDate, form]);

  const frequency = form.watch('billingFrequency');

  const onSubmit = form.handleSubmit((data) => {
    if (editing) {
      updateSubscription(editing.id, data);
    } else {
      addSubscription(data);
    }
    onClose();
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${editing.name}` : 'Add Subscription'}
      subtitle="Validated financial entry with multi-currency & custom billing frequency support."
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Subscription Name
            </label>
            <input
              type="text"
              placeholder="e.g. YouTube Premium"
              {...form.register('name')}
              className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent-primary)]"
            />
            {form.formState.errors.name && (
              <p className="mt-1 text-xs text-[var(--color-danger)]">
                {form.formState.errors.name.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Service Provider
            </label>
            <input
              type="text"
              placeholder="e.g. Google"
              {...form.register('provider')}
              className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent-primary)]"
            />
            {form.formState.errors.provider && (
              <p className="mt-1 text-xs text-[var(--color-danger)]">
                {form.formState.errors.provider.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Category
            </label>
            <select
              {...form.register('categoryId')}
              className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--bg-secondary)] px-3 py-2 text-sm outline-none focus:border-[var(--accent-primary)]"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Functional Capability (Overlap Detection)
            </label>
            <select
              {...form.register('capabilityGroup')}
              className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--bg-secondary)] px-3 py-2 text-sm outline-none focus:border-[var(--accent-primary)]"
            >
              <option value="CLOUD_STORAGE">Cloud Storage</option>
              <option value="VIDEO_STREAMING">Video Streaming</option>
              <option value="MUSIC_STREAMING">Music Streaming</option>
              <option value="AI_COPILOT">AI Assistant / Copilot</option>
              <option value="DESIGN_SUITE">Design Suite</option>
              <option value="DEV_PLATFORM">Developer Platform</option>
              <option value="PRODUCTIVITY_SUITE">Productivity &amp; Notes</option>
              <option value="FITNESS_WELLNESS">Fitness &amp; Wellness</option>
              <option value="SECURITY_VPN">Security &amp; VPN</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Amount
            </label>
            <input
              type="number"
              step="0.01"
              {...form.register('amount')}
              className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 font-numeric text-sm outline-none focus:border-[var(--accent-primary)]"
            />
            {form.formState.errors.amount && (
              <p className="mt-1 text-xs text-[var(--color-danger)]">
                {form.formState.errors.amount.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Currency (ISO 4217)
            </label>
            <select
              {...form.register('currency')}
              className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--bg-secondary)] px-3 py-2 font-numeric text-sm outline-none focus:border-[var(--accent-primary)]"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Billing Frequency
            </label>
            <select
              {...form.register('billingFrequency')}
              className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--bg-secondary)] px-3 py-2 text-sm outline-none focus:border-[var(--accent-primary)]"
            >
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
              <option value="QUARTERLY">Quarterly</option>
              <option value="HALF_YEARLY">Half-Yearly</option>
              <option value="YEARLY">Yearly</option>
              <option value="CUSTOM">Custom Interval (Days)</option>
            </select>
          </div>

          {frequency === 'CUSTOM' ? (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Custom Interval (Days)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                {...form.register('customIntervalDays')}
                className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 font-numeric text-sm outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                Status
              </label>
              <select
                {...form.register('status')}
                className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--bg-secondary)] px-3 py-2 text-sm outline-none focus:border-[var(--accent-primary)]"
              >
                <option value="ACTIVE">Active</option>
                <option value="TRIAL">Trial</option>
                <option value="PAUSED">Paused</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="EXPIRED">Expired</option>
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Start Date
            </label>
            <input
              type="date"
              {...form.register('startDate')}
              className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 font-numeric text-sm outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Next Billing Date
            </label>
            <input
              type="date"
              {...form.register('nextBillingDate')}
              className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 font-numeric text-sm outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Payment Method Label (Display Only)
            </label>
            <input
              type="text"
              placeholder="e.g. UPI Autopay • GPay"
              {...form.register('paymentMethodLabel')}
              className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Remind Days Before
            </label>
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                {...form.register('reminderEnabled')}
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
              <input
                type="number"
                min={0}
                max={30}
                {...form.register('reminderDaysBefore')}
                className="w-24 rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 font-numeric text-sm outline-none"
              />
              <span className="text-xs text-[var(--text-secondary)]">days prior</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Linked Email (Optional)
            </label>
            <input
              type="email"
              placeholder="e.g. suyog2551@gmail.com"
              {...form.register('linkedEmail')}
              className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Linked Mobile Number (Optional)
            </label>
            <input
              type="tel"
              placeholder="e.g. +91 82758 53597"
              {...form.register('linkedPhone')}
              className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
            Notes (Optional)
          </label>
          <textarea
            rows={2}
            placeholder="Seat info, cancellation link, or owner notes..."
            {...form.register('notes')}
            className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent-primary)]"
          />
        </div>

        <div className="flex justify-end gap-2.5 border-t border-[var(--glass-border)] pt-4">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{editing ? 'Save Changes' : 'Create Subscription'}</Button>
        </div>
      </form>
    </Modal>
  );
}


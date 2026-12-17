import type { NavigateFunction } from 'react-router-dom';
import { useThemeStore } from '@/store/themeStore';
import { useWorkspaceStore } from '@/store/workspaceStore';
import type { AiAction, CapabilityGroup } from '@/types/domain';

export const OPEN_ADD_SUBSCRIPTION_EVENT = 'subtrack:open-add-subscription';

const CATEGORY_TO_GROUP: Record<string, CapabilityGroup> = {
  'cat-entertainment': 'VIDEO_STREAMING',
  'cat-music': 'MUSIC_STREAMING',
  'cat-cloud': 'CLOUD_STORAGE',
  'cat-design': 'DESIGN_SUITE',
  'cat-developer': 'DEV_PLATFORM',
  'cat-ai': 'AI_COPILOT',
  'cat-productivity': 'PRODUCTIVITY_SUITE',
  'cat-fitness': 'FITNESS_WELLNESS',
};

/**
 * Executes UI navigation, theme/currency switches, and offline/demo state actions
 * returned by either Gemini AI or the local command engine.
 */
export function executeAiActions(
  actions: AiAction[] | undefined,
  navigate: NavigateFunction,
): void {
  if (!actions || actions.length === 0) return;

  const workspace = useWorkspaceStore.getState();
  const themeStore = useThemeStore.getState();
  const isBackendMode = workspace.session.backendMode;

  for (const action of actions) {
    switch (action.type) {
      case 'SWITCH_ENVIRONMENT': {
        if (action.environment) {
          workspace.setEnvironment(action.environment);
          navigate(
            action.route ||
              (action.environment === 'BUSINESS' ? '/app/business/dashboard' : '/app/dashboard'),
          );
        }
        break;
      }
      case 'NAVIGATE': {
        if (action.environment) {
          workspace.setEnvironment(action.environment);
        } else if (action.route?.startsWith('/app/business')) {
          workspace.setEnvironment('BUSINESS');
        } else if (
          action.route?.startsWith('/app/dashboard') ||
          action.route?.startsWith('/app/subscriptions') ||
          action.route?.startsWith('/app/calendar') ||
          action.route?.startsWith('/app/analytics')
        ) {
          workspace.setEnvironment('PERSONAL');
        }
        if (action.route) {
          navigate(action.route);
        }
        break;
      }
      case 'SET_THEME': {
        if (action.theme) {
          themeStore.setTheme(action.theme);
          workspace.pushToast({
            title: `Theme switched to ${action.theme} mode`,
            variant: 'info',
          });
        }
        break;
      }
      case 'SET_CURRENCY': {
        if (action.currency) {
          themeStore.setDisplayCurrency(action.currency);
          workspace.pushToast({
            title: `Currency lens updated to ${action.currency}`,
            variant: 'info',
          });
        }
        break;
      }
      case 'OPEN_ADD_SUBSCRIPTION': {
        workspace.setEnvironment('PERSONAL');
        navigate('/app/subscriptions?add=1');
        window.setTimeout(() => {
          window.dispatchEvent(new CustomEvent(OPEN_ADD_SUBSCRIPTION_EVENT));
        }, 60);
        break;
      }
      case 'CREATE_SUBSCRIPTION': {
        if (!isBackendMode && action.subscriptionName && action.amount && action.amount > 0) {
          const catId = action.categorySlug || 'cat-productivity';
          const today = new Date().toISOString().slice(0, 10);
          workspace.addSubscription({
            name: action.subscriptionName,
            provider: action.provider || action.subscriptionName,
            categoryId: catId,
            capabilityGroup: CATEGORY_TO_GROUP[catId] ?? 'OTHER',
            amount: action.amount,
            currency: action.currency || themeStore.displayCurrency,
            billingFrequency: action.billingFrequency || 'MONTHLY',
            startDate: today,
            nextBillingDate: today,
            paymentMethodLabel: 'Saved Card',
            status: 'ACTIVE',
            reminderEnabled: true,
            reminderDaysBefore: 3,
            notes: 'Created via SubTrack Robo AI',
          });
        }
        break;
      }
      case 'PAUSE_SUBSCRIPTION':
      case 'RESUME_SUBSCRIPTION':
      case 'CANCEL_SUBSCRIPTION': {
        if (!isBackendMode && action.subscriptionName) {
          const needle = action.subscriptionName.toLowerCase();
          const match = workspace.subscriptions.find(
            (s) =>
              s.name.toLowerCase().includes(needle) || s.provider.toLowerCase().includes(needle),
          );
          if (match) {
            const nextStatus =
              action.type === 'PAUSE_SUBSCRIPTION'
                ? 'PAUSED'
                : action.type === 'RESUME_SUBSCRIPTION'
                  ? 'ACTIVE'
                  : 'CANCELLED';
            workspace.setSubscriptionStatus(match.id, nextStatus);
          }
        }
        break;
      }
      case 'MARK_NOTIFICATIONS_READ': {
        if (!isBackendMode) {
          workspace.markAllNotificationsRead();
        }
        break;
      }
      default:
        break;
    }
  }
}


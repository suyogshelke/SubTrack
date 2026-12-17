import { useEffect, useState } from 'react';
import { Radio } from 'lucide-react';
import type { LiveQueryState } from '@neon/realtime/client';
import { Badge } from '@/components/ui/Badge';
import { getNeonRealtimeClient } from '@/lib/neonRealtime';
import { apiSealRealtimeSubscriptions } from '@/services/subtrackApi';
import { useWorkspaceStore } from '@/store/workspaceStore';

type BadgeStatus = LiveQueryState['status'] | 'idle';

export function NeonRealtimeBadge() {
  const backendMode = useWorkspaceStore((s) => s.session.backendMode);
  const hydrateFromBackend = useWorkspaceStore((s) => s.hydrateFromBackend);
  const [liveStatus, setLiveStatus] = useState<BadgeStatus>('idle');

  useEffect(() => {
    const client = getNeonRealtimeClient();
    if (!backendMode || !client) {
      setLiveStatus('idle');
      return;
    }

    let cancelled = false;
    let subscription: ReturnType<typeof client.subscribe> | null = null;
    let unsubState: (() => void) | null = null;
    let unsubUpdate: (() => void) | null = null;
    let refreshTimer: number | null = null;

    const connect = async () => {
      try {
        const sealed = await apiSealRealtimeSubscriptions();
        if (cancelled) return;

        subscription = client.subscribe(sealed);
        setLiveStatus(subscription.getState().status);

        unsubState = subscription.onStateChange((next) => {
          if (!cancelled) setLiveStatus(next.status);
        });

        unsubUpdate = subscription.onUpdate((update) => {
          if (!cancelled && update.type === 'changes') {
            void hydrateFromBackend();
          }
        });

        refreshTimer = window.setInterval(async () => {
          if (!subscription || cancelled) return;
          try {
            const renewed = await apiSealRealtimeSubscriptions();
            await subscription.renew(renewed);
          } catch {
            // Ignore transient refresh failure
          }
        }, 45_000);
      } catch {
        if (!cancelled) setLiveStatus('error');
      }
    };

    void connect();

    return () => {
      cancelled = true;
      if (refreshTimer !== null) window.clearInterval(refreshTimer);
      unsubState?.();
      unsubUpdate?.();
      subscription?.unsubscribe();
    };
  }, [backendMode, hydrateFromBackend]);

  if (!backendMode || liveStatus === 'idle') return null;

  const variant =
    liveStatus === 'live' ? 'success' : liveStatus === 'connecting' ? 'warning' : 'default';

  return (
    <Badge variant={variant} className="hidden sm:inline-flex">
      <Radio className="h-3 w-3" />
      Neon {liveStatus}
    </Badge>
  );
}

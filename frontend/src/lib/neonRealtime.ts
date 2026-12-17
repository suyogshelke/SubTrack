import { createRealtimeClient, type RealtimeClient } from '@neon/realtime/client';

const realtimeUrl = (import.meta.env.VITE_NEON_REALTIME_URL as string | undefined)?.trim();

let singletonClient: RealtimeClient | null = null;

export function getNeonRealtimeClient(): RealtimeClient | null {
  if (!realtimeUrl) return null;
  if (!singletonClient) {
    singletonClient = createRealtimeClient({ url: realtimeUrl });
  }
  return singletonClient;
}

export function isNeonRealtimeConfigured(): boolean {
  return Boolean(realtimeUrl);
}


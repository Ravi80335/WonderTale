// WonderTale — Subscription REST API Client
// Follows the same pattern as src/lib/api.ts

import type { SubscriptionInfo, SubscriptionTier } from '../types/subscription';

const BASE = import.meta.env.VITE_API_BASE ?? 'http://localhost:8000/api';

export async function getSubscription(userId: string): Promise<SubscriptionInfo | null> {
  const res = await fetch(`${BASE}/subscriptions/${userId}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`getSubscription failed: ${res.status}`);
  return res.json();
}

export async function activateTrial(
  userId: string,
  tier: SubscriptionTier,
): Promise<SubscriptionInfo> {
  const res = await fetch(`${BASE}/subscriptions/${userId}/activate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tier }),
  });
  if (!res.ok) throw new Error(`activateTrial failed: ${res.status}`);
  return res.json();
}

export async function cancelSubscription(userId: string): Promise<void> {
  const res = await fetch(`${BASE}/subscriptions/${userId}/cancel`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(`cancelSubscription failed: ${res.status}`);
}

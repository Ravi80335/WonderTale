// WonderTale — Subscription Context
// Provides subscription state throughout the app.
// Loaded on mount from the REST API; updated in real-time from WebSocket messages.

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { getSubscription, activateTrial, cancelSubscription } from '../lib/subscriptionApi';
import type { SubscriptionInfo, SubscriptionTier } from '../types/subscription';

interface SubscriptionContextValue {
  subscription: SubscriptionInfo | null;
  isLoading: boolean;
  /** Called from LivingStorybookScreen when a subscription_info WS message arrives. */
  handleSubscriptionUpdate: (info: SubscriptionInfo) => void;
  /** Activate or change trial tier. */
  activate: (tier: SubscriptionTier) => Promise<void>;
  /** Cancel active subscription. */
  cancel: () => Promise<void>;
  /** Force-refresh from REST API. */
  refresh: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const loadedRef = useRef(false);

  const load = async (uid: string) => {
    setIsLoading(true);
    try {
      const sub = await getSubscription(uid);
      setSubscription(sub);
    } catch {
      // Graceful: no subscription yet or DB unavailable
      setSubscription(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!userId || loadedRef.current) return;
    loadedRef.current = true;
    load(userId);
  }, [userId]);

  const handleSubscriptionUpdate = (info: SubscriptionInfo) => {
    setSubscription(info);
  };

  const activate = async (tier: SubscriptionTier) => {
    if (!userId) return;
    setIsLoading(true);
    try {
      const sub = await activateTrial(userId, tier);
      setSubscription(sub);
    } finally {
      setIsLoading(false);
    }
  };

  const cancel = async () => {
    if (!userId) return;
    setIsLoading(true);
    try {
      await cancelSubscription(userId);
      await load(userId);
    } finally {
      setIsLoading(false);
    }
  };

  const refresh = async () => {
    if (!userId) return;
    await load(userId);
  };

  return (
    <SubscriptionContext.Provider
      value={{ subscription, isLoading, handleSubscriptionUpdate, activate, cancel, refresh }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription(): SubscriptionContextValue {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) throw new Error('useSubscription must be used inside SubscriptionProvider');
  return ctx;
}

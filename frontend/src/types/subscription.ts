// WonderTale — Subscription Types
// Mirrors backend subscriptions/models.py

export type SubscriptionTier = 'basic' | 'plus';
export type SubscriptionStatus = 'trial' | 'active' | 'expired' | 'cancelled';

export interface SubscriptionInfo {
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  audio_mode_allowed: boolean;
  max_illustrations_per_story: number;
  stories_used_today: number;
  max_stories_per_day: number;
  trial_end: string | null;   // ISO 8601 datetime string
  days_left: number | null;   // null for non-trial statuses
  is_active: boolean;
}

// Static tier metadata for UI display
export const TIER_DETAILS: Record<SubscriptionTier, {
  name: string;
  price: number;
  features: string[];
  highlight?: boolean;
}> = {
  basic: {
    name: 'Basic',
    price: 5,
    features: [
      'Text-based stories',
      '1 illustration per story',
      'Up to 5 stories per day',
      'Research-grounded facts',
      'Accessibility text modes',
    ],
  },
  plus: {
    name: 'Plus',
    price: 20,
    highlight: true,
    features: [
      'Interactive audio mode (Gemini Live)',
      'Up to 3 illustrations per story',
      'Up to 5 stories per day',
      'Research-grounded facts',
      'Accessibility text modes',
      'Expressive character voices',
      'Barge-in & real-time interaction',
    ],
  },
};

// screens/SubscriptionScreen.tsx — Subscription tier selection and management

import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useSubscription } from '../context/SubscriptionContext';
import type { SubscriptionTier } from '../types/subscription';
import { TIER_DETAILS } from '../types/subscription';

export default function SubscriptionScreen() {
  const { setScreen } = useApp();
  const { subscription, isLoading, activate, cancel } = useSubscription();
  const [activating, setActivating] = useState<SubscriptionTier | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const handleActivate = async (tier: SubscriptionTier) => {
    setActivating(tier);
    setMessage(null);
    try {
      await activate(tier);
      setMessage({ text: `${TIER_DETAILS[tier].name} trial activated! Enjoy 30 days free.`, ok: true });
    } catch {
      setMessage({ text: 'Something went wrong. Please try again.', ok: false });
    } finally {
      setActivating(null);
    }
  };

  const handleCancel = async () => {
    if (!window.confirm('Cancel your subscription? You can re-activate any time.')) return;
    setCancelling(true);
    setMessage(null);
    try {
      await cancel();
      setMessage({ text: 'Subscription cancelled.', ok: true });
    } catch {
      setMessage({ text: 'Could not cancel. Please try again.', ok: false });
    } finally {
      setCancelling(false);
    }
  };

  const isCurrentTier = (tier: SubscriptionTier) =>
    subscription?.is_active && subscription.tier === tier;

  const statusLabel = () => {
    if (!subscription) return null;
    if (subscription.status === 'trial') {
      return `Free trial · ${subscription.days_left ?? 0} days remaining`;
    }
    if (subscription.status === 'active') return 'Active subscription';
    if (subscription.status === 'expired') return 'Trial expired';
    if (subscription.status === 'cancelled') return 'Cancelled';
    return null;
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'var(--wt-bg-secondary)',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 'calc(16px + env(safe-area-inset-top)) 24px 16px',
          borderBottom: '1px solid rgba(255,248,240,0.08)',
          position: 'sticky',
          top: 0,
          background: 'var(--wt-bg-secondary)',
          zIndex: 2,
        }}
      >
        <button
          onClick={() => setScreen('PARENT_DASHBOARD')}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'var(--wt-text-primary)',
            fontSize: 20,
            minWidth: 44,
            minHeight: 44,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          ←
        </button>
        <h1
          style={{
            fontFamily: 'var(--wt-font-primary)',
            fontSize: 18,
            fontWeight: 700,
            color: 'var(--wt-text-primary)',
          }}
        >
          Subscription
        </h1>
        <div style={{ width: 44 }} />
      </div>

      <div style={{ padding: '24px 20px', flex: 1, maxWidth: 520, margin: '0 auto', width: '100%' }}>
        {/* Trial badge */}
        <div
          style={{
            textAlign: 'center',
            marginBottom: 24,
          }}
        >
          <div
            style={{
              display: 'inline-block',
              background: 'rgba(255,193,7,0.12)',
              border: '1px solid rgba(255,193,7,0.3)',
              borderRadius: 20,
              padding: '6px 16px',
              fontFamily: 'var(--wt-font-primary)',
              fontSize: 13,
              color: 'var(--wt-accent-gold)',
              fontWeight: 600,
              marginBottom: 8,
            }}
          >
            30-day free trial · No credit card required
          </div>
          {subscription && (
            <div
              style={{
                fontFamily: 'var(--wt-font-primary)',
                fontSize: 13,
                color: subscription.is_active ? 'var(--wt-accent-sage)' : 'var(--wt-text-muted)',
                marginTop: 4,
              }}
            >
              {statusLabel()}
            </div>
          )}
        </div>

        {/* Status message */}
        {message && (
          <div
            style={{
              background: message.ok ? 'rgba(76,175,80,0.12)' : 'rgba(244,67,54,0.12)',
              border: `1px solid ${message.ok ? 'rgba(76,175,80,0.3)' : 'rgba(244,67,54,0.3)'}`,
              borderRadius: 8,
              padding: '10px 14px',
              marginBottom: 20,
              fontFamily: 'var(--wt-font-primary)',
              fontSize: 14,
              color: message.ok ? '#81c784' : '#e57373',
            }}
          >
            {message.text}
          </div>
        )}

        {/* Tier cards */}
        {(['basic', 'plus'] as SubscriptionTier[]).map((tier) => {
          const details = TIER_DETAILS[tier];
          const isCurrent = isCurrentTier(tier);
          const isHighlight = details.highlight;
          const busy = activating === tier || isLoading;

          return (
            <div
              key={tier}
              style={{
                background: isHighlight
                  ? 'linear-gradient(135deg, rgba(255,193,7,0.08), rgba(255,152,0,0.06))'
                  : 'var(--wt-bg-surface)',
                border: `1px solid ${isHighlight ? 'rgba(255,193,7,0.35)' : 'rgba(255,248,240,0.1)'}`,
                borderRadius: 'var(--wt-radius-md)',
                padding: '20px',
                marginBottom: 16,
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              {isHighlight && (
                <div
                  style={{
                    position: 'absolute',
                    top: 12,
                    right: 12,
                    background: 'var(--wt-accent-gold)',
                    color: '#1a1a2e',
                    fontSize: 10,
                    fontWeight: 700,
                    fontFamily: 'var(--wt-font-primary)',
                    padding: '2px 8px',
                    borderRadius: 10,
                    letterSpacing: '0.05em',
                  }}
                >
                  RECOMMENDED
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 4 }}>
                <span
                  style={{
                    fontFamily: 'var(--wt-font-display)',
                    fontSize: 24,
                    fontWeight: 800,
                    color: 'var(--wt-text-primary)',
                  }}
                >
                  {details.name}
                </span>
              </div>
              <div
                style={{
                  fontFamily: 'var(--wt-font-display)',
                  fontSize: 32,
                  fontWeight: 800,
                  color: isHighlight ? 'var(--wt-accent-gold)' : 'var(--wt-text-primary)',
                  marginBottom: 12,
                }}
              >
                ${details.price}
                <span
                  style={{
                    fontFamily: 'var(--wt-font-primary)',
                    fontSize: 14,
                    fontWeight: 400,
                    color: 'var(--wt-text-muted)',
                    marginLeft: 2,
                  }}
                >
                  / month
                </span>
              </div>

              <ul
                style={{
                  listStyle: 'none',
                  margin: '0 0 16px',
                  padding: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                {details.features.map((f) => (
                  <li
                    key={f}
                    style={{
                      fontFamily: 'var(--wt-font-primary)',
                      fontSize: 13,
                      color: 'var(--wt-text-secondary)',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 8,
                    }}
                  >
                    <span style={{ color: 'var(--wt-accent-gold)', flexShrink: 0, marginTop: 1 }}>✓</span>
                    {f}
                  </li>
                ))}
              </ul>

              {isCurrent ? (
                <div
                  style={{
                    width: '100%',
                    height: 44,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'rgba(255,248,240,0.06)',
                    borderRadius: 'var(--wt-radius-sm)',
                    fontFamily: 'var(--wt-font-primary)',
                    fontSize: 14,
                    fontWeight: 600,
                    color: 'var(--wt-accent-sage)',
                  }}
                >
                  Current plan ✓
                </div>
              ) : (
                <button
                  onClick={() => handleActivate(tier)}
                  disabled={busy}
                  style={{
                    width: '100%',
                    height: 44,
                    background: isHighlight ? 'var(--wt-accent-gold)' : 'var(--wt-bg-primary)',
                    color: isHighlight ? '#1a1a2e' : 'var(--wt-text-primary)',
                    fontFamily: 'var(--wt-font-primary)',
                    fontSize: 15,
                    fontWeight: 700,
                    borderRadius: 'var(--wt-radius-sm)',
                    border: isHighlight ? 'none' : '1px solid rgba(255,248,240,0.15)',
                    cursor: busy ? 'not-allowed' : 'pointer',
                    opacity: busy ? 0.6 : 1,
                    transition: 'opacity 200ms',
                  }}
                >
                  {activating === tier ? 'Activating…' : 'Start Free Trial'}
                </button>
              )}
            </div>
          );
        })}

        {/* Daily usage summary */}
        {subscription?.is_active && (
          <div
            style={{
              background: 'var(--wt-bg-surface)',
              borderRadius: 'var(--wt-radius-md)',
              padding: 16,
              marginBottom: 16,
            }}
          >
            <div
              style={{
                fontFamily: 'var(--wt-font-primary)',
                fontSize: 13,
                color: 'var(--wt-text-muted)',
                fontWeight: 600,
                marginBottom: 10,
              }}
            >
              TODAY'S USAGE
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span
                style={{
                  fontFamily: 'var(--wt-font-primary)',
                  fontSize: 14,
                  color: 'var(--wt-text-secondary)',
                }}
              >
                Stories generated
              </span>
              <span
                style={{
                  fontFamily: 'var(--wt-font-display)',
                  fontSize: 18,
                  fontWeight: 700,
                  color: 'var(--wt-text-primary)',
                }}
              >
                {subscription.stories_used_today} / {subscription.max_stories_per_day}
              </span>
            </div>
            <div
              style={{
                marginTop: 8,
                height: 4,
                background: 'rgba(255,248,240,0.08)',
                borderRadius: 2,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${(subscription.stories_used_today / subscription.max_stories_per_day) * 100}%`,
                  background: 'var(--wt-accent-gold)',
                  borderRadius: 2,
                  transition: 'width 400ms',
                }}
              />
            </div>
          </div>
        )}

        {/* Cancel link */}
        {subscription?.is_active && (
          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <button
              onClick={handleCancel}
              disabled={cancelling}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                fontFamily: 'var(--wt-font-primary)',
                fontSize: 13,
                color: 'var(--wt-text-muted)',
                textDecoration: 'underline',
                opacity: cancelling ? 0.5 : 1,
              }}
            >
              {cancelling ? 'Cancelling…' : 'Cancel subscription'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

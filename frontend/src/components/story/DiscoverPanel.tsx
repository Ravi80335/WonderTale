// components/story/DiscoverPanel.tsx
// Full-screen Discover overlay — "What We Learned" segments + interactive quiz
// Replaces the simpler ResearchOverlay with a richer child-friendly experience.

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import CompanionPlaceholder from '../CompanionPlaceholder';
import type { QuizQuestion } from '../../types';

interface Props {
  onDismiss: () => void;
  storySegments: string[];
  researchFact: string | null;
  quizQuestions: QuizQuestion[] | null;
  transcriptions?: string[];
}

// ── Quiz sub-component ─────────────────────────────────────────────────────────

interface QuizCardProps {
  question: QuizQuestion;
  index: number;
  total: number;
}

function QuizCard({ question, index, total }: QuizCardProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);
  const answered = selected !== null;
  const correct = selected === question.answer_idx;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.12, type: 'spring', stiffness: 220, damping: 24 }}
      style={{
        background: 'rgba(26,31,58,0.9)',
        border: '1.5px solid rgba(255,209,102,0.2)',
        borderRadius: 'var(--wt-radius-lg)',
        padding: '16px 16px 12px',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      {/* Question number + text */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        <span style={{
          flexShrink: 0,
          width: 26, height: 26,
          borderRadius: '50%',
          background: 'var(--wt-accent-amber)',
          color: 'var(--wt-text-on-accent)',
          fontFamily: 'var(--wt-font-display)',
          fontSize: 13, fontWeight: 700,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {index + 1}
        </span>
        <p style={{
          fontFamily: 'var(--wt-font-primary)', fontSize: 15, fontWeight: 600,
          color: 'var(--wt-text-primary)', lineHeight: 1.45, margin: 0,
        }}>
          {question.question}
        </p>
      </div>

      {/* Answer options */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        {question.options.map((opt, i) => {
          const isCorrect = i === question.answer_idx;
          const isSelected = i === selected;
          let bg = 'rgba(255,248,240,0.06)';
          let border = '1px solid rgba(255,248,240,0.12)';
          let color = 'var(--wt-text-primary)';
          if (answered) {
            if (isCorrect) {
              bg = 'rgba(100,220,130,0.18)';
              border = '1.5px solid rgba(100,220,130,0.55)';
              color = '#7EE8A2';
            } else if (isSelected) {
              bg = 'rgba(220,80,80,0.15)';
              border = '1.5px solid rgba(220,80,80,0.45)';
              color = '#F4887A';
            }
          }

          return (
            <motion.button
              key={i}
              whileTap={answered ? {} : { scale: 0.97 }}
              onClick={() => { if (!answered) setSelected(i); }}
              disabled={answered}
              style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '9px 12px',
                borderRadius: 'var(--wt-radius-md)',
                background: bg, border,
                cursor: answered ? 'default' : 'pointer',
                textAlign: 'left',
              }}
            >
              <span style={{
                flexShrink: 0, width: 22, height: 22, borderRadius: '50%',
                background: 'rgba(255,248,240,0.08)',
                border: '1px solid rgba(255,248,240,0.15)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: 'var(--wt-font-display)', fontSize: 11, fontWeight: 700,
                color: 'rgba(255,248,240,0.6)',
              }}>
                {String.fromCharCode(65 + i)}
              </span>
              <span style={{
                fontFamily: 'var(--wt-font-primary)', fontSize: 14,
                fontWeight: 500, color, lineHeight: 1.3,
              }}>
                {opt}
              </span>
              {answered && isCorrect && (
                <span style={{ marginLeft: 'auto', fontSize: 16 }}>✅</span>
              )}
              {answered && isSelected && !isCorrect && (
                <span style={{ marginLeft: 'auto', fontSize: 16 }}>❌</span>
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Result message */}
      <AnimatePresence>
        {answered && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            style={{
              fontFamily: 'var(--wt-font-primary)', fontSize: 13,
              color: correct ? '#7EE8A2' : 'var(--wt-text-muted)',
              margin: 0, lineHeight: 1.4,
            }}
          >
            {correct
              ? '⭐ Amazing! You got it!'
              : `The answer was "${question.options[question.answer_idx]}" — keep exploring!`}
          </motion.p>
        )}
      </AnimatePresence>

      {/* Hint toggle — only before answering */}
      {!answered && question.hint && (
        <div>
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={() => setShowHint(h => !h)}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              fontFamily: 'var(--wt-font-primary)', fontSize: 12,
              color: 'var(--wt-accent-amber)', padding: 0,
              display: 'flex', alignItems: 'center', gap: 4,
            }}
          >
            <span>{showHint ? '🔍 Hide clue' : '💡 Show a clue'}</span>
          </motion.button>
          <AnimatePresence>
            {showHint && (
              <motion.p
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                style={{
                  fontFamily: 'var(--wt-font-primary)', fontSize: 12,
                  color: 'var(--wt-text-muted)', margin: '6px 0 0',
                  fontStyle: 'italic', lineHeight: 1.4,
                }}
              >
                💡 {question.hint}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Progress tag */}
      <p style={{
        fontFamily: 'var(--wt-font-primary)', fontSize: 11,
        color: 'rgba(255,248,240,0.3)', margin: 0, textAlign: 'right',
      }}>
        Question {index + 1} of {total}
      </p>
    </motion.div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

export default function DiscoverPanel({
  onDismiss,
  storySegments,
  researchFact,
  quizQuestions,
  transcriptions = [],
}: Props) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{
        position: 'absolute', inset: 0,
        zIndex: 'var(--wt-z-modal)' as unknown as number,
        display: 'flex', flexDirection: 'column',
        background: 'rgba(10,10,22,0.82)',
        backdropFilter: 'blur(8px)',
        overflowY: 'auto',
        scrollbarWidth: 'none',
      }}
    >
      {/* Header */}
      <motion.div
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', damping: 20 }}
        style={{
          position: 'sticky', top: 0,
          background: 'rgba(10,10,22,0.95)',
          backdropFilter: 'blur(12px)',
          padding: '16px 20px 12px',
          display: 'flex', alignItems: 'center', gap: 12,
          borderBottom: '1px solid rgba(255,209,102,0.15)',
          zIndex: 2,
        }}
      >
        <CompanionPlaceholder state="story_curious" size={44} />
        <div>
          <p style={{
            fontFamily: 'var(--wt-font-display)', fontSize: 18, fontWeight: 700,
            color: 'var(--wt-accent-gold)', margin: 0, lineHeight: 1.2,
          }}>
            Discover ✦
          </p>
          <p style={{
            fontFamily: 'var(--wt-font-primary)', fontSize: 12,
            color: 'var(--wt-text-muted)', margin: 0,
          }}>
            What we learned in the story
          </p>
        </div>
        <motion.button
          whileTap={{ scale: 0.93 }}
          onClick={onDismiss}
          style={{
            marginLeft: 'auto',
            width: 36, height: 36, borderRadius: '50%',
            background: 'rgba(255,248,240,0.07)',
            border: '1px solid rgba(255,248,240,0.15)',
            color: 'var(--wt-text-muted)', fontSize: 18,
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
          aria-label="Close Discover panel"
        >
          ×
        </motion.button>
      </motion.div>

      {/* Body */}
      <div style={{ padding: '20px 20px 32px', display: 'flex', flexDirection: 'column', gap: 24 }}>

        {/* ── Section 1: Story recap ── */}
        {(storySegments.length > 0 || researchFact) && (
          <section>
            <p style={{
              fontFamily: 'var(--wt-font-display)', fontSize: 13, fontWeight: 700,
              color: 'var(--wt-accent-amber)', letterSpacing: '0.08em',
              textTransform: 'uppercase', margin: '0 0 12px',
            }}>
              📖 What Happened
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {storySegments.map((seg, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.07 }}
                  style={{
                    background: 'rgba(45,53,97,0.6)',
                    border: '1px solid rgba(255,248,240,0.08)',
                    borderRadius: 'var(--wt-radius-md)',
                    padding: '12px 14px',
                    display: 'flex', gap: 10, alignItems: 'flex-start',
                  }}
                >
                  <span style={{ fontSize: 18, flexShrink: 0, lineHeight: 1.4 }}>
                    {['🌟', '🗺️', '🦋', '🏆', '✨'][i % 5]}
                  </span>
                  <p style={{
                    fontFamily: 'var(--wt-font-primary)', fontSize: 14,
                    color: 'var(--wt-text-primary)', lineHeight: 1.55, margin: 0,
                  }}>
                    {seg}
                  </p>
                </motion.div>
              ))}

              {/* Research fact callout */}
              {researchFact && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: storySegments.length * 0.07 + 0.1 }}
                  style={{
                    background: 'rgba(26,31,58,0.95)',
                    border: '2px solid rgba(255,209,102,0.35)',
                    borderRadius: 'var(--wt-radius-lg)',
                    padding: '14px 16px',
                    display: 'flex', gap: 12, alignItems: 'center',
                  }}
                >
                  <span style={{ fontSize: 28, flexShrink: 0 }}>🔬</span>
                  <div>
                    <p style={{
                      fontFamily: 'var(--wt-font-display)', fontSize: 11, fontWeight: 700,
                      color: 'var(--wt-accent-amber)', letterSpacing: '0.07em',
                      textTransform: 'uppercase', margin: '0 0 4px',
                    }}>
                      Real Fact!
                    </p>
                    <p style={{
                      fontFamily: 'var(--wt-font-primary)', fontSize: 14, fontWeight: 600,
                      color: 'var(--wt-accent-gold)', lineHeight: 1.5, margin: 0,
                    }}>
                      {researchFact}
                    </p>
                  </div>
                </motion.div>
              )}
            </div>
          </section>
        )}

        {/* ── Section 2: WonderTale Said ── */}
        {transcriptions.length > 0 && (
          <section>
            <p style={{
              fontFamily: 'var(--wt-font-display)', fontSize: 13, fontWeight: 700,
              color: 'var(--wt-accent-amber)', letterSpacing: '0.08em',
              textTransform: 'uppercase', margin: '0 0 12px',
            }}>
              💬 WonderTale Said
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {transcriptions.map((t, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.06 }}
                  style={{
                    background: 'rgba(139,159,212,0.1)',
                    border: '1px solid rgba(139,159,212,0.2)',
                    borderRadius: 'var(--wt-radius-md)',
                    padding: '10px 14px',
                    display: 'flex', gap: 10, alignItems: 'flex-start',
                  }}
                >
                  <span style={{ fontSize: 16, flexShrink: 0, lineHeight: 1.5 }}>✦</span>
                  <p style={{
                    fontFamily: 'var(--wt-font-primary)', fontSize: 14,
                    color: 'var(--wt-text-secondary)', lineHeight: 1.55, margin: 0,
                    fontStyle: 'italic',
                  }}>
                    {t}
                  </p>
                </motion.div>
              ))}
            </div>
          </section>
        )}

        {/* ── Section 3: Quiz ── */}
        {quizQuestions && quizQuestions.length > 0 && (
          <section>
            <p style={{
              fontFamily: 'var(--wt-font-display)', fontSize: 13, fontWeight: 700,
              color: 'var(--wt-accent-amber)', letterSpacing: '0.08em',
              textTransform: 'uppercase', margin: '0 0 12px',
            }}>
              🧠 Quiz Time!
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {quizQuestions.map((q, i) => (
                <QuizCard key={i} question={q} index={i} total={quizQuestions.length} />
              ))}
            </div>
          </section>
        )}

        {/* Loading state — quiz not arrived yet */}
        {(!quizQuestions || quizQuestions.length === 0) && storySegments.length > 0 && (
          <motion.div
            animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 1.8, repeat: Infinity }}
            style={{
              textAlign: 'center',
              fontFamily: 'var(--wt-font-primary)', fontSize: 13,
              color: 'var(--wt-text-muted)', padding: '8px 0',
            }}
          >
            🧠 Quiz loading...
          </motion.div>
        )}

      </div>

      {/* Sticky footer */}
      <div style={{
        position: 'sticky', bottom: 0,
        background: 'rgba(10,10,22,0.95)',
        backdropFilter: 'blur(12px)',
        padding: '12px 20px calc(12px + env(safe-area-inset-bottom))',
        borderTop: '1px solid rgba(255,209,102,0.12)',
      }}>
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={onDismiss}
          style={{
            width: '100%', height: 48,
            borderRadius: 'var(--wt-radius-full)',
            background: 'rgba(255,248,240,0.07)',
            border: '1px solid rgba(255,248,240,0.15)',
            color: 'var(--wt-text-primary)', cursor: 'pointer',
            fontFamily: 'var(--wt-font-primary)', fontSize: 15, fontWeight: 500,
          }}
        >
          Back to story ✦
        </motion.button>
      </div>
    </motion.div>
  );
}

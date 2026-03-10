// components/story/DiscoverPanel.tsx
// Bottom-sheet Discover panel focused on quiz navigation.

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { QuizQuestion, QuizProgressEntry } from '../../types';

interface Props {
  onDismiss: () => void;
  storySegments: string[];
  researchFact: string | null;
  quizQuestions: QuizQuestion[] | null;
  transcriptions?: string[];
  onQuestionChange?: (index: number) => void;
  onUserActivity?: () => void;
  revealAnswerSignal?: number;
  onActiveQuestionAnsweredChange?: (answered: boolean) => void;
  quizProgress?: Record<number, QuizProgressEntry>;
  onQuizAnswer?: (questionIdx: number, selectedIdx: number, isCorrect: boolean, revealed: boolean) => void;
}

// ── Quiz sub-component ─────────────────────────────────────────────────────────

interface QuizCardProps {
  question: QuizQuestion;
  index: number;
  total: number;
  onUserActivity?: () => void;
  revealAnswerSignal?: number;
  onAnsweredChange?: (answered: boolean) => void;
  initialSelected?: number | null;
  initialAnsweredByReveal?: boolean;
  onSelect?: (questionIdx: number, selectedIdx: number, isCorrect: boolean, revealed: boolean) => void;
}

function QuizCard({
  question,
  index,
  total,
  onUserActivity,
  revealAnswerSignal = 0,
  onAnsweredChange,
  initialSelected = null,
  initialAnsweredByReveal = false,
  onSelect,
}: QuizCardProps) {
  const [selected, setSelected] = useState<number | null>(initialSelected);
  const [answeredByReveal, setAnsweredByReveal] = useState(initialAnsweredByReveal);
  const answered = selected !== null;
  const correct = selected === question.answer_idx;
  const lastRevealSignalRef = useRef(revealAnswerSignal);

  // Restore saved progress when it arrives async (DB fetch completes after mount)
  useEffect(() => {
    if (initialSelected !== null && selected === null) {
      setSelected(initialSelected);
      setAnsweredByReveal(initialAnsweredByReveal ?? false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSelected]);

  useEffect(() => {
    if (revealAnswerSignal === lastRevealSignalRef.current) return;
    lastRevealSignalRef.current = revealAnswerSignal;
    if (selected !== null) return;
    const revealedIdx = question.answer_idx;
    setSelected(revealedIdx);
    setAnsweredByReveal(true);
    onSelect?.(index, revealedIdx, true, true);
  }, [question.answer_idx, revealAnswerSignal, selected, index, onSelect]);

  useEffect(() => {
    onAnsweredChange?.(answered);
  }, [answered, onAnsweredChange]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.12, type: "spring", stiffness: 220, damping: 24 }}
      style={{
        background: "var(--wt-bg-glass)",
        border: "1px solid var(--wt-text-muted)",
        borderRadius: "var(--wt-radius-lg)",
        padding: "16px 16px 12px",
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      {/* Question number + text */}
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        <span
          style={{
            flexShrink: 0,
            width: 26,
            height: 26,
            borderRadius: "50%",
            background: "var(--wt-accent-amber)",
            color: "var(--wt-text-on-accent)",
            fontFamily: "var(--wt-font-display)",
            fontSize: 13,
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {index + 1}
        </span>
        <p
          style={{
            fontFamily: "var(--wt-font-primary)",
            fontSize: 15,
            fontWeight: 600,
            color: "var(--wt-text-primary)",
            lineHeight: 1.45,
            margin: 0,
          }}
        >
          {question.question}
        </p>
      </div>

      {/* Answer options */}
      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        {question.options.map((opt, i) => {
          const isCorrect = i === question.answer_idx;
          const isSelected = i === selected;
          let bg = "var(--wt-bg-surface)";
          let border = "1px solid rgba(251, 164, 60, 0.22)";
          let color = "var(--wt-text-primary)";
          if (answered) {
            if (isCorrect) {
              bg = "rgba(100,220,130,0.18)";
              border = "1.5px solid rgba(100,220,130,0.55)";
              color = "#7EE8A2";
            } else if (isSelected) {
              bg = "rgba(220,80,80,0.15)";
              border = "1.5px solid rgba(220,80,80,0.45)";
              color = "#F4887A";
            }
          }

          return (
            <motion.button
              key={i}
              whileHover={answered ? {} : { scale: 1.01, y: -1 }}
              whileTap={answered ? {} : { scale: 0.97 }}
              onClick={() => {
                if (answered) return;
                onUserActivity?.();
                setAnsweredByReveal(false);
                setSelected(i);
                onSelect?.(index, i, i === question.answer_idx, false);
              }}
              disabled={answered}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "9px 12px",
                borderRadius: "var(--wt-radius-md)",
                background: bg,
                border,
                cursor: answered ? "default" : "pointer",
                textAlign: "left",
                boxShadow: answered ? "none" : "0 3px 10px rgba(0,0,0,0.16)",
              }}
            >
              <span
                style={{
                  flexShrink: 0,
                  width: 22,
                  height: 22,
                  borderRadius: "50%",
                  background: "rgba(13, 13, 26, 0.35)",
                  border: "1px solid rgba(251, 164, 60, 0.3)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: "var(--wt-font-display)",
                  fontSize: 11,
                  fontWeight: 700,
                  color: "var(--wt-text-muted)",
                }}
              >
                {String.fromCharCode(65 + i)}
              </span>
              <span
                style={{
                  fontFamily: "var(--wt-font-primary)",
                  fontSize: 14,
                  fontWeight: 500,
                  color,
                  lineHeight: 1.3,
                }}
              >
                {opt}
              </span>
              {answered && isCorrect && <span style={{ marginLeft: "auto", fontSize: 16 }}>✅</span>}
              {answered && isSelected && !isCorrect && <span style={{ marginLeft: "auto", fontSize: 16 }}>❌</span>}
            </motion.button>
          );
        })}
      </div>

      {/* Result message */}
      <AnimatePresence>
        {answered && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            style={{
              fontFamily: "var(--wt-font-primary)",
              fontSize: 13,
              color: correct ? "#7EE8A2" : "var(--wt-text-muted)",
              margin: 0,
              lineHeight: 1.4,
            }}
          >
            {correct && answeredByReveal
              ? "✅ Revealed: this is the correct answer."
              : correct
                ? "⭐ Amazing! You got it!"
                : `The answer was "${question.options[question.answer_idx]}" — keep exploring!`}
          </motion.p>
        )}
      </AnimatePresence>

      {/* Progress tag */}
      <p
        style={{
          fontFamily: "var(--wt-font-primary)",
          fontSize: 11,
          color: "rgba(255,248,240,0.3)",
          margin: 0,
          textAlign: "right",
        }}
      >
        Question {index + 1} of {total}
      </p>
    </motion.div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

export default function DiscoverPanel({
  onDismiss,
  quizQuestions,
  onQuestionChange,
  onUserActivity,
  revealAnswerSignal = 0,
  onActiveQuestionAnsweredChange,
  quizProgress = {},
  onQuizAnswer,
}: Props) {
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const hasQuiz = !!quizQuestions && quizQuestions.length > 0;

  useEffect(() => {
    if (!hasQuiz) return;
    if (activeQuestionIdx > quizQuestions!.length - 1) {
      setActiveQuestionIdx(0);
      onQuestionChange?.(0);
    }
  }, [activeQuestionIdx, hasQuiz, onQuestionChange, quizQuestions]);

  const goToQuestion = (idx: number) => {
    if (!quizQuestions || quizQuestions.length === 0) return;
    const nextIdx = Math.max(0, Math.min(quizQuestions.length - 1, idx));
    setActiveQuestionIdx(nextIdx);
    onQuestionChange?.(nextIdx);
  };

  const currentQuestion = hasQuiz ? quizQuestions![activeQuestionIdx] : null;
  const currentProgress = quizProgress[activeQuestionIdx] ?? null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, pointerEvents: "none" }}
      style={{
        position: "absolute",
        inset: 0,
        zIndex: "var(--wt-z-modal)" as unknown as number,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "flex-end",
        // background: "var(--wt-bg-overlay)",
        backdropFilter: "blur(3px)",
      }}
      onClick={onDismiss}
    >
      <motion.div
        initial={{ y: 28, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 24, opacity: 0 }}
        transition={{ type: "spring", damping: 24 }}
        style={{
          width: "100%",
          maxHeight: "72vh",
          borderTopLeftRadius: "var(--wt-radius-lg)",
          borderTopRightRadius: "var(--wt-radius-lg)",
          background: "var(--wt-bg-secondary)",
          backdropFilter: "blur(12px)",
          borderTop: "1px solid var(--wt-accent-amber)",
          overflowY: "auto",
          scrollbarWidth: "none",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ padding: "12px 20px 20px", display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ width: 54, height: 5, borderRadius: 999, margin: "0 auto", background: "var(--wt-text-muted)" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <p
              style={{
                fontFamily: "var(--wt-font-display)",
                fontSize: 18,
                fontWeight: 700,
                color: "var(--wt-accent-gold)",
                margin: 0,
                lineHeight: 1.2,
              }}
            >
              Discover Quiz ✦
            </p>
            <p
              style={{
                fontFamily: "var(--wt-font-primary)",
                fontSize: 12,
                color: "var(--wt-text-muted)",
                margin: 0,
              }}
            >
              One question at a time
            </p>
          </div>

          {currentQuestion && (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeQuestionIdx}
                initial={{ x: 20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -20, opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <QuizCard
                  question={currentQuestion}
                  index={activeQuestionIdx}
                  total={quizQuestions!.length}
                  onUserActivity={onUserActivity}
                  revealAnswerSignal={revealAnswerSignal}
                  onAnsweredChange={onActiveQuestionAnsweredChange}
                  initialSelected={currentProgress?.selected_idx ?? null}
                  initialAnsweredByReveal={currentProgress?.revealed ?? false}
                  onSelect={onQuizAnswer}
                />
              </motion.div>
            </AnimatePresence>
          )}

          {!hasQuiz && (
            <motion.div
              animate={{ opacity: [0.4, 1, 0.4] }}
              transition={{ duration: 1.8, repeat: Infinity }}
              style={{
                textAlign: "center",
                fontFamily: "var(--wt-font-primary)",
                fontSize: 13,
                color: "var(--wt-text-muted)",
                padding: "18px 0 10px",
              }}
            >
              🧠 Quiz loading...
            </motion.div>
          )}

          <div style={{ display: "flex", gap: 10 }}>
            <motion.button
              whileHover={!hasQuiz || activeQuestionIdx === 0 ? {} : { scale: 1.01, y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                onUserActivity?.();
                goToQuestion(activeQuestionIdx - 1);
              }}
              disabled={!hasQuiz || activeQuestionIdx === 0}
              style={{
                flex: 1,
                height: 44,
                borderRadius: "var(--wt-radius-full)",
                background: "var(--wt-bg-surface)",
                border: "1px solid var(--wt-text-muted)",
                color: "var(--wt-text-primary)",
                cursor: "pointer",
                fontFamily: "var(--wt-font-primary)",
                fontSize: 14,
                fontWeight: 500,
                opacity: !hasQuiz || activeQuestionIdx === 0 ? 0.45 : 1,
              }}
            >
              Previous
            </motion.button>
            <motion.button
              whileHover={!hasQuiz || activeQuestionIdx >= quizQuestions!.length - 1 ? {} : { scale: 1.01, y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                onUserActivity?.();
                goToQuestion(activeQuestionIdx + 1);
              }}
              disabled={!hasQuiz || activeQuestionIdx >= quizQuestions!.length - 1}
              style={{
                flex: 1,
                height: 44,
                borderRadius: "var(--wt-radius-full)",
                background: "var(--wt-bg-surface)",
                border: "1px solid var(--wt-text-muted)",
                color: "var(--wt-text-primary)",
                cursor: "pointer",
                fontFamily: "var(--wt-font-primary)",
                fontSize: 14,
                fontWeight: 500,
                opacity: !hasQuiz || activeQuestionIdx >= quizQuestions!.length - 1 ? 0.45 : 1,
              }}
            >
              Next
            </motion.button>
          </div>

          <motion.button
            whileHover={{ scale: 1.01, y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={onDismiss}
            style={{
              width: "100%",
              height: 46,
              borderRadius: "var(--wt-radius-full)",
              background: "transparent",
              border: "1px solid rgba(139, 136, 152, 0.45)",
              color: "var(--wt-text-muted)",
              cursor: "pointer",
              fontFamily: "var(--wt-font-primary)",
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            Back to story ✦
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}

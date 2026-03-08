import type { QuizProgressEntry } from '../types';

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000/api";

export async function saveQuizAnswer(
  storyId: string,
  questionIdx: number,
  selectedIdx: number,
  isCorrect: boolean,
  revealed: boolean,
): Promise<void> {
  try {
    await fetch(`${API_BASE}/quiz/${storyId}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question_idx: questionIdx,
        selected_idx: selectedIdx,
        is_correct: isCorrect,
        revealed,
      }),
    });
  } catch {
    // Non-fatal — quiz progress saving is best-effort
  }
}

export async function getQuizProgress(storyId: string): Promise<QuizProgressEntry[]> {
  try {
    const res = await fetch(`${API_BASE}/quiz/${storyId}/progress`);
    if (!res.ok) return [];
    return res.json();
  } catch {
    return [];
  }
}

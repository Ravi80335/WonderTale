// Quiz progress retrieval is included in getStoryDetails() via GET /api/stories/{user_id}/{story_id}.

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

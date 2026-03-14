import type { ChildProfile, RecentStory, StoryChoiceOption, QuizQuestion, QuizProgressEntry } from "../types";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000/api";

/**
 * Get profile for a given user ID, including subscription status.
 */
export async function getProfile(userId: string): Promise<ChildProfile | null> {
  const res = await fetch(`${API_BASE}/profiles/${userId}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API Error: ${res.status}`);
  return res.json();
}

/**
 * Create or update a profile
 */
export async function updateProfile(userId: string, profile: ChildProfile): Promise<void> {
  const res = await fetch(`${API_BASE}/profiles/${userId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });
  if (!res.ok) throw new Error(`API Error: ${res.status}`);
}

/**
 * Explicit create profile alias
 */
export async function createProfile(userId: string, profile: ChildProfile): Promise<void> {
  return updateProfile(userId, profile);
}

/**
 * List all completed stories for a user
 */
export async function listStories(userId: string): Promise<RecentStory[]> {
  const res = await fetch(`${API_BASE}/stories/${userId}`);
  if (!res.ok) throw new Error(`API Error: ${res.status}`);
  return res.json();
}

/**
 * Get full story details for replay, including saved quiz progress.
 */
export async function getStoryDetails(
  userId: string,
  storyId: string,
): Promise<{
  id: string;
  title: string;
  summary: string;
  themes: string[];
  factsCount: number;
  completedAt: string;
  thumbnailUrl: string | null;
  segments: string[];
  illustrations: string[];
  chapters: { chapterIndex: number; startSegmentIndex: number }[];
  choices: StoryChoiceOption[];
  quiz: QuizQuestion[];
  research: { topic: string; facts: string[] } | null;
  quizProgress: QuizProgressEntry[];
}> {
  const res = await fetch(`${API_BASE}/stories/${userId}/${storyId}`);
  if (!res.ok) throw new Error(`API Error: ${res.status}`);
  return res.json();
}

/**
 * Delete a story
 */
export async function deleteStory(storyId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/stories/${storyId}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error(`API Error: ${res.status}`);
}

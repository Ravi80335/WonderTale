// lib/storage.ts — Child profile + story history persistence

import type { ChildProfile, RecentStory } from '../types';

const PROFILE_KEY = 'wt_child_profile';
const STORIES_KEY = 'wt_stories';
const ONBOARDED_KEY = 'wt_onboarded';

export const DEFAULT_PROFILE: ChildProfile = {
  name: '',
  age: 6,
  interests: [],
  companionName: 'Spark',
  accessibility: {
    dyslexiaMode: false,
    adhdPacing: false,
    autismStructure: false,
    readingLevel: 2,
    alwaysReadAloud: true,
    sessionTimerMinutes: 15,
  },
  progress: {
    storiesCompleted: 0,
    factsDiscovered: 0,
    themesUsed: {},
    unlockedThemes: [],
    unlockedAccessories: [],
    companionOptions: ['spark'],
    gardenPlants: [],
    gardenDecorations: [],
  },
};

export function saveProfile(profile: ChildProfile): void {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export function loadProfile(): ChildProfile | null {
  const raw = localStorage.getItem(PROFILE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ChildProfile;
  } catch {
    return null;
  }
}

export function hasOnboarded(): boolean {
  return localStorage.getItem(ONBOARDED_KEY) === 'true';
}

export function markOnboarded(): void {
  localStorage.setItem(ONBOARDED_KEY, 'true');
}

export function saveStory(story: RecentStory): void {
  const stories = loadStories();
  // Put newest first, cap at 50 (constellation layout supports 21 visible; rest stored for history)
  const updated = [story, ...stories.filter((s) => s.id !== story.id)].slice(0, 50);
  localStorage.setItem(STORIES_KEY, JSON.stringify(updated));
}

export function loadStories(): RecentStory[] {
  const raw = localStorage.getItem(STORIES_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as RecentStory[];
  } catch {
    return [];
  }
}

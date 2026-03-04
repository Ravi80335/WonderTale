// lib/suggestionsApi.ts — Fetch pre-generated story suggestions from the backend.
//
// The backend's suggestion scheduler refreshes these once per timezone group per day.
// This module detects the user's rough timezone and requests region-specific suggestions.

import type { Suggestion } from '../screens/home/types';

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? 'http://localhost:8000/api';

/**
 * Map the user's IANA timezone to one of the three scheduler regions.
 * Defaults to 'europe' when no match is found.
 */
function detectRegion(): string {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (tz.startsWith('America/') || tz.startsWith('US/') || tz.startsWith('Canada/')) {
    return 'america';
  }
  if (
    tz.startsWith('Asia/') ||
    tz.startsWith('Indian/') ||
    tz.startsWith('Pacific/Auckland') ||
    tz.startsWith('Australia/')
  ) {
    return 'asia';
  }
  return 'europe';
}

/**
 * Fetch pre-generated story suggestions for the user's timezone region.
 * Returns an empty array on any network or parse error so the caller can
 * silently fall back to static suggestions.
 */
export async function fetchSuggestions(): Promise<Suggestion[]> {
  try {
    const region = detectRegion();
    const res = await fetch(`${API_BASE}/suggestions?region=${region}`);
    if (!res.ok) return [];
    const data = (await res.json()) as { suggestions?: unknown };
    if (!Array.isArray(data.suggestions)) return [];
    // Validate shape: keep only items that have all four required fields
    return (data.suggestions as unknown[]).filter(
      (s): s is Suggestion =>
        typeof s === 'object' &&
        s !== null &&
        'emoji' in s &&
        'summary' in s &&
        'punchline' in s &&
        'topic' in s,
    );
  } catch {
    return [];
  }
}

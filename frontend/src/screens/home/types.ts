// screens/home/types.ts — shared types for HomeScreen sub-components

export type MascotAnim = 'idle' | 'lookaround' | 'joy';

export interface Suggestion {
  emoji: string;
  summary: string;    // 1–2 line teaser (dimmer)
  punchline: string;  // strong line
  topic: string;
}

// screens/home/constants.ts — static data and helpers for HomeScreen

import type { Suggestion } from './types';

export function getGreeting(name: string): { main: string; sub: string } {
  const h = new Date().getHours();
  if (h >= 5  && h < 12) return { main: `Good morning, ${name}! ✦`, sub: 'Ready for an adventure today?' };
  if (h >= 12 && h < 17) return { main: `Good afternoon, ${name}! ✦`, sub: "Let's explore a story together!" };
  if (h >= 17 && h < 19) return { main: `Good evening, ${name}! ✦`, sub: 'Story time is coming soon…' };
  if (h >= 19 && h < 20) return { main: `Story time, ${name}! ✦`, sub: 'What shall we dream about tonight?' };
  return { main: `Ready for bed, ${name}? ✦`, sub: 'One last magical story before sleep…' };
}

export const SUGGESTIONS: Suggestion[] = [
  { emoji: '🐉', summary: 'A brave little dragon keeps the biggest secret — every time he tries to breathe fire, he sneezes glitter instead.',  punchline: "who's afraid of fire",   topic: 'a brave dragon who is secretly afraid of fire' },
  { emoji: '🚀', summary: 'Far beyond the stars, an astronaut lands on a world where every mountain hums and every raindrop plays a melody.',   punchline: 'a planet made of music', topic: 'an astronaut who discovers a planet made entirely of music' },
  { emoji: '🦕', summary: 'The smallest dinosaur in the whole valley is about to prove that the biggest adventures come in the tiniest packages.', punchline: 'a very BIG adventure',   topic: 'a tiny dinosaur on a surprisingly big adventure' },
  { emoji: '📚', summary: 'At midnight the shelves creak, pages flutter, and every character steps out of their story to roam the library halls.', punchline: 'every book is alive',    topic: 'a magic library where books come to life at night' },
  { emoji: '🌊', summary: 'She can out-swim any shark and talk to whales — but more than anything, she longs to feel the sun-warmed sand on her feet.', punchline: 'to walk on land',  topic: 'a mermaid who dreams of exploring the world above the sea' },
];

// Pre-computed once — no flicker on re-render
export const STARS = Array.from({ length: 18 }, (_, i) => ({
  w:    1.2 + ((i * 1.7) % 2.0),
  left: ((i * 11.3 + 3) % 96),
  top:  ((i * 7.9  + 5) % 62),
  op:   0.16 + ((i % 5) * 0.11),
  dur:  2.2 + (i % 3),
  del:  (i * 0.35) % 2.4,
}));

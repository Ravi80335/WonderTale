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

// Full pool of 30 story seeds — 6 are randomly chosen each session.
// Also used as the fallback when the dynamic API is unavailable.
export const SUGGESTIONS: Suggestion[] = [
  // ── Fantasy & Magic ──────────────────────────────────────────────────────
  { emoji: '🐉', summary: 'A brave little dragon keeps the biggest secret — every time he tries to breathe fire, he sneezes glitter instead.',                          punchline: "who's afraid of fire",        topic: 'a brave dragon who is secretly afraid of fire' },
  { emoji: '📚', summary: 'At midnight the shelves creak, pages flutter, and every character steps out of their story to roam the library halls.',                       punchline: 'every book is alive',         topic: 'a magic library where books come to life at night' },
  { emoji: '🎭', summary: "A shadow decides it's tired of following its person around and slips away to go on adventures of its own.",                                   punchline: 'escaping its person',         topic: 'a shadow who runs away to explore the world alone' },
  { emoji: '⭐', summary: 'A shooting star grants a wish — but gets it a little bit wrong, and now has to travel the whole sky to fix it.',                             punchline: 'the wrong wish',              topic: 'a shooting star who accidentally grants the wrong wish' },
  { emoji: '🌈', summary: 'Every color of the rainbow made it home safely — except one. Now the sky looks a little… off.',                                              punchline: 'the lost color',              topic: 'the forgotten color at the end of the rainbow who got lost' },
  { emoji: '🐌', summary: "Inside a tiny snail's shell is an entire universe — with its own stars, oceans, and creatures waiting to be found.",                         punchline: 'universe in a shell',         topic: 'a snail whose shell contains a whole tiny universe inside' },
  { emoji: '🦊', summary: 'A clever fox has collected every lost sock, forgotten key, and missing toy — and today she sets out to return them all.',                   punchline: 'keeper of lost things',       topic: 'a fox who collects lost things and returns them to where they belong' },
  { emoji: '🌙', summary: 'The moon has always watched the sun shine — and tonight, she has a plan to finally glow during the daytime.',                                punchline: 'jealous of the sun',          topic: 'the moon who secretly wants to shine during the day' },

  // ── Animals & Nature ─────────────────────────────────────────────────────
  { emoji: '🌊', summary: 'She can out-swim any shark and talk to whales — but more than anything, she longs to feel the sun-warmed sand on her feet.',                punchline: 'to walk on land',             topic: 'a mermaid who dreams of exploring the world above the sea' },
  { emoji: '🦋', summary: "The caterpillar loves her cozy leaf. She's heard what comes next, and honestly? She'd rather skip it.",                                      punchline: 'who hates the sky',           topic: 'a caterpillar who never ever wants to turn into a butterfly' },
  { emoji: '🦁', summary: 'The lion cub roars the loudest, runs the fastest — and every single night, hides under his blanket because the dark is terrifying.',        punchline: 'scared of the dark',          topic: 'a lion cub who is secretly scared of the dark' },
  { emoji: '🐝', summary: "She loves honey more than anything in the whole meadow. There's just one problem — flowers make her sneeze.",                               punchline: 'a bee with a big problem',    topic: 'a bee who is allergic to flowers but still wants to make honey' },
  { emoji: '🐋', summary: 'Deep in the ocean lives a whale whose song is so special that it can mend anything broken — a boat, a heart, a storm.',                    punchline: 'the song that heals',         topic: 'a whale whose song can heal anything that is broken' },
  { emoji: '🦩', summary: 'When she is happy she turns yellow; when shy, she turns green; when surprised, she turns purple. Today she has turned every color at once.', punchline: 'the color-changing flamingo', topic: 'a flamingo who changes color depending on her feelings' },
  { emoji: '🦅', summary: 'She has the sharpest eyes of any eagle alive — and a secret so embarrassing she has never told another bird.',                              punchline: 'afraid of heights',           topic: 'an eagle who is secretly terrified of heights' },

  // ── Space & Science ──────────────────────────────────────────────────────
  { emoji: '🚀', summary: 'Far beyond the stars, an astronaut lands on a world where every mountain hums and every raindrop plays a melody.',                          punchline: 'a planet made of music',      topic: 'an astronaut who discovers a planet made entirely of music' },
  { emoji: '🤖', summary: 'It can solve any equation and never makes mistakes — but today a puppy bumped into it and something very strange happened.',                 punchline: 'learning to feel',            topic: 'a robot who discovers what feelings are for the very first time' },
  { emoji: '🌋', summary: 'Scientists thought it was the most dangerous volcano on Earth. What nobody knew was that it had been asleep for ten thousand years — and was about to wake up hungry for pancakes.', punchline: "it's alive!",    topic: 'a volcano that wakes up and just wants a friend' },
  { emoji: '🎈', summary: 'One gust of wind and it was gone — past the clouds, past the planes, past everything — into somewhere nobody expected.',                   punchline: 'escaping into space',         topic: 'a balloon that floats all the way into space and finds a world of clouds' },
  { emoji: '🧊', summary: 'Deep inside a glacier, a young explorer discovers a creature frozen for millions of years — and it is starting to thaw.',                   punchline: 'frozen in time',              topic: 'an explorer who discovers a creature frozen in the ice for millions of years' },

  // ── Tiny Adventures ──────────────────────────────────────────────────────
  { emoji: '🦕', summary: 'The smallest dinosaur in the whole valley is about to prove that the biggest adventures come in the tiniest packages.',                      punchline: 'a very BIG adventure',        topic: 'a tiny dinosaur on a surprisingly big adventure' },
  { emoji: '🌱', summary: 'It started in a garden pot. It drifted over oceans, through jungles, and across deserts — all in search of one perfect spot to grow.',     punchline: 'the long journey home',       topic: 'a tiny seed traveling the entire world to find its perfect home' },
  { emoji: '🕰️', summary: 'The old clock in the attic has been broken for decades. Today, a child winds it up — and everything slows to a stop.',                     punchline: 'slowing down time',           topic: 'a child who discovers a clock that can slow down time' },
  { emoji: '🍄', summary: 'Underneath the mushroom cap, behind a tiny door, is an entire underground city that nobody on the surface knows about.',                    punchline: 'hidden underground',          topic: 'a mushroom hiding a secret underground city beneath the forest' },
  { emoji: '🎪', summary: 'Every night the tent glows, the music plays — and every single performer stands backstage, too shy to go out.',                             punchline: 'the shy circus',              topic: 'a traveling circus where all the performers are too shy to perform' },

  // ── World & Wonder ───────────────────────────────────────────────────────
  { emoji: '🏔️', summary: 'It has stood in the same spot for a million years, watching rivers and cities come and go — and it has one wish.',                         punchline: 'wants to travel',             topic: 'a mountain who dreams of packing up and traveling the world' },
  { emoji: '🌿', summary: 'Every leaf, every vine, every flower in this jungle holds a secret — and they are all whispering at once.',                                  punchline: 'plants that whisper',         topic: 'a jungle where every plant whispers ancient secrets' },
  { emoji: '🦉', summary: "She was the wisest creature in the whole forest — until one morning she woke up and couldn't remember a single thing.",                      punchline: 'when wisdom disappears',      topic: 'an old owl who forgot everything and needs a child to teach her' },
  { emoji: '🐙', summary: "Eight arms, eight jobs, eight places to be — all at the same time. It was the busiest day in the ocean's history.",                        punchline: 'the busiest creature',        topic: 'an octopus who uses all eight arms to do eight different jobs at once' },
  { emoji: '🌊', summary: 'A small wooden boat with a big dream — to sail all the way to the very edge of the ocean and peek over the side.',                         punchline: "what's at the edge?",        topic: 'a tiny boat that sails to the edge of the world to see what is there' },
];

/**
 * Pick `count` suggestions at random from the full pool.
 * Selection is stable for the lifetime of the component (done once on mount).
 */
export function pickRandomSuggestions(count: number): Suggestion[] {
  const pool = [...SUGGESTIONS];
  const picked: Suggestion[] = [];
  while (picked.length < count && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

// Pre-computed once — no flicker on re-render
export const STARS = Array.from({ length: 18 }, (_, i) => ({
  w:    1.2 + ((i * 1.7) % 2.0),
  left: ((i * 11.3 + 3) % 96),
  top:  ((i * 7.9  + 5) % 62),
  op:   0.16 + ((i % 5) * 0.11),
  dur:  2.2 + (i % 3),
  del:  (i * 0.35) % 2.4,
}));

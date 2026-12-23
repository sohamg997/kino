import type { BuddyMemory, ProactiveNudge, ProactiveNudgeKind } from "@/types/kino";

export const EMPTY_BUDDY_MEMORY: BuddyMemory = {
  favoriteCharacters: [],
  userGuesses: [],
  reactions: [],
  runningJokes: [],
};

const GUESS_PATTERN = /\b(i bet|i think|calling it|my theory|probably|watch him|watch her|feels like)\b/i;
const FAVORITE_PATTERN = /\b(love|obsessed with|my favorite|protect .* at all costs|mvp|best character)\b/i;
const JOKE_PATTERN = /\b(lol|lmao|nah|bro|literally|why does he|every single time|not again|red flag)\b/i;

function pushUnique(list: string[], value: string, max = 5): string[] {
  const clean = value.trim().slice(0, 110);
  if (!clean) return list;
  const lower = clean.toLowerCase();
  if (list.some((item) => item.toLowerCase() === lower)) return list;
  return [...list, clean].slice(-max);
}

/**
 * Lightweight rolling session memory extractor so `buddy` calls back
 * earlier theories, reactions, favorite characters, and running jokes naturally.
 */
export function updateBuddyMemoryFromUserTurn(
  prev: BuddyMemory,
  userText: string,
  timestampFormatted: string
): BuddyMemory {
  const clean = userText.trim();
  if (!clean || clean.length < 4) return prev;

  let next = { ...prev };

  if (GUESS_PATTERN.test(clean)) {
    next = {
      ...next,
      userGuesses: pushUnique(next.userGuesses, `[${timestampFormatted}] ${clean}`, 4),
    };
  }

  if (FAVORITE_PATTERN.test(clean)) {
    next = {
      ...next,
      favoriteCharacters: pushUnique(next.favoriteCharacters, clean, 4),
    };
  }

  if (JOKE_PATTERN.test(clean)) {
    next = {
      ...next,
      runningJokes: pushUnique(next.runningJokes, clean, 4),
    };
  }

  next = {
    ...next,
    reactions: pushUnique(next.reactions, `[${timestampFormatted}] ${clean}`, 5),
  };

  return next;
}

export function formatBuddyMemoryForPrompt(memory?: BuddyMemory): string {
  if (!memory) return "";
  const lines: string[] = [];
  if (memory.userGuesses.length > 0) {
    lines.push(`- Viewer guesses so far: ${memory.userGuesses.join(" | ")}`);
  }
  if (memory.favoriteCharacters.length > 0) {
    lines.push(`- Characters/moments they loved: ${memory.favoriteCharacters.join(" | ")}`);
  }
  if (memory.runningJokes.length > 0) {
    lines.push(`- Running jokes / tone cues: ${memory.runningJokes.join(" | ")}`);
  }
  if (memory.reactions.length > 0) {
    lines.push(`- Recent reactions: ${memory.reactions.slice(-3).join(" | ")}`);
  }
  if (lines.length === 0) return "";
  return `\n=== COUCH-BUDDY SESSION MEMORY ===\n${lines.join("\n")}\nCall back one of these lightly when it fits naturally—never recite this list or repeat yourself.\n`;
}

const NUDGE_COPY: Record<ProactiveNudgeKind, string[]> = {
  "long-pause": [
    "okay take a breath, that scene was loud — wanna talk about it?",
    "psst, paused for a minute — snack run or did that moment hit hard?",
    "still right here on the couch whenever you're ready.",
  ],
  "seek-back": [
    "rewind check 👀 — catch a line or tiny background detail?",
    "ooh running that back — did someone drop a sketchy clue?",
    "wait what did you spot on the rewatch?",
  ],
  "new-episode": [
    "fresh episode locked in — zero spoilers past 00:00:00. ready?",
    "new episode, new emotional damage — how are we feeling so far?",
  ],
};

export function createProactiveNudge(
  kind: ProactiveNudgeKind,
  seed: number,
  createdAt: number,
  customPrompt?: string
): ProactiveNudge {
  const pool = NUDGE_COPY[kind];
  const text = pool[Math.abs(seed) % pool.length];
  return {
    id: `${kind}-${createdAt}`,
    kind,
    text,
    suggestedPrompt:
      customPrompt ||
      (kind === "seek-back"
        ? "i just rewound that scene — help me notice what stood out without spoilers"
        : kind === "long-pause"
        ? "paused to catch my breath, react to that vibe with me"
        : "new episode starting! hype the vibe with zero spoilers"),
    createdAt,
  };
}

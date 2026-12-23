import type {
  IntelCitation,
  IntelResponsePayload,
  IntelSettings,
  IntelSnippet,
  IntelSource,
  MediaItem,
  SpoilerRisk,
} from "@/types/kino";

export const DEFAULT_INTEL_SETTINGS: IntelSettings = {
  enabled: true,
  allowFullSeriesLore: false,
  sources: {
    reddit: true,
    web: true,
    wiki: true,
    social: true,
  },
};

const LATE_PLOT_PATTERN =
  /\b(ending explained|ending|final scene|finale|post[- ]credits|who dies|death of|dies at|killed|twist|betrayal|reveal|epilogue|full plot|spoilers?|major spoiler|true identity|john doe|in the box|rumbling ending|season finale|last episode)\b/i;

const SAFE_CRAFT_PATTERN =
  /\b(cinematography|roger deakins|darius khondji|christopher doyle|color grading|lighting|soundtrack|score|composer|production|behind the scenes|camera|lens|framing|aspect ratio|no spoilers|spoiler[- ]free|atmosphere|visual style|studio|mappa|sound design|opening scene)\b/i;

export function classifySpoilerRisk(title: string, text: string): SpoilerRisk {
  const combined = `${title} ${text}`;
  if (LATE_PLOT_PATTERN.test(combined)) return "late-plot";
  if (SAFE_CRAFT_PATTERN.test(combined)) return "safe";
  return "unknown";
}

export function filterIntelBySpoilerPolicy(
  items: IntelSnippet[],
  allowFullSeriesLore: boolean,
  sourceFilters?: Record<IntelSource, boolean>
): { allowed: IntelSnippet[]; blockedCount: number } {
  let blockedCount = 0;
  const allowed: IntelSnippet[] = [];

  for (const item of items) {
    if (sourceFilters && !sourceFilters[item.source]) {
      continue;
    }
    if (!allowFullSeriesLore && item.spoilerRisk === "late-plot") {
      blockedCount += 1;
      continue;
    }
    allowed.push(item);
  }

  return { allowed, blockedCount };
}

export function toCitations(items: IntelSnippet[], limit = 3): IntelCitation[] {
  const seen = new Set<string>();
  const out: IntelCitation[] = [];
  for (const item of items) {
    const key = `${item.label}:${item.url}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      label: item.label,
      source: item.source,
      url: item.url,
      spoilerRisk: item.spoilerRisk,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Curated community/production snippets used as reliable fallback and instant
 * enrichment when offline or rate-limited. Includes tagged late-plot entries
 * so users can verify the Spoiler Firewall is actively working.
 */
export function getCuratedIntelForMedia(
  media: MediaItem,
  fetchedAt = 0
): IntelSnippet[] {
  const now = fetchedAt;
  const baseId = media.id;

  if (baseId === "blade-runner-2049") {
    return [
      {
        id: `${baseId}-r1`,
        source: "reddit",
        label: "r/movies",
        title: "Roger Deakins' practical caustic light rig discussion (no spoilers)",
        snippet:
          "Fans noted the shimmering water reflections were achieved with real moving lights projected through shallow water trays off-camera instead of CG overlays.",
        url: "https://www.reddit.com/r/movies/search/?q=Blade%20Runner%202049%20Deakins%20lighting",
        spoilerRisk: "safe",
        fetchedAt: now,
      },
      {
        id: `${baseId}-w1`,
        source: "wiki",
        label: "wiki",
        title: "Blade Runner 2049 — Production & cinematography",
        snippet:
          "Denis Villeneuve favored huge physical sets built in Budapest so actors reacted to genuine brutalist scale, paired with Zimmer & Wallfisch's CS-80 synthesizer nods.",
        url: "https://en.wikipedia.org/wiki/Blade_Runner_2049",
        spoilerRisk: "safe",
        fetchedAt: now,
      },
      {
        id: `${baseId}-s1`,
        source: "social",
        label: "fan thread",
        title: "Opening fog and sub-bass theater reactions",
        snippet:
          "Viewers routinely point to the opening drone and stark overhead farmland shot as the fastest tone-setter in modern sci-fi.",
        url: "https://letterboxd.com/film/blade-runner-2049/",
        spoilerRisk: "safe",
        fetchedAt: now,
      },
      {
        id: `${baseId}-sp1`,
        source: "reddit",
        label: "r/movies",
        title: "Blade Runner 2049 ending explained & major twist spoilers",
        snippet:
          "Full-film spoiler thread dissecting the final scene reveal and character arc.",
        url: "https://www.reddit.com/r/movies/search/?q=Blade%20Runner%202049%20ending%20explained",
        spoilerRisk: "late-plot",
        fetchedAt: now,
      },
    ];
  }

  if (baseId === "se7en") {
    return [
      {
        id: `${baseId}-w1`,
        source: "wiki",
        label: "wiki",
        title: "Se7en — Bleach bypass cinematography",
        snippet:
          "Darius Khondji shot Se7en using the CCE (Color Contrast Enhancement) silver-retention process, crushing blacks and giving rain-slick streets a grimy sheen.",
        url: "https://en.wikipedia.org/wiki/Seven_(1995_film)",
        spoilerRisk: "safe",
        fetchedAt: now,
      },
      {
        id: `${baseId}-r1`,
        source: "reddit",
        label: "r/TrueFilm",
        title: "Why Fincher leaves the city unnamed (spoiler-free craft)",
        snippet:
          "Community threads highlight how the constant rain and anonymous skyline trap the detectives inside an allegorical purgatory rather than a specific real city.",
        url: "https://www.reddit.com/r/TrueFilm/search/?q=Se7en%20unnamed%20city",
        spoilerRisk: "safe",
        fetchedAt: now,
      },
      {
        id: `${baseId}-sp1`,
        source: "web",
        label: "web",
        title: "Se7en finale twist & what's in the box ending explained",
        snippet: "Late-plot breakdown of the desert finale and killer's plan.",
        url: "https://en.wikipedia.org/wiki/Seven_(1995_film)",
        spoilerRisk: "late-plot",
        fetchedAt: now,
      },
    ];
  }

  if (baseId === "attack-on-titan-s4e20") {
    return [
      {
        id: `${baseId}-r1`,
        source: "reddit",
        label: "r/anime",
        title: "Memories of the Future episode discussion — directing vs manga panels",
        snippet:
          "Anime-only watchers and manga readers praised how Yuichiro Hayashi stretched silent reaction beats and used stark eye close-ups to turn dialogue into suspense.",
        url: "https://www.reddit.com/r/anime/search/?q=Attack%20on%20Titan%20Memories%20of%20the%20Future",
        spoilerRisk: "safe",
        fetchedAt: now,
      },
      {
        id: `${baseId}-w1`,
        source: "wiki",
        label: "wiki",
        title: "Attack on Titan (Final Season Part 2) — MAPPA production notes",
        snippet:
          "Scored by Kohta Yamamoto alongside Hiroyuki Sawano motifs, deliberately muting bombastic drums during memory sequences in favor of uneasy strings.",
        url: "https://en.wikipedia.org/wiki/Attack_on_Titan_(season_4)",
        spoilerRisk: "safe",
        fetchedAt: now,
      },
      {
        id: `${baseId}-s1`,
        source: "social",
        label: "fan thread",
        title: "Subtle visual framing callbacks early watchers noticed",
        snippet:
          "Fans emphasize keeping an eye on who stands in shadow vs foreground—small posture cues carry huge emotional weight.",
        url: "https://myanimelist.net/anime/48583",
        spoilerRisk: "safe",
        fetchedAt: now,
      },
      {
        id: `${baseId}-sp1`,
        source: "reddit",
        label: "r/ShingekiNoKyojin",
        title: "Series finale ending explained and manga spoilers",
        snippet: "Full-series spoiler discussion covering the final arc ending.",
        url: "https://www.reddit.com/r/ShingekiNoKyojin/",
        spoilerRisk: "late-plot",
        fetchedAt: now,
      },
    ];
  }

  if (baseId === "prisoners") {
    return [
      {
        id: `${baseId}-r1`,
        source: "reddit",
        label: "r/movies",
        title: "Deakins' overcast Pennsylvania palette (no spoilers)",
        snippet:
          "Viewers repeatedly call out how flat grey daylight and wet asphalt amplify dread far better than jump scares ever could.",
        url: "https://www.reddit.com/r/movies/search/?q=Prisoners%20Deakins%20atmosphere",
        spoilerRisk: "safe",
        fetchedAt: now,
      },
      {
        id: `${baseId}-w1`,
        source: "wiki",
        label: "wiki",
        title: "Prisoners (2013 film) — Score & sound design",
        snippet:
          "Composer Jóhann Jóhannsson paired mournful solo strings with subtle industrial hums to mirror obsession slowly overtaking grief.",
        url: "https://en.wikipedia.org/wiki/Prisoners_(2013_film)",
        spoilerRisk: "safe",
        fetchedAt: now,
      },
    ];
  }

  return [
    {
      id: `${baseId}-w1`,
      source: "wiki",
      label: "wiki",
      title: `${media.title} (${media.year}) — Overview & craft`,
      snippet: `${media.title} is a ${media.year} ${media.type}${
        media.director ? ` directed by ${media.director}` : media.studio ? ` animated by ${media.studio}` : ""
      }. Community threads praise its pacing, visual restraint, and atmosphere.`,
      url: `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(media.title)}`,
      spoilerRisk: "safe",
      fetchedAt: now,
    },
    {
      id: `${baseId}-r1`,
      source: "reddit",
      label: media.type === "anime" ? "r/anime" : media.type === "series" ? "r/television" : "r/movies",
      title: `First-time watch impressions for ${media.title} (spoiler-free)`,
      snippet:
        "Viewers recommend going in blind and letting the opening mood and framing breathe before chasing online theories.",
      url: `https://www.reddit.com/search/?q=${encodeURIComponent(`${media.title} spoiler free discussion`)}`,
      spoilerRisk: "safe",
      fetchedAt: now,
    },
  ];
}

// ---------- In-memory + IndexedDB client cache ----------
const memoryIntelCache = new Map<string, IntelResponsePayload>();
const INTEL_DB_NAME = "kino-intel-cache";
const INTEL_STORE_NAME = "byTitle";

function openIntelDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(INTEL_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(INTEL_STORE_NAME)) {
        req.result.createObjectStore(INTEL_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

export function buildIntelCacheKey(media: MediaItem): string {
  return `${media.type}:${media.title.toLowerCase().trim()}:${media.seasonEpisode ?? ""}`;
}

export async function getCachedIntel(
  cacheKey: string,
  maxAgeMs = 1000 * 60 * 30
): Promise<IntelResponsePayload | null> {
  const mem = memoryIntelCache.get(cacheKey);
  if (mem && Date.now() - mem.fetchedAt < maxAgeMs) return mem;

  const db = await openIntelDb();
  if (!db) return null;

  return new Promise((resolve) => {
    const tx = db.transaction(INTEL_STORE_NAME, "readonly");
    const req = tx.objectStore(INTEL_STORE_NAME).get(cacheKey);
    req.onsuccess = () => {
      const value = req.result as IntelResponsePayload | undefined;
      if (value && Date.now() - value.fetchedAt < maxAgeMs) {
        memoryIntelCache.set(cacheKey, value);
        resolve(value);
      } else {
        resolve(null);
      }
    };
    req.onerror = () => resolve(null);
  });
}

export async function setCachedIntel(
  cacheKey: string,
  payload: IntelResponsePayload
): Promise<void> {
  memoryIntelCache.set(cacheKey, payload);
  const db = await openIntelDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(INTEL_STORE_NAME, "readwrite");
    tx.objectStore(INTEL_STORE_NAME).put(payload, cacheKey);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

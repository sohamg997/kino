import type { MediaItem, MediaType } from "@/types/kino";
import { MEDIA_PRESETS } from "@/lib/presets";

interface TmdbResult {
  id: number;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  media_type?: string;
  overview?: string;
}

interface JikanResult {
  mal_id: number;
  title: string;
  title_english?: string | null;
  year?: number | null;
  aired?: { prop?: { from?: { year?: number | null } } };
  studios?: Array<{ name: string }>;
  synopsis?: string | null;
  duration?: string | null;
  episodes?: number | null;
}

function parseJikanDurationSeconds(duration?: string | null): number {
  if (!duration) return 1440; // default 24m
  const minMatch = duration.match(/(\d+)\s*min/i);
  const hrMatch = duration.match(/(\d+)\s*hr/i);
  const mins = (hrMatch ? Number(hrMatch[1]) * 60 : 0) + (minMatch ? Number(minMatch[1]) : 0);
  return mins > 0 ? mins * 60 : 1440;
}

/**
 * Server-side metadata lookup supporting TMDB (movies/series) and Jikan (anime).
 * Never exposes TMDB_API_KEY to the browser. Falls back cleanly to local presets.
 */
export async function searchMediaCatalog(
  query: string,
  filterType: MediaType | "all" = "all"
): Promise<{ items: MediaItem[]; source: "preset" | "live+preset" }> {
  const normalized = query.trim().toLowerCase();

  const localMatches = MEDIA_PRESETS.filter((item) => {
    const matchesType = filterType === "all" || item.type === filterType;
    if (!matchesType) return false;
    if (!normalized) return true;
    return (
      item.title.toLowerCase().includes(normalized) ||
      (item.director?.toLowerCase().includes(normalized) ?? false) ||
      (item.genre?.toLowerCase().includes(normalized) ?? false)
    );
  });

  if (!normalized || normalized.length < 2) {
    return { items: localMatches, source: "preset" };
  }

  const remoteResults: MediaItem[] = [];
  const tmdbKey = process.env.TMDB_API_KEY;

  // TMDB search for movies/series when server-side key is configured
  if (tmdbKey && (filterType === "all" || filterType === "movie" || filterType === "series")) {
    try {
      const endpoint =
        filterType === "movie"
          ? "movie"
          : filterType === "series"
          ? "tv"
          : "multi";
      const res = await fetch(
        `https://api.themoviedb.org/3/search/${endpoint}?query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`,
        {
          headers: {
            Authorization: `Bearer ${tmdbKey}`,
            accept: "application/json",
          },
          signal: AbortSignal.timeout(4000),
        }
      );

      if (res.ok) {
        const data = (await res.json()) as { results?: TmdbResult[] };
        for (const r of (data.results ?? []).slice(0, 6)) {
          const mediaKind =
            filterType === "movie"
              ? "movie"
              : filterType === "series"
              ? "series"
              : r.media_type === "tv"
              ? "series"
              : r.media_type === "movie"
              ? "movie"
              : null;
          if (!mediaKind) continue;
          const title = r.title || r.name;
          if (!title) continue;
          const rawDate = r.release_date || r.first_air_date || "";
          const year = Number(rawDate.slice(0, 4)) || new Date().getFullYear();

          remoteResults.push({
            id: `tmdb-${mediaKind}-${r.id}`,
            title,
            type: mediaKind,
            year,
            seasonEpisode: mediaKind === "series" ? "S1 E01" : undefined,
            runtimeSeconds: mediaKind === "series" ? 2700 : 7200,
            tagline: r.overview ? r.overview.slice(0, 90).trim() + "…" : undefined,
            source: "tmdb",
          });
        }
      }
    } catch {
      // Fail quietly and rely on local presets / Jikan
    }
  }

  // Jikan (MyAnimeList public API — no key required) for anime lookups
  if (filterType === "all" || filterType === "anime") {
    try {
      const res = await fetch(
        `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(query)}&limit=5&sfw=true`,
        {
          headers: { accept: "application/json" },
          signal: AbortSignal.timeout(4000),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as { data?: JikanResult[] };
        for (const a of (data.data ?? []).slice(0, 5)) {
          const year =
            a.year ?? a.aired?.prop?.from?.year ?? new Date().getFullYear();
          remoteResults.push({
            id: `jikan-${a.mal_id}`,
            title: a.title_english || a.title,
            type: "anime",
            year,
            seasonEpisode: "S1 E01",
            studio: a.studios?.[0]?.name,
            runtimeSeconds: parseJikanDurationSeconds(a.duration),
            tagline: a.synopsis
              ? a.synopsis.replace(/\s*\[Written by.*$/i, "").slice(0, 90).trim() + "…"
              : undefined,
            source: "jikan",
          });
        }
      }
    } catch {
      // Fail quietly if offline
    }
  }

  // Deduplicate by lowercase title + type, keeping curated presets first
  const seen = new Set(localMatches.map((i) => `${i.type}:${i.title.toLowerCase()}`));
  const merged: MediaItem[] = [...localMatches];
  for (const r of remoteResults) {
    const key = `${r.type}:${r.title.toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(r);
    }
  }

  return {
    items: merged,
    source: remoteResults.length > 0 ? "live+preset" : "preset",
  };
}

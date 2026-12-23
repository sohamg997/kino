import { NextRequest, NextResponse } from "next/server";
import {
  classifySpoilerRisk,
  getCuratedIntelForMedia,
} from "@/lib/intelFetcher";
import type {
  IntelResponsePayload,
  IntelSnippet,
  IntelSource,
  MediaItem,
} from "@/types/kino";

interface RedditListing {
  data?: {
    children?: Array<{
      data?: {
        id?: string;
        title?: string;
        selftext?: string;
        subreddit?: string;
        permalink?: string;
        spoiler?: boolean;
      };
    }>;
  };
}

interface WikiSearchResponse {
  query?: {
    search?: Array<{
      pageid?: number;
      title?: string;
      snippet?: string;
    }>;
  };
}

interface DdgInstantResponse {
  AbstractText?: string;
  AbstractURL?: string;
  Heading?: string;
}

function stripHtml(input: string): string {
  return input
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchRedditIntel(query: string, now: number): Promise<IntelSnippet[]> {
  try {
    const res = await fetch(
      `https://www.reddit.com/search.json?q=${encodeURIComponent(
        `${query} cinematography OR discussion`
      )}&limit=5&sort=relevance&restrict_sr=false`,
      {
        headers: {
          "User-Agent": "KINO-Companion/2.0 (spoiler-shielded watch buddy)",
          accept: "application/json",
        },
        signal: AbortSignal.timeout(3500),
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as RedditListing;
    const items: IntelSnippet[] = [];

    for (const child of data.data?.children ?? []) {
      const post = child.data;
      if (!post?.title || !post.permalink) continue;
      const body = stripHtml(post.selftext ?? "").slice(0, 180);
      const subreddit = post.subreddit ? `r/${post.subreddit}` : "reddit";
      const risk = post.spoiler
        ? "late-plot"
        : classifySpoilerRisk(post.title, body);

      items.push({
        id: `reddit-${post.id ?? items.length}`,
        source: "reddit",
        label: subreddit,
        title: post.title.slice(0, 120),
        snippet: body || `Community thread on ${subreddit}.`,
        url: `https://www.reddit.com${post.permalink}`,
        spoilerRisk: risk,
        fetchedAt: now,
      });
    }
    return items;
  } catch {
    return [];
  }
}

async function fetchWikiIntel(query: string, now: number): Promise<IntelSnippet[]> {
  try {
    const res = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        query
      )}&srlimit=2&format=json&utf8=1`,
      {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(3500),
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as WikiSearchResponse;
    return (data.query?.search ?? [])
      .filter((r) => r.title)
      .map((r, idx) => {
        const cleanSnippet = stripHtml(r.snippet ?? "").slice(0, 180);
        return {
          id: `wiki-${r.pageid ?? idx}`,
          source: "wiki" as IntelSource,
          label: "wiki",
          title: r.title ?? query,
          snippet: cleanSnippet || `Encyclopedia overview for ${r.title}.`,
          url: `https://en.wikipedia.org/wiki/${encodeURIComponent(
            (r.title ?? query).replace(/\s+/g, "_")
          )}`,
          spoilerRisk: classifySpoilerRisk(r.title ?? "", cleanSnippet),
          fetchedAt: now,
        };
      });
  } catch {
    return [];
  }
}

async function fetchWebIntel(query: string, now: number): Promise<IntelSnippet[]> {
  try {
    const res = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(
        query
      )}&format=json&no_html=1&skip_disambig=1`,
      {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(3000),
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as DdgInstantResponse;
    if (!data.AbstractText) return [];
    const snippet = stripHtml(data.AbstractText).slice(0, 190);
    return [
      {
        id: `web-ddg-${now}`,
        source: "web",
        label: "web",
        title: data.Heading || query,
        snippet,
        url: data.AbstractURL || `https://duckduckgo.com/?q=${encodeURIComponent(query)}`,
        spoilerRisk: classifySpoilerRisk(data.Heading ?? "", snippet),
        fetchedAt: now,
      },
    ];
  } catch {
    return [];
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: {
    media?: MediaItem;
    sources?: Partial<Record<IntelSource, boolean>>;
    live?: boolean;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const media = body.media;
  if (!media?.title) {
    return NextResponse.json({ error: "Missing media title." }, { status: 400 });
  }

  const now = Date.now();
  const sources: Record<IntelSource, boolean> = {
    reddit: body.sources?.reddit ?? true,
    web: body.sources?.web ?? true,
    wiki: body.sources?.wiki ?? true,
    social: body.sources?.social ?? true,
  };
  const liveEnabled = body.live !== false;
  const query = media.seasonEpisode
    ? `${media.title} ${media.seasonEpisode}`
    : `${media.title} ${media.year}`;

  const curated = getCuratedIntelForMedia(media, now);
  let liveItems: IntelSnippet[] = [];

  if (liveEnabled) {
    const tasks: Promise<IntelSnippet[]>[] = [];
    if (sources.reddit) tasks.push(fetchRedditIntel(query, now));
    if (sources.wiki) tasks.push(fetchWikiIntel(media.title, now));
    if (sources.web) tasks.push(fetchWebIntel(query, now));

    const settled = await Promise.allSettled(tasks);
    for (const s of settled) {
      if (s.status === "fulfilled") {
        liveItems = liveItems.concat(s.value);
      }
    }
  }

  // Merge live results ahead of curated fallback, deduplicating by title
  const seen = new Set<string>();
  const merged: IntelSnippet[] = [];
  for (const item of [...liveItems, ...curated]) {
    if (!sources[item.source]) continue;
    const key = `${item.source}:${item.title.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }

  const payload: IntelResponsePayload = {
    query,
    items: merged.slice(0, 10),
    fetchedAt: now,
    usedLiveWeb: liveItems.length > 0,
  };

  return NextResponse.json(payload);
}

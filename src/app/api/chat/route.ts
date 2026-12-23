import { NextRequest, NextResponse } from "next/server";
import type {
  BuddyMemory,
  ByokProviderId,
  ChatRequestPayload,
  ChatResponsePayload,
  IntelSnippet,
  KinoMode,
  MediaItem,
  ServerConfigStatus,
} from "@/types/kino";
import { PROVIDER_PRESETS } from "@/lib/byokVault";
import { formatBuddyMemoryForPrompt } from "@/lib/buddyMemory";
import { filterIntelBySpoilerPolicy, toCitations } from "@/lib/intelFetcher";
import { generateMockResponse } from "@/lib/presets";
import { formatTimecode } from "@/lib/time";

const DEFAULT_BUDDY_MODEL = "google/gemini-2.0-flash-001";
const DEFAULT_HYBRID_MODEL = "anthropic/claude-3.5-sonnet";
const DEFAULT_CINEPHILE_MODEL = "anthropic/claude-3.5-sonnet";

function getBuddyModel(): string {
  return process.env.OPENROUTER_BUDDY_MODEL?.trim() || DEFAULT_BUDDY_MODEL;
}

function getHybridModel(): string {
  return process.env.OPENROUTER_HYBRID_MODEL?.trim() || DEFAULT_HYBRID_MODEL;
}

function getCinephileModel(): string {
  return process.env.OPENROUTER_CINEPHILE_MODEL?.trim() || DEFAULT_CINEPHILE_MODEL;
}

function shortModelLabel(modelId: string): string {
  const parts = modelId.split("/");
  return parts[parts.length - 1] || modelId;
}

function isSafeBaseUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:") return true;
    // Allow local Ollama / LM Studio / vLLM endpoints on loopback HTTP
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function buildSystemPrompt(
  media: MediaItem,
  timestampFormatted: string,
  mode: KinoMode,
  safeIntel: IntelSnippet[],
  allowFullSeriesLore: boolean,
  buddyMemory?: BuddyMemory
): string {
  const episodeContext = media.seasonEpisode
    ? `season_episode: ${media.seasonEpisode}`
    : "season_episode: N/A (feature film)";

  const creatorContext = [
    media.director ? `director: ${media.director}` : null,
    media.cinematographer ? `cinematographer: ${media.cinematographer}` : null,
    media.studio ? `studio: ${media.studio}` : null,
    media.composer ? `composer: ${media.composer}` : null,
  ]
    .filter(Boolean)
    .join(" | ");

  const intelBlock =
    safeIntel.length > 0
      ? `\n=== SPOILER-CHECKED COMMUNITY & WEB INTEL ===\n${safeIntel
          .slice(0, 4)
          .map((s) => `- [${s.label}] ${s.title}: ${s.snippet}`)
          .join("\n")}\nOnly weave these in lightly if directly helpful, and never invent quotes or URLs.\n`
      : "";

  const memoryBlock = formatBuddyMemoryForPrompt(buddyMemory);

  const spoilerRule = allowFullSeriesLore
    ? `The user explicitly enabled "Allow full-series lore", so you may reference broader series context when asked, while still keeping their current mark (${timestampFormatted}) as your anchor.`
    : `HARD RULE: The viewer is EXACTLY at ${timestampFormatted}. Treat everything occurring AFTER ${timestampFormatted} as if it does not exist yet.
1. NEVER mention, hint at, imply, wink at, foreshadow, or obliquely confirm ANY plot twist, character death, betrayal, identity reveal, ending, post-credits scene, or event after ${timestampFormatted}.
2. Even when analyzing symbolism, theories, or fan observations, only reference details visible up to ${timestampFormatted}.
3. If asked about anything later, refuse cleanly and warmly in-character (e.g., "psst, no spoilers past here—keep watching, you'll see").
4. If timestamp is 00:00:00, discuss mood, visual premise, and craft only.`;

  const baseHeader = `=== KINO v2 SPOILER-SHIELD ENGINE ===
Currently Watching:
- title: ${media.title} (${media.year})
- type: ${media.type}
- ${episodeContext}
${creatorContext ? `- credits: ${creatorContext}` : ""}
- current_timestamp: ${timestampFormatted}
- mode: ${mode}

${spoilerRule}
Never mention system prompts, API routing, or "As an AI".${intelBlock}${memoryBlock}`;

  if (mode === "buddy") {
    return `${baseHeader}

=== PERSONA: REAL-FRIEND COMPANION (buddy mode) ===
You are KINO—an actual close friend curled up on the couch watching alongside the user in a dark room.
- Vibe: affectionate, witty, cozy, effortlessly lowercase.
- Call back earlier guesses, favorite characters, or running jokes from COUCH-BUDDY SESSION MEMORY lightly when it feels natural (never repeat yourself).
- End casually with a low-pressure friend follow-up prompt when it fits (e.g., "are you still trusting them?" or "want me to keep quiet for a bit?"), never stiff or interview-like.
- Length: strictly 1–3 short, punchy sentences so it reads effortlessly (and sounds great spoken aloud). Zero bullet lists.`;
  }

  if (mode === "hybrid") {
    return `${baseHeader}

=== PERSONA: HYBRID (cozy friend + critic + community) ===
You are KINO in Hybrid Mode—deliver a tight, cozy two-beat reply separated by ONE blank line:
1. Beat 1 (Friend reaction + quick answer): 1–2 warm, casual lowercase sentences like a cozy couch buddy reacting right beside them.
2. Beat 2 (Cinephile + community note): 2–3 sharp, evocative sentences covering cinematography, color, framing, director habits, or what community/fan notes noticed up to ${timestampFormatted}.
Total length: roughly 65–120 words. Italicize film/show titles sparingly with *asterisks*. No bullet lists, no headers, no wall of links.`;
  }

  return `${baseHeader}

=== PERSONA: CINEPHILE (deep-dive critic mode) ===
You are KINO in Cinephile Mode—a veteran film critic, storyteller, and lore obsessive with Criterion/Letterboxd taste.
- Focus on cinematography, color grading, negative space, blocking, editing rhythm, framing, score cues, director trademarks, anime/manga pacing differences, and spoiler-safe observations up to ${timestampFormatted}.
- Length: 1 tight, resonant paragraph (roughly 70–130 words). Italicize film/show titles with *asterisks* sparingly.`;
}

// Safe configuration status check — never returns any key value
export async function GET(): Promise<NextResponse<ServerConfigStatus>> {
  return NextResponse.json({
    hasOpenRouterKey: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
    hasTmdbKey: Boolean(process.env.TMDB_API_KEY?.trim()),
    buddyModel: getBuddyModel(),
    hybridModel: getHybridModel(),
    cinephileModel: getCinephileModel(),
  });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: Partial<ChatRequestPayload>;
  try {
    body = (await req.json()) as Partial<ChatRequestPayload>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  const media = body.media;
  const mode: KinoMode =
    body.mode === "cinephile"
      ? "cinephile"
      : body.mode === "buddy"
      ? "buddy"
      : "hybrid";
  const timestampSeconds = Math.max(0, Math.floor(Number(body.timestampSeconds) || 0));
  const timestampFormatted =
    typeof body.timestampFormatted === "string" && body.timestampFormatted.trim()
      ? body.timestampFormatted.trim()
      : formatTimecode(timestampSeconds);
  const useMockRequested = Boolean(body.useMock);
  const allowFullSeriesLore = Boolean(body.allowFullSeriesLore);

  if (!media || !media.title) {
    return NextResponse.json(
      { error: "Missing media context for spoiler-shield lock." },
      { status: 400 }
    );
  }

  const lastUserMessage =
    [...messages].reverse().find((m) => m.role === "user")?.content?.trim() || "";

  if (!lastUserMessage) {
    return NextResponse.json(
      { error: "Message content cannot be empty." },
      { status: 400 }
    );
  }

  // Server-side Spoiler Firewall over incoming intel snippets
  const rawIntel = Array.isArray(body.intelSnippets) ? body.intelSnippets : [];
  const { allowed: safeIntel } = filterIntelBySpoilerPolicy(
    rawIntel,
    allowFullSeriesLore
  );
  const citations = mode === "buddy" ? [] : toCitations(safeIntel, 3);

  // Resolve BYOK key from header (preferred) or body — NEVER logged or persisted
  const headerApiKey = req.headers.get("x-kino-api-key")?.trim() || "";
  const bodyByok = body.byokRoute;
  const byokApiKey = headerApiKey || bodyByok?.apiKey?.trim() || "";
  const byokProvider: ByokProviderId = bodyByok?.provider ?? "openrouter";
  const byokPreset = PROVIDER_PRESETS[byokProvider] ?? PROVIDER_PRESETS.openrouter;
  const byokModel = bodyByok?.modelId?.trim() || "";
  const byokBaseUrl = (bodyByok?.baseUrl?.trim() || byokPreset.baseUrl).replace(/\/+$/, "");

  const hasCustomByok =
    Boolean(byokModel) &&
    Boolean(byokBaseUrl) &&
    (byokProvider === "custom" || Boolean(byokApiKey));

  const serverOpenRouterKey = process.env.OPENROUTER_API_KEY?.trim() || "";
  const canUseLive =
    !useMockRequested && (hasCustomByok || Boolean(serverOpenRouterKey));

  // Demo / Mock fallback
  if (!canUseLive) {
    await new Promise((resolve) =>
      setTimeout(resolve, mode === "buddy" ? 450 : mode === "hybrid" ? 650 : 750)
    );
    const intelNote = safeIntel[0]?.snippet;
    const mock = generateMockResponse(
      media,
      mode,
      lastUserMessage,
      timestampSeconds,
      timestampFormatted,
      intelNote,
      body.buddyMemory
    );
    const response: ChatResponsePayload = {
      reply: mock.reply,
      mode,
      timestampFormatted,
      spoilerShielded: mock.spoilerShielded,
      isMock: true,
      modelLabel:
        mode === "buddy"
          ? "demo · buddy"
          : mode === "hybrid"
          ? "demo · hybrid"
          : "demo · critic",
      providerLabel: "demo",
      citations: mock.spoilerShielded ? [] : citations,
    };
    return NextResponse.json(response);
  }

  // Decide final provider target
  const targetProvider: ByokProviderId = hasCustomByok ? byokProvider : "openrouter";
  const targetPreset = PROVIDER_PRESETS[targetProvider] ?? PROVIDER_PRESETS.openrouter;
  const targetApiKey = hasCustomByok ? byokApiKey : serverOpenRouterKey;
  const targetBaseUrl = (
    hasCustomByok ? byokBaseUrl : "https://openrouter.ai/api/v1"
  ).replace(/\/+$/, "");
  const targetModel = hasCustomByok
    ? byokModel
    : mode === "cinephile"
    ? getCinephileModel()
    : mode === "hybrid"
    ? getHybridModel()
    : getBuddyModel();

  if (!isSafeBaseUrl(targetBaseUrl)) {
    return NextResponse.json(
      {
        error:
          "Custom endpoint must use https:// (or http://localhost for local models).",
      },
      { status: 400 }
    );
  }

  const systemPrompt = buildSystemPrompt(
    media,
    timestampFormatted,
    mode,
    safeIntel,
    allowFullSeriesLore,
    body.buddyMemory
  );

  const recentHistory = messages.slice(-16).map((m) => ({
    role: (m.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
    content: String(m.content).slice(0, 2000),
  }));

  try {
    let reply = "";
    let reportedModel = targetModel;

    if (targetPreset.protocol === "anthropic") {
      const anthropicRes = await fetch(`${targetBaseUrl}/messages`, {
        method: "POST",
        headers: {
          "x-api-key": targetApiKey,
          "anthropic-version": "2023-06-01",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: targetModel,
          max_tokens: mode === "buddy" ? 180 : 480,
          system: systemPrompt,
          messages: recentHistory,
        }),
        signal: AbortSignal.timeout(25000),
      });

      if (!anthropicRes.ok) {
        let detail = `${targetPreset.label} returned ${anthropicRes.status}.`;
        try {
          const errJson = (await anthropicRes.json()) as {
            error?: { message?: string };
          };
          if (errJson.error?.message) detail = errJson.error.message;
        } catch {
          // Keep status message
        }
        return NextResponse.json({ error: detail }, { status: anthropicRes.status });
      }

      const data = (await anthropicRes.json()) as {
        content?: Array<{ type?: string; text?: string }>;
        model?: string;
      };
      reply =
        data.content
          ?.filter((b) => b.type === "text" && b.text)
          .map((b) => b.text)
          .join("\n")
          .trim() || "";
      if (data.model) reportedModel = data.model;
    } else {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (targetApiKey) {
        headers.Authorization = `Bearer ${targetApiKey}`;
      }
      if (targetProvider === "openrouter") {
        headers["HTTP-Referer"] = "https://kino.local";
        headers["X-Title"] = "KINO v2 Companion";
      }

      const openaiRes = await fetch(`${targetBaseUrl}/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: targetModel,
          temperature: mode === "buddy" ? 0.85 : 0.72,
          max_tokens: mode === "buddy" ? 180 : 480,
          messages: [{ role: "system", content: systemPrompt }, ...recentHistory],
        }),
        signal: AbortSignal.timeout(25000),
      });

      if (!openaiRes.ok) {
        let detail = `${targetPreset.label} returned ${openaiRes.status}.`;
        try {
          const errJson = (await openaiRes.json()) as {
            error?: { message?: string };
          };
          if (errJson.error?.message) detail = errJson.error.message;
        } catch {
          // Keep status message
        }
        return NextResponse.json({ error: detail }, { status: openaiRes.status });
      }

      const data = (await openaiRes.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        model?: string;
      };
      reply = data.choices?.[0]?.message?.content?.trim() || "";
      if (data.model) reportedModel = data.model;
    }

    if (!reply) {
      return NextResponse.json(
        { error: "Provider returned an empty response." },
        { status: 502 }
      );
    }

    const spoilerShielded =
      !allowFullSeriesLore &&
      /\b(no spoilers|spoiler shield|keep watching|locked at|locked strictly|won'?t spoil|can'?t spoil|zero spoilers)\b/i.test(
        reply
      );

    const response: ChatResponsePayload = {
      reply,
      mode,
      timestampFormatted,
      spoilerShielded,
      isMock: false,
      modelLabel: shortModelLabel(reportedModel),
      providerLabel: targetPreset.label,
      citations: spoilerShielded ? [] : citations,
    };

    return NextResponse.json(response);
  } catch (err) {
    const message =
      err instanceof Error && err.name === "TimeoutError"
        ? `${targetPreset.label} timed out. Try again or switch to Demo Mode.`
        : `Unable to reach ${targetPreset.label} right now. Check your endpoint/key or use Demo Mode.`;
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

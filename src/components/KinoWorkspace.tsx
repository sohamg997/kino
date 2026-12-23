"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, Smartphone, X } from "lucide-react";
import { generateMockResponse, MEDIA_PRESETS } from "@/lib/presets";
import {
  createProactiveNudge,
  EMPTY_BUDDY_MEMORY,
  updateBuddyMemoryFromUserTurn,
} from "@/lib/buddyMemory";
import { clampTimecode, formatTimecode } from "@/lib/time";
import {
  clearByokVault,
  createDefaultVault,
  hasActiveByokConfig,
  loadByokVault,
  resolveRouteForMode,
  saveByokVault,
} from "@/lib/byokVault";
import {
  buildIntelCacheKey,
  DEFAULT_INTEL_SETTINGS,
  filterIntelBySpoilerPolicy,
  getCachedIntel,
  getCuratedIntelForMedia,
  setCachedIntel,
  toCitations,
} from "@/lib/intelFetcher";
import {
  emitPauseStream,
  emitResumeStream,
  emitSyncState,
} from "@/lib/playbackBridge";
import { SyncBar } from "@/components/SyncBar";
import { ChatFeed } from "@/components/ChatFeed";
import { QuickPills } from "@/components/QuickPills";
import { MediaModal } from "@/components/MediaModal";
import { SettingsDrawer } from "@/components/SettingsDrawer";
import { CornerBuddyWidget } from "@/components/CornerBuddyWidget";
import {
  DEFAULT_VOICE_SETTINGS,
  MicButton,
  TtsToggleButton,
  speakReply,
  stopSpeaking,
} from "@/components/VoiceControls";
import {
  PLAYBACK_EVENTS,
  type BuddyMemory,
  type ByokVaultState,
  type ChatMessage,
  type ChatResponsePayload,
  type IntelResponsePayload,
  type IntelSettings,
  type IntelSnippet,
  type KinoMode,
  type MediaItem,
  type ProactiveNudge,
  type ServerConfigStatus,
  type VoiceSettings,
} from "@/types/kino";

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const MODE_CYCLE: KinoMode[] = ["buddy", "hybrid", "cinephile"];

export function KinoWorkspace() {
  const [media, setMedia] = useState<MediaItem>(MEDIA_PRESETS[0]);
  const [mode, setMode] = useState<KinoMode>("hybrid");
  const [timestampSeconds, setTimestampSeconds] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState<string>("");
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [cornerWidgetVisible, setCornerWidgetVisible] = useState<boolean>(true);
  const [useMock, setUseMock] = useState<boolean>(true);
  const [serverConfig, setServerConfig] = useState<ServerConfigStatus | null>(null);

  // BYOK vault (AES-GCM encrypted localStorage)
  const [vault, setVault] = useState<ByokVaultState>(() => createDefaultVault());
  const vaultLoadedRef = useRef(false);

  // Spoiler-guarded intel state
  const [intelSettings, setIntelSettings] = useState<IntelSettings>(
    DEFAULT_INTEL_SETTINGS
  );
  const [rawIntelItems, setRawIntelItems] = useState<IntelSnippet[]>(() =>
    getCuratedIntelForMedia(MEDIA_PRESETS[0])
  );
  const [isFetchingIntel, setIsFetchingIntel] = useState<boolean>(false);

  // Cozy voice settings
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(
    DEFAULT_VOICE_SETTINGS
  );

  // Real-friend buddy session memory & rate-limited proactive nudges
  const [buddyMemory, setBuddyMemory] = useState<BuddyMemory>(EMPTY_BUDDY_MEMORY);
  const [proactiveNudge, setProactiveNudge] = useState<ProactiveNudge | null>(null);
  const [mobileBannerDismissed, setMobileBannerDismissed] = useState<boolean>(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lastTickRef = useRef<number | null>(null);
  const subSecondAccRef = useRef<number>(0);
  const lastNudgeAtRef = useRef<number>(0);
  const hasEverPlayedRef = useRef<boolean>(false);
  const deepLinkAppliedRef = useRef<boolean>(false);

  const triggerProactiveNudge = useCallback(
    (kind: ProactiveNudge["kind"], customPrompt?: string) => {
      const now = Date.now();
      // Rate-limit proactive micro-beats (at least 18s apart for pause/rewind; always allow new-episode)
      if (kind !== "new-episode" && now - lastNudgeAtRef.current < 18000) {
        return;
      }
      lastNudgeAtRef.current = now;
      setProactiveNudge(createProactiveNudge(kind, Math.floor(now / 1000), now, customPrompt));
    },
    []
  );

  // Filtered intel snippets respecting Spoiler Firewall + source toggles
  const { allowed: safeIntelItems, blockedCount: blockedIntelCount } = useMemo(
    () =>
      filterIntelBySpoilerPolicy(
        rawIntelItems,
        intelSettings.allowFullSeriesLore,
        intelSettings.sources
      ),
    [rawIntelItems, intelSettings.allowFullSeriesLore, intelSettings.sources]
  );

  // Load encrypted BYOK vault once on mount
  useEffect(() => {
    let active = true;
    loadByokVault().then((loaded) => {
      if (!active) return;
      vaultLoadedRef.current = true;
      setVault(loaded);
      if (hasActiveByokConfig(loaded, "hybrid")) {
        setUseMock(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist vault changes encrypted on-device
  const handleVaultChange = useCallback((next: ByokVaultState) => {
    setVault(next);
    void saveByokVault(next);
    if (hasActiveByokConfig(next, "hybrid") || hasActiveByokConfig(next, "buddy")) {
      setUseMock(false);
    }
  }, []);

  const handleClearVault = useCallback(() => {
    clearByokVault();
    const fresh = createDefaultVault();
    setVault(fresh);
    if (!serverConfig?.hasOpenRouterKey) {
      setUseMock(true);
    }
  }, [serverConfig?.hasOpenRouterKey]);

  // Safe server config status (booleans + default model IDs only)
  useEffect(() => {
    let active = true;
    fetch("/api/chat")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ServerConfigStatus | null) => {
        if (!active || !data) return;
        setServerConfig(data);
        if (data.hasOpenRouterKey) {
          setUseMock(false);
        }
      })
      .catch(() => {
        // Stay gracefully in demo mode
      });
    return () => {
      active = false;
    };
  }, []);

  // Fetch & cache spoiler-guarded intel whenever title changes
  const fetchIntelForMedia = useCallback(
    async (targetMedia: MediaItem, forceRefresh = false) => {
      const cacheKey = buildIntelCacheKey(targetMedia);
      if (!forceRefresh) {
        const cached = await getCachedIntel(cacheKey);
        if (cached?.items?.length) {
          setRawIntelItems(cached.items);
          return;
        }
      }

      if (!intelSettings.enabled) {
        setRawIntelItems(getCuratedIntelForMedia(targetMedia));
        return;
      }

      setIsFetchingIntel(true);
      try {
        const res = await fetch("/api/intel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            media: targetMedia,
            sources: intelSettings.sources,
            live: intelSettings.enabled,
          }),
        });
        if (res.ok) {
          const payload = (await res.json()) as IntelResponsePayload;
          if (Array.isArray(payload.items) && payload.items.length > 0) {
            setRawIntelItems(payload.items);
            await setCachedIntel(cacheKey, payload);
            return;
          }
        }
        // Fallback to curated snippets (e.g., offline or sandboxed preview)
        setRawIntelItems(getCuratedIntelForMedia(targetMedia));
      } catch {
        setRawIntelItems(getCuratedIntelForMedia(targetMedia));
      } finally {
        setIsFetchingIntel(false);
      }
    },
    [intelSettings.enabled, intelSettings.sources]
  );

  useEffect(() => {
    let cancelled = false;
    const cacheKey = buildIntelCacheKey(media);

    async function loadIntel() {
      const cached = await getCachedIntel(cacheKey);
      if (cancelled) return;
      if (cached?.items?.length) {
        setRawIntelItems(cached.items);
        return;
      }

      if (!intelSettings.enabled) {
        setRawIntelItems(getCuratedIntelForMedia(media));
        return;
      }

      try {
        const res = await fetch("/api/intel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            media,
            sources: intelSettings.sources,
            live: intelSettings.enabled,
          }),
        });
        if (cancelled) return;
        if (res.ok) {
          const payload = (await res.json()) as IntelResponsePayload;
          if (Array.isArray(payload.items) && payload.items.length > 0) {
            setRawIntelItems(payload.items);
            await setCachedIntel(cacheKey, payload);
            return;
          }
        }
      } catch {
        // Fallback to curated snippets below
      }
      if (!cancelled) {
        setRawIntelItems(getCuratedIntelForMedia(media));
      }
    }

    void loadIntel();
    return () => {
      cancelled = true;
    };
  }, [media, intelSettings.enabled, intelSettings.sources]);

  // Apply deep-linked metadata from the MV3 extension (?title=...&ep=...&t=...)
  useEffect(() => {
    if (deepLinkAppliedRef.current) return;
    deepLinkAppliedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const paramTitle = params.get("title")?.trim();
    const paramEp = params.get("ep")?.trim();
    const paramT = Number(params.get("t"));
    if (!paramTitle) return;

    const matchedPreset = MEDIA_PRESETS.find(
      (p) => p.title.toLowerCase() === paramTitle.toLowerCase()
    );
    const startSec = Number.isFinite(paramT) && paramT >= 0 ? Math.floor(paramT) : 0;

    window.setTimeout(() => {
      if (matchedPreset) {
        setMedia(matchedPreset);
        setTimestampSeconds(clampTimecode(startSec, matchedPreset.runtimeSeconds));
      } else {
        setMedia({
          id: `ext-${paramTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
          title: paramTitle,
          type: paramEp ? "series" : "movie",
          year: 2026,
          seasonEpisode: paramEp || undefined,
          runtimeSeconds: paramEp ? 3600 : 7200,
          tagline: "synced directly from your browser stream.",
          source: "custom",
        });
        setTimestampSeconds(startSec);
      }
      if (startSec > 0) hasEverPlayedRef.current = true;
    }, 0);
  }, []);

  // Listen to unified playback bridge + extension telemetry messages
  useEffect(() => {
    function onPause() {
      setIsPlaying(false);
    }
    function onResume() {
      stopSpeaking(); // Auto-mute/duck cozy TTS when playback resumes
      hasEverPlayedRef.current = true;
      setProactiveNudge(null);
      setIsPlaying(true);
    }
    function onWindowMessage(event: MessageEvent) {
      const data = event.data as {
        source?: string;
        type?: string;
        title?: string;
        seasonEpisode?: string;
        currentTimeSec?: number;
        isPlaying?: boolean;
        eventKind?: string;
      } | null;
      if (!data || data.source !== "extension") return;

      if (data.type === "KINO_TITLE_CHANGED" && data.title) {
        const nextTitle = data.title.trim();
        const nextEp = data.seasonEpisode?.trim() || undefined;
        setMedia((prev) => {
          if (
            prev.title.toLowerCase() === nextTitle.toLowerCase() &&
            (prev.seasonEpisode || "") === (nextEp || "")
          ) {
            return prev;
          }
          setMessages([]);
          triggerProactiveNudge("new-episode");
          return {
            id: `ext-${nextTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
            title: nextTitle,
            type: nextEp ? "series" : "movie",
            year: prev.year || 2026,
            seasonEpisode: nextEp,
            runtimeSeconds: nextEp ? 3600 : 7200,
            tagline: "auto-detected from your stream.",
            source: "custom",
          };
        });
      }

      if (typeof data.currentTimeSec === "number") {
        setTimestampSeconds(Math.max(0, Math.floor(data.currentTimeSec)));
      }
      if (typeof data.isPlaying === "boolean") {
        if (data.isPlaying) {
          stopSpeaking();
          hasEverPlayedRef.current = true;
        }
        setIsPlaying(data.isPlaying);
      }
      if (data.eventKind === "seek-back") {
        triggerProactiveNudge("seek-back");
      } else if (data.eventKind === "long-pause") {
        triggerProactiveNudge("long-pause");
      }
    }

    window.addEventListener(PLAYBACK_EVENTS.PAUSE, onPause);
    window.addEventListener(PLAYBACK_EVENTS.RESUME, onResume);
    window.addEventListener("message", onWindowMessage);
    return () => {
      window.removeEventListener(PLAYBACK_EVENTS.PAUSE, onPause);
      window.removeEventListener(PLAYBACK_EVENTS.RESUME, onResume);
      window.removeEventListener("message", onWindowMessage);
    };
  }, [triggerProactiveNudge]);

  // Broadcast subtle sync state for extension listeners
  useEffect(() => {
    emitSyncState({
      title: media.title,
      timestampSeconds,
      isPlaying,
    });
  }, [media.title, timestampSeconds, isPlaying]);

  // Rate-limited proactive micro-beat when paused >8s after watching has started
  useEffect(() => {
    if (isPlaying) {
      hasEverPlayedRef.current = true;
      stopSpeaking(); // Auto-mute/duck TTS when user resumes playback
      return;
    }
    if (!hasEverPlayedRef.current && timestampSeconds === 0) return;

    const timer = window.setTimeout(() => {
      triggerProactiveNudge("long-pause");
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [isPlaying, timestampSeconds, triggerProactiveNudge]);

  // Drift-resistant wall-clock timer
  useEffect(() => {
    if (!isPlaying) {
      lastTickRef.current = null;
      subSecondAccRef.current = 0;
      return;
    }
    lastTickRef.current = Date.now();
    const interval = window.setInterval(() => {
      const now = Date.now();
      const elapsedMs = now - (lastTickRef.current ?? now);
      lastTickRef.current = now;
      subSecondAccRef.current += elapsedMs;

      if (subSecondAccRef.current >= 1000) {
        const wholeSeconds = Math.floor(subSecondAccRef.current / 1000);
        subSecondAccRef.current -= wholeSeconds * 1000;
        setTimestampSeconds((prev) => {
          const max = media.runtimeSeconds || 14400;
          const next = clampTimecode(prev + wholeSeconds, max);
          if (next >= max) setIsPlaying(false);
          return next;
        });
      }
    }, 250);
    return () => window.clearInterval(interval);
  }, [isPlaying, media.runtimeSeconds]);

  const handleNudge = useCallback(
    (delta: number) => {
      setTimestampSeconds((prev) => {
        const next = clampTimecode(prev + delta, media.runtimeSeconds || 14400);
        if (delta < 0 && next < prev) {
          triggerProactiveNudge("seek-back");
        }
        return next;
      });
    },
    [media.runtimeSeconds, triggerProactiveNudge]
  );

  const handleScrub = useCallback(
    (seconds: number) => {
      setTimestampSeconds((prev) => {
        const next = clampTimecode(seconds, media.runtimeSeconds || 14400);
        if (prev - next >= 4) {
          triggerProactiveNudge("seek-back");
        }
        return next;
      });
    },
    [media.runtimeSeconds, triggerProactiveNudge]
  );

  // Keyboard shortcuts when unfocused
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (modalOpen || settingsOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleNudge(-10);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNudge(10);
      } else if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        setMode((prev) => {
          const idx = MODE_CYCLE.indexOf(prev);
          return MODE_CYCLE[(idx + 1) % MODE_CYCLE.length];
        });
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalOpen, settingsOpen, handleNudge]);

  // Auto-grow composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [inputValue]);

  const sendMessage = useCallback(
    async (rawText: string, fromVoice = false) => {
      const content = rawText.trim();
      if (!content || isLoading) return;

      stopSpeaking();
      setProactiveNudge(null);
      const exactSeconds = timestampSeconds;
      const exactFormatted = formatTimecode(exactSeconds);
      const activeRoute = resolveRouteForMode(vault, mode);
      const routeIsLive = hasActiveByokConfig(vault, mode);
      const shouldUseMock =
        useMock || (!routeIsLive && !serverConfig?.hasOpenRouterKey);

      const updatedMemory = updateBuddyMemoryFromUserTurn(
        buddyMemory,
        content,
        exactFormatted
      );
      setBuddyMemory(updatedMemory);

      const userMessage: ChatMessage = {
        id: createId(),
        role: "user",
        content,
        mode,
        timestampSeconds: exactSeconds,
        timestampFormatted: exactFormatted,
        createdAt: Date.now(),
        fromVoice,
      };

      const nextHistory = [...messages, userMessage];
      setMessages(nextHistory);
      setInputValue("");
      setIsLoading(true);

      const fallbackReply = () => {
        const mock = generateMockResponse(
          media,
          mode,
          content,
          exactSeconds,
          exactFormatted,
          safeIntelItems[0]?.snippet,
          updatedMemory
        );
        const citations =
          mode === "buddy" || mock.spoilerShielded
            ? []
            : toCitations(safeIntelItems, 3);
        const replyMsg: ChatMessage = {
          id: createId(),
          role: "assistant",
          content: mock.reply,
          mode,
          timestampSeconds: exactSeconds,
          timestampFormatted: exactFormatted,
          createdAt: Date.now(),
          spoilerShielded: mock.spoilerShielded,
          isMock: true,
          modelLabel:
            mode === "buddy"
              ? "demo · buddy"
              : mode === "hybrid"
              ? "demo · hybrid"
              : "demo · critic",
          citations,
        };
        setMessages((prev) => [...prev, replyMsg]);
        speakReply(mock.reply, voiceSettings, mode === "buddy");
      };

      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (routeIsLive && activeRoute.apiKey.trim()) {
          // Pass API key via header so it's never mixed with body logs
          headers["x-kino-api-key"] = activeRoute.apiKey.trim();
        }

        const res = await fetch("/api/chat", {
          method: "POST",
          headers,
          body: JSON.stringify({
            messages: nextHistory
              .filter((m) => !m.isError)
              .map((m) => ({ role: m.role, content: m.content })),
            media,
            timestampSeconds: exactSeconds,
            timestampFormatted: exactFormatted,
            mode,
            useMock: shouldUseMock,
            byokRoute: routeIsLive
              ? {
                  provider: activeRoute.provider,
                  baseUrl: activeRoute.baseUrl,
                  modelId: activeRoute.modelId,
                }
              : undefined,
            intelSnippets: safeIntelItems.slice(0, 4),
            allowFullSeriesLore: intelSettings.allowFullSeriesLore,
            buddyMemory: updatedMemory,
          }),
        });

        if (!res.ok) {
          if (shouldUseMock) {
            fallbackReply();
            return;
          }
          let errMsg = "Couldn't reach your model endpoint. Check Settings → Keys.";
          try {
            const errJson = (await res.json()) as { error?: string };
            if (errJson.error) errMsg = errJson.error;
          } catch {
            // Keep default
          }
          setMessages((prev) => [
            ...prev,
            {
              id: createId(),
              role: "assistant",
              content: errMsg,
              mode,
              timestampSeconds: exactSeconds,
              timestampFormatted: exactFormatted,
              createdAt: Date.now(),
              isError: true,
            },
          ]);
          return;
        }

        const data = (await res.json()) as ChatResponsePayload;
        setMessages((prev) => [
          ...prev,
          {
            id: createId(),
            role: "assistant",
            content: data.reply,
            mode: data.mode,
            timestampSeconds: exactSeconds,
            timestampFormatted: data.timestampFormatted,
            createdAt: Date.now(),
            spoilerShielded: data.spoilerShielded,
            isMock: data.isMock,
            modelLabel: data.modelLabel,
            citations: data.citations,
          },
        ]);
        speakReply(data.reply, voiceSettings, data.mode === "buddy");
      } catch {
        if (shouldUseMock) {
          fallbackReply();
          return;
        }
        setMessages((prev) => [
          ...prev,
          {
            id: createId(),
            role: "assistant",
            content: "Connection dropped—check your key or switch to Demo Mode.",
            mode,
            timestampSeconds: exactSeconds,
            timestampFormatted: exactFormatted,
            createdAt: Date.now(),
            isError: true,
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [
      isLoading,
      timestampSeconds,
      vault,
      mode,
      useMock,
      serverConfig?.hasOpenRouterKey,
      buddyMemory,
      messages,
      media,
      safeIntelItems,
      intelSettings.allowFullSeriesLore,
      voiceSettings,
    ]
  );

  function handleSelectMedia(nextMedia: MediaItem, startSeconds = 0) {
    stopSpeaking();
    setMedia(nextMedia);
    setTimestampSeconds(
      clampTimecode(startSeconds, nextMedia.runtimeSeconds || 14400)
    );
    setIsPlaying(false);
    setMessages([]);
    setBuddyMemory(EMPTY_BUDDY_MEMORY);
    hasEverPlayedRef.current = startSeconds > 0;
    triggerProactiveNudge("new-episode");
  }

  const lastAssistantMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === "assistant" && !messages[i].isError) {
        return messages[i];
      }
    }
    return null;
  }, [messages]);

  const isCinephile = mode === "cinephile";
  const canSend = inputValue.trim().length > 0 && !isLoading;

  return (
    <div className="h-[100dvh] w-full flex flex-col overflow-hidden">
      {/* One calm top strip */}
      <SyncBar
        media={media}
        mode={mode}
        onModeChange={setMode}
        timestampSeconds={timestampSeconds}
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((prev) => !prev)}
        onNudge={handleNudge}
        onScrub={handleScrub}
        onOpenSelector={() => setModalOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        hasIntelBadge={safeIntelItems.length > 0}
      />

      {/* Honest mobile web fallback banner (DRM apps block external overlays) */}
      {!mobileBannerDismissed && (
        <div
          id="mobile-pip-banner"
          className="md:hidden shrink-0 px-4 py-2 bg-[#141414]/90 border-b border-white/[0.07] flex items-center justify-between gap-2 text-[11px] text-[#8A8680]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Smartphone className="w-3.5 h-3.5 text-[#F2ECE4]/80 shrink-0" strokeWidth={1.5} />
            <span className="truncate">
              <strong className="text-[#F2ECE4]/90 font-medium">Sync / PiP Buddy:</strong>{" "}
              native Netflix mobile blocks overlays—use PiP + manual sync.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileBannerDismissed(true)}
            aria-label="Dismiss mobile note"
            className="p-1 text-[#8A8680] hover:text-[#F2ECE4] shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        </div>
      )}

      {/* One central editorial feed */}
      <main className="flex-1 min-h-0 flex flex-col relative">
        <ChatFeed
          messages={messages}
          isLoading={isLoading}
          mode={mode}
          media={media}
          timestampSeconds={timestampSeconds}
          isPlaying={isPlaying}
          safeIntelCount={safeIntelItems.length}
          onStartWatching={() => {
            setIsPlaying(true);
            textareaRef.current?.focus();
          }}
          onJumpToTime={(sec) => handleScrub(sec)}
          onSelectPreset={(item) => handleSelectMedia(item, 0)}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-[#0A0A0A] to-transparent"
        />
      </main>

      {/* One calm bottom composer + proactive nudge chip + 3–4 quick chips */}
      <footer className="shrink-0 w-full px-4 sm:px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
        <div className="max-w-[680px] mx-auto space-y-2">
          {proactiveNudge && (
            <div
              id="proactive-nudge-chip"
              className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-full bg-[#141414]/90 border border-white/[0.12] backdrop-blur-md text-[12px] text-[#F2ECE4]"
            >
              <button
                type="button"
                onClick={() => void sendMessage(proactiveNudge.suggestedPrompt)}
                className="flex items-center gap-2 text-left min-w-0 truncate cursor-pointer hover:text-white"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#C1002A] shrink-0" />
                <span className="truncate">{proactiveNudge.text}</span>
              </button>
              <button
                type="button"
                onClick={() => setProactiveNudge(null)}
                aria-label="Dismiss nudge"
                className="text-[#8A8680] hover:text-[#F2ECE4] shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </div>
          )}

          <QuickPills
            mode={mode}
            disabled={isLoading}
            onSelect={(prompt) => void sendMessage(prompt)}
          />

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(inputValue, false);
            }}
            className={`relative flex items-end gap-1.5 rounded-2xl kino-surface pl-2.5 pr-2 py-1.5 transition-colors duration-200 ${
              isCinephile
                ? "focus-within:border-[#C1002A]/55"
                : "focus-within:border-white/[0.22]"
            }`}
          >
            <MicButton
              disabled={isLoading}
              isCinephile={isCinephile}
              onListeningChange={setIsListening}
              onTranscriptChange={(text, isFinal) => {
                setInputValue(text);
                if (isFinal && text) {
                  void sendMessage(text, true);
                }
              }}
            />

            <textarea
              ref={textareaRef}
              id="chat-input"
              rows={1}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage(inputValue, false);
                }
              }}
              placeholder={
                isListening
                  ? "listening… whisper your reaction"
                  : mode === "hybrid"
                  ? "react, ask a critic note, or tap the mic..."
                  : isCinephile
                  ? "ask about framing, score, or motifs..."
                  : "whisper something cozy about this scene..."
              }
              className="flex-1 bg-transparent resize-none border-0 outline-none text-[14px] leading-[1.5] text-[#F2ECE4] placeholder:text-[#8A8680]/75 py-1.5 max-h-[120px] kino-scroll"
            />

            <TtsToggleButton
              enabled={voiceSettings.ttsEnabled}
              onToggle={() =>
                setVoiceSettings((prev) => ({
                  ...prev,
                  ttsEnabled: !prev.ttsEnabled,
                }))
              }
            />

            <button
              id="chat-send-btn"
              type="submit"
              disabled={!canSend}
              aria-label="Send message"
              className={`shrink-0 flex items-center justify-center w-8 h-8 rounded-full transition-all duration-200 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                isCinephile
                  ? canSend
                    ? "bg-[#C1002A] text-[#F2ECE4] hover:bg-[#a90024]"
                    : "bg-white/[0.06] text-[#8A8680]"
                  : canSend
                  ? "bg-[#F2ECE4] text-[#0A0A0A] hover:bg-white"
                  : "bg-white/[0.06] text-[#8A8680]"
              }`}
            >
              <ArrowUp className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </form>
        </div>
      </footer>

      {/* Draggable Floating Corner Pop-Up Buddy */}
      <CornerBuddyWidget
        visible={cornerWidgetVisible}
        media={media}
        mode={mode}
        timestampSeconds={timestampSeconds}
        isPlaying={isPlaying}
        isLoading={isLoading}
        lastAssistantMessage={lastAssistantMessage}
        onPauseForCorner={() => {
          emitPauseStream({
            source: "corner-widget",
            timestampSeconds,
            title: media.title,
          });
          setIsPlaying(false);
        }}
        onResumeAndClose={() => {
          emitResumeStream({
            source: "corner-widget",
            timestampSeconds,
            title: media.title,
          });
          setIsPlaying(true);
        }}
        onSendMessage={(text, fromVoice) => void sendMessage(text, fromVoice)}
      />

      {/* Unified Settings Drawer (BYOK Keys, Web Intel, Voice, Sync) */}
      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        mode={mode}
        vault={vault}
        onChangeVault={handleVaultChange}
        onClearVault={handleClearVault}
        useMock={useMock}
        onToggleMock={setUseMock}
        serverConfig={serverConfig}
        intelSettings={intelSettings}
        onChangeIntelSettings={setIntelSettings}
        intelItems={safeIntelItems}
        blockedIntelCount={blockedIntelCount}
        isFetchingIntel={isFetchingIntel}
        onRefreshIntel={() => void fetchIntelForMedia(media, true)}
        voiceSettings={voiceSettings}
        onChangeVoiceSettings={setVoiceSettings}
        cornerWidgetVisible={cornerWidgetVisible}
        onToggleCornerWidget={setCornerWidgetVisible}
        messageCount={messages.length}
        onClearChat={() => setMessages([])}
        onResetTimer={() => {
          setIsPlaying(false);
          setTimestampSeconds(0);
        }}
      />

      {/* Screening-room Media Selector Modal */}
      <MediaModal
        open={modalOpen}
        currentMedia={media}
        currentSeconds={timestampSeconds}
        onClose={() => setModalOpen(false)}
        onSelectMedia={handleSelectMedia}
        onJumpTime={handleScrub}
      />
    </div>
  );
}

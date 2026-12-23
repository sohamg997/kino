"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Search, X, Clock, Plus, Check, Film, Tv, Sparkles } from "lucide-react";
import { MEDIA_PRESETS } from "@/lib/presets";
import { formatRuntimeCompact, formatTimecode, parseTimecode } from "@/lib/time";
import type { MediaItem, MediaType } from "@/types/kino";

interface MediaModalProps {
  open: boolean;
  currentMedia: MediaItem;
  currentSeconds: number;
  onClose: () => void;
  onSelectMedia: (item: MediaItem, startSeconds?: number) => void;
  onJumpTime: (seconds: number) => void;
}

export function MediaModal({
  open,
  currentMedia,
  currentSeconds,
  onClose,
  onSelectMedia,
  onJumpTime,
}: MediaModalProps) {
  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState<MediaType | "all">("all");
  const [remoteResults, setRemoteResults] = useState<{
    key: string;
    items: MediaItem[];
  } | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [tab, setTab] = useState<"library" | "custom">("library");
  const [draftTimeInput, setDraftTimeInput] = useState<string | null>(null);

  // Custom entry state
  const [customTitle, setCustomTitle] = useState("");
  const [customType, setCustomType] = useState<MediaType>("movie");
  const [customYear, setCustomYear] = useState("");
  const [customEpisode, setCustomEpisode] = useState("");
  const [customTimestamp, setCustomTimestamp] = useState("00:00:00");

  const timeInput = draftTimeInput ?? formatTimecode(currentSeconds);
  const searchKey = `${filterType}:${query.trim().toLowerCase()}`;

  const localFiltered = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    return MEDIA_PRESETS.filter((item) => {
      const matchType = filterType === "all" || item.type === filterType;
      if (!matchType) return false;
      if (!trimmed) return true;
      return (
        item.title.toLowerCase().includes(trimmed) ||
        (item.director?.toLowerCase().includes(trimmed) ?? false) ||
        (item.genre?.toLowerCase().includes(trimmed) ?? false)
      );
    });
  }, [query, filterType]);

  const results =
    query.trim().length >= 2 && remoteResults?.key === searchKey
      ? remoteResults.items
      : localFiltered;

  useEffect(() => {
    if (!open) return;
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `/api/metadata?q=${encodeURIComponent(trimmed)}&type=${filterType}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as { items?: MediaItem[] };
          if (Array.isArray(data.items) && data.items.length > 0) {
            setRemoteResults({
              key: `${filterType}:${trimmed.toLowerCase()}`,
              items: data.items,
            });
          }
        }
      } catch {
        // Keep instant local matches
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 320);

    return () => {
      clearTimeout(timer);
      controller.abort();
      setIsSearching(false);
    };
  }, [query, filterType, open]);

  function handleJumpSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseTimecode(timeInput);
    if (parsed !== null) {
      onJumpTime(Math.min(parsed, currentMedia.runtimeSeconds || 14400));
      setDraftTimeInput(null);
      onClose();
    }
  }

  function handleCustomSubmit(e: React.FormEvent) {
    e.preventDefault();
    const title = customTitle.trim();
    if (!title) return;

    const yearNum = Number(customYear);
    const parsedStart = parseTimecode(customTimestamp) ?? 0;

    const newItem: MediaItem = {
      id: `custom-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`,
      title,
      type: customType,
      year: Number.isFinite(yearNum) && yearNum > 1880 ? yearNum : new Date().getFullYear(),
      seasonEpisode:
        customType !== "movie" && customEpisode.trim()
          ? customEpisode.trim().toUpperCase()
          : undefined,
      runtimeSeconds: customType === "movie" ? 7200 : customType === "anime" ? 1440 : 3000,
      tagline: "custom screening locked to your watch clock.",
      source: "custom",
    };

    onSelectMedia(newItem, parsedStart);
    setCustomTitle("");
    setCustomEpisode("");
    setCustomTimestamp("00:00:00");
    setDraftTimeInput(null);
    onClose();
  }

  function renderTypeIcon(type: MediaType) {
    if (type === "anime") return <Sparkles className="w-3 h-3" strokeWidth={1.5} />;
    if (type === "series") return <Tv className="w-3 h-3" strokeWidth={1.5} />;
    return <Film className="w-3 h-3" strokeWidth={1.5} />;
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/72 backdrop-blur-sm p-0 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setDraftTimeInput(null);
              onClose();
            }
          }}
        >
          <motion.div
            id="media-selector-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Change what you are watching"
            initial={{ opacity: 0, y: 20, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.985 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="w-full sm:max-w-[540px] max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-2xl kino-surface-elevated shadow-[0_32px_90px_rgba(0,0,0,0.85)] overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-white/[0.08]">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8A8680]">
                  Screening Room
                </p>
                <h2 className="font-serif text-[26px] leading-tight text-[#F2ECE4] mt-0.5">
                  Now Playing
                </h2>
              </div>
              <button
                id="media-modal-close"
                type="button"
                onClick={() => {
                  setDraftTimeInput(null);
                  onClose();
                }}
                aria-label="Close selector"
                className="p-2 rounded-full text-[#8A8680] hover:text-[#F2ECE4] hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            {/* Direct Timecode Jump Bar */}
            <form
              onSubmit={handleJumpSubmit}
              className="flex items-center justify-between gap-3 px-5 py-3 border-b border-white/[0.07] bg-white/[0.02]"
            >
              <div className="flex items-center gap-2 text-[#8A8680] shrink-0">
                <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span className="font-mono text-[10.5px] uppercase tracking-[0.12em]">
                  Jump to
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="modal-timecode-input"
                  type="text"
                  value={timeInput}
                  onChange={(e) => setDraftTimeInput(e.target.value)}
                  placeholder="00:42:18"
                  className="w-24 bg-[#0A0A0A]/80 border border-white/[0.1] rounded-md px-2.5 py-1 font-mono text-[12px] text-[#F2ECE4] text-center focus:outline-none focus:border-white/30"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-md border border-white/[0.12] text-[11px] font-mono text-[#F2ECE4]/90 hover:bg-white/[0.08] transition-colors cursor-pointer"
                >
                  Lock
                </button>
              </div>
            </form>

            {/* Tabs */}
            <div className="flex items-center gap-5 px-5 pt-3 border-b border-white/[0.07]">
              <button
                type="button"
                onClick={() => setTab("library")}
                className={`pb-2.5 text-[12px] font-medium border-b transition-colors cursor-pointer ${
                  tab === "library"
                    ? "border-[#F2ECE4] text-[#F2ECE4]"
                    : "border-transparent text-[#8A8680] hover:text-[#F2ECE4]"
                }`}
              >
                Curated &amp; Search
              </button>
              <button
                type="button"
                onClick={() => setTab("custom")}
                className={`pb-2.5 text-[12px] font-medium border-b transition-colors cursor-pointer flex items-center gap-1.5 ${
                  tab === "custom"
                    ? "border-[#F2ECE4] text-[#F2ECE4]"
                    : "border-transparent text-[#8A8680] hover:text-[#F2ECE4]"
                }`}
              >
                <Plus className="w-3 h-3" strokeWidth={1.5} />
                Custom Title
              </button>
            </div>

            {tab === "library" ? (
              <div className="flex flex-col flex-1 min-h-0">
                {/* Search + Type Filter */}
                <div className="px-5 py-3 space-y-2.5 border-b border-white/[0.06]">
                  <div className="relative">
                    <Search
                      className="w-3.5 h-3.5 text-[#8A8680] absolute left-3 top-1/2 -translate-y-1/2"
                      strokeWidth={1.5}
                    />
                    <input
                      id="media-search-input"
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search films, series, or anime (Jikan / TMDB)..."
                      className="w-full bg-[#0A0A0A]/80 border border-white/[0.09] rounded-lg pl-9 pr-3 py-2 text-[13px] text-[#F2ECE4] placeholder:text-[#8A8680]/70 focus:outline-none focus:border-white/25 transition-colors"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(["all", "movie", "series", "anime"] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setFilterType(type)}
                        className={`px-2.5 py-1 rounded-full font-mono text-[10px] uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                          filterType === type
                            ? "bg-[#F2ECE4] text-[#0A0A0A] border-[#F2ECE4]"
                            : "bg-transparent text-[#8A8680] border-white/[0.09] hover:text-[#F2ECE4]"
                        }`}
                      >
                        {type === "all" ? "All" : type}
                      </button>
                    ))}
                    {isSearching && (
                      <span className="ml-auto font-mono text-[10px] text-[#8A8680]">
                        searching…
                      </span>
                    )}
                  </div>
                </div>

                {/* Result List */}
                <div className="flex-1 overflow-y-auto kino-scroll divide-y divide-white/[0.06] px-2 py-2">
                  {results.length === 0 ? (
                    <div className="px-4 py-10 text-center space-y-2">
                      <p className="font-serif italic text-[20px] text-[#F2ECE4]/80">
                        Nothing matched that frame.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setCustomTitle(query);
                          setTab("custom");
                        }}
                        className="font-mono text-[11px] text-[#F2ECE4] underline underline-offset-4 cursor-pointer"
                      >
                        Add &ldquo;{query}&rdquo; as a custom title
                      </button>
                    </div>
                  ) : (
                    results.map((item) => {
                      const active = item.id === currentMedia.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onSelectMedia(item, 0);
                            onClose();
                          }}
                          className={`w-full text-left px-3.5 py-3 rounded-xl flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                            active
                              ? "bg-white/[0.07]"
                              : "hover:bg-white/[0.04]"
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-serif text-[21px] leading-none text-[#F2ECE4] truncate">
                                {item.title}
                              </span>
                              {item.seasonEpisode && (
                                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-[#F2ECE4]/85">
                                  {item.seasonEpisode}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 font-mono text-[10.5px] text-[#8A8680]">
                              <span className="inline-flex items-center gap-1 capitalize">
                                {renderTypeIcon(item.type)}
                                {item.type}
                              </span>
                              <span>·</span>
                              <span>{item.year}</span>
                              <span>·</span>
                              <span>{formatRuntimeCompact(item.runtimeSeconds)}</span>
                              {(item.director || item.studio) && (
                                <>
                                  <span className="hidden sm:inline">·</span>
                                  <span className="hidden sm:inline truncate">
                                    {item.director || item.studio}
                                  </span>
                                </>
                              )}
                            </div>
                            {item.tagline && (
                              <p className="text-[12px] text-[#8A8680]/85 italic truncate">
                                {item.tagline}
                              </p>
                            )}
                          </div>

                          <div className="shrink-0 pt-1">
                            {active ? (
                              <Check
                                className="w-4 h-4 text-[#F2ECE4]"
                                strokeWidth={1.5}
                              />
                            ) : (
                              <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#8A8680]/70">
                                {item.source === "jikan"
                                  ? "MAL"
                                  : item.source === "tmdb"
                                  ? "TMDB"
                                  : ""}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              /* Custom Title Form */
              <form
                onSubmit={handleCustomSubmit}
                className="p-5 space-y-4 overflow-y-auto kino-scroll"
              >
                <div className="space-y-1.5">
                  <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8A8680]">
                    Title
                  </label>
                  <input
                    id="custom-title-input"
                    type="text"
                    required
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="e.g. Past Lives, Monster, Succession"
                    className="w-full bg-[#0A0A0A]/80 border border-white/[0.1] rounded-lg px-3 py-2 text-[13.5px] text-[#F2ECE4] placeholder:text-[#8A8680]/60 focus:outline-none focus:border-white/30"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(["movie", "series", "anime"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setCustomType(type)}
                      className={`py-2 rounded-lg border font-mono text-[10.5px] uppercase tracking-[0.12em] capitalize transition-colors cursor-pointer ${
                        customType === type
                          ? "bg-[#F2ECE4] text-[#0A0A0A] border-[#F2ECE4]"
                          : "bg-[#0A0A0A]/60 text-[#8A8680] border-white/[0.08] hover:text-[#F2ECE4]"
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8A8680]">
                      Year
                    </label>
                    <input
                      type="number"
                      min={1888}
                      max={2035}
                      value={customYear}
                      onChange={(e) => setCustomYear(e.target.value)}
                      placeholder="2026"
                      className="w-full bg-[#0A0A0A]/80 border border-white/[0.1] rounded-lg px-3 py-2 font-mono text-[12.5px] text-[#F2ECE4] placeholder:text-[#8A8680]/60 focus:outline-none focus:border-white/30"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8A8680]">
                      Start Timecode
                    </label>
                    <input
                      type="text"
                      value={customTimestamp}
                      onChange={(e) => setCustomTimestamp(e.target.value)}
                      placeholder="00:00:00"
                      className="w-full bg-[#0A0A0A]/80 border border-white/[0.1] rounded-lg px-3 py-2 font-mono text-[12.5px] text-[#F2ECE4] focus:outline-none focus:border-white/30"
                    />
                  </div>
                </div>

                {customType !== "movie" && (
                  <div className="space-y-1.5">
                    <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8A8680]">
                      Season / Episode
                    </label>
                    <input
                      type="text"
                      value={customEpisode}
                      onChange={(e) => setCustomEpisode(e.target.value)}
                      placeholder="e.g. S2 E04"
                      className="w-full bg-[#0A0A0A]/80 border border-white/[0.1] rounded-lg px-3 py-2 font-mono text-[12.5px] text-[#F2ECE4] placeholder:text-[#8A8680]/60 focus:outline-none focus:border-white/30"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#F2ECE4] text-[#0A0A0A] text-[13px] font-medium hover:bg-[#F2ECE4]/90 transition-colors cursor-pointer"
                >
                  Lock Screening
                </button>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

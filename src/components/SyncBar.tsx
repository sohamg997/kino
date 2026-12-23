"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Play,
  Pause,
  ChevronDown,
  SlidersHorizontal,
  Undo2,
  Redo2,
} from "lucide-react";
import { formatTimecode } from "@/lib/time";
import { ModeToggle } from "@/components/ModeToggle";
import type { KinoMode, MediaItem } from "@/types/kino";

interface SyncBarProps {
  media: MediaItem;
  mode: KinoMode;
  onModeChange: (mode: KinoMode) => void;
  timestampSeconds: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onNudge: (deltaSeconds: number) => void;
  onScrub: (seconds: number) => void;
  onOpenSelector: () => void;
  onOpenSettings: () => void;
  hasIntelBadge?: boolean;
}

export function SyncBar({
  media,
  mode,
  onModeChange,
  timestampSeconds,
  isPlaying,
  onTogglePlay,
  onNudge,
  onScrub,
  onOpenSelector,
  onOpenSettings,
  hasIntelBadge = false,
}: SyncBarProps) {
  const [showScrubber, setShowScrubber] = useState(false);

  const isCinephile = mode === "cinephile";
  const isHybrid = mode === "hybrid";
  const maxSeconds = Math.max(media.runtimeSeconds || 7200, 60);
  const progressPct = Math.min(100, Math.max(0, (timestampSeconds / maxSeconds) * 100));

  const dotColorClass = isCinephile
    ? "bg-[#C1002A]"
    : isHybrid
    ? isPlaying
      ? "bg-[#C1002A]"
      : "bg-[#F2ECE4]/75"
    : isPlaying
    ? "bg-[#F2ECE4]"
    : "bg-[#52504C]";

  const shouldPulse = isPlaying || isCinephile;

  return (
    <header className="relative z-30 shrink-0 w-full bg-[#0A0A0A]/82 backdrop-blur-md border-b border-white/[0.07]">
      <div className="w-full max-w-[1120px] mx-auto px-4 sm:px-6">
        {/* One calm top strip: Title + HH:MM:SS + Play/Pause + Mode pill + Settings */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 py-2.5 md:py-0 md:h-[60px]">
          <div className="flex items-center justify-between md:justify-start gap-2.5 min-w-0">
            <button
              id="now-playing-selector-btn"
              type="button"
              onClick={onOpenSelector}
              className="group flex items-center gap-2.5 min-w-0 text-left cursor-pointer focus:outline-none"
              title="Switch what you're watching"
            >
              <span className="relative flex h-2 w-2 shrink-0 items-center justify-center">
                {shouldPulse && (
                  <motion.span
                    key={`${mode}-${isPlaying}`}
                    animate={{
                      scale: [1, 2.2, 1],
                      opacity: isPlaying ? [0.6, 0, 0.6] : [0.28, 0, 0.28],
                    }}
                    transition={{
                      duration: isPlaying ? 2.2 : 3.4,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    className={`absolute inline-flex h-full w-full rounded-full ${dotColorClass}`}
                  />
                )}
                <span
                  id="status-indicator-dot"
                  data-mode={mode}
                  data-playing={String(isPlaying)}
                  className={`relative inline-flex h-1.5 w-1.5 rounded-full transition-colors duration-300 ${dotColorClass}`}
                />
              </span>

              <span className="font-serif text-[22px] sm:text-[24px] leading-none text-[#F2ECE4] group-hover:text-white truncate transition-colors">
                {media.title}
              </span>
              {media.seasonEpisode && (
                <span className="font-mono text-[10px] text-[#8A8680] shrink-0 hidden sm:inline">
                  {media.seasonEpisode}
                </span>
              )}
              <ChevronDown
                className="w-3.5 h-3.5 text-[#8A8680] group-hover:text-[#F2ECE4] shrink-0"
                strokeWidth={1.5}
              />
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open settings"
              className="relative md:hidden p-2 rounded-full text-[#8A8680] hover:text-[#F2ECE4] hover:bg-white/[0.06] cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" strokeWidth={1.5} />
              {hasIntelBadge && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#F2ECE4]/70 absolute top-1.5 right-1.5" />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between md:justify-end gap-2.5 sm:gap-3 shrink-0">
            {/* Minimal Play/Pause + HH:MM:SS chip (click timecode to reveal ±10s + scrubber) */}
            <div className="flex items-center gap-1 px-1 py-1 rounded-full bg-[#141414]/80 border border-white/[0.08]">
              <button
                id="play-pause-btn"
                type="button"
                onClick={onTogglePlay}
                title="Play / Pause timer (Space)"
                aria-label={isPlaying ? "Pause timer" : "Start timer"}
                className={`flex items-center justify-center w-6.5 h-6.5 rounded-full transition-colors cursor-pointer ${
                  isPlaying
                    ? isCinephile
                      ? "bg-[#C1002A] text-[#F2ECE4]"
                      : "bg-[#F2ECE4] text-[#0A0A0A]"
                    : "bg-white/[0.08] text-[#F2ECE4] hover:bg-white/[0.14]"
                }`}
              >
                {isPlaying ? (
                  <Pause className="w-3 h-3 fill-current" strokeWidth={1.5} />
                ) : (
                  <Play className="w-3 h-3 fill-current translate-x-[0.5px]" strokeWidth={1.5} />
                )}
              </button>

              <button
                id="timer-display-btn"
                type="button"
                onClick={() => setShowScrubber((prev) => !prev)}
                title="Tap to scrub or nudge ±10s"
                className="pl-1.5 pr-2.5 font-mono text-[11.5px] tracking-[0.04em] tabular-nums text-[#F2ECE4] hover:text-white transition-colors cursor-pointer"
              >
                {formatTimecode(timestampSeconds)}
              </button>
            </div>

            <ModeToggle mode={mode} onChange={onModeChange} />

            <button
              id="settings-trigger"
              type="button"
              onClick={onOpenSettings}
              aria-label="Open settings drawer"
              title="Keys, Web Intel, Voice & Sync"
              className="relative hidden md:inline-flex items-center justify-center w-8 h-8 rounded-full border border-white/[0.08] bg-[#141414]/65 text-[#8A8680] hover:text-[#F2ECE4] hover:border-white/[0.2] transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.5} />
              {hasIntelBadge && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#F2ECE4]/75 absolute top-1.5 right-1.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Expandable precision scrubber & ±10s nudge controls */}
      {showScrubber && (
        <div className="border-t border-white/[0.06] bg-[#0A0A0A]/94 px-4 sm:px-6 py-2.5">
          <div className="max-w-[1120px] mx-auto flex items-center gap-2.5">
            <button
              id="nudge-back-btn"
              type="button"
              onClick={() => onNudge(-10)}
              aria-label="Rewind 10 seconds"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-full border border-white/[0.08] font-mono text-[10px] text-[#8A8680] hover:text-[#F2ECE4] cursor-pointer shrink-0"
            >
              <Undo2 className="w-3 h-3" strokeWidth={1.5} />
              10s
            </button>

            <input
              id="timeline-scrubber"
              type="range"
              min={0}
              max={maxSeconds}
              value={Math.min(timestampSeconds, maxSeconds)}
              onChange={(e) => onScrub(Number(e.target.value))}
              aria-label="Scrub watch timestamp"
              className={`kino-range w-full ${
                isCinephile ? "kino-range-crimson" : ""
              }`}
            />

            <button
              id="nudge-forward-btn"
              type="button"
              onClick={() => onNudge(10)}
              aria-label="Forward 10 seconds"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-full border border-white/[0.08] font-mono text-[10px] text-[#8A8680] hover:text-[#F2ECE4] cursor-pointer shrink-0"
            >
              10s
              <Redo2 className="w-3 h-3" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}

      {/* Ambient progress hairline */}
      <button
        type="button"
        onClick={() => setShowScrubber((prev) => !prev)}
        aria-label="Toggle timeline scrubber"
        className="relative block w-full h-[2px] bg-white/[0.04] cursor-pointer"
      >
        <span
          className={`absolute inset-y-0 left-0 transition-[width,background-color] duration-300 ${
            isCinephile
              ? "bg-[#C1002A]"
              : isHybrid
              ? "bg-[#C1002A]/65"
              : "bg-[#F2ECE4]/55"
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </button>
    </header>
  );
}

"use client";

import { Fragment, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Play, ShieldCheck, ArrowRight, Mic } from "lucide-react";
import { formatRuntimeCompact, formatTimecode } from "@/lib/time";
import { MEDIA_PRESETS } from "@/lib/presets";
import type { ChatMessage, KinoMode, MediaItem } from "@/types/kino";

interface ChatFeedProps {
  messages: ChatMessage[];
  isLoading: boolean;
  mode: KinoMode;
  media: MediaItem;
  timestampSeconds: number;
  isPlaying: boolean;
  safeIntelCount: number;
  onStartWatching: () => void;
  onJumpToTime: (seconds: number) => void;
  onSelectPreset: (item: MediaItem) => void;
}

function renderEditorialText(text: string) {
  const parts = text.split(/(\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em
          key={idx}
          className="font-serif italic text-[1.12em] text-[#F2ECE4] tracking-[0.005em]"
        >
          {part.slice(1, -1)}
        </em>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function ChatFeed({
  messages,
  isLoading,
  mode,
  media,
  timestampSeconds,
  isPlaying,
  safeIntelCount,
  onStartWatching,
  onJumpToTime,
  onSelectPreset,
}: ChatFeedProps) {
  const endRef = useRef<HTMLDivElement>(null);
  const isCinephile = mode === "cinephile";
  const isHybrid = mode === "hybrid";
  const currentFormatted = formatTimecode(timestampSeconds);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, isLoading]);

  if (messages.length === 0 && !isLoading) {
    const creditLine = [
      media.seasonEpisode ?? null,
      String(media.year),
      media.director ? `Dir. ${media.director}` : media.studio ?? null,
      formatRuntimeCompact(media.runtimeSeconds),
    ]
      .filter(Boolean)
      .join(" · ");

    return (
      <div className="flex-1 flex flex-col items-center justify-center px-5 py-8 overflow-y-auto kino-scroll">
        <motion.div
          key={`${media.id}-${mode}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[460px] rounded-2xl kino-surface px-7 py-9 sm:px-9 sm:py-10 text-center shadow-[0_24px_80px_rgba(0,0,0,0.45)]"
        >
          {/* Cozy status kicker */}
          <div className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] text-[#8A8680] mb-5">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isCinephile
                  ? "bg-[#C1002A]"
                  : isHybrid
                  ? "bg-[#C1002A]/85 ring-1 ring-[#F2ECE4]/50"
                  : isPlaying
                  ? "bg-[#F2ECE4]"
                  : "bg-[#8A8680]/60"
              }`}
            />
            <span className="tabular-nums">
              {isPlaying
                ? `cozying up at ${currentFormatted} · zero spoilers past here`
                : `locked at ${currentFormatted} · zero spoilers past here`}
            </span>
          </div>

          <h1 className="font-serif text-[46px] sm:text-[56px] leading-[0.98] tracking-[-0.015em] text-[#F2ECE4]">
            {media.title}
          </h1>

          <p className="mt-3 font-mono text-[10.5px] tracking-[0.04em] text-[#8A8680]">
            {creditLine}
          </p>

          <p className="mt-4.5 text-[13.5px] leading-relaxed text-[#F2ECE4]/75 max-w-[320px] mx-auto">
            {isHybrid
              ? "warm couch-buddy reactions paired with crisp film notes & spoiler-checked fan intel."
              : isCinephile
              ? "ask about framing, color grading, score cues, or motifs up to this exact frame."
              : "hey, grab a blanket—press play and whisper whenever a scene hits."}
          </p>

          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <button
              id="start-watching-btn"
              type="button"
              onClick={onStartWatching}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
                isPlaying
                  ? "border border-white/[0.14] text-[#F2ECE4]/90 bg-white/[0.04]"
                  : isCinephile
                  ? "bg-[#C1002A] text-[#F2ECE4] hover:bg-[#a90024]"
                  : "bg-[#F2ECE4] text-[#0A0A0A] hover:bg-white"
              }`}
            >
              <Play className="w-3 h-3 fill-current" strokeWidth={1.5} />
              <span>{isPlaying ? "Clock Running" : "Start Watching"}</span>
            </button>

            {media.suggestedJumpSeconds && timestampSeconds === 0 && (
              <button
                type="button"
                onClick={() => onJumpToTime(media.suggestedJumpSeconds!)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-white/[0.09] text-[11.5px] font-mono text-[#8A8680] hover:text-[#F2ECE4] hover:border-white/[0.2] transition-colors cursor-pointer"
              >
                <span>Jump to {formatTimecode(media.suggestedJumpSeconds)}</span>
                <ArrowRight className="w-3 h-3" strokeWidth={1.5} />
              </button>
            )}
          </div>

          {safeIntelCount > 0 && (
            <p className="mt-5 font-mono text-[9.5px] text-[#8A8680]/75">
              {safeIntelCount} spoiler-checked community notes ready
            </p>
          )}
        </motion.div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 max-w-[480px]">
          {MEDIA_PRESETS.slice(0, 4).map((preset) => {
            const active = preset.id === media.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`font-serif text-[16px] transition-colors cursor-pointer ${
                  active
                    ? "text-[#F2ECE4] italic underline decoration-white/30 underline-offset-4"
                    : "text-[#8A8680]/75 hover:text-[#F2ECE4]"
                }`}
              >
                {preset.title}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      id="chat-feed"
      className="flex-1 overflow-y-auto kino-scroll px-4 sm:px-6 pt-6 pb-4"
    >
      <div className="max-w-[680px] mx-auto flex flex-col gap-7 pb-6">
        <AnimatePresence initial={false}>
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            const msgIsCinephile = msg.mode === "cinephile";
            const msgIsHybrid = msg.mode === "hybrid";
            const paragraphs = msg.content.split(/\n{2,}/).filter(Boolean);

            if (isUser) {
              return (
                <motion.article
                  key={msg.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-col items-end text-right"
                >
                  <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.06em] text-[#8A8680] mb-1.5 tabular-nums">
                    {msg.fromVoice && <Mic className="w-2.5 h-2.5" strokeWidth={1.5} />}
                    <span>{msg.timestampFormatted}</span>
                    <span>·</span>
                    <span>you</span>
                  </div>
                  <p className="max-w-[85%] sm:max-w-[72%] text-[14.5px] leading-[1.6] text-[#F2ECE4]/90">
                    {msg.content}
                  </p>
                </motion.article>
              );
            }

            return (
              <motion.article
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className={`pl-4 sm:pl-5 border-l ${
                  msg.isError
                    ? "border-amber-500/40"
                    : msgIsCinephile
                    ? "border-l-[2px] border-[#C1002A]"
                    : msgIsHybrid
                    ? "border-l-[2px] border-[#C1002A]/65"
                    : "border-white/[0.16]"
                }`}
              >
                <div className="flex items-center flex-wrap gap-2 font-mono text-[10px] tracking-[0.08em] text-[#8A8680] mb-2 tabular-nums">
                  {(msgIsCinephile || msgIsHybrid) && !msg.isError && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        msgIsCinephile
                          ? "bg-[#C1002A]"
                          : "bg-[#C1002A]/85 ring-1 ring-[#F2ECE4]/40"
                      }`}
                    />
                  )}
                  <span>{msg.timestampFormatted}</span>
                  <span>·</span>
                  <span
                    className={
                      (msgIsCinephile || msgIsHybrid) && !msg.isError
                        ? "text-[#F2ECE4]/85"
                        : "text-[#8A8680]"
                    }
                  >
                    {msg.mode}
                  </span>
                  {msg.spoilerShielded && (
                    <>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 text-[#F2ECE4]/80">
                        <ShieldCheck className="w-3 h-3" strokeWidth={1.5} />
                        shielded
                      </span>
                    </>
                  )}
                  {msg.modelLabel && (
                    <>
                      <span>·</span>
                      <span className="text-[#8A8680]/65">{msg.modelLabel}</span>
                    </>
                  )}
                </div>

                {/* Two-beat rendering for Hybrid mode, single clean editorial block otherwise */}
                <div className="space-y-3 max-w-[96%] sm:max-w-[92%]">
                  {paragraphs.map((para, idx) => (
                    <p
                      key={idx}
                      className={
                        msg.isError
                          ? "text-[13.5px] text-[#8A8680] italic"
                          : msgIsHybrid && idx > 0
                          ? "text-[14px] leading-[1.68] text-[#F2ECE4]/80 pt-2.5 border-t border-white/[0.06]"
                          : msgIsCinephile
                          ? "text-[15px] leading-[1.72] text-[#F2ECE4]"
                          : "text-[15px] leading-[1.62] text-[#F2ECE4]/95"
                      }
                    >
                      {renderEditorialText(para)}
                    </p>
                  ))}
                </div>

                {/* Subtle compact citation chips */}
                {msg.citations && msg.citations.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {msg.citations.map((cite) => (
                      <a
                        key={`${cite.label}-${cite.url}`}
                        href={cite.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center px-2 py-0.5 rounded-full font-mono text-[9.5px] text-[#8A8680] bg-white/[0.03] border border-white/[0.08] hover:text-[#F2ECE4] hover:border-white/[0.2] transition-colors"
                      >
                        {cite.label}
                      </a>
                    ))}
                  </div>
                )}
              </motion.article>
            );
          })}
        </AnimatePresence>

        {isLoading && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={`pl-4 sm:pl-5 border-l ${
              isCinephile || isHybrid
                ? "border-l-[2px] border-[#C1002A]/70"
                : "border-white/[0.12]"
            } py-0.5 flex items-center gap-2.5`}
          >
            <motion.span
              animate={{ opacity: [0.3, 1, 0.3], scale: [0.85, 1.15, 0.85] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
              className={`w-2 h-2 rounded-full ${
                isCinephile || isHybrid ? "bg-[#C1002A]" : "bg-[#F2ECE4]"
              }`}
            />
            <span className="font-mono text-[10.5px] tracking-[0.06em] text-[#8A8680] tabular-nums">
              {currentFormatted} ·{" "}
              {isHybrid
                ? "mixing cozy + critic notes…"
                : isCinephile
                ? "reading the frame…"
                : "listening right beside you…"}
            </span>
          </motion.div>
        )}

        <div ref={endRef} className="h-2" />
      </div>
    </div>
  );
}

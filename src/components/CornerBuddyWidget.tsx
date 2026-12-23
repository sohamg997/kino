"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Play, X, GripHorizontal } from "lucide-react";
import { MicButton } from "@/components/VoiceControls";
import { formatTimecode } from "@/lib/time";
import { QUICK_REACTIONS } from "@/lib/presets";
import type { ChatMessage, KinoMode, MediaItem } from "@/types/kino";

interface CornerBuddyWidgetProps {
  visible: boolean;
  media: MediaItem;
  mode: KinoMode;
  timestampSeconds: number;
  isPlaying: boolean;
  isLoading: boolean;
  lastAssistantMessage: ChatMessage | null;
  onPauseForCorner: () => void;
  onResumeAndClose: () => void;
  onSendMessage: (text: string, fromVoice?: boolean) => void;
}

export function CornerBuddyWidget({
  visible,
  media,
  mode,
  timestampSeconds,
  isPlaying,
  isLoading,
  lastAssistantMessage,
  onPauseForCorner,
  onResumeAndClose,
  onSendMessage,
}: CornerBuddyWidgetProps) {
  const [open, setOpen] = useState(false);
  const [dockSide, setDockSide] = useState<"right" | "left">("right");
  const [draft, setDraft] = useState("");
  const [pausedNotice, setPausedNotice] = useState(false);

  if (!visible) return null;

  const isCinephile = mode === "cinephile";
  const isHybrid = mode === "hybrid";
  const timeFormatted = formatTimecode(timestampSeconds);
  const quickChips = QUICK_REACTIONS[mode].slice(0, 3);

  function handleBubbleClick() {
    const wasPlaying = isPlaying;
    onPauseForCorner();
    setPausedNotice(wasPlaying);
    setOpen(true);
  }

  function handleResumeClose() {
    setOpen(false);
    setPausedNotice(false);
    onResumeAndClose();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || isLoading) return;
    onSendMessage(text, false);
    setDraft("");
  }

  function handleDragEnd(_: unknown, info: { point: { x: number } }) {
    if (typeof window === "undefined") return;
    const midpoint = window.innerWidth / 2;
    setDockSide(info.point.x < midpoint ? "left" : "right");
  }

  const sideClass = dockSide === "right" ? "right-4 sm:right-5" : "left-4 sm:left-5";

  return (
    <div
      className={`fixed bottom-[98px] sm:bottom-5 z-40 flex flex-col ${
        dockSide === "right" ? "items-end" : "items-start"
      } ${sideClass}`}
    >
      {/* Cozy compact corner chat drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            id="corner-buddy-drawer"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="mb-3 w-[300px] sm:w-[328px] rounded-2xl kino-surface-elevated shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08]">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#8A8680]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isCinephile ? "bg-[#C1002A]" : "bg-[#F2ECE4]"
                    }`}
                  />
                  <span className="tabular-nums">
                    {pausedNotice ? "psst, paused it for you" : `locked · ${timeFormatted}`}
                  </span>
                </div>
                <p className="font-serif text-[19px] leading-tight text-[#F2ECE4] truncate mt-0.5">
                  {media.title}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setDockSide((s) => (s === "right" ? "left" : "right"))}
                  title="Snap corner side"
                  aria-label="Toggle corner side"
                  className="p-1.5 rounded-full text-[#8A8680] hover:text-[#F2ECE4] hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  <GripHorizontal className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close corner drawer"
                  className="p-1.5 rounded-full text-[#8A8680] hover:text-[#F2ECE4] hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              </div>
            </div>

            {/* Latest reply whisper */}
            <div className="px-4 py-3 max-h-[150px] overflow-y-auto kino-scroll">
              {isLoading ? (
                <p className="font-mono text-[10.5px] text-[#8A8680] animate-pulse">
                  cozying up a reply at {timeFormatted}…
                </p>
              ) : lastAssistantMessage ? (
                <div
                  className={`pl-3 border-l text-[12.5px] leading-relaxed text-[#F2ECE4]/92 ${
                    lastAssistantMessage.mode === "cinephile"
                      ? "border-[#C1002A]"
                      : lastAssistantMessage.mode === "hybrid"
                      ? "border-[#C1002A]/60"
                      : "border-white/[0.18]"
                  }`}
                >
                  <p className="whitespace-pre-line line-clamp-5">
                    {lastAssistantMessage.content.replace(/\*+/g, "")}
                  </p>
                </div>
              ) : (
                <p className="text-[12.5px] text-[#8A8680] leading-relaxed">
                  {isHybrid
                    ? "whatcha thinking? i'll give you the cozy take + a tiny film note."
                    : "hey, i'm right here—drop a reaction or tap the mic."}
                </p>
              )}
            </div>

            {/* Compact quick chips */}
            <div className="px-3.5 pb-2 flex flex-wrap gap-1.5">
              {quickChips.map((label) => (
                <button
                  key={label}
                  type="button"
                  disabled={isLoading}
                  onClick={() => onSendMessage(label, false)}
                  className="px-2.5 py-1 rounded-full text-[11px] bg-white/[0.04] border border-white/[0.08] text-[#F2ECE4]/82 hover:border-white/[0.22] hover:text-[#F2ECE4] transition-colors cursor-pointer disabled:opacity-40"
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Input + Mic */}
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-1.5 px-3 py-2 border-t border-white/[0.07] bg-[#0A0A0A]/60"
            >
              <MicButton
                compact
                disabled={isLoading}
                isCinephile={isCinephile}
                onTranscriptChange={(text, isFinal) => {
                  setDraft(text);
                  if (isFinal && text) {
                    onSendMessage(text, true);
                    setDraft("");
                  }
                }}
              />
              <input
                id="corner-chat-input"
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="whisper a thought..."
                className="flex-1 bg-transparent text-[12.5px] text-[#F2ECE4] placeholder:text-[#8A8680]/70 focus:outline-none py-1"
              />
              <button
                type="submit"
                disabled={!draft.trim() || isLoading}
                aria-label="Send quick message"
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer disabled:opacity-30 ${
                  isCinephile
                    ? "bg-[#C1002A] text-[#F2ECE4]"
                    : "bg-[#F2ECE4] text-[#0A0A0A]"
                }`}
              >
                <ArrowUp className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </form>

            {/* Resume & Close footer */}
            <button
              id="corner-resume-close-btn"
              type="button"
              onClick={handleResumeClose}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 border-t border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07] text-[11.5px] font-medium text-[#F2ECE4] transition-colors cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" strokeWidth={1.5} />
              <span>Resume &amp; close</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Draggable Floating Corner Bubble */}
      <motion.button
        id="corner-buddy-bubble"
        type="button"
        drag="x"
        dragMomentum={false}
        dragElastic={0.12}
        onDragEnd={handleDragEnd}
        whileTap={{ scale: 0.94 }}
        onClick={handleBubbleClick}
        title="Open corner buddy & auto-pause"
        aria-label="Open KINO corner buddy and pause stream"
        className={`flex items-center gap-2 pl-2.5 pr-3.5 py-2 rounded-full border backdrop-blur-md shadow-[0_12px_36px_rgba(0,0,0,0.65)] transition-colors cursor-pointer ${
          open
            ? isCinephile
              ? "bg-[#C1002A] border-[#C1002A] text-[#F2ECE4]"
              : "bg-[#F2ECE4] border-[#F2ECE4] text-[#0A0A0A]"
            : "bg-[#121212]/90 border-white/[0.14] text-[#F2ECE4] hover:border-white/[0.3]"
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full ${
            open
              ? isCinephile
                ? "bg-[#F2ECE4]"
                : "bg-[#0A0A0A]"
              : isCinephile
              ? "bg-[#C1002A]"
              : isHybrid
              ? "bg-[#C1002A]/90 ring-1 ring-[#F2ECE4]/50"
              : "bg-[#F2ECE4]"
          }`}
        />
        <span className="font-mono text-[10px] uppercase tracking-[0.14em]">
          {open ? "paused" : "kino"}
        </span>
      </motion.button>
    </div>
  );
}

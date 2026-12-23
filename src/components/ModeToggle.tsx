"use client";

import { motion } from "framer-motion";
import type { KinoMode } from "@/types/kino";

interface ModeToggleProps {
  mode: KinoMode;
  onChange: (mode: KinoMode) => void;
}

const MODES: Array<{ id: KinoMode; label: string; shortLabel: string }> = [
  { id: "buddy", label: "Buddy", shortLabel: "Buddy" },
  { id: "hybrid", label: "Hybrid", shortLabel: "Hybrid" },
  { id: "cinephile", label: "Cinephile", shortLabel: "Critic" },
];

export function ModeToggle({ mode, onChange }: ModeToggleProps) {
  return (
    <div
      role="tablist"
      aria-label="Conversation personality mode"
      className="relative inline-flex items-center p-[3px] rounded-full bg-[#141414]/85 border border-white/[0.08] backdrop-blur-md select-none shrink-0"
    >
      {MODES.map((item) => {
        const active = mode === item.id;
        const isCinephile = item.id === "cinephile";
        const isHybrid = item.id === "hybrid";

        return (
          <button
            key={item.id}
            id={`mode-toggle-${item.id}`}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`relative z-10 flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] font-medium tracking-[0.01em] transition-colors duration-200 cursor-pointer ${
              active
                ? isCinephile
                  ? "text-[#F2ECE4]"
                  : "text-[#0A0A0A]"
                : "text-[#8A8680] hover:text-[#F2ECE4]"
            }`}
          >
            {active && (
              <motion.span
                layoutId="kino-mode-pill"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className={`absolute inset-0 rounded-full -z-10 ${
                  isCinephile
                    ? "bg-[#C1002A]"
                    : isHybrid
                    ? "bg-gradient-to-r from-[#F2ECE4] to-[#E6DCD0]"
                    : "bg-[#F2ECE4]"
                }`}
              />
            )}
            <span
              className={`w-1.5 h-1.5 rounded-full transition-colors ${
                active
                  ? isCinephile
                    ? "bg-[#F2ECE4]"
                    : isHybrid
                    ? "bg-[#C1002A]"
                    : "bg-[#0A0A0A]"
                  : isCinephile
                  ? "bg-[#C1002A]/70"
                  : isHybrid
                  ? "bg-[#C1002A]/45 ring-1 ring-[#F2ECE4]/40"
                  : "bg-[#8A8680]/60"
              }`}
            />
            <span className="hidden sm:inline">{item.label}</span>
            <span className="sm:hidden">{item.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}

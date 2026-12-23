"use client";

import { AnimatePresence, motion } from "framer-motion";
import { QUICK_REACTIONS } from "@/lib/presets";
import type { KinoMode } from "@/types/kino";

interface QuickPillsProps {
  mode: KinoMode;
  disabled?: boolean;
  onSelect: (prompt: string) => void;
}

export function QuickPills({ mode, disabled = false, onSelect }: QuickPillsProps) {
  const isCinephile = mode === "cinephile";
  const pills = QUICK_REACTIONS[mode].slice(0, 4);

  return (
    <div className="w-full overflow-x-auto no-scrollbar py-0.5">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="flex items-center gap-1.5 w-max min-w-full"
        >
          {pills.map((label, idx) => (
            <button
              key={label}
              id={`quick-pill-${mode}-${idx}`}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(label)}
              className={`shrink-0 px-3 py-1 rounded-full text-[11.5px] border backdrop-blur-md transition-all duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isCinephile
                  ? "bg-[#141414]/75 border-white/[0.1] text-[#F2ECE4]/90 hover:border-[#C1002A]/60 hover:text-[#F2ECE4]"
                  : "bg-[#141414]/75 border-white/[0.08] text-[#F2ECE4]/82 hover:border-white/[0.24] hover:text-[#F2ECE4]"
              }`}
            >
              {label}
            </button>
          ))}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

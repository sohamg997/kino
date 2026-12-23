"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Volume2, VolumeX } from "lucide-react";
import type { VoiceProvider, VoiceSettings } from "@/types/kino";

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  ttsEnabled: false,
  voiceURI: "",
  rate: 1.0,
  provider: "browser",
  customTtsUrl: "",
};

function cleanTextForSpeech(raw: string, concise = false): string {
  // Keep spoken buddy replies cozy and concise
  const cleaned = raw
    .replace(/\*+/g, "")
    .replace(/\([^)]*demo mode[^)]*\)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  const maxLen = concise ? 155 : 280;
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen);
  const lastPeriod = Math.max(
    sliced.lastIndexOf("."),
    sliced.lastIndexOf("!"),
    sliced.lastIndexOf("?")
  );
  return lastPeriod > 60 ? sliced.slice(0, lastPeriod + 1) : `${sliced}…`;
}

export const browserVoiceProvider: VoiceProvider = {
  id: "browser",
  speak(text: string, settings: VoiceSettings) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const spoken = cleanTextForSpeech(text, true);
    if (!spoken) return;

    const utterance = new SpeechSynthesisUtterance(spoken);
    utterance.rate = Math.min(1.5, Math.max(0.75, settings.rate || 1.0));
    utterance.pitch = 1.02;

    if (settings.voiceURI) {
      const match = window.speechSynthesis
        .getVoices()
        .find((v) => v.voiceURI === settings.voiceURI);
      if (match) utterance.voice = match;
    }

    window.speechSynthesis.speak(utterance);
  },
  stop() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
  },
};

export const customEndpointVoiceProvider: VoiceProvider = {
  id: "custom",
  async speak(text: string, settings: VoiceSettings) {
    if (!settings.customTtsUrl.trim()) {
      browserVoiceProvider.speak(text, settings);
      return;
    }
    try {
      const res = await fetch(settings.customTtsUrl.trim(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: cleanTextForSpeech(text, true),
          rate: settings.rate,
          voice: settings.voiceURI,
        }),
      });
      if (!res.ok) {
        browserVoiceProvider.speak(text, settings);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch {
      browserVoiceProvider.speak(text, settings);
    }
  },
  stop() {
    browserVoiceProvider.stop();
  },
};

export function speakReply(
  text: string,
  settings: VoiceSettings,
  concise = false
): void {
  if (!settings.ttsEnabled) return;
  const trimmed = cleanTextForSpeech(text, concise);
  const provider =
    settings.provider === "custom"
      ? customEndpointVoiceProvider
      : browserVoiceProvider;
  void provider.speak(trimmed, settings);
}

export function stopSpeaking(): void {
  browserVoiceProvider.stop();
}

interface SpeechRecognitionResultLike {
  transcript: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<{ isFinal: boolean; 0: SpeechRecognitionResultLike }>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface MicButtonProps {
  disabled?: boolean;
  isCinephile?: boolean;
  onTranscriptChange: (text: string, isFinal: boolean) => void;
  onListeningChange?: (listening: boolean) => void;
  compact?: boolean;
}

export function MicButton({
  disabled = false,
  isCinephile = false,
  onTranscriptChange,
  onListeningChange,
  compact = false,
}: MicButtonProps) {
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const hasSupport =
    typeof window !== "undefined" && Boolean(getSpeechRecognitionCtor());

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  function toggleListening() {
    if (disabled) return;
    if (!hasSupport) return;

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      onListeningChange?.(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    const rec = new Ctor();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.continuous = false;

    rec.onresult = (event) => {
      let combined = "";
      let isFinal = false;
      for (let i = 0; i < event.results.length; i += 1) {
        combined += event.results[i][0]?.transcript ?? "";
        if (event.results[i].isFinal) isFinal = true;
      }
      onTranscriptChange(combined.trim(), isFinal);
    };

    rec.onerror = () => {
      setListening(false);
      onListeningChange?.(false);
    };

    rec.onend = () => {
      setListening(false);
      onListeningChange?.(false);
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
      onListeningChange?.(true);
    } catch {
      setListening(false);
      onListeningChange?.(false);
    }
  }

  return (
    <button
      id={compact ? "corner-mic-btn" : "voice-mic-btn"}
      type="button"
      onClick={toggleListening}
      disabled={disabled || !hasSupport}
      title={
        !hasSupport
          ? "Voice input isn't supported in this browser — type away!"
          : listening
          ? "Stop listening"
          : "Tap to speak (push-to-talk)"
      }
      aria-label={listening ? "Stop voice input" : "Start voice input"}
      className={`shrink-0 flex items-center justify-center rounded-full transition-all duration-200 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
        compact ? "w-7 h-7" : "w-8 h-8"
      } ${
        listening
          ? isCinephile
            ? "bg-[#C1002A] text-[#F2ECE4]"
            : "bg-[#F2ECE4] text-[#0A0A0A]"
          : "text-[#8A8680] hover:text-[#F2ECE4] hover:bg-white/[0.06]"
      }`}
    >
      {hasSupport ? (
        <Mic className={compact ? "w-3.5 h-3.5" : "w-4 h-4"} strokeWidth={1.5} />
      ) : (
        <MicOff className={compact ? "w-3.5 h-3.5" : "w-4 h-4"} strokeWidth={1.5} />
      )}
    </button>
  );
}

interface TtsToggleButtonProps {
  enabled: boolean;
  onToggle: () => void;
}

export function TtsToggleButton({ enabled, onToggle }: TtsToggleButtonProps) {
  return (
    <button
      id="voice-tts-toggle"
      type="button"
      onClick={() => {
        if (enabled) stopSpeaking();
        onToggle();
      }}
      title={enabled ? "Mute cozy voice replies" : "Read replies aloud softly"}
      aria-label={enabled ? "Disable read aloud" : "Enable read aloud"}
      className={`shrink-0 flex items-center justify-center w-8 h-8 rounded-full transition-colors cursor-pointer ${
        enabled
          ? "text-[#F2ECE4] bg-white/[0.09]"
          : "text-[#8A8680] hover:text-[#F2ECE4] hover:bg-white/[0.06]"
      }`}
    >
      {enabled ? (
        <Volume2 className="w-3.5 h-3.5" strokeWidth={1.5} />
      ) : (
        <VolumeX className="w-3.5 h-3.5" strokeWidth={1.5} />
      )}
    </button>
  );
}

"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  KeyRound,
  Globe,
  Volume2,
  SlidersHorizontal,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  Trash2,
  RotateCcw,
  Eye,
  EyeOff,
  ExternalLink,
} from "lucide-react";
import {
  PROVIDER_LIST,
  PROVIDER_PRESETS,
  createDefaultRoute,
} from "@/lib/byokVault";
import type {
  ByokProviderId,
  ByokVaultState,
  IntelSettings,
  IntelSnippet,
  IntelSource,
  KinoMode,
  ProviderRouteConfig,
  ServerConfigStatus,
  VoiceSettings,
} from "@/types/kino";

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  mode: KinoMode;
  vault: ByokVaultState;
  onChangeVault: (next: ByokVaultState) => void;
  onClearVault: () => void;
  useMock: boolean;
  onToggleMock: (next: boolean) => void;
  serverConfig: ServerConfigStatus | null;
  intelSettings: IntelSettings;
  onChangeIntelSettings: (next: IntelSettings) => void;
  intelItems: IntelSnippet[];
  blockedIntelCount: number;
  isFetchingIntel: boolean;
  onRefreshIntel: () => void;
  voiceSettings: VoiceSettings;
  onChangeVoiceSettings: (next: VoiceSettings) => void;
  cornerWidgetVisible: boolean;
  onToggleCornerWidget: (next: boolean) => void;
  messageCount: number;
  onClearChat: () => void;
  onResetTimer: () => void;
}

type DrawerTab = "models" | "intel" | "voice" | "sync";

function RouteEditor({
  label,
  route,
  onChange,
}: {
  label?: string;
  route: ProviderRouteConfig;
  onChange: (next: ProviderRouteConfig) => void;
}) {
  const [revealKey, setRevealKey] = useState(false);
  const preset = PROVIDER_PRESETS[route.provider];

  function handleProviderChange(providerId: ByokProviderId) {
    const nextPreset = PROVIDER_PRESETS[providerId];
    onChange({
      provider: providerId,
      baseUrl: nextPreset.baseUrl,
      modelId:
        label?.toLowerCase().includes("buddy")
          ? nextPreset.defaultBuddyModel
          : nextPreset.defaultHybridModel,
      apiKey: route.apiKey,
    });
  }

  return (
    <div className="space-y-3 p-3.5 rounded-xl bg-[#0A0A0A]/70 border border-white/[0.08]">
      {label && (
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8A8680]">
          {label}
        </p>
      )}

      {/* Provider selector */}
      <div className="space-y-1">
        <label className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#8A8680]">
          Provider
        </label>
        <select
          value={route.provider}
          onChange={(e) => handleProviderChange(e.target.value as ByokProviderId)}
          className="w-full bg-[#141414] border border-white/[0.1] rounded-lg px-3 py-2 text-[12.5px] text-[#F2ECE4] focus:outline-none focus:border-white/30"
        >
          {PROVIDER_LIST.map((p) => (
            <option key={p.id} value={p.id} className="bg-[#121212] text-[#F2ECE4]">
              {p.label}
            </option>
          ))}
        </select>
      </div>

      {/* Base URL (always editable for custom, visible for transparency on others) */}
      {route.provider === "custom" && (
        <div className="space-y-1">
          <label className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#8A8680]">
            Base URL (OpenAI-Compatible)
          </label>
          <input
            type="url"
            value={route.baseUrl}
            onChange={(e) => onChange({ ...route, baseUrl: e.target.value })}
            placeholder="https://api.your-endpoint.com/v1"
            className="w-full bg-[#141414] border border-white/[0.1] rounded-lg px-3 py-2 font-mono text-[11.5px] text-[#F2ECE4] placeholder:text-[#8A8680]/60 focus:outline-none focus:border-white/30"
          />
        </div>
      )}

      {/* Model ID */}
      <div className="space-y-1">
        <label className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#8A8680]">
          Model ID
        </label>
        <input
          type="text"
          value={route.modelId}
          onChange={(e) => onChange({ ...route, modelId: e.target.value })}
          placeholder={preset.defaultHybridModel || "e.g. llama-3.3-70b, gpt-4o"}
          className="w-full bg-[#141414] border border-white/[0.1] rounded-lg px-3 py-2 font-mono text-[11.5px] text-[#F2ECE4] placeholder:text-[#8A8680]/60 focus:outline-none focus:border-white/30"
        />
      </div>

      {/* API Key */}
      <div className="space-y-1">
        <label className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#8A8680]">
          API Key (encrypted locally)
        </label>
        <div className="relative">
          <input
            type={revealKey ? "text" : "password"}
            value={route.apiKey}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => onChange({ ...route, apiKey: e.target.value })}
            placeholder={preset.keyPlaceholder}
            className="w-full bg-[#141414] border border-white/[0.1] rounded-lg pl-3 pr-9 py-2 font-mono text-[11.5px] text-[#F2ECE4] placeholder:text-[#8A8680]/55 focus:outline-none focus:border-white/30"
          />
          <button
            type="button"
            onClick={() => setRevealKey((v) => !v)}
            aria-label={revealKey ? "Hide API key" : "Show API key"}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A8680] hover:text-[#F2ECE4] cursor-pointer"
          >
            {revealKey ? (
              <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
            ) : (
              <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export function SettingsDrawer({
  open,
  onClose,
  mode,
  vault,
  onChangeVault,
  onClearVault,
  useMock,
  onToggleMock,
  serverConfig,
  intelSettings,
  onChangeIntelSettings,
  intelItems,
  blockedIntelCount,
  isFetchingIntel,
  onRefreshIntel,
  voiceSettings,
  onChangeVoiceSettings,
  cornerWidgetVisible,
  onToggleCornerWidget,
  messageCount,
  onClearChat,
  onResetTimer,
}: SettingsDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>("models");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (!open) return;
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [open, onClose]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    function refreshVoices() {
      setVoices(window.speechSynthesis.getVoices());
    }
    refreshVoices();
    window.speechSynthesis.onvoiceschanged = refreshVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [open]);

  function toggleSource(source: IntelSource) {
    onChangeIntelSettings({
      ...intelSettings,
      sources: {
        ...intelSettings.sources,
        [source]: !intelSettings.sources[source],
      },
    });
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/68 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.aside
            id="settings-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="KINO settings"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            className="w-full max-w-[390px] h-full flex flex-col bg-[#101010] border-l border-white/[0.1] shadow-[-24px_0_80px_rgba(0,0,0,0.85)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 pt-5 pb-3.5 border-b border-white/[0.08]">
              <div>
                <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#8A8680]">
                  Cozy Control Room
                </p>
                <h2 className="font-serif text-[26px] leading-tight text-[#F2ECE4]">
                  Settings
                </h2>
              </div>
              <button
                id="settings-drawer-close"
                type="button"
                onClick={onClose}
                aria-label="Close settings"
                className="p-2 rounded-full text-[#8A8680] hover:text-[#F2ECE4] hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            {/* Clean 4-tab bar */}
            <div className="grid grid-cols-4 border-b border-white/[0.08] px-3 pt-2">
              {(
                [
                  { id: "models", label: "Keys", Icon: KeyRound },
                  { id: "intel", label: "Intel", Icon: Globe },
                  { id: "voice", label: "Voice", Icon: Volume2 },
                  { id: "sync", label: "Sync", Icon: SlidersHorizontal },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    id={`settings-tab-${id}`}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`flex items-center justify-center gap-1.5 pb-2.5 pt-1.5 text-[11.5px] font-medium border-b transition-colors cursor-pointer ${
                      active
                        ? mode === "cinephile"
                          ? "border-[#C1002A] text-[#F2ECE4]"
                          : "border-[#F2ECE4] text-[#F2ECE4]"
                        : "border-transparent text-[#8A8680] hover:text-[#F2ECE4]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Drawer body */}
            <div className="flex-1 overflow-y-auto kino-scroll p-5 space-y-5">
              {tab === "models" && (
                <>
                  {/* Demo vs Live switch */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[12.5px] text-[#F2ECE4] font-medium">
                        Engine Mode
                      </span>
                      <span className="font-mono text-[10px] text-[#8A8680]">
                        {useMock ? "demo fallback" : "live BYOK / env"}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0A0A0A] border border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => onToggleMock(true)}
                        className={`py-1.5 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer ${
                          useMock
                            ? "bg-[#F2ECE4] text-[#0A0A0A]"
                            : "text-[#8A8680] hover:text-[#F2ECE4]"
                        }`}
                      >
                        Demo / Mock
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleMock(false)}
                        className={`py-1.5 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer ${
                          !useMock
                            ? "bg-[#C1002A] text-[#F2ECE4]"
                            : "text-[#8A8680] hover:text-[#F2ECE4]"
                        }`}
                      >
                        Live AI
                      </button>
                    </div>
                    <p className="text-[11px] leading-relaxed text-[#8A8680]">
                      Keys are encrypted with AES-GCM inside your browser, passed
                      per-request to <code className="text-[#F2ECE4]/80">/api/chat</code>,
                      and never logged or stored server-side.
                    </p>
                  </div>

                  {/* Unified vs Per-mode toggle */}
                  <label className="flex items-center justify-between gap-3 py-3 border-y border-white/[0.08] cursor-pointer">
                    <div>
                      <p className="text-[12.5px] text-[#F2ECE4] font-medium">
                        Use this model for everything
                      </p>
                      <p className="text-[11px] text-[#8A8680]">
                        Turn off to mix fast buddy + deep critic models.
                      </p>
                    </div>
                    <input
                      id="byok-single-model-toggle"
                      type="checkbox"
                      checked={vault.useSingleModel}
                      onChange={(e) =>
                        onChangeVault({
                          ...vault,
                          useSingleModel: e.target.checked,
                        })
                      }
                      className="accent-[#F2ECE4] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  {vault.useSingleModel ? (
                    <RouteEditor
                      label="All Modes (Buddy · Hybrid · Cinephile)"
                      route={vault.unified}
                      onChange={(next) =>
                        onChangeVault({ ...vault, unified: next })
                      }
                    />
                  ) : (
                    <div className="space-y-3">
                      <RouteEditor
                        label="Companion (buddy)"
                        route={vault.perMode.buddy}
                        onChange={(next) =>
                          onChangeVault({
                            ...vault,
                            perMode: { ...vault.perMode, buddy: next },
                          })
                        }
                      />
                      <RouteEditor
                        label="Hybrid (default)"
                        route={vault.perMode.hybrid}
                        onChange={(next) =>
                          onChangeVault({
                            ...vault,
                            perMode: { ...vault.perMode, hybrid: next },
                          })
                        }
                      />
                      <RouteEditor
                        label="Cinephile (deep dive)"
                        route={vault.perMode.cinephile}
                        onChange={(next) =>
                          onChangeVault({
                            ...vault,
                            perMode: { ...vault.perMode, cinephile: next },
                          })
                        }
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeVault({
                          useSingleModel: vault.useSingleModel,
                          unified: createDefaultRoute("openrouter", "hybrid"),
                          perMode: {
                            buddy: createDefaultRoute("openrouter", "buddy"),
                            hybrid: createDefaultRoute("openrouter", "hybrid"),
                            cinephile: createDefaultRoute("openrouter", "cinephile"),
                          },
                        })
                      }
                      className="font-mono text-[10.5px] text-[#8A8680] hover:text-[#F2ECE4] cursor-pointer"
                    >
                      Reset presets
                    </button>
                    <button
                      type="button"
                      onClick={onClearVault}
                      className="font-mono text-[10.5px] text-[#C1002A] hover:underline cursor-pointer"
                    >
                      Clear saved keys
                    </button>
                  </div>

                  {serverConfig && (
                    <div className="rounded-lg bg-white/[0.03] border border-white/[0.07] px-3 py-2.5 font-mono text-[10px] text-[#8A8680] space-y-1">
                      <div className="flex justify-between">
                        <span>Server OpenRouter env</span>
                        <span className="text-[#F2ECE4]/80">
                          {serverConfig.hasOpenRouterKey ? "ready" : "unset"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Server TMDB env</span>
                        <span className="text-[#F2ECE4]/80">
                          {serverConfig.hasTmdbKey ? "ready" : "unset"}
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )}

              {tab === "intel" && (
                <>
                  {/* Live web lookup toggle */}
                  <label className="flex items-center justify-between gap-3 pb-4 border-b border-white/[0.08] cursor-pointer">
                    <div>
                      <p className="text-[12.5px] text-[#F2ECE4] font-medium">
                        Live web &amp; community intel
                      </p>
                      <p className="text-[11px] text-[#8A8680]">
                        Fetches spoiler-checked trivia &amp; fan notes per title.
                      </p>
                    </div>
                    <input
                      id="intel-enabled-toggle"
                      type="checkbox"
                      checked={intelSettings.enabled}
                      onChange={(e) =>
                        onChangeIntelSettings({
                          ...intelSettings,
                          enabled: e.target.checked,
                        })
                      }
                      className="accent-[#F2ECE4] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  {/* Source filters */}
                  <div className="space-y-2.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8A8680]">
                      Sources
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: "reddit", label: "Reddit" },
                          { id: "web", label: "Web / Search" },
                          { id: "wiki", label: "Wiki" },
                          { id: "social", label: "Fan Threads" },
                        ] as const
                      ).map(({ id, label }) => {
                        const on = intelSettings.sources[id];
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => toggleSource(id)}
                            className={`py-2 px-3 rounded-lg border text-[12px] text-left transition-colors cursor-pointer ${
                              on
                                ? "bg-white/[0.08] border-white/[0.2] text-[#F2ECE4]"
                                : "bg-transparent border-white/[0.07] text-[#8A8680] hover:text-[#F2ECE4]"
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Spoiler Firewall toggle */}
                  <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-[#0A0A0A]/80 border border-white/[0.08] cursor-pointer">
                    <div className="space-y-1">
                      <p className="text-[12.5px] text-[#F2ECE4] font-medium flex items-center gap-1.5">
                        {intelSettings.allowFullSeriesLore ? (
                          <ShieldAlert className="w-3.5 h-3.5 text-[#C1002A]" strokeWidth={1.5} />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5 text-[#F2ECE4]" strokeWidth={1.5} />
                        )}
                        Allow full-series lore
                      </p>
                      <p className="text-[11px] text-[#8A8680] leading-snug">
                        Off by default. Blocks Reddit/web items flagged as ending,
                        twist, or finale spoilers before reaching the AI.
                      </p>
                    </div>
                    <input
                      id="allow-full-lore-toggle"
                      type="checkbox"
                      checked={intelSettings.allowFullSeriesLore}
                      onChange={(e) =>
                        onChangeIntelSettings({
                          ...intelSettings,
                          allowFullSeriesLore: e.target.checked,
                        })
                      }
                      className="accent-[#C1002A] w-4 h-4 mt-0.5 cursor-pointer"
                    />
                  </label>

                  {/* Firewall stats + Refresh */}
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono text-[10px] text-[#8A8680]">
                      {intelItems.length} safe · {blockedIntelCount} blocked
                    </span>
                    <button
                      id="refresh-intel-btn"
                      type="button"
                      disabled={isFetchingIntel}
                      onClick={onRefreshIntel}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/[0.12] text-[11px] font-mono text-[#F2ECE4] hover:bg-white/[0.08] transition-colors cursor-pointer disabled:opacity-45"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${isFetchingIntel ? "animate-spin" : ""}`}
                        strokeWidth={1.5}
                      />
                      Refresh intel
                    </button>
                  </div>

                  {/* Cached snippet preview */}
                  <div className="space-y-2">
                    {intelItems.slice(0, 5).map((item) => (
                      <a
                        key={item.id}
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] hover:border-white/[0.18] transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between font-mono text-[9.5px] text-[#8A8680]">
                          <span className="inline-flex items-center gap-1">
                            {item.label}
                            <ExternalLink className="w-2.5 h-2.5" strokeWidth={1.5} />
                          </span>
                          <span
                            className={
                              item.spoilerRisk === "late-plot"
                                ? "text-[#C1002A]"
                                : item.spoilerRisk === "safe"
                                ? "text-[#F2ECE4]/75"
                                : "text-[#8A8680]"
                            }
                          >
                            {item.spoilerRisk}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#F2ECE4]/90 line-clamp-1 font-medium">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-[#8A8680] line-clamp-2 leading-snug">
                          {item.snippet}
                        </p>
                      </a>
                    ))}
                    {intelItems.length === 0 && (
                      <p className="text-[12px] text-[#8A8680] italic py-4 text-center">
                        No safe snippets cached yet—hit Refresh intel.
                      </p>
                    )}
                  </div>
                </>
              )}

              {tab === "voice" && (
                <>
                  <label className="flex items-center justify-between gap-3 pb-4 border-b border-white/[0.08] cursor-pointer">
                    <div>
                      <p className="text-[12.5px] text-[#F2ECE4] font-medium">
                        Read replies aloud (cozy TTS)
                      </p>
                      <p className="text-[11px] text-[#8A8680]">
                        Keeps spoken replies short and gentle.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={voiceSettings.ttsEnabled}
                      onChange={(e) =>
                        onChangeVoiceSettings({
                          ...voiceSettings,
                          ttsEnabled: e.target.checked,
                        })
                      }
                      className="accent-[#F2ECE4] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <div className="space-y-1.5">
                    <label className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#8A8680]">
                      Voice Provider
                    </label>
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0A0A0A] border border-white/[0.08]">
                      {(["browser", "custom"] as const).map((provider) => (
                        <button
                          key={provider}
                          type="button"
                          onClick={() =>
                            onChangeVoiceSettings({ ...voiceSettings, provider })
                          }
                          className={`py-1.5 rounded-md text-[11.5px] capitalize cursor-pointer ${
                            voiceSettings.provider === provider
                              ? "bg-[#F2ECE4] text-[#0A0A0A] font-medium"
                              : "text-[#8A8680] hover:text-[#F2ECE4]"
                          }`}
                        >
                          {provider === "browser" ? "Browser Speech" : "Custom Endpoint"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {voiceSettings.provider === "browser" ? (
                    <div className="space-y-1.5">
                      <label className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#8A8680]">
                        Browser Voice
                      </label>
                      <select
                        value={voiceSettings.voiceURI}
                        onChange={(e) =>
                          onChangeVoiceSettings({
                            ...voiceSettings,
                            voiceURI: e.target.value,
                          })
                        }
                        className="w-full bg-[#141414] border border-white/[0.1] rounded-lg px-3 py-2 text-[12.5px] text-[#F2ECE4] focus:outline-none"
                      >
                        <option value="" className="bg-[#121212]">
                          System default
                        </option>
                        {voices.slice(0, 24).map((v) => (
                          <option
                            key={v.voiceURI}
                            value={v.voiceURI}
                            className="bg-[#121212]"
                          >
                            {v.name} ({v.lang})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <label className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#8A8680]">
                        Custom TTS POST URL
                      </label>
                      <input
                        type="url"
                        value={voiceSettings.customTtsUrl}
                        onChange={(e) =>
                          onChangeVoiceSettings({
                            ...voiceSettings,
                            customTtsUrl: e.target.value,
                          })
                        }
                        placeholder="https://your-tts-proxy.example/speak"
                        className="w-full bg-[#141414] border border-white/[0.1] rounded-lg px-3 py-2 font-mono text-[11.5px] text-[#F2ECE4] placeholder:text-[#8A8680]/60 focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex justify-between font-mono text-[10px] text-[#8A8680]">
                      <span>Speaking rate</span>
                      <span className="text-[#F2ECE4]">
                        {voiceSettings.rate.toFixed(2)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.8}
                      max={1.35}
                      step={0.05}
                      value={voiceSettings.rate}
                      onChange={(e) =>
                        onChangeVoiceSettings({
                          ...voiceSettings,
                          rate: Number(e.target.value),
                        })
                      }
                      className="kino-range w-full"
                    />
                  </div>
                </>
              )}

              {tab === "sync" && (
                <>
                  <label className="flex items-center justify-between gap-3 pb-4 border-b border-white/[0.08] cursor-pointer">
                    <div>
                      <p className="text-[12.5px] text-[#F2ECE4] font-medium">
                        Floating corner buddy pill
                      </p>
                      <p className="text-[11px] text-[#8A8680]">
                        Tap anytime to auto-pause &amp; open the cozy mini drawer.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={cornerWidgetVisible}
                      onChange={(e) => onToggleCornerWidget(e.target.checked)}
                      className="accent-[#F2ECE4] w-4 h-4 cursor-pointer"
                    />
                  </label>

                  <div className="space-y-2">
                    <button
                      id="settings-reset-timer"
                      type="button"
                      onClick={() => {
                        onResetTimer();
                        onClose();
                      }}
                      className="flex items-center justify-between w-full px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.07] text-[12.5px] text-[#F2ECE4] hover:bg-white/[0.07] transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <RotateCcw className="w-3.5 h-3.5 text-[#8A8680]" strokeWidth={1.5} />
                        Reset timer
                      </span>
                      <span className="font-mono text-[10px] text-[#8A8680]">
                        00:00:00
                      </span>
                    </button>

                    <button
                      id="settings-clear-chat"
                      type="button"
                      disabled={messageCount === 0}
                      onClick={() => {
                        onClearChat();
                        onClose();
                      }}
                      className="flex items-center justify-between w-full px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.07] text-[12.5px] text-[#F2ECE4] hover:bg-white/[0.07] transition-colors cursor-pointer disabled:opacity-35"
                    >
                      <span className="flex items-center gap-2">
                        <Trash2 className="w-3.5 h-3.5 text-[#8A8680]" strokeWidth={1.5} />
                        Clear session chat
                      </span>
                      <span className="font-mono text-[10px] text-[#8A8680]">
                        {messageCount}
                      </span>
                    </button>
                  </div>

                  {/* Extension & DRM fallback note */}
                  <div className="rounded-xl bg-[#0A0A0A]/80 border border-white/[0.08] p-3.5 space-y-2 text-[11.5px] leading-relaxed text-[#8A8680]">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F2ECE4]">
                      Desktop &amp; Mobile Sync
                    </p>
                    <p>
                      Desktop browsers: load the unpacked MV3 companion from{" "}
                      <code className="text-[#F2ECE4]/85">extension/</code> to
                      inject a corner KINO pill that auto-pauses active{" "}
                      <code className="text-[#F2ECE4]/85">&lt;video&gt;</code>{" "}
                      players.
                    </p>
                    <p>
                      DRM-locked native mobile apps (iOS/Android Netflix,
                      Crunchyroll): OS sandboxing blocks DOM hooks—use{" "}
                      <span className="text-[#F2ECE4]/90">
                        PiP / Split-View + Manual Sync / Audio Tap
                      </span>
                      .
                    </p>
                  </div>

                  <div className="pt-1 flex items-center justify-between font-mono text-[10px] text-[#8A8680]/80">
                    <span>Space play/pause</span>
                    <span>←/→ ±10s</span>
                    <span>M mode</span>
                  </div>
                </>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

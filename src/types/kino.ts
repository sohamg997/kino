export type KinoMode = "buddy" | "hybrid" | "cinephile";

export type MediaType = "movie" | "series" | "anime";

export type ByokProviderId =
  | "openrouter"
  | "openai"
  | "anthropic"
  | "gemini"
  | "xai"
  | "groq"
  | "custom";

export interface ProviderPreset {
  id: ByokProviderId;
  label: string;
  baseUrl: string;
  defaultBuddyModel: string;
  defaultCinephileModel: string;
  defaultHybridModel: string;
  keyPlaceholder: string;
  protocol: "openai" | "anthropic";
}

export interface ProviderRouteConfig {
  provider: ByokProviderId;
  apiKey: string;
  modelId: string;
  baseUrl: string;
}

export interface ByokVaultState {
  useSingleModel: boolean;
  unified: ProviderRouteConfig;
  perMode: Record<KinoMode, ProviderRouteConfig>;
}

export type IntelSource = "reddit" | "web" | "wiki" | "social";

export type SpoilerRisk = "safe" | "unknown" | "late-plot";

export interface IntelSnippet {
  id: string;
  source: IntelSource;
  label: string; // e.g., "r/movies", "wiki", "web", "fan thread"
  title: string;
  snippet: string;
  url: string;
  spoilerRisk: SpoilerRisk;
  fetchedAt: number;
}

export interface IntelCitation {
  label: string;
  source: IntelSource;
  url: string;
  spoilerRisk: SpoilerRisk;
}

export interface IntelSettings {
  enabled: boolean;
  allowFullSeriesLore: boolean;
  sources: Record<IntelSource, boolean>;
}

export interface IntelResponsePayload {
  query: string;
  items: IntelSnippet[];
  fetchedAt: number;
  usedLiveWeb: boolean;
}

export interface VoiceSettings {
  ttsEnabled: boolean;
  voiceURI: string;
  rate: number;
  provider: "browser" | "custom";
  customTtsUrl: string;
}

export interface VoiceProvider {
  id: "browser" | "custom";
  speak: (text: string, settings: VoiceSettings) => Promise<void> | void;
  stop: () => void;
}

export interface MediaItem {
  id: string;
  title: string;
  type: MediaType;
  year: number;
  seasonEpisode?: string;
  director?: string;
  cinematographer?: string;
  composer?: string;
  studio?: string;
  runtimeSeconds: number;
  aspectRatio?: string;
  genre?: string;
  tagline?: string;
  suggestedJumpSeconds?: number;
  source?: "preset" | "tmdb" | "jikan" | "custom";
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode: KinoMode;
  timestampSeconds: number;
  timestampFormatted: string;
  createdAt: number;
  spoilerShielded?: boolean;
  isMock?: boolean;
  modelLabel?: string;
  citations?: IntelCitation[];
  isError?: boolean;
  fromVoice?: boolean;
}

export interface ServerConfigStatus {
  hasOpenRouterKey: boolean;
  hasTmdbKey: boolean;
  buddyModel: string;
  cinephileModel: string;
  hybridModel: string;
}

export interface ChatRequestMessage {
  role: "user" | "assistant";
  content: string;
}

export interface BuddyMemory {
  favoriteCharacters: string[];
  userGuesses: string[];
  reactions: string[];
  runningJokes: string[];
}

export type ProactiveNudgeKind = "long-pause" | "seek-back" | "new-episode";

export interface ProactiveNudge {
  id: string;
  kind: ProactiveNudgeKind;
  text: string;
  suggestedPrompt: string;
  createdAt: number;
}

export interface ChatRequestPayload {
  messages: ChatRequestMessage[];
  media: MediaItem;
  timestampSeconds: number;
  timestampFormatted: string;
  mode: KinoMode;
  useMock: boolean;
  byokRoute?: {
    provider: ByokProviderId;
    baseUrl?: string;
    modelId: string;
    apiKey?: string; // May also be passed in x-kino-api-key header
  };
  intelSnippets?: IntelSnippet[];
  allowFullSeriesLore?: boolean;
  buddyMemory?: BuddyMemory;
}

export interface ChatResponsePayload {
  reply: string;
  mode: KinoMode;
  timestampFormatted: string;
  spoilerShielded: boolean;
  isMock: boolean;
  modelLabel: string;
  citations?: IntelCitation[];
  providerLabel?: string;
}

export interface PlaybackBridgeEventDetail {
  source: "corner-widget" | "workspace" | "extension";
  timestampSeconds: number;
  title?: string;
}

export const PLAYBACK_EVENTS = {
  PAUSE: "KINO_PAUSE_STREAM",
  RESUME: "KINO_RESUME_STREAM",
  SYNC: "KINO_SYNC_STATE",
} as const;

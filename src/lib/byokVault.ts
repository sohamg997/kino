import type {
  ByokProviderId,
  ByokVaultState,
  KinoMode,
  ProviderPreset,
  ProviderRouteConfig,
} from "@/types/kino";

export const PROVIDER_PRESETS: Record<ByokProviderId, ProviderPreset> = {
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultBuddyModel: "google/gemini-2.0-flash-001",
    defaultHybridModel: "anthropic/claude-3.5-sonnet",
    defaultCinephileModel: "anthropic/claude-3.5-sonnet",
    keyPlaceholder: "sk-or-v1-...",
    protocol: "openai",
  },
  openai: {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    defaultBuddyModel: "gpt-4o-mini",
    defaultHybridModel: "gpt-4o",
    defaultCinephileModel: "gpt-4o",
    keyPlaceholder: "sk-...",
    protocol: "openai",
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    defaultBuddyModel: "claude-3-5-haiku-latest",
    defaultHybridModel: "claude-3-5-sonnet-latest",
    defaultCinephileModel: "claude-3-5-sonnet-latest",
    keyPlaceholder: "sk-ant-...",
    protocol: "anthropic",
  },
  gemini: {
    id: "gemini",
    label: "Google AI Studio",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    defaultBuddyModel: "gemini-2.0-flash",
    defaultHybridModel: "gemini-2.5-pro",
    defaultCinephileModel: "gemini-2.5-pro",
    keyPlaceholder: "AIza...",
    protocol: "openai",
  },
  xai: {
    id: "xai",
    label: "xAI (Grok)",
    baseUrl: "https://api.x.ai/v1",
    defaultBuddyModel: "grok-2-latest",
    defaultHybridModel: "grok-2-latest",
    defaultCinephileModel: "grok-2-latest",
    keyPlaceholder: "xai-...",
    protocol: "openai",
  },
  groq: {
    id: "groq",
    label: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    defaultBuddyModel: "llama-3.3-70b-versatile",
    defaultHybridModel: "llama-3.3-70b-versatile",
    defaultCinephileModel: "deepseek-r1-distill-llama-70b",
    keyPlaceholder: "gsk_...",
    protocol: "openai",
  },
  custom: {
    id: "custom",
    label: "Custom OpenAI-Compatible",
    baseUrl: "",
    defaultBuddyModel: "",
    defaultHybridModel: "",
    defaultCinephileModel: "",
    keyPlaceholder: "sk-custom-or-leave-blank-for-local",
    protocol: "openai",
  },
};

export const PROVIDER_LIST: ProviderPreset[] = [
  PROVIDER_PRESETS.openrouter,
  PROVIDER_PRESETS.openai,
  PROVIDER_PRESETS.anthropic,
  PROVIDER_PRESETS.gemini,
  PROVIDER_PRESETS.xai,
  PROVIDER_PRESETS.groq,
  PROVIDER_PRESETS.custom,
];

export function createDefaultRoute(
  provider: ByokProviderId,
  mode: KinoMode
): ProviderRouteConfig {
  const preset = PROVIDER_PRESETS[provider];
  const modelId =
    mode === "buddy"
      ? preset.defaultBuddyModel
      : mode === "cinephile"
      ? preset.defaultCinephileModel
      : preset.defaultHybridModel;

  return {
    provider,
    apiKey: "",
    modelId,
    baseUrl: preset.baseUrl,
  };
}

export function createDefaultVault(): ByokVaultState {
  return {
    useSingleModel: true,
    unified: createDefaultRoute("openrouter", "hybrid"),
    perMode: {
      buddy: createDefaultRoute("openrouter", "buddy"),
      hybrid: createDefaultRoute("openrouter", "hybrid"),
      cinephile: createDefaultRoute("openrouter", "cinephile"),
    },
  };
}

export function resolveRouteForMode(
  vault: ByokVaultState,
  mode: KinoMode
): ProviderRouteConfig {
  if (vault.useSingleModel) return vault.unified;
  return vault.perMode[mode] ?? vault.unified;
}

export function hasActiveByokConfig(
  vault: ByokVaultState,
  mode: KinoMode
): boolean {
  const route = resolveRouteForMode(vault, mode);
  if (!route.modelId.trim()) return false;
  if (route.provider === "custom") {
    return Boolean(route.baseUrl.trim());
  }
  return Boolean(route.apiKey.trim());
}

const VAULT_STORAGE_KEY = "kino:v2:byok-vault";
const CRYPTO_DB_NAME = "kino-vault-crypto";
const CRYPTO_STORE_NAME = "keys";
const CRYPTO_KEY_ID = "aes-gcm-device-key";

function openKeyDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(CRYPTO_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(CRYPTO_STORE_NAME)) {
        req.result.createObjectStore(CRYPTO_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

async function getOrCreateDeviceKey(): Promise<CryptoKey | null> {
  if (typeof window === "undefined" || !window.crypto?.subtle) return null;
  const db = await openKeyDb();
  if (!db) return null;

  const existing = await new Promise<CryptoKey | null>((resolve) => {
    const tx = db.transaction(CRYPTO_STORE_NAME, "readonly");
    const req = tx.objectStore(CRYPTO_STORE_NAME).get(CRYPTO_KEY_ID);
    req.onsuccess = () => resolve((req.result as CryptoKey | undefined) ?? null);
    req.onerror = () => resolve(null);
  });

  if (existing) return existing;

  try {
    const created = await window.crypto.subtle.generateKey(
      { name: "AES-GCM", length: 256 },
      false, // non-extractable device key
      ["encrypt", "decrypt"]
    );
    await new Promise<void>((resolve) => {
      const tx = db.transaction(CRYPTO_STORE_NAME, "readwrite");
      tx.objectStore(CRYPTO_STORE_NAME).put(created, CRYPTO_KEY_ID);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    return created;
  } catch {
    return null;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * Encrypts the BYOK vault with a non-extractable Web Crypto AES-GCM key
 * stored in IndexedDB before persisting to localStorage.
 * Keys never touch server logs or disk.
 */
export async function saveByokVault(vault: ByokVaultState): Promise<void> {
  if (typeof window === "undefined") return;
  const json = JSON.stringify(vault);
  const key = await getOrCreateDeviceKey();

  if (key && window.crypto?.subtle) {
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(json);
    const cipherBuf = await window.crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      encoded
    );
    const payload = JSON.stringify({
      v: 2,
      alg: "AES-GCM",
      iv: bytesToBase64(iv),
      data: bytesToBase64(new Uint8Array(cipherBuf)),
    });
    window.localStorage.setItem(VAULT_STORAGE_KEY, payload);
    return;
  }

  // Fallback for environments without crypto.subtle (e.g. non-secure LAN HTTP)
  const fallback = JSON.stringify({
    v: 2,
    alg: "B64",
    data: bytesToBase64(new TextEncoder().encode(json)),
  });
  window.localStorage.setItem(VAULT_STORAGE_KEY, fallback);
}

export async function loadByokVault(): Promise<ByokVaultState> {
  const fallback = createDefaultVault();
  if (typeof window === "undefined") return fallback;

  try {
    const raw = window.localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return fallback;
    const envelope = JSON.parse(raw) as {
      v?: number;
      alg?: string;
      iv?: string;
      data?: string;
    };
    if (!envelope.data) return fallback;

    let decryptedText: string | null = null;
    if (envelope.alg === "AES-GCM" && envelope.iv) {
      const key = await getOrCreateDeviceKey();
      if (!key || !window.crypto?.subtle) return fallback;
      const ivBytes = base64ToBytes(envelope.iv);
      const cipherBytes = base64ToBytes(envelope.data);
      const plainBuf = await window.crypto.subtle.decrypt(
        { name: "AES-GCM", iv: ivBytes.slice() },
        key,
        cipherBytes.slice()
      );
      decryptedText = new TextDecoder().decode(plainBuf);
    } else if (envelope.alg === "B64") {
      decryptedText = new TextDecoder().decode(base64ToBytes(envelope.data));
    }

    if (!decryptedText) return fallback;
    const parsed = JSON.parse(decryptedText) as Partial<ByokVaultState>;
    return {
      useSingleModel: parsed.useSingleModel ?? true,
      unified: { ...fallback.unified, ...(parsed.unified ?? {}) },
      perMode: {
        buddy: { ...fallback.perMode.buddy, ...(parsed.perMode?.buddy ?? {}) },
        hybrid: { ...fallback.perMode.hybrid, ...(parsed.perMode?.hybrid ?? {}) },
        cinephile: {
          ...fallback.perMode.cinephile,
          ...(parsed.perMode?.cinephile ?? {}),
        },
      },
    };
  } catch {
    return fallback;
  }
}

export function clearByokVault(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(VAULT_STORAGE_KEY);
}

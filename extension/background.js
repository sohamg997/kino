// KINO v2 MV3 Service Worker — aggregates live playback telemetry & forwards updates

const tabTelemetry = new Map();
let lastActiveTabId = null;

function isSameTitle(a, b) {
  if (!a || !b) return false;
  return (
    (a.title || "").toLowerCase().trim() === (b.title || "").toLowerCase().trim() &&
    (a.seasonEpisode || "").toLowerCase().trim() === (b.seasonEpisode || "").toLowerCase().trim()
  );
}

async function broadcastToKinoTabs(message) {
  try {
    const stored = await chrome.storage.sync.get(["kinoAppUrl"]);
    const baseUrl = (stored.kinoAppUrl || "http://localhost:3000").replace(/\/+$/, "");
    let originPattern = "http://localhost:3000/*";
    try {
      const parsed = new URL(baseUrl);
      originPattern = `${parsed.origin}/*`;
    } catch {
      // Keep default pattern
    }

    const tabs = await chrome.tabs.query({ url: [originPattern, "http://localhost:3000/*"] });
    for (const tab of tabs) {
      if (tab.id) {
        chrome.tabs.sendMessage(tab.id, message).catch(() => {});
      }
    }
  } catch {
    // Ignore when no companion tabs are open
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const tabId = sender.tab?.id ?? msg?.tabId ?? lastActiveTabId;

  if (msg?.type === "KINO_TELEMETRY" && msg.payload) {
    const prev = tabId != null ? tabTelemetry.get(tabId) : null;
    const entry = {
      ...msg.payload,
      tabId,
      updatedAt: Date.now(),
    };

    if (tabId != null) {
      tabTelemetry.set(tabId, entry);
      lastActiveTabId = tabId;
    }

    chrome.storage.local.set({ kinoLatestTelemetry: entry }).catch(() => {});

    // Notify companion tabs immediately on title/episode change or rewind/pause
    if (!isSameTitle(prev, entry)) {
      void broadcastToKinoTabs({
        type: "KINO_TITLE_CHANGED",
        telemetry: entry,
      });
    } else if (
      msg.payload.eventKind === "seek-back" ||
      msg.payload.eventKind === "pause" ||
      msg.payload.eventKind === "play"
    ) {
      void broadcastToKinoTabs({
        type: "KINO_TELEMETRY_SYNC",
        telemetry: entry,
      });
    }

    sendResponse({ ok: true });
    return true;
  }

  if (msg?.type === "KINO_GET_LATEST_TELEMETRY") {
    const current =
      (msg.tabId != null ? tabTelemetry.get(msg.tabId) : null) ||
      (lastActiveTabId != null ? tabTelemetry.get(lastActiveTabId) : null) ||
      null;
    sendResponse({ telemetry: current });
    return true;
  }

  return false;
});

chrome.tabs.onRemoved.addListener((tabId) => {
  tabTelemetry.delete(tabId);
  if (lastActiveTabId === tabId) lastActiveTabId = null;
});

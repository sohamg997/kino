function formatTime(sec) {
  const safe = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const h = String(Math.floor(safe / 3600)).padStart(2, "0");
  const m = String(Math.floor((safe % 3600) / 60)).padStart(2, "0");
  const s = String(safe % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function sendTabMessage(tabId, message) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, message, (res) => {
      if (chrome.runtime.lastError) resolve(null);
      else resolve(res);
    });
  });
}

function setBadgeValue(id, value, isGood) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = value;
  el.className = `debug-val ${isGood ? "ok" : "warn"}`;
}

async function refresh() {
  const titleEl = document.getElementById("title");
  const stateEl = document.getElementById("video-state");
  const timeEl = document.getElementById("timecode");
  const urlInput = document.getElementById("app-url");
  const openLink = document.getElementById("open-kino");

  let baseUrl = "http://localhost:3000";
  const stored = await chrome.storage?.sync?.get?.(["kinoAppUrl"]).catch(() => ({}));
  if (stored?.kinoAppUrl) {
    baseUrl = stored.kinoAppUrl;
    urlInput.value = baseUrl;
  }

  const tab = await getActiveTab();
  if (!tab?.id) return;

  const snap = await sendTabMessage(tab.id, { type: "KINO_GET_SNAPSHOT" });

  if (!snap) {
    titleEl.textContent = "Reload tab to inject";
    stateEl.textContent = "No script";
    timeEl.textContent = "00:00:00";
    setBadgeValue("dbg-host", "false", false);
    setBadgeValue("dbg-video", "false", false);
    setBadgeValue("dbg-fs", "missing", false);
    setBadgeValue("dbg-title", "—", false);
    openLink.href = baseUrl;
    return;
  }

  const fullTitle = snap.seasonEpisode
    ? `${snap.detectedTitle} · ${snap.seasonEpisode}`
    : snap.detectedTitle || "Now Watching";

  titleEl.textContent = fullTitle;
  stateEl.textContent = snap.videoFound
    ? snap.isPlaying
      ? "Playing"
      : "Paused"
    : "No video";
  timeEl.textContent = formatTime(snap.currentTimeSec || 0);

  setBadgeValue("dbg-host", String(Boolean(snap.hostFound)), Boolean(snap.hostFound));
  setBadgeValue("dbg-video", String(Boolean(snap.videoFound)), Boolean(snap.videoFound));
  setBadgeValue(
    "dbg-fs",
    snap.fullscreenParent || "missing",
    snap.fullscreenParent === "fullscreen" || snap.fullscreenParent === "body"
  );
  setBadgeValue("dbg-title", fullTitle || "—", Boolean(snap.detectedTitle));

  const params = new URLSearchParams({
    title: snap.detectedTitle || "",
    t: String(snap.currentTimeSec || 0),
    src: snap.detectorName || "extension",
  });
  if (snap.seasonEpisode) params.set("ep", snap.seasonEpisode);
  openLink.href = `${baseUrl.replace(/\/+$/, "")}/?${params.toString()}`;
}

document.getElementById("pause-btn").addEventListener("click", async () => {
  const tab = await getActiveTab();
  if (tab?.id) {
    await sendTabMessage(tab.id, { type: "KINO_PAUSE_STREAM" });
    refresh();
  }
});

document.getElementById("resume-btn").addEventListener("click", async () => {
  const tab = await getActiveTab();
  if (tab?.id) {
    await sendTabMessage(tab.id, { type: "KINO_RESUME_STREAM" });
    refresh();
  }
});

document.getElementById("app-url").addEventListener("change", (e) => {
  const val = e.target.value.trim() || "http://localhost:3000";
  document.getElementById("open-kino").href = val;
  chrome.storage?.sync?.set?.({ kinoAppUrl: val });
});

refresh();

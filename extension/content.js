(() => {
  if (window.__KINO_V2_CONTENT_MOUNTED__) return;
  window.__KINO_V2_CONTENT_MOUNTED__ = true;

  const HOST_ID = "kino-root";
  const DEFAULT_APP_URL = "http://localhost:3000";

  const INLINE_FALLBACK_CSS = `
    :host {
      all: initial;
      position: fixed !important;
      right: 20px !important;
      bottom: 20px !important;
      z-index: 2147483647 !important;
      pointer-events: auto !important;
      display: block !important;
      visibility: visible !important;
      opacity: 1 !important;
      font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif;
    }
    .kino-wrap { display: flex; flex-direction: column; align-items: flex-end; gap: 10px; pointer-events: none; }
    .kino-drawer {
      width: 318px; max-width: calc(100vw - 32px); border-radius: 16px;
      background: rgba(14,14,14,0.96); border: 1px solid rgba(255,255,255,0.13);
      color: #F2ECE4; box-shadow: 0 24px 72px rgba(0,0,0,0.88); overflow: hidden; pointer-events: auto;
    }
    .kino-header { padding: 12px 14px; border-bottom: 1px solid rgba(255,255,255,0.08); display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
    .kino-kicker { font-family: ui-monospace, monospace; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.14em; color: #8A8680; display: flex; align-items: center; gap: 6px; }
    .kino-dot { width: 6.5px; height: 6.5px; border-radius: 999px; background: #C1002A; display: inline-block; }
    .kino-dot-cream { background: #F2ECE4; }
    .kino-title { font-family: Georgia, serif; font-size: 20px; color: #F2ECE4; margin-top: 3px; max-width: 240px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .kino-meta { font-family: ui-monospace, monospace; font-size: 10px; color: #8A8680; margin-top: 2px; }
    .kino-close { background: transparent; border: none; color: #8A8680; cursor: pointer; width: 26px; height: 26px; border-radius: 999px; font-size: 16px; }
    .kino-body { padding: 12px 14px; font-size: 12.5px; color: #B7B2AA; line-height: 1.5; }
    .kino-nudge { margin: 0 14px 10px; padding: 8px 11px; border-radius: 10px; background: rgba(242,236,228,0.06); border: 1px solid rgba(255,255,255,0.09); font-size: 12px; color: #F2ECE4; }
    .kino-actions { display: flex; gap: 8px; padding: 10px 14px 12px; border-top: 1px solid rgba(255,255,255,0.08); background: rgba(10,10,10,0.78); }
    .kino-btn { flex: 1; padding: 8px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 500; cursor: pointer; border: 1px solid rgba(255,255,255,0.14); background: rgba(255,255,255,0.06); color: #F2ECE4; text-align: center; text-decoration: none; }
    .kino-btn-primary { background: #F2ECE4; color: #0A0A0A; border-color: #F2ECE4; }
    .kino-pill { display: inline-flex; align-items: center; gap: 7px; padding: 8px 14px; border-radius: 999px; background: rgba(14,14,14,0.92); color: #F2ECE4; border: 1px solid rgba(255,255,255,0.16); font-family: ui-monospace, monospace; font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase; cursor: pointer; pointer-events: auto; }
    .kino-pill-open { background: #F2ECE4; color: #0A0A0A; border-color: #F2ECE4; }
  `;

  function getActiveDetector() {
    const reg = window.KINO_DETECTORS || {};
    if (reg.netflix?.matches?.()) return reg.netflix;
    return reg.generic || {
      name: "fallback",
      findVideo: () => document.querySelector("video"),
      detectMetadata: () => ({ title: document.title || "Now Watching", seasonEpisode: "", watchId: "", url: window.location.href }),
      pause: (v) => { if (v && !v.paused) { v.pause(); return true; } return false; },
      resume: (v) => { if (v && v.paused) { v.play().catch(() => {}); return true; } return false; },
    };
  }

  function formatTime(sec) {
    const safe = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
    const h = String(Math.floor(safe / 3600)).padStart(2, "0");
    const m = String(Math.floor((safe % 3600) / 60)).padStart(2, "0");
    const s = String(safe % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  }

  let kinoAppUrl = DEFAULT_APP_URL;
  let hostEl = null;
  let shadowRoot = null;
  let wrapEl = null;
  let drawerEl = null;
  let pillEl = null;
  let attachedVideo = null;
  let isOpen = false;
  let pausedByKino = false;
  let lastTimeSec = 0;
  let lastEmitMs = 0;
  let lastMetaKey = "";
  let currentNudge = "";
  let pauseTimer = null;

  try {
    chrome.storage?.sync?.get?.(["kinoAppUrl"], (res) => {
      if (res?.kinoAppUrl) kinoAppUrl = res.kinoAppUrl;
    });
  } catch {
    // Running outside extension storage context
  }

  function isFullscreenActive() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function getDesiredParent() {
    return (
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.body ||
      document.documentElement
    );
  }

  function loadOverlayStyles(shadow) {
    const styleEl = document.createElement("style");
    styleEl.textContent = INLINE_FALLBACK_CSS;
    shadow.appendChild(styleEl);

    try {
      const cssUrl = chrome.runtime?.getURL?.("overlay.css");
      if (cssUrl) {
        fetch(cssUrl)
          .then((r) => (r.ok ? r.text() : null))
          .then((css) => {
            if (css) styleEl.textContent = css;
          })
          .catch(() => {});
      }
    } catch {
      // Keep inline fallback CSS
    }
  }

  function ensureHostMounted() {
    const detector = getActiveDetector();
    const isNetflixWatch = detector.name === "netflix" && window.location.pathname.startsWith("/watch");
    const video = detector.findVideo();

    // Always mount if a video exists OR we are on a Netflix watch route (even before <video> finishes loading)
    if (!video && !isNetflixWatch) return;

    if (!hostEl) {
      hostEl = document.getElementById(HOST_ID) || document.createElement("div");
      hostEl.id = HOST_ID;
      hostEl.style.cssText =
        "position:fixed !important;right:20px !important;bottom:20px !important;z-index:2147483647 !important;pointer-events:auto !important;display:block !important;visibility:visible !important;opacity:1 !important;";

      shadowRoot = hostEl.shadowRoot || hostEl.attachShadow({ mode: "open" });
      shadowRoot.innerHTML = "";
      loadOverlayStyles(shadowRoot);

      wrapEl = document.createElement("div");
      wrapEl.className = "kino-wrap";

      drawerEl = document.createElement("div");
      drawerEl.className = "kino-drawer";
      drawerEl.style.display = "none";

      pillEl = document.createElement("button");
      pillEl.type = "button";
      pillEl.className = "kino-pill";
      pillEl.id = "kino-overlay-pill";
      pillEl.innerHTML = `<span class="kino-dot"></span><span>kino</span>`;
      pillEl.addEventListener("click", handlePillClick);

      wrapEl.appendChild(drawerEl);
      wrapEl.appendChild(pillEl);
      shadowRoot.appendChild(wrapEl);
    }

    const desiredParent = getDesiredParent();
    if (desiredParent && hostEl.parentNode !== desiredParent) {
      desiredParent.appendChild(hostEl);
    }
  }

  function getSnapshot() {
    const detector = getActiveDetector();
    const video = detector.findVideo();
    const meta = detector.detectMetadata();
    const host = document.getElementById(HOST_ID);
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    const fullscreenParent = !host
      ? "missing"
      : fsEl && fsEl.contains(host)
      ? "fullscreen"
      : host.parentNode === document.body
      ? "body"
      : host.parentNode?.nodeName?.toLowerCase() || "other";

    return {
      hostFound: Boolean(host),
      videoFound: Boolean(video),
      fullscreenParent,
      detectedTitle: meta.title,
      seasonEpisode: meta.seasonEpisode || "",
      watchId: meta.watchId || "",
      currentTimeSec: video ? Math.floor(video.currentTime || 0) : 0,
      isPlaying: video ? !video.paused : false,
      pausedByKino,
      detectorName: detector.name,
      url: window.location.href,
    };
  }

  function emitTelemetry(eventKind, overrideMeta) {
    const snap = getSnapshot();
    const payload = {
      title: overrideMeta?.title || snap.detectedTitle,
      seasonEpisode: overrideMeta?.seasonEpisode ?? snap.seasonEpisode,
      currentTimeSec: snap.currentTimeSec,
      isPlaying: snap.isPlaying,
      url: snap.url,
      watchId: snap.watchId,
      detectorName: snap.detectorName,
      eventKind,
    };

    try {
      chrome.runtime?.sendMessage?.({ type: "KINO_TELEMETRY", payload }, () => {
        void chrome.runtime?.lastError;
      });
    } catch {
      // Ignore outside extension context
    }

    window.postMessage({ type: "KINO_SYNC_STATE", source: "extension", ...payload }, "*");
  }

  function renderDrawer() {
    if (!drawerEl || !pillEl) return;
    const snap = getSnapshot();
    const params = new URLSearchParams({
      title: snap.detectedTitle,
      t: String(snap.currentTimeSec),
      src: snap.detectorName,
    });
    if (snap.seasonEpisode) params.set("ep", snap.seasonEpisode);
    const syncHref = `${kinoAppUrl.replace(/\/+$/, "")}/?${params.toString()}`;

    const metaLine = [snap.seasonEpisode, formatTime(snap.currentTimeSec), snap.detectorName]
      .filter(Boolean)
      .join(" · ");

    drawerEl.innerHTML = `
      <div class="kino-header">
        <div>
          <div class="kino-kicker">
            <span class="kino-dot ${pausedByKino ? "" : "kino-dot-cream"}"></span>
            <span>${pausedByKino ? "psst, paused it for you" : "zero spoilers past here"}</span>
          </div>
          <div class="kino-title">${snap.detectedTitle}</div>
          <div class="kino-meta">${metaLine}</div>
        </div>
        <button class="kino-close" type="button" id="kino-drawer-close" aria-label="Close">×</button>
      </div>
      ${
        currentNudge
          ? `<div class="kino-nudge">${currentNudge}</div>`
          : `<div class="kino-body">Synced right at <strong>${formatTime(
              snap.currentTimeSec
            )}</strong>. Jump into your cozy couch buddy—zero spoilers past this frame.</div>`
      }
      <div class="kino-actions">
        <a class="kino-btn" href="${syncHref}" target="_blank" rel="noreferrer">Open KINO</a>
        <button class="kino-btn kino-btn-primary" type="button" id="kino-drawer-resume">Resume &amp; close</button>
      </div>
    `;

    drawerEl.querySelector("#kino-drawer-close")?.addEventListener("click", () => {
      isOpen = false;
      drawerEl.style.display = "none";
      pillEl.classList.remove("kino-pill-open");
      pillEl.innerHTML = `<span class="kino-dot"></span><span>kino</span>`;
    });

    drawerEl.querySelector("#kino-drawer-resume")?.addEventListener("click", () => {
      resumeFromKino();
    });
  }

  function pauseFromKino() {
    const detector = getActiveDetector();
    const video = detector.findVideo();
    if (video && !video.paused) {
      pausedByKino = true;
      detector.pause(video);
    }
    emitTelemetry("pause");
    if (pillEl) {
      pillEl.classList.add("kino-pill-open");
      pillEl.innerHTML = `<span class="kino-dot"></span><span>paused</span>`;
    }
  }

  function resumeFromKino() {
    const detector = getActiveDetector();
    const video = detector.findVideo();
    if (pausedByKino) {
      detector.resume(video);
      pausedByKino = false;
    }
    currentNudge = "";
    isOpen = false;
    if (drawerEl) drawerEl.style.display = "none";
    if (pillEl) {
      pillEl.classList.remove("kino-pill-open");
      pillEl.innerHTML = `<span class="kino-dot"></span><span>kino</span>`;
    }
    emitTelemetry("play");
  }

  function handlePillClick() {
    if (!isOpen) {
      pauseFromKino();
      renderDrawer();
      isOpen = true;
      if (drawerEl) drawerEl.style.display = "block";
    } else {
      isOpen = false;
      if (drawerEl) drawerEl.style.display = "none";
      if (pillEl) {
        pillEl.classList.remove("kino-pill-open");
        pillEl.innerHTML = `<span class="kino-dot"></span><span>kino</span>`;
      }
    }
  }

  function bindVideoTelemetry(video) {
    if (!video || video === attachedVideo) return;
    attachedVideo = video;
    lastTimeSec = Math.floor(video.currentTime || 0);

    video.addEventListener("loadedmetadata", () => {
      lastTimeSec = Math.floor(video.currentTime || 0);
      emitTelemetry("loadedmetadata");
    });

    video.addEventListener("play", () => {
      if (pauseTimer) {
        clearTimeout(pauseTimer);
        pauseTimer = null;
      }
      currentNudge = "";
      emitTelemetry("play");
    });

    video.addEventListener("pause", () => {
      emitTelemetry("pause");
      if (pauseTimer) clearTimeout(pauseTimer);
      pauseTimer = setTimeout(() => {
        if (attachedVideo && attachedVideo.paused && !isOpen) {
          currentNudge = "okay take a breath—that scene was loud. wanna unpack it?";
          emitTelemetry("long-pause");
        }
      }, 8000);
    });

    video.addEventListener("seeked", () => {
      const nowSec = Math.floor(video.currentTime || 0);
      const jumpedBack = nowSec + 4 < lastTimeSec;
      lastTimeSec = nowSec;
      if (jumpedBack) {
        currentNudge = "rewind check — catch a line or tiny detail?";
        emitTelemetry("seek-back");
      } else {
        emitTelemetry("seeked");
      }
    });

    video.addEventListener("timeupdate", () => {
      const now = Date.now();
      const nowSec = Math.floor(video.currentTime || 0);
      if (now - lastEmitMs > 1200) {
        lastEmitMs = now;
        lastTimeSec = nowSec;
        emitTelemetry("timeupdate");
        if (isOpen) renderDrawer();
      }
    });
  }

  function checkMetadataShift() {
    const detector = getActiveDetector();
    const meta = detector.detectMetadata();
    const key = `${meta.title}|${meta.seasonEpisode || ""}|${meta.watchId || ""}`;
    if (key !== lastMetaKey) {
      lastMetaKey = key;
      emitTelemetry("title-change", meta);
      if (isOpen) renderDrawer();
    }
  }

  function watchdogTick() {
    ensureHostMounted();
    const video = getActiveDetector().findVideo();
    if (video) bindVideoTelemetry(video);
    checkMetadataShift();
  }

  // Fullscreen re-parenting so bubble ALWAYS remains visible inside Netflix fullscreen
  function handleFullscreenChange() {
    ensureHostMounted();
    if (isFullscreenActive() && hostEl && isOpen) {
      renderDrawer();
    }
  }

  document.addEventListener("fullscreenchange", handleFullscreenChange, true);
  document.addEventListener("webkitfullscreenchange", handleFullscreenChange, true);

  // SPA lifecycle resilience: MutationObserver + 1.5s watchdog
  const observer = new MutationObserver(() => {
    const desired = getDesiredParent();
    if (hostEl && desired && hostEl.parentNode !== desired) {
      desired.appendChild(hostEl);
    }
    const video = getActiveDetector().findVideo();
    if (video && video !== attachedVideo) {
      ensureHostMounted();
      bindVideoTelemetry(video);
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  setInterval(watchdogTick, 1500);
  watchdogTick();

  // Extension popup & background bridge listeners
  chrome.runtime?.onMessage?.addListener?.((msg, _sender, sendResponse) => {
    if (msg?.type === "KINO_GET_SNAPSHOT") {
      sendResponse(getSnapshot());
    } else if (msg?.type === "KINO_PAUSE_STREAM") {
      pauseFromKino();
      sendResponse(getSnapshot());
    } else if (msg?.type === "KINO_RESUME_STREAM") {
      resumeFromKino();
      sendResponse(getSnapshot());
    } else if (msg?.type === "KINO_TITLE_CHANGED" || msg?.type === "KINO_TELEMETRY_SYNC") {
      // Forward into KINO Next.js app window when open
      window.postMessage({ type: msg.type, source: "extension", ...msg.telemetry }, "*");
      sendResponse({ ok: true });
    }
    return true;
  });

  window.addEventListener("message", (event) => {
    if (event.data?.source === "extension") return;
    if (event.data?.type === "KINO_PAUSE_STREAM") pauseFromKino();
    if (event.data?.type === "KINO_RESUME_STREAM") resumeFromKino();
  });
})();

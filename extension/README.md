# KINO v2.1 Browser Extension (MV3)

Resilient Shadow DOM corner companion designed for **Netflix** and any HTML5 streaming player.

## Features
- **Fullscreen & SPA Resilient:** Mounts a single `#kino-root` Shadow DOM host with `overlay.css`, re-parents automatically into `document.fullscreenElement` on `fullscreenchange`/`webkitfullscreenchange`, and uses a `MutationObserver` + `1.5s` watchdog.
- **Automatic Metadata & Telemetry:** `detectors/netflix.js` reads watch-header DOM elements, `/watch/:id`, and `document.title` (normalized), plus listens to `play`, `pause`, `seeked`, `timeupdate`, and `loadedmetadata`.
- **Auto-Pause on Click:** Calls `video.pause()` with Netflix pause-button & `Space` key fallback, tracks `pausedByKino`, and resumes cleanly on `"Resume & close"`.
- **Debug / Status Badge:** Open the popup to verify `hostFound`, `videoFound`, `fullscreenParent`, and `detectedTitle`.

## Load Unpacked (Chrome / Arc / Brave / Edge)
1. Open `chrome://extensions` and enable **Developer Mode**.
2. Click **Load unpacked** and select this `extension/` folder.
3. Open a Netflix watch page (or any web stream). Click the bottom-right **KINO** pill.

## DRM-Locked Mobile Apps (iOS / Android)
Native streaming apps sandbox DOM hooks and block browser overlays. Use **PiP / Split-View + Manual Sync / Audio Tap** inside the KINO web app.

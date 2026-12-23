import {
  PLAYBACK_EVENTS,
  type PlaybackBridgeEventDetail,
} from "@/types/kino";

/**
 * Dispatches unified playback bridge events across both the app window
 * and any listening MV3 browser extension content script.
 */
export function emitPauseStream(detail: PlaybackBridgeEventDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(PLAYBACK_EVENTS.PAUSE, { detail }));
  window.postMessage(
    { type: PLAYBACK_EVENTS.PAUSE, ...detail },
    window.location.origin
  );
}

export function emitResumeStream(detail: PlaybackBridgeEventDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(PLAYBACK_EVENTS.RESUME, { detail }));
  window.postMessage(
    { type: PLAYBACK_EVENTS.RESUME, ...detail },
    window.location.origin
  );
}

export function emitSyncState(detail: {
  title: string;
  timestampSeconds: number;
  isPlaying: boolean;
}): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(PLAYBACK_EVENTS.SYNC, { detail }));
  window.postMessage(
    { type: PLAYBACK_EVENTS.SYNC, ...detail },
    window.location.origin
  );
}

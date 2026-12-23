export function formatTimecode(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  return [hours, minutes, seconds]
    .map((unit) => String(unit).padStart(2, "0"))
    .join(":");
}

export function parseTimecode(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const parts = trimmed.split(":").map((part) => Number(part));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;

  if (parts.length === 3) {
    const [h, m, s] = parts;
    return Math.floor(h * 3600 + m * 60 + s);
  }
  if (parts.length === 2) {
    const [m, s] = parts;
    return Math.floor(m * 60 + s);
  }
  if (parts.length === 1) {
    return Math.floor(parts[0]);
  }
  return null;
}

export function clampTimecode(seconds: number, maxSeconds?: number): number {
  const floored = Math.max(0, Math.floor(seconds));
  if (typeof maxSeconds === "number" && maxSeconds > 0) {
    return Math.min(floored, Math.floor(maxSeconds));
  }
  return floored;
}

export function formatRuntimeCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, "0")}m`;
  return `${minutes}m`;
}

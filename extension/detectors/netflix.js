(() => {
  const detectors = (window.KINO_DETECTORS = window.KINO_DETECTORS || {});

  function cleanTitle(raw) {
    if (!raw) return "";
    return String(raw)
      .replace(/^Watch\s+/i, "")
      .replace(/\s*[-|–—]\s*(Netflix|Crunchyroll|YouTube|Prime Video|Disney\+|Hulu|Max).*$/i, "")
      .replace(/\s*\|\s*Full\s+(Episode|Movie).*$/i, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function parseSeasonEpisode(text) {
    if (!text) return { seasonEpisode: "", remainder: "" };

    // Matches: "S4:E20", "S4 E20", "Season 4 Episode 20", "Season 4: Ep 20"
    const sxe = text.match(/\b(?:S(?:eason)?\s*(\d+))\s*[:·,\-\s]*E(?:p(?:isode)?)?\s*(\d+)\b/i);
    if (sxe) {
      const seasonEpisode = `S${Number(sxe[1])} E${String(Number(sxe[2])).padStart(2, "0")}`;
      const remainder = text.replace(sxe[0], "").replace(/^[\s:·\-–—]+/, "").trim();
      return { seasonEpisode, remainder };
    }

    // Matches standalone "Ep 20" / "Episode 20"
    const epOnly = text.match(/\bE(?:p(?:isode)?)?\s*(\d+)\b/i);
    if (epOnly) {
      const seasonEpisode = `E${String(Number(epOnly[1])).padStart(2, "0")}`;
      const remainder = text.replace(epOnly[0], "").replace(/^[\s:·\-–—]+/, "").trim();
      return { seasonEpisode, remainder };
    }

    return { seasonEpisode: "", remainder: text.trim() };
  }

  function findBestVideo() {
    const videos = Array.from(document.querySelectorAll("video"));
    if (videos.length === 0) return null;

    // Prefer an actively playing video with dimensions
    const playing = videos.find((v) => !v.paused && v.readyState >= 2);
    if (playing) return playing;

    // Otherwise pick the largest video element on the page
    return videos.sort((a, b) => {
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      return rb.width * rb.height - ra.width * ra.height;
    })[0];
  }

  function dispatchSpaceFallback() {
    try {
      const target = document.activeElement || document.body;
      const evtInit = { key: " ", code: "Space", keyCode: 32, which: 32, bubbles: true, cancelable: true };
      target.dispatchEvent(new KeyboardEvent("keydown", evtInit));
      target.dispatchEvent(new KeyboardEvent("keyup", evtInit));
    } catch {
      // Ignore synthetic key errors
    }
  }

  detectors.netflix = {
    name: "netflix",
    matches() {
      return /(^|\.)netflix\.com$/i.test(window.location.hostname);
    },
    getWatchId() {
      const match = window.location.pathname.match(/\/watch\/(\d+)/i);
      return match ? match[1] : "";
    },
    findVideo: findBestVideo,
    detectMetadata() {
      let title = "";
      let seasonEpisode = "";
      let episodeTitle = "";

      // 1. Primary Netflix watch-header DOM selectors
      const headerRoot =
        document.querySelector('[data-uia="video-title"]') ||
        document.querySelector(".video-title");

      if (headerRoot) {
        const h4 = headerRoot.querySelector("h4");
        const spans = Array.from(headerRoot.querySelectorAll("span"))
          .map((s) => (s.textContent || "").trim())
          .filter(Boolean);

        if (h4 && h4.textContent) {
          title = cleanTitle(h4.textContent);
        }

        for (const spanText of spans) {
          const parsed = parseSeasonEpisode(spanText);
          if (parsed.seasonEpisode && !seasonEpisode) {
            seasonEpisode = parsed.seasonEpisode;
            if (parsed.remainder) episodeTitle = parsed.remainder;
          } else if (!title) {
            title = cleanTitle(spanText);
          } else if (!episodeTitle && spanText !== title) {
            episodeTitle = spanText;
          }
        }

        if (!title && headerRoot.textContent) {
          const raw = cleanTitle(headerRoot.textContent);
          const parsed = parseSeasonEpisode(raw);
          title = parsed.seasonEpisode
            ? cleanTitle(raw.split(parsed.seasonEpisode)[0] || raw)
            : raw;
          if (parsed.seasonEpisode && !seasonEpisode) {
            seasonEpisode = parsed.seasonEpisode;
          }
        }
      }

      // 2. Fallback to og:title & document.title
      if (!title) {
        const og = document.querySelector('meta[property="og:title"]')?.getAttribute("content");
        const fallbackRaw = cleanTitle(og || document.title || "");
        const parsed = parseSeasonEpisode(fallbackRaw);
        if (parsed.seasonEpisode) {
          seasonEpisode = seasonEpisode || parsed.seasonEpisode;
          title = cleanTitle(fallbackRaw.replace(/S(?:eason)?\s*\d+.*$/i, "")) || fallbackRaw;
        } else {
          title = fallbackRaw;
        }
      }

      return {
        title: title || "Netflix Screening",
        seasonEpisode,
        episodeTitle,
        watchId: this.getWatchId(),
        url: window.location.href,
      };
    },
    pause(video) {
      let paused = false;
      if (video && !video.paused) {
        try {
          video.pause();
          paused = video.paused;
        } catch {
          paused = false;
        }
      }
      if (!paused) {
        const btn =
          document.querySelector('[data-uia="control-play-pause-pause"]') ||
          document.querySelector('button[aria-label*="Pause" i]');
        if (btn && typeof btn.click === "function") {
          btn.click();
          paused = true;
        }
      }
      if (!paused && video && !video.paused) {
        dispatchSpaceFallback();
        paused = true;
      }
      return paused;
    },
    resume(video) {
      if (video && video.paused) {
        video.play().catch(() => {
          const btn =
            document.querySelector('[data-uia="control-play-pause-play"]') ||
            document.querySelector('button[aria-label*="Play" i]');
          if (btn && typeof btn.click === "function") btn.click();
          else dispatchSpaceFallback();
        });
        return true;
      }
      return false;
    },
  };

  detectors.generic = {
    name: "generic",
    matches() {
      return true;
    },
    getWatchId() {
      return "";
    },
    findVideo: findBestVideo,
    detectMetadata() {
      const og = document.querySelector('meta[property="og:title"]')?.getAttribute("content");
      const h1 = document.querySelector("h1")?.textContent;
      const raw = cleanTitle(og || document.title || h1 || "Now Watching");
      const parsed = parseSeasonEpisode(raw);
      return {
        title:
          parsed.seasonEpisode && raw.includes(parsed.seasonEpisode)
            ? cleanTitle(raw.split(parsed.seasonEpisode)[0]) || raw
            : raw,
        seasonEpisode: parsed.seasonEpisode,
        episodeTitle: parsed.remainder !== raw ? parsed.remainder : "",
        watchId: "",
        url: window.location.href,
      };
    },
    pause(video) {
      if (video && !video.paused) {
        try {
          video.pause();
          return true;
        } catch {
          dispatchSpaceFallback();
          return true;
        }
      }
      return false;
    },
    resume(video) {
      if (video && video.paused) {
        video.play().catch(() => dispatchSpaceFallback());
        return true;
      }
      return false;
    },
  };
})();

import type { BuddyMemory, KinoMode, MediaItem } from "@/types/kino";

export const MEDIA_PRESETS: MediaItem[] = [
  {
    id: "blade-runner-2049",
    title: "Blade Runner 2049",
    type: "movie",
    year: 2017,
    director: "Denis Villeneuve",
    cinematographer: "Roger Deakins",
    composer: "Hans Zimmer & Benjamin Wallfisch",
    runtimeSeconds: 9840, // 2h 44m
    aspectRatio: "2.39:1",
    genre: "Neo-Noir Sci-Fi",
    tagline: "fog, silence, and colossal brutalism.",
    suggestedJumpSeconds: 2538, // 00:42:18
    source: "preset",
  },
  {
    id: "se7en",
    title: "Se7en",
    type: "movie",
    year: 1995,
    director: "David Fincher",
    cinematographer: "Darius Khondji",
    composer: "Howard Shore",
    runtimeSeconds: 7620, // 2h 07m
    aspectRatio: "2.39:1",
    genre: "Psychological Thriller",
    tagline: "rain that never stops washing anything clean.",
    suggestedJumpSeconds: 1845, // 00:30:45
    source: "preset",
  },
  {
    id: "attack-on-titan-s4e20",
    title: "Attack on Titan",
    type: "anime",
    year: 2022,
    seasonEpisode: "S4 E20",
    director: "Yuichiro Hayashi",
    studio: "MAPPA",
    composer: "Kohta Yamamoto & Hiroyuki Sawano",
    runtimeSeconds: 1440, // 24m
    aspectRatio: "16:9",
    genre: "Dark Fantasy Anime",
    tagline: "memories of the future.",
    suggestedJumpSeconds: 862, // 00:14:22
    source: "preset",
  },
  {
    id: "prisoners",
    title: "Prisoners",
    type: "movie",
    year: 2013,
    director: "Denis Villeneuve",
    cinematographer: "Roger Deakins",
    composer: "Jóhann Jóhannsson",
    runtimeSeconds: 9180, // 2h 33m
    aspectRatio: "1.85:1",
    genre: "Crime Drama",
    tagline: "overcast dread in quiet suburbs.",
    suggestedJumpSeconds: 2310, // 00:38:30
    source: "preset",
  },
  {
    id: "in-the-mood-for-love",
    title: "In the Mood for Love",
    type: "movie",
    year: 2000,
    director: "Wong Kar-wai",
    cinematographer: "Christopher Doyle",
    composer: "Shigeru Umebayashi",
    runtimeSeconds: 5880, // 1h 38m
    aspectRatio: "1.66:1",
    genre: "Romantic Drama",
    tagline: "corridors, cigarette smoke, and everything unsaid.",
    suggestedJumpSeconds: 1994, // 00:33:14
    source: "preset",
  },
  {
    id: "severance-s1e09",
    title: "Severance",
    type: "series",
    year: 2022,
    seasonEpisode: "S1 E09",
    director: "Ben Stiller",
    cinematographer: "Jessica Lee Gagné",
    composer: "Theodore Shapiro",
    runtimeSeconds: 2400, // 40m
    aspectRatio: "2.39:1",
    genre: "Sci-Fi Thriller",
    tagline: "the we we are.",
    suggestedJumpSeconds: 1085, // 00:18:05
    source: "preset",
  },
];

export const QUICK_REACTIONS: Record<KinoMode, string[]> = {
  buddy: [
    "that scene hit",
    "pause with me",
    "wait what happened",
    "vibe check",
  ],
  hybrid: [
    "unpack that moment",
    "what did fans notice?",
    "pause, i need a sec",
    "friend + critic take",
  ],
  cinephile: [
    "explain that shot",
    "any hidden details?",
    "director's trademark",
  ],
};

// Regex patterns that indicate the user might be probing past their locked timestamp
const SPOILER_QUERY_PATTERN =
  /\b(ending|how does it end|who dies|does .* die|is .* dead|what happens next|what happens later|twist|spoiler|who is the killer|who killed|john doe|in the box|survive|final scene|finale|after this|later in|at the end)\b/i;

function pick<T>(items: T[], seed: number): T {
  const index = Math.abs(seed) % items.length;
  return items[index];
}

function getEraBucket(timestampSeconds: number, runtimeSeconds: number): "opening" | "early" | "mid" | "late" {
  const ratio = runtimeSeconds > 0 ? timestampSeconds / runtimeSeconds : 0;
  if (ratio < 0.1) return "opening";
  if (ratio < 0.35) return "early";
  if (ratio < 0.72) return "mid";
  return "late";
}

interface MockResult {
  reply: string;
  spoilerShielded: boolean;
}

function buildSpoilerRefusal(mode: KinoMode, ts: string, seed: number): MockResult {
  if (mode === "buddy") {
    return {
      spoilerShielded: true,
      reply: pick(
        [
          `nope, not touching that—cozying right here at ${ts}. keep watching, you'll see.`,
          `zero spoilers past here! stay in the moment with me, trust the ride.`,
          `my lips are sealed past ${ts}. hit play and come back when your jaw drops.`,
        ],
        seed
      ),
    };
  }

  if (mode === "hybrid") {
    return {
      spoilerShielded: true,
      reply: `psst, nope—zero spoilers past ${ts}. keeping my hands over the rest of the timeline for you.\n\nEven community threads flagged past this mark are filtered out right now so the reveal hits at the exact pace it was cut for.`,
    };
  }

  return {
    spoilerShielded: true,
    reply: pick(
      [
        `Spoiler shield engaged at ${ts}. I will not map a single frame beyond where you are sitting—half the formal tension of this sequence depends on not knowing where the cut lands next.`,
        `Locked strictly to ${ts}. What happens ahead earns its weight precisely because you haven't crossed it yet. Stay with the image in front of you; we can unpack the payoff once the timeline catches up.`,
        `Declining to cross ${ts}. Good cinema withholds information like a sculptor withholds marble—let the editing reveal its hand at the pace it was cut for.`,
      ],
      seed
    ),
  };
}

function getPresetAwareResponse(
  media: MediaItem,
  mode: KinoMode,
  userText: string,
  timestampSeconds: number,
  ts: string
): string | null {
  const q = userText.toLowerCase();
  const era = getEraBucket(timestampSeconds, media.runtimeSeconds);

  if (media.id === "blade-runner-2049") {
    if (mode === "buddy") {
      if (q.includes("hit") || q.includes("vibe")) {
        return era === "opening"
          ? "that bass drone right out the gate literally rearranges your ribs. nobody does lonely fog like this movie."
          : "everything feels so massive and painfully quiet at the same time. deakins really snapped with every single light source.";
      }
      if (q.includes("pause")) {
        return "take a second. this movie breathes super slow on purpose—let that hum sit in the room with you.";
      }
      if (q.includes("what just happened")) {
        return era === "opening"
          ? "he's just clocking in on a routine retirement call, except the silence makes it feel like a funeral. pay attention to the tiny details in his apartment."
          : "k is pulling on a thread he probably shouldn't be pulling on. the city wants him quiet, and he's already leaning too close.";
      }
      return "the color palette alone feels like a fever dream in the rain. locked right here with you—tell me what you're noticing.";
    }
    // Cinephile
    if (q.includes("shot") || q.includes("detail")) {
      return `At ${ts}, Roger Deakins treats negative space like architecture—practical tungsten fixtures cut through atmospheric haze so every silhouette feels dwarfed by industrial indifference. Notice how Villeneuve holds the frame a beat past comfort: it turns routine police procedure into an existential vigil, echoed by Zimmer and Wallfisch replacing melodic score with sub-bass industrial pressure.`;
    }
    if (q.includes("trademark")) {
      return `Pure Denis Villeneuve: monumental brutalist geometry swallowing a solitary human figure, paired with austere sound design that makes silence louder than gunfire. Also look for his fixation on eyes and optical thresholds—glass, fog, rain—framing what is visibly real versus what is merely projected.`;
    }
    if (q.includes("theory")) {
      return `Strictly within what you've seen up to ${ts}, the mise-en-scène keeps raising one quiet question: notice how sterile the natural world is, and how aggressively the film stages artificial light against organic textures like wood, soil, and water. Keep tracking which characters stand inside shadows versus inside projected glow.`;
    }
    return `Up to ${ts}, *Blade Runner 2049* operates less like a sci-fi procedural and more like a requiem paced in slow dissolves. Every caustic water reflection and amber corridor reinforces how fragile memory becomes when the environment itself is manufactured to forget.`;
  }

  if (media.id === "se7en") {
    if (mode === "buddy") {
      if (q.includes("pause")) {
        return "yeah seriously breathe for a sec. this movie smells like wet concrete and bad coffee in the best worst way.";
      }
      if (q.includes("hit") || q.includes("vibe")) {
        return "that relentless rain + ticking metronome energy makes my shoulders tense every single time. pure 90s dread.";
      }
      return "locked right here at " + ts + ". watch the contrast between somerset's calm posture and mills' restless hands—it says everything.";
    }
    return `Up to ${ts}, Darius Khondji's bleach-bypass print process literally traps silver in the film emulsion, crushing the blacks into oily soot so even daytime interiors feel submerged. Notice Fincher's trademark overhead precision and Howard Shore's muted, brooding cues—the city itself is unnamed because it functions as a moral purgatory rather than a place on a map.`;
  }

  if (media.id === "attack-on-titan-s4e20") {
    if (mode === "buddy") {
      if (q.includes("what just happened") || q.includes("pause")) {
        return "nah stop, pause it and stare at the wall for ten seconds. the sheer audacity of how they flipped the perspective just broke my brain too.";
      }
      if (q.includes("hit") || q.includes("vibe")) {
        return "the way the camera lingers on their faces without dropping any flashy sakuga? somehow way scarier than a giant fight.";
      }
      return "mappa really said zero comfort today. staying locked at " + ts + "—keep your eyes glued to eren's expressions in the background.";
    }
    if (q.includes("detail") || q.includes("shot")) {
      return `Up to ${ts}, director Yuichiro Hayashi leans into suffocating close-ups and off-center framing—turning a metaphysical sequence into a chamber drama. Compared to Isayama's manga panels, the anime extends the dead air between lines and lets Kohta Yamamoto's dissonant strings curdle beneath the dialogue, emphasizing how memory feels less like revelation and more like entrapment.`;
    }
    if (q.includes("theory")) {
      return `Strictly judging by everything visible up to ${ts}, pay close attention to framing and line-of-sight—who is allowed to occupy the foreground, and who is positioned as a passive observer inside someone else's recollection. Isayama deliberately constructs early visual symmetry so later echoes recontextualize gestures you already saw seasons ago.`;
    }
    return `Locked at ${ts}, *Memories of the Future* strips away shonen spectacle for pure psychological staging. Notice how the anime uses muted desaturated highlights against stark shadow lines to separate present observation from remembered weight—every cut between reaction faces feels like a trapdoor opening slowly.`;
  }

  if (media.id === "prisoners") {
    if (mode === "buddy") {
      if (q.includes("pause") || q.includes("hit")) {
        return "yeah this one sits heavy on your chest. it's so cold outside you can almost see your own breath.";
      }
      return "hugh jackman's energy in this is genuinely terrifying because it feels so raw. locked right here at " + ts + " with you.";
    }
    return `Through ${ts}, Villeneuve and Deakins shoot overcast Pennsylvania in flat, unforgiving slate greys—draining warmth until even suburban porch lights look suspicious. Notice how Jóhann Jóhannsson's mournful, restrained strings resist thriller melodrama; instead of telling you to be scared, the camera simply refuses to blink at grief mutating into obsession.`;
  }

  if (media.id === "in-the-mood-for-love") {
    if (mode === "buddy") {
      return q.includes("vibe") || q.includes("hit")
        ? "slow motion + crimson curtains + nobody saying the one thing they actually mean. peak longing."
        : `sitting quietly with you at ${ts}. honestly the way they just walk past each other on the stairs hits harder than any monologue.`;
    }
    return `Locked at ${ts}, Wong Kar-wai and Christopher Doyle shoot longing through voyeuristic frames-within-frames—doorways, stairwells, mirrors—so the characters always appear slightly boxed in by social decorum. Shigeru Umebayashi's waltz motif turns repetition into ritual: every slow-motion noodle run measures how little distance separates them and how impassable it remains.`;
  }

  if (media.id === "severance-s1e09") {
    if (mode === "buddy") {
      return q.includes("pause") || q.includes("what just happened")
        ? "zero chance i'm breathing normally rn. the pacing of this episode is actual psychological warfare."
        : `locked at ${ts}—every time a hallway feels too bright and symmetrical my pulse goes up.`;
    }
    return `Up to ${ts}, Jessica Lee Gagné's razor-clean symmetry and aggressive wide-angle geometry weaponize corporate minimalism. Ben Stiller edits like a metronome, cross-cutting between sterile spaces and lived-in warmth so the tonal whiplash makes every pause before a line land like a sharp cut.`;
  }

  return null;
}

export function generateMockResponse(
  media: MediaItem,
  mode: KinoMode,
  userText: string,
  timestampSeconds: number,
  timestampFormatted: string,
  intelNote?: string,
  buddyMemory?: BuddyMemory
): MockResult {
  const seed = timestampSeconds + userText.length * 7;

  // Hard spoiler shield check in demo mode
  if (SPOILER_QUERY_PATTERN.test(userText)) {
    return buildSpoilerRefusal(mode, timestampFormatted, seed);
  }

  const followUp = pick(
    [
      "you still trusting them?",
      "wanna unpack it or hit play?",
      "tell me what your gut says rn.",
      "am i the only one holding my breath?",
    ],
    seed
  );

  const memoryCallback =
    buddyMemory?.userGuesses?.length
      ? ` still thinking about your earlier guess too.`
      : buddyMemory?.runningJokes?.length
      ? ` feels like our running joke is getting way too real.`
      : "";

  // Title-specific curated commentary (hybrid blends both beats + intel below)
  if (mode !== "hybrid") {
    const presetReply = getPresetAwareResponse(
      media,
      mode,
      userText,
      timestampSeconds,
      timestampFormatted
    );
    if (presetReply) {
      return {
        reply:
          mode === "buddy"
            ? `${presetReply}${memoryCallback} ${followUp}`
            : presetReply,
        spoilerShielded: false,
      };
    }
  }

  const q = userText.toLowerCase();
  const titleLabel = media.seasonEpisode
    ? `${media.title} (${media.seasonEpisode})`
    : media.title;

  if (mode === "buddy") {
    if (q.includes("rewind") || q.includes("rewound")) {
      return {
        spoilerShielded: false,
        reply: `running it back at ${timestampFormatted} is always a good instinct—little clues love hiding in throwaway lines.${memoryCallback} catch what you missed?`,
      };
    }
    if (q.includes("pause")) {
      return {
        spoilerShielded: false,
        reply: `paused right at ${timestampFormatted} with you. take a beat, grab water—that moment earned it.${memoryCallback} ${followUp}`,
      };
    }
    if (q.includes("hit")) {
      return {
        spoilerShielded: false,
        reply: `${pick(
          [
            `oh yeah, that one landed straight in the chest. ${titleLabel.toLowerCase()} knows exactly how long to hold a silence.`,
            `no words needed honestly, just vibes and goosebumps at ${timestampFormatted}.`,
          ],
          seed
        )}${memoryCallback} ${followUp}`,
      };
    }
    if (q.includes("what just happened") || q.includes("what happened")) {
      return {
        spoilerShielded: false,
        reply: `we're right at ${timestampFormatted}—feels like the story just shifted gears quietly.${memoryCallback} who are you watching closest right now?`,
      };
    }
    if (q.includes("vibe")) {
      return {
        spoilerShielded: false,
        reply: `pure late-night screening room energy. dim the lights a notch and let ${titleLabel.toLowerCase()} cook.${memoryCallback} ${followUp}`,
      };
    }
    return {
      spoilerShielded: false,
      reply: `${pick(
        [
          `locked at ${timestampFormatted}—i love how you caught that. ${titleLabel.toLowerCase()} is doing a lot with what it leaves unsaid right now.`,
          `fair point, honestly sitting with that scene too. zero spoilers ahead.`,
          `right?? that's the exact kind of detail that makes watching together way better.`,
        ],
        seed
      )}${memoryCallback} ${followUp}`,
    };
  }

  // Hybrid two-beat cozy + cinephile + community intel response
  if (mode === "hybrid") {
    const buddyBeat = getPresetAwareResponse(media, "buddy", userText, timestampSeconds, timestampFormatted)
      ?? (q.includes("pause")
        ? `psst, paused right at ${timestampFormatted} with you. take a cozy breath—that scene definitely earned a second.`
        : `oh yeah, sitting right here with you at ${timestampFormatted}. ${titleLabel.toLowerCase()} is quietly casting a spell right now.`);

    const criticBeat = getPresetAwareResponse(media, "cinephile", userText, timestampSeconds, timestampFormatted)
      ?? `Up to ${timestampFormatted}, *${titleLabel}* leans on framing distance, restrained lighting, and pacing rather than explaining its feelings out loud—classic visual storytelling where the silence carries as much weight as the dialogue.`;

    const intelHint =
      intelNote && intelNote.trim()
        ? ` Fans and production notes also highlight: ${intelNote.trim()}`
        : "";

    return {
      spoilerShielded: false,
      reply: `${buddyBeat}\n\n${criticBeat}${intelHint}`,
    };
  }

  // Cinephile generic deep-dive
  if (q.includes("shot") || q.includes("explain")) {
    return {
      spoilerShielded: false,
      reply: `At ${timestampFormatted} in *${titleLabel}*, pay attention to three layers working simultaneously: where the camera chooses to stand (distance equals empathy), how the lighting separates foreground subject from background space, and whether the sound bed anticipates or lags behind the edit. Notice what the frame refuses to show—restraint is usually doing the heaviest storytelling here.`,
    };
  }
  if (q.includes("detail") || q.includes("hidden")) {
    return {
      spoilerShielded: false,
      reply: `Staying strictly before ${timestampFormatted} in *${titleLabel}*, scan the edges of the frame: background blocking, repeated props, and color shifts in wardrobe often telegraph emotional turns long before the dialogue admits them. First-time watches absorb the plot; close watches read the geometry.`,
    };
  }
  if (q.includes("theory")) {
    return {
      spoilerShielded: false,
      reply: `Judging strictly by what is on screen up to ${timestampFormatted}, the strongest reading is always the one anchored in visual repetition. Track which motifs—objects, framing angles, or musical intervals—have already appeared twice; cinema rarely repeats a gesture by accident. *(Demo mode active—connect any BYOK key in Settings for live critical analysis.)*`,
    };
  }
  if (q.includes("trademark")) {
    return {
      spoilerShielded: false,
      reply: `Even without crossing ${timestampFormatted}, *${titleLabel}* wears its craft in its pacing rhythm: how long a shot holds after a line finishes, and whether transitions cut cleanly on movement or linger in stillness.${media.director ? ` It sits squarely in ${media.director}'s sensibility.` : ""} Add a BYOK key in Settings to unpack exact filmography parallels live.`,
    };
  }

  return {
    spoilerShielded: false,
    reply: `Locked at ${timestampFormatted} on *${titleLabel}*. Every frame up to this mark establishes tone through light, pacing, and negative space before plot ever spells things out. *(Demo mode—open Settings to drop in your own API key and model.)*`,
  };
}

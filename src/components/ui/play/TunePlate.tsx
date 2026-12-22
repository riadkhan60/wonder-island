"use client";

import type { CSSProperties } from "react";
import { tuneTurnLine } from "@/game/logic/narration";
import { tuneHint } from "@/game/logic/tunes";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { GEM_RAINBOW } from "../../canvas/lib/palette";
import { Icon } from "../kit/Icon";

/** Each note has the colour of its singing stone. */
const colourOf = (note: number) => GEM_RAINBOW[note % GEM_RAINBOW.length];

/** What a screen reader hears as the tune goes along: the same as the voice says, once for each part. */
const SAID = {
  listen: () => "Listen to the music box.",
  copy: tuneTurnLine,
  cheer: () => "You played the tune!",
} as const;

/**
 * While the music box has a tune going: a dot for every note of it. The dots
 * light up in the colours of their stones as the box plays them, go out when
 * it is Milo's turn, and light up again one by one as he hops on the right
 * stones, so a child can see how long the tune is and how far they have come.
 */
export function TunePlate() {
  const tune = useGameStore((state) => state.tune);
  const world = useProgressStore((state) => state.world);
  if (!tune) return null;
  const hint = tuneHint(tune);

  return (
    <div className="tune" data-phase={tune.phase}>
      <span className="tune__icon">
        <Icon name={tune.phase === "copy" ? "jump" : "music"} />
      </span>
      <ol className="tune__notes">
        {tune.notes.map((note, index) => {
          const lit = tune.phase === "cheer" || index < tune.index;
          const next = tune.phase === "copy" && index === tune.index;
          return (
            <li
              key={index}
              className="tune__note"
              data-lit={lit || undefined}
              data-next={next || undefined}
              data-hint={(next && hint !== null) || undefined}
              style={{ "--note": colourOf(note) } as CSSProperties}
            />
          );
        })}
      </ol>
      <p className="sr-only" aria-live="polite">
        {SAID[tune.phase](world)}
      </p>
    </div>
  );
}

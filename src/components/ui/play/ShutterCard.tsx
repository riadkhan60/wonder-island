"use client";

import { useEffect, useState } from "react";
import { shutterLine } from "@/game/logic/castleWords";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useSettingsStore } from "@/game/state/settingsStore";
import { SHUTTERS } from "@/game/world/castle/layout";
import { Lettering, WordPicture } from "../art/WordPicture";
import { useCanSpeak } from "../hooks/useCanSpeak";
import { Button } from "../kit/Button";
import { Icon } from "../kit/Icon";

/** One of the castle's windows: what stands on each of its shutters, and the word the two make. */
export interface WindowWords {
  id: string;
  left: string;
  right: string;
  whole: string;
}

/** The window that is a place of the helping job; null for the places of other worlds' jobs. */
export function windowOf(spotId: string): WindowWords | null {
  const word = SHUTTERS.find((spot) => spot.id === spotId)?.word;
  return word ? { id: spotId, ...word, whole: word.left + word.right } : null;
}

/** The two halves as they stand on the shutters, or the whole word with its picture; and a speaker for who would like it read. */
export function ShutterView({ at, open, speaks }: { at: WindowWords; open: boolean; speaks: boolean }) {
  const { id, left, right, whole } = at;
  return (
    <div className="shutter-card" data-open={open ? "" : undefined}>
      <p className="shutter-card__words" role="img" aria-label={open ? whole : `${left} and ${right}`} key={open ? "open" : "shut"}>
        {open ? (
          <>
            <WordPicture name={whole} />
            <Lettering text={whole} />
          </>
        ) : (
          [left, right].map((half) => (
            <span key={half} className="shutter-card__leaf">
              <Lettering text={half} />
            </span>
          ))
        )}
      </p>
      {speaks && (
        <Button round tone="sun" className="shutter-card__speaker" aria-label="Read it to me" onClick={() => gameEvents.emit("say", { text: shutterLine(id, open)! })}>
          <Icon name="sound" />
        </Button>
      )}
    </div>
  );
}

/** How long the whole word stays once its window is open, in milliseconds: long enough to read it twice. */
const SHOWN = 7000;

/** The words on a sleeping window of the castle, big on the screen while Milo stands by it, and the word they make when he has opened it. */
export function ShutterCard() {
  const near = useGameStore((state) => state.nearbyJob);
  // The music box has its own card in this place, and so has a game.
  const busy = useGameStore((state) => state.tune !== null || state.activity !== null);
  const voiceOn = useSettingsStore((state) => state.voice);
  const canSpeak = useCanSpeak();
  const [opened, setOpened] = useState<string | null>(null);

  useEffect(() => {
    let timer = 0;
    const off = gameEvents.on("job-done", ({ id }) => {
      window.clearTimeout(timer);
      setOpened(id);
      timer = window.setTimeout(() => setOpened(null), SHOWN);
    });
    return () => {
      off();
      window.clearTimeout(timer);
    };
  }, []);

  const spot = near ?? opened;
  const at = spot && !busy ? windowOf(spot) : null;
  return at && <ShutterView at={at} open={near === null} speaks={voiceOn && canSpeak} />;
}

"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { sayingTime } from "@/game/audio/director";
import type { ActionWords, WordsTone } from "@/game/logic/actionWords";
import { gameEvents, type GameEventMap } from "@/game/state/events";
import { cx } from "../kit/cx";
import { Sentences } from "../kit/Sentences";
import { captions } from "../play/captions";

/** What is told of one part of the last chapter: the flight, the party or the field. */
export interface Telling<Happening> {
  /** What it is about, for whoever has just come in; null when they are somewhere else. */
  welcome: () => string | null;
  /** What is said of something that has just happened, if anything. */
  words: (event: Happening) => ActionWords | null;
  /** What may be left out while something else is still being read. */
  byTheWay: (event: Happening) => boolean;
}

export interface Said {
  serial: number;
  line: string;
  tone: WordsTone;
}

/** Longer than it takes to say it, a line stays to be read, in milliseconds; then it fades. A short one stays at least so long. */
const LINGERS = 700;
const LEAST = 2400;
const FADES = 500;
const stays = (line: string): number => Math.max(LEAST, sayingTime(line) + LINGERS);
/** Lines longer than this are set a little smaller on a phone (see hud.css). */
const LONG_LINE = 40;

/** The last thing said, until it has been read: then its room is free for other things. `telling` is always the same one. */
export function useSaid<Part extends "sea-event" | "party-event" | "field-event">(part: Part, telling: Telling<GameEventMap[Part]>): Said | null {
  const [said, setSaid] = useState((): Said | null => {
    const line = telling.welcome();
    return line === null ? null : { serial: 0, line, tone: "call" };
  });
  useEffect(() => {
    let serial = 0;
    const screen = captions(telling.byTheWay);
    const first = telling.welcome();
    if (first !== null) screen.says(first);
    return gameEvents.on(part, (event) => {
      const words = telling.words(event);
      if (!words || !screen.takes(event, words.line)) return;
      serial += 1;
      setSaid({ serial, ...words });
    });
  }, [part, telling]);
  useEffect(() => {
    if (!said) return;
    const read = window.setTimeout(() => setSaid(null), stays(said.line) + FADES);
    return () => window.clearTimeout(read);
  }, [said]);
  return said;
}

/** The words themselves. Their place is always on the page, so that they are read out as they come. */
export function Words({ said, className }: { said: Said | null; className: string }) {
  return (
    <p className={cx("said", className)} aria-live="polite">
      {said && (
        <span key={said.serial} data-tone={said.tone} data-fade="" data-long={said.line.length > LONG_LINE ? "" : undefined} style={{ "--stays": `${stays(said.line)}ms` } as CSSProperties}>
          <Sentences line={said.line} />
        </span>
      )}
    </p>
  );
}

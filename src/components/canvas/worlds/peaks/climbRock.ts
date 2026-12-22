/**
 * How Gus's climbing rock looks during a climb, nothing drawn here: which
 * holds carry letters and which are gold, the row drawn on its own while Gus
 * asks about it, how a hold swells and wobbles, how the summit bell swings,
 * and the holds' shapes, each built once while it is needed.
 */
import type * as THREE from "three";
import { CLIMB, type ClimbState } from "@/game/logic/abcClimb";
import { merge } from "../../lib/geometry";
import { buildHold, SUMMIT_BELL, type HoldLook } from "./models";
import { holdMiddle, ON_DECK } from "./rides";

/**
 * How the holds move, in seconds: how long a hold takes to swell and settle
 * as its letter pops on or it is picked, and how much bigger it swells; how
 * long after the last one the next hold along a row gets its letter; and a
 * wobble after a wrong pick: how long it lasts, how far it turns either way
 * and how many times a second.
 */
export const HOLD_MOTION = { pop: 0.28, swell: 0.25, stagger: 0.09, wobble: 0.7, wobbleTurn: 0.3, wobbleRate: 3 } as const;

/** How the summit bell swings once it rings: seconds to and fro, and how quickly it dies away. */
const BELL_SWING = { period: 1.1, fade: 1.4 } as const;

/** How the hold in `row` and `column` looks: its letter once Gus has asked about its row, gold once Milo has climbed it. */
function lookOf(climb: ClimbState | null, row: number, column: number): HoldLook {
  // Gus asks about the row Milo reaches for next; at the top, he has climbed them all.
  if (!climb || climb.phase === "ready" || row > climb.row) return { row, column, letter: null, climbed: false };
  const { letters, answer } = climb.rows[row];
  // Lit the moment the right hold is picked, while Milo climbs up to it.
  const climbed = column === answer && (row < climb.row || climb.phase === "climbing");
  return { row, column, letter: letters[column], climbed };
}

/**
 * How every hold on the rock looks for the climb on just now, or with none,
 * bottom row first, left to right: blank, or with its letter once Gus has
 * asked about its row, and gold once Milo has climbed it.
 */
export function holdLooks(climb: ClimbState | null): HoldLook[] {
  const looks: HoldLook[] = [];
  for (let row = 0; row < CLIMB.rows; row++) for (let column = 0; column < CLIMB.columns; column++) looks.push(lookOf(climb, row, column));
  return looks;
}

/**
 * The row Gus has asked about, drawn on its own so its holds can pop, wobble
 * and glow: from his question until Milo has climbed up to it. Null at any
 * other time.
 */
export function askedRow(climb: ClimbState | null): number | null {
  return climb && (climb.phase === "choose" || climb.phase === "climbing") ? climb.row : null;
}

/** A hold of the row Gus asks about, as it is drawn just now: its look, and how much bigger than usual. */
export interface AskedHold {
  look: HoldLook;
  scale: number;
}

/**
 * The holds of the row Gus asks about at `now`, left to right, or null when
 * he is not asking: their letters popping on one after another as he asks,
 * and the right one swelling as it lights up gold when it is picked.
 */
export function askedHolds(climb: ClimbState | null, now: number): AskedHold[] | null {
  const row = askedRow(climb);
  if (!climb || row === null) return null;
  const since = now - climb.since;
  const holds: AskedHold[] = [];
  for (let column = 0; column < CLIMB.columns; column++) {
    const look = lookOf(climb, row, column);
    if (climb.phase === "choose") {
      const popped = since - column * HOLD_MOTION.stagger;
      holds.push({ look: popped >= 0 ? look : { ...look, letter: null }, scale: holdPop(popped) });
    } else {
      holds.push({ look, scale: look.climbed ? holdPop(since) : 1 });
    }
  }
  return holds;
}

/** How much bigger a hold is drawn `t` seconds after its letter popped on or it was picked: a quick swell, settling back. */
export function holdPop(t: number): number {
  if (t <= 0 || t >= HOLD_MOTION.pop) return 1;
  return 1 + HOLD_MOTION.swell * Math.sin((Math.PI * t) / HOLD_MOTION.pop);
}

/** How far a hold turns on the face `t` seconds after a wrong pick: a wobble either way, dying away. */
export function holdWobble(t: number): number {
  if (t <= 0 || t >= HOLD_MOTION.wobble) return 0;
  return HOLD_MOTION.wobbleTurn * Math.sin(2 * Math.PI * HOLD_MOTION.wobbleRate * t) * (1 - t / HOLD_MOTION.wobble);
}

/**
 * When the summit bell rang for this climb: as Milo stepped up onto the deck
 * at the top. The same moment while he slides back down and once he is at
 * the foot; null before he is at the top.
 */
export function bellRungAt(climb: ClimbState): number | null {
  switch (climb.phase) {
    case "top":
      return climb.since + ON_DECK;
    case "down":
      return climb.since - CLIMB.topTime + ON_DECK;
    case "done":
      return climb.since - CLIMB.slideTime - CLIMB.topTime + ON_DECK;
    default:
      return null;
  }
}

/** How far the bell is swung `t` seconds after it rang, towards the rock and away: to and fro, dying away. */
export function bellSwing(t: number): number {
  if (t <= 0) return 0;
  return SUMMIT_BELL.swing * Math.sin((2 * Math.PI * t) / BELL_SWING.period) * Math.exp(-t / BELL_SWING.fade);
}

/** The holds' shapes, each built once and kept while it is needed. */
export interface HoldKit {
  /** A hold with this look, round its middle. The kit keeps it: do not dispose it. */
  hold(look: HoldLook): THREE.BufferGeometry;
  /** These holds in their places on the rock, all in one, in the rock's own frame. New each time: dispose it once it is replaced. */
  wall(looks: readonly HoldLook[]): THREE.BufferGeometry;
  /** Lets go of every lettered hold kept, once a climb is over: the next climb has other letters. */
  forgetLetters(): void;
  dispose(): void;
}

/** A hold looks the same wherever it is on its row. */
const lookKey = ({ row, letter, climbed }: HoldLook) => `${row}|${letter ?? ""}|${climbed ? "gold" : ""}`;

/** Keeps the shapes of the holds as a climb goes on, so a row of letters popping on never builds the whole rock afresh. */
export function holdKit(): HoldKit {
  const kept = new Map<string, { geometry: THREE.BufferGeometry; lettered: boolean }>();
  const hold = (look: HoldLook) => {
    const key = lookKey(look);
    let found = kept.get(key);
    if (!found) {
      found = { geometry: buildHold(look.row, look.letter, look.climbed), lettered: look.letter !== null };
      kept.set(key, found);
    }
    return found.geometry;
  };
  return {
    hold,
    wall(looks) {
      const placed = looks.map((look) => hold(look).clone().translate(...holdMiddle(look.row, look.column)));
      const wall = merge(placed);
      for (const part of placed) part.dispose();
      return wall;
    },
    forgetLetters() {
      for (const [key, { geometry, lettered }] of kept) {
        if (!lettered) continue;
        geometry.dispose();
        kept.delete(key);
      }
    },
    dispose() {
      for (const { geometry } of kept.values()) geometry.dispose();
      kept.clear();
    },
  };
}

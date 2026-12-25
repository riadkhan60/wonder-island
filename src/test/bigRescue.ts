/** Pretend children of every kind for the flight over the wide sea, for the tests of its rules and of what is said and drawn of it. */
import { createRng } from "@/game/core/rng";
import type { GuestWorld } from "@/game/chapter/cast";
import { guide, newSea, tickSea, type SeaEvent, type SeaState } from "@/game/chapter/rescue";
import { inTheAir, isletOf, wayTo } from "@/game/chapter/sea";
import { NEAR } from "@/game/chapter/snores";
import { angleDelta } from "@/game/core/math";
import { handsUpTo } from "@/game/logic/pilot";
import type { PlaneInput } from "@/game/logic/plane";
import { SLOW_HANDS, anyButton, slowly, tapping } from "./airfieldGames";

export type SeaChild = (sea: SeaState) => PlaneInput | null;
export const NOTHING: PlaneInput = { steer: 0, throttle: 0, brake: 0 };

/** Goes for whatever is shown, and does it well. */
export const ace: SeaChild = (sea) => ({ ...handsUpTo(sea.plane, below(guide(sea))), hop: sea.phase === "round" && Math.floor(sea.now * 2) % 2 === 0 });
const below = (to: { x: number; y: number; z: number }) => ({ ...to, y: to.y - NEAR.middle });
/** Has only the keys: full to one side or straight on, and Up or Down only for something a good deal higher or lower. */
export const keys: SeaChild = (sea) => {
  const hands = handsUpTo(sea.plane, below(guide(sea)));
  const up = guide(sea).y - NEAR.middle - sea.plane.y;
  return { steer: Math.abs(hands.steer) > 0.35 ? Math.sign(hands.steer) : 0, throttle: up > 2 ? 1 : 0, brake: up < -2 ? 1 : 0, hop: hands.steer === 0 && sea.phase === "round" };
};
/** Steers for the arrow and leaves Up and Down alone. */
export const flat: SeaChild = (sea) => ({ ...handsUpTo(sea.plane, below(guide(sea))), throttle: 0, brake: 0 });
/** Flies for a while, and then lets go of everything for a while. */
export const halting: SeaChild = (sea) => (sea.now % 9 < 5 ? ace(sea) : NOTHING);
/** Steers the wrong way every time. */
export const mirrored: SeaChild = (sea) => {
  const hands = ace(sea) ?? NOTHING;
  return { ...hands, steer: -hands.steer };
};
/** Sees everything half a second late: a new one for every flight, for it remembers what it saw. */
export const slow = (): SeaChild => slowly(ace, ...SLOW_HANDS[0], 30);
export const idle: SeaChild = () => null;
export const held = (over: Partial<PlaneInput>): SeaChild => () => ({ ...NOTHING, ...over });
/** Does something else every second or so, whatever is shown. */
export const wild = (seed: number): SeaChild => {
  const rng = createRng(seed);
  let hands = NOTHING;
  let next = 0;
  return (sea) => {
    if (sea.now >= next) {
      next = sea.now + 0.4 + rng() * 2;
      hands = { steer: rng() * 2 - 1, throttle: rng() < 0.3 ? 1 : 0, brake: rng() < 0.3 ? 1 : 0, hop: rng() < 0.2 };
    }
    return hands;
  };
};
/** Presses what `child` would press, for so many seconds of every so many: somebody who taps the buttons instead of holding them. */
export const taps = (hold: number, every: number, child: SeaChild = ace): SeaChild => tapping(child, hold, every, (sea) => sea.now);
/** Presses any button at all for so many seconds of every so many. */
export const presses = (hold: number, every: number, seed: number): SeaChild => anyButton(hold, every, seed, (sea) => sea.now);
/** Has an island of their own in mind, whatever the arrow says: turns with the keys until it is ahead, lets go, and presses again when it no longer is. */
export const wants = (world: GuestWorld): SeaChild => {
  let turning = 0;
  return (sea) => {
    const off = angleDelta(sea.plane.yaw, wayTo(sea.plane, isletOf(world)).yaw);
    if (turning === 0 && Math.abs(off) > 0.35) turning = -Math.sign(off);
    if (turning !== 0 && (Math.sign(off) === turning || Math.abs(off) < 0.08)) turning = 0;
    return { ...NOTHING, steer: turning };
  };
};

export interface Flown {
  sea: SeaState;
  events: (SeaEvent & { at: number })[];
  minutes: number;
}

interface Flight {
  from?: SeaState;
  fps?: number;
  most?: number;
  done?: (sea: SeaState) => boolean;
  /** Changes the sea before every moment, and looks at it after. */
  each?: (sea: SeaState) => SeaState;
  look?: (sea: SeaState, events: readonly SeaEvent[], was: SeaState) => void;
}
/** Flies on until `done`, or for `most` minutes. */
export function fly(child: SeaChild, { from = newSea([], 0), fps = 30, most = 90, done = (sea) => sea.phase === "done", each = (sea) => sea, look }: Flight = {}): Flown {
  let sea = from;
  const events: Flown["events"] = [];
  let i = 0;
  while (!done(sea) && i < most * 60 * fps) {
    i++;
    const now = from.now + i / fps;
    sea = each(sea);
    const step = tickSea(sea, now, child(sea));
    look?.(step.state, step.events, sea);
    sea = step.state;
    events.push(...step.events.map((event) => ({ ...event, at: now })));
  }
  return { sea, events, minutes: i / fps / 60 };
}
/** Those of one kind. */
export const ofType = <T extends SeaEvent["type"]>(events: Flown["events"], type: T) => events.filter((event): event is Extract<SeaEvent, { type: T }> & { at: number } => event.type === type);
/** A sea in which he is right beside an island. */
export function besideIsland(world: GuestWorld, home: readonly GuestWorld[] = []): SeaState {
  const islet = isletOf(world);
  return { ...newSea(home, 0), plane: inTheAir({ x: islet.x + 40, y: 10, z: islet.z, yaw: -Math.PI / 2 }) };
}

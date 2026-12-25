/**
 * Pretend children who play the airfield's games, for the tests. The pilots of
 * the Ring Race go from the one who flies as well as can be to the one who
 * never touches anything, with some who fly the wrong way, round in circles or
 * straight across. What they do is worked out from what a child can see and
 * nothing else: where the course goes, how high the rings hang, and which
 * button glows.
 */
import { angleDelta, clamp } from "@/game/core/math";
import { createRng } from "@/game/core/rng";
import type { ActivityGame } from "@/game/logic/activities";
import { RACE_SKY } from "@/game/logic/airfieldSite";
import { rightPlane } from "@/game/logic/highLow";
import { levelHelp } from "@/game/logic/levelLoad";
import { askedFor, inFrame, photoThing, photoTo } from "@/game/logic/photoFlight";
import { handsTowards } from "@/game/logic/pilot";
import type { PlaneInput } from "@/game/logic/plane";
import { courseOf, nextRing, raceGlow, ringGuide, startRingRace, tickRingRace, type RingRaceEvent, type RingRaceState } from "@/game/logic/ringRace";
import { drawingTo } from "@/game/logic/skyDrawing";
import { postMark, postTo } from "@/game/logic/worldPost";
import { CONTINENTS } from "@/game/world/airfield/continents";
import { poseAt } from "@/game/world/track";
import type { Point2 } from "@/game/world/types";

export type Pilot = (race: RingRaceState) => PlaneInput | null;

const NOTHING: PlaneInput = { steer: 0, throttle: 0, brake: 0 };

/** A place on the course so far ahead of her, `side` metres to the right of its middle. */
function ahead(race: RingRaceState, far: number, side = 0): { x: number; y: number; z: number } {
  const { x, y, z, dirX, dirZ } = poseAt(courseOf(race.round), race.progress + far);
  return { x: x - dirZ * side, y, z: z + dirX * side };
}

/** Flies through the middle of every ring, and starts to climb and to dive in good time. */
export const ace: Pilot = (race) => handsTowards(race.plane, { ...ahead(race, 15), y: ahead(race, 11).y });

/** Flies well, but far to one side and to the other, is late with Up and Down, and misses a ring now and then. */
export const steady: Pilot = (race) => {
  const hands = handsTowards(race.plane, { ...ahead(race, 20, 7.5 * Math.sin(race.played * 0.53)), y: ahead(race, 2).y });
  return race.played % 7 < 0.7 ? NOTHING : hands;
};

/** Has only the keys: full to the left, full to the right or straight on, and Up and Down only when one of them glows. */
export const keys: Pilot = (race) => {
  const to = ahead(race, 18);
  const { plane } = race;
  const off = angleDelta(plane.yaw, Math.atan2(to.x - plane.x, to.z - plane.z));
  const glows = raceGlow(race);
  return { steer: off > 0.16 ? -1 : off < -0.16 ? 1 : 0, throttle: glows === "up" ? 1 : 0, brake: glows === "down" ? 1 : 0 };
};

/** Weaves far to either side of the way, and leaves Up and Down alone. */
export const wobbly: Pilot = (race) => {
  const hands = handsTowards(race.plane, ahead(race, 24, 7 * Math.sin(race.played * 0.9)));
  return { steer: clamp(hands.steer + 0.5 * Math.sin(race.played * 2.3), -1, 1), throttle: 0, brake: 0 };
};

/** Flies for four seconds and lets go of everything for four, all the way. */
export const halting: Pilot = (race) => (race.played % 8 < 4 ? steady(race) : NOTHING);

/** Never touches anything. */
export const idle: Pilot = () => NOTHING;

/** Does something silly for so many seconds after the word go, and flies on steadily from wherever that has taken it. */
const after = (seconds: number, silly: Pilot): Pilot => (race) => (race.phase === "race" && race.played - race.since < seconds ? silly(race) : steady(race));
/** Turns round and flies the course the wrong way. */
export const backwards = (seconds: number): Pilot => after(seconds, (race) => handsTowards(race.plane, ahead(race, -30 - (race.played - race.since) * 13)));
/** Holds the wheel hard over, round and round. */
export const dizzy = (seconds: number): Pilot => after(seconds, () => ({ ...NOTHING, steer: 1 }));
/** Flies well for so many seconds, and then goes round and round on the spot. */
export const rests = (from: number): Pilot => (race) => (race.phase === "race" && race.played - race.since > from ? { ...NOTHING, steer: 1 } : ace(race));
/** Leaves out every other ring, from one straight to the one after next, but comes back when he is shown the way. */
export const cutter: Pilot = (race) => {
  if (race.astray) return handsTowards(race.plane, ringGuide(race));
  const next = nextRing(race);
  const course = courseOf(race.round);
  return handsTowards(race.plane, next && race.next % 2 === 1 ? poseAt(course, next.along + 55) : ahead(race, 20));
};

export interface Flown {
  race: RingRaceState;
  events: RingRaceEvent[];
  /** How long it took, from the word go to the line. */
  took: number;
  /** The furthest any of the others was ahead of Milo. */
  furthest: number;
}

/** Flies a whole race, or `most` seconds of it, looking at it after every step. */
export function flyRings(
  round: number,
  seed: number,
  pilot: Pilot,
  { fps = 60, most = 900, look }: { fps?: number; most?: number; look?: (race: RingRaceState, events: readonly RingRaceEvent[]) => void } = {},
): Flown {
  let race = startRingRace(round, seed, 0);
  const events: RingRaceEvent[] = [];
  let furthest = 0;
  let took = 0;
  for (let i = 1; i <= most * fps && race.phase !== "done"; i++) {
    const step = tickRingRace(race, i / fps, pilot(race), RACE_SKY);
    race = step.state;
    events.push(...step.events);
    if (race.phase === "race") {
      took += 1 / fps;
      for (const r of race.riders) furthest = Math.max(furthest, r.progress - race.progress);
    }
    look?.(race, step.events);
  }
  return { race, events, took, furthest };
}

// ---------------------------------------------------------------------------
// The games that are flown low over a map
// ---------------------------------------------------------------------------

/** The stick pushed towards a place on the map; with `keys`, to the nearest of the eight ways the arrow keys have. */
export function pointAt(from: Point2, to: Point2, keys = false): PlaneInput {
  const way = Math.atan2(to.x - from.x, from.z - to.z);
  const compass = keys ? Math.round(way / (Math.PI / 4)) * (Math.PI / 4) : way;
  const push = (value: number) => (keys ? Math.round(value) : value);
  const [east, north] = [push(Math.sin(compass)), push(Math.cos(compass))];
  return { steer: east, throttle: Math.max(0, north), brake: Math.max(0, -north) };
}

/** The same child, but one who sees everything so many seconds after it has happened, and moves a hand only so often. */
export function slowly<S>(child: (state: S) => PlaneInput | null, late: number, every: number, fps = 60): (state: S) => PlaneInput | null {
  const seen: S[] = [];
  let hands: PlaneInput | null = null;
  return (state) => {
    seen.push(state);
    const now = seen.length - 1;
    if (now % Math.max(1, Math.round(every * fps)) === 0) hands = child(seen[Math.max(0, now - Math.round(late * fps))]);
    return hands;
  };
}
/** Does what `child` would do, but only for so many seconds of every so many: somebody who taps the buttons instead of holding them. */
export function tapping<S>(child: (state: S) => PlaneInput | null, hold: number, every: number, clock: (state: S) => number): (state: S) => PlaneInput | null {
  return (state) => (clock(state) % every < hold ? child(state) : NOTHING);
}
const BUTTONS: readonly Partial<PlaneInput>[] = [{ steer: 1 }, { steer: -1 }, { steer: 1 }, { steer: -1 }, { throttle: 1 }, { brake: 1 }, { hop: true }];
/** Presses any button at all for so many seconds of every so many. */
export function anyButton<S>(hold: number, every: number, seed: number, clock: (state: S) => number): (state: S) => PlaneInput | null {
  const rng = createRng(seed);
  let turn = -1;
  let hands = NOTHING;
  return (state) => {
    const now = Math.floor(clock(state) / every);
    if (now !== turn) [turn, hands] = [now, { ...NOTHING, ...BUTTONS[Math.floor(rng() * BUTTONS.length)] }];
    return clock(state) % every < hold ? hands : NOTHING;
  };
}
/** How a small child taps: for how long, and how often, in seconds. */
export const LITTLE_TAPS = [
  [0.25, 1],
  [0.25, 2],
  [0.6, 4],
] as const;
/** One who holds a button for a good while and then lets go again, for how long and how often; and what is held by one who never lets go. */
export const LITTLE_HOLDS = [
  [2, 6],
  [3, 6],
] as const;
export const HELD: readonly PlaneInput[] = [
  { ...NOTHING, steer: 1 },
  { ...NOTHING, throttle: 1 },
  { ...NOTHING, steer: -1, brake: 1, hop: true },
];
/** How late and how seldom, from a child who is a little slow to one who is very slow. */
export const SLOW_HANDS = [
  [0.5, 0.3],
  [0.8, 0.4],
  [1.1, 0.5],
  [1.6, 0.6],
] as const;

// ---------------------------------------------------------------------------
// Any of the six, through the hub
// ---------------------------------------------------------------------------

/** What a child who can do it does next in any of the airfield's games: the hands that fly her, or a tap on a hold or a plane. Null while there is nothing to do, and in every other game. */
export function airfieldMove(game: ActivityGame): { hands: PlaneInput } | { tap: number } | null {
  switch (game.id) {
    case "zooming":
      return { hands: ace(game.state) ?? NOTHING };
    case "drawing":
      return { hands: pointAt(game.state.plane, drawingTo(game.state)) };
    case "posting": {
      const mark = postMark(game.state);
      const right = mark.lands !== null && game.state.wanted.includes(mark.lands);
      return { hands: { ...pointAt(game.state.plane, postTo(game.state)), hop: game.state.phase === "play" && right && game.state.falling === null } };
    }
    case "spotting":
      return { hands: { ...pointAt(game.state.plane, photoTo(game.state)), hop: game.state.phase === "play" && inFrame(game.state)?.id === askedFor(game.state)?.thing && game.state.shutter === null } };
    case "landing":
      return game.state.phase === "play" ? { tap: rightPlane(game.state) } : null;
    case "balancing": {
      const help = levelHelp({ ...game.state, lit: true });
      return help && { tap: help.hold };
    }
    default:
      return null;
  }
}

/** What a child does who has it wrong: flies through a number that does not come next, lets a parcel down over another lawn, takes a photo of something else, calls another plane or uses another hold. Null while there is nothing to do, and in every other game. */
export function airfieldOther(game: ActivityGame): { hands: PlaneInput } | { tap: number } | null {
  switch (game.id) {
    case "drawing": {
      const strange = game.state.puffs.find((puff) => puff.step === null);
      return strange ? { hands: pointAt(game.state.plane, strange) } : null;
    }
    case "posting": {
      const { plane, wanted, falling } = game.state;
      const far = ({ middle }: (typeof CONTINENTS)[number]) => Math.hypot(middle.x - plane.x, middle.z - plane.z);
      const other = CONTINENTS.filter(({ id }) => !wanted.includes(id)).reduce((a, b) => (far(b) < far(a) ? b : a));
      const { lands } = postMark(game.state);
      return { hands: { ...pointAt(plane, other.middle), hop: game.state.phase === "play" && lands !== null && !wanted.includes(lands) && falling === null } };
    }
    case "spotting": {
      const wanted = askedFor(game.state)?.thing;
      const other = game.state.photos.find(({ thing }) => thing !== wanted);
      const seen = inFrame(game.state)?.id;
      return other ? { hands: { ...pointAt(game.state.plane, photoThing(other.thing)), hop: game.state.phase === "play" && seen !== undefined && seen !== wanted && game.state.shutter === null } } : null;
    }
    case "landing": {
      const right = rightPlane(game.state);
      const other = game.state.planes.findIndex((plane, place) => place !== right && !plane.landed);
      return game.state.phase === "play" && other >= 0 ? { tap: other } : null;
    }
    case "balancing": {
      const help = levelHelp({ ...game.state, lit: true });
      return help && { tap: (help.hold + 1) % 4 };
    }
    default:
      return null;
  }
}

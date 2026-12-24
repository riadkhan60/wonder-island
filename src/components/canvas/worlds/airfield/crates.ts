/**
 * Level Load as it is seen. The rules say which hold every crate belongs in;
 * here each hops there from where it was, out in front of the big cargo plane
 * and in again. She tips with whatever is in her by now, and sways a little
 * before she comes to rest. And what a finger that lands on her is meant for.
 * Nothing here knows about React.
 */
import { clamp, expDamp, lerp, smoothstep } from "@/game/core/math";
import { holdStep, levelHelp, type LevelLoadState, LOADING, type PlaneEnd, tipOf } from "@/game/logic/levelLoad";
import { CARGO_PLANE } from "@/game/world/airfield/layout";
import type { Point3 } from "@/game/world/types";
import { CRATE, FREIGHTER, holdSpot, type Loader, tiltFor, TILT } from "./cargo";

// ---------------------------------------------------------------------------
// Where the crates belong
// ---------------------------------------------------------------------------

/** Where a crate belongs: in the hold so many steps from her middle, on so many others; or on the ground at Milo's end, as the so-manyeth from her middle. */
export interface CrateSpot {
  on: "plane" | "ground";
  end: PlaneEnd;
  step: number;
  level: number;
}

const OTHER: Readonly<Record<PlaneEnd, PlaneEnd>> = { nose: "tail", tail: "nose" };

/** Crates in the holds at those steps: the second of two at one step stands on the first. */
const stowed = (end: PlaneEnd, steps: readonly number[]): CrateSpot[] => steps.map((step, i) => ({ on: "plane", end, step, level: steps.slice(0, i).filter((other) => other === step).length }));

/** Where every crate of a load belongs, Rufus's first. */
export function crateSpots({ side, theirs, ours, crates }: Pick<LevelLoadState, "side" | "theirs" | "ours" | "crates">): { whose: Loader; spot: CrateSpot }[] {
  return [
    ...stowed(OTHER[side], theirs).map((spot) => ({ whose: "rufus" as const, spot })),
    ...stowed(side, ours).map((spot) => ({ whose: "milo" as const, spot })),
    ...Array.from({ length: Math.max(0, crates - ours.length) }, (_, step) => ({ whose: "milo" as const, spot: { on: "ground" as const, end: side, step, level: 0 } })),
  ];
}

/** What is in her while nobody loads her: as many steps at one end as at the other, so that she stands level. */
export const RESTING: ReturnType<typeof crateSpots> = [
  ...stowed("nose", [2, 3]).map((spot) => ({ whose: "rufus" as const, spot })),
  ...stowed("tail", [1, 4]).map((spot) => ({ whose: "milo" as const, spot })),
];

// ---------------------------------------------------------------------------
// Her frame, and how she sways
// ---------------------------------------------------------------------------

const [ACROSS, ALONG] = [Math.cos(CARGO_PLANE.yaw), Math.sin(CARGO_PLANE.yaw)];

/** Where a point of her is in the world, with her turned that far about the bar she rests on. */
export function inWorld({ x, y, z }: Point3, tilt: number): Point3 {
  const [c, s, up] = [Math.cos(tilt), Math.sin(tilt), y - FREIGHTER.foot];
  const ahead = up * s + z * c;
  return { x: CARGO_PLANE.x + x * ACROSS + ahead * ALONG, y: CARGO_PLANE.y + FREIGHTER.foot + up * c - z * s, z: CARGO_PLANE.z - x * ALONG + ahead * ACROSS };
}

/** The same the other way round: where a point of the world is in her. */
export function inHer(point: Point3, tilt: number): Point3 {
  const [dx, dz, up] = [point.x - CARGO_PLANE.x, point.z - CARGO_PLANE.z, point.y - CARGO_PLANE.y - FREIGHTER.foot];
  const [c, s, ahead] = [Math.cos(tilt), Math.sin(tilt), dx * ALONG + dz * ACROSS];
  return { x: dx * ACROSS - dz * ALONG, y: FREIGHTER.foot + up * c + ahead * s, z: ahead * c - up * s };
}

/** How quickly she tips, and how soon she is done swaying: at 1 she would not sway at all. */
const SWAY = { quick: 4.2, soft: 0.6 } as const;
/** She sways this far at the most, and touches nothing. */
export const SWAY_MOST = TILT.most * 1.22;

/**
 * Lets her tip on for `dt` seconds towards where she would come to rest, as
 * something heavy does that rests on its middle: a little too far, and back.
 * It is worked out exactly, so it is the same at any number of frames a second.
 */
export function swayOn(sway: { angle: number; speed: number }, to: number, dt: number, calm = false): void {
  const { quick } = SWAY;
  const soft = calm ? 1 : SWAY.soft;
  const [off, slow] = [sway.angle - to, quick * soft];
  const left = Math.exp(-slow * dt);
  const turns = quick * Math.sqrt(1 - soft * soft);
  // Without any swaying the wave is as good as a straight line.
  const [c, s] = calm ? [1, dt] : [Math.cos(turns * dt), Math.sin(turns * dt) / turns];
  const angle = to + left * (off * c + (sway.speed + slow * off) * s);
  const speed = left * (sway.speed * c - (slow * sway.speed + quick * quick * off) * s);
  sway.angle = clamp(angle, -SWAY_MOST, SWAY_MOST);
  sway.speed = sway.angle === angle ? speed : 0;
}

// ---------------------------------------------------------------------------
// The crates on their way
// ---------------------------------------------------------------------------

/** Where the crates wait on the ground: how far from her middle to either end the first of them is, how far the next one is from it, and how far before her they are. */
const WAIT = { first: 3.3, apart: 1.1, before: 3.4 } as const;

/** The middle of a crate that is where it belongs, with her tipped that far. */
export function spotPoint({ on, end, step, level }: CrateSpot, tilt: number): Point3 {
  if (on === "plane") return inWorld(holdSpot(end, step, level), tilt);
  const along = (end === "nose" ? 1 : -1) * (WAIT.first + step * WAIT.apart);
  return inWorld({ x: WAIT.before, y: CRATE.half, z: along }, 0);
}

/** A crate anywhere, and how far it is turned with her. */
type Turned = Point3 & { tilt: number };

/** How far before her the crates pass, clear of her side and behind Milo and those that wait. */
const LANE = CARGO_PLANE.z + 2.4;
/** The parts of a hop: by when a crate is out in front of her, and when it starts to go in again. */
const OUT = 0.35;
const IN = 0.65;
/** How high it goes on its way. */
const ARCH = { short: 0.5, long: 1 } as const;

/** Whether some of a crate there is still within her side. */
const within = (z: number): boolean => z - CRATE.half < CARGO_PLANE.z + FREIGHTER.halfWide + 0.02;

/** Where a crate is on its hop from one place, or from anywhere in the air, to another, and how far it is turned with her. Within her it only slides: it goes up, down and along her where it is clear of her. */
export function hopAt(from: CrateSpot | Turned, to: CrateSpot, share: number, tilt: number): Turned {
  const a: Turned = "on" in from ? { ...spotPoint(from, tilt), tilt: from.on === "plane" ? tilt : 0 } : from;
  const b: Turned = { ...spotPoint(to, tilt), tilt: to.on === "plane" ? tilt : 0 };
  const [out, into] = [within(a.z), within(b.z)];
  const [begin, end] = [out ? 0.23 : 0, into ? 0.77 : 1];
  const rising = clamp((share - begin) / (end - begin), 0, 1);
  const arch = 4 * rising * (1 - rising) * (out || into ? ARCH.short : ARCH.long);
  return {
    x: lerp(a.x, b.x, smoothstep(out ? 0.28 : 0.12, into ? 0.72 : 0.88, share)),
    y: lerp(a.y, b.y, smoothstep(0, 1, rising)) + arch,
    z: lerp(lerp(a.z, LANE, smoothstep(0, OUT, share)), b.z, smoothstep(IN, 1, share)),
    tilt: lerp(a.tilt, b.tilt, smoothstep(OUT - 0.05, IN + 0.05, share)),
  };
}

/** How long a hop takes, how long after the one before it the next of several begins, how fast a crate grows when it is new and shrinks when it is no longer wanted, and how small it is gone. */
const HOP = { long: LOADING.hop, after: 0.1, grow: 11, leave: 16, gone: 0.03 } as const;
/** A crate that hops out weighs nothing any more from here on, and one that hops in weighs something from there. */
const WEIGHS = { until: 0.2, from: 0.8 } as const;

/** A crate as it is drawn: the middle of it, how far it is turned with her, and how big. */
export interface ShownCrate extends Turned {
  whose: Loader;
  size: number;
  spot: CrateSpot;
  from: CrateSpot | Turned;
  /** How much of its hop is done, from 0 to 1; less than 0 while it waits for its turn. */
  share: number;
  leaving: boolean;
}

const same = (a: CrateSpot, b: CrateSpot): boolean => a.on === b.on && a.end === b.end && a.step === b.step && a.level === b.level;

/** How many steps a crate there counts for, as the rules have it: more than nothing towards her tail. */
const weight = ({ on, end, step }: CrateSpot): number => (on === "ground" ? 0 : end === "tail" ? step : -step);

/** The load that is on, as it is drawn just now. */
export class LoadShown {
  readonly crates: ShownCrate[] = [];
  private readonly sway = { angle: 0, speed: 0 };
  private dealt: LevelLoadState | null = null;

  /** How far she is tipped, as a turn about her x. */
  get angle(): number {
    return this.sway.angle;
  }

  /** Moves everything on by a frame. `calm` is for whoever has asked for less to move: she tips without swaying. */
  show(state: LevelLoadState, dt: number, calm = false): void {
    if (state !== this.dealt) this.deal(state);
    for (let i = this.crates.length - 1; i >= 0; i--) {
      const crate = this.crates[i];
      crate.share = Math.min(1, crate.share + dt / HOP.long);
      crate.size = expDamp(crate.size, crate.leaving ? 0 : 1, crate.leaving ? HOP.leave : HOP.grow, dt);
      if (crate.leaving && crate.size < HOP.gone) this.crates.splice(i, 1);
    }
    swayOn(this.sway, tiltFor(this.tip()), dt, calm);
    for (const crate of this.crates) Object.assign(crate, hopAt(crate.from, crate.spot, Math.max(0, crate.share), this.angle));
  }

  /** How far she would tip with what is in her just now. */
  private tip(): number {
    return this.crates.reduce((all, { from, spot, share, leaving }) => {
      if (leaving) return all;
      if (share >= WEIGHS.from) return all + weight(spot);
      return share < WEIGHS.until && "on" in from ? all + weight(from) : all;
    }, 0);
  }

  /** Tells every crate where it belongs now. Whichever is there already stays, the others go where something is wanted, new ones come and those too many go. */
  private deal(state: LevelLoadState): void {
    this.dealt = state;
    let moved = 0;
    for (const whose of ["rufus", "milo"] as const) {
      const spots = crateSpots(state).filter((due) => due.whose === whose).map(({ spot }) => spot);
      const mine = this.crates.filter((crate) => crate.whose === whose && !crate.leaving);
      const wanted = spots.filter((spot) => !mine.some((crate) => same(crate.spot, spot)));
      for (const crate of mine.filter(({ spot }) => !spots.some((due) => same(due, spot)))) {
        const spot = wanted.shift();
        if (!spot) {
          crate.leaving = true;
          continue;
        }
        crate.from = crate.share >= 1 ? crate.spot : { x: crate.x, y: crate.y, z: crate.z, tilt: crate.tilt };
        crate.spot = spot;
        crate.share = -(moved++ * HOP.after) / HOP.long;
      }
      for (const spot of wanted) this.crates.push({ whose, spot, from: spot, share: 1, size: 0, leaving: false, x: 0, y: 0, z: 0, tilt: 0 });
    }
  }
}

// ---------------------------------------------------------------------------
// What a finger on her is meant for, and what is shown of it
// ---------------------------------------------------------------------------

/** What counts as a tap on a hold: from nearer her middle than this it is for none, and so far beyond the last it is for that one, from a little below her to a little above her back. */
const TAP = { least: 0.5, beyond: 1.2, below: 0.45, above: 0.35 } as const;

/** Which of the four holds at Milo's end a spot on her side is in, counted from the left; -1 for a spot in none of them. */
export function holdAt(state: LevelLoadState, point: Point3): number {
  const { y, z } = inHer(point, tiltFor(tipOf(state)));
  const along = state.side === "nose" ? z : -z;
  if (y < FREIGHTER.foot - TAP.below || y > FREIGHTER.top + TAP.above) return -1;
  if (along < TAP.least || along > LOADING.steps * FREIGHTER.step + TAP.beyond) return -1;
  const step = clamp(Math.round(along / FREIGHTER.step), 1, LOADING.steps);
  // Steps and holds are counted from opposite ends at her nose, and from the same at her tail.
  return state.side === "nose" ? LOADING.steps - step : step - 1;
}

/** A hold, by the end of her it is at and its step. */
export type Hold = Pick<CrateSpot, "end" | "step">;

/** The holds that have a frame round them: the one the arrow keys have picked out, for whoever plays with those, and the one that is lit up to help. */
export function holdMarks(state: LevelLoadState, keys: boolean): { pick: Hold | null; lit: Hold | null } {
  const hold = (at: number): Hold => ({ end: state.side, step: holdStep(state, at) });
  const help = levelHelp(state);
  return { pick: keys && state.phase === "play" ? hold(state.pick) : null, lit: help && hold(help.hold) };
}

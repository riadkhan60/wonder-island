/**
 * Driving about between the games, in the worlds that have something to
 * drive: Milo's kart in Turbo Canyon, and the digger in Builder's Town.
 *
 * The kart waits in its bay beside the garage, and the digger in its bay by
 * its shed. Standing by one he can hop in, and then it is the child's to
 * drive wherever they like, with the same pedals and wheel as in the games,
 * the kart at its full pace and the digger in its own slower gear. Hopping out is
 * allowed at any moment: the kart is pulled up first, however fast it was
 * going, and then Milo is set down on his feet beside it. The kart stays
 * where it stopped until he comes back for it.
 *
 * Nothing here can trap anyone. A parked kart never rolls away; a kart whose
 * driver is busy with something else (a friend's words, a card on the screen)
 * pulls up by itself; and Milo is never set down inside anything, in deep
 * water, or out of reach of his kart.
 */
import type { FlightHome } from "./freePlane";
import type { FreeScoop } from "./freeScoop";
import type { HoverEvent } from "./hover";
import type { Engine, EngineEvent } from "./railEngine";
import { halting, parkedKart, stepKart, type Kart, type KartEvent, type KartInput, type KartWorld } from "./kart";
import type { PlaneEvent } from "./plane";
import type { PonyEvent, PonyMind } from "./pony";

/** How getting in and out goes, in metres. */
export const DRIVE = {
  /** Milo can hop in with his middle this near the middle of the kart, and no further than this above or below it. */
  reach: 3,
  tall: 3,
  /** He is set down this far from its middle: clear of its bumpers, and near enough to hop straight back in. */
  aside: 1.7,
  /** Where he is set down, nothing that stands there is nearer than this to his middle. */
  room: 0.5,
  /** Ground no more than this higher or lower than the kart's wheels is level with it. */
  level: 0.6,
} as const;

/** Parked with nobody in it; Milo driving it; or Milo getting out, with the kart being pulled up for him. */
export type DriveMode = "parked" | "driving" | "stopping";

export interface DriveState {
  kart: Kart;
  mode: DriveMode;
  /** The game clock when the kart was last moved on. */
  time: number;
  /** Set for the steam engine: where it is on the rails. Its `kart` is then only where that puts it on the ground. */
  engine?: Engine;
  /** Set while the steam engine is, or has just been, at the end of a line with Go held. */
  ended?: LineEnded;
  /** Set for the castle's pony: her gait, her leaps, and what she has been asked to jump. */
  pony?: PonyMind;
  /** Set for the digger while its arm is moving: a scoop between the games. */
  scoop?: FreeScoop;
  /** Set for the plane while she flies home by herself: Milo has jumped out of her in the air. */
  alone?: FlightHome;
}

/** The steam engine at the buffers: where that is, how long Go has been held there, and whether she is rolling back to the points by herself. */
export interface LineEnded {
  x: number;
  z: number;
  held: number;
  back: boolean;
}

export type DriveEvent =
  /** Milo has hopped in. */
  | { type: "in" }
  /** Milo has hopped out, and stands here. */
  | { type: "out"; x: number; y: number; z: number; yaw: number }
  /** Milo has jumped out in the middle of the air, from here and this fast, and floats down under his parachute. */
  | { type: "jump"; x: number; y: number; z: number; yaw: number; vx: number; vy: number; vz: number }
  /** Something happened to the kart, for the sound of it. */
  | { type: "kart"; event: KartEvent }
  /** The digger's arm: the bucket goes in, starts to tip and pours, here; or there is no room for it to come down. */
  | { type: "dig"; does: "scoop" | "tip" | "pour" | "tight"; x: number; z: number }
  /** Something happened to the steam engine, for the sound of it. */
  | { type: "engine"; event: EngineEvent }
  /** Something happened to the hover racer, for the sound of it. */
  | { type: "hover"; event: HoverEvent }
  /** Something happened to the pony, for the sound of it. */
  | { type: "pony"; event: PonyEvent }
  /** Something happened to the plane, for the sound of it. */
  | { type: "plane"; event: PlaneEvent };

/** The kart standing parked at a spot, waiting for Milo. */
export function waitingKart(spot: { x: number; z: number; yaw: number }, world: Pick<KartWorld, "support">, now: number): DriveState {
  return { kart: parkedKart(spot, world), mode: "parked", time: now };
}

/** A kart with Milo already at the wheel: the one a driving game has just left him in. */
export function drivenKart(kart: Kart, now: number): DriveState {
  return { kart, mode: "driving", time: now };
}

/** Whether Milo, on his feet at a place, is near enough to the parked kart to hop in: beside it, and not on something high over it. What is wider than a kart is reached from further off. */
export function nearKart(state: DriveState, milo: { x: number; y?: number; z: number }, reach: number = DRIVE.reach): boolean {
  if (state.mode !== "parked" || (state.alone && !state.alone.rests)) return false;
  if (milo.y !== undefined && Math.abs(milo.y - state.kart.y) > DRIVE.tall) return false;
  return Math.hypot(milo.x - state.kart.x, milo.z - state.kart.z) <= reach;
}

/**
 * Milo hops into the parked kart. Its clock starts at that moment: however
 * long it stood waiting, it pulls away from a standstill.
 */
export function hopIn(state: DriveState, now: number): { state: DriveState; events: DriveEvent[] } {
  if (state.mode !== "parked") return { state, events: [] };
  return { state: { ...state, mode: "driving", time: now, alone: undefined }, events: [{ type: "in" }] };
}

/** Whether a kart has come to rest on the ground. */
const atRest = (kart: Kart) => kart.speed === 0 && !kart.airborne;

/** The kart parked where it stands, and Milo on his feet beside it. */
function steppedOut(state: DriveState, world: KartWorld, events: DriveEvent[]): DriveState {
  events.push({ type: "out", ...setDownSpot(state.kart, world) });
  return { ...state, mode: "parked" };
}

/** The child asks to get out: at once from a kart that is standing, and otherwise as soon as it has been pulled up. */
export function hopOut(state: DriveState, world: KartWorld): { state: DriveState; events: DriveEvent[] } {
  if (state.mode !== "driving") return { state, events: [] };
  if (!atRest(state.kart)) return { state: { ...state, mode: "stopping" }, events: [] };
  const events: DriveEvent[] = [];
  return { state: steppedOut(state, world, events), events };
}

/**
 * Moves the kart on to `now`. `input` is the child's pedals and wheel, or
 * null while their hands are busy with something else, when the kart pulls
 * up by itself. `gear` is the share of the go pedal that reaches the wheels:
 * all of it in the kart, less in a slower machine, which so goes no faster
 * than that share of the kart's top speed. However long the game was away,
 * the kart makes up no more than a moment of it (that is a rule of the
 * kart's own); and if the clock has been put back, the kart simply carries
 * on from the new time.
 */
export function tickDrive(state: DriveState, now: number, input: KartInput | null, world: KartWorld, gear = 1): { state: DriveState; events: DriveEvent[] } {
  const dt = now - state.time;
  // A parked kart stands where it is: it is not moved on at all, so it cannot creep.
  if (state.mode === "parked" || dt <= 0) return { state: { ...state, time: now }, events: [] };
  const hand = state.mode === "driving" && input ? geared(input, gear) : halting(state.kart);
  const moved = stepKart(state.kart, hand, dt, world, state.mode === "driving");
  const events: DriveEvent[] = moved.events.map((event) => ({ type: "kart", event }));
  const on: DriveState = { ...state, kart: moved.kart, time: now };
  if (state.mode === "stopping" && atRest(moved.kart)) return { state: steppedOut(on, world, events), events };
  return { state: on, events };
}

/** The child's pedals and wheel, with only `gear` of the go pedal passed on. */
function geared(input: KartInput, gear: number): KartInput {
  return gear === 1 ? input : { ...input, throttle: input.throttle * gear };
}

/**
 * The ways out of a kart, best first, each as so far ahead of it and so far
 * to its right: out of the driver's side, out of the other side, then behind
 * it to either side and straight behind, and last of all in front.
 */
const WAYS_OUT: readonly (readonly [ahead: number, right: number])[] = [
  [0, -1],
  [0, 1],
  [-1, -1],
  [-1, 1],
  [-1, 0],
  [1, -1],
  [1, 1],
  [1, 0],
];

/** How many times `DRIVE.aside` from the kart a place for him is looked for: beside it, and then a little further off. */
const HOW_FAR = [1, 1.3, 1.6] as const;

/**
 * Where Milo stands once he is out of a kart, and which way he faces: the
 * first of the ways out that is free, and dry and level with the kart if any
 * is; failing that, dry, even up a bank from a kart pulled up in the
 * shallows; failing that, anywhere free; and if there is nowhere at all,
 * the kart's own place.
 */
export function setDownSpot(kart: Pick<Kart, "x" | "y" | "z" | "yaw">, world: KartWorld): { x: number; y: number; z: number; yaw: number } {
  const sin = Math.sin(kart.yaw);
  const cos = Math.cos(kart.yaw);
  const free = (x: number, z: number) =>
    world.ground(x, z) >= world.deepWater && world.obstacles.every((thing) => Math.hypot(thing.x - x, thing.z - z) >= thing.reach + DRIVE.room);
  const dry = (x: number, z: number) => world.surface(x, z) !== "water";
  const level = (x: number, z: number) => Math.abs(world.support(x, z) - kart.y) <= DRIVE.level;
  const passes = [(x: number, z: number) => dry(x, z) && level(x, z), dry, () => true];
  for (const fits of passes) {
    for (const times of HOW_FAR) {
      for (const [ahead, right] of WAYS_OUT) {
        const far = (DRIVE.aside * times) / Math.hypot(ahead, right);
        // The right of the way a kart points is (-cos, sin).
        const x = kart.x + (sin * ahead - cos * right) * far;
        const z = kart.z + (cos * ahead + sin * right) * far;
        if (free(x, z) && fits(x, z)) return { x, y: world.support(x, z), z, yaw: kart.yaw };
      }
    }
  }
  return { x: kart.x, y: kart.y, z: kart.z, yaw: kart.yaw };
}

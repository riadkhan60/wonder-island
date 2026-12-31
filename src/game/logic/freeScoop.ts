/**
 * The digger's arm between the games in Builder's Town: one press of Scoop is
 * one whole scoop. The bucket goes down, comes up full, tips the earth out
 * again and is folded up. Nothing is counted and there is nothing to aim at;
 * the ground is as it was afterwards. It moves just as it does in Digger Dig
 * (`diggerDig.ts`), and the digger stands still for it, as it does there.
 *
 * The bucket never comes down on anybody or anything: the arm swings round to
 * the nearest free place first, and where there is none it stays folded up.
 */
import { DIGGING } from "./diggerDig";
import { hopOut, tickDrive, type DriveEvent, type DriveState } from "./freeDrive";
import { clearOf, type KartInput, type KartWorld } from "./kart";

/** Where the middle of somebody small is. */
type Spot = Readonly<{ x: number; z: number }>;

export interface DiggerInput extends KartInput {
  /** Scoop has just been pressed; and the little ones, where they are at that moment. */
  scoop?: boolean;
  near?: readonly Spot[];
}

export interface FreeScoop {
  bucket: "scooping" | "tipping";
  /** Seconds until the bucket has done that. */
  busy: number;
  /** How far the house is turned on the tracks for it. */
  slew: number;
}

export const FREE_SCOOP = {
  /** Seconds in which the house turns to a free place before the arm goes down, where straight ahead is not free. */
  turn: 0.6,
  /** Where the arm and the bucket pass on their way down, in metres ahead of the digger's middle, and the room they need there. */
  passes: [1.3, 2, 2.7],
  room: 0.4,
  /** How far a little one reaches from its middle. */
  little: 0.35,
  /** Ground no more than this higher or lower than the tracks is ground that the bucket reaches. */
  level: 0.5,
  /** The ways it looks for a free place, nearest to straight ahead first. */
  ways: [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.4, -2.4],
} as const;

/** The longest pause that is made up for, as the wheels' own rule has it. */
const MAX_GAP = 0.1;

const NOBODY: readonly Spot[] = [];

/** How far the house has to turn for the bucket to come down where nothing and nobody is; null where there is no such place. */
export function digSpot(kart: { x: number; z: number; yaw: number }, world: KartWorld, y: number, near = NOBODY): number | null {
  const wide = FREE_SCOOP.room + FREE_SCOOP.little;
  const free = (slew: number) =>
    FREE_SCOOP.passes.every((out) => {
      const x = kart.x + Math.sin(kart.yaw + slew) * out;
      const z = kart.z + Math.cos(kart.yaw + slew) * out;
      return clearOf(world.obstacles, x, z, FREE_SCOOP.room) && near.every((one) => Math.hypot(one.x - x, one.z - z) > wide) && Math.abs(world.support(x, z) - y) < FREE_SCOOP.level;
    });
  return FREE_SCOOP.ways.find(free) ?? null;
}

/** The arm moved on, or set moving by a press. */
function armMoved({ scoop, kart, mode }: DriveState, dt: number, input: DiggerInput | null, world: KartWorld, events: DriveEvent[]): FreeScoop | undefined {
  if (!scoop) {
    if (!input?.scoop || mode !== "driving" || kart.airborne) return undefined;
    const slew = digSpot(kart, world, kart.y, input.near);
    events.push({ type: "dig", does: slew === null ? "tight" : "scoop", x: kart.x, z: kart.z });
    return slew === null ? undefined : { bucket: "scooping", busy: DIGGING.scoopTime + (slew === 0 ? 0 : FREE_SCOOP.turn), slew };
  }
  const busy = scoop.busy - dt;
  const heading = kart.yaw + scoop.slew;
  const [x, z] = [kart.x + Math.sin(heading) * 2.2, kart.z + Math.cos(heading) * 2.2];
  if (scoop.bucket === "scooping") {
    if (busy > 0) return { ...scoop, busy };
    events.push({ type: "dig", does: "tip", x, z });
    return { ...scoop, bucket: "tipping", busy: DIGGING.tipTime };
  }
  const poured = DIGGING.tipTime * (1 - DIGGING.pour);
  if (scoop.busy > poured && busy <= poured) events.push({ type: "dig", does: "pour", x, z });
  return busy > 0 ? { ...scoop, busy } : undefined;
}

/** Moves the digger on to `now`: its wheels as a kart's, and its arm. */
export function tickDigger(state: DriveState, now: number, input: DiggerInput | null, world: KartWorld, gear: number): { state: DriveState; events: DriveEvent[] } {
  const dt = Math.min(MAX_GAP, now - state.time);
  if (state.mode === "parked" || dt <= 0) return tickDrive(state, now, input, world, gear);
  const events: DriveEvent[] = [];
  const scoop = armMoved(state, dt, input, world, events);
  if (!scoop) {
    const moved = tickDrive(state.scoop ? { ...state, scoop: undefined } : state, now, input, world, gear);
    return { state: moved.state, events: [...events, ...moved.events] };
  }
  // While the arm moves the digger stands, and nobody gets out from under it.
  const moved = tickDrive({ ...state, mode: "driving" }, now, null, world, gear);
  return { state: { ...moved.state, mode: state.mode, scoop }, events: [...events, ...moved.events] };
}

/** The child asks to get out: at once, or as soon as the digger stands and its arm is folded up. */
export function leaveDigger(state: DriveState, world: KartWorld): { state: DriveState; events: DriveEvent[] } {
  if (state.mode === "driving" && state.scoop) return { state: { ...state, mode: "stopping" }, events: [] };
  return hopOut(state, world);
}

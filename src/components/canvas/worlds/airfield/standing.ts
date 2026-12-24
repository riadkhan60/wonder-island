/**
 * The two games of Skylark Airfield that Milo plays standing up, Level Load
 * and High and Low: where he stands meanwhile, and what the camera looks at.
 * Nothing here knows about React.
 */
import { dampAngle, lerp, smoothstep } from "@/game/core/math";
import type { ActivityGame } from "@/game/logic/activities";
import { planeUp } from "@/game/logic/highLow";
import type { PlaneEnd } from "@/game/logic/levelLoad";
import type { CarryRuntime, ShotRuntime, WaitRuntime } from "@/game/state/runtime";
import { CARGO_PLANE, MAST, supportHeight } from "@/game/world/airfield/layout";
import { WAITING_SKY } from "@/game/world/airfield/sites";
import type { Point3 } from "@/game/world/types";
import { carryInCabin } from "../peaks/carry";
import { boxOf, type Look, roomOn, type Screen, screenOf, shotInto } from "../funfair/rooms";
import { MAST_BOARD } from "./mast";
import { CARD } from "./waiting";

export type StandingGame = Extract<ActivityGame, { id: "balancing" }> | Extract<ActivityGame, { id: "landing" }>;
export const isStanding = (game: ActivityGame): game is StandingGame => game.id === "balancing" || game.id === "landing";

/** A place to stand at, and the way he looks there. */
export type Stand = Point3 & { yaw: number };

/** Where Milo loads the cargo plane from: so far from her middle towards his own end, and so far before her; and how far he is turned to that end. */
const LOADER = { along: 2, before: 3.6, turned: 0.45 } as const;

const loaderAt = (end: PlaneEnd): Stand => {
  const way = end === "nose" ? -1 : 1;
  const [x, z] = [CARGO_PLANE.x + way * LOADER.along, CARGO_PLANE.z + LOADER.before];
  return { x, y: supportHeight(x, z), z, yaw: Math.PI - way * LOADER.turned };
};

/** Where Milo watches the planes from that wait to land: beside the foot of the mast, from where he looks up at them. */
const CALLER = { x: MAST.x + 1, z: WAITING_SKY.z + 3.6 } as const;
const calling: Stand = { ...CALLER, y: supportHeight(CALLER.x, CALLER.z), yaw: Math.PI - 0.55 };

/** Where Milo stands just now. */
export const standFor = (game: StandingGame): Stand => (game.id === "landing" ? calling : loaderAt(game.state.side));

/** Where the little gliders wait who come along with him: beside the cargo plane at Rufus's end, so far from the middle on, a little nearer to the camera than he; or on the grass before the planes that land, from so far along the row on. */
const WATCHING = { along: 1.4, before: 3.9 } as const;
const LOOKING_UP = { x: WAITING_SKY.from + 3.6, z: WAITING_SKY.z + 4.6 } as const;

/** Where those who come along wait while he plays: a row of their own, clear of everything that is moved about. */
export function waitFor(game: StandingGame): WaitRuntime {
  if (game.id === "landing") return { ...LOOKING_UP, y: supportHeight(LOOKING_UP.x, LOOKING_UP.z), row: { x: 1, z: 0 } };
  const way = game.state.side === "nose" ? 1 : -1;
  const [x, z] = [CARGO_PLANE.x + way * WATCHING.along, CARGO_PLANE.z + WATCHING.before];
  return { x, y: supportHeight(x, z), z, row: { x: way, z: 0 } };
}

/** How long he is on his way from one end of the cargo plane to the other, how many hops that is, and how high he goes. */
const WAY = { long: 0.95, hops: 2, high: 0.42, turns: 14 } as const;

/** Milo at his place, and on his way when that is somewhere else all of a sudden. */
export class MiloStands {
  readonly at: Stand = { x: 0, y: 0, z: 0, yaw: 0 };
  private from: Stand | null = null;
  private to: Stand | null = null;
  private share = 1;

  /** Moves him on by a frame to where he belongs. The first time he is there at once. */
  go(to: Stand, dt: number): void {
    if (!this.to) Object.assign(this.at, to);
    else if (to.x !== this.to.x || to.z !== this.to.z) {
      this.from = { ...this.at };
      this.share = 0;
    }
    this.to = to;
    const { from, at } = this;
    if (!from || this.share >= 1) {
      at.yaw = dampAngle(at.yaw, to.yaw, WAY.turns, dt);
      return;
    }
    this.share = Math.min(1, this.share + dt / WAY.long);
    const done = smoothstep(0, 1, this.share);
    at.x = lerp(from.x, to.x, done);
    at.z = lerp(from.z, to.z, done);
    at.y = lerp(from.y, to.y, done) + Math.abs(Math.sin(done * WAY.hops * Math.PI)) * WAY.high;
    // On his way he looks where he goes, and turns to his work as he comes down.
    at.yaw = dampAngle(at.yaw, this.share < 0.85 ? Math.atan2(to.x - from.x, to.z - from.z) : to.yaw, WAY.turns, dt);
  }

  carry(out: CarryRuntime): CarryRuntime {
    const { x, y, z, yaw } = this.at;
    // In a plane over a map he may have been bigger.
    out.size = 1;
    return carryInCabin({ x, y, z, facing: yaw }, out);
  }
}

/** How much of the cargo plane is in the picture either way from her middle: up to the tips of her on a screen that is wide, and as far as the glass of her nose on one held upright. */
const SHOWN: Record<Screen, number> = { wide: 8.1, short: 8.1, tall: 7.45 };

/** How high a friend's plane is, from its wheels to the top of its tail. */
const PLANE_HIGH = 1.9;

/** What has to be seen of a game on a kind of screen: the corners of all it is played with, whatever its turn brings. */
export function sightOf(game: StandingGame, screen: Screen): Point3[] {
  if (game.id === "landing") {
    const [from, to] = [MAST.x - MAST_BOARD.halfWide, WAITING_SKY.to + CARD.halfWide];
    return [
      // The numbers of the mast, and every plane from the thousand down to the grass.
      ...boxOf({ west: from, east: to, low: MAST.y, high: MAST.y + planeUp(1000) + CARD.halfHigh + CARD.gap + PLANE_HIGH, north: MAST.z, south: MAST.z }),
      // The wheels of those that have landed, and Milo.
      { x: WAITING_SKY.from, y: MAST.y - 0.05, z: MAST.z + 1.2 },
      { x: to, y: MAST.y - 0.05, z: MAST.z + 1.2 },
      { x: calling.x - 0.5, y: calling.y - 0.05, z: calling.z },
    ];
  }
  const { x, y, z } = CARGO_PLANE;
  const half = SHOWN[screen];
  return [
    // Her holds, and her engines over them, tipped either way.
    ...boxOf({ west: x - half, east: x + half, low: y + 1.1, high: y + 5.05, north: z - 0.5, south: z + 1.4 }),
    // The ground that Milo and his crates stand on.
    ...boxOf({ west: x - 4.9, east: x + 4.9, low: y - 0.05, high: y + 1.4, north: z + LOADER.before, south: z + LOADER.before + 0.4 }),
  ];
}

/** How far down the camera looks at each, how near it may come, and which part of the screen it is shown in: the long cargo plane right across it, and the high sky beside the cards and buttons. */
const LOOKS = { balancing: { pitch: 0.09, nearest: 9, kind: "across" }, landing: { pitch: 0.03, nearest: 9, kind: "beside" } } as const;

/** The look of a game on a screen, which is so many pixels high. */
export function lookOf(game: StandingGame, screen: Screen, height: number): Look {
  const { pitch, nearest, kind } = LOOKS[game.id];
  return { pitch, nearest, room: roomOn(kind, screen, height, 1) };
}

/** The shot of a game, on a screen that is so many pixels wide and high. */
export function standShot(game: StandingGame, width: number, height: number, out: ShotRuntime): ShotRuntime {
  const screen = screenOf(width, height);
  return shotInto(sightOf(game, screen), lookOf(game, screen, height), width / height, out);
}

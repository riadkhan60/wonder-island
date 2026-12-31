/**
 * How the hover racers are drawn as they go: floating over what is under them,
 * leaning into their bends, nose up in a hop; how Milo sits in his; where the
 * camera flies behind him; and the light and the key that go with every racer.
 * All of it is worked out from what the rules say, with the measures the racer
 * is modelled with, so that he always sits exactly in his seat.
 */
import * as THREE from "three";
import { angleDelta, clamp, expDamp, lerp, smoothstep } from "@/game/core/math";
import { once } from "@/game/core/once";
import { CITY_AIR, CITY_CUP } from "@/game/logic/cityDriving";
import { HOVER, type Hover, type HoverWorld } from "@/game/logic/hover";
import { HOVER_RACERS } from "@/game/logic/hoverCup";
import type { CarryRuntime, ShotRuntime } from "@/game/state/runtime";
import { roadSpot } from "@/game/world/city/circuit";
import { WORLD } from "@/game/world/city/config";
import { terrainHeight } from "@/game/world/city/terrain";
import type { Point3 } from "@/game/world/types";
import { CHASE_SHOT, chaseShot } from "../canyon/drive";
import { seatOn, type Place } from "../peaks/rides";
import { newShot } from "../peaks/shots";
import { fitShot } from "../town/playKit";
import { RACER_HANDS, RACER_SEAT } from "./racers";

/** How far a racer leans, in radians: going flat out with the wheel hard over, for every metre a second it slides, and at the most; and how far its nose goes up or down, for every metre a second it rises, and at the most. */
export const LEAN = { bend: 0.17, slide: 0.035, most: 0.3, rise: 0.045, tip: 0.35 } as const;

/** How it bobs on its cushion of air: how far, and how quickly. Each racer is a little out of step with the next. */
const BOB = { far: 0.028, every: 2.3, step: 1.7 } as const;

/** How far before and behind its middle the ground under it is felt for, to lie along a slope. */
const FEEL = 0.8;

/** How it crouches for a hop that it keeps for an edge ahead: how far down on its air, and how quickly. */
const CROUCH = { down: 0.16, quick: 16 } as const;

/** How far it is down in its crouch `dt` seconds on, from 0 to 1: it ducks within a moment of the press, and is up again as it hops. */
export const crouching = (was: number, waits: boolean, dt: number): number => expDamp(was, waits ? 1 : 0, CROUCH.quick, dt);

/** Where a racer is drawn, `which` of them all it is, and how far down in its crouch. */
export function racerPlace(hover: Hover, now: number, which: number, world: Pick<HoverWorld, "floor">, out: Place, crouch = 0): Place {
  const { x, y, z, yaw, speed, steer, drift, lift, airborne } = hover;
  const way = clamp(speed / HOVER.top, -0.4, 1);
  out.x = x;
  out.y = y + HOVER.float + Math.sin(now * BOB.every + which * BOB.step) * BOB.far - crouch * CROUCH.down;
  out.z = z;
  out.yaw = yaw;
  // Above nothing is right side down, and nose down.
  out.roll = clamp(steer * way * LEAN.bend - drift * LEAN.slide, -LEAN.most, LEAN.most);
  if (airborne) out.pitch = clamp(-lift * LEAN.rise, -LEAN.tip, LEAN.tip);
  else {
    const [sin, cos] = [Math.sin(yaw) * FEEL, Math.cos(yaw) * FEEL];
    out.pitch = clamp(Math.atan2(world.floor(x - sin, z - cos, y) - world.floor(x + sin, z + cos, y), FEEL * 2), -LEAN.tip, LEAN.tip);
  }
  return out;
}

/** Milo at the wheel, wherever his racer is drawn: on its seat, a paw on each grip, leaning with the wheel. */
export function carryInRacer(place: Place, racer: Pick<Hover, "steer" | "speed">, out: CarryRuntime): CarryRuntime {
  Object.assign(out, seatOn(place, [0, RACER_SEAT.y, RACER_SEAT.z]));
  out.pose = "sit";
  out.steer = racer.steer;
  out.speed = racer.speed;
  for (const [i, side] of [-1, 1].entries()) {
    out.grips[i][0] = side * RACER_HANDS[0];
    out.grips[i][1] = RACER_HANDS[1] - RACER_SEAT.y;
    out.grips[i][2] = RACER_HANDS[2] - RACER_SEAT.z;
  }
  return out;
}

/** The camera behind the racer: further back and looking further on than behind a kart, for it goes faster and is set up earlier for its bends. */
export const HOVER_SHOT: { readonly [key in keyof typeof CHASE_SHOT]: number } = { ...CHASE_SHOT, back: 6.4, up: 3, ahead: 6, lookUp: 0.75, clear: 1.6 };

/** What the camera keeps clear of: the ground or the water under it, and every wall. Lamps, masts, bushes and trees are no wider than this, and melt away before it. */
const SLIM = 1.15;
const walls = once(() => CITY_AIR.obstacles.filter((thing) => thing.reach > SLIM));
const ROUND_ABOUT = {
  ground: (x: number, z: number) => Math.max(CITY_AIR.ground(x, z), WORLD.seaLevel),
  get obstacles() {
    return walls();
  },
};

/** Where the camera is, behind a racer and looking the way `heading` says, going at `fast` of its top speed. */
export const racerShot = (racer: Pick<Hover, "x" | "y" | "z">, heading: number, out: ShotRuntime, fast = 0): ShotRuntime => chaseShot(racer, heading, ROUND_ABOUT, out, HOVER_SHOT, fast);

/**
 * Once Milo is home the camera leaves its place behind him after so long, and
 * swings round to the front in so long, by the right-hand side of the road,
 * where nothing stands: from there every face is seen, with the finish behind.
 * It looks straight back along the road and down so far, so that nobody stands
 * right behind another; and half way it is so much further out and higher up,
 * to go clear of those who wait at the side.
 */
export const CLOSING = { after: 1.2, lasts: 2.9, pitch: 0.42, wide: 1.6, over: 1.8, cut: 0.9 } as const;

/** What the closing view has to show of somebody in a racer: so far to every side of its middle, and so high over the road. */
const SEEN = { reach: 1, high: 2.3 } as const;
/** The bands of the screen it has to fit in, under the card and its words and over the buttons: on a wide screen, on a phone held sideways, and on one held upright. */
const CLOSING_BAND = { wide: { across: 0.8, top: 0.46, bottom: -0.56 }, short: { across: 0.8, top: 0.34, bottom: -0.6 }, tall: { across: 0.94, top: 0.3, bottom: -0.44 } } as const;
const FRONT = roadSpot(CITY_CUP.front.along, CITY_CUP.front.side);
const GATHERED: readonly Point3[] = [FRONT, ...CITY_CUP.home.slice(0, HOVER_RACERS.length + 1).map(({ along, side }) => roadSpot(along, side))].flatMap(({ x, z }) =>
  [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [0, SEEN.high].map((up) => ({ x: x + a * SEEN.reach, y: terrainHeight(x, z) + up, z: z + b * SEEN.reach })))),
);
const gathered = newShot();

/** The view once Milo is home, `since` seconds ago: from `behind`, where the camera chasing him is, round to the front of everybody. `calm` cuts there instead. */
export function closingShot(since: number, behind: ShotRuntime, aspect: number, high: number, calm: boolean, out: ShotRuntime): ShotRuntime {
  const band = CLOSING_BAND[aspect < 1 ? "tall" : high < 500 ? "short" : "wide"];
  fitShot(GATHERED, [], aspect, { yaw: FRONT.yaw + Math.PI, pitch: CLOSING.pitch, ...band }, gathered);
  const round = calm ? Number(since > CLOSING.cut) : smoothstep(CLOSING.after, CLOSING.after + CLOSING.lasts, since);
  // Both places as a way and a distance from where Milo is cheered, and so round him rather than over him.
  const [fromX, fromZ, toX, toZ] = [behind.x - FRONT.x, behind.z - FRONT.z, gathered.x - FRONT.x, gathered.z - FRONT.z];
  const from = Math.atan2(fromX, fromZ);
  const turn = (((Math.atan2(toX, toZ) - from) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const away = lerp(Math.hypot(fromX, fromZ), Math.hypot(toX, toZ), round) + Math.sin(round * Math.PI) * CLOSING.wide;
  const way = from + turn * round;
  out.x = FRONT.x + Math.sin(way) * away;
  out.z = FRONT.z + Math.cos(way) * away;
  out.y = lerp(behind.y, gathered.y, round) + Math.sin(round * Math.PI) * CLOSING.over;
  out.lookX = lerp(behind.lookX, gathered.lookX, round);
  out.lookY = lerp(behind.lookY, gathered.lookY, round);
  out.lookZ = lerp(behind.lookZ, gathered.lookZ, round);
  out.wider = lerp(behind.wider ?? 0, 0, round);
  return out;
}

/** How high a racer bobs with joy, how quickly, how far out of step with the next one, and how long it takes to get going. */
const JOY = { high: 0.24, every: 3.2, step: 0.8, ease: 0.8 } as const;

/** Everybody's racer bobs up and down with joy at the end, each in its own time: `place` is moved up by as much. */
export function rejoice(since: number, which: number, place: Place): Place {
  const { high, every, step, ease } = JOY;
  place.y += Math.abs(Math.sin(since * every + which * step)) * high * smoothstep(0, ease, since);
  return place;
}

/**
 * The arrow that shows the way back: so far out from his middle, and so high
 * over the ground there, coming and going a little to beckon him. It is never
 * further round behind him than `round`, or the camera there would not see it.
 */
const WAY = { out: 2.3, high: 0.62, beckon: 0.2, every: 4, round: 0.8 } as const;
const wayTurn = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

/** Where the arrow is, beside his racer on the side he has to turn to: `yaw` is the way there, `heading` the way the camera behind him looks. */
export function wayArrow(racer: Pick<Hover, "x" | "y" | "z">, yaw: number, heading: number, now: number, world: Pick<HoverWorld, "floor">, out: THREE.Matrix4): THREE.Matrix4 {
  const far = WAY.out + Math.sin(now * WAY.every) * WAY.beckon;
  const side = heading + clamp(angleDelta(heading, yaw), -WAY.round, WAY.round);
  const [x, z] = [racer.x + Math.sin(side) * far, racer.z + Math.cos(side) * far];
  const y = Math.max(racer.y, world.floor(x, z, racer.y)) + WAY.high;
  return out.compose(spot.set(x, y, z), wayTurn.setFromAxisAngle(UP, yaw), size.set(1, 1, 1));
}

/** The light under a racer: how wide it falls, how high over the ground it is drawn, and how it shrinks as the racer hops. */
const LIGHT = { wide: 1.45, over: 0.04, boost: 1.2, shrink: 0.3 } as const;
const flat = new THREE.Quaternion();
const spot = new THREE.Vector3();
const size = new THREE.Vector3();

/** How brightly the light under it glows, from 0 to 1: for as long as a boost strip pushes it, and while it crouches for a hop. */
export const liftGlow = ({ boost }: Pick<Hover, "boost">, crouch: number): number => Math.max(crouch, Math.min(1, boost / HOVER.boostTime));

/** Where the light under a racer lies: a square two metres across, laid on what the racer floats over. `glow` is how brightly it shines, from 0 to 1. */
export function liftLight(hover: Pick<Hover, "x" | "y" | "z">, glow: number, world: Pick<HoverWorld, "floor">, out: THREE.Matrix4): THREE.Matrix4 {
  const floor = world.floor(hover.x, hover.z, hover.y);
  const wide = LIGHT.wide * (1 + (LIGHT.boost - 1) * glow) * Math.max(0.35, 1 - Math.max(0, hover.y - floor) * LIGHT.shrink);
  return out.compose(spot.set(hover.x, floor + LIGHT.over, hover.z), flat, size.set(wide, 1, wide));
}

/** How far round the key at its back has turned after `dt` seconds more at `speed`. */
export const keyTurn = (turned: number, speed: number, dt: number): number => turned + (0.6 + Math.abs(speed) * 0.2) * dt;

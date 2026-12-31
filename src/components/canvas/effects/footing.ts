/**
 * What Milo's feet leave behind: a little dust when he runs on sand, earth or
 * snow, a puff when he comes down from high, drops and a widening ring in
 * water, and prints in snow, sand and moon dust that fill in again. All of it
 * comes out of one pool (see `puffs.ts`), in the colours of the very ground.
 */
import * as THREE from "three";
import { clamp } from "@/game/core/math";
import { CANYON_ROADS } from "@/game/logic/canyonDriving";
import type { World } from "@/game/world/types";
import type { GroundLayers, GroundSample, WorldLook } from "../worlds/types";
import type { MarkKind, PuffKind, Puffs } from "./puffs";

export const FEET = {
  /** How many puffs and drops there are at most, and how many prints and rings. */
  most: 28,
  marks: 20,
  dust: { life: 0.75, size: 0.62, grow: 0.16, gravity: 0.2, drag: 2.6 } satisfies PuffKind,
  drop: { life: 0.55, size: 0.24, grow: 0.03, gravity: 9, drag: 0.3 } satisfies PuffKind,
  ring: { life: 1.1, ring: [0.2, 0.95] } satisfies MarkKind,
  print: { life: 7, print: [0.085, 0.15] } satisfies MarkKind,
  /** How far to either side of his way his feet come down, in metres. */
  aside: 0.13,
  /** The slowest landing that raises a puff, in metres a second, and one from as high as he ever comes without his parachute. */
  landing: [6, 14],
  /** How many puffs or drops such a landing raises. */
  thrown: [4, 8],
  /** How far his feet may be over the bare ground and still stand on it: not on a bridge, a step or a mat. */
  off: 0.05,
} as const;

/** What the ground is like at one place, for whoever puts a foot down there. */
export interface Footing {
  /** Dust or loose snow comes up from it. */
  loose: boolean;
  /** It keeps a print for a while. */
  soft: boolean;
  /** The colour of what comes up, a little lighter than the ground, and of a print in it, a little darker. */
  readonly dust: THREE.Color;
  readonly print: THREE.Color;
  /** How much the ground rises for each metre along x and z. */
  upX: number;
  upZ: number;
}

export const newFooting = (): Footing => ({ loose: false, soft: false, dust: new THREE.Color(), print: new THREE.Color(), upX: 0, upZ: 0 });

const WHITE = new THREE.Color("#ffffff");
const sample: GroundSample = { x: 0, z: 0, height: 0, steepness: 0, shade: 0 };
const layers: GroundLayers = { under: new THREE.Color(), inside: -9, trail: -9, across: { x: 0, z: 0 }, alone: 0, grass: 0 };
const color = new THREE.Color();

/** Stone and tarmac, which are painted into the ground like a footpath or laid over it, and give no dust. */
function paved(world: World, x: number, z: number, height: number): boolean {
  if (world.id === "city" || world.id === "harbour") return height > 1;
  return world.id === "canyon" && CANYON_ROADS.surface(x, z) !== "sand";
}

/** Looks at the ground under (x, z), with Milo's feet at height `feet`. Fills in and returns `out`. */
export function footingAt(out: Footing, world: World, look: Pick<WorldLook, "paintGround">, x: number, feet: number, z: number): Footing {
  const height = world.groundHeight(x, z);
  out.upX = world.groundHeight(x + 0.5, z) - world.groundHeight(x - 0.5, z);
  out.upZ = world.groundHeight(x, z + 0.5) - world.groundHeight(x, z - 0.5);
  sample.x = x;
  sample.z = z;
  sample.height = height;
  sample.steepness = 1 - 1 / Math.hypot(out.upX, 1, out.upZ);
  look.paintGround(color, sample, layers);
  const worn = layers.inside > 0;
  if (worn) color.copy(layers.under);
  const bare = Math.abs(feet - height) < FEET.off && !paved(world, x, z, height) && !world.slippery(x, z);
  out.loose = bare && (worn || layers.grass < 0.5);
  // A trodden path is too hard for prints wherever something grows beside it.
  out.soft = out.loose && (layers.grass < 0.5 || height < 1) && !(worn && world.ground === "grass" && height >= 1);
  out.dust.copy(color).lerp(WHITE, 0.25);
  out.print.copy(color).multiplyScalar(0.55);
  return out;
}

/** Numbers from 0 to 1, as `Math.random` gives them. */
export type Dice = () => number;

const either = (dice: Dice) => dice() * 2 - 1;

/** One foot comes down at (x, y, z) as Milo goes the way `yaw` says: `side` says which. */
export function footfall(marks: Puffs, on: Footing, x: number, y: number, z: number, yaw: number, side: 1 | -1, running: boolean, dice: Dice): void {
  // To his own right, which is -x of a figure that faces +z.
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const px = x + cos * FEET.aside * side;
  const pz = z - sin * FEET.aside * side;
  if (on.soft) marks.lay(px, y + 0.012, pz, yaw, on.upX, on.upZ, on.print, FEET.print);
  if (!running || !on.loose) return;
  for (let i = 0; i < 3; i++) marks.throw(px + either(dice) * 0.16, y + 0.08, pz + either(dice) * 0.16, -sin * 0.7 + either(dice) * 0.7, 0.4 + dice() * 0.6, -cos * 0.7 + either(dice) * 0.7, on.dust, FEET.dust);
}

/** One foot comes down in water whose top is at `surface`: a few drops and a ring. */
export function wade(marks: Puffs, x: number, surface: number, z: number, running: boolean, drops: THREE.Color, dice: Dice): void {
  marks.lay(x, surface + 0.03, z, 0, 0, 0, drops, FEET.ring);
  scatter(marks, x, surface + 0.05, z, running ? 5 : 3, running ? 1.3 : 0.8, running ? 2.4 : 1.7, drops, FEET.drop, dice);
}

/** How many puffs or drops come up as he lands at `speed` metres a second: none from a small hop. */
export function thrownUp(speed: number): number {
  const [soft, hard] = FEET.landing;
  if (speed < soft) return 0;
  return Math.round(FEET.thrown[0] + (FEET.thrown[1] - FEET.thrown[0]) * clamp((speed - soft) / (hard - soft), 0, 1));
}

/** He lands on dry ground: a ring of puffs, low and outwards. */
export function landing(marks: Puffs, x: number, y: number, z: number, count: number, dust: THREE.Color, dice: Dice): void {
  scatter(marks, x, y + 0.08, z, count, 2.1, 0.4, dust, FEET.dust, dice);
}

/** He lands in water. */
export function plunge(marks: Puffs, x: number, surface: number, z: number, count: number, drops: THREE.Color, dice: Dice): void {
  marks.lay(x, surface + 0.03, z, 0, 0, 0, drops, FEET.ring);
  scatter(marks, x, surface + 0.05, z, count + 2, 1.7, 3, drops, FEET.drop, dice);
}

/** So many of them, flung out evenly all round. */
function scatter(marks: Puffs, x: number, y: number, z: number, count: number, out: number, up: number, tint: THREE.Color, kind: PuffKind, dice: Dice): void {
  const first = dice() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const angle = first + (i / count) * Math.PI * 2;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const fast = out * (0.75 + dice() * 0.5);
    marks.throw(x + sin * 0.2, y, z + cos * 0.2, sin * fast, up * (0.7 + dice() * 0.6), cos * fast, tint, kind);
  }
}

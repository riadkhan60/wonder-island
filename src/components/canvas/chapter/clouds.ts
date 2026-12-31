/**
 * What the clouds of the last chapter are puffed up from. Asleep, one lies
 * over its island like a blanket. Awake, the same puffs are the rim and the
 * belly of a boat with a soft roll for every row of its family. In between
 * each puff glides from the one place to the other.
 *
 * A cloud's own middle is the middle of its deck, and it looks along +z. No
 * React in here.
 */
import * as THREE from "three";
import { GUEST_WORLDS, type GuestWorld } from "@/game/chapter/cast";
import { BOAT, HOME_LID, LID } from "@/game/chapter/sea";
import { DECK, seatsOn } from "@/game/chapter/seats";
import { sizeOf } from "@/game/chapter/sizes";
import { TAU, clamp, lerp, smoothstep } from "@/game/core/math";
import { createRng, randRange } from "@/game/core/rng";
import { ball, merge, paint, paintGradient } from "../lib/geometry";
import type { Puff } from "../world/clouds";
import { CLOUDS } from "./palette";

export type { Puff };

/** The puff in front with the face on it, thirteen round the outside, six further in and one in the middle. */
const OUTER = 13;
const INNER = 6;
export const PUFFS_EACH = 1 + OUTER + INNER + 1;
/** From here on they are the ones further in: the top of a sleeping cloud, and what hangs under the deck of one that is awake. */
export const UNDER_DECK = 1 + OUTER;

/** Way round from the face, for the puffs outside: evenly, but with room for the face. */
const outerAt = (i: number): number => ((i + 1) / (OUTER + 1)) * TAU;
const innerAt = (i: number): number => ((i + 0.5) / INNER) * TAU;

// ---------------------------------------------------------------------------
// Asleep
// ---------------------------------------------------------------------------

/** From the middle of the island, with heights over the sea: how far out a puff is, how high its middle, how wide and how tall. */
interface Laid {
  far: number;
  y: number;
  wide: number;
  tall: number;
}

const over = (bearing: number, { far, y, wide, tall }: Laid, long = wide): Puff => ({ x: Math.sin(bearing) * far, y: y - BOAT.deck, z: Math.cos(bearing) * far, sx: wide, sy: tall, sz: long });

/** The blanket of every island: low and round at the rim, which dips into the sea, and level in the middle. */
export const BLANKET: readonly Puff[] = [
  over(0, { far: 14.2, y: 1, wide: 8.4, tall: 7.4 }, 7.3),
  // Big ones and small ones in turn, for a ring of nothing but equals looks like a string of beads.
  ...Array.from({ length: OUTER }, (_, i) => over(outerAt(i), { far: 14.8 - 0.7 * (i % 2), y: 0.2, wide: 6.6 + 0.9 * (i % 2), tall: 6.9 + 0.9 * (i % 2) })),
  ...Array.from({ length: INNER }, (_, i) => over(innerAt(i), { far: 8, y: 3.6, wide: 7.4 + 0.8 * (i % 2), tall: 5.9 + 0.9 * (i % 2) })),
  over(0, { far: 0, y: 3.4, wide: 7.4, tall: 6 }),
];

/** The great cloud on the airfield is a bigger one, in one ring more. */
const GREAT_RINGS = [
  { count: 15, far: 25.4, y: 0.4, wide: 8.4, tall: 10.4, uneven: 0.9 },
  { count: 9, far: 15.5, y: 4, wide: 9.4, tall: 10.6, uneven: 0.8 },
  { count: 4, far: 6, y: 5.4, wide: 9, tall: 10, uneven: 0.4 },
] as const;
export const GREAT_BLANKET: readonly Puff[] = [
  over(0, { far: 23.6, y: 1.6, wide: 13, tall: 11.4 }, 9.8),
  ...GREAT_RINGS.flatMap(({ count, far, y, wide, tall, uneven }) => Array.from({ length: count }, (_, i) => over(((i + 1) / (count + 1)) * TAU, { far, y, wide, tall: tall + uneven * (i % 2) }))),
];

// ---------------------------------------------------------------------------
// Awake
// ---------------------------------------------------------------------------

/** How far the lowest puff hangs down, and how high the rim is in front, where the little ones look over it. */
const HANGS = -2.55;
const FRONT = 0.24;
/** How much further out than the last elbow the middle of the rim is, at the sides, in front and at the back. */
const ROUND = { side: 0.9, front: 0.9, back: 1.2 } as const;

/** The room a family takes on its deck. */
function roomOf(world: GuestWorld) {
  const seats = seatsOn(world).filter((seat) => !seat.flies);
  const rows = Array.from({ length: Math.max(...seats.map((seat) => seat.row)) + 1 }, (_, row) => {
    const mine = seats.filter((seat) => seat.row === row);
    return {
      wide: Math.max(...mine.map((seat) => Math.abs(seat.x) + sizeOf(seat.who).wide)),
      front: Math.max(...mine.map((seat) => seat.z + sizeOf(seat.who).long)),
      back: Math.min(...mine.map((seat) => seat.z - sizeOf(seat.who).long)),
      y: row * DECK.step,
    };
  });
  return { rows, wide: Math.max(...rows.map((row) => row.wide)), front: rows[0].front, back: rows[rows.length - 1].back, high: rows[rows.length - 1].y };
}

function boatFor(world: GuestWorld): Puff[] {
  const { wide, front, back, high } = roomOf(world);
  const rng = createRng(9100 + GUEST_WORLDS.indexOf(world) * 7);
  const face: Puff = { x: 0, y: (FRONT + HANGS) / 2, z: Math.min(front + 1.3, 8 - 2.7), sx: 3.7, sy: (FRONT - HANGS) / 2, sz: 2.7 };
  const [side, ahead, behind] = [wide + ROUND.side, front + ROUND.front - 0.6, back - ROUND.back];
  const rim = Array.from({ length: OUTER }, (_, i): Puff => {
    const bearing = outerAt(i);
    const size = (i % 2 === 0 ? 2.3 : 1.85) * randRange(rng, 0.94, 1.06);
    const from = Math.abs(bearing > Math.PI ? bearing - TAU : bearing) / Math.PI;
    // Low in front, and behind the last row a soft back to lean on.
    const top = lerp(FRONT - 0.05, high + 0.8, smoothstep(0.3, 0.95, from)) + (i % 2 === 0 ? 0.16 : -0.25) * from;
    const tall = Math.min(1.9, (top - HANGS) / 2);
    const [sin, cos] = [Math.sin(bearing), Math.cos(bearing)];
    return { x: clamp(sin * side, size - 8, 8 - size), y: top - tall, z: clamp(cos > 0 ? cos * ahead : -cos * behind, size - 8, 8 - size), sx: size, sy: tall, sz: size };
  });
  const belly = Array.from({ length: INNER }, (_, i): Puff => {
    const bearing = innerAt(i);
    const size = randRange(rng, 3, 3.4);
    const z = lerp(back, front, 0.5 + 0.32 * Math.cos(bearing));
    return { x: Math.sin(bearing) * wide * 0.55, y: -1.3, z, sx: size, sy: 1.2, sz: size };
  });
  return [face, ...rim, ...belly, { x: 0, y: -1.35, z: (front + back) / 2, sx: 4.2, sy: 1.2, sz: 3.6 }];
}

const forAll = <T>(make: (world: GuestWorld) => T): Readonly<Record<GuestWorld, T>> => Object.fromEntries(GUEST_WORLDS.map((world) => [world, make(world)])) as Record<GuestWorld, T>;
const BOATS = forAll(boatFor);
/** A family's cloud once it is awake, puff for puff what the blanket was. */
export const boatOf = (world: GuestWorld): readonly Puff[] => BOATS[world];

/** How thick a roll is, and how much further than its row it reaches to the sides and to the front and the back. */
const ROLL = { tall: 1.3, side: 0.9, ends: 0.6, sunk: 0.05 } as const;
const ROLLS = forAll((world) =>
  roomOf(world).rows.map(({ wide, front, back, y }): Puff => ({
    x: 0,
    y: y + ROLL.sunk - ROLL.tall,
    z: (front + back) / 2,
    sx: wide + ROLL.side,
    sy: ROLL.tall,
    sz: (front - back) / 2 + ROLL.ends,
  })),
);
/** The soft roll that every row sits on, from the front to the back. */
export const rollsOf = (world: GuestWorld): readonly Puff[] => ROLLS[world];

// ---------------------------------------------------------------------------
// In between
// ---------------------------------------------------------------------------

function between(from: Puff, to: Puff, t: number, out: Puff): Puff {
  if (t <= 0) return Object.assign(out, from);
  if (t >= 1) return Object.assign(out, to);
  out.x = lerp(from.x, to.x, t);
  out.y = lerp(from.y, to.y, t);
  out.z = lerp(from.z, to.z, t);
  out.sx = lerp(from.sx, to.sx, t);
  out.sy = lerp(from.sy, to.sy, t);
  out.sz = lerp(from.sz, to.sz, t);
  return out;
}

/** A family's cloud on its way from the blanket, 0, to the boat, 1. */
export function blended(world: GuestWorld, boat: number, out: Puff[]): Puff[] {
  const to = boatOf(world);
  for (let i = 0; i < PUFFS_EACH; i++) between(BLANKET[i], to[i], boat, out[i]);
  return out;
}

/** The puff that its face is on. */
export const faceAt = (world: GuestWorld, boat: number, out: Puff = { x: 0, y: 0, z: 0, sx: 1, sy: 1, sz: 1 }): Puff => between(BLANKET[0], boatOf(world)[0], boat, out);

// ---------------------------------------------------------------------------
// Models
// ---------------------------------------------------------------------------

/** One puff: a ball a metre in radius, white above and blue below. */
export function buildPuff(detail: number): THREE.BufferGeometry {
  return paintGradient(paint(ball(1, detail), CLOUDS.top, 1), CLOUDS.shade, CLOUDS.top, 1);
}

/** The rings of a roll: how far out as a share, and how high. Its back is level almost to the edge. */
const LEVEL = 6;
const RINGS = [0.5, 0.78, 0.93, 1] as const;
/** Three corners to round off each of its four, and none in the middle of a side, which is straight there. */
const CORNERS = Array.from({ length: 16 }, (_, i) => i).filter((i) => i % 4 !== 0).map((i) => (i / 16) * TAU);
const SIDES = CORNERS.length;

/** A roll to sit on: a cushion two metres wide and deep that is level on top. */
export function buildRoll(): THREE.BufferGeometry {
  const points: number[] = [0, 1, 0];
  const heights = [...RINGS.map((ring) => ({ ring, y: Math.sqrt(1 - ring ** LEVEL) })), { ring: 0.86, y: -0.7 }];
  for (const { ring, y } of heights) {
    for (const corner of CORNERS) {
      const [cos, sin] = [Math.cos(corner), Math.sin(corner)];
      const far = ring * (Math.abs(cos) ** LEVEL + Math.abs(sin) ** LEVEL) ** (-1 / LEVEL);
      points.push(cos * far, y, sin * far);
    }
  }
  points.push(0, -1, 0);
  const index: number[] = [];
  const last = points.length / 3 - 1;
  for (let i = 0; i < SIDES; i++) {
    const next = (i + 1) % SIDES;
    index.push(0, 1 + next, 1 + i);
    for (let r = 0; r < heights.length - 1; r++) {
      const [a, b] = [1 + r * SIDES, 1 + (r + 1) * SIDES];
      index.push(a + i, a + next, b + i, a + next, b + next, b + i);
    }
    const low = 1 + (heights.length - 1) * SIDES;
    index.push(low + i, low + next, last);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return paintGradient(geometry, CLOUDS.shade, CLOUDS.top, 1);
}

// ---------------------------------------------------------------------------
// The face
// ---------------------------------------------------------------------------

export type Face = "asleep" | "peeping" | "yawning" | "awake" | "blinking";
export const FACES: readonly Face[] = ["asleep", "peeping", "yawning", "awake", "blinking"];

/** Whose shape a face is drawn for: it is to be round there. And how far up on its puff it is, as a share of that puff's height, and how big. */
export interface FaceOn {
  sx: number;
  sy: number;
  up: number;
  size: number;
}
const ON = {
  blanket: { sx: BLANKET[0].sx, sy: BLANKET[0].sy, up: 0.36, size: 2.35 },
  boat: { sx: 3.7, sy: (FRONT - HANGS) / 2, up: 0.2, size: 1 },
} satisfies Record<string, FaceOn>;

/** So far off the puff the features lie, so that a puff that is not quite round never shows through them. */
const OFF = 1.012;

/** Lays a flat shape, in metres round the middle of the face, on the ball. `lift` tells a glint from the eye it is on. */
function laid(rows: readonly (readonly (readonly [number, number])[])[], { sx, sy, up, size }: FaceOn, color: string, lift = 0): THREE.BufferGeometry {
  const points: number[] = [];
  const index: number[] = [];
  const across = rows[0].length;
  for (const row of rows) {
    for (const [u, v] of row) {
      const x = (u * size) / sx;
      const y = (v * size) / sy + up;
      const z = Math.sqrt(Math.max(0.04, 1 - x * x - y * y));
      const far = OFF + lift;
      points.push(x * far, y * far, z * far);
    }
  }
  for (let r = 0; r + 1 < rows.length; r++) {
    for (let i = 0; i + 1 < across; i++) {
      const a = r * across + i;
      const b = a + across;
      index.push(a, b, a + 1);
      // In the middle of an oval all of a row is one place.
      const [p, q] = [rows[r + 1][i], rows[r + 1][i + 1]];
      if (p[0] !== q[0] || p[1] !== q[1]) index.push(a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  // Lit like the puff it lies on.
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(index);
  geometry.normalizeNormals();
  return paint(geometry, color, 0);
}

/** An oval, from its rim inwards: with a ring between the two, that it bends as the puff does, unless it is too small for that to matter. */
const RIM = [1, 0.55, 0] as const;
const SMALL_RIM = [1, 0] as const;
const oval = (cx: number, cy: number, rx: number, ry: number, sides = 14, rings: readonly number[] = RIM): (readonly [number, number])[][] =>
  rings.map((ring) => Array.from({ length: sides + 1 }, (_, i) => [cx + Math.sin((i / sides) * TAU) * rx * ring, cy + Math.cos((i / sides) * TAU) * ry * ring] as const));

/** A line with round ends along an arc that hangs down in the middle by `deep`: a shut eye. */
function arc(cx: number, cy: number, half: number, deep: number, thick: number): (readonly [number, number])[][] {
  const steps = 10;
  const line = Array.from({ length: steps + 1 }, (_, i) => {
    const t = (i / steps) * 2 - 1;
    return { u: cx + t * half, v: cy - deep * (1 - t * t), half: (thick / 2) * Math.sqrt(1 - Math.abs(t) ** 6 * 0.9) };
  });
  return [line.map(({ u, v, half }) => [u, v + half] as const), line.map(({ u, v, half }) => [u, v - half] as const)];
}

/** An open mouth: level above and round below. */
const smile = (half: number, top: number, deep: number): (readonly [number, number])[][] => {
  const steps = 10;
  const at = (share: number) => Array.from({ length: steps + 1 }, (_, i) => [((i / steps) * 2 - 1) * half, top - deep * share * Math.sqrt(1 - ((i / steps) * 2 - 1) ** 2) + 0.12 * Math.abs((i / steps) * 2 - 1) ** 2] as const);
  return [at(0), at(0.55), at(1)];
};

/** How far apart the eyes are, and how big. */
const EYES = { apart: 1.12, up: 0.32, wide: 0.4, tall: 0.48 } as const;

const cheeks = (on: FaceOn): THREE.BufferGeometry[] => [-1, 1].map((side) => laid(oval(side * 1.92, -0.3, 0.46, 0.3, 12), on, CLOUDS.cheek));
/** Both sides of the face, as whoever looks at it sees them: the left one, and the right one. */
const BOTH = [-1, 1] as const;
const lids = (on: FaceOn, sides: readonly number[] = BOTH): THREE.BufferGeometry[] => sides.map((side) => laid(arc(side * EYES.apart, EYES.up + 0.14, 0.52, 0.34, 0.19), on, CLOUDS.eye));
const eyes = (on: FaceOn, sides: readonly number[] = BOTH): THREE.BufferGeometry[] =>
  sides.flatMap((side) => [
    laid(oval(side * EYES.apart, EYES.up, EYES.wide, EYES.tall), on, CLOUDS.eye),
    laid(oval(side * EYES.apart + 0.13, EYES.up + 0.18, 0.14, 0.16, 8, SMALL_RIM), on, CLOUDS.glint, 0.008),
  ]);
const mouth = (on: FaceOn, half: number, tall: number, down: number): THREE.BufferGeometry[] => [laid(oval(0, down, half, tall), on, CLOUDS.mouth)];
const grin = (on: FaceOn): THREE.BufferGeometry[] => [laid(smile(0.62, -0.28, 0.62), on, CLOUDS.mouth), laid(oval(0, -0.68, 0.32, 0.16, 10, SMALL_RIM), on, CLOUDS.tongue, 0.008)];

/** A whole face, on a ball a metre in radius that looks along +z: scaled as the puff it is on, it lies on that. Asleep it is made for the blanket, awake for the boat, unless told for what else. */
export function buildFace(face: Face, on: FaceOn = face === "asleep" || face === "peeping" || face === "yawning" ? ON.blanket : ON.boat): THREE.BufferGeometry {
  switch (face) {
    case "asleep":
      return merge([...lids(on), ...cheeks(on), ...mouth(on, 0.25, 0.27, -0.5)]);
    case "peeping":
      return merge([...lids(on, [-1]), ...eyes(on, [1]), ...cheeks(on), ...mouth(on, 0.25, 0.27, -0.5)]);
    case "yawning":
      return merge([...lids(on), ...cheeks(on), ...mouth(on, 0.52, 0.62, -0.62)]);
    case "awake":
      return merge([...eyes(on), ...cheeks(on), ...grin(on)]);
    case "blinking":
      return merge([...lids(on), ...cheeks(on), ...grin(on)]);
  }
}

/** So far a sleeping cloud reaches from its island's middle, and the great one. */
export const REACH = { asleep: LID.radius + 2, great: HOME_LID.radius + 2, boat: BOAT.radius } as const;

/**
 * The letter tube: a line of teal glass from the front of the Letter House up
 * through its roof and across the city, over five posts, to the balcony of
 * the Tower of Mirrors. Here is the middle of the glass, point by point, and
 * the two places where Milo gets in and out.
 */
import { LETTER_HOUSE, TOWER_BALCONY } from "./layout";
import { TUBE_POSTS } from "./sites";
import type { Point3 } from "../types";

/** How wide the glass is, from its middle, and how high its lower edge is over the floor at either end. */
export const TUBE = { radius: 1.05, lip: 0.28 } as const;

/** A place where the line bends, and the radius it does it in. */
interface Bend extends Point3 {
  radius: number;
}

const low = LETTER_HOUSE.y + TUBE.lip + TUBE.radius;
const high = TOWER_BALCONY.y + TOWER_BALCONY.height + TUBE.lip + TUBE.radius;
const rim = TOWER_BALCONY.x + TOWER_BALCONY.radius;

/** How high the glass is over each of its posts. */
const OVER = [14, 13.4, 13, 12.8, 12.2];
const BENDS: readonly Bend[] = [
  { x: LETTER_HOUSE.x + 3, y: low, z: LETTER_HOUSE.z, radius: 0 },
  { x: LETTER_HOUSE.x, y: low, z: LETTER_HOUSE.z, radius: 2.1 },
  { x: LETTER_HOUSE.x, y: 13.4, z: LETTER_HOUSE.z, radius: 3.6 },
  ...TUBE_POSTS.map((post, i) => ({ x: post.x, y: OVER[i], z: post.z, radius: [6, 14, 14, 12, 8][i] })),
  { x: rim + 5.4, y: high + 0.25, z: TOWER_BALCONY.z, radius: 5 },
  { x: rim, y: high, z: TOWER_BALCONY.z, radius: 0 },
];

const from = (a: Point3, b: Point3, far: number): Point3 => {
  const part = far / Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, z: a.z + (b.z - a.z) * part };
};

/** The line with its corners rounded off, in many short pieces. */
function rounded(bends: readonly Bend[]): Point3[] {
  const line: Point3[] = [bends[0]];
  for (let i = 1; i < bends.length - 1; i++) {
    const [before, at, after] = [bends[i - 1], bends[i], bends[i + 1]];
    const [a, b] = [from(at, before, 1), from(at, after, 1)];
    const half = Math.acos(Math.max(-1, Math.min(1, (a.x - at.x) * (b.x - at.x) + (a.y - at.y) * (b.y - at.y) + (a.z - at.z) * (b.z - at.z)))) / 2;
    // Where the bend begins and ends, and the middle of its circle.
    const back = at.radius / Math.tan(half);
    const [start, end] = [from(at, before, back), from(at, after, back)];
    const middle = from(at, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }, at.radius / Math.sin(half));
    for (let k = 0; k <= 24; k++) {
      // Along the chord, and pushed out to the circle.
      const part = k / 24;
      const chord = { x: start.x + (end.x - start.x) * part, y: start.y + (end.y - start.y) * part, z: start.z + (end.z - start.z) * part };
      line.push(from(middle, chord, at.radius));
    }
  }
  return [...line, bends[bends.length - 1]];
}

/** The same line in even pieces of about half a metre. */
function evenly(line: readonly Point3[]): Point3[] {
  const along = [0];
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y, line[i].z - line[i - 1].z));
  const length = along[along.length - 1];
  const many = Math.round(length / 0.5);
  let i = 1;
  return Array.from({ length: many + 1 }, (_, k) => {
    const far = (length * k) / many;
    while (i < line.length - 1 && along[i] < far) i++;
    const part = Math.min(1, (far - along[i - 1]) / (along[i] - along[i - 1]));
    const [a, b] = [line[i - 1], line[i]];
    return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, z: a.z + (b.z - a.z) * part };
  });
}

/** The middle of the glass, from the Letter House to the tower. */
export const TUBE_LINE: readonly Point3[] = evenly(rounded(BENDS));

/** Where Milo gets in and is set down: `bottom` in front of the Letter House, looking up the avenue with the house beside him and not between him and the camera, and `top` on the balcony, looking out over the city. */
export const TUBE_STOPS = {
  bottom: { x: LETTER_HOUSE.x + 4.5, z: LETTER_HOUSE.z, yaw: 2.7 },
  top: { x: rim - 1.45, z: TOWER_BALCONY.z, yaw: 0 },
} as const;

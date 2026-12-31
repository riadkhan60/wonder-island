/**
 * The World Garden's map: the seven continents, cut simply enough for shears
 * and a spade, as lawns lying in a shallow lagoon. North is at the top, which
 * is -z, as on the island itself.
 *
 * The outlines are in degrees of longitude (east) and latitude (north), as
 * in an atlas, and are laid out flat, so many metres to a degree. Coasts are
 * rounded off, and of the islands only the largest are there. Nothing is
 * said about countries: there are no borders in this garden.
 */
import { clamp, distanceToSegment2D } from "@/game/core/math";
import type { Point2 } from "../types";
import { GARDEN_MAP } from "./sites";

export const CONTINENT_IDS = ["north-america", "south-america", "europe", "africa", "asia", "australia", "antarctica"] as const;
export type ContinentId = (typeof CONTINENT_IDS)[number];

/** The animal clipped out of a hedge on each continent: one that belongs there. The stork is a summer guest of Europe's chimneys. */
export type HedgeAnimal = "raccoon" | "llama" | "stork" | "giraffe" | "panda" | "kangaroo" | "penguin";

type Degrees = readonly (readonly [east: number, north: number])[];

const ATLAS: readonly { id: ContinentId; name: string; animal: HedgeAnimal; lands: readonly Degrees[] }[] = [
  {
    id: "north-america",
    name: "North America",
    animal: "raccoon",
    lands: [
      [[-168, 66], [-164, 60], [-158, 56], [-151, 60], [-144, 60], [-135, 58], [-130, 54], [-124, 48], [-124, 40], [-118, 34], [-114, 29], [-110, 23], [-108, 27], [-106, 22], [-102, 18], [-95, 16], [-91, 14], [-86, 12], [-83, 8], [-79, 9], [-83, 15], [-88, 17], [-87, 21], [-91, 19], [-97, 21], [-97, 27], [-90, 30], [-84, 30], [-81, 25], [-80, 31], [-75, 36], [-70, 42], [-61, 46], [-66, 49], [-56, 52], [-61, 57], [-66, 60], [-77, 62], [-79, 55], [-82, 53], [-90, 57], [-94, 60], [-90, 64], [-80, 68], [-84, 73], [-100, 73], [-115, 70], [-128, 71], [-142, 70], [-156, 71], [-166, 69]],
      [[-54, 65], [-51, 61], [-44, 60], [-40, 65], [-24, 70], [-18, 77], [-30, 83], [-55, 82], [-68, 77], [-56, 71]],
    ],
  },
  {
    id: "south-america",
    name: "South America",
    animal: "llama",
    lands: [
      [[-77, 8], [-72, 12], [-62, 10], [-52, 5], [-49, 0], [-43, -3], [-35, -6], [-35, -10], [-39, -15], [-41, -22], [-48, -27], [-53, -33], [-58, -37], [-62, -40], [-65, -45], [-68, -50], [-67, -55], [-73, -52], [-75, -46], [-73, -37], [-71, -29], [-70, -18], [-76, -14], [-81, -6], [-80, 1]],
    ],
  },
  {
    id: "europe",
    name: "Europe",
    animal: "stork",
    lands: [
      [[-9, 43], [-9, 37], [-5, 36], [-1, 38], [3, 42], [8, 44], [12, 42], [16, 38], [18.4, 40], [12.4, 44], [13.6, 46], [20, 42], [22, 37], [26, 41], [31, 46], [37, 47], [41, 44], [47, 46], [53, 52], [58, 58], [62, 68], [50, 68], [41, 66], [33, 69], [26, 71], [15, 68], [11, 64], [5, 61], [7, 58], [12, 56], [18, 61], [24, 64], [22, 59], [20, 54], [9, 54], [4, 52], [-4, 48], [-1, 45]],
      [[-5, 50], [1, 51], [1, 53], [-2, 56], [-3, 59], [-6, 57], [-3, 54]],
      [[-23, 64], [-15, 64], [-14, 66], [-22, 66]],
    ],
  },
  {
    id: "africa",
    name: "Africa",
    animal: "giraffe",
    lands: [
      [[-17, 15], [-16, 21], [-10, 30], [-6, 35], [2, 37], [10, 37], [11, 33], [20, 31], [31, 31], [34, 28], [38, 18], [43, 12], [51, 12], [46, 3], [40, -4], [40, -13], [35, -21], [32, -28], [27, -34], [18, -34], [14, -23], [12, -14], [13, -6], [9, 1], [8, 5], [3, 6], [-8, 5], [-13, 9]],
      [[44, -16], [50, -13], [49, -22], [46, -26], [43, -23]],
    ],
  },
  {
    id: "asia",
    name: "Asia",
    animal: "panda",
    lands: [
      [[65, 68], [61, 58], [56, 52], [50, 46], [49, 40], [41, 42], [28, 41], [27, 37], [36, 37], [35, 31], [39, 21], [44, 13], [52, 16], [59, 22], [56, 25], [51, 24], [47.5, 29.5], [50.5, 30.5], [57, 27], [67, 25], [72, 20], [77, 8], [80, 14], [88, 22], [94, 17], [98, 9], [103, 1], [103, 6], [100, 13], [106, 9], [109, 13], [106, 20], [116, 23], [122, 31], [119, 37], [124, 40], [127, 34], [129, 37], [130, 43], [140, 52], [142, 59], [155, 59], [157, 51], [163, 59], [178, 63], [179, 69], [160, 71], [140, 73], [113, 76], [100, 77], [80, 73], [70, 72]],
      [[131, 31], [136, 34], [141, 36], [145, 44], [141, 45], [139, 39], [133, 35]],
      [[95, 6], [99, 3], [105, -5], [101, -3]],
      [[109, 1], [117, 7], [118, 1], [116, -4], [110, -3]],
    ],
  },
  {
    id: "australia",
    name: "Australia",
    animal: "kangaroo",
    lands: [
      [[114, -22], [122, -17], [130, -12], [136, -12], [139, -17], [142, -11], [146, -19], [153, -26], [150, -37], [144, -39], [138, -34], [131, -31], [123, -34], [115, -35], [113, -27]],
      [[131, -1], [141, -3], [150, -10], [143, -9], [138, -8]],
      [[145, -41], [148, -41], [147, -44]],
      [[173, -35], [178, -38], [172, -43], [167, -46], [172, -40]],
    ],
  },
  {
    id: "antarctica",
    name: "Antarctica",
    animal: "penguin",
    lands: [
      [[-168, -79], [-156, -76.6], [-140, -74], [-110, -73], [-80, -73], [-68, -68], [-58, -63], [-62, -72], [-45, -78], [-25, -74], [0, -70], [30, -69], [60, -67], [90, -66], [120, -66], [150, -68], [168, -71], [165, -77], [173, -79], [174, -83], [166, -86], [-160, -86], [-168, -83]],
    ],
  },
];

export interface ContinentSpec {
  id: ContinentId;
  name: string;
  animal: HedgeAnimal;
  /** The outlines of its lands in the garden, the mainland first. */
  lands: readonly (readonly Point2[])[];
  /** The middle of its mainland: a point well inside it. */
  middle: Point2;
}

/** Where a place in the atlas lies in the garden. */
export function inGarden(east: number, north: number): Point2 {
  return { x: GARDEN_MAP.x + (east - GARDEN_MAP.east) * GARDEN_MAP.scale, z: GARDEN_MAP.z - (north - GARDEN_MAP.north) * GARDEN_MAP.scale };
}

/** Whether a point lies inside an outline. */
export function inside(outline: readonly Point2[], x: number, z: number): boolean {
  let within = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i];
    const b = outline[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) within = !within;
  }
  return within;
}

/** How far a point is from the edge of an outline, whichever side it is on. */
function edgeDistance(outline: readonly Point2[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const d = distanceToSegment2D(x, z, outline[j].x, outline[j].z, outline[i].x, outline[i].z);
    if (d < best) best = d;
  }
  return best;
}

/** A lawn: one outline, whose it is, and the box it fits in. */
interface Lawn {
  continent: ContinentId;
  outline: readonly Point2[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** The point of a grid over an outline that lies furthest from its edge. */
function middleOf(outline: readonly Point2[]): Point2 {
  const xs = outline.map((p) => p.x);
  const zs = outline.map((p) => p.z);
  const [west, east, north, south] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  let best = { x: xs[0], z: zs[0] };
  let room = -1;
  for (let i = 1; i < 40; i++) {
    for (let j = 1; j < 40; j++) {
      const x = west + ((east - west) * i) / 40;
      const z = north + ((south - north) * j) / 40;
      const d = inside(outline, x, z) ? edgeDistance(outline, x, z) : -1;
      if (d > room) [best, room] = [{ x, z }, d];
    }
  }
  return best;
}

export const CONTINENTS: readonly ContinentSpec[] = ATLAS.map(({ id, name, animal, lands }) => {
  const outlines = lands.map((land) => land.map(([east, north]) => inGarden(east, north)));
  return { id, name, animal, lands: outlines, middle: middleOf(outlines[0]) };
});

const LAWNS: readonly Lawn[] = CONTINENTS.flatMap((c) =>
  c.lands.map((outline) => ({
    continent: c.id,
    outline,
    minX: Math.min(...outline.map((p) => p.x)),
    maxX: Math.max(...outline.map((p) => p.x)),
    minZ: Math.min(...outline.map((p) => p.z)),
    maxZ: Math.max(...outline.map((p) => p.z)),
  })),
);

export function continent(id: ContinentId): ContinentSpec {
  return CONTINENTS.find((c) => c.id === id)!;
}

/** The continent a point is on, or null in the water between them. */
export function continentAt(x: number, z: number): ContinentId | null {
  for (const lawn of LAWNS) {
    if (x < lawn.minX || x > lawn.maxX || z < lawn.minZ || z > lawn.maxZ) continue;
    if (inside(lawn.outline, x, z)) return lawn.continent;
  }
  return null;
}

/** The place on a continent's coast nearest to a point in the water, a little way in from the edge, and how far off the coast is. */
export function ashore(id: ContinentId, x: number, z: number): Point2 & { distance: number } {
  let [coastX, coastZ, distance] = [x, z, Infinity];
  for (const { outline } of LAWNS.filter((lawn) => lawn.continent === id)) {
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [a, b] = [outline[j], outline[i]];
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const along = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
      const [px, pz] = [a.x + along * dx, a.z + along * dz];
      const far = Math.hypot(x - px, z - pz);
      if (far < distance) [coastX, coastZ, distance] = [px, pz, far];
    }
  }
  // Straight on from there, or a little to one side where a cape runs out: as far in as there is land.
  const way = Math.atan2(coastX - x, coastZ - z);
  for (const inland of [0.8, 0.5, 0.3, 0.15, 0.05]) {
    for (let k = 0; k <= 48; k++) {
      const turn = way + Math.ceil(k / 2) * (k % 2 ? 1 : -1) * (Math.PI / 24);
      const at = { x: coastX + Math.sin(turn) * inland, z: coastZ + Math.cos(turn) * inland };
      if (continentAt(at.x, at.z) === id) return { ...at, distance };
    }
  }
  return { x: coastX, z: coastZ, distance };
}

/** The continent nearest to a point and how far off its shore is: 0 for one that is on it. Looks no further than `reach`. */
export function nearestContinent(x: number, z: number, reach = Infinity): { id: ContinentId; distance: number } | null {
  let best: { id: ContinentId; distance: number } | null = null;
  for (const lawn of LAWNS) {
    const bound = best ? best.distance : reach;
    if (Math.max(lawn.minX - x, x - lawn.maxX, lawn.minZ - z, z - lawn.maxZ) > bound) continue;
    if (inside(lawn.outline, x, z)) return { id: lawn.continent, distance: 0 };
    const distance = edgeDistance(lawn.outline, x, z);
    if (distance <= bound) best = { id: lawn.continent, distance };
  }
  return best;
}

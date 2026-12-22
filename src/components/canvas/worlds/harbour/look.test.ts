import { describe, expect, it } from "vitest";
import { WORLD } from "@/game/world/harbour/config";
import { BAY, PATHS, ROCK } from "@/game/world/harbour/sites";
import { shoreDistance, terrainHeight } from "@/game/world/harbour/terrain";
import type { Point2 } from "@/game/world/types";
import { quayShare, roadShare, shingleShare } from "./look";

type Reading = (x: number, z: number) => number;
interface Patch {
  what: string;
  x: readonly [number, number];
  z: readonly [number, number];
}

const reach = BAY.corner + 4;
/** The four rounded corners of the bay, and the shore of Puffin Rock. */
const SHORES: readonly Patch[] = [
  ...([-1, 1] as const).flatMap((sideX) =>
    ([-1, 1] as const).map((sideZ): Patch => {
      const [x, z] = [BAY.x + sideX * (BAY.halfX - BAY.corner), BAY.z + sideZ * (BAY.halfZ - BAY.corner)];
      return { what: `the corner ${sideX < 0 ? "west" : "east"} ${sideZ < 0 ? "north" : "south"}`, x: [Math.min(x, x + sideX * reach), Math.max(x, x + sideX * reach)], z: [Math.min(z, z + sideZ * reach), Math.max(z, z + sideZ * reach)] };
    }),
  ),
  { what: "Puffin Rock", x: [ROCK.x - 10, ROCK.x + 10], z: [ROCK.z - 10, ROCK.z + 10] },
];

/** Where the road turns off the quay, up the east shore and up the west: slantwise to the squares the ground is drawn in, where teeth are longest. */
const TURNS: readonly Patch[] = [
  { what: "the turn in the east", x: [38, 55], z: [10, 38] },
  { what: "the turn in the west", x: [-55, -38], z: [10, 38] },
];

/**
 * Places along the line where a reading of the ground passes a level, as the
 * ground is drawn: in squares of two flat triangles, with the reading right
 * at their corners and even between them.
 */
function drawnLine(reading: Reading, level: number, patch: Patch): Point2[] {
  const cell = WORLD.size / WORLD.segments;
  const first = (from: number) => Math.floor((from + WORLD.size / 2) / cell);
  const at = (i: number) => -WORLD.size / 2 + i * cell;
  const line: Point2[] = [];
  for (let ix = first(patch.x[0]); at(ix) < patch.x[1]; ix++) {
    for (let iz = first(patch.z[0]); at(iz) < patch.z[1]; iz++) {
      const [a, b, c, d] = [[ix, iz], [ix, iz + 1], [ix + 1, iz + 1], [ix + 1, iz]].map(([i, k]) => ({ x: at(i), z: at(k), over: reading(at(i), at(k)) - level }));
      for (const triangle of [[a, b, c], [a, c, d]]) {
        const ends = triangle.flatMap((p, i) => {
          const q = triangle[(i + 1) % 3];
          if (p.over < 0 === q.over < 0) return [];
          const t = p.over / (p.over - q.over);
          return [{ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }];
        });
        if (ends.length < 2) continue;
        for (let s = 0; s <= 4; s++) line.push({ x: ends[0].x + ((ends[1].x - ends[0].x) * s) / 4, z: ends[0].z + ((ends[1].z - ends[0].z) * s) / 4 });
      }
    }
  }
  return line;
}
/** How far from the water's edge each place on a line truly is: on a smooth shore, all are as far. */
const farOf = (line: readonly Point2[]) => line.map(({ x, z }) => shoreDistance(x, z));
/** How far a line along the shore goes in and out: the length of its saw-teeth. */
const teeth = (line: readonly Point2[]) => Math.max(...farOf(line)) - Math.min(...farOf(line));
const middle = (line: readonly Point2[]) => farOf(line).reduce((sum, far) => sum + far, 0) / line.length;
/** The furthest a drawn line strays from where the reading truly passes the level: half the length of its teeth, whichever way it runs. */
function strays(reading: Reading, level: number, patch: Patch): number {
  const STEP = 0.02;
  const steep = (x: number, z: number) => Math.hypot(reading(x + STEP, z) - reading(x - STEP, z), reading(x, z + STEP) - reading(x, z - STEP)) / (2 * STEP);
  return Math.max(...drawnLine(reading, level, patch).map(({ x, z }) => Math.abs(reading(x, z) - level) / steep(x, z)));
}

describe("the shore of the harbour, as it is drawn", () => {
  it.each(SHORES)("has a smooth water's edge, without saw-teeth: $what", (patch) => {
    const line = drawnLine(terrainHeight, WORLD.seaLevel, patch);
    expect(line.length).toBeGreaterThan(60);
    expect(teeth(line)).toBeLessThan(0.1);
    // And the water still comes up to where the boats and the jetties take its edge to be.
    expect(Math.abs(middle(line))).toBeLessThan(0.45);
  });

  it.each(SHORES)("runs from shingle into grass without saw-teeth: $what", (patch) => {
    const reading: Reading = (x, z) => shingleShare(x, z, terrainHeight(x, z));
    expect(teeth(drawnLine(reading, 0.5, patch))).toBeLessThan(0.2);
    for (const faint of [0.2, 0.8]) expect(teeth(drawnLine(reading, faint, patch)), `${faint}`).toBeLessThan(0.45);
  });

  it.each(TURNS)("runs from the quay's stone into grass without saw-teeth: $what", (patch) => {
    expect(strays(quayShare, 0.5, patch)).toBeLessThan(0.15);
  });

  it.each(TURNS)("runs from the dark under the road into what lies beside it without saw-teeth: $what", (patch) => {
    // The line has a true corner where the two ways meet, which the squares cut across.
    expect(strays(roadShare, 0.5, patch)).toBeLessThan(0.25);
  });

  it("is a beach by the water, and none of it reaches a road", () => {
    for (const x of [-44.2, 44.2]) for (const z of [-30, -10, 5]) expect(shingleShare(x, z, terrainHeight(x, z)), `${x},${z}`).toBeGreaterThan(0.9);
    for (const path of PATHS) for (const { x, z } of path.slice(1, -1)) expect(shingleShare(x, z, terrainHeight(x, z)), `${x},${z}`).toBe(0);
  });
});

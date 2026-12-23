import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { poseAt } from "@/game/world/track";
import { CASTLE, KITCHEN_GARDEN, MEADOW, MOAT } from "@/game/world/castle/sites";
import { WORLD } from "@/game/world/castle/config";
import { getScenery } from "@/game/world/castle/scenery";
import { COURSE, coastRadius, moatDistance, terrainHeight, terrainSlopeDegrees } from "@/game/world/castle/terrain";
import type { Point2 } from "@/game/world/types";
import { bankShare, CASTLE_LOOK } from "./look";
import { COURSE_PAINT, GROUND } from "./palette";

type Reading = (x: number, z: number) => number;
interface Patch {
  what: string;
  x: readonly [number, number];
  z: readonly [number, number];
}

/** The rounded corners of the moat, on its outer bank and on the castle's, where a line on the ground is likeliest to show teeth. */
const CORNERS: readonly Patch[] = (["outer", "inner"] as const).flatMap((bank) =>
  ([-1, 1] as const).flatMap((sideX) =>
    ([-1, 1] as const).map((sideZ): Patch => {
      const { halfX, halfZ, corner } = MOAT[bank];
      const [x, z] = [MOAT.x + sideX * (halfX - corner), MOAT.z + sideZ * (halfZ - corner)];
      const far = corner + 3;
      return { what: `the ${bank} corner ${sideX < 0 ? "west" : "east"} ${sideZ < 0 ? "north" : "south"}`, x: [Math.min(x, x + sideX * far), Math.max(x, x + sideX * far)], z: [Math.min(z, z + sideZ * far), Math.max(z, z + sideZ * far)] };
    }),
  ),
);

/** Places along the line where a reading of the ground passes a level, as the ground is drawn: in squares of two flat triangles. */
function drawnLine(reading: Reading, level: number, patch: Patch): Point2[] {
  const cell = WORLD.size / WORLD.segments;
  const first = (from: number) => Math.floor((from + WORLD.size / 2) / cell);
  const at = (i: number) => -WORLD.size / 2 + i * cell;
  const line: Point2[] = [];
  for (let ix = first(patch.x[0]); at(ix) < patch.x[1]; ix++) {
    for (let iz = first(patch.z[0]); at(iz) < patch.z[1]; iz++) {
      const [a, b, c, d] = [[ix, iz], [ix, iz + 1], [ix + 1, iz + 1], [ix + 1, iz]].map(([i, k]) => ({ x: at(i), z: at(k), over: reading(at(i), at(k)) - level }));
      for (const triangle of [[a, b, c], [a, c, d]]) {
        triangle.forEach((p, i) => {
          const q = triangle[(i + 1) % 3];
          if (p.over < 0 === q.over < 0) return;
          const t = p.over / (p.over - q.over);
          line.push({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });
        });
      }
    }
  }
  return line;
}
/** How far a drawn line along the moat goes in and out: the length of its saw-teeth. */
function teeth(line: readonly Point2[]): number {
  const far = line.map(({ x, z }) => moatDistance(x, z));
  return Math.max(...far) - Math.min(...far);
}

describe("the moat, as it is drawn", () => {
  it.each(CORNERS)("has a smooth water's edge, without saw-teeth: $what", (patch) => {
    const line = drawnLine(terrainHeight, WORLD.seaLevel, patch);
    expect(line.length).toBeGreaterThan(12);
    expect(teeth(line)).toBeLessThan(0.2);
  });

  it.each(CORNERS)("has its bank painted as smoothly: $what", (patch) => {
    const line = drawnLine((x, z) => bankShare(x, z), 0.5, patch);
    expect(line.length).toBeGreaterThan(12);
    expect(teeth(line)).toBeLessThan(0.3);
  });
});

const painted = (x: number, z: number, shade = 0): THREE.Color => {
  const color = new THREE.Color();
  CASTLE_LOOK.paintGround(color, { x, z, height: terrainHeight(x, z), steepness: 1 - Math.cos((terrainSlopeDegrees(x, z) * Math.PI) / 180), shade });
  return color;
};
const apart = (a: THREE.Color, b: THREE.Color) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
/** The name of the ground's colour a place is painted nearest to. */
const nearest = (color: THREE.Color) =>
  (Object.keys(GROUND) as (keyof typeof GROUND)[]).reduce((best, name) => (apart(color, new THREE.Color(GROUND[name])) < apart(color, new THREE.Color(GROUND[best])) ? name : best));

describe("the paint on the castle's ground", () => {
  it("has a lawn inside the walls, soil in the kitchen garden, the mown course, reeds and mud by the moat, and sand by the sea", () => {
    expect(["lawn", "lawnDeep"]).toContain(nearest(painted(-15, 0)));
    expect(nearest(painted(KITCHEN_GARDEN.x, KITCHEN_GARDEN.z))).toBe("soil");
    // Under the course the ground is the colour of the course, so that nothing shows where one ends and the other begins.
    const start = poseAt(COURSE, 10);
    expect(apart(painted(start.x, start.z), new THREE.Color(COURSE_PAINT.light).lerp(new THREE.Color(COURSE_PAINT.dark), 0.5))).toBeLessThan(0.06);
    expect(["mown", "mownDark", "lawn"]).toContain(nearest(painted(MEADOW.x, MEADOW.z)));
    expect(nearest(painted(0, MOAT.z - 31))).toBe("moatBed");
    const south = coastRadius(Math.PI / 2);
    expect(nearest(painted(0, south * 0.931))).toBe("sand");
    expect(["sand", "wetSand"]).toContain(nearest(painted(0, south * 0.975)));
    expect(nearest(painted(0, south + 8))).toBe("seaBed");
  });

  it("is darker under a tree, and there is shade under every tree, boulder and tower", () => {
    const { r, g, b } = painted(-60, -40);
    const shaded = painted(-60, -40, 0.3);
    expect(shaded.r + shaded.g + shaded.b).toBeLessThan(r + g + b - 0.05);
    const spots = CASTLE_LOOK.shadeSpots();
    const { trees, rocks } = getScenery();
    for (const thing of [...trees, ...rocks.filter((rock) => rock.solid), { x: CASTLE.west, z: CASTLE.north }]) {
      expect(spots.some((spot) => Math.hypot(spot.x - thing.x, spot.z - thing.z) < 0.01 && spot.radius > 0.5)).toBe(true);
    }
  });

  it("runs every colour into the next, so that no edge has teeth like a saw", () => {
    const cell = WORLD.size / WORLD.segments;
    let most = 0;
    for (let x = -96; x < 96; x += cell) {
      let before: THREE.Color | null = null;
      for (let z = -96; z < 96; z += cell) {
        const here = painted(x, z);
        if (before) most = Math.max(most, apart(here, before));
        before = here;
      }
    }
    expect(most).toBeLessThan(0.33);
  }, 30000);
});

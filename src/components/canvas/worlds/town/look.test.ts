import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { pathsDistance, polylineDistance } from "@/game/world/curves";
import { DIGGER_SHED, HOME, HOUSES, LODGE } from "@/game/world/town/layout";
import { BUSH_SIZE, TREE_SIZE, getScenery } from "@/game/world/town/scenery";
import {
  CRANE_PLOT,
  DIGGER_BAY_GROUND,
  NEW_ROAD_GROUND,
  PATHS,
  PAVED,
  PIPE_YARD,
  POND,
  QUARRY,
  RAMP_RUN,
  SCALE_YARD,
  SQUARE,
  STREAM,
  STREET,
  STREETS,
  type LevelRect,
} from "@/game/world/town/sites";
import { coastRadius, terrainHeight } from "@/game/world/town/terrain";
import { apart, blueness, lightness } from "@/test/colours";
import { BLOB_SHADOW_OPACITY } from "../../lib/materials";
import { TOWN_LOOK } from "./look";
import { GROUND } from "./palette";

/** How steep the ground is at a point, as the terrain works it out: nothing on the level. */
function steepnessAt(x: number, z: number): number {
  const step = 0.5;
  const slopeX = (terrainHeight(x + step, z) - terrainHeight(x - step, z)) / (2 * step);
  const slopeZ = (terrainHeight(x, z + step) - terrainHeight(x, z - step)) / (2 * step);
  return 1 - 1 / Math.hypot(1, slopeX, slopeZ);
}

/** The colour the ground is painted at a point, with as much shade on it as asked. */
function painted(x: number, z: number, shade = 0): THREE.Color {
  const color = new THREE.Color();
  TOWN_LOOK.paintGround(color, { x, z, height: terrainHeight(x, z), steepness: steepnessAt(x, z), shade });
  return color;
}

/** Which of these colours a painted colour is nearest. */
const nearest = (colour: THREE.Color, ...hexes: string[]) => hexes.reduce((best, hex) => (apart(colour, hex) < apart(colour, best) ? hex : best));

/** How far a colour is from the nearest of these. */
const nearestApart = (colour: THREE.Color, ...hexes: string[]) => apart(colour, nearest(colour, ...hexes));

const GRASSES = [GROUND.grass, GROUND.grassDeep];
const DIRTS = [GROUND.dirt, GROUND.dirtDark];

/** The grounds paved pale like the streets: the town square, and the bay in front of the digger's shed. */
const PALE: readonly LevelRect[] = [SQUARE, DIGGER_BAY_GROUND];
/** The grounds of packed earth: the quarry, and every yard where a game is played, the pipe yard's trench in the square among them. */
const DIRT: readonly LevelRect[] = [QUARRY.ground, CRANE_PLOT.ground, SCALE_YARD.ground, RAMP_RUN.ground, NEW_ROAD_GROUND, PIPE_YARD.ground];

/** How far outside a ground a point is: nothing inside it. */
const outsideRect = (rect: LevelRect, x: number, z: number) =>
  Math.hypot(Math.max(rect.west - x, 0, x - rect.east), Math.max(rect.north - z, 0, z - rect.south));

/** How far a point is from the nearest of these grounds: nothing inside one. */
const fromRects = (rects: readonly LevelRect[], x: number, z: number) => Math.min(...rects.map((rect) => outsideRect(rect, x, z)));

/** How far a point is from the building work: from the edge of the nearest street, or of the nearest paved ground or yard. */
const fromWork = (x: number, z: number) => Math.max(0, Math.min(pathsDistance(STREETS, x, z) - STREET.halfWidth, fromRects([...PALE, ...DIRT], x, z)));

/** How far out to sea a point is: 1 at the water's edge. */
const coastward = (x: number, z: number) => Math.hypot(x, z) / coastRadius(Math.atan2(z, x));

/** Points all over the island, a few steps apart. */
function everywhere(): { x: number; z: number }[] {
  const points: { x: number; z: number }[] = [];
  for (let x = -100; x <= 100; x += 3.1) for (let z = -100; z <= 100; z += 3.1) points.push({ x: x + 0.3, z: z - 0.2 });
  return points;
}

/** Open grass: level land away from the streets, the yards, the footpaths, the sand hill, the pond, the stream and the sea. */
const openGrass = everywhere().filter(
  ({ x, z }) =>
    coastward(x, z) < 0.75 &&
    pathsDistance(STREETS, x, z) > STREET.halfWidth + 1 &&
    fromRects([...PALE, ...DIRT], x, z) > 2 &&
    pathsDistance(PATHS, x, z) > 2.5 &&
    Math.hypot(x - QUARRY.hill.x, z - QUARRY.hill.z) > QUARRY.hill.radius * 0.95 &&
    Math.hypot(x - POND.x, z - POND.z) > POND.radius + POND.shore + 2 &&
    polylineDistance(STREAM.points, x, z) > STREAM.halfWidth + STREAM.bank + 1.5,
);

describe("the paint on the ground of Builder's Town", () => {
  it("paints the streets and squares pale, the quarry and yards dirt-brown and the rest grass", () => {
    // Every paved ground is one or the other.
    for (const rect of PAVED) expect(PALE.includes(rect) || DIRT.includes(rect), JSON.stringify(rect)).toBe(true);

    // Down the middle of every street and well inside its kerbs: pale. Where a street runs into a yard, the yard's earth is what shows.
    let paved = 0;
    for (const street of STREETS) {
      for (let i = 0; i + 1 < street.length; i++) {
        const [a, b] = [street[i], street[i + 1]];
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        const [ux, uz] = [(b.x - a.x) / length, (b.z - a.z) / length];
        for (let along = 0; along <= length; along += 1.5) {
          for (const side of [-(STREET.halfWidth - 1.8), 0, STREET.halfWidth - 1.8]) {
            const [x, z] = [a.x + ux * along - uz * side, a.z + uz * along + ux * side];
            if (fromRects(DIRT, x, z) < 1.5) continue;
            expect(apart(painted(x, z), GROUND.paving), `the street at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.02);
            paved += 1;
          }
        }
      }
    }
    expect(paved).toBeGreaterThan(300);

    // The square and the digger's bay, well inside their edges, all but the pipe yard's trench.
    for (const rect of PALE) {
      for (let x = rect.west + 1.8; x <= rect.east - 1.8; x += 1.4) {
        for (let z = rect.north + 1.8; z <= rect.south - 1.8; z += 1.4) {
          if (fromRects(DIRT, x, z) < 1.5) continue;
          expect(apart(painted(x, z), GROUND.paving), `at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.02);
        }
      }
    }

    // The quarry and every yard, right out to their edges: packed earth, lighter here and darker there.
    const yard: THREE.Color[] = [];
    for (const rect of DIRT) {
      for (let x = rect.west + 0.3; x <= rect.east - 0.3; x += 1.1) {
        for (let z = rect.north + 0.3; z <= rect.south - 0.3; z += 1.1) {
          const colour = painted(x, z);
          expect(nearestApart(colour, ...DIRTS), `at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.04);
          yard.push(colour);
        }
      }
    }
    const darker = yard.filter((colour) => nearest(colour, ...DIRTS) === GROUND.dirtDark).length / yard.length;
    expect(darker).toBeGreaterThan(0.1);
    expect(darker).toBeLessThan(0.7);

    // Everywhere else: grass.
    expect(openGrass.length).toBeGreaterThan(600);
    for (const { x, z } of openGrass) expect(nearestApart(painted(x, z), ...GRASSES), `at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.04);
  });

  it("keeps the pale of the streets under them, so it never spreads onto the verges", () => {
    let checked = 0;
    for (const street of STREETS) {
      for (let i = 0; i + 1 < street.length; i++) {
        const [a, b] = [street[i], street[i + 1]];
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        const [ux, uz] = [(b.x - a.x) / length, (b.z - a.z) / length];
        for (let along = 1; along < length; along += 1.5) {
          for (const side of [-1, 1]) {
            const out = STREET.halfWidth + 0.5;
            const [x, z] = [a.x + ux * along - uz * side * out, a.z + uz * along + ux * side * out];
            if (pathsDistance(STREETS, x, z) < out - 0.05 || fromRects([...PALE, ...DIRT], x, z) < 2 || pathsDistance(PATHS, x, z) < 2.5) continue;
            expect(nearestApart(painted(x, z), ...GRASSES), `beside the street at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.04);
            checked += 1;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(80);
  });

  it("grows the grass greener away from the building work", () => {
    const near = openGrass.filter(({ x, z }) => fromWork(x, z) < 7);
    const far = openGrass.filter(({ x, z }) => fromWork(x, z) > 30);
    expect(near.length).toBeGreaterThan(80);
    expect(far.length).toBeGreaterThan(80);
    const share = (points: { x: number; z: number }[], of: string) => points.filter(({ x, z }) => nearest(painted(x, z), ...GRASSES) === of).length / points.length;
    expect(share(near, GROUND.grass)).toBeGreaterThan(0.8);
    expect(share(far, GROUND.grassDeep)).toBeGreaterThan(0.8);
  });

  it("heaps the sand hill behind the quarry in sand, with grass at its foot", () => {
    const hill = QUARRY.hill;
    for (const [dx, dz] of [[0, 0], [3, 0], [0, -4], [-4, 2], [2, 4], [-5, -5]]) {
      expect(apart(painted(hill.x + dx, hill.z + dz), GROUND.sand), `${dx}, ${dz} from its top`).toBeLessThan(0.03);
    }
    let foot = 0;
    for (let a = 0; a < 16; a++) {
      const reach = hill.radius + 2;
      const [x, z] = [hill.x + Math.cos((a * Math.PI) / 8) * reach, hill.z + Math.sin((a * Math.PI) / 8) * reach];
      if (!openGrass.some((p) => Math.hypot(p.x - x, p.z - z) < 4) || fromRects(DIRT, x, z) < 2) continue;
      expect(nearestApart(painted(x, z), ...GRASSES), `at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.04);
      foot += 1;
    }
    expect(foot).toBeGreaterThan(5);
  });

  it("browns to mud at the edge of the pond and the stream, pales to a beach by the sea, and is blue-green under the water", () => {
    expect(apart(painted(POND.x, POND.z), GROUND.pondBed)).toBeLessThan(0.04);
    expect(apart(painted(POND.x + 3, POND.z - 2), GROUND.pondBed)).toBeLessThan(0.04);
    // Round the pond, and along both banks of the stream inland, wherever the ground has sloped down nearly to the water.
    const edges: { x: number; z: number }[] = [];
    for (let a = 0; a < 48; a++) {
      for (let out = POND.radius - 1; out <= POND.radius + POND.shore; out += 0.25) edges.push({ x: POND.x + Math.cos((a * Math.PI) / 24) * out, z: POND.z + Math.sin((a * Math.PI) / 24) * out });
    }
    STREAM.points.forEach((a, i) => {
      const b = STREAM.points[i + 1];
      if (!b) return;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      for (let along = 0; along <= length; along += 1) {
        for (let out = STREAM.halfWidth - 1; out <= STREAM.halfWidth + STREAM.bank; out += 0.25) {
          for (const side of [-1, 1]) edges.push({ x: a.x + ((b.x - a.x) * along) / length - ((b.z - a.z) / length) * out * side, z: a.z + ((b.z - a.z) * along) / length + ((b.x - a.x) / length) * out * side });
        }
      }
    });
    let banks = 0;
    for (const { x, z } of edges) {
      const h = terrainHeight(x, z);
      if (h < 0.25 || h > 0.55 || coastward(x, z) > 0.6) continue;
      expect(apart(painted(x, z), GROUND.bank), `the bank at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.05);
      banks += 1;
    }
    let beach = 0;
    for (const { x, z } of everywhere()) {
      const h = terrainHeight(x, z);
      if (h < 0.25 || h > 0.55) continue;
      if (coastward(x, z) > 0.9) {
        expect(nearestApart(painted(x, z), GROUND.shore, GROUND.wetShore), `the beach at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(0.06);
        beach += 1;
      }
    }
    expect(banks).toBeGreaterThan(40);
    expect(beach).toBeGreaterThan(20);
    expect(apart(painted(0, 108), GROUND.seaBed)).toBeLessThan(0.04);
    expect(apart(painted(-106, 10), GROUND.seaBed)).toBeLessThan(0.04);
  });
});

describe("the shade baked into the ground of Builder's Town", () => {
  it("darkens the ground under trees and houses", () => {
    const { trees, bushes, rocks } = getScenery();
    const spots = TOWN_LOOK.shadeSpots();
    const under = (thing: { x: number; z: number }) => spots.find((spot) => Math.hypot(spot.x - thing.x, spot.z - thing.z) < 0.01);
    const boulders = rocks.filter((rock) => rock.solid);
    const buildings = [...HOUSES, HOME, DIGGER_SHED, LODGE];
    expect(trees.length).toBeGreaterThan(10);
    for (const tree of trees) expect(under(tree)?.radius ?? 0, `the tree at ${tree.x}, ${tree.z}`).toBeGreaterThan(TREE_SIZE[tree.kind].reach * tree.scale);
    for (const bush of bushes) expect(under(bush)?.radius ?? 0, `the bush at ${bush.x}, ${bush.z}`).toBeGreaterThan(BUSH_SIZE.reach * bush.scale * 0.9);
    for (const boulder of boulders) expect(under(boulder), `the boulder at ${boulder.x}, ${boulder.z}`).toBeDefined();
    for (const building of buildings) expect(under(building)?.radius ?? 0, `the building at ${building.x}, ${building.z}`).toBeGreaterThan(building.radius);
    expect(spots).toHaveLength(trees.length + bushes.length + boulders.length + buildings.length);
    // Pebbles throw none.
    const pebble = rocks.find((rock) => !rock.solid);
    if (pebble) expect(under(pebble)).toBeUndefined();

    // The shade itself is a deeper, cooler green.
    const spot = openGrass[37];
    const [sunny, shady] = [painted(spot.x, spot.z), painted(spot.x, spot.z, 0.3)];
    expect(lightness(shady)).toBeLessThan(lightness(sunny) - 0.04);
    expect(apart(shady, GROUND.grassShade)).toBeLessThan(apart(sunny, GROUND.grassShade));
  });
});

describe("the soft shadows of Builder's Town, on the lowest graphics setting", () => {
  /** A colour as it looks under a soft shadow at its darkest: the two mixed as the screen mixes them, in the colours it shows. */
  function shadowed(ground: string): THREE.Color {
    const under = new THREE.Color(ground).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
    const over = new THREE.Color(TOWN_LOOK.blobShadow).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
    const mix = (a: number, b: number) => a + (b - a) * BLOB_SHADOW_OPACITY;
    return new THREE.Color().setRGB(mix(under.r, over.r), mix(under.g, over.g), mix(under.b, over.b), THREE.SRGBColorSpace);
  }

  it("darken whatever they fall on: the grass, the paving, the dirt and the sand alike", () => {
    for (const ground of [...GRASSES, GROUND.paving, ...DIRTS, GROUND.sand, GROUND.path]) {
      expect(lightness(shadowed(ground)), ground).toBeLessThan(lightness(ground) - 0.06);
    }
  });

  it("make the grass cooler as well as deeper, the way the shade baked into it does", () => {
    for (const grass of GRASSES) expect(blueness(shadowed(grass)), grass).toBeGreaterThan(blueness(grass));
  });
});

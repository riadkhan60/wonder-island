import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { pathsDistance, waysTo } from "@/game/world/curves";
import { GROTTO, HOME, NPCS } from "@/game/world/peaks/layout";
import { RUN_FINISH, RUN_TRACK, runCover } from "@/game/world/peaks/run";
import { getScenery } from "@/game/world/peaks/scenery";
import { LAKE, MEADOW, MOUNTAIN, PATHS, STATIONS } from "@/game/world/peaks/sites";
import { coastRadius, crestDistance, lakeDistance, mountainRise, pathDistance, snowCover, terrainHeight } from "@/game/world/peaks/terrain";
import { poseAt } from "@/game/world/track";
import { apart, blueness, lightness } from "@/test/colours";
import { PEAKS_LOOK } from "./look";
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
  PEAKS_LOOK.paintGround(color, { x, z, height: terrainHeight(x, z), steepness: steepnessAt(x, z), shade });
  return color;
}

/** Which of these colours a painted colour is nearest. */
const nearest = (colour: THREE.Color, ...hexes: string[]) => hexes.reduce((best, hex) => (apart(colour, hex) < apart(colour, best) ? hex : best));

/** How far a colour is from the nearest of these. */
const nearestApart = (colour: THREE.Color, ...hexes: string[]) => apart(colour, nearest(colour, ...hexes));

const GRASSES = [GROUND.grass, GROUND.grassLight, GROUND.grassDeep];
const SNOWS = [GROUND.snow, GROUND.snowCool, GROUND.snowWarm];

/** Points all over the island, a few steps apart. */
function everywhere(): { x: number; z: number }[] {
  const points: { x: number; z: number }[] = [];
  for (let x = -90; x <= 90; x += 3.5) for (let z = -90; z <= 90; z += 3.5) points.push({ x: x + 0.3, z: z - 0.2 });
  return points;
}

const onLand = everywhere().filter(({ x, z }) => Math.hypot(x, z) < coastRadius(Math.atan2(z, x)) * 0.75);

const inMeadowField = (x: number, z: number, margin: number) => Math.abs(x - MEADOW.x) < MEADOW.halfWidth + margin && Math.abs(z - MEADOW.z) < MEADOW.halfDepth + margin;

/** The little ways that lead from a trail to a friend beside it, and to the cable car. */
const LITTLE_WAYS = waysTo(PATHS, [...NPCS, STATIONS.cable]);

/** Open meadow: low down, away from the trails, the run, the lake, the lambs' meadow and the grotto. */
const openMeadow = onLand.filter(
  ({ x, z }) =>
    mountainRise(x, z) < 0.05 &&
    pathDistance(x, z) > 4 &&
    pathsDistance(LITTLE_WAYS, x, z) > 3 &&
    runCover(x, z) === 0 &&
    snowCover(x, z) === 0 &&
    lakeDistance(x, z) > LAKE.radius + LAKE.shore + 3 &&
    !inMeadowField(x, z, 3) &&
    Math.hypot(x - GROTTO.x, z - GROTTO.z) > GROTTO.radius + 3,
);

describe("the paint on the ground of Breezy Peaks", () => {
  it("is fresh green grass out on the meadows, lighter here and deeper there", () => {
    expect(openMeadow.length).toBeGreaterThan(250);
    const colours = openMeadow.map(({ x, z }) => painted(x, z));
    for (const colour of colours) expect(nearestApart(colour, ...GRASSES)).toBeLessThan(0.05);
    // Not one flat colour: a good part of it is lighter, and a good part deeper.
    const share = (of: string) => colours.filter((colour) => nearest(colour, ...GRASSES) === of).length / colours.length;
    expect(share(GROUND.grassLight)).toBeGreaterThan(0.1);
    expect(share(GROUND.grassDeep)).toBeGreaterThan(0.1);
    expect(share(GROUND.grass)).toBeGreaterThan(0.2);
  });

  it("is white snow all along the crest, the top of the mountain", () => {
    let checked = 0;
    for (const { x, z } of onLand) {
      if (crestDistance(x, z) > MOUNTAIN.crestWidth || pathDistance(x, z) < 3 || runCover(x, z) > 0) continue;
      const colour = painted(x, z);
      expect(nearestApart(colour, ...SNOWS), `at ${x}, ${z}`).toBeLessThan(0.05);
      expect(lightness(colour), `at ${x}, ${z}`).toBeGreaterThan(0.88);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(15);
  });

  it("runs a ribbon of packed snow from the start gate to the finish, even across the green meadow at the bottom", () => {
    for (let along = 1; along <= RUN_FINISH; along += 2) {
      const pose = poseAt(RUN_TRACK, along);
      expect(apart(painted(pose.x, pose.z), GROUND.run), `on the run ${along} m down`).toBeLessThan(0.05);
    }
    // Down on the meadow it is green beside the run.
    let besides = 0;
    for (let along = 50; along <= RUN_FINISH; along += 2) {
      const pose = poseAt(RUN_TRACK, along);
      for (const side of [-9, 9]) {
        const [x, z] = [pose.x - pose.dirZ * side, pose.z + pose.dirX * side];
        if (snowCover(x, z) > 0 || pathDistance(x, z) < 3) continue;
        expect(nearestApart(painted(x, z), ...GRASSES, GROUND.grassShade), `beside the run at ${x}, ${z}`).toBeLessThan(0.08);
        besides += 1;
      }
    }
    expect(besides).toBeGreaterThan(4);
  });

  it("marks every trail in trodden earth on the grass, and in trodden snow where it climbs into the snow", () => {
    let earth = 0;
    let snow = 0;
    for (const path of PATHS) {
      for (let i = 0; i + 1 < path.length; i++) {
        const [a, b] = [path[i], path[i + 1]];
        for (const along of [0.3, 0.5, 0.7]) {
          const [x, z] = [a.x + (b.x - a.x) * along, a.z + (b.z - a.z) * along];
          if (terrainHeight(x, z) < 0.9 || runCover(x, z) > 0 || Math.hypot(x - GROTTO.x, z - GROTTO.z) < GROTTO.radius + 1) continue;
          const white = snowCover(x, z);
          if (white < 0.05) {
            expect(apart(painted(x, z), GROUND.earth), `trail at ${x}, ${z}`).toBeLessThan(0.05);
            earth += 1;
          } else if (white > 0.95) {
            expect(apart(painted(x, z), GROUND.trodden), `snowy trail at ${x}, ${z}`).toBeLessThan(0.05);
            snow += 1;
          }
        }
      }
    }
    expect(earth).toBeGreaterThan(40);
    expect(snow).toBeGreaterThan(3);
  });

  it("shows bare rock in patches on the steep sides of the mountain, and none out on the meadows", () => {
    const steepSides = onLand.filter(({ x, z }) => {
      const rise = mountainRise(x, z);
      return rise > 0.3 && rise < 0.55 && steepnessAt(x, z) > 0.13 && snowCover(x, z) === 0 && pathDistance(x, z) > 3;
    });
    expect(steepSides.length).toBeGreaterThan(40);
    const rocky = steepSides.filter(({ x, z }) => nearestApart(painted(x, z), GROUND.rock, GROUND.rockDark) < 0.06);
    // Patches, not a coat: some of the steep ground is rock, and the rest is still grass.
    expect(rocky.length / steepSides.length).toBeGreaterThan(0.15);
    expect(rocky.length / steepSides.length).toBeLessThan(0.75);
    for (const { x, z } of openMeadow) expect(nearestApart(painted(x, z), GROUND.rock, GROUND.rockDark), `at ${x}, ${z}`).toBeGreaterThan(0.1);
  });

  it("lays glittering lilac sand on the floor of the crystal grotto", () => {
    for (let r = 0; r <= 2.5; r += 1.25) {
      for (let a = 0; a < 6; a++) {
        const [x, z] = [GROTTO.x + Math.cos(a) * r, GROTTO.z + Math.sin(a) * r];
        expect(apart(painted(x, z), GROUND.grotto), `at ${x}, ${z}`).toBeLessThan(0.06);
      }
    }
  });

  it("paints the lambs' meadow inside its fence a lighter green than the grass outside", () => {
    let checked = 0;
    for (let dx = -MEADOW.halfWidth + 1.5; dx <= MEADOW.halfWidth - 1.5; dx += 2.5) {
      for (let dz = -MEADOW.halfDepth + 1.5; dz <= MEADOW.halfDepth - 1.5; dz += 2.5) {
        const [x, z] = [MEADOW.x + dx, MEADOW.z + dz];
        if (pathDistance(x, z) < 3) continue;
        expect(apart(painted(x, z), GROUND.meadow), `at ${x}, ${z}`).toBeLessThan(0.03);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(15);
  });

  it("turns turquoise under the lake, pebbly round its shore, and blue under the sea", () => {
    expect(apart(painted(LAKE.x, LAKE.z), GROUND.lakeBed)).toBeLessThan(0.05);
    expect(apart(painted(LAKE.x + 2, LAKE.z - 3), GROUND.lakeBed)).toBeLessThan(0.05);
    // A step out of the water, the shore is pebbles, not grass.
    const edge = LAKE.radius + 1.6;
    let shore = 0;
    for (let a = 0; a < 8; a++) {
      const [x, z] = [LAKE.x + Math.cos(a * 0.8) * edge, LAKE.z + Math.sin(a * 0.8) * edge];
      if (pathDistance(x, z) < 2.5 || terrainHeight(x, z) < 0.05) continue;
      expect(nearestApart(painted(x, z), GROUND.shore, GROUND.wetShore), `at ${x}, ${z}`).toBeLessThan(0.08);
      shore += 1;
    }
    expect(shore).toBeGreaterThan(3);
    // Far out in the sea.
    expect(apart(painted(0, 105), GROUND.seaBed)).toBeLessThan(0.05);
    expect(apart(painted(105, 0), GROUND.seaBed)).toBeLessThan(0.05);
  });

  it("lays soft shade: a deeper green on the grass and a blue on the snow", () => {
    const meadow = openMeadow[17];
    const [sunny, shady] = [painted(meadow.x, meadow.z), painted(meadow.x, meadow.z, 0.3)];
    expect(lightness(shady)).toBeLessThan(lightness(sunny) - 0.03);
    expect(apart(shady, GROUND.grassShade)).toBeLessThan(apart(sunny, GROUND.grassShade));
    const crest = { x: 0, z: -26 };
    const [bright, shaded] = [painted(crest.x, crest.z), painted(crest.x, crest.z, 0.3)];
    expect(lightness(shaded)).toBeLessThan(lightness(bright) - 0.02);
    expect(blueness(shaded)).toBeGreaterThan(blueness(bright));
  });
});

describe("the shade baked into the ground of Breezy Peaks", () => {
  it("falls under every tree, every bamboo clump and every boulder, and round the chalet", () => {
    const { trees, bamboo, rocks } = getScenery();
    const spots = PEAKS_LOOK.shadeSpots();
    const shaded = (x: number, z: number) => spots.some((spot) => Math.hypot(spot.x - x, spot.z - z) < 0.01);
    for (const thing of [...trees, ...bamboo, ...rocks.filter((rock) => rock.solid), HOME]) expect(shaded(thing.x, thing.z), `at ${thing.x}, ${thing.z}`).toBe(true);
    // No shade where a game starts.
    for (const station of [STATIONS.yuki, STATIONS.chimes]) expect(shaded(station.x, station.z)).toBe(false);
  });
});

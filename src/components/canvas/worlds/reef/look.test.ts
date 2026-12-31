import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { pathsDistance, waysTo } from "@/game/world/curves";
import {
  ANCHOR,
  ARCH_PILLARS,
  BRAIN_CORALS,
  CHEST,
  DEN,
  GANGPLANK,
  GIANT_ANEMONES,
  GIANT_CLAM,
  HELMET,
  HOME,
  NPCS,
  SEAHORSES,
  SHIP,
  TABLE_CORALS,
  VENTS,
} from "@/game/world/reef/layout";
import { getScenery } from "@/game/world/reef/scenery";
import { KELP_FOREST, PATHS, RIDGE, STATIONS } from "@/game/world/reef/sites";
import { coastRadius, pathDistance, ridgeDistance, ridgeLift, terrainHeight } from "@/game/world/reef/terrain";
import { apart, blueness, lightness } from "@/test/colours";
import { FRIENDS } from "../../lib/palette";
import { solidMaterial } from "../../lib/materials";
import { REEF_LOOK } from "./look";
import { GARDEN_SAND, GROUND } from "./palette";

/** The colour the floor is painted at a point, with as much shade on it as asked. */
function painted(x: number, z: number, shade = 0): THREE.Color {
  const step = 0.5;
  const slopeX = (terrainHeight(x + step, z) - terrainHeight(x - step, z)) / (2 * step);
  const slopeZ = (terrainHeight(x, z + step) - terrainHeight(x, z - step)) / (2 * step);
  const color = new THREE.Color();
  REEF_LOOK.paintGround(color, { x, z, height: terrainHeight(x, z), steepness: 1 - 1 / Math.hypot(1, slopeX, slopeZ), shade });
  return color;
}

const fromForest = (x: number, z: number) => Math.hypot(x - KELP_FOREST.x, z - KELP_FOREST.z);

/** Points all over the reef, a few steps apart. */
function everywhere(): { x: number; z: number }[] {
  const points: { x: number; z: number }[] = [];
  for (let x = -84; x <= 84; x += 3.5) for (let z = -84; z <= 84; z += 3.5) points.push({ x: x + 0.3, z: z - 0.2 });
  return points;
}

/** The little ways that lead from a trail to a friend beside it. */
const LITTLE_WAYS = waysTo(PATHS, NPCS);

const inGarden = (x: number, z: number) => getScenery().gardens.some((garden) => Math.hypot(garden.x - x, garden.z - z) < 5);

/** Open sand: well inside the reef, away from the trails, the ridge, the kelp forest and the coloured sand of the gardens. */
const openSand = everywhere().filter(
  ({ x, z }) =>
    Math.hypot(x, z) < coastRadius(Math.atan2(z, x)) * 0.72 &&
    pathDistance(x, z) > 4 &&
    pathsDistance(LITTLE_WAYS, x, z) > 4 &&
    ridgeDistance(x, z) > RIDGE.footWidth + 2 &&
    fromForest(x, z) > KELP_FOREST.radius + 6 &&
    !inGarden(x, z),
);

describe("the paint on the floor of Sparkle Reef", () => {
  it("is pale sand out in the open, lighter here and a shade deeper there", () => {
    expect(openSand.length).toBeGreaterThan(200);
    const colours = openSand.map(({ x, z }) => painted(x, z));
    for (const colour of colours) {
      expect(apart(colour, GROUND.sand)).toBeLessThan(0.06);
      expect(blueness(colour)).toBeLessThan(-0.015);
    }
    // Taken all together it is the colour of sand...
    const mean = new THREE.Color(0, 0, 0);
    for (const colour of colours) mean.add(colour.clone().multiplyScalar(1 / colours.length));
    expect(apart(mean, GROUND.sand)).toBeLessThan(0.015);
    // ...but not one flat colour: a good part of it is washed lighter, and a good part lies a shade deeper.
    const nearest = (colour: THREE.Color) => [GROUND.sand, GROUND.sandLight, GROUND.sandDeep].sort((a, b) => apart(colour, a) - apart(colour, b))[0];
    const share = (of: string) => colours.filter((colour) => nearest(colour) === of).length / colours.length;
    expect(share(GROUND.sandLight)).toBeGreaterThan(0.1);
    expect(share(GROUND.sandDeep)).toBeGreaterThan(0.1);
    expect(share(GROUND.sand)).toBeGreaterThan(0.25);
  });

  it("is a shade deeper on a slope, which gives the mounds their shape", () => {
    let lightPlaces = 0;
    for (const { x, z } of openSand) {
      const height = terrainHeight(x, z);
      const [level, sloping] = [new THREE.Color(), new THREE.Color()];
      REEF_LOOK.paintGround(level, { x, z, height, steepness: 0, shade: 0 });
      REEF_LOOK.paintGround(sloping, { x, z, height, steepness: 0.14, shade: 0 });
      // Whatever the sand is like on the level, on a slope it is near enough the deeper sand: nothing like the shade under a rock.
      expect(apart(sloping, GROUND.sandDeep), `at ${x}, ${z}`).toBeLessThan(0.03);
      // And where the level sand is not deep already, the slope is plainly darker than it.
      if (lightness(level) < lightness(GROUND.sand)) continue;
      expect(lightness(sloping), `at ${x}, ${z}`).toBeLessThan(lightness(level) - 0.015);
      lightPlaces += 1;
    }
    expect(lightPlaces).toBeGreaterThan(100);
  });

  it("marks every trail in pink coral sand from end to end, and only the trail", () => {
    let checked = 0;
    for (const path of PATHS) {
      for (let i = 0; i + 1 < path.length; i++) {
        const [a, b] = [path[i], path[i + 1]];
        const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        expect(apart(painted(middle.x, middle.z), GROUND.trail), `trail at ${middle.x}, ${middle.z}`).toBeLessThan(0.04);
        const beside = (side: number) => ({ x: middle.x + (-(b.z - a.z) / length) * side, z: middle.z + ((b.x - a.x) / length) * side });
        // It is wide enough to see from above and to walk along: as pink a step from its middle as on it.
        for (const side of [-0.7, 0.7]) {
          expect(apart(painted(beside(side).x, beside(side).z), GROUND.trail), `the trail's side at ${beside(side).x}, ${beside(side).z}`).toBeLessThan(0.04);
        }
        // Five steps to either side there is no pink, unless another trail runs there.
        for (const side of [-5, 5]) {
          const off = beside(side);
          if (pathDistance(off.x, off.z) < 4) continue;
          expect(apart(painted(off.x, off.z), GROUND.trail), `beside the trail at ${off.x}, ${off.z}`).toBeGreaterThan(0.06);
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(60);
  });

  it("paints the coral ridge lilac, palest along its top", () => {
    let sides = 0;
    for (let i = 0; i + 1 < RIDGE.line.length; i++) {
      const [a, b] = [RIDGE.line[i], RIDGE.line[i + 1]];
      for (const along of [0.25, 0.5, 0.75]) {
        const top = { x: a.x + (b.x - a.x) * along, z: a.z + (b.z - a.z) * along };
        if (pathDistance(top.x, top.z) < 3.5) continue;
        const onTop = painted(top.x, top.z);
        expect(apart(onTop, GROUND.ridgeTop), `top at ${top.x}, ${top.z}`).toBeLessThan(0.05);
        // Half-way down its side the lilac is deeper, and nothing like sand.
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        for (const side of [-1, 1]) {
          const down = { x: top.x + (-(b.z - a.z) / length) * side * 5.5, z: top.z + ((b.x - a.x) / length) * side * 5.5 };
          if (pathDistance(down.x, down.z) < 3.5 || ridgeDistance(down.x, down.z) < 4.5) continue;
          const onSide = painted(down.x, down.z);
          expect(apart(onSide, GROUND.ridge), `side at ${down.x}, ${down.z}`).toBeLessThan(0.035);
          expect(lightness(onSide), `side at ${down.x}, ${down.z}`).toBeLessThan(lightness(onTop) - 0.04);
          sides += 1;
        }
      }
    }
    expect(sides).toBeGreaterThan(8);
  });

  it("paints the floor of the kelp forest mossy green, and stops at its edge", () => {
    const inside: { x: number; z: number }[] = [];
    for (let x = KELP_FOREST.x - KELP_FOREST.radius; x <= KELP_FOREST.x + KELP_FOREST.radius; x += 1.5) {
      for (let z = KELP_FOREST.z - KELP_FOREST.radius; z <= KELP_FOREST.z + KELP_FOREST.radius; z += 1.5) {
        if (fromForest(x, z) > KELP_FOREST.clearing + 2 && fromForest(x, z) < KELP_FOREST.radius - 3 && pathDistance(x, z) > 3.5) inside.push({ x, z });
      }
    }
    expect(inside.length).toBeGreaterThan(40);
    for (const { x, z } of inside) expect(apart(painted(x, z), GROUND.kelpFloor), `in the forest at ${x}, ${z}`).toBeLessThan(0.06);
    for (const { x, z } of openSand) expect(apart(painted(x, z), GROUND.kelpFloor)).toBeGreaterThan(0.08);
  });

  it("turns blue where the sand slopes down into the deep, and is sand right up to there", () => {
    for (let degrees = 0; degrees < 360; degrees += 15) {
      const angle = (degrees * Math.PI) / 180;
      const at = (share: number) => {
        const reach = coastRadius(angle) * share;
        return painted(Math.cos(angle) * reach, Math.sin(angle) * reach);
      };
      // On the way down the sand first pales to the colour of shallow water over it...
      let share = 0.6;
      while (terrainHeight(Math.cos(angle) * coastRadius(angle) * share, Math.sin(angle) * coastRadius(angle) * share) > 0.3) share += 0.001;
      expect(share, `slope at ${degrees}`).toBeLessThan(1);
      expect(apart(at(share), GROUND.shelf), `slope at ${degrees}`).toBeLessThan(0.03);
      // ...at the edge of the reef it is already more blue than sandy...
      expect(blueness(at(1)), `edge at ${degrees}`).toBeGreaterThan(0.05);
      // ...and a few steps further out it is the very blue of the deep, so the floor has no end to see.
      expect(apart(at(1.12), GROUND.seaBed), `beyond the edge at ${degrees}`).toBeLessThan(0.01);
    }
    // On the reef itself, above the slope at its edge, the floor is never the blue of the water...
    let checked = 0;
    for (const { x, z } of everywhere()) {
      if (terrainHeight(x, z) <= 1.05) continue;
      checked++;
      const colour = painted(x, z);
      expect(apart(colour, GROUND.shallows), `at ${x}, ${z}`).toBeGreaterThan(0.15);
      expect(apart(colour, GROUND.seaBed), `at ${x}, ${z}`).toBeGreaterThan(0.15);
      // ...and off the lilac ridge and the gardens there is no blue in it at all.
      if (ridgeLift(x, z) === 0 && !inGarden(x, z)) expect(blueness(colour), `at ${x}, ${z}`).toBeLessThan(0.02);
    }
    expect(checked).toBeGreaterThan(1000);
  });

  it("keeps the floor of every clearing pale sand, for the games played on it", () => {
    let checked = 0;
    for (const station of Object.values(STATIONS)) {
      for (const [dx, dz] of [[2.5, 2.5], [-2.5, 2], [2, -2.5], [-2.5, -2.5]]) {
        const at = { x: station.x + dx, z: station.z + dz };
        if (pathDistance(at.x, at.z) < 3 || pathsDistance(LITTLE_WAYS, at.x, at.z) < 3) continue;
        expect(lightness(painted(at.x, at.z)), `${station.id} at ${at.x}, ${at.z}`).toBeGreaterThan(0.88);
        expect(apart(painted(at.x, at.z), GROUND.sand), `${station.id} at ${at.x}, ${at.z}`).toBeLessThan(0.06);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(12);
  });

  it("is coloured in the little gardens, and plain sand a few steps off", () => {
    const { gardens } = getScenery();
    const open = gardens.filter((c) => ridgeLift(c.x, c.z) < 0.01 && terrainHeight(c.x + 4.9, c.z) > 1.05 && pathDistance(c.x + 4.9, c.z) > 2 && gardens.every((other) => other === c || Math.hypot(other.x - c.x, other.z - c.z) > 9.5));
    expect(open.length).toBeGreaterThan(5);
    for (const garden of open) {
      const own = GARDEN_SAND[garden.tint];
      expect(apart(painted(garden.x + 0.5, garden.z), own), `${garden.x}, ${garden.z}`).toBeLessThan(apart(painted(garden.x + 4.9, garden.z), own) * 0.75);
    }
  });

  it("darkens the sand a little in the shade", () => {
    const { x, z } = openSand[10];
    expect(lightness(painted(x, z, 0.3))).toBeLessThan(lightness(painted(x, z)) - 0.02);
    expect(lightness(painted(x, z, 0.3))).toBeGreaterThan(lightness(painted(x, z)) - 0.1);
  });

  it("shows every baby seahorse where it waits to be found, even in the deepest shade", () => {
    for (const little of SEAHORSES) {
      for (const shade of [0, 0.15, 0.3]) {
        expect(apart(painted(little.x, little.z, shade), FRIENDS.seafoal.body), `${little.name}, shade ${shade}`).toBeGreaterThan(0.2);
        expect(apart(painted(little.x, little.z, shade), FRIENDS.seafoal.shade), `${little.name}, shade ${shade}`).toBeGreaterThan(0.2);
      }
    }
  });
});

describe("the shade on the floor of Sparkle Reef", () => {
  const spots = REEF_LOOK.shadeSpots();
  const shaded = (at: { x: number; z: number }) => spots.some((spot) => Math.hypot(spot.x - at.x, spot.z - at.z) < spot.radius * 0.5);

  it("lies round the foot of every coral and every big rock", () => {
    const { corals, rocks } = getScenery();
    for (const coral of corals) expect(shaded(coral), `coral at ${coral.x}, ${coral.z}`).toBe(true);
    for (const rock of rocks.filter((rock) => rock.solid)) expect(shaded(rock), `rock at ${rock.x}, ${rock.z}`).toBe(true);
    // Pebbles are too small to throw any.
    expect(spots.length).toBeLessThan(corals.length + rocks.filter((rock) => rock.solid).length + 60);
  });

  it("lies under the sunken ship from bow to stern, and round every landmark that stands on the sand", () => {
    for (let along = SHIP.bow; along <= SHIP.sternTo; along += 1) {
      expect(shaded({ x: SHIP.x + along * SHIP.dirX, z: SHIP.z + along * SHIP.dirZ }), `${along} along the ship`).toBe(true);
    }
    for (const along of [-0.3, 0, 0.3]) {
      const at = { x: GANGPLANK.x + GANGPLANK.dirX * GANGPLANK.length * along, z: GANGPLANK.z + GANGPLANK.dirZ * GANGPLANK.length * along };
      expect(shaded(at), `${along} along the gangplank`).toBe(true);
    }
    for (const thing of [HOME, GIANT_CLAM, DEN, ANCHOR, CHEST, HELMET, ...VENTS, ...TABLE_CORALS, ...ARCH_PILLARS, ...BRAIN_CORALS, ...GIANT_ANEMONES]) {
      expect(shaded(thing), `at ${thing.x}, ${thing.z}`).toBe(true);
    }
  });

  it("is soft and wide enough to show on the sand: no spot smaller than a step", () => {
    expect(spots.length).toBeGreaterThan(0);
    for (const spot of spots) {
      expect(spot.radius).toBeGreaterThan(1);
      expect(spot.radius).toBeLessThan(9);
    }
  });
});

describe("the water and the light of Sparkle Reef", () => {
  const [near, far] = REEF_LOOK.fogRange;
  /** How much of a thing this far away is lost in the blue. */
  const lost = (distance: number) => Math.min(1, Math.max(0, (distance - near) / (far - near)));

  it("hazes over what is far away much sooner than the air of any other world does", () => {
    expect(near).toBeLessThan(40);
    expect(far).toBeLessThan(230);
    // The far side of the reef melts into the blue.
    expect(lost(150)).toBeGreaterThan(0.75);
  });

  it("still shows a child the sunken ship from the submarine, and whatever is near in full colour", () => {
    const toShip = Math.hypot(SHIP.x - HOME.x, SHIP.z - HOME.z);
    expect(toShip).toBeGreaterThan(60);
    expect(lost(toShip)).toBeLessThan(0.5);
    // Milo, and whoever he is talking to, are no further from the camera than this.
    expect(lost(16)).toBeLessThan(0.03);
  });

  it("has no clouds, and is lit as brightly as any other world", () => {
    expect(REEF_LOOK.cloud).toBeNull();
    expect(REEF_LOOK.light.sunStrength).toBeGreaterThanOrEqual(2);
    expect(REEF_LOOK.light.bounceStrength).toBeGreaterThanOrEqual(1.7);
  });

  it("ripples the light on the sand: the floor is drawn with a material of its own, painted like every other floor", () => {
    const material = REEF_LOOK.groundMaterial as THREE.MeshLambertMaterial | undefined;
    expect(material).toBeDefined();
    expect(material).not.toBe(solidMaterial);
    expect(material!.vertexColors).toBe(true);
    // Unlike the shared floor, it changes the way it is drawn, so its program is never mixed up with theirs.
    expect(material!.customProgramCacheKey()).not.toBe(solidMaterial.customProgramCacheKey());
  });
});

import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { LAP_LENGTH, roadDistance, roadSpot } from "@/game/world/canyon/circuit";
import { GARAGE_HOUSE, GIANT_CACTUS, HOME, HOUSES, MESAS, POST } from "@/game/world/canyon/layout";
import { getScenery } from "@/game/world/canyon/scenery";
import { CANYON_BANKS, CIRCUIT, DUNES, OASIS, PATHS, PAVED } from "@/game/world/canyon/sites";
import { BASE_HEIGHT, coastRadius, pathDistance, terrainHeight } from "@/game/world/canyon/terrain";
import { apart, blueness, lightness } from "@/test/colours";
import { BLOB_SHADOW_OPACITY } from "../../lib/materials";
import { CANYON_LOOK } from "./look";
import { GROUND, ROAD } from "./palette";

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
  CANYON_LOOK.paintGround(color, { x, z, height: terrainHeight(x, z), steepness: steepnessAt(x, z), shade });
  return color;
}

/** Which of these colours a painted colour is nearest. */
const nearest = (colour: THREE.Color, ...hexes: string[]) => hexes.reduce((best, hex) => (apart(colour, hex) < apart(colour, best) ? hex : best));

/** How far a colour is from the nearest of these. */
const nearestApart = (colour: THREE.Color, ...hexes: string[]) => apart(colour, nearest(colour, ...hexes));

const SANDS = [GROUND.sand, GROUND.sandLight, GROUND.sandDeep];
const ROCKS = [GROUND.rock, GROUND.rockDark];

/** How far a point is from the nearest paved site: nothing inside one. */
const pavedDistance = (x: number, z: number) =>
  Math.min(...PAVED.map((r) => Math.hypot(Math.max(r.west - x, 0, x - r.east), Math.max(r.north - z, 0, z - r.south))));

/** How far a point is from the nearest ridge of the canyon's banks. */
const ridgeDistance = (x: number, z: number) =>
  Math.min(...CANYON_BANKS.map((bank) => Math.hypot(Math.max(bank.ridge[0].x - x, 0, x - bank.ridge[1].x), z - bank.ridge[0].z)));

/** Points all over the island, a few steps apart. */
function everywhere(): { x: number; z: number }[] {
  const points: { x: number; z: number }[] = [];
  for (let x = -100; x <= 100; x += 3.5) for (let z = -100; z <= 100; z += 3.5) points.push({ x: x + 0.3, z: z - 0.2 });
  return points;
}

/** Open desert: dry and level, away from the road, the games, the trails, the canyon and the oasis. */
const openDesert = everywhere().filter(
  ({ x, z }) =>
    Math.hypot(x, z) < coastRadius(Math.atan2(z, x)) * 0.75 &&
    roadDistance(x, z, 30) > CIRCUIT.halfWidth + 3 &&
    pavedDistance(x, z) > 3 &&
    pathDistance(x, z) > 4 &&
    ridgeDistance(x, z) > 12 &&
    Math.hypot(x - OASIS.x, z - OASIS.z) > OASIS.radius + OASIS.shore + 5,
);

describe("the paint on the ground of Turbo Canyon", () => {
  it("is warm red sand all over the open desert, lighter here and deeper there", () => {
    expect(openDesert.length).toBeGreaterThan(400);
    const colours = openDesert.map(({ x, z }) => painted(x, z));
    for (const colour of colours) expect(nearestApart(colour, ...SANDS)).toBeLessThan(0.04);
    // Not one flat colour: a good part of it is lighter, and a good part deeper.
    const share = (of: string) => colours.filter((colour) => nearest(colour, ...SANDS) === of).length / colours.length;
    expect(share(GROUND.sandLight)).toBeGreaterThan(0.1);
    expect(share(GROUND.sandDeep)).toBeGreaterThan(0.1);
    expect(share(GROUND.sand)).toBeGreaterThan(0.2);
  });

  it("is as dark as the road under the middle of the road, all the way round, so nothing light ever flickers through it", () => {
    for (let along = 0; along < LAP_LENGTH; along += 1.5) {
      for (const side of [-2.5, 0, 2.5]) {
        const spot = roadSpot(along, side);
        expect(apart(painted(spot.x, spot.z), GROUND.tarmac), `${along} m round, ${side} m across`).toBeLessThan(0.02);
      }
    }
  });

  it("is sand again by the edge of the road: the dark never spreads out from under it", () => {
    let checked = 0;
    for (let along = 0; along < LAP_LENGTH; along += 1.5) {
      for (const side of [-1, 1]) {
        // The road reaches 5 m from its middle. The dark stops well inside that, so that none of it shows beyond the edge between two points of the ground's grid.
        for (const out of [CIRCUIT.halfWidth - 0.6, CIRCUIT.halfWidth + 0.5, CIRCUIT.halfWidth + 2]) {
          const spot = roadSpot(along, side * out);
          if (pavedDistance(spot.x, spot.z) < 2.5 || pathDistance(spot.x, spot.z) < 3 || roadDistance(spot.x, spot.z, 12) < out - 0.05) continue;
          expect(apart(painted(spot.x, spot.z), GROUND.tarmac), `${along} m round, ${side * out} m across`).toBeGreaterThan(0.2);
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(1200);
  });

  it("is dark under the middle of every paved game ground and the pit lane, and sand a step outside them", () => {
    for (const rect of PAVED) {
      for (let x = rect.west + 1.8; x <= rect.east - 1.8; x += 2) {
        for (let z = rect.north + 1.8; z <= rect.south - 1.8; z += 1.2) expect(apart(painted(x, z), GROUND.tarmac), `at ${x}, ${z}`).toBeLessThan(0.02);
        for (const z of [rect.north - 1, rect.south + 1]) {
          if (roadDistance(x, z, 12) < CIRCUIT.halfWidth + 1 || pathDistance(x, z) < 3 || pavedDistance(x, z) < 0.9) continue;
          expect(apart(painted(x, z), GROUND.tarmac), `beside it at ${x}, ${z}`).toBeGreaterThan(0.2);
        }
      }
    }
  });

  it("marks every trail in pale packed sand, plain on the red desert", () => {
    let checked = 0;
    for (const path of PATHS) {
      for (let i = 0; i + 1 < path.length; i++) {
        const [a, b] = [path[i], path[i + 1]];
        for (const along of [0.25, 0.5, 0.75]) {
          const [x, z] = [a.x + (b.x - a.x) * along, a.z + (b.z - a.z) * along];
          if (roadDistance(x, z, 12) < CIRCUIT.halfWidth + 1.5 || pavedDistance(x, z) < 1.5) continue;
          expect(apart(painted(x, z), GROUND.trail), `trail at ${x}, ${z}`).toBeLessThan(0.03);
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(30);
  });

  it("makes a trail wide enough to see and follow: pale a good step either side of its middle, and desert again three steps out", () => {
    let wide = 0;
    let narrow = 0;
    for (const path of PATHS) {
      for (let i = 0; i + 1 < path.length; i++) {
        const [a, b] = [path[i], path[i + 1]];
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        const [mx, mz] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
        for (const side of [-1, 1]) {
          const at = (out: number) => ({ x: mx - ((b.z - a.z) / length) * out * side, z: mz + ((b.x - a.x) / length) * out * side });
          const near = at(0.7);
          const far = at(3.4);
          const clear = (p: { x: number; z: number }) => roadDistance(p.x, p.z, 12) > CIRCUIT.halfWidth + 1.5 && pavedDistance(p.x, p.z) > 1.5;
          if (clear(near)) {
            expect(apart(painted(near.x, near.z), GROUND.trail), `beside the trail at ${near.x}, ${near.z}`).toBeLessThan(0.04);
            wide += 1;
          }
          if (clear(far) && pathDistance(far.x, far.z) > 3.3 && terrainHeight(far.x, far.z) > 1.2) {
            expect(apart(painted(far.x, far.z), GROUND.trail), `off the trail at ${far.x}, ${far.z}`).toBeGreaterThan(0.08);
            narrow += 1;
          }
        }
      }
    }
    expect(wide).toBeGreaterThan(20);
    expect(narrow).toBeGreaterThan(15);
  });

  it("shows red rock on the canyon's banks, along their tops and down their sides, and none on the dunes", () => {
    for (const bank of CANYON_BANKS) {
      const [a, b] = bank.ridge;
      for (let x = a.x + 1; x <= b.x - 1; x += 2) {
        // Along the crest, and half-way down either side.
        for (const out of [0, -bank.foot * 0.5, bank.foot * 0.5]) {
          expect(nearestApart(painted(x, a.z + out), ...ROCKS), `${bank.id} bank at ${x}, ${a.z + out}`).toBeLessThan(0.05);
        }
      }
    }
    for (const dune of DUNES) {
      for (const [dx, dz] of [[0, 0], [dune.radius * 0.4, 0], [0, -dune.radius * 0.4], [-dune.radius * 0.5, dune.radius * 0.3]]) {
        expect(nearestApart(painted(dune.x + dx, dune.z + dz), ...SANDS), `${dune.id} at ${dx}, ${dz}`).toBeLessThan(0.05);
      }
    }
    // The desert floor between the banks' feet and the road is sand, not rock.
    for (const { x, z } of openDesert) expect(nearestApart(painted(x, z), ...ROCKS), `at ${x}, ${z}`).toBeGreaterThan(0.08);
  });

  it("layers the rock of the banks: darker bands and lighter ones, one above another", () => {
    const bank = CANYON_BANKS[0];
    const shades = new Set<string>();
    for (let out = 0.6; out < bank.foot - 1.5; out += 0.25) shades.add(nearest(painted(3, bank.ridge[0].z + out), ...ROCKS));
    expect([...shades].sort()).toEqual([...ROCKS].sort());
  });

  it("grows green round the pool of the oasis, and is turquoise under its water", () => {
    expect(apart(painted(OASIS.x, OASIS.z), GROUND.poolBed)).toBeLessThan(0.04);
    expect(apart(painted(OASIS.x + 1.5, OASIS.z - 1), GROUND.poolBed)).toBeLessThan(0.04);
    let green = 0;
    for (let a = 0; a < 12; a++) {
      const reach = OASIS.radius + 2.2;
      const [x, z] = [OASIS.x + Math.cos(a * 0.55) * reach, OASIS.z + Math.sin(a * 0.55) * reach];
      if (terrainHeight(x, z) < 0.6) continue;
      expect(apart(painted(x, z), GROUND.oasis), `at ${x}, ${z}`).toBeLessThan(0.06);
      green += 1;
    }
    expect(green).toBeGreaterThan(8);
    // Ten steps from the water it is desert again.
    for (let a = 0; a < 6; a++) {
      const reach = OASIS.radius + OASIS.shore + 7;
      const [x, z] = [OASIS.x + Math.cos(a) * reach, OASIS.z + Math.sin(a) * reach];
      if (roadDistance(x, z, 12) < CIRCUIT.halfWidth + 2 || pathDistance(x, z) < 3) continue;
      expect(apart(painted(x, z), GROUND.oasis), `at ${x}, ${z}`).toBeGreaterThan(0.1);
    }
  });

  it("pales to beach sand down by the sea, and turns blue under it", () => {
    let beach = 0;
    for (const { x, z } of everywhere()) {
      const h = terrainHeight(x, z);
      if (h > 0.3 && h < 0.55 && Math.hypot(x - OASIS.x, z - OASIS.z) > OASIS.radius + OASIS.shore + 2) {
        expect(nearestApart(painted(x, z), GROUND.shore, GROUND.wetShore), `at ${x}, ${z}`).toBeLessThan(0.06);
        beach += 1;
      }
    }
    expect(beach).toBeGreaterThan(20);
    // Where the waves reach it, the sand is wet and darker.
    let wet = 0;
    for (const { x, z } of everywhere()) {
      const h = terrainHeight(x, z);
      if (h > -0.28 && h < -0.12 && Math.hypot(x - OASIS.x, z - OASIS.z) > OASIS.radius + OASIS.shore + 2) {
        expect(apart(painted(x, z), GROUND.wetShore), `at ${x}, ${z}`).toBeLessThan(0.03);
        wet += 1;
      }
    }
    expect(wet).toBeGreaterThan(10);
    expect(apart(painted(0, 126), GROUND.seaBed)).toBeLessThan(0.04);
    expect(apart(painted(-125, 0), GROUND.seaBed)).toBeLessThan(0.04);
  });

  it("lays soft shade as a deeper, cooler sand", () => {
    const spot = openDesert[23];
    const [sunny, shady] = [painted(spot.x, spot.z), painted(spot.x, spot.z, 0.3)];
    expect(lightness(shady)).toBeLessThan(lightness(sunny) - 0.03);
    expect(apart(shady, GROUND.sandShade)).toBeLessThan(apart(sunny, GROUND.sandShade));
    // On the level floor of the desert, the height the sand is painted for is the floor's own.
    expect(terrainHeight(spot.x, spot.z)).toBeGreaterThan(BASE_HEIGHT - 0.3);
  });
});

describe("the shade baked into the ground of Turbo Canyon", () => {
  it("falls under every cactus, palm, boulder and crag, and round every house, mesa and landmark", () => {
    const { cacti, palms, rocks, crags } = getScenery();
    const spots = CANYON_LOOK.shadeSpots();
    const shaded = (x: number, z: number) => spots.some((spot) => Math.hypot(spot.x - x, spot.z - z) < 0.01);
    const things = [...cacti, ...palms, ...rocks.filter((rock) => rock.solid), ...crags, ...HOUSES, ...MESAS, POST, GARAGE_HOUSE, GIANT_CACTUS, HOME];
    for (const thing of things) expect(shaded(thing.x, thing.z), `at ${thing.x}, ${thing.z}`).toBe(true);
    expect(spots).toHaveLength(things.length);
    // Pebbles throw none.
    const pebble = rocks.find((rock) => !rock.solid)!;
    expect(shaded(pebble.x, pebble.z)).toBe(false);
  });

  it("is as wide as the thing that throws it: wider under a palm's leaves than round a cactus, and widest round a mesa", () => {
    const { cacti, palms } = getScenery();
    const spots = CANYON_LOOK.shadeSpots();
    const under = (thing: { x: number; z: number }) => spots.find((spot) => Math.hypot(spot.x - thing.x, spot.z - thing.z) < 0.01)!.radius;
    const widestCactus = Math.max(...cacti.map(under));
    for (const palm of palms) expect(under(palm)).toBeGreaterThan(widestCactus);
    for (const mesa of MESAS) {
      expect(under(mesa)).toBeGreaterThan(mesa.radius);
      for (const palm of palms) expect(under(mesa)).toBeGreaterThan(under(palm));
    }
    for (const house of HOUSES) expect(under(house)).toBeGreaterThan(house.radius);
  });
});

describe("the soft shadows of Turbo Canyon, on the lowest graphics setting", () => {
  /** A colour as it looks under a soft shadow at its darkest: the two mixed as the screen mixes them, in the colours it shows. */
  function shadowed(ground: string): THREE.Color {
    const under = new THREE.Color(ground).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
    const over = new THREE.Color(CANYON_LOOK.blobShadow).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
    const mix = (a: number, b: number) => a + (b - a) * BLOB_SHADOW_OPACITY;
    return new THREE.Color().setRGB(mix(under.r, over.r), mix(under.g, over.g), mix(under.b, over.b), THREE.SRGBColorSpace);
  }

  it("darken whatever they fall on, the sand, the road and the paint on it alike, so that a kart's never shows on the road as a glow", () => {
    const { dark, pads, ...paint } = ROAD;
    for (const ground of [...SANDS, GROUND.trail, GROUND.sandShade, ...Object.values(paint), ...pads]) {
      expect(lightness(shadowed(ground)), ground).toBeLessThan(lightness(ground) - 0.06);
    }
    // The dark squares of the start line are about as dark as a shadow already: one over them is all but unseen.
    expect(apart(shadowed(dark), dark)).toBeLessThan(0.02);
  });

  it("make the sand cooler as well as deeper, the way the shade baked into it does", () => {
    for (const sand of SANDS) {
      expect(blueness(GROUND.sandShade)).toBeGreaterThan(blueness(sand));
      expect(blueness(shadowed(sand)), sand).toBeGreaterThan(blueness(sand));
    }
  });
});

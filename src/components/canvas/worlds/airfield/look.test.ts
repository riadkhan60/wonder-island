import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { AIRFIELD_SKY } from "@/game/logic/airfieldSite";
import { QUALITY_PRESETS } from "@/game/config/quality";
import { WORLD } from "@/game/world/airfield/config";
import { CONTINENTS } from "@/game/world/airfield/continents";
import { LANDMARKS } from "@/game/world/airfield/layout";
import { getScenery } from "@/game/world/airfield/scenery";
import { HANGARS, HILLS, LAGOON, LAWNS, PATHS, ROCK, SPAWN } from "@/game/world/airfield/sites";
import { coastRadius, lagoonDistance, pathDistance, terrainHeight } from "@/game/world/airfield/terrain";
import { SUN } from "@/game/world/light";
import { WORLD_IDS } from "@/game/world/types";
import { apart, blueness, lightness, shown } from "@/test/colours";
import { MUSIC_BOX_COLOURS, MUSIC_GOLD, STAR } from "../../lib/palette";
import { buildPuffs } from "../../world/clouds";
import { MEADOW_LOOK } from "../meadow/look";
import type { WorldLook } from "../types";
import { AIRFIELD_LOOK } from "./look";
import { GROUND, PAVING, SKY, WATER } from "./palette";

/** How steep the ground is at a point, as the terrain works it out: nothing on the level. */
function steepnessAt(x: number, z: number): number {
  const step = 0.5;
  const slopeX = (terrainHeight(x + step, z) - terrainHeight(x - step, z)) / (2 * step);
  const slopeZ = (terrainHeight(x, z + step) - terrainHeight(x, z - step)) / (2 * step);
  return 1 - 1 / Math.hypot(1, slopeX, slopeZ);
}

function painted(x: number, z: number, shade = 0): THREE.Color {
  const color = new THREE.Color();
  AIRFIELD_LOOK.paintGround(color, { x, z, height: terrainHeight(x, z), steepness: steepnessAt(x, z), shade });
  return color;
}

/** The light that falls on something that faces a way: the sun's and the sky's together, as the lamps of a world make it. */
function lightOn(look: WorldLook, facing: THREE.Vector3): THREE.Color {
  const { sun, sunStrength, skyBounce, groundBounce, bounceStrength } = look.light;
  const towards = Math.max(0, facing.dot(new THREE.Vector3(SUN.x, SUN.y, SUN.z).normalize()));
  const sky = new THREE.Color(groundBounce).lerp(new THREE.Color(skyBounce), 0.5 + 0.5 * facing.y).multiplyScalar(bounceStrength);
  return sky.add(new THREE.Color(sun).multiplyScalar(sunStrength * towards)).multiplyScalar(1 / Math.PI);
}
const bright = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/** How much of something so far away is lost in the haze: 0 for none of it, 1 for all. */
const haze = (far: number) => Math.min(1, Math.max(0, (far - AIRFIELD_LOOK.fogRange[0]) / (AIRFIELD_LOOK.fogRange[1] - AIRFIELD_LOOK.fogRange[0])));

describe("the light and the sky of Skylark Airfield", () => {
  it("is as bright as the meadow's, on the ground, on a friend's face, and in the shade", () => {
    for (const facing of [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-0.8, 0, -0.6), new THREE.Vector3(1, 0, 0)]) {
      expect(bright(lightOn(AIRFIELD_LOOK, facing))).toBeGreaterThan(bright(lightOn(MEADOW_LOOK, facing)) * 0.97);
    }
  });

  it("colours nothing: white things stay all but white", () => {
    for (const facing of [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)]) {
      const { r, g, b } = lightOn(AIRFIELD_LOOK, facing);
      expect(Math.max(r, g, b) / Math.min(r, g, b)).toBeLessThan(1.35);
    }
  });

  it("is a deep blue overhead and pale at its foot, where the far sea melts into it", () => {
    expect(blueness(SKY.top)).toBeGreaterThan(0.14);
    expect(lightness(SKY.top)).toBeLessThan(lightness(SKY.middle) - 0.1);
    expect(lightness(SKY.middle)).toBeLessThan(lightness(SKY.horizon) - 0.1);
    expect(blueness(SKY.horizon)).toBeGreaterThan(0);
    // From up in the air the line where they meet is a long way down the picture, and the least step in it would show.
    expect(apart(SKY.fog, shown(SKY.horizon))).toBeLessThan(0.004);
    expect(apart(WATER.deep, GROUND.grass)).toBeGreaterThan(0.12);
  });

  it("is clear enough to see the whole island from wherever the plane may be, and hazy enough to hide where the sea ends", () => {
    const furthest = AIRFIELD_SKY.edge + Math.max(...Array.from({ length: 90 }, (_, i) => coastRadius((i / 90) * Math.PI * 2)));
    expect(haze(furthest)).toBeLessThan(0.6);
    // The island from the middle of it to its rim, and the runway from end to end, are as clear as day.
    expect(haze(WORLD.islandRadius)).toBe(0);
    expect(haze(200)).toBeLessThan(0.3);
    // The sheet of water reaches 800 metres from the middle.
    expect(haze(800 - AIRFIELD_SKY.edge)).toBe(1);
  });
});

describe("the clouds round Skylark Airfield", () => {
  it("stay out beyond the edge of the plane's sky, where they are never in her way nor in the way of the picture", () => {
    for (const clouds of Object.values(QUALITY_PRESETS).map((each) => each.clouds)) {
      const puffs = buildPuffs(clouds, WORLD.seed, AIRFIELD_LOOK.cloudRing);
      expect(puffs.length).toBeGreaterThanOrEqual(clouds * 4);
      for (const puff of puffs) {
        expect(Math.hypot(puff.x, puff.z) - Math.max(puff.sx, puff.sz)).toBeGreaterThan(AIRFIELD_SKY.edge + 15);
        // Not so far that the haze has all of them, nor so low that they lie in the sea.
        expect(haze(Math.hypot(puff.x, puff.z))).toBeLessThan(0.65);
        expect(puff.y - puff.sy).toBeGreaterThan(2);
      }
    }
  });

  it("are to be seen from the ground, low over the sea, and are as big in the picture as the clouds over any other island", () => {
    const puffs = buildPuffs(QUALITY_PRESETS.high.clouds, WORLD.seed, AIRFIELD_LOOK.cloudRing);
    const angles = puffs.map((puff) => Math.atan2(puff.y, Math.hypot(puff.x, puff.z)));
    expect(Math.min(...angles)).toBeLessThan(0.1);
    expect(Math.max(...angles)).toBeLessThan(0.36);
    const size = (each: typeof puffs) => each.reduce((sum, puff) => sum + puff.sx / Math.hypot(puff.x, puff.y, puff.z), 0) / each.length;
    expect(size(puffs)).toBeGreaterThan(size(buildPuffs(QUALITY_PRESETS.high.clouds, WORLD.seed)) * 0.6);
  });
});

describe("the paint on the ground of Skylark Airfield", () => {
  const GREENS = [GROUND.grass, GROUND.grassDeep, GROUND.hill, ...GROUND.mown];
  const nearest = (colour: THREE.Color, hexes: readonly string[]) => Math.min(...hexes.map((hex) => apart(colour, hex)));

  /** Places all over the open meadow: dry, level enough, off the paths and the lawns. */
  const meadow: { x: number; z: number }[] = [];
  for (let x = -95; x <= 95; x += 6.3) {
    for (let z = -95; z <= 95; z += 6.1) {
      if (Math.hypot(x, z) > coastRadius(Math.atan2(z, x)) * 0.8 || lagoonDistance(x, z) < 7 || pathDistance(x, z) < 3) continue;
      meadow.push({ x, z });
    }
  }

  it("is green all over the meadow, in more than one green, and a warmer one up on the hills", () => {
    expect(meadow.length).toBeGreaterThan(250);
    for (const { x, z } of meadow) expect(nearest(painted(x, z), GREENS), `${x}, ${z}`).toBeLessThan(0.06);
    const shades = meadow.map(({ x, z }) => lightness(painted(x, z)));
    expect(Math.max(...shades) - Math.min(...shades)).toBeGreaterThan(0.05);
    for (const hill of HILLS) expect(blueness(painted(hill.x + 1, hill.z + 1))).toBeLessThan(blueness(GROUND.grassDeep));
  });

  it("is one paler, shorter green under the stripes of the lawns, and none of it shows past them", () => {
    const { size, segments } = WORLD;
    const cell = size / segments;
    let [under, beside] = [0, 0];
    // One green and no other, so that the ground there can be drawn in big pieces.
    const one = painted(LAWNS[0].x, LAWNS[0].z);
    for (let ix = 0; ix <= segments; ix++) {
      for (let iz = 0; iz <= segments; iz++) {
        const [x, z] = [ix * cell - size / 2, iz * cell - size / 2];
        const into = Math.max(...LAWNS.map((lawn) => Math.min(lawn.halfLength - Math.abs(x - lawn.x), lawn.halfWidth - Math.abs(z - lawn.z))));
        if (into > cell * 1.01) {
          under++;
          expect(nearest(painted(x, z), GROUND.mown), `${x}, ${z}`).toBeLessThan(0.05);
          expect(apart(painted(x, z), one), `${x}, ${z}`).toBeLessThan(1e-6);
        } else if (into > -3 && into < cell * 0.99) {
          // The ground's colours are mixed from corner to corner of its squares: a corner this near the edge would shine out past it.
          beside++;
          expect(nearest(painted(x, z), GREENS.slice(0, 3)), `${x}, ${z}`).toBeLessThan(0.06);
          expect(apart(painted(x, z), one), `${x}, ${z}`).toBeGreaterThan(0.01);
        }
      }
    }
    expect(under).toBeGreaterThan(3000);
    expect(beside).toBeGreaterThan(400);
    for (const mown of GROUND.mown) expect(lightness(mown)).toBeGreaterThan(lightness(GROUND.grassDeep) + 0.03);
  });

  it("is still grass under the paths, which have edges of their own: no sand shows past them", () => {
    let looked = 0;
    for (const path of PATHS) {
      for (let i = 0; i + 1 < path.length; i++) {
        for (const t of [0.25, 0.5, 0.75]) {
          const x = path[i].x + (path[i + 1].x - path[i].x) * t;
          const z = path[i].z + (path[i + 1].z - path[i].z) * t;
          if (Math.hypot(x, z) > coastRadius(Math.atan2(z, x)) * 0.84 || lagoonDistance(x, z) < 3) continue;
          looked++;
          expect(nearest(painted(x, z), GREENS), `${x}, ${z}`).toBeLessThan(0.07);
        }
      }
    }
    expect(looked).toBeGreaterThan(40);
  });

  it("goes over from grass to beach softly enough for the squares of the ground, which would make teeth of a sharp edge", () => {
    let looked = 0;
    for (let i = 0; i < 90; i++) {
      const angle = (i / 90) * Math.PI * 2;
      const [ux, uz] = [Math.cos(angle), Math.sin(angle)];
      const coast = coastRadius(angle);
      if (Math.hypot(ux * coast - ROCK.x, uz * coast - ROCK.z) < ROCK.radius + 4 || lagoonDistance(ux * coast * 0.9, uz * coast * 0.9) < 8) continue;
      // Where a hill comes down to the sea the bank is steep, and green further down.
      if (terrainHeight(ux * coast * 0.86, uz * coast * 0.86) > 2.2) continue;
      // How far it is from where it is still nearly all grass to where it is nearly all sand.
      const sand = (out: number) => {
        const here = painted(ux * out, uz * out);
        return apart(here, painted(ux * coast * 0.84, uz * coast * 0.84)) / apart(GROUND.shore, painted(ux * coast * 0.84, uz * coast * 0.84));
      };
      let [from, to] = [0, 0];
      for (let out = coast * 0.84; out < coast; out += 0.1) {
        if (!from && sand(out) > 0.25) from = out;
        if (!to && sand(out) > 0.75) to = out;
      }
      looked++;
      expect(to - from, `${((angle * 180) / Math.PI).toFixed(0)}`).toBeGreaterThan(2);
      expect(to - from, `${((angle * 180) / Math.PI).toFixed(0)}`).toBeLessThan(6);
    }
    expect(looked).toBeGreaterThan(50);
  });

  it("has a blue bed under the lagoon with a pale rim round it, and a beach all round the sea", () => {
    expect(apart(painted(LAGOON.x - 45, LAGOON.z + 24), GROUND.lagoonBed)).toBeLessThan(0.05);
    expect(blueness(GROUND.lagoonBed)).toBeGreaterThan(0.06);
    let [rim, beach] = [0, 0];
    for (let i = 0; i < 120; i++) {
      const angle = (i / 120) * Math.PI * 2;
      const [ux, uz] = [Math.cos(angle), Math.sin(angle)];
      // Out from the middle of the lagoon to a step beyond its edge.
      for (let far = 20; far < 75; far += 0.25) {
        const [x, z] = [LAGOON.x + ux * far, LAGOON.z + uz * far];
        if (lagoonDistance(x, z) < 0.7) continue;
        if (pathDistance(x, z) > 2 && Math.hypot(x, z) < coastRadius(Math.atan2(z, x)) * 0.86) {
          rim++;
          expect(apart(painted(x, z), GROUND.lagoonRim), `${x}, ${z}`).toBeLessThan(0.07);
        }
        break;
      }
      const sea = coastRadius(angle) * 0.955;
      if (Math.hypot(ux * sea - ROCK.x, uz * sea - ROCK.z) < ROCK.radius || lagoonDistance(ux * sea, uz * sea) < 4) continue;
      beach++;
      expect(blueness(painted(ux * sea, uz * sea)), `${angle}`).toBeLessThan(-0.03);
      expect(lightness(painted(ux * sea, uz * sea))).toBeGreaterThan(0.8);
    }
    expect(rim).toBeGreaterThan(60);
    expect(beach).toBeGreaterThan(80);
  });

  it("is grey stone down the sides of the lighthouse's rock and green on top of it", () => {
    expect(nearest(painted(ROCK.x + 1, ROCK.z + 3.4), GREENS)).toBeLessThan(0.08);
    let stone = 0;
    for (let i = 0; i < 24; i++) {
      const [x, z] = [ROCK.x + Math.cos((i / 24) * Math.PI * 2) * 9.6, ROCK.z + Math.sin((i / 24) * Math.PI * 2) * 9.6];
      if (steepnessAt(x, z) > 0.02 && nearest(painted(x, z), [GROUND.rock, GROUND.rockDeep]) < 0.09) stone++;
    }
    expect(stone).toBeGreaterThan(14);
  });

  it("is a deeper green in the shade, under everything that grows or stands", () => {
    const { x, z } = meadow[meadow.length >> 1];
    expect(lightness(painted(x, z, 0.3))).toBeLessThan(lightness(painted(x, z)) - 0.05);
    const spots = AIRFIELD_LOOK.shadeSpots();
    const { trees, bushes, rocks } = getScenery();
    expect(spots.length).toBeGreaterThanOrEqual(trees.length + bushes.length + rocks.filter((rock) => rock.solid).length + LANDMARKS.length);
    for (const thing of LANDMARKS) expect(spots.some((spot) => Math.hypot(spot.x - thing.x, spot.z - thing.z) < 0.01 && spot.radius > thing.radius)).toBe(true);
    // Nothing lies in the shade of a cloud that is not there: every spot is on the island.
    for (const spot of spots) expect(terrainHeight(spot.x, spot.z), `${spot.x}, ${spot.z}`).toBeGreaterThan(-0.4);
  });

  it("is bright where Milo starts", () => {
    expect(lightness(painted(SPAWN.x + 3, SPAWN.z))).toBeGreaterThan(0.7);
  });
});

describe("the colours of the airfield's ground", () => {
  it("tells the runway, the apron, the paths and the lawns apart from far away", () => {
    for (const mown of GROUND.mown) {
      expect(apart(PAVING.tarmac, mown)).toBeGreaterThan(0.2);
      for (const slab of PAVING.concrete) expect(apart(slab, mown)).toBeGreaterThan(0.13);
      expect(apart(GROUND.path, mown)).toBeGreaterThan(0.1);
    }
    for (const slab of PAVING.concrete) {
      expect(apart(slab, PAVING.tarmac)).toBeGreaterThan(0.2);
      expect(apart(slab, GROUND.path)).toBeGreaterThan(0.045);
    }
    // The two greens of the stripes: plain to see, and no more.
    expect(apart(GROUND.mown[0], GROUND.mown[1])).toBeGreaterThan(0.035);
    expect(apart(GROUND.mown[0], GROUND.mown[1])).toBeLessThan(0.09);
    expect(apart(PAVING.concrete[0], PAVING.concrete[1])).toBeGreaterThan(0.012);
    expect(apart(PAVING.concrete[0], PAVING.concrete[1])).toBeLessThan(0.05);
  });

  it("shows every mark on what it is painted on, and a star on all of it", () => {
    expect(apart(PAVING.line, PAVING.tarmac)).toBeGreaterThan(0.3);
    expect(apart(PAVING.taxi, PAVING.tarmac)).toBeGreaterThan(0.2);
    for (const slab of PAVING.concrete) {
      expect(apart(PAVING.taxi, slab)).toBeGreaterThan(0.14);
      expect(apart(PAVING.rose, slab)).toBeGreaterThan(0.3);
      expect(apart(PAVING.north, slab)).toBeGreaterThan(0.2);
      expect(apart(STAR.body, slab)).toBeGreaterThan(0.12);
    }
    // North is another colour than the other three, for whoever cannot read yet; and lighter, for whoever does not see red.
    expect(apart(PAVING.north, PAVING.rose)).toBeGreaterThan(0.25);
    expect(lightness(PAVING.north) - lightness(PAVING.rose)).toBeGreaterThan(0.15);
    for (const mown of GROUND.mown) {
      expect(apart(PAVING.petal, mown)).toBeGreaterThan(0.11);
      expect(apart(PAVING.line, mown)).toBeGreaterThan(0.15);
    }
    expect(apart(STAR.body, PAVING.tarmac)).toBeGreaterThan(0.2);
  });

  it("has a music box as red as an old biplane, unlike any other world's, that shows on the grass and shows its gold", () => {
    const [bottom, top] = MUSIC_BOX_COLOURS.airfield;
    expect(lightness(bottom)).toBeLessThan(lightness(top));
    for (const id of WORLD_IDS) if (id !== "airfield") expect(apart(top, MUSIC_BOX_COLOURS[id][1]), id).toBeGreaterThan(0.12);
    for (const paint of [bottom, top]) {
      for (const other of [MUSIC_GOLD.light, MUSIC_GOLD.dark, GROUND.grass, GROUND.grassDeep, ...GROUND.mown]) expect(apart(paint, other), `${paint} by ${other}`).toBeGreaterThan(0.2);
    }
  });

  it("keeps the continents' sea bluer than any lawn", () => {
    expect(CONTINENTS.length).toBe(7);
    for (const mown of GROUND.mown) {
      expect(apart(GROUND.lagoonBed, mown)).toBeGreaterThan(0.18);
      expect(apart(WATER.shallow, mown)).toBeGreaterThan(0.12);
    }
    expect(HANGARS.length).toBe(2);
  });
});

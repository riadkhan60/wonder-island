import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { HOME, HOUSES, TOWER } from "@/game/world/city/layout";
import { CANAL, CIRCUIT, HILL } from "@/game/world/city/sites";
import { roadNearest } from "@/game/world/city/circuit";
import { coastRadius, terrainHeight, terrainSlopeDegrees } from "@/game/world/city/terrain";
import { WORLD_IDS } from "@/game/world/types";
import { apart, blueness, lightness } from "@/test/colours";
import { MUSIC_BOX_COLOURS, MUSIC_GOLD } from "../../lib/palette";
import { BEACH_VIEW } from "../beach";
import { FOREST_VIEW } from "../forest";
import { GARDEN_VIEW } from "../garden";
import { HARBOUR_VIEW } from "../harbour";
import { MEADOW_VIEW } from "../meadow";
import { SAVANNA_VIEW } from "../savanna";
import { TOWN_VIEW } from "../town";
import { VALLEY_VIEW } from "../valley";
import { CITY_LOOK } from "./look";
import { GROUND, PAVING, RACE, SKY } from "./palette";
import { pavedDistance } from "@/game/world/city/paving";

const paint = (x: number, z: number, shade = 0) => {
  const colour = new THREE.Color();
  CITY_LOOK.paintGround(colour, { x, z, height: terrainHeight(x, z), steepness: 1 - Math.cos((terrainSlopeDegrees(x, z) * Math.PI) / 180), shade });
  return colour;
};

describe("the look of Cogwheel City", () => {
  it("is a bright morning whose far sea melts into the sky", () => {
    expect(CITY_LOOK.sky.fog).toBe(CITY_LOOK.sky.horizon);
    expect(CITY_LOOK.light.sunStrength).toBeGreaterThanOrEqual(2);
    expect(CITY_LOOK.fogRange[1]).toBeGreaterThan(300);
    for (const colour of [SKY.top, SKY.middle, SKY.horizon]) expect(lightness(colour)).toBeGreaterThan(0.6);
  });

  it("has a sky of its own: teal above and copper-warm along the sea", () => {
    for (const other of [FOREST_VIEW, BEACH_VIEW, MEADOW_VIEW, VALLEY_VIEW, SAVANNA_VIEW, TOWN_VIEW, HARBOUR_VIEW, GARDEN_VIEW]) {
      const far = apart(SKY.top, other.look.sky.top) + apart(SKY.horizon, other.look.sky.horizon) + apart(SKY.middle, other.look.sky.middle);
      expect(far).toBeGreaterThan(0.12);
    }
  });

  it("is grass in the parks and on the hill, and pale stone along the streets, the race road and the canal", () => {
    for (const [x, z] of [[-30, 38], [40, 36], [HILL.x, HILL.z], [0, 84]]) {
      const [grass, stone] = [apart(paint(x, z), GROUND.grass), apart(paint(x, z), PAVING.joint)];
      expect(grass, `${x},${z}`).toBeLessThan(stone);
    }
    // The hill stands out from the grass round it, and the grass is not all one green.
    expect(apart(paint(HILL.x, HILL.z), GROUND.hill)).toBeLessThan(0.05);
    const greens = Array.from({ length: 60 }, (_, i) => paint(-44 + (i % 10) * 2.2, 30 + Math.floor(i / 10) * 3)).filter((c) => apart(c, GROUND.hill) > 0.05);
    expect(Math.max(...greens.map(lightness)) - Math.min(...greens.map(lightness))).toBeGreaterThan(0.03);
    expect(apart(paint(0, 30), PAVING.joint)).toBeLessThan(0.04);
    expect(apart(paint(CIRCUIT.corners[9].x, 20), RACE.verge)).toBeLessThan(0.08);
    // Up the slope of the canal's bank.
    for (const x of [-75, -66, -55]) expect(apart(paint(x, CANAL.z - CANAL.halfWidth - 1.2), GROUND.bank), `${x}`).toBeLessThan(0.07);
  });

  it("gets wetter and bluer towards the water, in the canal and down the beach", () => {
    const across = [4.6, 3.1, 1.6, 0].map((d) => paint(-60, CANAL.z + d));
    expect(blueness(across[3])).toBeGreaterThan(blueness(across[0]) + 0.06);
    expect(lightness(across[3])).toBeLessThan(lightness(across[1]));
    const beach = [0.9, 0.965, 1.05, 1.2].map((share) => {
      const angle = 0.6;
      const reach = coastRadius(angle) * share;
      return paint(Math.cos(angle) * reach, Math.sin(angle) * reach);
    });
    expect(blueness(beach[3])).toBeGreaterThan(blueness(beach[1]) + 0.08);
    expect(apart(beach[1], GROUND.shore)).toBeLessThan(apart(beach[1], GROUND.grass));
  });

  it("paints no edge between two colours so sharp that the squares of the ground would show as teeth", () => {
    // Over the metre and a bit from one painted point of the ground to the next.
    let sharpest = 0;
    for (let x = -88; x < 88; x += 3.1) {
      for (let z = -88; z < 88; z += 2.9) {
        // Down at the water the canal's bank runs along the squares, and shows no teeth; and what is paved is covered with stones.
        if ((Math.abs(z - CANAL.z) < 7 && x < CANAL.end + 6) || pavedDistance(x, z) < -0.3) continue;
        sharpest = Math.max(sharpest, apart(paint(x, z), paint(x + 0.55, z)), apart(paint(x, z), paint(x, z + 0.55)));
      }
    }
    expect(sharpest).toBeLessThan(0.12);
  });

  it("draws the flat parts of its ground in bigger pieces, for the whole city can be in sight at once", () => {
    expect(CITY_LOOK.plainGround).toBe(true);
  });

  it("has a music box of beaten copper, unlike any other world's, that shows on the paving and shows its gold", () => {
    const [bottom, top] = MUSIC_BOX_COLOURS.city;
    expect(lightness(bottom)).toBeLessThan(lightness(top));
    for (const id of WORLD_IDS) if (id !== "city") expect(apart(top, MUSIC_BOX_COLOURS[id][1]), id).toBeGreaterThan(0.1);
    for (const other of [MUSIC_GOLD.light, ...PAVING.tiles, GROUND.grass]) expect(apart(top, other), other).toBeGreaterThan(0.2);
  });

  it("lays soft shade round what stands, but none on the race road", () => {
    const spots = CITY_LOOK.shadeSpots();
    for (const thing of [TOWER, HOME, ...HOUSES]) expect(spots.some((s) => s.x === thing.x && s.z === thing.z && s.radius > thing.radius)).toBe(true);
    for (const spot of spots) expect(roadNearest(spot.x, spot.z).distance).toBeGreaterThan(CIRCUIT.halfWidth);
    expect(lightness(paint(-30, 38, 0.3))).toBeLessThan(lightness(paint(-30, 38)) - 0.03);
  });
});

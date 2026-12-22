import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { LANDING_LEAVES } from "@/game/world/garden/layout";
import { HILL, PATCH, PATHS, POND } from "@/game/world/garden/sites";
import { terrainHeight } from "@/game/world/garden/terrain";
import { apart, blueness, lightness } from "@/test/colours";
import { MUSIC_BOX_COLOURS } from "../../lib/palette";
import { GARDEN_LOOK } from "./look";
import { BLADES, CLOVER, GROUND, LANDING, PETALS, POT, REED, SKY, TUFTS, WATER } from "./palette";

function painted(x: number, z: number, shade = 0): THREE.Color {
  const color = new THREE.Color();
  GARDEN_LOOK.paintGround(color, { x, z, height: terrainHeight(x, z), steepness: 0, shade });
  return color;
}

describe("the paint on the ground of Dewdrop Garden", () => {
  it("lays a sandy bed under the middle of every path, away from the water and the patch", () => {
    for (const path of PATHS) {
      for (let i = 0; i + 1 < path.length; i++) {
        const [x, z] = [(path[i].x + path[i + 1].x) / 2, (path[i].z + path[i + 1].z) / 2];
        if (terrainHeight(x, z) < 1.1 || (x < PATCH.ground.east + 1.2 && x > PATCH.ground.west && z > PATCH.ground.north)) continue;
        expect(apart(painted(x, z), GROUND.path), `${x}, ${z}`).toBeLessThan(0.03);
      }
    }
  });

  it("digs the vegetable patch brown, grows moss on the hill, and puts sand by the sea and a green bed under the pond", () => {
    expect(Math.min(apart(painted(PATCH.middle.x, PATCH.middle.z), GROUND.soil), apart(painted(PATCH.middle.x, PATCH.middle.z), GROUND.soilLight))).toBeLessThan(0.06);
    expect(apart(painted(HILL.x, HILL.z), GROUND.moss)).toBeLessThan(0.05);
    expect(apart(painted(POND.x + 6, POND.z + 5), GROUND.pondBed)).toBeLessThan(0.08);
  });

  it("shades the grass a deeper green under what grows, with room under each flower in the shade", () => {
    expect(lightness(painted(-20, 46, 0.6))).toBeLessThan(lightness(painted(-20, 46)));
    expect(GARDEN_LOOK.shadeSpots().length).toBeGreaterThan(150);
  });
});

describe("the colours of Dewdrop Garden", () => {
  it("paints petals in four colours a child can tell apart, from each other and from every green", () => {
    PETALS.forEach((a, i) => {
      PETALS.slice(i + 1).forEach((b) => expect(apart(a, b)).toBeGreaterThan(0.12));
      for (const green of [...BLADES, ...TUFTS, GROUND.grass, GROUND.grassDeep]) expect(apart(a, green)).toBeGreaterThan(0.14);
    });
  });

  it("shows the landing leaves on the grass, their yellow ring on the leaf, and the pots and reeds on the greens", () => {
    for (const leaf of LANDING_LEAVES) expect(apart(painted(leaf.x, leaf.z), LANDING.leaf), leaf.id).toBeGreaterThan(0.07);
    expect(apart(LANDING.ring, LANDING.leaf)).toBeGreaterThan(0.08);
    for (const paint of [POT.clay, REED.head, CLOVER.flower]) expect(apart(paint, GROUND.grass)).toBeGreaterThan(0.2);
  });

  it("opens the sky blue above a warm horizon that the far sea melts into", () => {
    expect(blueness(SKY.top)).toBeGreaterThan(0.05);
    expect(blueness(SKY.horizon)).toBeLessThan(0);
    expect(SKY.fog).toBe(SKY.horizon);
    expect(apart(WATER.deep, GROUND.grass)).toBeGreaterThan(0.12);
  });

  it("paints the music box deeper below than above, and plain on the grass", () => {
    const [bottom, top] = MUSIC_BOX_COLOURS.garden;
    expect(lightness(bottom)).toBeLessThan(lightness(top));
    expect(apart(top, GROUND.grass)).toBeGreaterThan(0.25);
  });
});

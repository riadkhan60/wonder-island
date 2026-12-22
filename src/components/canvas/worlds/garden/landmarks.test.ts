import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { bridgeDeckHeight } from "@/game/world/props";
import { APPLE, BRIDGES, DEWDROPS, HOME, LANDING_LEAVES, LANDING_POTS, LEAF_HOUSE, LILY_PADS, POT_HOUSES, STAIR_POTS, STARS, GEMS, NPCS, WATERING_CAN } from "@/game/world/garden/layout";
import { bounds, corners, paintedIn, triangles } from "@/test/models";
import { buildApple, buildGiantDewdrop, buildLandingLeaf, buildLandmarks, buildLeafHouse, buildLilyPad, buildPotHouse, buildPotStep, buildSilkBridge, buildTeapot, buildWateringCan } from "./landmarks";
import { DOOR, LANDING, PAD, POT, SILK } from "./palette";
import { buildSolids } from "./solids";

const box = (geometry: THREE.BufferGeometry) => bounds(corners(geometry));

/** What someone looking straight down on a model sees first at (x, z), as a height and a colour. */
function fromAbove(geometry: THREE.BufferGeometry, x: number, z: number): { y: number; color: THREE.Color } | null {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  const ray = new THREE.Raycaster(new THREE.Vector3(x, 30, z), new THREE.Vector3(0, -1, 0));
  const hit = ray.intersectObject(mesh)[0];
  return hit ? { y: hit.point.y, color: new THREE.Color().fromBufferAttribute(geometry.attributes.color, hit.face!.a) } : null;
}
const near = (a: THREE.Color, hex: string) => {
  const b = new THREE.Color(hex);
  return Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) < 0.05;
};

describe("the landmarks of Dewdrop Garden", () => {
  const houses = [
    ["Milo's teapot", buildTeapot(), HOME.radius, 4.7],
    ["Lacey's leaf house", buildLeafHouse(), LEAF_HOUSE.radius, LEAF_HOUSE.height],
    ["a pot house", buildPotHouse("#3fa7c4"), POT_HOUSES[0].radius, 5.2],
  ] as const;

  it.each(houses)("stand %s on the ground, within its own patch below Milo's ears, a door in front", (_, geometry, radius, height) => {
    const { min, max } = box(geometry);
    expect(min.y).toBeGreaterThan(-0.1);
    expect(min.y).toBeLessThan(0.05);
    expect(max.y).toBeLessThan(height + 0.1);
    const low = corners(geometry).filter((p) => p.y < 1.2);
    expect(Math.max(...low.map((p) => Math.hypot(p.x, p.z)))).toBeLessThan(radius + 0.45);
    const knob = bounds(paintedIn(geometry, DOOR.knob));
    expect(knob.min.z).toBeGreaterThan(radius * 0.55);
    expect(knob.min.y).toBeGreaterThan(0.5);
  });

  it("stand the watering can and the apple as tall as they were measured", () => {
    for (const [geometry, spec] of [[buildWateringCan(), WATERING_CAN], [buildApple(), APPLE]] as const) {
      expect(box(geometry).max.y).toBeGreaterThan(spec.height - 0.5);
      expect(box(geometry).max.y).toBeLessThan(spec.height + 0.35);
      const low = corners(geometry).filter((p) => p.y < 1.5);
      expect(Math.max(...low.map((p) => Math.hypot(p.x, p.z)))).toBeLessThan(spec.radius + 0.1);
    }
  });

  it("are drawn in one go, for less than 25,000 triangles together", () => {
    const all = buildLandmarks();
    expect(all.attributes.color).toBeDefined();
    expect(triangles(all)).toBeLessThan(25000);
  });
});

describe("what Milo climbs, crosses and lands on", () => {
  it("tops every pot with flat clay just where he stands, as wide as he can stand on it", () => {
    for (const pot of [...STAIR_POTS, ...LANDING_POTS]) {
      const geometry = buildPotStep(pot);
      for (const x of [0.05, pot.radius * 0.5, pot.radius * 0.88]) {
        const seen = fromAbove(geometry, x, 0.02);
        expect(seen, pot.id).not.toBeNull();
        expect(Math.abs(seen!.y - pot.height), pot.id).toBeLessThan(0.1);
      }
    }
    expect(near(fromAbove(buildPotStep(STAIR_POTS[0]), 0.3, 0.3)!.color, POT.top)).toBe(true);
  });

  it("marks the tall pots, and none of the stair, with the same yellow ring as the landing leaves", () => {
    for (const pot of LANDING_POTS) expect(paintedIn(buildPotStep(pot), LANDING.ring).length).toBeGreaterThan(20);
    for (const pot of STAIR_POTS) expect(paintedIn(buildPotStep(pot), LANDING.ring)).toHaveLength(0);
    expect(paintedIn(buildLandingLeaf(), LANDING.ring).length).toBeGreaterThan(20);
  });

  it("shows the green top of every lily pad to someone looking down, right where Milo stands", () => {
    for (const pad of LILY_PADS) {
      const geometry = buildLilyPad(pad);
      for (const [x, z] of [[0.3, -0.3], [-0.5, -0.7], [0.9, -0.35]]) {
        const seen = fromAbove(geometry, x, z);
        expect(seen, pad.id).not.toBeNull();
        expect(Math.abs(seen!.y - pad.height), pad.id).toBeLessThan(0.05);
      }
      expect(near(fromAbove(geometry, 0.3, -0.35)!.color, PAD.top), pad.id).toBe(true);
    }
  });

  it("lays the landing leaves flat, no higher than a step over grass, as wide as Shimmer's rules say", () => {
    const { min, max } = box(buildLandingLeaf());
    expect(max.y).toBeLessThan(0.2);
    expect(max.x).toBeGreaterThan(LANDING_LEAVES[0].radius * 0.85);
    expect(min.z).toBeLessThan(-LANDING_LEAVES[0].radius);
  });

  it("weaves the silk bridge right under Milo's feet from bank to bank, and hangs dew along its rails", () => {
    const [bridge] = BRIDGES;
    const geometry = buildSilkBridge(bridge);
    for (let s = -bridge.length / 2 + 0.2; s < bridge.length / 2; s += 0.7) {
      const seen = fromAbove(geometry, 0.2, s);
      expect(seen).not.toBeNull();
      expect(Math.abs(seen!.y - bridgeDeckHeight(bridge, s))).toBeLessThan(0.07);
    }
    expect(paintedIn(geometry, SILK.deck).length).toBeGreaterThan(20);
    expect(triangles(geometry)).toBeLessThan(5000);
  });

  it("rounds the giant dewdrop up to where it bounces him", () => {
    const [spec] = DEWDROPS;
    const seen = fromAbove(buildGiantDewdrop(spec), 0, 0)!;
    expect(seen.y).toBeGreaterThan(spec.capHeight - 0.05);
    expect(seen.y).toBeLessThan(spec.capHeight + 0.12);
  });
});

describe("what stops Milo in Dewdrop Garden", () => {
  const solids = buildSolids();

  it("leaves every star, gem and friend free to be walked up to", () => {
    for (const spot of [...STARS.filter((s) => !s.ride), ...GEMS, ...NPCS]) {
      for (const solid of solids) {
        const reach = solid.shape === "drum" ? solid.radius : Math.hypot(solid.halfWide, solid.halfDeep);
        if (spot.y - 1 > solid.y + solid.half) continue;
        expect(Math.hypot(spot.x - solid.x, spot.z - solid.z), `${spot.id} and ${solid.of}`).toBeGreaterThan(reach + 0.45);
      }
    }
  });

  it("stands something solid at each house, the watering can, the apple and each game's thing", () => {
    const names = solids.map((s) => s.of);
    for (const of of ["teapot", "leaf-house", "pot-house-1", "pot-house-2", "pot-house-3", "watering-can", "apple", "painting-board", "cake-table", "dew-stalk", "leaf-drum"]) expect(names).toContain(of);
  });
});

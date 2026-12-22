import { describe, expect, it } from "vitest";
import { bridgeDeckHeight } from "../props";
import { WORLD } from "./config";
import {
  BRIDGE,
  buildClearZones,
  GIANT_PUMPKINS,
  HAY_STEPS,
  HOGLETS,
  LEAF_PILES,
  NPCS,
  ORCHARD,
  PUMPKIN_CART,
  SCARECROW,
  STARS,
  supportHeight,
  WINDMILL,
} from "./layout";
import { BROOK, HILLS, POND, STATIONS } from "./sites";
import { brookDistance, pathDistance, pondDistance, terrainHeight, terrainSlopeDegrees } from "./terrain";

/** A point `s` units along the bridge from its middle. */
function onBridge(s: number): { x: number; z: number } {
  return { x: BRIDGE.x + BRIDGE.dirX * s, z: BRIDGE.z + BRIDGE.dirZ * s };
}

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const star = (id: string) => STARS.find((s) => s.id === id)!;

describe("the bridge", () => {
  const south = onBridge(BRIDGE.length / 2);
  const north = onBridge(-BRIDGE.length / 2);

  it("crosses the brook: water under its middle, dry ground at both ends", () => {
    expect(brookDistance(BRIDGE.x, BRIDGE.z)).toBeLessThan(0.5);
    expect(terrainHeight(BRIDGE.x, BRIDGE.z)).toBeLessThan(-0.2);
    expect(terrainHeight(south.x, south.z)).toBeGreaterThan(0.8);
    expect(terrainHeight(north.x, north.z)).toBeGreaterThan(0.8);
    // Its +z end is the south one, nearer to where Milo starts.
    expect(south.z).toBeGreaterThan(north.z);
  });

  it("meets the ground at both ends, so Milo walks on without a step", () => {
    expect(Math.abs(bridgeDeckHeight(BRIDGE, BRIDGE.length / 2) - terrainHeight(south.x, south.z))).toBeLessThan(0.25);
    expect(Math.abs(bridgeDeckHeight(BRIDGE, -BRIDGE.length / 2) - terrainHeight(north.x, north.z))).toBeLessThan(0.25);
  });

  it("arches over the water, well clear of it", () => {
    expect(bridgeDeckHeight(BRIDGE, 0)).toBeGreaterThan(bridgeDeckHeight(BRIDGE, BRIDGE.length / 2) + 0.5);
    expect(bridgeDeckHeight(BRIDGE, 0)).toBeGreaterThan(WORLD.seaLevel + 1.5);
  });

  it("carries the main trail from one bank to the other", () => {
    expect(pathDistance(south.x, south.z)).toBeLessThan(1.2);
    expect(pathDistance(north.x, north.z)).toBeLessThan(1.2);
    expect(pathDistance(BRIDGE.x, BRIDGE.z)).toBeLessThan(1.2);
  });

  it("holds a star above the middle of its deck", () => {
    const s = star("meadow-star-bridge");
    expect(apart(s, BRIDGE)).toBeLessThan(0.5);
    expect(supportHeight(s.x, s.z)).toBeCloseTo(bridgeDeckHeight(BRIDGE, 0), 1);
    expect(s.y - bridgeDeckHeight(BRIDGE, 0)).toBeGreaterThan(1);
  });
});

describe("landmarks", () => {
  it("stands the windmill on top of its hill, leaving room for the star beside it", () => {
    const hill = HILLS.find((h) => h.id === "windmill-hill")!;
    expect(apart(WINDMILL, hill)).toBeLessThan(hill.topRadius);
    expect(WINDMILL.y).toBeGreaterThan(4);
    const s = star("meadow-star-windmill");
    expect(apart(s, WINDMILL)).toBeGreaterThan(WINDMILL.radius + 1.6);
    expect(apart(s, hill)).toBeLessThan(hill.topRadius + 0.5);
  });

  it("stands the scarecrow on the little hill, next to the star", () => {
    const knoll = HILLS.find((h) => h.id === "scarecrow-knoll")!;
    expect(apart(SCARECROW, knoll)).toBeLessThan(knoll.topRadius + 1.5);
    expect(SCARECROW.y).toBeCloseTo(terrainHeight(SCARECROW.x, SCARECROW.z), 5);
    const s = star("meadow-star-scarecrow");
    expect(apart(s, SCARECROW)).toBeGreaterThan(1.4);
    expect(apart(s, SCARECROW)).toBeLessThan(3.5);
  });

  it("has the three meadow friends, each standing in their own clearing", () => {
    expect(NPCS.map((n) => n.id).sort()).toEqual(["hattie", "rosie", "sadie"]);
    for (const npc of NPCS) {
      const station = STATIONS[npc.id as keyof typeof STATIONS];
      expect(apart(npc, station), npc.id).toBeLessThan(station.inner);
    }
  });

  it("keeps the hoglets on dry ground, out of the brook and the pond", () => {
    expect(HOGLETS.map((h) => h.name)).toEqual(["Prickle", "Tickle", "Pickle"]);
    for (const little of HOGLETS) {
      expect(terrainHeight(little.x, little.z), little.id).toBeGreaterThan(0.8);
      expect(brookDistance(little.x, little.z), little.id).toBeGreaterThan(BROOK.halfWidth + BROOK.bank);
    }
  });

  it("stacks the hay bales and heaps the leaf piles on dry ground, away from the water", () => {
    for (const item of [...HAY_STEPS, ...LEAF_PILES]) {
      expect(item.y, item.id).toBeGreaterThan(0.9);
      expect(brookDistance(item.x, item.z), item.id).toBeGreaterThan(BROOK.halfWidth + BROOK.bank + 1);
      expect(pondDistance(item.x, item.z), item.id).toBeGreaterThan(POND.radius + POND.bank + 1);
    }
  });

  it("plants a ring of apple trees around the star in the east", () => {
    const s = star("meadow-star-orchard");
    expect(apart(s, ORCHARD)).toBeLessThan(0.5);
    expect(ORCHARD.x).toBeGreaterThan(25);
    expect(ORCHARD.trees).toBeGreaterThanOrEqual(5);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x = ORCHARD.x + Math.cos(a) * ORCHARD.radius;
      const z = ORCHARD.z + Math.sin(a) * ORCHARD.radius;
      expect(terrainHeight(x, z), `angle ${i}`).toBeGreaterThan(0.95);
      expect(terrainSlopeDegrees(x, z), `angle ${i}`).toBeLessThan(20);
    }
  });
});

describe("the places Hattie sends Milo to", () => {
  const hattie = NPCS.find((n) => n.id === "hattie")!;
  const little = (id: string) => HOGLETS.find((h) => h.id === id)!;

  it("lets Prickle play by the cart of pumpkins, on the far side of the bridge", () => {
    const prickle = little("prickle");
    expect(apart(prickle, PUMPKIN_CART)).toBeLessThan(4);
    expect(apart(prickle, PUMPKIN_CART)).toBeGreaterThan(PUMPKIN_CART.length / 2 + 0.5);
    // North is -z: beyond the bridge, seen from Hattie's.
    expect(prickle.z).toBeLessThan(BRIDGE.z - 3);
    expect(hattie.z).toBeGreaterThan(BRIDGE.z + 3);
  });

  it("lets Tickle nap by the hay bales, south of Hattie", () => {
    const tickle = little("tickle");
    expect(Math.min(...HAY_STEPS.map((step) => apart(tickle, step)))).toBeLessThan(5);
    expect(Math.min(...HAY_STEPS.map((step) => apart(tickle, step)))).toBeGreaterThan(2);
    // South is +z.
    expect(tickle.z).toBeGreaterThan(hattie.z + 10);
  });

  it("puts Pickle under the apple trees in the east", () => {
    const pickle = little("pickle");
    expect(apart(pickle, ORCHARD)).toBeLessThan(ORCHARD.radius + 2.5);
    expect(apart(pickle, star("meadow-star-orchard"))).toBeGreaterThan(2.5);
    expect(pickle.x).toBeGreaterThan(hattie.x + 30);
  });
});

describe("the pumpkin patch", () => {
  const s = star("meadow-star-pumpkins");

  it("grows giant pumpkins in the north-east, around the star that hides there", () => {
    expect(GIANT_PUMPKINS.length).toBeGreaterThanOrEqual(4);
    for (const pumpkin of GIANT_PUMPKINS) {
      expect(pumpkin.x, pumpkin.id).toBeGreaterThan(18);
      expect(pumpkin.z, pumpkin.id).toBeLessThan(-10);
      const away = apart(pumpkin, s);
      expect(away, pumpkin.id).toBeLessThan(8);
      // The star hangs over open ground, not over a pumpkin.
      expect(away, pumpkin.id).toBeGreaterThan(pumpkin.radius + 1.2);
    }
    // Pumpkins on more than one side of the star, so it really is among them.
    expect(GIANT_PUMPKINS.some((p) => p.x < s.x)).toBe(true);
    expect(GIANT_PUMPKINS.some((p) => p.x > s.x)).toBe(true);
    expect(GIANT_PUMPKINS.some((p) => p.z < s.z)).toBe(true);
    expect(GIANT_PUMPKINS.some((p) => p.z > s.z)).toBe(true);
  });

  it("rests every pumpkin on dry, gentle ground with room of its own", () => {
    for (const pumpkin of GIANT_PUMPKINS) {
      expect(pumpkin.y, pumpkin.id).toBeCloseTo(terrainHeight(pumpkin.x, pumpkin.z), 5);
      expect(pumpkin.y, pumpkin.id).toBeGreaterThan(0.8);
      expect(terrainSlopeDegrees(pumpkin.x, pumpkin.z), pumpkin.id).toBeLessThan(10);
    }
    for (let i = 0; i < GIANT_PUMPKINS.length; i++) {
      for (let j = i + 1; j < GIANT_PUMPKINS.length; j++) {
        const a = GIANT_PUMPKINS[i];
        const b = GIANT_PUMPKINS[j];
        // Wide enough for a bunny to walk between them.
        expect(apart(a, b)).toBeGreaterThan(a.radius + b.radius + 1.6);
      }
    }
  });

  it("parks the cart on dry, level ground beside the patch, clear of Rosie's play mat", () => {
    expect(PUMPKIN_CART.y).toBeCloseTo(terrainHeight(PUMPKIN_CART.x, PUMPKIN_CART.z), 5);
    expect(PUMPKIN_CART.y).toBeGreaterThan(0.9);
    expect(terrainSlopeDegrees(PUMPKIN_CART.x, PUMPKIN_CART.z)).toBeLessThan(8);
    expect(apart(PUMPKIN_CART, STATIONS.rosie)).toBeGreaterThan(STATIONS.rosie.inner + PUMPKIN_CART.length / 2 + 1);
    for (const pumpkin of GIANT_PUMPKINS) {
      expect(apart(PUMPKIN_CART, pumpkin), pumpkin.id).toBeGreaterThan(pumpkin.radius + PUMPKIN_CART.length / 2 + 0.6);
    }
  });
});

describe("keep-clear zones", () => {
  const zones = buildClearZones();
  /** True when some zone covers the whole circle. */
  const covered = (x: number, z: number, radius: number) =>
    zones.some((zone) => Math.hypot(zone.x - x, zone.z - z) + radius <= zone.radius);

  it("keep trees and boulders off the windmill, the scarecrow, the cart and the giant pumpkins", () => {
    expect(covered(WINDMILL.x, WINDMILL.z, WINDMILL.radius + 1.5)).toBe(true);
    expect(covered(SCARECROW.x, SCARECROW.z, 1)).toBe(true);
    expect(covered(PUMPKIN_CART.x, PUMPKIN_CART.z, PUMPKIN_CART.length / 2 + 0.5)).toBe(true);
    for (const pumpkin of GIANT_PUMPKINS) expect(covered(pumpkin.x, pumpkin.z, pumpkin.radius + 0.5), pumpkin.id).toBe(true);
  });

  it("keep both ends of the bridge open", () => {
    for (const end of [-1, 1]) {
      const p = onBridge((BRIDGE.length / 2 + 2) * end);
      expect(covered(p.x, p.z, 2)).toBe(true);
    }
  });
});

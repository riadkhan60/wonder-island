import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { jumpHeightIn } from "@/game/logic/locomotion";
import { WORLD } from "./config";
import {
  BRIDGES,
  BUGLETS,
  BUGLET_BEDS,
  CHIMES,
  DEWDROPS,
  FLUFF_NEST,
  GEMS,
  HOME,
  LANDING_LEAVES,
  LANDING_POTS,
  LANDMARKS,
  LILY_PADS,
  MUSIC_BOX,
  NPCS,
  SEEDLINGS,
  STAIR_POTS,
  STARS,
  STEPS,
  supportHeight,
  LEAF_DRUM,
} from "./layout";
import { GAME_GROUNDS, ISLET, PATCH, POND, SPAWN } from "./sites";
import { terrainHeight } from "./terrain";
import { getWorld } from "../worlds";

const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const JUMP = jumpHeightIn({} as Parameters<typeof jumpHeightIn>[0]);

describe("what stands in Dewdrop Garden", () => {
  it("has Griff's leaf drum among what throws Milo up, a hop high and no higher than a dewdrop does", () => {
    const { bouncers } = getWorld("garden");
    const drum = bouncers.find((bouncer) => bouncer.id === LEAF_DRUM.id);
    expect(drum).toBe(LEAF_DRUM);
    const up = LEAF_DRUM.bounceSpeed;
    expect(up).toBeGreaterThan(PLAYER.jumpSpeed);
    for (const other of bouncers) expect(up).toBeLessThanOrEqual(other.bounceSpeed);
  });

  it("lays a trail of lily pads from the shore to the islet, each an easy hop from the last", () => {
    expect(LILY_PADS).toHaveLength(6);
    for (const [i, pad] of LILY_PADS.entries()) {
      expect(terrainHeight(pad.x, pad.z), pad.id).toBeGreaterThan(WORLD.deepWaterLimit);
      expect(pad.y + pad.height, pad.id).toBeCloseTo(0.16, 6);
      if (i === 0) continue;
      const gap = apart(pad, LILY_PADS[i - 1]) - 2 * pad.radius;
      expect(gap, pad.id).toBeGreaterThan(0.3);
      expect(gap, pad.id).toBeLessThan(1.6);
    }
    const last = LILY_PADS[LILY_PADS.length - 1];
    expect(apart(last, ISLET)).toBeLessThan(ISLET.outer + 1.5);
    expect(apart(LILY_PADS[0], POND)).toBeLessThan(POND.radius);
  });

  it("stands four pots in a stair, each a hop up and close beside the one before", () => {
    let top = STAIR_POTS[0].y;
    for (const [i, pot] of STAIR_POTS.entries()) {
      expect(pot.y + pot.height - top, pot.id).toBeLessThan(JUMP * 0.75);
      top = pot.y + pot.height;
      if (i === 0) continue;
      const gap = apart(pot, STAIR_POTS[i - 1]) - pot.radius - STAIR_POTS[i - 1].radius;
      expect(gap, pot.id).toBeGreaterThan(0.1);
      expect(gap, pot.id).toBeLessThan(1);
    }
  });

  it("stands three pots alone, far too high to jump up, each with a star on top for Shimmer to reach", () => {
    expect(LANDING_POTS).toHaveLength(3);
    for (const pot of LANDING_POTS) {
      expect(pot.height, pot.id).toBeGreaterThan(2 * JUMP);
      expect(pot.radius, pot.id).toBeGreaterThanOrEqual(2.2);
      for (const other of STEPS) if (other !== pot) expect(apart(pot, other) - other.radius - pot.radius).toBeGreaterThan(4);
      const star = STARS.find((s) => apart(s, pot) < 0.1);
      expect(star?.ride, pot.id).toBe("flying");
      expect(star!.y - pot.y - pot.height, pot.id).toBeCloseTo(1.2, 5);
    }
    expect(STARS.filter((s) => s.ride)).toHaveLength(3);
  });

  it("hangs one star over the giant dewdrop, out of reach of a jump", () => {
    const [drop] = DEWDROPS;
    const star = STARS.find((s) => apart(s, drop) < 0.1)!;
    expect(star.y - drop.y - PLAYER.centerHeight - JUMP).toBeGreaterThan(PLAYER.collectRadius);
  });

  it("scatters landing leaves so that none of the garden is far from one, each on level open ground", () => {
    for (const leaf of LANDING_LEAVES) {
      for (let a = 0; a < 8; a++) {
        const x = leaf.x + Math.cos((a * Math.PI) / 4) * leaf.radius;
        const z = leaf.z + Math.sin((a * Math.PI) / 4) * leaf.radius;
        expect(supportHeight(x, z), leaf.id).toBeCloseTo(leaf.y, 2);
      }
      for (const thing of [...LANDMARKS, HOME, ...STAIR_POTS, ...LANDING_POTS]) expect(apart(leaf, thing) - thing.radius - leaf.radius, leaf.id).toBeGreaterThan(1);
      for (const npc of NPCS) expect(apart(leaf, npc) - leaf.radius, `${leaf.id} vs ${npc.id}`).toBeGreaterThan(2);
    }
    expect(apart(LANDING_LEAVES[0], SPAWN)).toBeLessThan(15);
    for (let x = -70; x <= 70; x += 5) {
      for (let z = -70; z <= 70; z += 5) {
        if (Math.hypot(x, z) > 70) continue;
        expect(Math.min(...LANDING_LEAVES.map((leaf) => apart(leaf, { x, z }))), `${x},${z}`).toBeLessThan(42);
      }
    }
  });

  it("keeps everything that stands off the vegetable patch and the ground of every game", () => {
    const { west, east, north, south } = PATCH.ground;
    const standing = [...LANDMARKS, HOME, ...STEPS, ...LANDING_LEAVES, ...DEWDROPS.map((d) => ({ ...d, radius: d.capRadius })), ...SEEDLINGS.map((s) => ({ ...s, radius: 0.6 }))];
    for (const thing of standing) {
      const outside = Math.hypot(Math.max(west - thing.x, 0, thing.x - east), Math.max(north - thing.z, 0, thing.z - south));
      expect(outside - thing.radius, `${thing.x},${thing.z}`).toBeGreaterThan(0.5);
      for (const ground of GAME_GROUNDS) expect(apart(thing, ground) - thing.radius - ground.radius, `${thing.x},${thing.z}`).toBeGreaterThan(-0.5);
    }
  });

  it("swings the silk bridge over the whole of the stream, from bank to bank", () => {
    const [bridge] = BRIDGES;
    for (const end of [-1, 1]) expect(terrainHeight(bridge.x, bridge.z + (end * bridge.length) / 2)).toBeGreaterThan(1.3);
    expect(terrainHeight(bridge.x, bridge.z)).toBeLessThan(WORLD.deepWaterLimit);
  });

  it("makes a bed of fluff for each of the five buglets, beside Lacey", () => {
    expect(BUGLETS.map((b) => b.name)).toEqual(["Fleck", "Freckle", "Smudge", "Pippin", "Polka"]);
    expect(BUGLET_BEDS).toHaveLength(5);
    for (const bed of BUGLET_BEDS) expect(apart(bed, FLUFF_NEST)).toBeLessThan(FLUFF_NEST.radius);
    expect(apart(NPCS[0], FLUFF_NEST)).toBeLessThan(7);
  });

  it("stands the toadstools on an arc open to the south, lowest note on Milo's left as he faces them", () => {
    expect(CHIMES.map((c) => c.note)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(CHIMES[0].x).toBeLessThan(CHIMES[7].x);
    for (const c of CHIMES) expect(c.z).toBeLessThan(MUSIC_BOX.z);
  });

  it("counts twenty stars, eight gems and six seedlings, each with words for a child", () => {
    expect(STARS).toHaveLength(20);
    expect(GEMS).toHaveLength(8);
    expect(SEEDLINGS).toHaveLength(6);
    for (const spot of [...STARS, ...GEMS, ...SEEDLINGS]) {
      expect(spot.hint, spot.id).toMatch(/^[A-Z].*[.!]$/);
      expect(spot.hint.length, spot.id).toBeLessThanOrEqual(60);
    }
  });
});

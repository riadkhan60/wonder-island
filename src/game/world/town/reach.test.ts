import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { walkableFromStart } from "@/test/places";
import { solids } from "../clearance";
import { getWorld } from "../worlds";
import {
  BRIDGES,
  CUSHIONS,
  DIGGER_SHED,
  DOORS,
  GEMS,
  HOUSES,
  KITS,
  KIT_NEST,
  MUSIC_BOX,
  NPCS,
  STARS,
  STEPS,
} from "./layout";
import { CRANE_PLOT, DIGGER_BAY, NEW_ROAD, NEW_ROAD_GROUND, PIPE_YARD, POND, QUARRY, RAMP_RUN, SCALE_YARD, type LevelRect } from "./sites";

/**
 * Builder's Town has a pond, a stream with steep banks, houses, sheds and machines.
 * None of them may fence anything in: a child on foot can walk to everything there
 * is to find, to every friend and to the ground of every game, and across the
 * stream on either bridge.
 */
describe("walking round Builder's Town", () => {
  const world = getWorld("town");
  const walkable = walkableFromStart(world);
  /** Whether Milo can walk to within a step of a spot. */
  const near = (spot: { x: number; z: number }, reach = 1.5) => {
    for (let dx = -reach; dx <= reach; dx += 0.5) {
      for (let dz = -reach; dz <= reach; dz += 0.5) {
        if (Math.hypot(dx, dz) <= reach && walkable({ x: spot.x + dx, z: spot.z + dz })) return true;
      }
    }
    return false;
  };

  it("knows what cannot be walked to: the open sea, Bea's pond, the stream and the inside of a building", () => {
    expect(walkable({ x: 0, z: 130 })).toBe(false);
    expect(walkable({ x: 130, z: 0 })).toBe(false);
    expect(walkable({ x: 0, z: -130 })).toBe(false);
    expect(walkable(POND)).toBe(false);
    expect(walkable({ x: 23, z: -44 })).toBe(false);
    for (const house of HOUSES) expect(walkable(house), house.id).toBe(false);
    expect(walkable(DIGGER_SHED)).toBe(false);
  });

  it("reaches every star, gem, kit and door to paint on foot", () => {
    const cushion = CUSHIONS[0];
    for (const star of STARS) {
      // The star over the cushion is reached by bouncing on it, so walking up to the cushion is enough.
      const reach = star.id === "town-star-cushion" ? cushion.capRadius + 1.5 : star.id === "town-star-bricks" ? STEPS[2].radius + 1.5 : 1.5;
      expect(near(star, reach), star.id).toBe(true);
    }
    for (const gem of GEMS) expect(near(gem), gem.id).toBe(true);
    for (const kit of KITS) expect(near(kit), kit.id).toBe(true);
    for (const door of DOORS) expect(near(door), door.id).toBe(true);
  });

  it("reaches every friend, the digger, the music box, the kits' nest, the brick stacks and the cushion", () => {
    for (const npc of NPCS) expect(near(npc, 3), npc.id).toBe(true);
    expect(near(DIGGER_BAY, 2)).toBe(true);
    expect(near(MUSIC_BOX, 2.5)).toBe(true);
    expect(near(KIT_NEST, KIT_NEST.radius + 1)).toBe(true);
    for (const step of STEPS) expect(near(step, step.radius + 1.5), step.id).toBe(true);
    for (const cushion of CUSHIONS) expect(near(cushion, cushion.capRadius + 1.5), cushion.id).toBe(true);
  });

  it("reaches the ground of every game, all round whatever stands on it", () => {
    const hard = solids("town");
    const grounds: [string, LevelRect][] = [
      ["the quarry", QUARRY.ground],
      ["the crane plot", CRANE_PLOT.ground],
      ["the new road", NEW_ROAD_GROUND],
      ["the scale yard", SCALE_YARD.ground],
      ["the ramp run", RAMP_RUN.ground],
      ["the pipe yard", PIPE_YARD.ground],
    ];
    for (const [name, ground] of grounds) {
      let open = 0;
      for (let x = Math.ceil(ground.west); x <= ground.east; x += 2) {
        for (let z = Math.ceil(ground.north); z <= ground.south; z += 2) {
          // Somewhere Milo could stand, well clear of anything hard on the ground.
          if (hard.some((s) => Math.hypot(s.x - x, s.z - z) < s.reach + PLAYER.radius + 0.6)) continue;
          open++;
          expect(walkable({ x, z }), `${name} at ${x}, ${z}`).toBe(true);
        }
      }
      expect(open, name).toBeGreaterThan(3);
    }
  });

  it("walks up the new road between its fences and out between the bollards at its far end", () => {
    const end = NEW_ROAD.z - NEW_ROAD.length;
    expect(walkable({ x: NEW_ROAD.x, z: NEW_ROAD.z - 20 })).toBe(true);
    expect(walkable({ x: NEW_ROAD.x, z: end })).toBe(true);
    expect(walkable({ x: NEW_ROAD.x, z: end - 3 })).toBe(true);
  });

  it("crosses the stream on both bridges", () => {
    for (const bridge of BRIDGES) {
      // The middle of the deck, over deep water.
      expect(walkable(bridge), bridge.id).toBe(true);
      for (const end of [-1, 1]) {
        const s = end * (bridge.length / 2 + 1.5);
        const beyond = { x: bridge.x + bridge.dirX * s, z: bridge.z + bridge.dirZ * s };
        expect(walkable(beyond), `${bridge.id}, beyond its ${end < 0 ? "start" : "end"}`).toBe(true);
      }
    }
  });
});

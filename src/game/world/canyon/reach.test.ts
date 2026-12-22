import { describe, expect, it } from "vitest";
import { apart, walkableFromStart } from "@/test/places";
import { getWorld } from "../worlds";
import { GRID, gridSpot } from "./circuit";
import { FLAGS, GEMS, HOUSES, KITS, MAILBOXES, MESAS, MUSIC_BOX, NPCS, POST, STARS, STEPS, TYRE_BOUNCERS } from "./layout";
import { CAR_PARK, JUMP_STRIP, KART_BAY, SKITTLE_LANE } from "./sites";

/**
 * The canyon has walls of rock, tyre walls and a race track all round it.
 * None of them may fence anything in: a child on foot can walk to everything
 * there is to find, and to the start of every game.
 */
describe("walking round Turbo Canyon", () => {
  const world = getWorld("canyon");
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

  it("knows what cannot be walked to: the open sea, and the inside of a mesa or a house", () => {
    expect(walkable({ x: 0, z: 130 })).toBe(false);
    expect(walkable({ x: 130, z: 0 })).toBe(false);
    for (const mesa of MESAS) expect(near(mesa, 1.5), `mesa at ${mesa.x}, ${mesa.z}`).toBe(false);
    for (const house of HOUSES) expect(walkable(house), house.id).toBe(false);
    expect(walkable(POST)).toBe(false);
  });

  it("reaches every star, gem, kit and flag on foot", () => {
    for (const star of STARS) expect(near(star), star.id).toBe(true);
    for (const gem of GEMS) expect(near(gem), gem.id).toBe(true);
    for (const kit of KITS) expect(near(kit), kit.id).toBe(true);
    for (const flag of FLAGS) expect(near(flag), flag.id).toBe(true);
  });

  it("reaches every friend, the kart, the music box, the podium and both big tyres", () => {
    for (const npc of NPCS) expect(near(npc, 3), npc.id).toBe(true);
    expect(near(KART_BAY, 2)).toBe(true);
    expect(near(MUSIC_BOX, 2.5)).toBe(true);
    for (const step of STEPS) expect(near(step, step.radius + 1.5), step.id).toBe(true);
    for (const tyre of TYRE_BOUNCERS) expect(near(tyre, tyre.capRadius + 1.5), tyre.id).toBe(true);
  });

  it("reaches the post office, every house and every mailbox", () => {
    expect(near(POST, POST.radius + 1.5)).toBe(true);
    for (const house of HOUSES) expect(near(house, house.radius + 1.5), house.id).toBe(true);
    for (const box of MAILBOXES) expect(near(box, 1.5), `the ${box.point} mailbox`).toBe(true);
  });

  it("reaches the start grid and the ground of every game", () => {
    for (let slot = 0; slot < GRID.length; slot++) expect(walkable(gridSpot(slot)), `grid place ${slot}`).toBe(true);
    for (let x = JUMP_STRIP.west; x <= JUMP_STRIP.east; x += 4) expect(walkable({ x, z: JUMP_STRIP.z }), `jump strip at ${x}`).toBe(true);
    for (let z = CAR_PARK.back + 1; z <= CAR_PARK.south; z += 3) expect(walkable({ x: CAR_PARK.x, z }), `car park at ${z}`).toBe(true);
    for (let x = SKITTLE_LANE.west; x <= SKITTLE_LANE.east; x += 4) expect(walkable({ x, z: SKITTLE_LANE.z }), `skittle lane at ${x}`).toBe(true);
  });

  it("can be walked all the way round, on the race track", () => {
    const { corners } = world.drive!.circuit;
    for (const corner of corners) {
      // The road passes inside each corner of its outline; somewhere near every corner there is road to stand on.
      const here = { x: corner.x, z: corner.z };
      expect(near(here, corner.radius + 2), `the corner at ${corner.x}, ${corner.z}`).toBe(true);
    }
    // And the far north, behind the canyon, is not cut off either.
    expect(walkable({ x: 0, z: -60 })).toBe(true);
    expect(apart({ x: 0, z: -60 }, world.spawn)).toBeGreaterThan(100);
  });
});

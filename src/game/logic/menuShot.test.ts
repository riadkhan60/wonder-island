import { describe, expect, it } from "vitest";
import { STANDING } from "@/game/world/airfield/layout";
import { ALL_WORLDS, getWorld } from "@/game/world/worlds";
import { MENU_FOCUS, createMenuShot, menuShot } from "./menuShot";

const LANDSCAPE = 16 / 9;
const PORTRAIT = 9 / 19.5;

/** Positive when `point` is to the right of the camera's line of sight, seen from above. */
function sideOf(shot: ReturnType<typeof createMenuShot>, point: { x: number; z: number }): number {
  const forwardX = shot.look.x - shot.position.x;
  const forwardZ = shot.look.z - shot.position.z;
  const toPointX = point.x - shot.position.x;
  const toPointZ = point.z - shot.position.z;
  // The camera's right is forward × up = (-forwardZ, 0, forwardX).
  return toPointX * -forwardZ + toPointZ * forwardX;
}

describe("menuShot", () => {
  it("circles the island at a steady height and distance", () => {
    const early = menuShot(createMenuShot(), 0, LANDSCAPE, false);
    const later = menuShot(createMenuShot(), 40, LANDSCAPE, false);
    const distance = (shot: typeof early) => Math.hypot(shot.position.x - MENU_FOCUS.x, shot.position.z - MENU_FOCUS.z);
    expect(distance(later)).toBeCloseTo(distance(early), 6);
    expect(later.position.y).toBe(early.position.y);
    expect(Math.hypot(later.position.x - early.position.x, later.position.z - early.position.z)).toBeGreaterThan(5);
  });

  it("puts the island to the right of the title on wide screens", () => {
    for (const time of [0, 17, 90, 300]) {
      const shot = menuShot(createMenuShot(), time, LANDSCAPE, false);
      expect(sideOf(shot, MENU_FOCUS)).toBeGreaterThan(0);
      // Still close enough to stay well inside the picture.
      expect(Math.hypot(shot.look.x - MENU_FOCUS.x, shot.look.z - MENU_FOCUS.z)).toBeLessThan(14);
    }
  });

  it("looks straight at the island on tall screens, where the title sits above it", () => {
    const shot = menuShot(createMenuShot(), 12, PORTRAIT, false);
    expect(shot.look).toEqual({ x: MENU_FOCUS.x, y: MENU_FOCUS.y, z: MENU_FOCUS.z });
  });

  it("stands further back on tall screens so the island still fits", () => {
    const wide = menuShot(createMenuShot(), 0, LANDSCAPE, false);
    const tall = menuShot(createMenuShot(), 0, PORTRAIT, false);
    const distance = (shot: typeof wide) => Math.hypot(shot.position.x - MENU_FOCUS.x, shot.position.z - MENU_FOCUS.z);
    expect(distance(tall)).toBeGreaterThan(distance(wide));
  });

  it("holds still for players who asked their device for less motion", () => {
    const early = menuShot(createMenuShot(), 0, LANDSCAPE, true);
    const later = menuShot(createMenuShot(), 500, LANDSCAPE, true);
    expect(later).toEqual(early);
  });

  it("circles whichever world's meadow it is given", () => {
    const hills = { x: 12, y: 3, z: -7 };
    const forest = menuShot(createMenuShot(), 25, PORTRAIT, false);
    const snow = menuShot(createMenuShot(), 25, PORTRAIT, false, hills);
    expect(snow.look).toEqual(hills);
    // The same flight, moved over to the other meadow.
    expect(snow.position.x - hills.x).toBeCloseTo(forest.position.x - MENU_FOCUS.x, 6);
    expect(snow.position.z - hills.z).toBeCloseTo(forest.position.z - MENU_FOCUS.z, 6);
    expect(sideOf(menuShot(createMenuShot(), 25, LANDSCAPE, false, hills), hills)).toBeGreaterThan(0);
  });

  it("flies higher when a world asks it to, and only then", () => {
    const usual = menuShot(createMenuShot(), 25, LANDSCAPE, false);
    const high = menuShot(createMenuShot(), 25, LANDSCAPE, false, MENU_FOCUS, 27);
    expect(high.position.y).toBe(27);
    expect(high.position.y).toBeGreaterThan(usual.position.y);
    // Otherwise the same flight.
    expect(high.position.x).toBeCloseTo(usual.position.x, 6);
    expect(high.position.z).toBeCloseTo(usual.position.z, 6);
    expect(high.look).toEqual(usual.look);
  });

  it("clears the summit of every world all the way round", () => {
    for (const world of ALL_WORLDS) {
      for (const aspect of [LANDSCAPE, PORTRAIT]) {
        for (let time = 0; time < 210; time += 3) {
          const shot = menuShot(createMenuShot(), time, aspect, false, world.menuFocus, world.menuHeight);
          const ground = Math.max(world.terrainHeight(shot.position.x, shot.position.z), world.config.seaLevel);
          expect(shot.position.y - ground, `${world.id} at ${time}s`).toBeGreaterThan(3);
        }
      }
    }
  });

  it("has the airfield's tower, its mast and its other tall things in the picture, and none of them right before the camera", () => {
    const { menuFocus, menuHeight } = getWorld("airfield");
    for (const aspect of [LANDSCAPE, PORTRAIT]) {
      for (let time = 0; time < 210; time++) {
        const { position, look } = menuShot(createMenuShot(), time, aspect, false, menuFocus, menuHeight);
        for (const { x, z, radius, height } of STANDING) {
          const ahead = (x - position.x) * (look.x - position.x) + (z - position.z) * (look.z - position.z) > 0;
          const down = Math.max(0, position.y - getWorld("airfield").terrainHeight(x, z) - height);
          const gap = Math.hypot(x - position.x, z - position.z, down) - radius;
          if (ahead) expect(gap, `${x}, ${z} at ${time} s`).toBeGreaterThan(12);
        }
      }
    }
  });

  it("fills in the shot it was given instead of making a new one every frame", () => {
    const shot = createMenuShot();
    expect(menuShot(shot, 3, LANDSCAPE, false)).toBe(shot);
  });
});

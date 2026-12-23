import { describe, expect, it } from "vitest";
import { startActivity } from "@/game/logic/activities";
import { CASTLE_PARK, GAME_PARK, courseGround } from "@/game/logic/castleSite";
import { PONY } from "@/game/logic/pony";
import { MAZE_GATE, MAZE_HEDGE, MAZE_HEDGES, supportHeight } from "@/game/world/castle/layout";
import { ACTION_GAMES } from "@/game/world/types";
import { apart, lightness } from "@/test/colours";
import { bounds, corners, paintedIn, triangles } from "@/test/models";
import { buildGateRibbon, gateRibbonPlace, isMazeClosed } from "./gateRibbon";
import { CLOTH, LEAF } from "./palette";

const place = gateRibbonPlace();
/** The ribbon's corners where it hangs, in the park. */
const hung = corners(buildGateRibbon()).map(({ x, y, z }) => ({
  x: place.x + x * Math.cos(place.yaw) + z * Math.sin(place.yaw),
  y: place.y + y,
  z: place.z - x * Math.sin(place.yaw) + z * Math.cos(place.yaw),
}));
/** What stands in Domino's way in the games and not between them. */
const added = GAME_PARK.obstacles.filter((o) => !CASTLE_PARK.obstacles.includes(o));

describe("the ribbon across the way into the maze", () => {
  it("is there for as long as a game on Domino's back is on, and never else", () => {
    for (const id of ACTION_GAMES) expect(isMazeClosed(startActivity(id, 1, 3, 0)), id).toBe(id === "galloping" || id === "reading");
    expect(isMazeClosed(null)).toBe(false);
  });

  it("hangs just where she can go no further, from the one hedge to the other, with no gap to slip through", () => {
    expect(added.length).toBeGreaterThan(4);
    for (const round of [0, 1, 2]) expect(courseGround(round).obstacles).toBe(GAME_PARK.obstacles);
    for (const o of added) {
      const near = Math.min(...hung.map((p) => Math.hypot(p.x - o.x, p.z - o.z)));
      expect(near, `${o.x}, ${o.z}`).toBeLessThan(0.4);
    }
    const { ax, az, bx, bz } = MAZE_GATE;
    const long = Math.hypot(bx - ax, bz - az);
    for (let d = 0; d <= long; d += 0.1) {
      const at = { x: ax + ((bx - ax) * d) / long, z: az + ((bz - az) * d) / long };
      const room = Math.min(...GAME_PARK.obstacles.map((o) => Math.hypot(o.x - at.x, o.z - at.z) - o.reach));
      expect(room, `${d.toFixed(1)} m along`).toBeLessThan(PONY.radius);
    }
    // Both its ends are in a hedge.
    for (const end of [{ x: ax, z: az }, { x: bx, z: bz }]) {
      const tied = hung.filter((p) => Math.hypot(p.x - end.x, p.z - end.z) < MAZE_HEDGE.thick / 2);
      expect(tied.length, `${end.x}, ${end.z}`).toBeGreaterThan(0);
      expect(MAZE_HEDGES.some((h) => [[h.ax, h.az], [h.bx, h.bz]].some(([x, z]) => Math.hypot(x - end.x, z - end.z) < 0.01))).toBe(true);
    }
  });

  it("is as high as her chest, over the ground and under the tops of the hedges", () => {
    for (const p of hung) {
      const up = p.y - supportHeight(p.x, p.z);
      expect(up).toBeGreaterThan(0.15);
      expect(up).toBeLessThan(MAZE_HEDGE.high + 0.05);
    }
    const middle = hung.filter((p) => Math.hypot(p.x - place.x, p.z - place.z) < 0.4).map((p) => p.y - supportHeight(p.x, p.z));
    expect(Math.max(...middle)).toBeGreaterThan(0.6);
  });

  it("stands out from the hedges, is the same from both sides, and costs next to nothing to draw", () => {
    const ribbon = buildGateRibbon();
    const { min, max } = bounds(corners(ribbon));
    expect(max.z).toBeCloseTo(-min.z, 1);
    expect(triangles(ribbon)).toBeLessThan(420);
    // Plum, and flags and bows that are much lighter than the leaves behind them.
    expect(paintedIn(ribbon, CLOTH.plum).length).toBeGreaterThan(20);
    for (const pale of [CLOTH.gold, CLOTH.cream]) {
      expect(paintedIn(ribbon, pale).length, pale).toBeGreaterThan(8);
      for (const leaf of [LEAF.hedge, LEAF.hedgeTop, LEAF.hedgeDark]) {
        expect(apart(pale, leaf), `${pale} on ${leaf}`).toBeGreaterThan(0.15);
        expect(lightness(pale), `${pale} on ${leaf}`).toBeGreaterThan(lightness(leaf));
      }
    }
  });
});

/** Where it sparkles on the flight over the sea: where a snore pops, where somebody lands in a cup, and all about when an island is all together. */
import { describe, expect, it } from "vitest";
import { ace, besideIsland, fly, ofType } from "@/test/bigRescue";
import { littleOnesOf } from "@/game/chapter/adrift";
import { snoreAt } from "@/game/chapter/snores";
import { GLIDER_SEATS } from "../worlds/airfield/planes";
import { placePoint } from "../worlds/peaks/rides";
import { chapterView } from "./chapterView";
import { seaSparkles } from "./seaSparkles";
import { SeaShown } from "./seaShown";

const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe("sparkles over the sea", () => {
  it("are where something nice has happened, never too many at once, and only then", () => {
    const from = besideIsland("beach");
    const shown = new SeaShown(from);
    const seen: Record<string, number> = {};
    const { events } = fly(ace, {
      from,
      most: 2,
      done: (sea) => sea.islands.beach.stage === "following",
      look: (sea, happened) => {
        shown.go(sea, 2, 1 / 30, false);
        for (const event of happened) {
          const bursts = seaSparkles(event, sea.now, shown.place);
          seen[event.type] = (seen[event.type] ?? 0) + bursts.length;
          // There is room for a hundred and twenty of them.
          expect(bursts.reduce((sum, { count }) => sum + count!, 0), event.type).toBeLessThanOrEqual(60);
          if (event.type === "pop") {
            const at = snoreAt(event.world, event.snore, sea.now);
            expect(Math.hypot(flat(bursts[0], at), bursts[0].y - at.y)).toBeLessThan(0.01);
          }
          if (event.type === "caught") {
            // Its own cup on her wing, not where it still is.
            const [x, y, z] = GLIDER_SEATS[littleOnesOf("beach").findIndex(({ id }) => id === event.who)];
            const cup = placePoint(shown.place, [x, y, z]);
            expect(Math.hypot(flat(bursts[0], cup), bursts[0].y - cup.y)).toBeLessThan(0.35);
          }
          if (event.type === "together") {
            const cloud = chapterView.clouds.find(({ world }) => world === "beach")!;
            expect(Math.min(...bursts.map((burst) => flat(burst, cloud)))).toBeLessThan(1);
            expect(Math.min(...bursts.map((burst) => flat(burst, shown.place)))).toBeLessThan(1);
            for (const { colors } of bursts) expect(new Set(colors).size).toBeGreaterThan(3);
          }
        }
      },
    });
    expect(ofType(events, "caught")).toHaveLength(littleOnesOf("beach").length);
    expect(seen.pop).toBe(ofType(events, "pop").length);
    expect(seen.caught).toBe(littleOnesOf("beach").length);
    expect(seen.together).toBe(2);
    for (const type of Object.keys(seen)) if (!["pop", "caught", "together"].includes(type)) expect(seen[type], type).toBe(0);
    // The great cloud opens its eyes, and that is something.
    const opens = seaSparkles({ type: "opens" }, 0, shown.place);
    expect(opens.length).toBeGreaterThan(0);
    for (const { x, y, z } of opens) {
      expect(Math.hypot(x, z)).toBeLessThan(40);
      expect(y).toBeGreaterThan(8);
    }
  });
});

/** Where it sparkles in Friendship Field: over whoever says hello, over all of them when they cheer, and at Milo's feet where flowers open. */
import { afterEach, describe, expect, it } from "vitest";
import type { FieldEvent } from "@/game/chapter/field";
import { FIELD_START } from "@/game/chapter/fieldPlaces";
import { FLIERS, WALKERS } from "@/game/chapter/formations";
import { sizeOf } from "@/game/chapter/sizes";
import { everybodyRound } from "@/test/onTheField";
import { chapterView, clearView } from "./chapterView";
import { FieldShown } from "./fieldShown";
import { fieldSparkles } from "./fieldSparkles";
import { TINTS } from "./palette";

afterEach(clearView);

const MILO = { ...FIELD_START };
const HERE = { milo: MILO, flower: "#ff7fa5" };
const sparkles = (event: FieldEvent) => fieldSparkles(event, HERE);
const count = (event: FieldEvent) => sparkles(event).reduce((sum, burst) => sum + burst.count!, 0);
const flat = (a: { x: number; z: number }) => Math.hypot(a.x - MILO.x, a.z - MILO.z);

describe("sparkles in Friendship Field", () => {
  it("fly up over the head of whoever says hello, wherever they are just then", () => {
    new FieldShown().go(everybodyRound(MILO), 0, false);
    for (const { who } of [...WALKERS, ...FLIERS]) {
      const person = chapterView.people.find((one) => one.who === who.id)!;
      const [burst, ...more] = sparkles({ type: "hello", who: who.id });
      expect(more, who.id).toHaveLength(0);
      expect(Math.hypot(burst.x - person.x, burst.z - person.z), who.id).toBeLessThan(0.01);
      expect(burst.y - person.y - sizeOf(who).tall, who.id).toBeGreaterThan(0.1);
      expect(burst.y - person.y - sizeOf(who).tall, who.id).toBeLessThan(0.8);
      expect(burst.count).toBeLessThanOrEqual(10);
    }
    expect(sparkles({ type: "hello", who: "penny" })[0].colors).toContain(TINTS.snow);
  });

  it("are confetti over all of them when they cheer, when everybody is there, and when a picture opens", () => {
    for (const event of [{ type: "calls", call: "hooray" }, { type: "all-here" }, { type: "paints", n: 0 }] as FieldEvent[]) {
      const bursts = sparkles(event);
      expect(bursts.length, event.type).toBeGreaterThan(1);
      for (const { y, colors } of bursts) {
        expect(y).toBeGreaterThan(MILO.y + 1.5);
        expect(new Set(colors).size).toBeGreaterThan(3);
      }
      // To every side of him, and not all in one place.
      expect(Math.max(...bursts.map(flat))).toBeGreaterThan(3);
      expect(Math.max(...bursts.map(flat))).toBeLessThan(12);
      // There is room for a hundred and twenty of them.
      expect(count(event)).toBeLessThanOrEqual(80);
    }
  });

  it("are few and rosy round a hug, and go up slowly", () => {
    const [burst] = sparkles({ type: "calls", call: "hug" });
    expect(flat(burst)).toBeLessThan(0.5);
    expect(burst.gravity!).toBeLessThan(1);
    expect(burst.count).toBeLessThanOrEqual(24);
  });

  it("are a few petals in the colour of the flowers that open at his feet", () => {
    const [burst, ...more] = sparkles({ type: "blooms", n: 12 });
    expect(more).toHaveLength(0);
    expect(flat(burst)).toBeLessThan(2.5);
    expect(burst.y - MILO.y).toBeLessThan(0.8);
    expect(burst.colors).toContain(HERE.flower);
    // Up to three times in a second: never more than a few.
    expect(burst.count).toBeLessThanOrEqual(5);
    // Not every time at the same place.
    const places = Array.from({ length: 8 }, (_, n) => sparkles({ type: "blooms", n })[0]).map(({ x, z }) => `${x.toFixed(1)}, ${z.toFixed(1)}`);
    expect(new Set(places).size).toBeGreaterThan(5);
  });

  it("are nowhere at anything else", () => {
    const quiet: FieldEvent[] = [
      { type: "comes", world: "forest" },
      { type: "calls", call: "line" },
      { type: "calls", call: "together" },
      { type: "calls", call: "heart" },
      { type: "dozes" },
      { type: "wakes" },
      { type: "flowers", n: 1 },
      { type: "follows" },
      { type: "up" },
      { type: "down" },
      { type: "picture", n: 0 },
      { type: "buds", n: 1 },
    ];
    for (const event of quiet) expect(sparkles(event), event.type).toEqual([]);
    // Somebody who is not in the picture.
    expect(sparkles({ type: "hello", who: "rosie" })).toEqual([]);
  });
});

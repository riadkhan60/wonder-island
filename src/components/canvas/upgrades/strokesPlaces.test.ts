/** The strokes on everything the islands have built: as large as they were painted, wherever they lie. */
import { readdirSync } from "node:fs";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { ALL_WORLDS } from "@/game/world/worlds";
import { drawnOut, strokes } from "@/test/strokes";
import { madeAt } from "../lib/geometry";
import { SURFACES, type Surface } from "../lib/surfaces";
import { RULES } from "./strokeRules";

const FOLDER = "src/components/canvas/worlds";
/** What is built of each surface, in square metres, and how much of that has its strokes drawn out to twice their size or squeezed to half of it. */
const areas: Partial<Record<Surface, { all: number; out: number }>> = {};
let models = 0;

beforeAll(async () => {
  for (const { id } of ALL_WORLDS) {
    for (const file of readdirSync(`${FOLDER}/${id}`).filter((name) => /^[a-zA-Z]+\.ts$/.test(name))) {
      const all = (await import(`../worlds/${id}/${file.slice(0, -3)}.ts`)) as Record<string, unknown>;
      for (const [name, build] of Object.entries(all)) {
        if (!name.startsWith("build") || typeof build !== "function" || build.length > 0) continue;
        const model: unknown = (build as () => unknown)();
        if (!(model instanceof THREE.BufferGeometry) || !model.attributes.made) continue;
        models++;
        for (const { corner, least, most, area } of drawnOut(model, strokes(model))) {
          const surface = SURFACES[madeAt(model, corner)];
          if (surface === "nothing" || !RULES[surface]) continue;
          const sum = (areas[surface] ??= { all: 0, out: 0 });
          sum.all += area;
          if (most > 2 || least < 0.5) sum.out += area;
        }
      }
    }
  }
}, 120_000);

describe("the strokes on what the islands have built", () => {
  it("are there for everything that is built", () => {
    expect(models).toBeGreaterThan(200);
    expect(Object.keys(areas).sort()).toEqual(Object.keys(RULES).sort());
    for (const [surface, { all }] of Object.entries(areas)) expect(all, surface).toBeGreaterThan(100);
  });

  it("are those of cloth on a cushion, a sack or a book as well, which are made of it on the outside", () => {
    expect(RULES.cover!.runs).toBe(RULES.cloth!.runs);
    for (const end of [true, false]) expect(RULES.cover!.coat(1, 1, end)).toBe(RULES.cloth!.coat(1, 1, end));
  });

  it("are neither drawn out nor squeezed", () => {
    // Bark is, high up where a trunk grows thin: all of its ridges go on up there, closer together.
    const share: Partial<Record<Surface, number>> = { bark: 0.16, straw: 0.05, cloth: 0.05 };
    for (const [surface, { all, out }] of Object.entries(areas)) expect(out / all, surface).toBeLessThan(share[surface as Surface] ?? 0.02);
  });
});

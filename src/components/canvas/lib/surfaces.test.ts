import { describe, expect, it, vi } from "vitest";
import { ALL_WORLDS } from "@/game/world/worlds";
import * as shared from "./palette";
import { clashing, SURFACE_ROOM, SURFACES, surfaceOf, surfaces, type Surface } from "./surfaces";

const palettes = await Promise.all(ALL_WORLDS.map(async (world) => ({ id: world.id, palette: (await import(`../worlds/${world.id}/palette.ts`)) as Record<string, unknown> })));
const idOf = (surface: Surface) => SURFACES.indexOf(surface);

describe("what things are made of", () => {
  it("is known of the colours it has been told of, and of no others", () => {
    surfaces({ wood: ["#010203", { light: "#010204", more: ["#010205"] }], stone: "#010206" });
    for (const color of ["#010203", "#010204", "#010205"]) expect(surfaceOf(color)).toBe(idOf("wood"));
    expect(surfaceOf("#010206")).toBe(idOf("stone"));
    expect(surfaceOf("#010207")).toBe(0);
    expect(surfaceOf(0x010203)).toBe(0);
    expect(surfaceOf({ r: 0, g: 0, b: 0 })).toBe(0);
  });

  it("begins with nothing, so that what nobody has marked stays as it is", () => {
    expect(SURFACES[0]).toBe("nothing");
    expect(new Set(SURFACES).size).toBe(SURFACES.length);
    expect(SURFACES.length).toBeLessThanOrEqual(SURFACE_ROOM);
  });

  it("notices a colour that is said to be two things", () => {
    const before = clashing.length;
    surfaces({ wood: "#010208" });
    surfaces({ wood: "#010208" });
    expect(clashing.length).toBe(before);
    surfaces({ metal: "#010208" });
    expect(clashing.splice(before)).toEqual(["#010208: wood and metal"]);
    // Whoever comes first is right, so that an island looks the same whichever was visited before.
    expect(surfaceOf("#010208")).toBe(idOf("wood"));
  });

  it("is told by every island's colours, and no two islands take one colour for different things", () => {
    expect(palettes).toHaveLength(ALL_WORLDS.length);
    expect(clashing).toEqual([]);
    for (const { id, palette } of palettes) {
      const all: string[] = [];
      const walk = (value: unknown) => {
        if (typeof value === "string") all.push(value);
        else if (value && typeof value === "object") Object.values(value).forEach(walk);
      };
      Object.entries(palette).forEach(([, value]) => walk(value));
      expect(all.filter((color) => surfaceOf(color) > 0).length, id).toBeGreaterThan(3);
    }
  });

  it("does not hang on which islands were visited before: no colour stands for something only because another island says so", async () => {
    // Colours nothing is ever built in: the sky, the light, the ground and the water, and the tints that whole crowds of plants and crystals are given.
    const NEVER_BUILT_IN = /^(SKY|LIGHT|GROUND|WATER|AURORA|FROST|TREES|FLOWERS|JELLIES)\b/;
    const borrowed: string[] = [];
    for (const { id, palette } of palettes) {
      vi.resetModules();
      await Promise.all([import("./palette"), import(`../worlds/${id}/palette.ts`)]);
      const alone = await import("./surfaces");
      const walk = (value: unknown, path: string) => {
        if (typeof value === "string") {
          const [here, everywhere] = [alone.surfaceOf(value), surfaceOf(value)];
          if (here !== everywhere && !NEVER_BUILT_IN.test(path)) borrowed.push(`${id} ${path} ${value}: ${SURFACES[here]} or ${SURFACES[everywhere]}`);
        } else if (value && typeof value === "object") for (const [name, each] of Object.entries(value)) walk(each, path ? `${path}.${name}` : name);
      };
      walk(palette, "");
    }
    expect(borrowed).toEqual([]);
  });

  it("does not let the sun through a thing that all islands share, nor have it shine, only because an island has a thin or a shining thing in that colour", async () => {
    vi.resetModules();
    const [alone] = await Promise.all([import("./surfaces"), import("./palette")]);
    const seen: Surface[] = ["lamp", "crystal", "cloth", "leaf", "petal", "blade", "crown", "needle"];
    const borrowed: string[] = [];
    const walk = (value: unknown, path: string) => {
      if (typeof value === "string") {
        const here = SURFACES[surfaceOf(value)];
        if (here !== SURFACES[alone.surfaceOf(value)] && seen.includes(here as Surface)) borrowed.push(`${path} ${value}: ${here}`);
      } else if (value && typeof value === "object") for (const [name, each] of Object.entries(value)) walk(each, path ? `${path}.${name}` : name);
    };
    // Whoever has fur or feathers is built without being asked what they are made of.
    walk({ ...shared, FRIENDS: {} }, "");
    expect(borrowed).toEqual([]);
  });

  it("does not know a colour written in capitals, which is how a palette says that this one stands for nothing", () => {
    surfaces({ lamp: "#01020f" });
    expect(surfaceOf("#01020f")).toBe(idOf("lamp"));
    expect(surfaceOf("#01020F")).toBe(0);
  });

  it("never takes white, Milo's own colours or a friend's for something the new look draws in another way", () => {
    const own: string[] = [];
    const walk = (value: unknown) => {
      if (typeof value === "string" && value.startsWith("#")) own.push(value);
      else if (value && typeof value === "object") Object.values(value).forEach(walk);
    };
    walk([shared.MILO, shared.STAR, shared.GEM_RAINBOW, shared.RAINBOW, "#ffffff"]);
    expect(own.length).toBeGreaterThan(25);
    expect(own.filter((color) => surfaceOf(color) > 0)).toEqual([]);
  });
});

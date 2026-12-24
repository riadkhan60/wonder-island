import { describe, expect, it } from "vitest";
import { BIG_FAN, BRIDGES, CARGO_PLANE, HOME, LIGHTHOUSE, MAST, NEST_TREE, STRIPED_TENTS, supportHeight, TERMINAL, TOWER, WINDMILL, WINDSOCK } from "@/game/world/airfield/layout";
import { HANGARS, SPIRAL } from "@/game/world/airfield/sites";
import { bounds, corners, floating, holes } from "@/test/models";
import { buildSails } from "./buildings";
import { buildFootbridge, buildPier } from "./decks";
import { PLACES } from "./places";

const AT: Readonly<Record<string, { x: number; z: number }>> = {
  tower: TOWER,
  terminal: TERMINAL,
  windmill: WINDMILL,
  lighthouse: LIGHTHOUSE,
  pine: NEST_TREE,
  home: HOME,
  "hangar-west": HANGARS[0],
  "hangar-east": HANGARS[1],
  // The round tent is the one furthest east, and it and the last are at either end of their row.
  tents: { x: (STRIPED_TENTS[0].x + STRIPED_TENTS[2].x) / 2, z: (STRIPED_TENTS[0].z + STRIPED_TENTS[2].z) / 2 },
  spiral: SPIRAL,
  fan: BIG_FAN,
  windsock: WINDSOCK,
  mast: MAST,
  trestle: CARGO_PLANE,
};

describe("the places of Skylark Airfield", () => {
  it("are these, and no others", () => {
    expect(Object.keys(PLACES).sort()).toEqual(Object.keys(AT).sort());
  });

  it.each(Object.entries(PLACES))("set %s down where the map has it, with its foot on the ground", (name, build) => {
    const points = corners(build());
    const low = points.reduce((least, p) => (p.y < least.y ? p : least));
    expect(low.y).toBeLessThan(supportHeight(low.x, low.z) + 0.02);
    expect(low.y).toBeGreaterThan(supportHeight(low.x, low.z) - 0.6);
    const { min, max } = bounds(points);
    const slack = name === "terminal" ? 4 : 1.2;
    expect(Math.abs((min.x + max.x) / 2 - AT[name].x)).toBeLessThan(slack);
    expect(Math.abs((min.z + max.z) / 2 - AT[name].z)).toBeLessThan(slack);
  });

  it.each([
    ...Object.entries(PLACES),
    ["the sails", buildSails] as const,
    ["the pier", () => buildPier(BRIDGES.find((bridge) => bridge.id === "airfield-pier")!)] as const,
    ["the footbridge", () => buildFootbridge(BRIDGES.find((bridge) => bridge.id === "airfield-footbridge")!)] as const,
  ])("show the good side of %s to whoever looks at it, from all round and from above", (_, build) => {
    expect(holes(build(), 700).slice(0, 6)).toEqual([]);
  });

  it.each(Object.entries(PLACES))("leave nothing of %s hanging in the air", (_, build) => {
    expect(floating(build(), supportHeight).slice(0, 6)).toEqual([]);
  });
});

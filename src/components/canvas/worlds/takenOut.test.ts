/** The trees that were taken out by hand: every one of them would grow where the list says, or the list is an old one. */
import { describe, expect, it, vi } from "vitest";
import type * as StandsFree from "@/game/world/standsFree";
import type { WorldId } from "@/game/world/types";
import { grownOn } from "@/test/grown";

// The islands as they would be if nothing was taken out.
vi.mock("@/game/world/standsFree", () => ({ standsFree: () => () => true }));
const { TAKEN_OUT, standsFree } = await vi.importActual<typeof StandsFree>("@/game/world/standsFree");

describe("the trees that were taken out", () => {
  it.each(Object.entries(TAKEN_OUT) as [WorldId, readonly (readonly [number, number])[]][])("would all grow on %s", (id, spots) => {
    const things = grownOn(id);
    const out = things.filter((thing) => !standsFree(id)(thing));
    expect(out).toHaveLength(spots.length);
  });
});

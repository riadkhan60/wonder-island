/** The haze over the far sea has the colour of the sky it runs into, on every island and in the last chapter. */
import { describe, expect, it } from "vitest";
import { WORLD_IDS } from "@/game/world/types";
import { apart, shown } from "@/test/colours";
import { FIELD_LOOK } from "../chapter/fieldLook";
import { PARTY_LOOK, SEA_LOOK } from "../chapter/looks";
import { WORLD_VIEWS } from "../worlds";
import { hazeOf } from "./haze";

const SKIES = [...WORLD_IDS.map((id) => [id, WORLD_VIEWS[id].look.sky] as const), ["sea", SEA_LOOK.sky] as const, ["party", PARTY_LOOK.sky] as const, ["field", FIELD_LOOK.sky] as const];

describe("the colour of the haze", () => {
  it("comes out as the picture shows the horizon", () => {
    // Measured in pictures of the game: over the forest, over the snow, and the one that was once mixed by hand for the airfield.
    expect(hazeOf("#fff0de")).toBe("#f0e1d0");
    expect(hazeOf("#ffe8f1")).toBe("#f0d9e2");
    expect(apart(hazeOf(WORLD_VIEWS.airfield.look.sky.horizon), "#cae1f0")).toBeLessThan(0.004);
  });

  it.each(SKIES)("leaves no line between sea and sky: %s", (_, sky) => {
    expect(apart(hazeOf(sky.horizon), shown(sky.horizon))).toBeLessThan(0.004);
  });

  it("takes no more off a dark night sky than its tone curve does", () => {
    expect(hazeOf("#000000")).toBe("#000000");
    expect(apart(hazeOf("#0a0a14"), shown("#0a0a14"))).toBeLessThan(0.006);
  });
});

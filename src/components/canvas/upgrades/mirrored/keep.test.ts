/** The island is drawn into its water for as long as the water asks for it, within what the island has left, and not a picture longer. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { runtime } from "@/game/state/runtime";
import { WORLD_IDS } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { WORLD_VIEWS } from "../../worlds";
import { steps } from "../Picture";
import { callsFor, roomFor } from "../room";
import { keepIsland } from "./keep";

/** What was made, with what. */
const made = vi.hoisted(() => [] as { args: unknown[]; draw: () => void; milo: unknown; dispose: () => void; gone: boolean }[]);
vi.mock("./island", () => ({
  IslandInWater: class {
    readonly args: unknown[];
    readonly draw = () => undefined;
    milo: unknown = null;
    gone = false;
    constructor(...args: unknown[]) {
      this.args = args;
      made.push(this as never);
    }
    dispose() {
      this.gone = true;
    }
  },
}));
const calls = vi.hoisted(() => ({ none: false }));
vi.mock("../room", async (actual) => {
  const real = await actual<typeof import("../room")>();
  return { ...real, callsFor: (id: never) => (calls.none ? 0 : real.callsFor(id)) };
});

const keep = (id: (typeof WORLD_IDS)[number]) => keepIsland(getWorld(id), WORLD_VIEWS[id].look);

afterEach(() => {
  steps.before = null;
  made.length = 0;
  calls.none = false;
});

describe("the island in its water, kept by the water", () => {
  it("is drawn before each picture from when it is asked for until it is not", () => {
    const end = keep("forest");
    expect(steps.before).toBe(made[0].draw);
    end();
    expect(steps.before).toBeNull();
    expect(made[0].gone).toBe(true);
  });

  it("is of this island, in its light, with Milo where he really is, and within the room this island has for it", () => {
    for (const id of ["forest", "castle", "canyon"] as const) {
      keep(id);
      const { args, milo } = made[made.length - 1];
      const world = getWorld(id);
      expect(args).toEqual([world.heightGrid(), world.config.seaLevel, WORLD_VIEWS[id].look.light, roomFor(id, "mirror")]);
      expect(milo).toBe(runtime.view);
    }
  });

  it("does not take the step of the next island away when it ends after that has begun", () => {
    const end = keep("forest");
    keep("beach");
    end();
    expect(steps.before).toBe(made[1].draw);
  });

  it("is left out where not one draw call is left for it, which is so on Breezy Peaks alone", () => {
    expect(WORLD_IDS.filter((id) => callsFor(id) < 1)).toEqual(["peaks"]);
    calls.none = true;
    const end = keep("forest");
    expect(steps.before).toBeNull();
    expect(made).toEqual([]);
    end();
  });
});

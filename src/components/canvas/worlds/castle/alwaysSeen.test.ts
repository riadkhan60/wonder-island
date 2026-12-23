import { describe, expect, it } from "vitest";
import { ORDERS, startOrders } from "@/game/logic/royalOrders";
import { ORDER_POLES, SHUTTERS } from "@/game/world/castle/layout";
import { AlwaysSeen } from "./alwaysSeen";
import type { Thing } from "./castleKit";
import { FLAGS_SEEN_FROM, flagThings } from "./flags";
import { SEEN_FROM, windowThings } from "./windows";

const here = { x: -20, z: 48 };
const orders = (right: number) => ({ id: "reading" as const, state: { ...startOrders(1, 1, 0), right } });
const keys = (things: readonly Thing[]) => things.map(({ key, look }) => `${key} ${look}`);

describe("the windows and flags that are always there to be seen", () => {
  it("are the very same list as long as nothing changes, and only the flags wave on in it", () => {
    const seen = new AlwaysSeen();
    const open = [SHUTTERS[0].id];
    const first = seen.from(here, open, null, 0, false);
    const things = [...first];
    expect(things.length).toBeGreaterThan(SHUTTERS.length + ORDER_POLES.length);
    for (let i = 1; i <= 300; i++) {
      const time = i / 60;
      // The camera breathes and looks about.
      const now = seen.from({ x: here.x + 0.4 * Math.sin(time), z: here.z }, open, null, time, false);
      expect(now).toBe(first);
      now.forEach((thing, at) => expect(thing).toBe(things[at]));
      const flags = flagThings(null, time, here, false);
      expect(now.filter((thing) => thing.key.startsWith("order flag")).map((thing) => thing.lean)).toEqual(flags.map((flag) => flag.lean));
    }
    // They hang still for whoever wants less motion.
    expect(seen.from(here, open, null, 6, true).filter((thing) => thing.key.startsWith("order flag")).map((thing) => thing.lean)).toEqual(ORDER_POLES.map(() => 0));
  });

  it("are what is there from where the camera is now, on a ride from one end of the park to the other", () => {
    const seen = new AlwaysSeen();
    const open = [SHUTTERS[1].id];
    const lists = new Set<readonly Thing[]>();
    let rode = 0;
    const came = new Set<string>();
    for (let x = -130; x <= 130; x += 0.25) {
      const at = { x, z: SHUTTERS[1].z + 12 };
      const now = seen.from(at, open, null, x, false);
      lists.add(now);
      rode++;
      keys(now).forEach((key) => came.add(key));
      // What is drawn a step sooner or later than it would be is so far off that nobody can tell.
      const near = (thing: Thing) => [SEEN_FROM.leaves, SEEN_FROM.picture, FLAGS_SEEN_FROM].every((edge) => Math.abs(Math.hypot(thing.x - at.x, thing.z - at.z) - edge) > 3);
      const exact = [...windowThings(open, at), ...flagThings(null, x, at)];
      expect(keys(now.filter(near))).toEqual(keys(exact.filter(near)));
    }
    // The leaves of all the windows but one far to the side, the flags, and the picture and the word of the window that is open.
    expect(came.size).toBe((SHUTTERS.length - 1) * 2 + ORDER_POLES.length + 2);
    // A new list only every few steps.
    expect(lists.size).toBeLessThan(rode / 4);
  });

  it("are made anew at once when a window opens, and when a flag goes up or all of them come down", () => {
    const seen = new AlwaysSeen();
    const none: string[] = [];
    expect(keys(seen.from(here, none, null, 0, false))).toEqual(keys([...windowThings(none, here), ...flagThings(null, 0, here)]));
    const one = [SHUTTERS[0].id];
    expect(keys(seen.from(here, one, null, 0, false))).toEqual(keys([...windowThings(one, here), ...flagThings(null, 0, here)]));
    for (let right = 0; right <= ORDERS.turns[0]; right++) expect(keys(seen.from(here, one, orders(right), 0, false))).toEqual(keys([...windowThings(one, here), ...flagThings(orders(right), 0, here)]));
  });
});

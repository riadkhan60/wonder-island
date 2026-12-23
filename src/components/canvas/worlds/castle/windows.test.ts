import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { SHUTTERS } from "@/game/world/castle/layout";
import { bounds, corners } from "@/test/models";
import { buildJobModels, placeTurn } from "../../world/jobModels";
import { SHUTTER } from "../../world/shutterModel";
import { getWorld } from "@/game/world/worlds";
import type { Thing } from "./castleKit";
import { SEEN_FROM, SWING, windowThings } from "./windows";
import { buildLook } from "./wordModels";

const ids = SHUTTERS.map((s) => s.id);
const near = (i: number, far = 6) => ({ x: SHUTTERS[i].x + far, z: SHUTTERS[i].z });
/** The corners of a thing where it stands in the world. */
const standing = (thing: Thing) =>
  corners(buildLook(thing.look)).map((p) =>
    p
      .multiplyScalar(thing.size ?? 1)
      .applyEuler(new THREE.Euler(thing.tip ?? 0, thing.yaw ?? 0, thing.lean ?? 0, "YXZ"))
      .add(new THREE.Vector3(thing.x, thing.y, thing.z)),
  );
/** The same, as the window itself sees them: +z is out of the window. */
function byWindow(i: number, thing: Thing) {
  const { x, y, z } = SHUTTERS[i];
  const turn = placeTurn(getWorld("castle").job, i);
  return standing(thing).map((p) => p.sub(new THREE.Vector3(x, y, z)).applyAxisAngle(new THREE.Vector3(0, 1, 0), -turn));
}
const named = (things: readonly Thing[], what: string) => things.filter((t) => t.look.startsWith(what));

describe("the sleepy windows", () => {
  it("has the two halves of a word on the leaves of each, and nothing more while it sleeps", () => {
    SHUTTERS.forEach(({ word }, i) => {
      const things = windowThings([], near(i)).filter((t) => t.key.startsWith(ids[i]));
      expect(things.map((t) => t.look)).toEqual([`leaf:${word.left}:left`, `leaf:${word.right}:right`]);
      const [left, right] = things.map((t) => bounds(byWindow(i, t)));
      // Shut, they fill the window from side to side, before the dark room, and do not overlap.
      expect(left.min.x).toBeCloseTo(-SHUTTER.half, 2);
      expect(right.max.x).toBeCloseTo(SHUTTER.half, 2);
      expect(left.max.x).toBeLessThanOrEqual(right.min.x);
      expect(right.min.x - left.max.x).toBeLessThan(0.03);
      for (const leaf of [left, right]) {
        expect(leaf.min.y).toBeGreaterThan(SHUTTER.low - 0.01);
        expect(leaf.max.y).toBeLessThan(SHUTTER.high + 0.01);
        expect(leaf.min.z).toBeGreaterThan(SHUTTER.front - 0.05);
      }
    });
  });

  it("swings its leaves wide open to either side, with the picture behind them and the whole word over the roof", () => {
    const base = bounds(corners(buildJobModels("open").base));
    SHUTTERS.forEach(({ word, id }, i) => {
      const things = windowThings([id], near(i)).filter((t) => t.key.startsWith(id));
      expect(things.map((t) => t.look)).toEqual([`leaf:${word.left}:left`, `leaf:${word.right}:right`, `view:${word.left}${word.right}`, `name:${word.left}${word.right}`]);
      const [left, right, view, name] = things.map((t) => bounds(byWindow(i, t)));
      // The leaves are out of the way: the picture is seen past them from the front.
      expect(left.max.x).toBeLessThan(-SHUTTER.half + 0.06);
      expect(right.min.x).toBeGreaterThan(SHUTTER.half - 0.06);
      expect(left.min.x).toBeLessThan(-SHUTTER.half - 0.35);
      expect(view.min.x).toBeCloseTo(-SHUTTER.half, 2);
      expect(view.max.x).toBeCloseTo(SHUTTER.half, 2);
      expect(view.max.z).toBeLessThan(SHUTTER.front);
      expect(view.min.z).toBeGreaterThan(SHUTTER.front - 0.05);
      // The word stands on the ridge, over the sun.
      expect(name.min.y).toBeGreaterThan(base.max.y - 0.03);
      expect(name.min.y).toBeLessThan(base.max.y + 0.06);
      expect(Math.abs(name.min.x + name.max.x)).toBeLessThan(0.05);
    });
  });

  it("is read from the front: rain on the left, bow on the right", () => {
    SHUTTERS.forEach((spot, i) => {
      const turn = placeTurn(getWorld("castle").job, i);
      const [left, right] = windowThings([], near(i)).filter((t) => t.key.startsWith(ids[i]));
      // Whoever stands before the window and looks at it has its own left side on the left.
      const rightHand = { x: Math.cos(turn), z: -Math.sin(turn) };
      const across = (t: Thing) => (t.x - spot.x) * rightHand.x + (t.z - spot.z) * rightHand.z;
      expect(across(left)).toBeCloseTo(-SHUTTER.half, 5);
      expect(across(right)).toBeCloseTo(SHUTTER.half, 5);
    });
  });

  it("opens slowly enough to be seen", () => {
    for (const thing of windowThings(ids, near(0)).filter((t) => t.look.startsWith("leaf"))) {
      expect(thing.pace).toBeLessThan(6);
      expect(thing.pace).toBeGreaterThan(2);
    }
    expect(SWING).toBeGreaterThan(2);
    expect(SWING).toBeLessThan(Math.PI);
  });

  it("swings its leaves out towards whoever stands before it, and never in through the wall", () => {
    SHUTTERS.forEach(({ id }, i) => {
      const shut = windowThings([], near(i)).filter((t) => t.key.startsWith(id));
      const open = named(windowThings([id], near(i)), "leaf").filter((t) => t.key.startsWith(id));
      shut.forEach((from, side) => {
        const hinge = bounds(byWindow(i, from)).max.z;
        for (const k of [0.1, 0.35, 0.6]) {
          const way = bounds(byWindow(i, { ...from, yaw: from.yaw! + (open[side].yaw! - from.yaw!) * k }));
          expect(way.max.z, `${id} ${side} at ${k}`).toBeGreaterThan(hinge + 0.1);
          expect(way.min.z, `${id} ${side} at ${k}`).toBeGreaterThan(hinge - 0.08);
        }
      });
    });
  });

  it("is only drawn as far off as anything of it can be made out", () => {
    const all = windowThings(ids, { x: 0, z: 0 });
    for (const thing of all) {
      const spot = SHUTTERS.find((s) => thing.key.startsWith(s.id))!;
      expect(Math.hypot(spot.x, spot.z)).toBeLessThan(SEEN_FROM[thing.look.startsWith("leaf") ? "leaves" : "picture"]);
    }
    expect(windowThings(ids, { x: 400, z: 0 })).toEqual([]);
    // From close by all of a window is there, wherever it is.
    SHUTTERS.forEach(({ id }, i) => {
      expect(windowThings([id], near(i)).filter((t) => t.key.startsWith(id))).toHaveLength(4);
      expect(named(windowThings([id], near(i, SEEN_FROM.picture + 1)), "view").filter((t) => t.key.startsWith(id))).toEqual([]);
    });
  });

  it("gives every thing a name of its own", () => {
    const keys = windowThings(ids, { x: 0, z: 0 }).map((t) => t.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

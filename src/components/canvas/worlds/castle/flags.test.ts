import { describe, expect, it } from "vitest";
import { ORDERS, startOrders } from "@/game/logic/royalOrders";
import { ORDER_POLES } from "@/game/world/castle/layout";
import { bounds, corners, facesOf, triangles } from "@/test/models";
import { FLAGS_SEEN_FROM, flagThings } from "./flags";
import { CLOTH } from "./palette";
import { FLAG_POLE } from "./parkModels";
import { ORDER_FLAG, buildLook, type Look } from "./wordModels";

const here = { x: -20, z: 48 };
const orders = (round: number, right: number, phase = "play") => ({ id: "reading" as const, state: { ...startOrders(round, 1, 0), right, phase: phase as "play" } });

describe("the flags of the Royal Orders", () => {
  it("fly all together when nobody rides for the queen, and in any other game", () => {
    for (const game of [null, undefined, { id: "galloping", state: { round: 1, right: 0, need: 3, phase: "play" } }]) {
      const flags = flagThings(game, 0, here);
      expect(flags).toHaveLength(ORDER_POLES.length);
      flags.forEach((flag, i) => {
        expect([flag.x, flag.z]).toEqual([ORDER_POLES[i].x, ORDER_POLES[i].z]);
        // At the top of its pole, over the head of a rider.
        expect(flag.y).toBeGreaterThan(ORDER_POLES[i].y + 2.6);
        expect(flag.y).toBeLessThan(ORDER_POLES[i].y + FLAG_POLE.high);
      });
      expect(new Set(flags.map((f) => f.look)).size).toBe(flags.length);
      expect(new Set(flags.map((f) => f.key)).size).toBe(flags.length);
    }
  });

  it("are down when a round begins, and one goes up for each order done, from the foot of its pole", () => {
    ORDERS.turns.forEach((turns, i) => {
      for (let right = 0; right <= turns; right++) {
        const flags = flagThings(orders(i + 1, right), 0, here);
        expect(flags).toHaveLength(right);
        flags.forEach((flag, n) => {
          expect(flag.x).toBe(ORDER_POLES[n].x);
          expect(flag.from!.y).toBeLessThan(ORDER_POLES[n].y + 1.6);
          expect(flag.from!.x).toBe(flag.x);
        });
      }
      // The round is won: all of them.
      for (const phase of ["finish", "done"]) expect(flagThings(orders(i + 1, turns, phase), 0, here)).toHaveLength(ORDER_POLES.length);
    });
  });

  it("wave a little in the wind, each in its own time, and hang still for whoever wants less motion", () => {
    const leans = (still: boolean) => Array.from({ length: 60 }, (_, i) => flagThings(null, i * 0.1, here, still).map((f) => f.lean ?? 0));
    const moved = leans(false);
    expect(Math.max(...moved.flat().map(Math.abs))).toBeLessThan(0.12);
    for (let i = 0; i < ORDER_POLES.length; i++) expect(Math.max(...moved.map((l) => l[i])) - Math.min(...moved.map((l) => l[i]))).toBeGreaterThan(0.04);
    expect(moved.some((l) => Math.abs(l[0] - l[1]) > 0.03)).toBe(true);
    expect(new Set(leans(true).map(String)).size).toBe(1);
  });

  it("are not drawn from far away", () => {
    expect(flagThings(null, 0, { x: ORDER_POLES[0].x, z: ORDER_POLES[0].z + FLAGS_SEEN_FROM - 12 })).toHaveLength(4);
    expect(flagThings(null, 0, { x: ORDER_POLES[0].x, z: ORDER_POLES[0].z + FLAGS_SEEN_FROM + 12 })).toHaveLength(0);
  });

  it("are cloth with a picture of its own on each, the same from both sides, that hangs from its pole", () => {
    for (let i = 0; i < ORDER_POLES.length; i++) {
      const flag = buildLook(`pennant:${i}` as Look);
      const box = bounds(corners(flag));
      expect(box.min.x).toBeGreaterThanOrEqual(0);
      expect(box.min.x).toBeLessThan(0.12);
      expect(box.max.x).toBeCloseTo(ORDER_FLAG.long, 1);
      expect(box.max.y).toBeLessThanOrEqual(0.001);
      expect(box.min.y).toBeGreaterThan(-ORDER_FLAG.high - 0.001);
      expect(triangles(flag)).toBeLessThan(120);
      // As much of it looks north as looks south, and what is in front of the cloth on the one side is in front of it on the other.
      const faces = facesOf(flag);
      const south = faces.filter((f) => f.looks.z > 0.9);
      const north = faces.filter((f) => f.looks.z < -0.9);
      expect(south.length).toBeGreaterThan(6);
      expect(north).toHaveLength(south.length);
      expect(faces).toHaveLength(south.length * 2);
      expect(Math.min(...south.map((f) => f.middle.z))).toBeGreaterThan(Math.max(...north.map((f) => f.middle.z)));
      const cream = (side: typeof faces) => side.filter((f) => f.is(CLOTH.cream)).map((f) => Math.abs(f.middle.z));
      expect(Math.min(...cream(north))).toBeGreaterThan(Math.max(...north.filter((f) => !f.is(CLOTH.cream)).map((f) => Math.abs(f.middle.z))) - 0.0001);
      expect(Math.min(...cream(south))).toBeGreaterThan(Math.max(...south.filter((f) => !f.is(CLOTH.cream)).map((f) => Math.abs(f.middle.z))) - 0.0001);
    }
  });
});

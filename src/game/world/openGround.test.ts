import { describe, expect, it } from "vitest";
import { getScenery as beach } from "./beach/scenery";
import { getScenery as forest } from "./forest/scenery";
import { getScenery as jungle } from "./jungle/scenery";
import { getScenery as meadow } from "./meadow/scenery";
import { getScenery as moon } from "./moon/scenery";
import { ROOM, openGround } from "./openGround";
import { getScenery as peaks } from "./peaks/scenery";
import { bridgeLocal } from "./props";
import { getScenery as reef } from "./reef/scenery";
import { getScenery as savanna } from "./savanna/scenery";
import type { WorldId } from "./types";
import { getScenery as valley } from "./valley/scenery";
import { getWorld } from "./worlds";

interface Thing {
  x: number;
  z: number;
  scale: number;
}

/** The small plants and little things on the ground of an island, each with how far it reaches at a scale of one, and the big rocks and bales. */
const GROUND: readonly [WorldId, () => { small: Record<string, [number, readonly Thing[]]>; big: readonly Thing[] }][] = [
  ["forest", () => ({ small: { flowers: [0.15, forest().flowers], grass: [0.2, forest().grass], mushrooms: [0.2, forest().mushrooms] }, big: forest().rocks.filter((r) => r.solid) })],
  ["beach", () => ({ small: { shells: [0.15, beach().shells], tufts: [0.3, beach().tufts] }, big: beach().rocks.filter((r) => r.solid) })],
  ["meadow", () => ({ small: { leaves: [0.1, meadow().leaves], tufts: [0.2, meadow().tufts], pumpkins: [0.2, meadow().pumpkins] }, big: [...meadow().rocks.filter((r) => r.solid), ...meadow().bales] })],
  ["valley", () => ({ small: { ferns: [0.6, valley().ferns], flowers: [0.15, valley().flowers], tufts: [0.2, valley().tufts] }, big: valley().rocks.filter((r) => r.solid) })],
  ["savanna", () => ({ small: { tufts: [0.3, savanna().tufts], flowers: [0.15, savanna().flowers] }, big: savanna().rocks.filter((r) => r.solid) })],
  ["jungle", () => ({ small: { ferns: [0.6, jungle().ferns], flowers: [0.15, jungle().flowers] }, big: jungle().rocks.filter((r) => r.solid) })],
  ["moon", () => ({ small: { sprouts: [0.2, moon().sprouts] }, big: moon().rocks.filter((r) => r.solid) })],
  ["reef", () => ({ small: { shells: [0.1, reef().shells], grass: [0.2, reef().grass] }, big: reef().rocks.filter((r) => r.solid) })],
  ["peaks", () => ({ small: { flowers: [0.15, peaks().flowers] }, big: peaks().rocks.filter((r) => r.solid) })],
];

describe("the small plants of an island", () => {
  it.each(GROUND)("%s: grow through no rock, no bridge, no helping job and no little one", (id, ground) => {
    const world = getWorld(id);
    const { small, big } = ground();
    const wrong: string[] = [];
    let count = 0;
    for (const [name, [reach, things]] of Object.entries(small)) {
      for (const thing of things) {
        count++;
        const within = (at: { x: number; z: number }, room: number) => Math.hypot(at.x - thing.x, at.z - thing.z) < room;
        const told = (what: string) => wrong.push(`${name} at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)} in ${what}`);
        if (big.some((rock) => within(rock, rock.scale + reach * thing.scale))) told("a rock");
        if (world.job.spots.some((job) => within(job, ROOM.job))) told("a job");
        if (world.mission.littleOnes.some((one) => within(one, ROOM.littleOne))) told("a little one");
        for (const bridge of world.bridges) {
          const { s, w } = bridgeLocal(bridge, thing.x, thing.z);
          if (Math.abs(s) < bridge.length / 2 && Math.abs(w) < bridge.width / 2) told(bridge.id);
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(count).toBeGreaterThan(20);
  });

  it("only those in the way are taken out: a pebble is not in the way, and a big fern needs more room than a flower", () => {
    const rock = { x: 0, z: 0, scale: 1, solid: true };
    const may = openGround({ rocks: [rock, { x: 5, z: 0, scale: 1, solid: false }] });
    expect(may(0.1)({ x: 1.2, z: 0, scale: 1 })).toBe(true);
    expect(may(0.6)({ x: 1.2, z: 0, scale: 1 })).toBe(false);
    expect(may(0.1)({ x: 5, z: 0, scale: 1 })).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { SFX_IDS, HEARD_EVERYWHERE } from "@/game/audio/audio";
import { nearbySounds } from "@/game/audio/nearby";
import { TOY_SOUNDS } from "@/game/audio/toySounds";
import { BUMP } from "@/game/logic/bumping";
import { PLAYER } from "@/game/config/player";
import { GAME_GROUNDS } from "./garden/sites";
import { TOY_KINDS, toys } from "./toys";
import { WORLD_IDS } from "./types";
import { getWorld } from "./worlds";

/** How far a play mat reaches from its middle, corners and all. */
const MAT = 3.2;

describe.each(WORLD_IDS)("what answers on %s when Milo bumps into it", (id) => {
  const world = getWorld(id);
  const list = toys(id);

  it("is at least eight things beside the trees, some of them near where he starts", () => {
    const things = list.filter((toy) => toy.kind !== "tree");
    expect(things.length).toBeGreaterThanOrEqual(8);
    expect(things.filter((toy) => Math.hypot(toy.x - world.spawn.x, toy.z - world.spawn.z) < 25).length).toBeGreaterThanOrEqual(3);
    // The same list every time: it is looked at in the frame loop.
    expect(toys(id)).toBe(list);
  });

  it("is every stone, stump and bale that he can hop up on", () => {
    // Not the steps that go all round a high place, nor the nine stones in the castle's ford: they lie in the water, and each has a letter of its own.
    const alone = world.steps.filter(({ x, z, radius }) => radius < 1.6 && world.steps.every((other) => other.radius <= radius || Math.hypot(other.x - x, other.z - z) > other.radius) && (id !== "castle" || Math.hypot(x + 31.5, z - 9.1) > 5));
    expect(alone.length).toBeGreaterThanOrEqual(3);
    for (const { x, z } of alone) expect(list.some((toy) => Math.hypot(toy.x - x, toy.z - z) < 0.6), `${x}, ${z}`).toBe(true);
  });

  it("stands on the island, with a size that can be believed, and nothing twice", () => {
    for (const toy of list) {
      const where = `${toy.kind} at ${toy.x.toFixed(1)}, ${toy.z.toFixed(1)}`;
      for (const value of [toy.x, toy.y, toy.z, toy.radius, toy.tall, toy.reach]) expect(Number.isFinite(value), where).toBe(true);
      expect(toy.radius, where).toBeGreaterThan(0.05);
      expect(toy.radius, where).toBeLessThan(7);
      expect(toy.tall, where).toBeGreaterThan(0.1);
      expect(toy.reach, where).toBeGreaterThanOrEqual(toy.radius);
    }
    expect(new Set(list.map((toy) => `${toy.x},${toy.z}`)).size).toBe(list.length);
  });

  it("is not on a play mat, nor touched by a child who only stands talking to a friend's face or starts here", () => {
    for (const { id: friend, stage } of world.npcs) {
      if (stage) for (const toy of list) expect(Math.hypot(toy.x - stage.x, toy.z - stage.z), `${toy.kind} at ${toy.x.toFixed(1)}, ${toy.z.toFixed(1)} and the mat of ${friend}`).toBeGreaterThan(toy.radius + MAT);
    }
    for (const toy of list) expect(Math.hypot(toy.x - world.spawn.x, toy.z - world.spawn.z), toy.kind).toBeGreaterThan(toy.radius + PLAYER.radius + BUMP.near);
  });

  it("makes sounds that are here in time", () => {
    const near: readonly string[] = [...HEARD_EVERYWHERE, ...nearbySounds(id)];
    for (const toy of list) expect(near, toy.kind).toContain(TOY_SOUNDS[toy.kind].sound);
  });
});

describe("the sounds of things", () => {
  it("are all there, and soft", () => {
    for (const kind of TOY_KINDS) {
      expect(SFX_IDS).toContain(TOY_SOUNDS[kind].sound);
      expect(TOY_SOUNDS[kind].volume).toBeLessThan(1);
    }
  });

  it("leave the garden's games to themselves", () => {
    for (const ground of GAME_GROUNDS) for (const toy of toys("garden")) if (toy.kind !== "leaf" && toy.kind !== "stone") expect(Math.hypot(toy.x - ground.x, toy.z - ground.z)).toBeGreaterThan(2);
  });
});

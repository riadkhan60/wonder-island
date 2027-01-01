import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { useGameStore } from "@/game/state/gameStore";
import { ball, faceted, madeOf, paint } from "../lib/geometry";
import { roomFor } from "./room";
import { ask, finestFor, type Wish } from "./ruggedShelf";

const triangles = (geometry: THREE.BufferGeometry) => geometry.attributes.position.count / 3;
const loose = () => madeOf(paint(faceted(ball(1, 1)), "#9aa0a8", 1), "rock");
const cliff = () => {
  const block = new THREE.BoxGeometry(18, 15, 18, 6, 6, 6).translate(0, 7.5, 0);
  block.deleteAttribute("uv");
  return madeOf(paint(faceted(block), "#a05a3a"), "rock");
};

const back: (() => void)[] = [];
/** Asks for all of these at once, and gives what each is given, once all have theirs. */
async function all(...wishes: Partial<Wish>[]): Promise<THREE.BufferGeometry[]> {
  const given: THREE.BufferGeometry[] = [];
  wishes.forEach((wish, i) => {
    back.push(ask({ geometry: loose(), world: "forest", strength: 2, copies: 1, shaded: 0, scale: [1.35, 1.1, 1.35], take: (rugged) => void (given[i] = rugged), ...wish }));
  });
  expect(given.filter(Boolean)).toHaveLength(0);
  await vi.waitFor(() => expect(given.filter(Boolean)).toHaveLength(wishes.length), { timeout: 20_000, interval: 5 });
  return given;
}
beforeAll(() => useGameStore.setState({ worldReady: true }));
afterEach(() => {
  back.splice(0).forEach((give) => give());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** From now on the work is done by hand, one step of it at a time: `step` does one and says whether there was any left. */
function byHand(): { step: () => boolean } {
  const tasks: (() => void)[] = [];
  vi.stubGlobal("scheduler", {
    postTask: (task: () => void) => {
      tasks.push(task);
      return Promise.resolve();
    },
  });
  let clock = performance.now();
  vi.spyOn(performance, "now").mockImplementation(() => (clock += 100));
  return {
    step: () => {
      const task = tasks.shift();
      task?.();
      return task !== undefined;
    },
  };
}

describe("asking for rugged rock", () => {
  it("makes it later, a new one, and leaves the one it came from alone", async () => {
    const rock = loose();
    const before = rock.attributes.position.array.slice();
    const [rugged] = await all({ geometry: rock });
    expect(rugged).not.toBe(rock);
    expect(rock.attributes.position.array).toEqual(before);
    expect(rugged.attributes.position.array).not.toEqual(before);
  });

  it("cuts as fine as there is room for, shadows and copies counted, and never beyond", async () => {
    const room = roomFor("forest", "rocks");
    for (const copies of [1, 12, 25, 60, 400]) {
      const shaded = Math.ceil(copies / 2);
      const [rugged] = await all({ copies, shaded });
      const more = (triangles(rugged) - 80) * (copies + shaded);
      expect(more, `${copies} copies`).toBeLessThanOrEqual(room);
      if (copies <= 25) expect(triangles(rugged), `${copies} copies`).toBeGreaterThanOrEqual(300);
      // So many that not one triangle more can be had for each: they only get other places for their corners.
      if (copies === 400) expect(triangles(rugged)).toBe(80);
      back.splice(0).forEach((give) => give());
    }
  });

  it("has all who ask at once share the room, and whoever comes later live with the rest", async () => {
    const room = roomFor("canyon", "rocks");
    const here = { world: "canyon", shaded: 1 } as const;
    const wishes = [{ ...here, copies: 44 }, { ...here, geometry: cliff(), scale: undefined, copies: 7 }, { ...here, geometry: cliff(), scale: undefined, copies: 1 }];
    const first = await all(...wishes);
    const cost = (given: THREE.BufferGeometry[], from: readonly Partial<Wish>[]) =>
      given.reduce((sum, rugged, i) => sum + (triangles(rugged) - triangles(from[i].geometry ?? loose())) * (from[i].copies! + 1), 0);
    expect(cost(first, wishes)).toBeGreaterThan(room * 0.3);
    expect(cost(first, wishes)).toBeLessThanOrEqual(room);
    const later = await all(...wishes);
    expect(cost(first, wishes) + cost(later, wishes)).toBeLessThanOrEqual(room);
  });

  it("cuts once at most for Medium, and with half the room", async () => {
    const [medium] = await all({ geometry: cliff(), scale: undefined, strength: 1 });
    expect(triangles(medium)).toBe(triangles(cliff()) * 4);
    const [high] = await all({ geometry: cliff(), scale: undefined });
    expect(triangles(high)).toBeGreaterThan(triangles(medium));
    back.splice(0).forEach((give) => give());
    const copies = 40;
    const [half] = await all({ copies, strength: 1 });
    expect((triangles(half) - 80) * copies).toBeLessThanOrEqual(roomFor("forest", "rocks") / 2);
  });

  it("lets the edges of what is big stay longer, as it is seen from further off", () => {
    expect(finestFor(1, 2.7)).toBeCloseTo(1);
    expect(finestFor(1, 20)).toBeGreaterThan(2.5);
    expect(finestFor(1, 20)).toBeLessThan(3);
    expect(finestFor(1, 0.1)).toBeGreaterThan(0.5);
  });
});

describe("giving it back", () => {
  it("lets go of it, and of the room it took", async () => {
    const [rugged] = await all({ copies: 25 });
    const gone = vi.fn();
    rugged.addEventListener("dispose", gone);
    // While it has its room, another as many-sided gets less.
    const [second] = await all({ copies: 45 });
    expect(triangles(second)).toBeLessThan(triangles(rugged));
    back.splice(0).forEach((give) => {
      give();
      give();
    });
    expect(gone).toHaveBeenCalledTimes(1);
    const [third] = await all({ copies: 25 });
    expect(triangles(third)).toBe(triangles(rugged));
  });

  it("drops the sums for an island that has been left, so that the next one does not wait for them", () => {
    const { step } = byHand();
    /** How many steps it takes until the forest has its rock. */
    const steps = () => {
      const take = vi.fn();
      const give = ask({ geometry: loose(), world: "forest", strength: 2, copies: 12, shaded: 4, take });
      let count = 0;
      while (take.mock.calls.length === 0) {
        expect(step()).toBe(true);
        count++;
      }
      give();
      while (step());
      return count;
    };
    const alone = steps();
    expect(alone).toBeGreaterThan(5);
    const cliffs = Array.from({ length: 6 }, () => ask({ geometry: cliff(), world: "canyon", strength: 2, copies: 4, shaded: 2, take: () => undefined }));
    for (let i = 0; i < 4; i++) step();
    cliffs.forEach((leave) => leave());
    expect(steps()).toBeLessThanOrEqual(alone + 2);
  });

  it("serves those who ask later even if something went wrong with a model before", () => {
    const { step } = byHand();
    const odd = loose();
    odd.deleteAttribute("position");
    ask({ geometry: odd, world: "forest", strength: 2, copies: 1, shaded: 0, take: () => undefined });
    expect(() => {
      while (step());
    }).toThrow();
    const take = vi.fn();
    back.push(ask({ geometry: loose(), world: "forest", strength: 2, copies: 1, shaded: 0, take }));
    while (step());
    expect(take).toHaveBeenCalledTimes(1);
  });

  it("makes nothing for whoever is gone before their turn", async () => {
    const take = vi.fn();
    const leave = ask({ geometry: loose(), world: "forest", strength: 2, copies: 1, shaded: 0, take });
    leave();
    await all({});
    expect(take).not.toHaveBeenCalled();
  });
});

import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { lerp } from "@/game/core/math";
import { ARCH, ARCHES, BANNER_TOWER, BUBBLE_POOL, BUBBLE_STOPS, DEN, GATEHOUSE, MAZE_HEDGE, STABLES, TOWERS } from "@/game/world/castle/layout";
import { TREE_SIZE, getScenery } from "@/game/world/castle/scenery";
import { CASTLE, HALL_SITE, LIBRARY_SITE, MAZE_SITE, TALL } from "@/game/world/castle/sites";
import { moatDistance, terrainHeight } from "@/game/world/castle/terrain";
import { castleObstacles } from "@/game/world/clearance";
import { BUBBLE, bubbleAt, bubbleStopNear, bubbleTo, comeDown, earlyStop, rideLength, startBubble, tickBubble, type BubbleRide, type BubbleStopId } from "./bubbleRide";

const stop = (id: BubbleStopId) => BUBBLE_STOPS.find((s) => s.id === id)!;
const STARTS: readonly BubbleStopId[] = ["den", "courtyard", "maze"];

/** A whole ride, with what it was like at every step; `ask` says when the child asks to come down. */
function float(from: BubbleStopId, { fps = 60, ask }: { fps?: number; ask?: (ride: BubbleRide) => boolean } = {}): { rides: BubbleRide[]; seconds: number } {
  let ride = startBubble(from, 10);
  const rides = [ride];
  let asked = false;
  for (let i = 1; i < 90 * fps; i++) {
    if (!asked && ask?.(ride)) {
      ride = comeDown(ride);
      asked = true;
    }
    const step = tickBubble(ride, 10 + i / fps);
    ride = step.ride;
    rides.push(ride);
    if (step.over) return { rides, seconds: i / fps };
  }
  throw new Error(`the bubble from ${from} never came down`);
}

describe("Esme's bubble", () => {
  it("floats from the den over the castle to the maze, from the maze back to the den, and from the courtyard to the maze", () => {
    expect(STARTS.map(bubbleTo)).toEqual(["maze", "maze", "den"]);
    for (const from of STARTS) {
      const { rides, seconds } = float(from);
      const begin = bubbleAt(rides[0]);
      const end = bubbleAt(rides[rides.length - 1]);
      const to = stop(bubbleTo(from));
      expect(Math.hypot(begin.x - stop(from).x, begin.z - stop(from).z), from).toBeLessThan(0.01);
      expect(Math.hypot(end.x - to.x, end.z - to.z), from).toBeLessThan(0.05);
      for (const [place, at] of [[begin, stop(from)], [end, to]] as const) {
        // In the hoop on its post: the whole bubble is clear of the ground, and Milo can hop up into it.
        expect(place.y - at.y + BUBBLE.middle - BUBBLE.radius).toBeGreaterThan(0.3);
        expect(place.y - at.y).toBeLessThan(PLAYER.jumpSpeed ** 2 / (2 * PLAYER.gravity) + 0.1);
      }
      // Long enough to look about, and not so long that it is a wait.
      expect(seconds, from).toBeGreaterThan(9);
      expect(seconds, from).toBeLessThan(32);
    }
  });

  it("is never lower than what stands under it, with room for the bubble", () => {
    const { trees } = getScenery();
    const tall = [
      ...trees.map((t) => ({ x: t.x, z: t.z, reach: TREE_SIZE[t.kind].reach * t.scale, top: terrainHeight(t.x, t.z) + TREE_SIZE[t.kind].height * t.scale, name: t.kind })),
      ...TOWERS.map((t, i) => ({ x: t.x, z: t.z, reach: t.radius + 0.6, top: t.y + TALL.corners[i], name: t.id })),
      ...GATEHOUSE.map((t) => ({ x: t.x, z: t.z, reach: t.radius + 0.4, top: t.y + TALL.gate, name: t.id })),
      { x: BANNER_TOWER.x, z: BANNER_TOWER.z, reach: BANNER_TOWER.radius + 0.5, top: BANNER_TOWER.y + TALL.banner, name: "banner tower" },
      { x: LIBRARY_SITE.x, z: LIBRARY_SITE.z, reach: LIBRARY_SITE.radius + 0.6, top: 1.6 + TALL.library, name: "library" },
      { x: HALL_SITE.x, z: HALL_SITE.z, reach: HALL_SITE.halfX + 1, top: 1.6 + TALL.hall, name: "hall" },
      { x: DEN.x, z: DEN.z, reach: DEN.radius + 0.4, top: DEN.y + TALL.den, name: "den" },
      { x: STABLES.x, z: STABLES.z, reach: STABLES.radius + 0.5, top: STABLES.y + TALL.stables, name: "stables" },
      // Whatever else is solid, the trees and the hoops themselves aside, is no higher than the castle's walls; her pool is a low rim, and the maze's hedges are for seeing over.
      ...castleObstacles().filter((o) => ![...trees, ...BUBBLE_STOPS].some((t) => t.x === o.x && t.z === o.z)).map((o) => {
        const low = Math.hypot(o.x - MAZE_SITE.x, o.z - MAZE_SITE.z) < MAZE_SITE.half * 1.5 ? MAZE_HEDGE.high : o.x === BUBBLE_POOL.x && o.z === BUBBLE_POOL.z ? 0.7 : CASTLE.high + 0.6;
        return { ...o, top: terrainHeight(o.x, o.z) + low, name: "something solid" };
      }),
      // The arches over the course, with the words on them.
      ...ARCHES.flatMap((arch) => [-1, -0.5, 0, 0.5, 1].map((share) => ({ x: lerp(arch.x, arch.posts[0].x, share), z: lerp(arch.z, arch.posts[0].z, share), reach: 0.8, top: terrainHeight(arch.x, arch.z) + ARCH.high + 1.2, name: arch.id }))),
    ];
    for (const from of STARTS) for (const { x, y, z } of float(from, { fps: 20 }).rides.map(bubbleAt)) {
      for (const t of tall) {
        // The bubble is round: how far it reaches at the height of the thing's top.
        const off = Math.hypot(t.x - x, t.z - z) - t.reach;
        if (off >= BUBBLE.radius) continue;
        const below = y + BUBBLE.middle - Math.sqrt(BUBBLE.radius ** 2 - Math.max(0, off) ** 2);
        expect(below, `${from}: over the ${t.name} at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`).toBeGreaterThan(t.top);
      }
    }
  });

  it("comes down in the courtyard on the way over when asked in time, with no jolt, and otherwise floats on", () => {
    for (const from of ["den", "maze"] as const) {
      const { rides } = float(from, { ask: (ride) => ride.along > 20 });
      const last = rides[rides.length - 1];
      const end = bubbleAt(last);
      expect(last.to).toBe("courtyard");
      expect(Math.hypot(end.x - stop("courtyard").x, end.z - stop("courtyard").z)).toBeLessThan(0.05);
      let before = bubbleAt(rides[0]);
      for (const ride of rides.slice(1)) {
        const at = bubbleAt(ride);
        expect(Math.hypot(at.x - before.x, at.y - before.y, at.z - before.z)).toBeLessThan((BUBBLE.top * 1.9) / 60);
        before = at;
      }
      // Asked when the courtyard is right below, it is too late to come down there.
      const past = float(from, { ask: (ride) => ride.along > rideLength(from, "courtyard") - BUBBLE.climb + 1 });
      expect(past.rides[past.rides.length - 1].to).toBe(bubbleTo(from));
    }
    // From the courtyard there is nothing on the way.
    const here = { ...startBubble("courtyard", 0), along: 6 };
    expect(earlyStop(here)).toBeNull();
    expect(comeDown(here)).toBe(here);
    const up = { ...startBubble("den", 0), along: 6 };
    expect(earlyStop(up)).toBe("courtyard");
    expect(earlyStop(comeDown(up))).toBeNull();
  });

  it("does not take a second press at the hoop for a wish to come down: it can be asked once the bubble is out of it", () => {
    const { rides } = float("den");
    const first = rides.findIndex((ride) => earlyStop(ride) !== null);
    expect(earlyStop(rides[0])).toBeNull();
    expect(comeDown(rides[0])).toBe(rides[0]);
    // Two to three seconds: longer than a finger that presses twice, and long before the castle.
    expect(first / 60).toBeGreaterThan(1.6);
    expect(first / 60).toBeLessThan(3);
  });

  it("goes gently: it sets off slowly, turns slowly, and comes down slowly", () => {
    for (const from of STARTS) {
      const places = float(from, { fps: 60 }).rides.map((ride) => ({ ...bubbleAt(ride), speed: ride.speed }));
      expect(places[1].speed).toBeLessThan(1.2);
      expect(places[places.length - 1].speed).toBeLessThan(1.5);
      for (let i = 1; i < places.length; i++) {
        const turn = Math.abs(Math.atan2(Math.sin(places[i].yaw - places[i - 1].yaw), Math.cos(places[i].yaw - places[i - 1].yaw)));
        expect(turn * 60, `${from}, turning`).toBeLessThan(0.7);
        expect(Math.abs(places[i].y - places[i - 1].y) * 60, `${from}, rising`).toBeLessThan(5.4);
      }
      expect(Math.max(...places.map((p) => p.speed))).toBeCloseTo(BUBBLE.top, 1);
    }
  });

  it("floats the same at every frame rate, and does not play a long pause through", () => {
    const at = (fps: number, seconds: number) => bubbleAt(float("den", { fps }).rides[Math.round(seconds * fps)]);
    for (const seconds of [2, 9, 17]) for (const fps of [30, 90, 144]) {
      const a = at(60, seconds);
      const b = at(fps, seconds);
      expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), `${fps} frames a second, after ${seconds}`).toBeLessThan(0.12);
    }
    const ride = startBubble("den", 0);
    expect(tickBubble(ride, 50).ride.along).toBeLessThan(0.5);
    expect(tickBubble(ride, 0).ride).toBe(ride);
  });

  it("is there for Milo only when he stands at the hoop, and sets him down on dry clear ground beside it", () => {
    for (const s of BUBBLE_STOPS) {
      expect(bubbleStopNear(s.stand)).toBe(s.id);
      expect(bubbleStopNear(s)).toBe(s.id);
      expect(bubbleStopNear({ x: s.x + BUBBLE.reach + 0.2, z: s.z })).toBeNull();
      // No further off than a friend can be talked to.
      expect(bubbleStopNear({ x: s.x, z: s.z + PLAYER.interactRadius })).toBeNull();
      expect(moatDistance(s.stand.x, s.stand.z)).toBeGreaterThan(1);
      expect(terrainHeight(s.stand.x, s.stand.z)).toBeGreaterThan(0.5);
      for (const thing of castleObstacles()) expect(Math.hypot(thing.x - s.stand.x, thing.z - s.stand.z), s.id).toBeGreaterThan(thing.reach + PLAYER.radius);
    }
  });
});

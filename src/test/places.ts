/**
 * Checks shared by the tests of things put into the worlds after they were
 * first grown (the helping jobs, the music boxes): what else a child comes to
 * a place for, and where Milo can walk.
 */
import { PLAYER } from "@/game/config/player";
import * as beach from "@/game/world/beach/layout";
import * as canyon from "@/game/world/canyon/layout";
import { solids } from "@/game/world/clearance";
import * as forest from "@/game/world/forest/layout";
import * as harbour from "@/game/world/harbour/layout";
import * as jungle from "@/game/world/jungle/layout";
import * as meadow from "@/game/world/meadow/layout";
import * as moon from "@/game/world/moon/layout";
import * as peaks from "@/game/world/peaks/layout";
import * as reef from "@/game/world/reef/layout";
import * as snow from "@/game/world/snow/layout";
import * as savanna from "@/game/world/savanna/layout";
import * as town from "@/game/world/town/layout";
import * as railway from "@/game/world/railway/layout";
import * as garden from "@/game/world/garden/layout";
import * as city from "@/game/world/city/layout";
import * as castle from "@/game/world/castle/layout";
import * as funfair from "@/game/world/funfair/layout";
import * as airfield from "@/game/world/airfield/layout";
import type { World, WorldId } from "@/game/world/types";
import * as valley from "@/game/world/valley/layout";

export type Spot = { x: number; z: number };

export const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

export const LAYOUTS: Record<WorldId, Record<string, unknown>> = { forest, snow, beach, meadow, valley, savanna, jungle, moon, reef, peaks, canyon, town, railway, harbour, garden, city, castle, funfair, airfield };

/** A thing that needs room around it, how much, and what it is; `of` is the thing itself. */
export type Room = Spot & { room: number; what: string; of: unknown };

/**
 * Layout lists that need no room of their own here: each is either given its
 * room below with a better measure, or is a wide stretch of water or trees
 * that the checks for dry ground and open sky already cover.
 */
const MEASURED_BELOW = new Set(["STARS", "GEMS", "NPCS", "HOME", "BALLOON", "SIGNPOST", "BRIDGES", "PIERS", "PIER", "LAGOON", "GROVE", "PALM_RING"]);

/** Everything else a child comes to a place for, and the room it needs: a job is never in the way of one. */
export function roomNeeded(world: World): Room[] {
  const rooms: Room[] = [];
  for (const n of world.npcs) {
    rooms.push({ x: n.x, z: n.z, room: 4, what: `friend ${n.id}`, of: n });
    if (n.stage) rooms.push({ x: n.stage.x, z: n.stage.z, room: 6, what: `the play mat of ${n.id}`, of: n.stage });
  }
  rooms.push({ x: world.home.x, z: world.home.z, room: world.home.radius + 2.5, what: "home", of: world.home });
  rooms.push({ x: world.balloon.x, z: world.balloon.z, room: world.balloon.radius + 2.5, what: "the balloon", of: world.balloon });
  rooms.push({ x: world.signpost.x, z: world.signpost.z, room: 2.5, what: "the signpost", of: world.signpost });
  rooms.push({ x: world.spawn.x, z: world.spawn.z, room: 3.5, what: "where Milo starts", of: world.spawn });
  for (const b of world.bouncers) rooms.push({ x: b.x, z: b.z, room: b.capRadius + 2.2, what: b.id, of: b });
  for (const s of world.steps) rooms.push({ x: s.x, z: s.z, room: s.radius + 1.8, what: s.id, of: s });
  for (const b of world.bridges) rooms.push({ x: b.x, z: b.z, room: b.length / 2 + 2, what: b.id, of: b });
  for (const s of world.stars) rooms.push({ x: s.x, z: s.z, room: 2.2, what: s.id, of: s });
  for (const g of world.hunt?.items ?? []) rooms.push({ x: g.x, z: g.z, room: 2.5, what: g.id, of: g });
  for (const l of world.mission.littleOnes) rooms.push({ x: l.x, z: l.z, room: 2.5, what: l.id, of: l });
  for (const b of world.mission.beds ?? []) rooms.push({ x: b.x, z: b.z, room: 2, what: "a bed for a little one", of: b });
  for (const c of world.chimes) rooms.push({ x: c.x, z: c.z, room: c.radius + 1.5, what: c.id, of: c });
  // Every other thing put by hand: a snowman, a parasol, the lighthouse, the windmill, a fountain...
  for (const [name, value] of Object.entries(LAYOUTS[world.id])) {
    if (MEASURED_BELOW.has(name) || value === world.job.spots || typeof value === "function") continue;
    for (const thing of (Array.isArray(value) ? value : [value]) as unknown[]) {
      if (!thing || typeof thing !== "object") continue;
      const { x, z, radius, capRadius, id } = thing as Partial<Spot & { radius: number; capRadius: number; id: string }>;
      if (typeof x !== "number" || typeof z !== "number") continue;
      const size = typeof radius === "number" ? radius : typeof capRadius === "number" ? capRadius : 1;
      rooms.push({ x, z, room: size + 1.5, what: `${name} ${id ?? ""}`.trim(), of: thing });
    }
  }
  return rooms;
}

/**
 * Every point Milo can walk to from where he starts, on a grid one step apart:
 * never out into deep water, through a tree, a rock or the house, onto
 * something he would have to hop up on, or up a slope steeper than 45 degrees
 * (he can manage 52). Bridges carry him over the rivers.
 */
export function walkableFromStart(world: World, passable: (solid: Spot) => boolean = () => false): (spot: Spot) => boolean {
  let reach = 0;
  for (let a = 0; a < 360; a += 2) reach = Math.max(reach, world.coastRadius((a * Math.PI) / 180));
  const edge = Math.ceil(reach + 4);
  const size = 2 * edge + 1;
  const blockers = [
    ...solids(world.id)
      .filter((s) => !passable(s))
      .map((s) => ({ ...s, reach: s.reach + PLAYER.radius })),
    { x: world.home.x, z: world.home.z, reach: world.home.radius + PLAYER.radius },
    ...world.steps.map((s) => ({ x: s.x, z: s.z, reach: s.radius + PLAYER.radius })),
    ...world.bouncers.map((b) => ({ x: b.x, z: b.z, reach: b.capRadius + PLAYER.radius })),
  ];
  const height = new Float32Array(size * size);
  const open = new Uint8Array(size * size);
  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      const x = i - edge;
      const z = j - edge;
      const k = i * size + j;
      height[k] = world.supportHeight(x, z);
      const dry = Math.max(world.terrainHeight(x, z), height[k]) > world.config.deepWaterLimit;
      open[k] = dry && !blockers.some((b) => Math.hypot(b.x - x, b.z - z) < b.reach) ? 1 : 0;
    }
  }
  const cell = (spot: Spot) => {
    const i = Math.round(spot.x) + edge;
    const j = Math.round(spot.z) + edge;
    // A spot off the grid is out at sea, past every coast: no cell, so never reached.
    if (i < 0 || j < 0 || i >= size || j >= size) return -1;
    return i * size + j;
  };
  const reached = new Uint8Array(size * size);
  const start = cell(world.spawn);
  reached[start] = 1;
  const queue = [start];
  const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (queue.length) {
    const k = queue.pop()!;
    const i = Math.floor(k / size);
    const j = k % size;
    for (const [di, dj] of STEPS) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= size || nj >= size) continue;
      const n = ni * size + nj;
      if (reached[n] || !open[n]) continue;
      if (Math.abs(height[n] - height[k]) > Math.hypot(di, dj)) continue;
      reached[n] = 1;
      queue.push(n);
    }
  }
  return (spot) => reached[cell(spot)] === 1;
}


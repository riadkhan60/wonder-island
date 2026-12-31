/** The ground of every island as it is drawn: its shape, and its two layers, with edges sharp enough to tell a path from the lawn beside it. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { pathsDistance, pathsOffset, waysTo } from "@/game/world/curves";
import { PATHS as BEACH } from "@/game/world/beach/sites";
import { PATHS as CANYON } from "@/game/world/canyon/sites";
import { PATHS as FOREST } from "@/game/world/forest/sites";
import { PATHS as JUNGLE } from "@/game/world/jungle/sites";
import { PATHS as MEADOW } from "@/game/world/meadow/sites";
import { PATHS as MOON } from "@/game/world/moon/sites";
import { PATHS as PEAKS, STATIONS } from "@/game/world/peaks/sites";
import { runCover } from "@/game/world/peaks/run";
import { PATHS as RAILWAY } from "@/game/world/railway/sites";
import { PATHS as REEF } from "@/game/world/reef/sites";
import { PATHS as SAVANNA } from "@/game/world/savanna/sites";
import { PATHS as SNOW } from "@/game/world/snow/sites";
import { PATHS as TOWN } from "@/game/world/town/sites";
import { PATHS as VALLEY } from "@/game/world/valley/sites";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { apart } from "@/test/colours";
import { WORLD_VIEWS } from "../worlds";
import { PATH_HALF } from "../worlds/layers";
import { insideTrail } from "./groundMaterial";
import { INSIDE_MOST, buildTerrainGeometry } from "./terrainGeometry";

/** The islands whose footpaths are painted on the ground, and how far a point is from one. On the others they are laid over it, stone by stone, as the streets of the town are. */
const TRODDEN: readonly WorldId[] = ["forest", "snow", "beach", "meadow", "valley", "savanna", "jungle", "moon", "reef", "peaks", "canyon", "town", "railway"];
const PATHS_OF: Partial<Record<WorldId, readonly (readonly { x: number; z: number }[])[]>> = { forest: FOREST, snow: SNOW, beach: BEACH, meadow: MEADOW, valley: VALLEY, savanna: SAVANNA, jungle: JUNGLE, moon: MOON, reef: REEF, peaks: PEAKS, canyon: CANYON, railway: RAILWAY, town: TOWN };
/** The paths of an island as they are drawn: with a little way to everybody who stands beside one. */
const waysOf = (id: WorldId) => [...PATHS_OF[id]!, ...waysTo(PATHS_OF[id]!, id === "peaks" ? [...getWorld(id).npcs, STATIONS.cable] : getWorld(id).npcs)];
const toPath = (id: WorldId, x: number, z: number) => pathsDistance(waysOf(id), x, z);

const made = new Map<WorldId, THREE.BufferGeometry>();
function ground(id: WorldId): THREE.BufferGeometry {
  let geometry = made.get(id);
  if (!geometry) made.set(id, (geometry = buildTerrainGeometry(getWorld(id), WORLD_VIEWS[id].look)));
  return geometry;
}

describe("the ground of an island", () => {
  it.each(WORLD_IDS)("on %s has a colour for its top and one for what lies under it, at every corner", (id) => {
    const { position, color, under } = ground(id).attributes;
    expect([color.itemSize, under.itemSize]).toEqual([4, 4]);
    expect([color.count, under.count]).toEqual([position.count, position.count]);
    for (let i = 0; i < position.count; i++) {
      const [grass, inside] = [color.getW(i), under.getW(i)];
      if (!(grass >= 0 && grass <= 1) || !(Math.abs(inside) <= INSIDE_MOST)) throw new Error(`corner ${i}: grass ${grass}, inside ${inside}`);
    }
  });

  it.each(TRODDEN)("on %s is worn away on every footpath, and nowhere beside it", (id) => {
    const world = getWorld(id);
    const { position, under } = ground(id).attributes;
    const wrong: string[] = [];
    let [on, beside] = [0, 0];
    for (let i = 0; i < position.count; i++) {
      const [x, h, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      if (h < world.config.seaLevel + 1.3) continue;
      const away = toPath(id, x, z);
      if (away < 0.6) {
        on++;
        if (under.getW(i) < 0.3) wrong.push(`${x.toFixed(1)}, ${z.toFixed(1)}: ${away.toFixed(2)} from the path's middle, but only ${under.getW(i).toFixed(2)} inside`);
      }
      if (away > 2.2 && away < 3) {
        beside++;
        if (under.getW(i) > -0.4) wrong.push(`${x.toFixed(1)}, ${z.toFixed(1)}: ${away.toFixed(2)} from the path's middle, and still ${under.getW(i).toFixed(2)} inside`);
      }
    }
    expect(on).toBeGreaterThan(30);
    expect(beside).toBeGreaterThan(30);
    // A yard, a shore or a rock may lie beside a path: but on no island along most of it.
    expect(wrong.filter((line) => line.includes("only"))).toEqual([]);
    expect(wrong.length / beside, wrong.slice(0, 5).join("\n")).toBeLessThan(0.3);
  });

  it.each(TRODDEN)("on %s has a footpath that stands out from the ground it runs through", (id) => {
    const world = getWorld(id);
    const { position, color, under } = ground(id).attributes;
    const [top, below] = [new THREE.Color(), new THREE.Color()];
    const seen: number[] = [];
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) < world.config.seaLevel + 1.3 || toPath(id, position.getX(i), position.getZ(i)) > 0.6) continue;
      seen.push(apart(top.fromBufferAttribute(color as THREE.BufferAttribute, i), below.fromBufferAttribute(under as THREE.BufferAttribute, i)));
    }
    seen.sort((a, b) => a - b);
    expect(seen[Math.floor(seen.length / 2)]).toBeGreaterThan(0.06);
  });

  it.each(TRODDEN)("on %s knows its footpaths from its shores and yards, and draws a border along them that stands out on both sides", (id) => {
    const world = getWorld(id);
    const { position, color, under, trail } = ground(id).attributes;
    const border = new THREE.Color(WORLD_VIEWS[id].look.pathBorder);
    const [top, below] = [new THREE.Color(), new THREE.Color()];
    const [fromTop, fromPath]: number[][] = [[], []];
    for (let i = 0; i < position.count; i++) {
      const away = toPath(id, position.getX(i), position.getZ(i));
      if (position.getY(i) < world.config.seaLevel + 1.3) continue;
      if (away > 2) expect(trail.getZ(i)).toBeLessThan(0);
      if (Math.abs(under.getW(i) - trail.getZ(i)) > 0.01 || away > 1.25) continue;
      fromTop.push(apart(border, top.fromBufferAttribute(color as THREE.BufferAttribute, i)));
      fromPath.push(apart(border, below.fromBufferAttribute(under as THREE.BufferAttribute, i)));
    }
    expect(fromTop.length).toBeGreaterThan(30);
    const middle = (list: number[]) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
    expect(middle(fromPath)).toBeGreaterThan(0.05);
    // A pale border on snow is as pale as the snow: there the path beside it does the telling.
    expect(Math.max(middle(fromTop), middle(fromPath))).toBeGreaterThan(0.08);
  });

  /** How far inside of a footpath a point is drawn. */
  const drawnOn = (id: WorldId) => {
    const world = getWorld(id);
    const { size, segments } = world.config;
    const [n, cell] = [segments + 1, size / segments];
    const { trail } = ground(id).attributes;
    /** The same as the graphics card does: evenly over the triangle a point is on. */
    return (x: number, z: number) => {
      const [gx, gz] = [(x + size / 2) / cell, (z + size / 2) / cell];
      const [ix, iz] = [Math.floor(gx), Math.floor(gz)];
      const [fx, fz] = [gx - ix, gz - iz];
      const a = iz * n + ix;
      const c = a + n + 1;
      const [b, weights] = fz > fx ? [a + n, [1 - fz, fz - fx, fx]] : [a + 1, [1 - fx, fx - fz, fz]];
      const [ox, oz, inside, alone] = [0, 1, 2, 3].map((k) => trail.getComponent(a, k) * weights[0] + trail.getComponent(b, k) * weights[1] + trail.getComponent(c, k) * weights[2]);
      return insideTrail(ox, oz, inside, alone);
    };
  };

  it.each(TRODDEN)("on %s ends its footpaths round, and not in a corner of the net the ground is made of", (id) => {
    const [world, drawn] = [getWorld(id), drawnOn(id)];
    const off: number[] = [];
    const ways = waysOf(id);
    for (const way of ways) {
      for (const [end, before] of [[way[0], way[1]], [way[way.length - 1], way[way.length - 2]]]) {
        const out = Math.atan2(end.z - before.z, end.x - before.x);
        for (let i = -4; i <= 4; i++) {
          const [x, z] = [end.x + Math.cos(out + i * 0.3) * PATH_HALF, end.z + Math.sin(out + i * 0.3) * PATH_HALF];
          // Not where another path is near, nor down at the water.
          if (pathsOffset(ways, x, z, { x: 0, z: 0 }) < 3 || Math.abs(pathsDistance(ways, x, z) - PATH_HALF) > 0.001 || world.groundHeight(x, z) < world.config.seaLevel + 1.3) continue;
          off.push(Math.abs(drawn(x, z)));
        }
      }
    }
    expect(off.length).toBeGreaterThan(8);
    off.sort((a, b) => a - b);
    expect(off[Math.floor(off.length * 0.9)]).toBeLessThan(0.12);
  });

  it.each(TRODDEN)("on %s forks its footpaths cleanly, without a notch or a line across", (id) => {
    const [ways, drawn, off] = [waysOf(id), drawnOn(id), [] as number[]];
    const away = { x: 0, z: 0 };
    for (const way of ways) {
      for (const end of [way[0], way[way.length - 1]]) {
        for (let k = 0; k < 400; k++) {
          const [x, z] = [end.x + (k % 20) * 0.45 - 4.3, end.z + Math.floor(k / 20) * 0.45 - 4.3];
          // Only where two paths are about as near as each other, and not down at the water.
          if (pathsOffset(ways, x, z, away) > 1 || getWorld(id).groundHeight(x, z) < getWorld(id).config.seaLevel + 1.3) continue;
          // The sled run lies over the paths it crosses.
          if (id === "peaks" && runCover(x, z) > 0) continue;
          const real = PATH_HALF - pathsDistance(ways, x, z);
          if (Math.abs(real) < 1) off.push(Math.abs(drawn(x, z) - real));
        }
      }
    }
    if (!off.length) return;
    expect(Math.max(...off)).toBeLessThan(0.7);
  });

  it.each(WORLD_IDS)("on %s has no edge with teeth like a saw: how far inside it a corner is runs evenly to the next", (id) => {
    const { size, segments } = getWorld(id).config;
    const [n, cell] = [segments + 1, size / segments];
    const { under } = ground(id).attributes;
    const steps: number[] = [];
    for (let i = 0; i < n * n; i++) {
      for (const next of [i % n < segments ? i + 1 : -1, i + n < n * n ? i + n : -1]) {
        if (next >= 0 && under.getW(i) < 0 !== under.getW(next) < 0) steps.push(Math.abs(under.getW(i) - under.getW(next)) / cell);
      }
    }
    steps.sort((a, b) => a - b);
    expect(steps.length).toBeGreaterThan(200);
    // By a metre for every metre, or less at a slant: a cliff by the sea may fall away faster.
    expect(steps[Math.floor(steps.length / 2)]).toBeLessThan(1.3);
    expect(steps[steps.length - 1]).toBeLessThan(3.6);
  });

  it.each(WORLD_IDS)("on %s has no grass growing under the water", (id) => {
    const world = getWorld(id);
    const { position, color, under } = ground(id).attributes;
    const wrong: string[] = [];
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) > world.config.seaLevel - 0.35) continue;
      if (under.getW(i) < 0.6 && color.getW(i) > 0.3) wrong.push(`${position.getX(i).toFixed(1)}, ${position.getZ(i).toFixed(1)}: ${under.getW(i).toFixed(2)} inside`);
    }
    expect(wrong).toEqual([]);
  });

  it("lies on the squares Milo walks on, and is drawn with fewer where nobody could tell", () => {
    const { segments, heights } = getWorld("forest").heightGrid();
    const { position } = ground("forest").attributes;
    expect(position.count).toBe((segments + 1) ** 2);
    for (const i of [0, 777, 8200, 16000]) expect(position.getY(i)).toBe(heights[i]);
    expect(ground("forest").index!.count).toBeLessThan(segments * segments * 6);
  });
});

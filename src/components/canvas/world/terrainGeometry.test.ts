/** The ground of every island as it is drawn: its shape, and its two layers, with edges sharp enough to tell a path from the lawn beside it. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { pathsDistance } from "@/game/world/curves";
import { PATHS } from "@/game/world/town/sites";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { apart } from "@/test/colours";
import { WORLD_VIEWS } from "../worlds";
import { INSIDE_MOST, buildTerrainGeometry } from "./terrainGeometry";

/** The islands whose footpaths are painted on the ground, and how far a point is from one. On the others they are laid over it, stone by stone, as the streets of the town are. */
const TRODDEN: readonly WorldId[] = ["forest", "snow", "beach", "meadow", "valley", "savanna", "jungle", "moon", "reef", "peaks", "canyon", "town", "railway"];
const toPath = (id: WorldId, x: number, z: number) => (id === "town" ? pathsDistance(PATHS, x, z) : getWorld(id).pathDistance(x, z));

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

  it("is made of the squares Milo walks on, cut along the same line", () => {
    const { segments, heights } = getWorld("forest").heightGrid();
    const { position } = ground("forest").attributes;
    expect(position.count).toBe((segments + 1) ** 2);
    expect(ground("forest").index!.count).toBe(segments * segments * 6);
    for (const i of [0, 777, 8200, 16000]) expect(position.getY(i)).toBe(heights[i]);
  });
});

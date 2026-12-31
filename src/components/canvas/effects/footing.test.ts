import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { WORLD_VIEWS } from "../worlds";
import { FEET, footfall, footingAt, landing, newFooting, plunge, thrownUp, wade } from "./footing";
import { Puffs } from "./puffs";

const pool = () => new Puffs(FEET.most, FEET.dust, "feet", FEET.marks);
const middle = () => 0.5;
const matrix = new THREE.Matrix4();
/** Where every puff (or mark) that can be seen is, and how big. */
function seen(marks: Puffs, which: "puffs" | "marks"): { at: THREE.Vector3; size: THREE.Vector3 }[] {
  const [from, to] = which === "marks" ? [0, marks.marks] : [marks.marks, marks.marks + marks.most];
  const list = [];
  for (let i = from; i < to; i++) {
    marks.mesh.getMatrixAt(i, matrix);
    const size = new THREE.Vector3().setFromMatrixScale(matrix);
    if (size.x > 0.001) list.push({ at: new THREE.Vector3().setFromMatrixPosition(matrix), size });
  }
  return list;
}
const footing = (id: WorldId, x: number, z: number, up = 0) => {
  const world = getWorld(id);
  return footingAt(newFooting(), world, WORLD_VIEWS[id].look, x, world.groundHeight(x, z) + up, z);
};
const bySpawn = (id: WorldId) => getWorld(id).spawn;
/** A place on open ground, away from every path and well above the sea. */
function open(id: WorldId): { x: number; z: number } {
  const world = getWorld(id);
  for (let r = 6; r < 60; r += 2) {
    for (let a = 0; a < 12; a++) {
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      const flat = Math.abs(world.groundHeight(x + 1, z) - world.groundHeight(x - 1, z)) < 0.2;
      if (flat && world.pathDistance(x, z) > 4 && world.groundHeight(x, z) > 1.5 && !world.slippery(x, z) && world.propHeight(x, z) === -Infinity) return { x, z };
    }
  }
  throw new Error(`no open ground in ${id}`);
}

describe("the ground under Milo's feet", () => {
  it("is loose and keeps a print in snow, sand and moon dust", () => {
    for (const id of ["snow", "beach", "moon", "canyon"] as const) {
      const { x, z } = open(id);
      expect(footing(id, x, z), id).toMatchObject({ loose: true, soft: true });
    }
  });

  it("gives no dust on grass, and some but no print on a path of earth", () => {
    const { x, z } = open("forest");
    expect(footing("forest", x, z)).toMatchObject({ loose: false, soft: false });
    const spawn = bySpawn("forest");
    expect(getWorld("forest").pathDistance(spawn.x, spawn.z)).toBeLessThan(1);
    expect(footing("forest", spawn.x, spawn.z)).toMatchObject({ loose: true, soft: false });
  });

  it("is quiet on ice, on a bridge or a step, on the city's paving and on the canyon's road", () => {
    const { x, z } = open("snow");
    expect(footing("snow", x, z, 0.3)).toMatchObject({ loose: false, soft: false });
    const ice = getWorld("snow");
    let found = false;
    for (let i = -60; i < 60 && !found; i += 2) for (let j = -60; j < 60 && !found; j += 2) if (ice.slippery(i, j)) { found = true; expect(footing("snow", i, j).loose).toBe(false); }
    expect(found).toBe(true);
    const city = bySpawn("city");
    expect(footing("city", city.x, city.z).loose).toBe(false);
    expect(footing("canyon", 0, 46).loose).toBe(false);
  });

  it("colours the dust lighter than itself and the print darker", () => {
    const light = (c: THREE.Color) => c.r + c.g + c.b;
    for (const id of ["snow", "beach", "moon", "canyon"] as const) {
      const { x, z } = open(id);
      const { dust, print } = footing(id, x, z);
      expect(light(dust), id).toBeGreaterThan(light(print) * 1.4);
    }
  });
});

describe("what a foot leaves behind", () => {
  const on = (loose: boolean, soft: boolean) => ({ ...newFooting(), loose, soft });

  it("is dust behind a runner on loose ground, and none at a walk", () => {
    const [run, walk, grass] = [pool(), pool(), pool()];
    footfall(run, on(true, false), 0, 0, 0, 0, 1, true, middle);
    footfall(walk, on(true, false), 0, 0, 0, 0, 1, false, middle);
    footfall(grass, on(false, false), 0, 0, 0, 0, 1, true, middle);
    for (const marks of [run, walk, grass]) marks.step(0.1);
    expect(seen(run, "puffs")).toHaveLength(3);
    // He faces +z, so it is flung towards -z.
    for (const { at } of seen(run, "puffs")) expect(at.z).toBeLessThan(-0.03);
    expect(seen(walk, "puffs")).toHaveLength(0);
    expect(seen(grass, "puffs")).toHaveLength(0);
  });

  it("is a print on each side of his way in turn, that lies there for seconds and then fills in", () => {
    const marks = pool();
    footfall(marks, on(true, true), 0, 1, 0, 0, 1, false, middle);
    footfall(marks, on(true, true), 0, 1, 1, 0, -1, false, middle);
    marks.step(0.05);
    const prints = seen(marks, "marks");
    expect(prints.map(({ at }) => Math.sign(at.x)).sort()).toEqual([-1, 1]);
    for (const { size } of prints) expect(size.z).toBeGreaterThan(size.x);
    for (let i = 0; i < 40; i++) marks.step(0.1);
    expect(seen(marks, "marks")[0].size.z).toBeCloseTo(FEET.print.print[1], 5);
    for (let i = 0; i < 40; i++) marks.step(0.1);
    expect(seen(marks, "marks")).toHaveLength(0);
    expect(marks.mesh.visible).toBe(false);
  });

  it("lies on a slope as the slope does", () => {
    const marks = pool();
    footfall(marks, { ...on(true, true), upX: 0.5 }, 0, 0, 0, 0.7, 1, false, middle);
    marks.step(0.05);
    marks.mesh.getMatrixAt(0, matrix);
    const up = new THREE.Vector3().setFromMatrixColumn(matrix, 1).normalize();
    // Up of ground that rises towards +x leans to -x.
    expect(up.x).toBeCloseTo(-0.5 / Math.hypot(0.5, 1), 4);
  });

  it("is drops and a ring in water, and the ring widens as it grows thin", () => {
    const marks = pool();
    const hole = marks.mesh.geometry.getAttribute("hole");
    wade(marks, 2, 0, 3, true, new THREE.Color(), middle);
    marks.step(0.05);
    const [first] = seen(marks, "marks");
    const thick = 1 - hole.getX(0);
    expect(seen(marks, "puffs").length).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < 8; i++) marks.step(0.1);
    const [later] = seen(marks, "marks");
    expect(first.at.y).toBeGreaterThan(0);
    expect(later.size.x).toBeGreaterThan(first.size.x * 2);
    expect(1 - hole.getX(0)).toBeLessThan(thick / 2);
    for (let i = 0; i < 5; i++) marks.step(0.1);
    expect(marks.mesh.visible).toBe(false);
  });

  it("is a puff all round where he lands, bigger from higher up, and none from a small hop", () => {
    expect(thrownUp(4)).toBe(0);
    expect(thrownUp(9)).toBeGreaterThanOrEqual(3);
    expect(thrownUp(20)).toBeGreaterThan(thrownUp(9));
    expect(thrownUp(20)).toBeLessThanOrEqual(FEET.thrown[1]);
    const [dry, wet] = [pool(), pool()];
    landing(dry, 0, 0, 0, 6, new THREE.Color(), middle);
    plunge(wet, 0, 0, 0, 6, new THREE.Color(), middle);
    dry.step(0.2);
    wet.step(0.1);
    const puffs = seen(dry, "puffs");
    expect(puffs).toHaveLength(6);
    expect(Math.abs(puffs.reduce((sum, { at }) => sum + at.x, 0))).toBeLessThan(0.01);
    expect(seen(wet, "marks")).toHaveLength(1);
    expect(seen(wet, "puffs").length).toBeGreaterThan(6);
  });

  it("costs one draw call of under 3,000 triangles, and never takes a print away for a puff", () => {
    const marks = pool();
    const { geometry, count } = marks.mesh;
    expect((geometry.getAttribute("position").count / 3) * count).toBeLessThan(3000);
    footfall(marks, on(true, true), 0, 0, 0, 0, 1, true, middle);
    for (let i = 0; i < 200; i++) landing(marks, 0, 0, 0, FEET.thrown[1], new THREE.Color(), middle);
    marks.step(0.05);
    expect(seen(marks, "marks")).toHaveLength(1);
  });
});

import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { HELPERS } from "@/game/world/city/layout";
import { apart } from "@/test/colours";
import { bounds, corners, paintedIn, ready, triangles } from "@/test/models";
import { buildHelper, HELPER, helperAt } from "./helpers";
import { HELPER_PAINT, ROBOT_PAINT } from "./palette";
import { buildSolids } from "./solids";
import { SHAPES, TURNERS, turnsFor } from "./turning";

const models = HELPERS.map((helper) => ({ helper, model: buildHelper(helper.task) }));
const spot = new THREE.Vector3();

describe("the helper robots", () => {
  it("are painted, stand on the ground, are no taller than Milo and cost little", () => {
    // Milo is 1.3 metres to the top of his ears.
    expect(HELPER.high).toBeLessThanOrEqual(1.3);
    for (const { helper, model } of models) {
      ready(model);
      const { min, max } = bounds(corners(model));
      expect(min.y, helper.id).toBeGreaterThan(-0.001);
      expect(min.y, helper.id).toBeLessThan(0.01);
      // The lamp on its head; a flag goes higher.
      const lamp = bounds(paintedIn(model, ROBOT_PAINT.lamp));
      expect(lamp.max.y, helper.id).toBeLessThanOrEqual(HELPER.high + 0.001);
      expect(max.y, helper.id).toBeLessThan(1.75);
      // Nothing reaches further than an arm and what it holds.
      expect(Math.max(-min.x, max.x, -min.z, max.z), helper.id).toBeLessThan(1.1);
      expect(triangles(model), helper.id).toBeLessThan(900);
    }
  });

  it("are told apart by their coats and by what they hold, and from Tock and Tick", () => {
    const coats = HELPERS.map((helper) => HELPER_PAINT.coats[helper.task]);
    for (const [i, coat] of coats.entries()) {
      for (const other of [...coats.slice(i + 1), ROBOT_PAINT.tock.coat, ROBOT_PAINT.tick.coat]) expect(apart(coat, other), `${coat} and ${other}`).toBeGreaterThan(0.12);
    }
    expect(new Set(models.map(({ model }) => triangles(model))).size).toBe(4);
  });

  it("are drawn with everything else that moves, each once and at its place", () => {
    for (const [i, helper] of HELPERS.entries()) {
      const turners = TURNERS.filter((turner) => turner.id === helper.id);
      expect(turners, helper.id).toHaveLength(1);
      expect(SHAPES[turners[0].shape], helper.id).toBeDefined();
      expect(turners[0].place(3, new THREE.Matrix4()).toArray()).toEqual(helperAt(i, 3, new THREE.Matrix4()).toArray());
      // Near by, it is at work on the lowest graphics too.
      expect(turnsFor("low", 0)).toBe(true);
      expect(Math.hypot(turners[0].home.x - helper.x, turners[0].home.z - helper.z)).toBeLessThan(0.01);
    }
  });

  it("work slowly and never stand still for long, with their foot where it is, and never lean over", () => {
    for (const [i, helper] of HELPERS.entries()) {
      const held = corners(models[i].model);
      const before = held.map((p) => p.clone().applyMatrix4(helperAt(i, 0, new THREE.Matrix4())));
      let [quickest, most] = [0, 0];
      for (let t = 1 / 30; t < 14; t += 1 / 30) {
        const matrix = helperAt(i, t, new THREE.Matrix4());
        for (const [k, p] of held.entries()) {
          spot.copy(p).applyMatrix4(matrix);
          quickest = Math.max(quickest, spot.distanceTo(before[k]) * 30);
          before[k].copy(spot);
        }
        most = Math.max(most, new THREE.Vector3(0, 1, 0).transformDirection(matrix).angleTo(new THREE.Vector3(0, 1, 0)));
        spot.set(0, 0, 0).applyMatrix4(matrix);
        expect(Math.hypot(spot.x - helper.x, spot.y - helper.y, spot.z - helper.z)).toBeLessThan(1e-6);
      }
      expect(quickest, helper.id).toBeGreaterThan(0.1);
      expect(quickest, helper.id).toBeLessThan(0.9);
      expect(most, helper.id).toBeLessThan(0.2);
    }
  });

  it("stop Milo at the robot itself, not at what it holds", () => {
    const solids = buildSolids();
    for (const helper of HELPERS) {
      const own = solids.filter((solid) => solid.of === helper.id);
      expect(own, helper.id).toHaveLength(1);
    }
    expect(HELPERS.every((helper) => helper.radius >= HELPER.foot && helper.radius < 0.55)).toBe(true);
  });

  it("have a coat, a tool and a place of its own each", () => {
    expect(new Set(HELPERS.map((helper) => helper.task)).size).toBe(4);
    expect(Object.keys(HELPER_PAINT.coats).sort()).toEqual(HELPERS.map((helper) => helper.task as string).sort());
  });
});

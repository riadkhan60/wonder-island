/** Whether there is water in the picture that could show anything: never said to be none where there is some. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createRng, randRange } from "@/game/core/rng";
import { buildHeightGrid } from "@/game/world/heights";
import { getWorld } from "@/game/world/worlds";
import { watersOf, waterShows } from "./view";

const frustum = new THREE.Frustum();
/** The view of a camera that sees as far as the picture in the water goes. */
function view(from: [number, number, number], to: [number, number, number]) {
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.6, 115);
  camera.position.set(...from);
  camera.lookAt(...to);
  camera.updateMatrixWorld();
  return { camera, sees: frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)) };
}

/** Dry land 200 m wide with one pond. */
const POND = { x: 30, z: -20, r: 6 };
const grid = buildHeightGrid((x, z) => (Math.hypot(x - POND.x, z - POND.z) < POND.r ? -1 : 2), 200, 160);
const waters = watersOf(grid, 0);

describe("water in the picture", () => {
  it("is there when one looks at the pond, and not when one looks away from it, over it, or from too far off", () => {
    expect(waterShows(waters, view([30, 6, 5], [30, 1, -12]).sees)).toBe(true);
    expect(waterShows(waters, view([30, 6, 5], [30, 1, 40]).sees)).toBe(false);
    expect(waterShows(waters, view([30, 6, 5], [30, 40, -12]).sees)).toBe(false);
    expect(waterShows(waters, view([-95, 6, 80], [30, 0, -20]).sees)).toBe(false);
  });

  it("is a few flat tiles for each island", () => {
    expect(waters.length).toBeLessThan(12);
    const world = getWorld("harbour");
    expect(watersOf(world.heightGrid(), world.config.seaLevel).length).toBeLessThan(900);
  });

  it("is never missed: wherever a dot of the picture is water, it is said to be there", () => {
    const world = getWorld("forest");
    const real = world.heightGrid();
    const wet = watersOf(real, world.config.seaLevel);
    const rng = createRng(4);
    const place = new THREE.Vector3();
    let seen = 0;
    for (let i = 0; i < 300; i++) {
      const from: [number, number, number] = [randRange(rng, -60, 60), randRange(rng, 3, 12), randRange(rng, -60, 60)];
      const turn = randRange(rng, 0, 2 * Math.PI);
      const { camera, sees } = view(from, [from[0] + Math.sin(turn), from[1] - randRange(rng, 0, 0.8), from[2] + Math.cos(turn)]);
      let there = false;
      for (let x = -60; x <= 60 && !there; x += 4) {
        for (let z = -60; z <= 60 && !there; z += 4) {
          if (world.groundHeight(x, z) > world.config.seaLevel - 0.3) continue;
          place.set(x, world.config.seaLevel, z).project(camera);
          there = Math.max(Math.abs(place.x), Math.abs(place.y), Math.abs(place.z)) < 1;
        }
      }
      if (!there) continue;
      seen++;
      expect(waterShows(wet, sees)).toBe(true);
    }
    expect(seen).toBeGreaterThan(100);
  });
});

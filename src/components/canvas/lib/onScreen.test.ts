/** Where something stands in the picture, worked out without the camera that draws it: held against that camera itself. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { viewAngle } from "@/game/config/player";
import { createRng, randRange } from "@/game/core/rng";
import { onScreen } from "@/game/logic/onScreen";
import { SCREENS } from "@/test/screen";

describe("where something stands on the screen", () => {
  it("is where the camera draws it, on every screen", () => {
    const rng = createRng(12);
    const at = (reach: number) => ({ x: randRange(rng, -reach, reach), y: randRange(rng, -reach / 3, reach / 3), z: randRange(rng, -reach, reach) });
    const wrong: string[] = [];
    let ahead = 0;
    for (const [wide, high] of SCREENS) {
      const aspect = wide / high;
      const camera = new THREE.PerspectiveCamera(viewAngle(aspect), aspect, 0.3, 900);
      for (let i = 0; i < 80; i++) {
        const [eye, look, point] = [at(60), at(60), at(200)];
        camera.position.set(eye.x, eye.y, eye.z);
        camera.lookAt(look.x, look.y, look.z);
        camera.updateMatrixWorld();
        const from = new THREE.Vector3(point.x, point.y, point.z).applyMatrix4(camera.matrixWorldInverse);
        const drawn = new THREE.Vector3(point.x, point.y, point.z).project(camera);
        const { x, y, far } = onScreen(point, { ...eye, lookX: look.x, lookY: look.y, lookZ: look.z }, aspect);
        const off = Math.max(Math.abs(far + from.z), far > 1 ? Math.max(Math.abs(x - drawn.x), Math.abs(y - drawn.y)) : 0);
        if (far > 1) ahead++;
        if (off > 1e-6) wrong.push(`${wide}x${high} ${i}: ${off}`);
      }
    }
    expect(wrong).toEqual([]);
    expect(ahead).toBeGreaterThan(150);
  });
});

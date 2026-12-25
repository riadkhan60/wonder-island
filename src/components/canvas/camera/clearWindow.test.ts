import { describe, expect, it } from "vitest";
import { CAMERA, PLAYER, viewAngle } from "@/game/config/player";
import { FIELD_WORLD } from "@/game/chapter/fieldPlaces";
import { orbit, type Shot } from "@/game/logic/cameraGlide";
import { SCREENS, seen } from "@/test/screen";
import { SEE_THROUGH_CORE } from "../lib/materials";
import { clearWindow } from "./clearWindow";

/** How many pixels of a picture so high a metre takes up, so far from the camera. */
const pixels = (height: number, far: number, aspect: number) => height / (2 * far * Math.tan((viewAngle(aspect) * Math.PI) / 360));

describe("the window kept clear round Milo", () => {
  it("is a share of the screen on the islands, wherever the camera is", () => {
    for (const [width, height] of SCREENS)
      for (const far of [6, 9.5, 15]) {
        expect(clearWindow("follow", { width, height }, pixels(height, far, width / height))).toBeCloseTo(0.21 * Math.min(width, height), 6);
        expect(clearWindow("menu", { width, height }, pixels(height, far, width / height))).toBe(0);
      }
  });

  it("is as wide as he is in Friendship Field: whoever hides him melts away, and nobody else", () => {
    const { clear, start, least, most } = FIELD_WORLD.cameraRange!;
    for (const [width, height] of SCREENS)
      for (const far of [start, least, most]) {
        const aspect = width / height;
        // The camera is behind him, that is to the south of where he looks.
        const milo = { x: 0, y: PLAYER.centerHeight + 0.15, z: 0 };
        const shot: Shot = orbit(milo, 0, FIELD_WORLD.cameraPitch!, far, { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 1 });
        const radius = clearWindow("follow", { width, height }, pixels(height, far, aspect), clear);
        const off = (point: { x: number; y: number; z: number }) => {
          const [at, middle] = [seen(point, shot, aspect), seen(milo, shot, aspect)];
          return Math.hypot(((at.x - middle.x) * width) / 2, ((at.y - middle.y) * height) / 2) / radius;
        };
        const what = `${width}×${height}, ${far} m`;
        // All of him, from his feet to the tips of his ears, is in the part that is quite clear, or as good as.
        for (const y of [0.05, 0.7, 1.25]) expect(off({ x: 0, y, z: 0 }), `${what}, ${y} m up`).toBeLessThan(SEE_THROUGH_CORE + 0.25);
        // The faces of those who stand behind him, and all of those beside him, are outside.
        for (const [x, y, z] of [[0, 1.2, -4], [0.5, 1.2, -4], [-1.4, 0.8, -2.5], [1.6, 0.7, 0], [-1.6, 0.7, 0]]) expect(off({ x, y, z }), `${what}, ${x}/${y}/${z}`).toBeGreaterThan(1);
        expect(radius, what).toBeLessThanOrEqual(clearWindow("follow", { width, height }, pixels(height, far, aspect)));
      }
  });

  it("is no wider when everybody makes a shape and the camera is high above: a dragonfly over a heart stays whole", () => {
    const { clear } = FIELD_WORLD.cameraRange!;
    for (const [width, height] of SCREENS) {
      const metre = pixels(height, 45, width / height);
      expect(clearWindow("ride", { width, height }, metre, clear)).toBeCloseTo(clear! * metre, 6);
      // Where nothing is said about it a race or a flight has the window it always had.
      expect(clearWindow("ride", { width, height }, metre)).toBeCloseTo(0.24 * Math.min(width, height), 6);
    }
  });

  it("is what it is everywhere when he talks to somebody or plays on a mat", () => {
    for (const mode of ["dialog", "minigame"] as const) expect(clearWindow(mode, { width: 1280, height: 720 }, 40, 1)).toBe(clearWindow(mode, { width: 1280, height: 720 }, 40));
    expect(CAMERA.distance).toBeLessThan(FIELD_WORLD.cameraRange!.start);
  });
});

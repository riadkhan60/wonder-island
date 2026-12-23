import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { viewAngle } from "@/game/config/player";
import type { Point3 } from "@/game/world/types";
import { newShot } from "../peaks/shots";
import { boxOf, shotInto, type Room } from "./rooms";

const SCREENS = [1280 / 720, 844 / 390, 640 / 360, 1, 390 / 664, 360 / 640];
const ROOMS: Room[] = [
  { left: -0.9, right: 0.9, bottom: -0.6, top: 0.3 },
  { left: -0.24, right: 0.8, bottom: -0.95, top: 0.95 },
  { left: 0.1, right: 0.9, bottom: 0.05, top: 0.9 },
];
const THINGS: Record<string, Point3[]> = {
  "a wide row": boxOf({ west: 10, east: 34, low: 4, high: 11, north: 34, south: 36 }),
  "a square on the ground": boxOf({ west: -5, east: 5, low: 0, high: 0.5, north: -5, south: 5 }),
  "something tall": boxOf({ west: -7, east: 7, low: 0, high: 15, north: -29, south: -25 }),
};

/** Where a point is on the screen, the middle at 0 and the edges at 1, and how far ahead of the camera. */
function onScreen(shot: ReturnType<typeof newShot>, aspect: number, points: readonly Point3[]) {
  const camera = new THREE.PerspectiveCamera(viewAngle(aspect), aspect, 0.1, 500);
  camera.position.set(shot.x, shot.y, shot.z);
  camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
  camera.updateMatrixWorld();
  return points.map((p) => {
    const at = new THREE.Vector3(p.x, p.y, p.z);
    const ahead = -at.clone().applyMatrix4(camera.matrixWorldInverse).z;
    at.project(camera);
    return { x: at.x, y: at.y, ahead };
  });
}

describe("the camera of a standing game", () => {
  it("shows everything in its room on the screen, as large as it can be there", () => {
    for (const aspect of SCREENS) {
      for (const room of ROOMS) {
        for (const [name, points] of Object.entries(THINGS)) {
          for (const pitch of [0.05, 0.5, 1.1]) {
            const seen = onScreen(shotInto(points, { pitch, room, nearest: 0 }, aspect, newShot()), aspect, points);
            const [xs, ys] = [seen.map((p) => p.x), seen.map((p) => p.y)];
            const words = `${name}, ${pitch}, ${aspect.toFixed(2)}`;
            expect(Math.min(...xs), words).toBeGreaterThan(room.left - 1e-3);
            expect(Math.max(...xs), words).toBeLessThan(room.right + 1e-3);
            expect(Math.min(...ys), words).toBeGreaterThan(room.bottom - 1e-3);
            expect(Math.max(...ys), words).toBeLessThan(room.top + 1e-3);
            expect(Math.min(...seen.map((p) => p.ahead)), words).toBeGreaterThan(0.5);
            const across = Math.max(...xs) - Math.min(...xs) > room.right - room.left - 2e-3;
            const upright = Math.max(...ys) - Math.min(...ys) > room.top - room.bottom - 2e-3;
            expect(across || upright, words).toBe(true);
          }
        }
      }
    }
  });

  it("looks due north and is always level", () => {
    const shot = shotInto(THINGS["a wide row"], { pitch: 0.4, room: ROOMS[1], nearest: 0 }, 1.6, newShot());
    expect(shot.lookX).toBeCloseTo(shot.x, 9);
    expect(shot.lookZ).toBeLessThan(shot.z);
    expect(Math.atan2(shot.y - shot.lookY, shot.z - shot.lookZ)).toBeCloseTo(0.4, 9);
  });

  it("comes no nearer than it may", () => {
    for (const aspect of SCREENS) {
      const points = THINGS["a square on the ground"];
      const seen = onScreen(shotInto(points, { pitch: 0.1, room: ROOMS[1], nearest: 40 }, aspect, newShot()), aspect, points);
      expect(Math.min(...seen.map((p) => p.ahead))).toBeCloseTo(40, 6);
      const middle = (Math.min(...seen.map((p) => p.x)) + Math.max(...seen.map((p) => p.x))) / 2;
      // What is left over is shared out on both sides.
      expect(middle).toBeCloseTo((ROOMS[1].left + ROOMS[1].right) / 2, 1);
    }
  });
});

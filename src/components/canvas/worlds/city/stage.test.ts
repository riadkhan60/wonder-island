import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { viewAngle } from "@/game/config/player";
import type { Point3 } from "@/game/world/types";
import { newShot } from "../peaks/shots";
import { stageOf, stageShot, type Look, type Stage } from "./stage";

/** Phones held both ways, a small and a big window, and a tablet held both ways. */
const SCREENS: readonly (readonly [width: number, height: number])[] = [[640, 360], [844, 390], [932, 430], [1280, 720], [1920, 1080], [1194, 834], [360, 640], [390, 844], [320, 568], [834, 1194]];
/** The four the game is always looked at in. */
const NORTH = Math.PI;

/** Where a point of the world is on the screen, as shares of the way from its middle to its edges. */
function seenAt(shot: ReturnType<typeof newShot>, width: number, height: number) {
  const camera = new THREE.PerspectiveCamera(viewAngle(width / height), width / height, 0.1, 500);
  camera.position.set(shot.x, shot.y, shot.z);
  camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
  camera.updateMatrixWorld();
  return (p: Point3) => new THREE.Vector3(p.x, p.y, p.z).project(camera);
}

const box = (halfX: number, halfY: number, halfZ: number): Point3[] => [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => ({ x: x * halfX, y: y * halfY, z: z * halfZ }))));
const inside = (p: Point3, s: Stage, room = 1e-6) => p.x >= s.left - room && p.x <= s.right + room && p.y <= s.top + room && p.y >= s.bottom - room;

describe("the part of the screen a game at a bench has", () => {
  it("is to the right of the words on a screen wider than it is tall, and under them on one held upright", () => {
    for (const [width, height] of SCREENS) {
      const stage = stageOf(width, height);
      const px = { left: ((stage.left + 1) / 2) * width, right: ((stage.right + 1) / 2) * width, top: ((1 - stage.top) / 2) * height, bottom: ((1 - stage.bottom) / 2) * height };
      const at = `${width} by ${height}`;
      // Clear of the edges, of the plate and the two buttons at the top, and of a row of buttons at the foot.
      expect(px.right, at).toBeCloseTo(width - 12, 6);
      expect(px.top, at).toBeGreaterThanOrEqual(60);
      expect(height - px.bottom, at).toBeGreaterThanOrEqual(84);
      if (width >= height) {
        // The words have a column wide enough to read, and never half of the screen.
        expect(px.left, at).toBeGreaterThanOrEqual(250);
        expect(px.left, at).toBeLessThan(width * 0.45);
      } else {
        expect(px.left, at).toBeCloseTo(12, 6);
        expect(px.top, at).toBeGreaterThan(230);
      }
      // What is left is a good part of the screen.
      expect(((px.right - px.left) * (px.bottom - px.top)) / (width * height), at).toBeGreaterThan(0.33);
    }
  });

  it("is less tall for a game with two rows of buttons on a phone held upright, and the same where they fit in one", () => {
    expect(stageOf(360, 640, 2).bottom).toBeGreaterThan(stageOf(360, 640, 1).bottom + 0.15);
    expect(stageOf(360, 640, 2).top).toBe(stageOf(360, 640, 1).top);
    for (const [width, height] of [[640, 360], [1280, 720]]) expect(stageOf(width, height, 2)).toEqual(stageOf(width, height, 1));
  });
});

/** How far before the lens a point is, along the way it looks. */
const ahead = (shot: Point3, look: Look) => (p: Point3) => (p.x - shot.x) * Math.sin(look.yaw) * Math.cos(look.pitch) - (p.y - shot.y) * Math.sin(look.pitch) + (p.z - shot.z) * Math.cos(look.yaw) * Math.cos(look.pitch);

describe("the view of a game at a bench", () => {
  const LOOKS: readonly Look[] = [{ yaw: NORTH, pitch: 0.05 }, { yaw: NORTH, pitch: 0.85 }, { yaw: NORTH / 2, pitch: 0.6 }, { yaw: 0.4, pitch: 1.2 }];
  const THINGS = [box(6.3, 0.8, 5.4), box(4.4, 2.4, 0.2), box(2, 5, 1)].map((points) => points.map((p) => ({ x: p.x + 30, y: p.y + 4, z: p.z - 20 })));

  it("has everything that is played with inside that part of the screen, whichever way it looks", () => {
    for (const [width, height] of SCREENS) {
      for (const points of THINGS) {
        for (const look of LOOKS) {
          const stage = stageOf(width, height);
          const seen = seenAt(stageShot(points, [], width / height, stage, look, newShot()), width, height);
          for (const p of points) expect(inside(seen(p), stage), `${width} by ${height}, ${JSON.stringify(look)}`).toBe(true);
        }
      }
    }
  });

  it("comes as near as it can, and has what is left over evenly on both sides", () => {
    for (const [width, height] of SCREENS) {
      for (const points of THINGS) {
        for (const look of LOOKS) {
          const stage = stageOf(width, height);
          const shot = stageShot(points, [], width / height, stage, look, newShot());
          const all = points.map(seenAt(shot, width, height));
          const at = `${width} by ${height}, ${JSON.stringify(look)}`;
          const room = { left: Math.min(...all.map((p) => p.x)) - stage.left, right: stage.right - Math.max(...all.map((p) => p.x)), top: stage.top - Math.max(...all.map((p) => p.y)), bottom: Math.min(...all.map((p) => p.y)) - stage.bottom };
          // It touches two edges across from each other, unless it is kept off from what is nearest.
          const near = Math.min(...points.map((p) => ahead(shot, look)(p)));
          if (near > 4.21) expect(Math.min(room.left + room.right, room.top + room.bottom), at).toBeLessThan(1e-6);
          expect(Math.abs(room.left - room.right), at).toBeLessThan(0.4);
          expect(Math.abs(room.top - room.bottom), at).toBeLessThan(0.4);
        }
      }
    }
  });

  it("never comes so near a small game that what is nearest begins to melt away before the lens", () => {
    const small = box(1.2, 0.6, 0.8);
    let kept = 0;
    for (const [width, height] of SCREENS) {
      const stage = stageOf(width, height);
      for (const look of LOOKS) {
        const shot = stageShot(small, [], width / height, stage, look, newShot());
        const far = small.map(ahead(shot, look));
        expect(Math.min(...far), `${width} by ${height}`).toBeGreaterThan(4.1);
        if (Math.min(...far) < 4.4) kept++;
        for (const p of small) expect(inside(seenAt(shot, width, height)(p), stage)).toBe(true);
      }
    }
    // It is that, and not the screen, that keeps it back on some of them.
    expect(kept).toBeGreaterThan(3);
  });

  it("goes further back for what only has to be somewhere on the screen, and no further than that takes", () => {
    const [width, height] = [844, 390];
    const stage = stageOf(width, height);
    const look = LOOKS[0];
    const board = THINGS[1];
    const high = { x: 32, y: 7.3, z: -20 };
    const far = { x: 32, y: 13, z: -20 };
    const near = stageShot(board, [], width / height, stage, look, newShot());
    const same = stageShot(board, [high], width / height, stage, look, newShot());
    const back = stageShot(board, [far], width / height, stage, look, newShot());
    expect(same.z).toBeCloseTo(near.z, 6);
    expect(back.z).toBeGreaterThan(near.z + 1);
    for (const [shot, also] of [[same, high], [back, far]] as const) {
      const p = seenAt(shot, width, height)(also);
      expect(Math.abs(p.x)).toBeLessThanOrEqual(0.97 + 1e-6);
      expect(Math.abs(p.y)).toBeLessThanOrEqual(0.97 + 1e-6);
      for (const corner of board) expect(inside(seenAt(shot, width, height)(corner), stage)).toBe(true);
    }
  });
});

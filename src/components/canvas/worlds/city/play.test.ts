import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { viewAngle } from "@/game/config/player";
import { dealGears, GEARS, gearsNow, GEAR_TEETH } from "@/game/logic/gearTrain";
import { YARD } from "@/game/logic/robotOrders";
import { NPCS } from "@/game/world/city/layout";
import { getScenery, TREE_SIZE } from "@/game/world/city/scenery";
import { GEAR_BOARD, ROBOT_YARD } from "@/game/world/city/sites";
import { BASE_HEIGHT, terrainHeight } from "@/game/world/city/terrain";
import type { Point3 } from "@/game/world/types";
import { hits } from "@/test/solids";
import { newCarry } from "../peaks/carry";
import { newShot } from "../peaks/shots";
import type { Solid } from "../../lib/solids";
import { cogReach } from "./cogs";
import { benchShot, benchSights, BENCHES, boardSpot, carryAtBench, pegAt, PRIZE_X, STAND, tileSpot } from "./play";
import { buildScenerySolids, buildSolids } from "./solids";
import { stageOf } from "./stage";

/** The four sizes the game is looked at in, and a tablet held both ways. */
const SCREENS: readonly (readonly [width: number, height: number])[] = [[1280, 720], [844, 390], [640, 360], [360, 640], [1194, 834], [834, 1194]];
const ROUNDS = [1, 2, 3] as const;

function eye(id: (typeof BENCHES)[number], round: number, width: number, height: number, running = false) {
  const shot = benchShot(id, round, width, height, newShot(), running);
  const camera = new THREE.PerspectiveCamera(viewAngle(width / height), width / height, 0.1, 500);
  camera.position.set(shot.x, shot.y, shot.z);
  camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
  camera.updateMatrixWorld();
  return { shot, seen: (p: Point3) => new THREE.Vector3(p.x, p.y, p.z).project(camera) };
}

describe("the robots' yard in the city", () => {
  it("has its tiles where they are painted, the first one at the back on the left", () => {
    const { x, z, tile, cols, rows } = ROBOT_YARD;
    expect([cols, rows]).toEqual([YARD.cols, YARD.rows]);
    const [first, last] = [tileSpot(0, 0), tileSpot(cols - 1, rows - 1)];
    expect(first.x).toBeCloseTo(x - (cols / 2 - 0.5) * tile);
    expect(first.z).toBeCloseTo(z - (rows / 2 - 0.5) * tile);
    expect(last.x).toBeCloseTo(x + (cols / 2 - 0.5) * tile);
    expect(last.z).toBeCloseTo(z + (rows / 2 - 0.5) * tile);
    // On the paint and not in it.
    expect(first.y).toBeGreaterThan(terrainHeight(first.x, first.z) + 0.03);
    expect(first.y).toBeLessThan(terrainHeight(first.x, first.z) + 0.08);
  });
});

describe("Gordon's board in the city", () => {
  it("has every gear of every train within its frame, whatever the child puts on", () => {
    const [half, high] = [GEAR_BOARD.width / 2, GEAR_BOARD.height];
    for (const round of ROUNDS) {
      for (let turn = 0; turn < 3; turn++) {
        for (let seed = 1; seed < 60; seed += 3) {
          const board = dealGears(round, seed * 977, turn);
          for (const teeth of board.open.length > 0 ? GEAR_TEETH[round] : [0]) {
            for (const gear of gearsNow({ board, gears: board.teeth.map((n) => n || teeth), gone: 0 })) {
              const { tip } = cogReach(gear.teeth, GEARS.per);
              expect(Math.abs(gear.x) + tip).toBeLessThan(half);
              expect(gear.y - tip).toBeGreaterThan(0);
              expect(gear.y + tip).toBeLessThan(high);
            }
          }
        }
      }
    }
  });

  it("puts what is so far across and up on it there, a little in front of its face", () => {
    const at = boardSpot(-4.2, 0);
    expect(at.x).toBeCloseTo(GEAR_BOARD.x - GEAR_BOARD.width / 2);
    expect(at.y).toBeCloseTo(BASE_HEIGHT + GEAR_BOARD.foot);
    expect(boardSpot(1, 2, 0.3).z).toBeCloseTo(GEAR_BOARD.z + 0.3);
    expect(at.z).toBeGreaterThan(GEAR_BOARD.z);
  });

  it("finds the peg nearest to a finger among those that are the child's, and none far from them all", () => {
    for (let seed = 1; seed < 40; seed++) {
      const board = dealGears(1, seed * 613, 2);
      for (const i of board.open) {
        const { x, y } = board.pegs[i];
        for (const [dx, dy] of [[0, 0], [0.2, 0.1], [-0.15, 0.2]]) expect(pegAt(board, boardSpot(x + dx, y + dy))).toBe(i);
      }
      expect(pegAt(board, boardSpot(-4.1, 0.05))).toBe(-1);
      // On the handle's own gear there is nothing to pick.
      const handle = board.pegs[0];
      expect([-1, 1]).toContain(pegAt(board, boardSpot(handle.x, handle.y)));
    }
  });
});

describe("Milo at the games of the city's benches", () => {
  const solids = [...buildSolids(), ...buildScenerySolids()];

  it("stands on the ground beside each, clear of what is solid and of every friend, and looks towards it", () => {
    for (const id of BENCHES) {
      const milo = carryAtBench(id, newCarry());
      expect(milo.pose).toBe("stand");
      expect(milo.y).toBeCloseTo(terrainHeight(milo.x, milo.z), 6);
      for (const solid of solids) expect(hits(solid, milo.x, milo.z, 0.5), `${id} and ${solid.of}`).toBe(false);
      for (const npc of NPCS) expect(Math.hypot(milo.x - npc.x, milo.z - npc.z), `${id} and ${npc.id}`).toBeGreaterThan(1.8);
      const sights = benchSights(id, 1).played;
      const middle = { x: sights.reduce((sum, p) => sum + p.x / sights.length, 0), z: sights.reduce((sum, p) => sum + p.z / sights.length, 0) };
      const [dx, dz] = [middle.x - milo.x, middle.z - milo.z];
      const along = (Math.sin(STAND[id].yaw) * dx + Math.cos(STAND[id].yaw) * dz) / Math.hypot(dx, dz);
      expect(along, id).toBeGreaterThan(0.6);
    }
  });

  it("looks from nearer at the short trains that the second round begins with, and still sees them whole", () => {
    const { played } = benchSights("gearing", 2, false, 0);
    const [left, right] = [Math.min(...played.map((p) => p.x)), Math.max(...played.map((p) => p.x))];
    const [low, high] = [Math.min(...played.map((p) => p.y)), Math.max(...played.map((p) => p.y))];
    for (let seed = 1; seed < 300; seed++) {
      const board = dealGears(2, seed * 37, 0, seed % 4);
      for (const gear of gearsNow({ board, gears: board.teeth, gone: 0 })) {
        const at = boardSpot(gear.x, gear.y);
        const { tip } = cogReach(gear.teeth, GEARS.per);
        expect(at.x - tip).toBeGreaterThan(left);
        expect(at.x + tip).toBeLessThan(right);
        expect(at.y - tip).toBeGreaterThan(low);
        expect(at.y + tip).toBeLessThan(high);
      }
    }
    for (const [width, height] of SCREENS) {
      const far = (turn: number) => {
        const shot = benchShot("gearing", 2, width, height, newShot(), false, turn);
        return Math.hypot(shot.x - shot.lookX, shot.y - shot.lookY, shot.z - shot.lookZ);
      };
      expect(far(1) / far(0), `${width} by ${height}`).toBeGreaterThan(1.2);
      expect(far(2)).toBeCloseTo(far(1), 5);
    }
  });

  it("is watched with all that is played with inside the game's part of the screen", () => {
    for (const id of BENCHES) {
      for (const round of ROUNDS) {
        for (const [width, height] of SCREENS) {
          const { seen } = eye(id, round, width, height);
          const stage = stageOf(width, height, 2);
          const at = `${id} ${round} on ${width} by ${height}`;
          const { played, also } = benchSights(id, round);
          for (const p of played.map(seen)) {
            expect(p.x, at).toBeGreaterThan(stage.left - 0.01);
            expect(p.x, at).toBeLessThan(stage.right + 0.01);
            expect(p.y, at).toBeGreaterThan(stage.bottom - 0.01);
            expect(p.y, at).toBeLessThan(stage.top + 0.01);
          }
          for (const p of also.map(seen)) expect(Math.max(Math.abs(p.x), Math.abs(p.y)), at).toBeLessThan(0.98);
        }
      }
    }
  });

  it("shows what the first trains set going beside the plate and the Pause button, or, held upright, over the board while the train runs", () => {
    const [low, high] = [boardSpot(PRIZE_X - 0.5, GEAR_BOARD.height + 0.3), boardSpot(PRIZE_X + 0.5, GEAR_BOARD.height + 1.3)];
    for (const [width, height] of SCREENS) {
      const running = width < height;
      const { seen } = eye("gearing", 1, width, height, running);
      const [a, b] = [low, high].map(seen).map((p) => [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height]);
      const at = `${width} by ${height}`;
      if (running) {
        expect(b[1], at).toBeGreaterThan((1 - stageOf(width, height, 2).top) * (height / 2) - 1);
        continue;
      }
      // The plate is in the middle of the top, and no wider than this with its name and its rounds in one row.
      expect(a[0], at).toBeGreaterThan(width / 2 + (height < 500 ? 150 : 190));
      expect(b[0], at).toBeLessThan(width - 76);
      expect(b[1], at).toBeGreaterThan(0);
    }
  });

  it("is watched from near enough that nothing on the smallest phones is a speck", () => {
    for (const [width, height] of SCREENS) {
      const yard = eye("coding", 1, width, height);
      const across = (a: Point3, b: Point3, by: typeof yard) => Math.hypot((by.seen(a).x - by.seen(b).x) * width, (by.seen(a).y - by.seen(b).y) * height) / 2;
      // A tile in the middle of the yard, and the back row, which is the furthest away.
      expect(across(tileSpot(3, 3), tileSpot(4, 3), yard), `${width} by ${height}`).toBeGreaterThan(36);
      expect(across(tileSpot(3, 0), tileSpot(4, 0), yard), `${width} by ${height}`).toBeGreaterThan(28);
      const board = eye("gearing", 1, width, height);
      const smallest = GEAR_TEETH[1][0] * GEARS.per;
      expect(across(boardSpot(-smallest, 2), boardSpot(smallest, 2), board), `${width} by ${height}`).toBeGreaterThan(29);
    }
  });

  it("has nothing between the camera and what is played with, and the camera itself is in the open", () => {
    const trees: Solid[] = getScenery().trees.map((tree, i) => ({ shape: "drum", of: `tree ${i}`, x: tree.x, y: tree.y + (TREE_SIZE[tree.kind].height * tree.scale) / 2, z: tree.z, radius: TREE_SIZE[tree.kind].reach * tree.scale, half: (TREE_SIZE[tree.kind].height * tree.scale) / 2 }));
    const friends: Solid[] = NPCS.map((npc) => ({ shape: "drum", of: npc.id, x: npc.x, y: npc.y + 1.2, z: npc.z, radius: 0.9, half: 1.2 }));
    const own = { coding: ["tock", "tick", "crate"], gearing: ["gear-board", "gear-works"] } as Record<string, string[]>;
    // What is in the way, by name: asked once at the end, for there are a great many lines to look along.
    const met = new Set<string>();
    for (const id of BENCHES) {
      const others = [...solids, ...trees, ...friends].filter((solid) => !own[id].includes(solid.of));
      for (const round of ROUNDS) {
        for (const [width, height] of SCREENS) {
          const { shot } = eye(id, round, width, height);
          const at = `${id} ${round} on ${width} by ${height}`;
          expect(shot.y, at).toBeGreaterThan(terrainHeight(shot.x, shot.z) + 1.2);
          for (const solid of [...solids, ...trees, ...friends]) if (Math.abs(shot.y - solid.y) < solid.half + 0.6 && hits(solid, shot.x, shot.z, 0.6)) met.add(`${at}: the camera in ${solid.of}`);
          for (const p of benchSights(id, round).played) {
            for (let t = 0.03; t < 0.97; t += 0.03) {
              const [x, y, z] = [shot.x + (p.x - shot.x) * t, shot.y + (p.y - shot.y) * t, shot.z + (p.z - shot.z) * t];
              for (const solid of others) if (Math.abs(y - solid.y) < solid.half + 0.1 && hits(solid, x, z, 0.1)) met.add(`${at}: ${solid.of} in the way`);
            }
          }
        }
      }
    }
    expect([...met]).toEqual([]);
  }, 30_000);
});

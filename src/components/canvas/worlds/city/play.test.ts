import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { viewAngle } from "@/game/config/player";
import { BEAMS, beamsNow, dealBeams, startBeams } from "@/game/logic/beamCourt";
import { dealSparks, WIRE_EDGES, WIRE_NODES } from "@/game/logic/brightSparks";
import { dealGears, GEARS, gearsNow, GEAR_TEETH } from "@/game/logic/gearTrain";
import { YARD } from "@/game/logic/robotOrders";
import { SORTING, startSorting, type SortSeen } from "@/game/logic/sortMachine";
import { NPCS } from "@/game/world/city/layout";
import { getScenery, TREE_SIZE } from "@/game/world/city/scenery";
import { BEAM_COURT, COURT_REST, GEAR_BOARD, ROBOT_YARD, SORT_BELT, SPARK_BOARD, SWITCH_SITE } from "@/game/world/city/sites";
import { BASE_HEIGHT, terrainHeight } from "@/game/world/city/terrain";
import type { Point3 } from "@/game/world/types";
import { corners } from "@/test/models";
import { hits } from "@/test/solids";
import { newCarry } from "../peaks/carry";
import { newShot } from "../peaks/shots";
import type { Solid } from "../../lib/solids";
import { cogReach } from "./cogs";
import { benchShot, benchSights, BENCHES, BOX_PLACES, boardSpot, carryAtBench, courtSpot, gapAt, mirrorAt, pegAt, PRIZE_X, ROWS, SORTER, sorterAt, sorterSpot, sparkSpot, STAND, SWITCH, thingSpot, tileSpot, TOY_SIZE, wireMiddle } from "./play";
import { buildScenerySolids, buildSolids } from "./solids";
import { buildGapPatch, buildLamp, LEVER_ARM } from "./sparkPieces";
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
      // On the first gear is the handle, which is turned there; but a finger between it and a peg of the child's means the peg.
      const handle = board.pegs[0];
      expect([0, 1]).toContain(pegAt(board, boardSpot(handle.x, handle.y)));
      if (board.open.includes(1)) {
        const part = 0.7 / Math.hypot(handle.x - board.pegs[1].x, handle.y - board.pegs[1].y);
        expect(pegAt(board, boardSpot(board.pegs[1].x + (handle.x - board.pegs[1].x) * part, board.pegs[1].y + (handle.y - board.pegs[1].y) * part))).toBe(1);
      }
    }
  });

  it("has the handle to be turned in every round, right where it is", () => {
    for (const round of ROUNDS) {
      let far = 0;
      for (let seed = 1; seed < 60; seed++) {
        const board = dealGears(round, seed * 613, seed % 3);
        const { x, y } = board.pegs[0];
        // The knob goes round as far out as this: somewhere on its way it is no nearer to any peg of the child's.
        const taps = Array.from({ length: 12 }, (_, i) => pegAt(board, boardSpot(x + Math.cos((i * Math.PI) / 6) * 0.35, y + Math.sin((i * Math.PI) / 6) * 0.35)));
        expect(taps.filter((tap) => tap === 0).length, `round ${round}, seed ${seed}`).toBeGreaterThanOrEqual(6);
        far = Math.max(far, taps.filter((tap) => tap === 0).length);
      }
      expect(far).toBeGreaterThan(6);
    }
  });
});

describe("Greta's board in the city", () => {
  const far = (points: readonly THREE.Vector3[]) => Math.max(...points.map((p) => Math.hypot(p.x, p.y)));

  it("has all its knots, places and lamps within its frame, even with their rays", () => {
    const [half, high] = [SPARK_BOARD.width / 2, SPARK_BOARD.height];
    const [patch, lamp] = [far(corners(buildGapPatch())), far(corners(buildLamp("lamp", true)))];
    for (const round of ROUNDS) {
      for (let seed = 1; seed < 90; seed += 2) {
        const board = dealSparks(round, seed * 811, seed % 3);
        for (const [edge, room] of [...board.places.map((e) => [e, patch] as const), ...board.lamps.map(({ edge: e }) => [e, lamp] as const)]) {
          const { x, y } = wireMiddle(edge);
          expect(Math.abs(x) + room).toBeLessThan(half);
          expect(y - room).toBeGreaterThan(0);
          expect(y + room).toBeLessThan(high);
        }
      }
    }
  });

  it("has a stretch of wire in the middle of its two knots, a little in front of the board's face", () => {
    WIRE_EDGES.forEach(([a, b], edge) => {
      const { x, y, up } = wireMiddle(edge);
      expect(x).toBeCloseTo((WIRE_NODES[a].x + WIRE_NODES[b].x) / 2, 6);
      expect(y).toBeCloseTo((WIRE_NODES[a].y + WIRE_NODES[b].y) / 2, 6);
      expect(up).toBe(WIRE_NODES[a].x === WIRE_NODES[b].x);
    });
    const at = sparkSpot(-3.2, 0, 0.2);
    expect([at.x, at.y, at.z]).toEqual([expect.closeTo(SPARK_BOARD.x - 3.2, 6), expect.closeTo(BASE_HEIGHT + SPARK_BOARD.foot, 6), expect.closeTo(SPARK_BOARD.z + 0.2, 6)]);
  });

  it("finds the place nearest to a finger, and none far from them all", () => {
    for (const round of ROUNDS) {
      for (let seed = 1; seed < 40; seed++) {
        const board = dealSparks(round, seed * 613, seed % 3);
        board.places.forEach((edge, i) => {
          const { x, y } = wireMiddle(edge);
          for (const [dx, dy] of [[0, 0], [0.3, 0.1], [-0.2, 0.3], [0.1, -0.35]]) expect(gapAt(board, sparkSpot(x + dx, y + dy))).toBe(i);
        });
        // On the battery there is nothing to put on or off.
        expect(gapAt(board, sparkSpot(0, 0.1))).toBe(-1);
        // The big switch beside the board comes after the last place, wherever its lever stands; and the pictures over it are only to be looked at.
        for (const turn of [-SWITCH.swing, 0, SWITCH.swing]) {
          expect(gapAt(board, sparkSpot(SWITCH.x + Math.sin(turn) * LEVER_ARM, SWITCH.y + Math.cos(turn) * LEVER_ARM))).toBe(board.places.length);
        }
        for (const goal of SWITCH.goals) expect(gapAt(board, sparkSpot(SWITCH.x, goal))).toBe(-1);
      }
    }
  });

  it("has the big switch on a leaf of its own at its right, with room for the lever to go over", () => {
    expect(SWITCH.x).toBeCloseTo(SWITCH_SITE.x - SPARK_BOARD.x, 6);
    expect(SWITCH.x - SWITCH_SITE.width / 2).toBeGreaterThanOrEqual(SPARK_BOARD.width / 2 + 0.27);
    const knob = 0.17;
    for (const turn of [-SWITCH.swing, SWITCH.swing]) {
      const [x, y] = [Math.sin(turn) * LEVER_ARM, Math.cos(turn) * LEVER_ARM];
      expect(Math.abs(x) + knob).toBeLessThan(SWITCH_SITE.width / 2 + 0.16);
      expect(SWITCH.y + y - knob).toBeGreaterThan(0);
    }
    // It goes over far enough to be seen from across the square.
    expect(2 * Math.sin(SWITCH.swing) * LEVER_ARM).toBeGreaterThan(0.9);
    // Nothing that says what is to light is behind it.
    for (const goal of SWITCH.goals) expect(goal - SWITCH.goal).toBeGreaterThan(SWITCH.y + LEVER_ARM + knob);
    expect(SWITCH.goals[0] - SWITCH.goals[1]).toBeGreaterThan(SWITCH.goal * 2);
    expect(SWITCH.goals[0] + SWITCH.goal).toBeLessThan(SPARK_BOARD.height);
  });
});

describe("Iris's court in the city", () => {
  it("has its floor where it is painted, with the back of it in the north", () => {
    const { x, z, halfX, halfZ } = BEAM_COURT;
    const corner = courtSpot(-halfX, -halfZ);
    expect([corner.x, corner.z]).toEqual([expect.closeTo(x - halfX, 6), expect.closeTo(z - halfZ, 6)]);
    expect(corner.y).toBeGreaterThan(terrainHeight(x, z) + 0.03);
    expect(corner.y).toBeLessThan(terrainHeight(x, z) + 0.08);
    expect(courtSpot(1, 2, 0.6).y).toBeCloseTo(corner.y + 0.6, 6);
  });

  it("finds the mirror nearest to a finger, and none far from them all", () => {
    for (const round of ROUNDS) {
      for (let seed = 1; seed < 60; seed++) {
        const board = dealBeams(round, seed * 613, seed % 3);
        board.mirrors.forEach(({ x, z }, i) => {
          for (const [dx, dz] of [[0, 0], [0.9, 0.3], [-0.8, 0.6], [0.2, -1.1]]) expect(mirrorAt(board, courtSpot(x + dx, z + dz))).toBe(i);
        });
        const far = [[-9.5, -7], [9.5, -7], [-9.5, 7], [9.5, 7], [0, 0]].filter(([x, z]) => board.mirrors.every((m) => Math.hypot(m.x - x, m.z - z) > 2));
        expect(far.length).toBeGreaterThan(0);
        for (const [x, z] of far) expect(mirrorAt(board, courtSpot(x, z))).toBe(-1);
      }
    }
  });

  it("is lit while nobody plays: the light goes by a clear glass and a mirror to two flowers, and leaves the way to the tower free", () => {
    const { lantern, mirrors, flowers, hedges } = COURT_REST;
    const state = startBeams(1, 1, 0);
    const rays = beamsNow({ ...state, board: { ...state.board, lantern, mirrors, flowers, hedges }, angles: mirrors.map((m) => m.angle) });
    expect(rays.filter((ray) => ray.ends.kind === "flower").map((ray) => ray.ends.at).sort()).toEqual([0, 1]);
    expect(rays.every((ray) => ray.ends.kind !== "edge")).toBe(true);
    expect(mirrors.map((m) => m.glass).sort()).toEqual([false, true]);
    for (const { x, z, r } of [{ ...lantern, r: BEAMS.lantern }, ...mirrors.map((m) => ({ ...m, r: BEAMS.mirror / 2 + 0.06 })), ...flowers.map((f) => ({ ...f, r: BEAMS.flower })), ...hedges.map((h) => ({ ...h, r: h.radius }))]) {
      expect(Math.abs(x) + r).toBeLessThanOrEqual(BEAM_COURT.halfX);
      expect(Math.abs(z) + r).toBeLessThanOrEqual(BEAM_COURT.halfZ);
      expect(Math.abs(x) - r).toBeGreaterThan(2);
    }
    // Nor does any of the light cross it.
    for (const ray of rays) expect(Math.max(ray.x0, ray.x1)).toBeLessThan(-2);
  });
});

describe("Pascal's machine in the city", () => {
  const at = (seen: SortSeen, place = 0) => thingSpot(seen, place);
  const belt = (place: number) => at({ on: "belt", at: place, yes: false });
  const tray = (place: number, yes: boolean) => at({ on: "tray", at: place, yes });

  it("has the gate at the west end of the belt, and the things that wait to the east of it, side by side", () => {
    expect([belt(0).x, belt(0).z]).toEqual([expect.closeTo(SORT_BELT.gate, 6), expect.closeTo(SORT_BELT.z, 6)]);
    expect(belt(0).y).toBeCloseTo(BASE_HEIGHT + SORT_BELT.height, 6);
    expect(belt(1).x - belt(0).x).toBeGreaterThan(TOY_SIZE.big + 0.15);
    expect(belt(2.5).x).toBeCloseTo(SORT_BELT.gate + 2.5 * SORTER.belt.apart, 6);
    expect(belt(2.5).y).toBeCloseTo(belt(0).y, 6);
  });

  it("has the box with the rule on it behind the gate at the left and the other at the right, each with a place for all that it is ever given", () => {
    expect(BOX_PLACES).toBeGreaterThanOrEqual(SORTING.tray);
    for (const yes of [true, false]) {
      const places = Array.from({ length: BOX_PLACES }, (_, i) => tray(i, yes));
      places.forEach((p, i) => {
        expect(p.x < SORT_BELT.gate).toBe(yes);
        expect(p.z).toBeLessThan(SORT_BELT.z - SORTER.belt.half);
        // As far as the biggest of them reaches it is in its box, and clear of every other.
        expect(Math.abs(p.x - SORT_BELT.gate) - TOY_SIZE.big / 2).toBeGreaterThan(SORTER.box.out - SORTER.box.half);
        expect(Math.abs(p.x - SORT_BELT.gate) + TOY_SIZE.big / 2).toBeLessThan(SORTER.box.out + SORTER.box.half);
        for (const other of places.slice(i + 1)) expect(Math.max(Math.abs(other.x - p.x), Math.abs(other.z - p.z))).toBeGreaterThan(TOY_SIZE.big);
      });
      // Whatever comes later need not climb over what is there already: the back is filled first, and the far side before the near one.
      expect(places[0].z).toBeLessThan(places[places.length - 1].z);
    }
  });

  it("sends a thing on a way without a jump, from the gate to its place, and as far as the edge of a box where it does not belong", () => {
    for (const yes of [true, false]) {
      for (let place = 0; place < BOX_PLACES; place++) {
        const way = (t: number) => ({ ...at({ on: "way", at: t, yes }, place) });
        const [start, end] = [way(0), way(1)];
        const goal = tray(place, yes);
        for (const key of ["x", "y", "z"] as const) {
          expect(start[key]).toBeCloseTo(belt(0)[key], 5);
          expect(end[key]).toBeCloseTo(goal[key], 5);
        }
        let last = start;
        for (let t = 0.01; t <= 1; t += 0.01) {
          const now = way(t);
          expect(Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z)).toBeLessThan(0.14);
          // Never lower than where it comes from, and always towards its own side.
          expect(now.y).toBeGreaterThan(start.y - 1e-6);
          expect((now.x - SORT_BELT.gate) * (yes ? -1 : 1)).toBeGreaterThan(-1e-6);
          // Clear of the thing that waits next, unless it is higher than that.
          if (Math.abs(now.x - belt(1).x) < TOY_SIZE.big * 0.9 && Math.abs(now.z - belt(1).z) < TOY_SIZE.big * 0.9) expect(Math.max(now.y - belt(1).y, Math.abs(now.z - belt(1).z)), `${t}`).toBeGreaterThan(0.3);
          last = now;
        }
        const turned = way(SORTING.reach);
        expect(turned.z).toBeLessThan(SORT_BELT.z - 0.4);
        expect(turned.z).toBeGreaterThan(sorterSpot(0, 0, SORTER.box.rows[0].back).z);
      }
    }
  });

  it("finds what a finger on it means: a box or its sign, in the third round the lever, and nothing where the others wait", () => {
    const [first, third] = [startSorting(1, 5, 0), startSorting(3, 5, 0)];
    // Fingers land on an upright sheet of air in front of the boxes, along the line from the camera to what is meant.
    const shot = benchShot("sifting", 1, 640, 360, newShot());
    const finger = (p: Point3) => {
      const t = (sorterSpot(0, 0, SORTER.tap).z - shot.z) / (p.z - shot.z);
      return { x: shot.x + (p.x - shot.x) * t, y: shot.y + (p.y - shot.y) * t, z: shot.z + (p.z - shot.z) * t };
    };
    const up = (p: Point3, by: number) => ({ ...p, y: p.y + by });
    for (let i = 0; i < BOX_PLACES; i++) {
      for (const high of [0.05, 0.35, 0.65]) {
        expect(sorterAt(first, finger(up(tray(i, true), high))), `left ${i} ${high}`).toBe(0);
        expect(sorterAt(first, finger(up(tray(i, false), high))), `right ${i} ${high}`).toBe(1);
        expect(sorterAt(third, finger(up(tray(i, true), high)))).toBe(-1);
        expect(sorterAt(third, finger(up(tray(i, false), high)))).toBe(-1);
      }
    }
    const { sign, lever } = SORTER;
    for (const [out, high] of [[0, 0], [-0.7, 0.3], [0.6, -0.35]]) expect(sorterAt(first, finger(sorterSpot(-sign.out + out, sign.up + high, sign.back)))).toBe(0);
    const knob = finger(sorterSpot(-lever.out - Math.sin(lever.swing) * lever.long, lever.up + Math.cos(lever.swing) * lever.long, 0));
    expect(sorterAt(third, knob)).toBe(2);
    expect(sorterAt(third, finger(sorterSpot(-lever.out, lever.up - 0.2, -0.3)))).toBe(2);
    expect(sorterAt(first, knob)).toBe(-1);
    for (const place of [0, 1, 1.6]) for (const state of [first, third]) expect(sorterAt(state, finger(up(belt(place), 0.25))), `belt ${place}`).toBe(-1);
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
          const stage = stageOf(width, height, ROWS[id]);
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
      // A place on Greta's board, and a thing lying in it.
      const wires = eye("wiring", 1, width, height);
      expect(across(sparkSpot(-0.5, 2), sparkSpot(0.5, 2), wires), `${width} by ${height}`).toBeGreaterThan(38);
      // Round a mirror in Iris's court there is at least so much that is only its own, at the back of the court as well; and it is no speck itself.
      const court = eye("beaming", 1, width, height);
      expect(across(courtSpot(-1.35, -6), courtSpot(1.35, -6), court), `${width} by ${height}`).toBeGreaterThan(37);
      expect(across(courtSpot(-1.1, -6), courtSpot(1.1, -6), court), `${width} by ${height}`).toBeGreaterThan(30);
      // From high enough that a square of its floor is seen nearly as deep as it is wide.
      expect(across(courtSpot(0, -1.1), courtSpot(0, 1.1), court) / across(courtSpot(-1.1, 0), courtSpot(1.1, 0), court), `${width} by ${height}`).toBeGreaterThan(0.8);
      // The thing at Pascal's gate, a big one and a small one, and a small one at the very back of a box.
      const belt = eye("sifting", 1, width, height);
      const wide = (p: Point3, size: number) => across({ ...p, x: p.x - size / 2 }, { ...p, x: p.x + size / 2 }, belt);
      const gate = thingSpot({ on: "belt", at: 0, yes: false }, 0);
      expect(wide(gate, TOY_SIZE.big), `${width} by ${height}`).toBeGreaterThan(50);
      expect(wide(gate, TOY_SIZE.small), `${width} by ${height}`).toBeGreaterThan(29);
      const back = thingSpot({ on: "tray", at: 0, yes: true }, 0);
      expect(wide(back, TOY_SIZE.small), `${width} by ${height}`).toBeGreaterThan(24);
      // Wherever they stand, a big one looks bigger than a small one.
      expect(wide(back, TOY_SIZE.big), `${width} by ${height}`).toBeGreaterThan(wide(gate, TOY_SIZE.small) * 1.15);
    }
  });

  it("has nothing between the camera and what is played with, and the camera itself is in the open", () => {
    const trees: Solid[] = getScenery().trees.map((tree, i) => ({ shape: "drum", of: `tree ${i}`, x: tree.x, y: tree.y + (TREE_SIZE[tree.kind].height * tree.scale) / 2, z: tree.z, radius: TREE_SIZE[tree.kind].reach * tree.scale, half: (TREE_SIZE[tree.kind].height * tree.scale) / 2 }));
    const friends: Solid[] = NPCS.map((npc) => ({ shape: "drum", of: npc.id, x: npc.x, y: npc.y + 1.2, z: npc.z, radius: 0.9, half: 1.2 }));
    const own = { coding: ["tock", "tick", "crate"], gearing: ["gear-board", "gear-works"], wiring: ["spark-board"], beaming: ["lantern", "mirror", "turntable", "tub", "flower", "hedge"], sifting: ["sorter"] } as Record<string, string[]>;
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

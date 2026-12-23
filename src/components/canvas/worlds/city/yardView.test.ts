import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { viewAngle } from "@/game/config/player";
import { angleDelta } from "@/game/core/math";
import { startCity } from "@/game/logic/cityGames";
import { ORDERS, ordersHint, pressOrders, robotsNow, startOrders, tickOrders, YARD, type OrderCard, type OrdersState } from "@/game/logic/robotOrders";
import { ROBOT_REST, ROBOT_YARD } from "@/game/world/city/sites";
import { terrainHeight } from "@/game/world/city/terrain";
import { hits } from "@/test/solids";
import { byKeys, playCity } from "@/test/cityGames";
import { facesOf } from "@/test/models";
import { newShot } from "../peaks/shots";
import { benchShot, ROBOT_ROOM, tileSpot, YARD_FLOOR } from "./play";
import { LIFT } from "./roads";
import { ROBOT } from "./robots";
import { buildSolids } from "./solids";
import { ASIDE, drawYard, newYardView, YARD_PIECES, type YardPiece, type YardView } from "./yardView";

interface Drawn {
  piece: YardPiece;
  at: THREE.Vector3;
  /** The way its front looks, seen from above. */
  ahead: THREE.Vector3;
  matrix: THREE.Matrix4;
}

/** What is to be seen of the yard at a moment. */
function seen(state: OrdersState | null, view: YardView = newYardView(), dt = 0, time = 0, still = false): Drawn[] {
  const all: Drawn[] = [];
  drawYard(
    (piece, matrix) => {
      const copy = matrix.clone();
      all.push({ piece, matrix: copy, at: new THREE.Vector3().setFromMatrixPosition(copy), ahead: new THREE.Vector3(0, 0, 1).transformDirection(copy) });
    },
    state,
    view,
    dt,
    time,
    still,
  );
  return all;
}

const of = (all: readonly Drawn[], ...pieces: YardPiece[]) => all.filter((one) => pieces.includes(one.piece));
const tileOf = (p: THREE.Vector3) => [(p.x - tileSpot(0, 0).x) / ROBOT_YARD.tile, (p.z - tileSpot(0, 0).z) / ROBOT_YARD.tile] as const;
const cellOf = (p: THREE.Vector3) => Math.round(tileOf(p)[1]) * YARD.cols + Math.round(tileOf(p)[0]);
const DT = 1 / 60;

/** Sends off a row of cards and tells of every frame of it. */
function run(start: OrdersState, row: readonly OrderCard[], each: (state: OrdersState, drawn: Drawn[]) => void, seconds = 30, view = newYardView()) {
  let state = pressOrders({ ...start, row }, "go").state;
  seen(start, view, DT);
  for (let t = start.time + DT; t < start.time + seconds && state.phase !== "play"; t += DT) {
    state = tickOrders(state, t).state;
    each(state, seen(state, view, DT, t));
    if (state.phase === "rest" && !state.good) break;
  }
  return { state, view };
}

describe("the robots' yard as it is drawn", () => {
  it("never needs more pieces than there are", () => {
    for (const round of [1, 2, 3]) {
      for (let seed = 1; seed < 40; seed++) {
        let game = startCity("coding", round, seed * 331, 0);
        for (let turn = 0; turn < ORDERS.turns; turn++) {
          const state = game.state as OrdersState;
          const all = seen(state, { ...newYardView(), fence: 1 });
          for (const [piece, { most }] of Object.entries(YARD_PIECES)) expect(of(all, piece as YardPiece).length, `${piece} in round ${round}`).toBeLessThanOrEqual(most);
          if (seed < 6) game = playCity(game, 40, (now) => (now.id === "coding" && now.state.right > turn ? {} : byKeys(now))).game;
          else break;
        }
      }
    }
  });

  it("has every crate, every mat and every robot where the rules have them, and looking the way they say", () => {
    for (const round of [1, 2, 3]) {
      for (let seed = 1; seed < 60; seed += 3) {
        const state = startOrders(round, seed * 77, 0);
        const all = seen(state);
        expect(of(all, "crate").map((one) => cellOf(one.at)).sort()).toEqual([...state.board.crates].sort());
        const robots = robotsNow(state);
        state.board.robots.forEach((robot, i) => {
          const [mat] = of(all, robot.id === "tock" ? "matTock" : "matTick");
          expect(cellOf(mat.at)).toBe(robot.home);
          const [body] = of(all, robot.id);
          const [col, row] = tileOf(body.at);
          expect(col).toBeCloseTo(robots[i].x, 5);
          expect(row).toBeCloseTo(robots[i].z, 5);
          // Way 0 is north, away from the child, and 1 is east, to their right.
          const way = robot.start.way;
          expect(body.ahead.x).toBeCloseTo([0, 1, 0, -1][way], 5);
          expect(body.ahead.z).toBeCloseTo([-1, 0, 1, 0][way], 5);
          // The arrow on the floor lies before it, the same way.
          const [arrow] = of(all, robot.id === "tock" ? "arrowTock" : "arrowTick");
          expect(arrow.ahead.distanceTo(body.ahead)).toBeLessThan(1e-6);
          expect(arrow.at.distanceTo(body.at)).toBeLessThan(0.05);
        });
        // Everything lies on the yard's floor or stands on it.
        for (const one of of(all, "crate", "matTock", "matTick", "tock", "arrowTock")) expect(Math.abs(one.at.y - YARD_FLOOR), one.piece).toBeLessThan(0.06);
      }
    }
  });

  it("shows the way home of the second round tile by tile, in three parts as long as each other", () => {
    for (let seed = 1; seed < 40; seed++) {
      const state = startOrders(2, seed * 191, 0);
      const { trail } = state.board;
      const all = seen(state);
      const parts = (["step1", "step2", "step3"] as const).map((piece) => of(all, piece).map((one) => cellOf(one.at)));
      const each = (trail.length - 1) / 3;
      expect(Number.isInteger(each)).toBe(true);
      // The very last tile is the mat's, which has a sign of its own.
      expect(parts.flat()).toEqual(trail.slice(1, -1));
      expect(parts.map((part) => part.length)).toEqual([each, each, each - 1]);
      const bands = (["way1", "way2", "way3"] as const).map((piece) => of(all, piece));
      expect(bands.map((part) => part.length)).toEqual([each, each, each]);
      bands.flat().forEach((band, i) => {
        const [from, to] = [trail[i], trail[i + 1]].map((cell) => tileSpot(cell % YARD.cols, Math.floor(cell / YARD.cols)));
        expect(band.at.x).toBeCloseTo((from.x + to.x) / 2, 5);
        expect(band.at.z).toBeCloseTo((from.z + to.z) / 2, 5);
        // It is modelled north to south, and lies along the way.
        const along = new THREE.Vector3(to.x - from.x, 0, to.z - from.z).normalize();
        expect(Math.abs(band.ahead.dot(along))).toBeCloseTo(1, 5);
      });
    }
    expect(of(seen(startOrders(1, 5, 0)), "way1", "step1")).toHaveLength(0);
  });

  it("has its mats, its way home and its arrows far enough over the painted floor to be seen from the camera of every screen", () => {
    // The floor's paint is drawn as if it lay nearer than it does by what its depth changes from one dot of the screen to the next (`roadMaterial`):
    // most at the back of the yard, on the smallest screen. What lies lower than that over it is lost in it.
    const floor = terrainHeight(ROBOT_YARD.x, ROBOT_YARD.z) + LIFT.stone;
    let need = 0;
    for (const [width, height] of [[640, 360], [360, 640], [844, 390], [1280, 720]]) {
      const shot = benchShot("coding", 1, width, height, newShot());
      const ahead = new THREE.Vector3(shot.lookX - shot.x, shot.lookY - shot.y, shot.lookZ - shot.z).normalize();
      const up = new THREE.Vector3(0, 1, 0).addScaledVector(ahead, -ahead.y).normalize();
      const dot = (2 * Math.tan(THREE.MathUtils.degToRad(viewAngle(width / height)) / 2)) / height;
      const edge = tileSpot(0, -0.5);
      const away = new THREE.Vector3(shot.x, edge.y - shot.y, edge.z - shot.z).setX(0);
      const [deep, high] = [away.dot(ahead), away.dot(up)];
      const down = -(ahead.y + (up.y * high) / deep);
      need = Math.max(need, ((shot.y - floor) * up.y * dot) / down);
    }
    expect(need).toBeGreaterThan(0.02);
    for (const piece of ["matTock", "matTick", "arrowTock", "arrowTick", "step1", "step2", "step3", "way1", "way2", "way3"] as const) {
      const lying = facesOf(YARD_PIECES[piece].build()).filter((face) => face.looks.y > 0.9);
      expect(lying.length).toBeGreaterThan(0);
      for (const { middle } of lying) expect(YARD_FLOOR + middle.y - floor, piece).toBeGreaterThan(need * 1.05);
    }
  });

  it("holds up the card that is being done over the head of each robot that does it, and nothing else", () => {
    const signs = ["forward", "left", "right", "until"] as const;
    for (const round of [1, 3]) {
      const start = startOrders(round, 4242, 0);
      expect(of(seen(start), ...signs)).toHaveLength(0);
      const row: OrderCard[] = round === 1 ? ["forward", "left", "forward", "right"] : ["until", "left", "forward", "right"];
      const shown = new Set<string>();
      run(start, row, (state, all) => {
        const doing = state.phase === "run" && state.at >= 0 ? robotsNow(state).filter((robot) => robot.move !== null && robot.move !== "wait") : [];
        const held = of(all, ...signs);
        expect(held).toHaveLength(doing.length);
        for (const one of held) {
          expect(one.piece).toBe(state.row[state.steps[state.at].card]);
          shown.add(one.piece);
          const robot = of(all, "tock", "tick").reduce((a, b) => (Math.hypot(b.at.x - one.at.x, b.at.z - one.at.z) < Math.hypot(a.at.x - one.at.x, a.at.z - one.at.z) ? b : a));
          expect(Math.hypot(robot.at.x - one.at.x, robot.at.z - one.at.z)).toBeLessThan(0.3);
          // Over its head, within the room the view has for it, and turned up to the child.
          expect(one.at.y).toBeGreaterThan(YARD_FLOOR + 1.9);
          expect(one.at.y).toBeLessThan(YARD_FLOOR + ROBOT_ROOM);
          expect(one.ahead.z).toBeGreaterThan(0.6);
          expect(one.ahead.y).toBeGreaterThan(0.3);
        }
      });
      expect([...shown].sort()).toEqual([...new Set(row)].sort());
    }
  });

  it("turns wheels and key while a robot runs, and only then", () => {
    const start = startOrders(1, 4242, 0);
    const turnOf = (all: readonly Drawn[], piece: YardPiece, index: number) => new THREE.Vector3(0, 1, 0).transformDirection(of(all, piece)[index].matrix);
    const view = newYardView();
    const [before, after] = [seen(start, view, DT, 0), seen(start, view, DT, DT)];
    for (const piece of ["wheel", "key"] as const) expect(turnOf(before, piece, 0).distanceTo(turnOf(after, piece, 0))).toBeLessThan(1e-6);
    let last: Drawn[] | null = null;
    let rolled = 0;
    let travelled = 0;
    run(start, ["forward"], (state, all) => {
      if (last && state.phase === "run" && state.at === 0) {
        rolled += turnOf(last, "wheel", 0).angleTo(turnOf(all, "wheel", 0));
        travelled += of(all, "tock")[0].at.distanceTo(of(last, "tock")[0].at);
        expect(turnOf(last, "key", 0).angleTo(turnOf(all, "key", 0))).toBeGreaterThan(0.005);
      }
      last = all;
    });
    // A wheel rolls as far round as it goes on: it does not slide.
    expect(travelled).toBeGreaterThan(1);
    expect(rolled * ROBOT.wheel).toBeCloseTo(travelled, 1);
  });

  it("rolls its two wheels against each other to turn on the spot", () => {
    for (const card of ["left", "right"] as const) {
      const view = newYardView();
      let was: [number, number] | null = null;
      let turned = 0;
      run(startOrders(1, 4242, 0), [card], (state) => {
        const now: [number, number] = [...view.robots.tock.wheels];
        if (was && state.phase === "run" && state.at === 0) {
          // The first of them is on its right, at its -x.
          const [right, left] = [now[0] - was[0], now[1] - was[1]];
          expect(left).toBeCloseTo(-right, 6);
          turned += left - right;
        }
        was = now;
      }, 30, view);
      // The left one rolls on when it turns right, and back when it turns left.
      expect(turned * (card === "right" ? 1 : -1), card).toBeGreaterThan(2);
    }
  });

  it("takes a robot back to its start in one hop through the air, and never in a jerk", () => {
    const start = startOrders(1, 4242, 0);
    // Cards that do not come out, whatever the yard.
    const row = (["right", "forward", "forward", "left", "forward"] as OrderCard[]).filter((_, i) => i < ORDERS.slots[0][0]);
    const { state, view } = run(start, row, () => {});
    const from = of(seen(state, view, 0), "tock")[0].at;
    let now = state;
    let last = from;
    let highest = 0;
    let steps = 0;
    for (let t = state.time + DT; t < state.time + 5; t += DT) {
      now = tickOrders(now, t).state;
      const body = of(seen(now, view, DT, t), "tock")[0];
      const jump = body.at.distanceTo(last);
      expect(jump).toBeLessThan(0.42);
      if (jump > 0.01) steps++;
      highest = Math.max(highest, body.at.y - YARD_FLOOR);
      last = body.at;
    }
    expect(now.phase).toBe("play");
    const to = tileSpot(now.board.robots[0].start.col, now.board.robots[0].start.row);
    expect(Math.hypot(from.x - to.x, from.z - to.z)).toBeGreaterThan(1);
    expect(Math.hypot(last.x - to.x, last.z - to.z)).toBeLessThan(1e-6);
    expect(last.y).toBeCloseTo(YARD_FLOOR, 6);
    expect(highest).toBeGreaterThan(0.4);
    expect(steps).toBeGreaterThan(20);
  });

  it("lets a robot that is home dance on its mat, but not where a child wants things calm", () => {
    let game = startCity("coding", 1, 4242, 0);
    game = playCity(game, 40, byKeys).game;
    const homeState = { ...(game.state as OrdersState), phase: "rest" as const, good: true };
    const turns = (still: boolean) => Array.from({ length: 40 }, (_, i) => of(seen(homeState, newYardView(), 0, i / 20, still), "tock")[0].ahead);
    expect(Math.max(...turns(false).map((way) => way.distanceTo(turns(false)[0])))).toBeGreaterThan(0.1);
    expect(Math.max(...turns(true).map((way) => way.distanceTo(turns(true)[0])))).toBeLessThan(1e-9);
  });

  it("has the fence come up when a game begins and go down after it", () => {
    const view = newYardView();
    expect(of(seen(null, view, DT), "fence")).toHaveLength(0);
    const start = startOrders(1, 3, 0);
    const heights = Array.from({ length: 90 }, () => of(seen(start, view, DT), "fence")[0]?.at.y ?? -9);
    for (let i = 1; i < heights.length; i++) expect(heights[i]).toBeGreaterThanOrEqual(heights[i - 1]);
    expect(heights[89]).toBeCloseTo(YARD_FLOOR, 2);
    expect(heights[5]).toBeLessThan(YARD_FLOOR - 0.1);
    for (let i = 0; i < 90; i++) seen(null, view, DT);
    expect(of(seen(null, view, DT), "fence")).toHaveLength(0);
  });
});

describe("Tock and Tick when nobody plays with them", () => {
  it("stand on their mats looking at whoever comes, with something solid in each", () => {
    const all = seen(null);
    const solids = buildSolids();
    for (const [id, mat] of [["tock", "matTock"], ["tick", "matTick"]] as const) {
      const [robot] = of(all, id);
      expect(robot.ahead.z).toBeCloseTo(1, 6);
      expect(of(all, mat)[0].at.distanceTo(robot.at)).toBeLessThan(0.05);
      expect(solids.some((solid) => solid.of === id && hits(solid, robot.at.x, robot.at.z, 0))).toBe(true);
      expect(cellOf(robot.at)).toBe(ROBOT_REST[id].row * YARD.cols + ROBOT_REST[id].col);
    }
    for (const crate of of(all, "crate")) expect(solids.some((solid) => solid.of === "crate" && hits(solid, crate.at.x, crate.at.z, 0))).toBe(true);
    expect(solids.filter((solid) => solid.of === "crate")).toHaveLength(of(all, "crate").length);
    expect(of(all, "arrowTock", "arrowTick", "fence", "forward", "left", "right", "until")).toHaveLength(0);
  });

  it("have the one who is not in the game look on from beside the yard, clear of everything", () => {
    for (const round of [1, 2]) {
      const all = seen(startOrders(round, 9, 0));
      const [tick] = of(all, "tick");
      expect(tileOf(tick.at)[0]).toBeCloseTo(ASIDE.x, 5);
      expect(tileOf(tick.at)[0]).toBeGreaterThan(YARD.cols - 0.5 + 0.4);
      // It looks towards the yard.
      expect(angleDelta(Math.atan2(tick.ahead.x, tick.ahead.z), -Math.PI / 2)).toBeCloseTo(0, 5);
      for (const solid of buildSolids()) if (solid.of !== "tick") expect(hits(solid, tick.at.x, tick.at.z, 0.7), solid.of).toBe(false);
      expect(of(all, "matTick")).toHaveLength(0);
    }
    expect(of(seen(startOrders(3, 9, 0)), "matTick")).toHaveLength(1);
    expect(ordersHint(startOrders(3, 9, 0)).kind).toBe("lay");
  });
});

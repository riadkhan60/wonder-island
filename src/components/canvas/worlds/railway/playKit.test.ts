import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { viewAngle } from "@/game/config/player";
import { startActivity } from "@/game/logic/activities";
import { WHISTLE_BOARDS } from "@/game/logic/loopRace";
import { YARD } from "@/game/logic/tenYard";
import type { ShotRuntime } from "@/game/state/runtime";
import { getScenery } from "@/game/world/railway/scenery";
import { NUMBER_LINE, OPEN_VIEWS, PLATFORM } from "@/game/world/railway/sites";
import { numberX, trackDistance } from "@/game/world/railway/tracks";
import { BASE_HEIGHT, outsideRect } from "@/game/world/railway/terrain";
import { newShot } from "../peaks/shots";
import {
  arrowPlaces,
  boardPlace,
  closedPlace,
  COMING,
  coupledBacks,
  crowdPlace,
  GOING,
  HALT_BOARDS,
  lineShot,
  newTrains,
  nextPoints,
  parcelSpot,
  standingShot,
  stepTrains,
  STOPS,
  trainLength,
  trainPast,
  trainSpot,
  yardTruck,
} from "./playKit";
import { YARD_LINES } from "./rails";
import { COACH, ENGINE_SIZE, GOODS } from "./train";

/** Where a point of the world is on the screen, from −1 to 1 across and up. */
function onScreen(shot: ShotRuntime, aspect: number, x: number, y: number, z: number): THREE.Vector3 {
  const camera = new THREE.PerspectiveCamera(viewAngle(aspect), aspect, 0.1, 500);
  camera.position.set(shot.x, shot.y, shot.z);
  camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
  camera.updateMatrixWorld();
  return new THREE.Vector3(x, y, z).project(camera);
}
const SCREENS = [1280 / 720, 800 / 360, 360 / 640, 768 / 1024];
const game = <T,>(id: "coupling" | "shunting" | "chiming" | "routing", change: Partial<T> = {}) => {
  const made = startActivity(id, 1, 7, 0);
  return { ...made, state: { ...made.state, ...change } } as typeof made;
};

describe("trains at the platform", () => {
  it("couples the little trucks behind the engine and the coaches behind them, end to end", () => {
    const pulls = coupledBacks(2, 3);
    expect(pulls.map((one) => one.kind)).toEqual(["truck", "truck", "truck", "coach", "coach"]);
    for (let i = 1; i < pulls.length; i++) expect(pulls[i].back).toBeGreaterThan(pulls[i - 1].back + 1);
    expect(trainLength(2, 3)).toBeCloseTo(pulls[4].back + COACH.pitch / 2);
  });

  it("rolls in, stands still, and pulls out until it has gone", () => {
    const train = { id: "marigold" as const, time: 0, pulls: [] };
    expect(trainPast(train, false).past).toBe(-COMING.far);
    expect(trainPast({ ...train, time: COMING.time }, false)).toEqual({ past: -0, speed: 0 });
    expect(trainPast({ ...train, time: GOING.gone }, true).past).toBeGreaterThan(45);
  });

  it("takes turns between the two engines, with one leaving as the next comes in", () => {
    const memory = newTrains();
    stepTrains(memory, true, 0, 0, 0.1, true);
    expect(memory.here).toMatchObject({ id: "marigold", time: COMING.time });
    stepTrains(memory, true, 1, 2, 0.1);
    expect(memory.here!.pulls).toHaveLength(3);
    stepTrains(memory, false, 1, 2, 0.1);
    expect(memory.here).toBeNull();
    expect(memory.going!.pulls).toHaveLength(3);
    stepTrains(memory, true, 0, 0, 0.1);
    expect(memory.here).toMatchObject({ id: "bluebell", time: 0 });
    for (let t = 0; t < GOING.gone + 0.2; t += 0.1) stepTrains(memory, true, 0, 0, 0.1);
    expect(memory.going).toBeNull();
  });

  it("rolls a new coach up to the train rather than putting it there at once", () => {
    const memory = newTrains();
    stepTrains(memory, true, 0, 0, 0.1, true);
    stepTrains(memory, true, 1, 0, 1 / 60);
    const [{ back: home }] = coupledBacks(1, 0);
    expect(memory.here!.pulls[0].back).toBeGreaterThan(home + 1.5);
    for (let i = 0; i < 60; i++) stepTrains(memory, true, 1, 0, 1 / 60);
    expect(memory.here!.pulls[0].back).toBeCloseTo(home, 1);
  });

  it("stands the longest train there is on the straight, by the platform", () => {
    const tail = trainSpot(STOPS.coupling, 0, trainLength(9, 9));
    expect(tail.z).toBeCloseTo(38, 0);
  });
});

describe("the friends waiting", () => {
  it.each([[99, 0], [89, 10], [10, 89], [61, 38], [43, 24], [1, 0]])("stand on the platform in tens, %i and %i of them, and nobody inside another", (waiting, aboard) => {
    const all = [...Array.from({ length: waiting }, (_, i) => crowdPlace(i, waiting, "clock")), ...Array.from({ length: aboard }, (_, i) => crowdPlace(i, aboard, "crossing"))];
    all.forEach((p, i) => {
      expect(p.x).toBeGreaterThan(PLATFORM.west + 0.2);
      expect(p.x).toBeLessThan(PLATFORM.east - 0.2);
      expect(p.z).toBeGreaterThan(PLATFORM.north);
      expect(p.z).toBeLessThan(PLATFORM.south);
      for (let j = 0; j < i; j++) expect(Math.hypot(all[j].x - p.x, all[j].z - p.z)).toBeGreaterThan(0.5);
    });
  });
});

describe("the goods yard", () => {
  const state = (at: number, played: number) => ({ phase: "out" as const, played, since: 0, at });
  it("rolls the truck picked out to the one on the front track, and leaves the others at home", () => {
    for (let siding = 0; siding < YARD.sidings; siding++) {
      const home = yardTruck({ ...state(siding, 0), phase: "choose" }, siding);
      expect(home.x).toBeCloseTo(YARD_LINES.sidings[siding], 1);
      const there = yardTruck(state(siding, YARD.roll + 0.1), siding);
      expect(Math.abs(there.z - YARD_LINES.front.z)).toBeLessThan(0.2);
      expect(YARD_LINES.goalX - there.x).toBeCloseTo(GOODS.pitch, 1);
      const other = (siding + 1) % YARD.sidings;
      expect(yardTruck(state(siding, YARD.roll), other)).toEqual(yardTruck(state(other, 0), other));
    }
  });
});

describe("the branch line", () => {
  it("lays an arrow a little past every set of points, clear of each other", () => {
    const places = arrowPlaces({ arrows: [-1, 0], shut: null });
    expect(places).toHaveLength(2);
    expect(Math.hypot(places[0].x - places[1].x, places[0].z - places[1].z)).toBeGreaterThan(4);
    for (const at of places) expect(trackDistance(at.x, at.z)).toBeLessThan(0.1);
  });

  it("rings the points where the next arrow goes, until the plan has come to a halt", () => {
    expect(nextPoints({ arrows: [], shut: null })).toMatchObject({ x: 20, z: 20 });
    expect(nextPoints({ arrows: [-1], shut: null })).toMatchObject({ x: 4, z: 4 });
  });

  it("keeps the parcel's truck behind its engine, on the rails, all the way", () => {
    for (let run = 0; run < 90; run += 3) {
      const state = { arrows: [-1, 0, 0] as const, shut: null, run };
      const engine = parcelSpot(state);
      const truck = parcelSpot(state, ENGINE_SIZE.back + 1);
      expect(trackDistance(engine.x, engine.z)).toBeLessThan(0.1);
      expect(Math.hypot(engine.x - truck.x, engine.z - truck.z)).toBeLessThan(ENGINE_SIZE.back + 1.1);
      expect(Math.hypot(engine.x - truck.x, engine.z - truck.z)).toBeGreaterThan(2);
    }
  });

  it("stands the trestle on the line that is closed", () => {
    expect(closedPlace(null)).toBeNull();
    const at = closedPlace("fork>left")!;
    expect(trackDistance(at.x, at.z)).toBeLessThan(0.1);
  });
});

describe("the boards beside the loop", () => {
  it("stand between the two lines, out of every engine's way", () => {
    for (const board of WHISTLE_BOARDS) {
      const at = boardPlace(board.at);
      expect(trackDistance(at.x, at.z)).toBeGreaterThan(ENGINE_SIZE.half + 0.65);
    }
  });
});

describe("the cameras", () => {
  it.each(SCREENS)("keep the longest train and everybody waiting in view, on a screen %f as wide as it is high", (aspect) => {
    const trains = newTrains();
    stepTrains(trains, true, 9, 9, 0.1, true);
    const shot = standingShot(game("coupling", { waiting: 99, coaches: 9, trucks: 9 }), trains, aspect, newShot());
    for (const [x, z] of [[STOPS.coupling + ENGINE_SIZE.front, 38], [STOPS.coupling - trainLength(9, 9), 38], [PLATFORM.west + 1, 33]]) {
      const p = onScreen(shot, aspect, x, 2, z);
      expect(Math.abs(p.x)).toBeLessThan(1);
      expect(p.y).toBeLessThan(0.74);
      expect(p.y).toBeGreaterThan(-0.6);
    }
  });

  it.each(SCREENS)("keep the yard in view, on a screen %f as wide as it is high", (aspect) => {
    const shot = standingShot(game("shunting"), newTrains(), aspect, newShot());
    for (const [x, z] of [[YARD_LINES.sidings[0], YARD_LINES.standZ], [YARD_LINES.goalX, YARD_LINES.front.z]]) {
      const p = onScreen(shot, aspect, x, 2, z);
      expect(Math.abs(p.x)).toBeLessThan(0.98);
      expect(Math.abs(p.y)).toBeLessThan(0.74);
    }
    // The sum hangs at the top right of a wide screen, clear of the last truck.
    if (aspect > 1) expect(onScreen(shot, aspect, YARD_LINES.sidings[YARD_LINES.sidings.length - 1] + 0.9, 1.4, YARD_LINES.standZ).x).toBeLessThan(0.4);
  });

  it.each(SCREENS)("keep every halt and the train in view, on a screen %f as wide as it is high", (aspect) => {
    const shot = standingShot(game("routing"), newTrains(), aspect, newShot());
    const train = parcelSpot({ arrows: [], shut: null, run: 0 });
    for (const [x, y, z] of [...HALT_BOARDS.map((board) => [board.x, 5, board.z]), [train.x, 2, train.z]]) {
      const p = onScreen(shot, aspect, x, y, z);
      expect(Math.abs(p.x)).toBeLessThan(1);
      expect(Math.abs(p.y)).toBeLessThan(0.74);
    }
    // No halt's number is behind the plate at the top or, on a wide screen, the parcel's card in the left quarter.
    for (const board of HALT_BOARDS) {
      const p = onScreen(shot, aspect, board.x, 5.3, board.z);
      expect(p.y).toBeLessThan(aspect > 1 ? 0.54 : 0.34);
      if (aspect > 1) expect(p.x).toBeGreaterThan(-0.48);
    }
    // And the train is seen as it waits, over the buttons.
    if (aspect > 1) expect(onScreen(shot, aspect, train.x, 0, train.z).y).toBeGreaterThan(-0.4);
  });

  it.each(SCREENS)("reads the numbers from left to right as the engine goes up them, on a screen %f as wide as it is high", (aspect) => {
    const x = numberX(50);
    const shot = lineShot(x, 0, aspect, newShot());
    const p = (n: number) => onScreen(shot, aspect, numberX(n), 1.6, -44).x;
    // On a wide screen the engine keeps to the left third, so that a number is long seen before it comes to the pedals at the right.
    if (aspect > 1) {
      expect(p(50)).toBeLessThan(-0.25);
      expect(p(50)).toBeGreaterThan(-0.45);
    } else expect(p(50)).toBeCloseTo(0, 1);
    // Every sign is wholly over the brake, and the engine under the card.
    if (aspect > 1) {
      expect(onScreen(shot, aspect, x, BASE_HEIGHT, NUMBER_LINE.z + 2.4).y).toBeGreaterThan(-0.35);
      expect(onScreen(shot, aspect, x, BASE_HEIGHT + 2.4, NUMBER_LINE.z).y).toBeLessThan(0.3);
    }
    expect(p(55)).toBeGreaterThan(p(45));
    // The next number up is always in sight, so that there is something to brake for.
    expect(p(57)).toBeLessThan(1);
  });
});

describe("open grass where the cameras stand", () => {
  it("has no tree, bush or boulder on it", () => {
    const { trees, bushes, rocks } = getScenery();
    for (const thing of [...trees, ...bushes, ...rocks.filter((rock) => rock.solid)]) {
      for (const view of OPEN_VIEWS) expect(outsideRect(view, thing.x, thing.z)).toBeGreaterThan(0.3);
    }
  });
});

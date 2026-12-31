import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { viewAngle } from "@/game/config/player";
import { createRng } from "@/game/core/rng";
import type { AnyPress } from "@/game/logic/activities";
import { spotOf, SPOTS, wheelTurn, type WheelState } from "@/game/logic/bigWheel";
import { carAt, COASTER, tooTall, trackAt, type CoasterState } from "@/game/logic/coasterHills";
import { isFairActivity, pressFair, startFair, tapFair, tickFairActivity } from "@/game/logic/fairActivities";
import { hoopHelp, HOOPS, PEGS, type HoopState } from "@/game/logic/hoopToss";
import { ballAt, GREEN, SIDES, type GolfState } from "@/game/logic/lanternGolf";
import { hasRoom, WHOLE, tileSquares } from "@/game/logic/stageShapes";
import { freeParts, FROM_TRAY, handLying, pressStage, stageHelp, touchOn, type StageState } from "@/game/logic/stageTiles";
import { IDLE } from "@/game/logic/kart";
import type { ShotRuntime } from "@/game/state/runtime";
import { COASTER_LEGS, GEMS, HOOP_STALL, LANTERN_STRINGS, NPCS, STANDING, STARS, supportHeight, WHEEL, WINDMILL } from "@/game/world/funfair/layout";
import { getScenery } from "@/game/world/funfair/scenery";
import { COASTER_SITE, GOLF_SITE, STAGE_SITE } from "@/game/world/funfair/sites";
import type { Point3 } from "@/game/world/types";
import { apart, lightness } from "@/test/colours";
import { fairMove } from "@/test/fairGames";
import { miloBody, STANDING as UPRIGHT } from "@/test/miloBody";
import { corners, triangles } from "@/test/models";
import { ARMS_UP } from "../../characters/miloRide";
import { newCarry } from "../peaks/carry";
import { newShot } from "../peaks/shots";
import { joined, stood } from "./kit";
import { buildHoopTent, buildWheelStand, buildWindmill, FELT, FLOOR } from "./landmarks";
import { stringAt } from "./lanterns";
import { PAINT } from "./palette";
import { BADGE, CAR_SEAT, HOOP, mostOf, NUMBER_RADIUS, PEG, pieceOf, SQUARE, TILE_HIGH } from "./pieces";
import { aboard, BOARDS, carryAtFair, fairShot, fairThings, isFairGame, lookOf, restingThings, rideShot, seatHop, sightOf, standAt, TAPS, trackX, wheelRiders, type FairGame, type FairGameId, type Thing } from "./play";
import { screenOf, type Screen } from "./rooms";
import type { Room } from "./rooms";
import { CABIN, cabinAt } from "./turning";

const IDS: readonly FairGameId[] = ["coasting", "putting", "tossing", "wheeling", "tiling"];
const PRESSES: readonly AnyPress[] = ["left", "right", "up", "down", "go", "turn", "next"];
const still = { ...IDLE, milo: { x: 0, z: 0 } };

/** A round of a game from its first moment to its end, a tenth of a second at a time; one move in four is any old one, unless it is played well. */
function* played(id: FairGameId, round: number, seed: number, well = false): Generator<FairGame> {
  const rng = createRng(seed * 31 + round);
  let game = startFair(id, round, seed, 0);
  let rest = 0;
  for (let t = 0.1; t < 400; t += 0.1) {
    game = tickFairActivity(game, t, still).game;
    if (!isFairGame(game)) return;
    yield game;
    if (game.state.phase === "done") return;
    rest += 0.1;
    if (rest < 0.7) continue;
    rest = 0;
    if (!well && rng() < 0.25) game = rng() < 0.6 ? pressFair(game, PRESSES[Math.floor(rng() * PRESSES.length)]).game : tapFair(game, Math.floor(rng() * 6) + (rng() < 0.3 ? FROM_TRAY : 0)).game;
    else {
      const move = fairMove(game);
      if (move) game = "tap" in move ? tapFair(game, move.tap).game : pressFair(game, move.press).game;
    }
  }
}
type StateOf<Id extends FairGameId> = Extract<FairGame, { id: Id }>["state"];
/** A round as it is when its first turn has just been asked. */
const first = <Id extends FairGameId>(id: Id, round: number, seed = 5): StateOf<Id> => played(id, round, seed).next().value.state as unknown as StateOf<Id>;
const things = (id: FairGameId, state: unknown, keys = true, screen: Screen = "wide"): Thing[] => fairThings({ id, state } as FairGame, { keys, screen });
/** How far a point is from the nearest face of a model. */
function awayFrom(geometry: THREE.BufferGeometry, point: THREE.Vector3): number {
  const points = corners(geometry.index ? geometry.toNonIndexed() : geometry);
  const [face, near] = [new THREE.Triangle(), new THREE.Vector3()];
  let away = Infinity;
  for (let i = 0; i < points.length; i += 3) away = Math.min(away, face.set(points[i], points[i + 1], points[i + 2]).closestPointToPoint(point, near).distanceTo(point));
  return away;
}
const named = (list: readonly Thing[], kind: string) => list.filter((thing) => thing.kind.startsWith(kind));

describe("what the fair's games are played with", () => {
  it("has a model for everything, room for all of it, and a name of its own for each, at every moment of every round", () => {
    const kinds = new Set<string>();
    for (const id of IDS) {
      for (const round of [1, 2, 3]) {
        for (const seed of [1, 2]) {
          let i = 0;
          for (const game of played(id, round, seed)) {
            // Every third tenth of a second is close enough to miss nothing.
            if (i++ % 3 > 0) continue;
            const list = fairThings(game, { keys: true });
            const counts = new Map<string, number>();
            for (const thing of list) {
              for (const value of [thing.x, thing.y, thing.z, thing.yaw ?? 0, thing.tip ?? 0, thing.lean ?? 0, thing.size ?? 1]) expect(Number.isFinite(value), `${id} ${thing.key}`).toBe(true);
              counts.set(thing.kind, (counts.get(thing.kind) ?? 0) + 1);
            }
            expect(new Set(list.map((thing) => thing.key)).size, `${id} ${round}`).toBe(list.length);
            for (const [kind, count] of counts) {
              kinds.add(kind);
              expect(count, `${id} ${round}: ${kind}`).toBeLessThanOrEqual(mostOf(kind as Thing["kind"]));
            }
            expect(named(list, "pointer").length).toBeLessThanOrEqual(1);
          }
          expect(i, `${id} ${round} was played`).toBeGreaterThan(40);
        }
      }
    }
    for (const kind of kinds) {
      const { solid, glow } = pieceOf(kind as Thing["kind"]);
      expect(solid ?? glow, kind).toBeTruthy();
    }
    expect(kinds.size).toBeGreaterThan(45);
  }, 60_000);
});

describe("the coaster", () => {
  const rail = (state: CoasterState, x: number) => COASTER_SITE.deck + trackAt(state.start, state.hills, Math.max(0, x - trackX(0)) / COASTER.pitch) * COASTER.step;

  it("stands every hill in its place, with its number on top of it, between the start and the station", () => {
    for (const round of [1, 2, 3]) {
      const state = first("coasting", round);
      const list = things("coasting", state);
      state.hills.forEach((height, i) => {
        const hill = named(list, "hill-").find((thing) => Math.abs(thing.x - trackX(i + 1)) < 0.01)!;
        expect(hill.kind).toBe(`hill-${height}`);
        const number = named(list, "number-").find((thing) => Math.abs(thing.x - hill.x) < 0.01)!;
        expect(number.kind).toBe(`number-${height}`);
        expect(number.y).toBeGreaterThan(rail(state, hill.x) + 1.4);
        expect(number.y).toBeLessThan(rail(state, hill.x) + 1.9);
      });
      expect(named(list, `start-${state.start}`)).toHaveLength(1);
      expect(named(list, "station")[0].x).toBeCloseTo(trackX(state.hills.length + 1), 5);
      expect(trackX(state.hills.length + 1) + 2).toBeLessThan(COASTER_SITE.to + 1.3);
      expect(named(list, "hill-")).toHaveLength(state.hills.length);
    }
  });

  it("runs the car on the rails, nose up a hill and nose down it", () => {
    let [up, down, runs] = [0, 0, 0];
    for (const game of played("coasting", 2, 3)) {
      if (game.id !== "coasting") continue;
      const { state } = game;
      const [car] = named(things("coasting", state), "car");
      const { car: run } = state;
      const at = run ? carAt(run.ride, state.played - run.since) : 0;
      const { x } = car;
      // It waits a little behind the brink of the start, and has caught up with the rules a little way down.
      if (at > 0.4) expect(x).toBeCloseTo(trackX(at), 5);
      else expect(Math.abs(x - trackX(at))).toBeLessThan(0.7);
      expect(Math.abs(car.y - rail(state, x) - 0.2)).toBeLessThan(0.06);
      if (!run) continue;
      runs++;
      expect(car.exact).toBe(true);
      const slope = rail(state, x + 0.05) - rail(state, x - 0.05);
      if (slope > 0.02) up++;
      if (slope < -0.02) down++;
      if (Math.abs(slope) > 0.02) expect(Math.sign(car.tip!)).toBe(-Math.sign(slope));
    }
    expect(Math.min(up, down)).toBeGreaterThan(8);
    expect(runs).toBeGreaterThan(50);
  });

  it("keeps the car level on top of the start until it is sent, clear of the gate behind it", () => {
    const [start, car] = [corners(pieceOf("start-8").solid!), corners(pieceOf("car").solid!)];
    const [waiting] = named(things("coasting", { ...first("coasting", 1), start: 8, car: null }), "car");
    expect(waiting.tip).toBeCloseTo(0, 5);
    // Every bit of the car is over the flat top: over the start's middle or behind it, and before its end.
    const top = start.filter((p) => p.y > 8 * COASTER.step - 0.05 && p.y < 8 * COASTER.step + 0.05).map((p) => p.x);
    const along = car.map((p) => waiting.x + p.z - trackX(0));
    expect(Math.min(...along)).toBeGreaterThan(Math.min(...top));
    const wheels = car.filter((p) => p.y < 0.03).map((p) => waiting.x + p.z - trackX(0));
    expect(Math.max(...wheels)).toBeLessThan(0.05);
    // Off it goes without a jump, forward all the way.
    let before = waiting;
    for (const game of played("coasting", 1, 2, true)) {
      if (game.id !== "coasting" || !game.state.car) continue;
      const [now] = named(things("coasting", game.state), "car");
      if (game.state.dealt.length > 1) break;
      expect(now.x).toBeGreaterThanOrEqual(before.x - 1e-6);
      expect(Math.hypot(now.x - before.x, now.y - before.y)).toBeLessThan(1.1);
      before = now;
    }
  });

  it("lifts a held hill out of the row, and lights only what is spoken of", () => {
    const state = { ...first("coasting", 1), hills: [3, 7, 2], start: 8, pick: 2 };
    const held = things("coasting", { ...state, held: true });
    const up = named(held, "hill-7")[0];
    const down = named(things("coasting", state), "hill-7")[0];
    expect(up.y).toBeGreaterThan(down.y + 0.3);
    expect(up.z).toBeGreaterThan(down.z + 1.2);
    const glows = (list: Thing[]) => list.filter((thing) => thing.halo).map((thing) => thing.kind);
    expect(glows(things("coasting", state))).toEqual([]);
    expect(named(things("coasting", state), "outline-")).toHaveLength(0);
    // Pick up the glowing hill: the 7 belongs first, and a golden line goes round it where it stands.
    const lift = things("coasting", { ...state, lit: true, pick: 0 });
    expect(glows(lift)).toEqual(["outline-7"]);
    const [round] = named(lift, "outline-");
    expect([round.x, round.y, round.z]).toEqual([down.x, down.y, down.z]);
    // Carry it to the glowing place: the first. The line is as high as the hill he holds, and in the row, where it belongs.
    const carry = things("coasting", { ...state, lit: true, held: true });
    expect(glows(carry)).toEqual(["outline-7"]);
    const [there] = named(carry, "outline-");
    expect([there.x, there.y, there.z]).toEqual([trackX(1), down.y, down.z]);
    expect(there.key).not.toBe(round.key);
  });

  it("points at what the arrow keys have picked out, and at nothing for a finger", () => {
    const state = { ...first("coasting", 1), pick: 2 };
    const [pointer] = named(things("coasting", state), "pointer");
    expect(pointer.x).toBeCloseTo(trackX(2), 5);
    expect(pointer.y).toBeGreaterThan(rail(state, trackX(2)) + 2.5);
    // Or at the car, which waits on top of the start.
    const car = things("coasting", { ...state, pick: 0 });
    expect(Math.abs(named(car, "pointer")[0].x - named(car, "car")[0].x)).toBeLessThan(0.4);
    expect(named(things("coasting", state, false), "pointer")).toHaveLength(0);
    // In the last round there is nothing to pick.
    expect(named(things("coasting", first("coasting", 3)), "pointer")).toHaveLength(0);
  });

  it("takes Milo along once the coaster is built, hopping in and sitting in the car, watched from beside it and never tipped", () => {
    const seen = { stood: 0, rode: 0 };
    const shot = newShot();
    let before: Point3 | null = null;
    for (const game of played("coasting", 1, 4, true)) {
      if (game.id !== "coasting") continue;
      const place = aboard(game.state);
      if (!place) {
        seen.stood += game.state.phase === "play" ? 1 : 0;
        expect(game.state.riding).toBe(false);
        continue;
      }
      const { car } = game.state;
      const [drawn] = named(things("coasting", game.state), "car");
      const after = game.state.played - car!.since;
      if (after > 1.2) {
        seen.rode++;
        expect(place.pose).toBe("sit");
        expect(Math.hypot(place.x - drawn.x, place.y - drawn.y, place.z - drawn.z)).toBeLessThan(0.7);
        expect(place.pitch).toBeCloseTo(drawn.tip!, 5);
      }
      // He never jumps from one place to another.
      if (before) expect(Math.hypot(place.x - before.x, place.y - before.y, place.z - before.z)).toBeLessThan(1.2);
      before = { ...place };
      rideShot(place, 16 / 9, shot);
      expect(shot.x).toBeCloseTo(shot.lookX, 5);
      expect(shot.z - place.z).toBeGreaterThan(8);
      expect(shot.y).toBeGreaterThan(place.y - 0.5);
    }
    expect(seen.rode).toBeGreaterThan(40);
    expect(seen.stood).toBeGreaterThan(40);
  });

  it("lets him hold on to the car, and throw his arms up only while it runs steeply down, without a jerk", () => {
    const carry = newCarry();
    const car = pieceOf("car").solid!;
    const [rides, pitches] = [{ held: 0, thrown: 0 }, [] as { pitch: number; paws: number[] }[]];
    let before: number[] | null = null;
    for (const game of played("coasting", 1, 3, true)) {
      if (game.id !== "coasting" || !game.state.riding) continue;
      const place = aboard(game.state);
      carryAtFair(game, carry);
      if (place?.pose !== "sit") continue;
      expect([carry.pose, carry.roll]).toEqual(["sit", 0]);
      expect([carry.x, carry.y, carry.z, carry.yaw, carry.pitch]).toEqual([place.x, place.y, place.z, place.yaw, place.pitch]);
      const paws = carry.grips.flat();
      if (before) for (const [i, value] of paws.entries()) expect(Math.abs(value - before[i])).toBeLessThan(0.45);
      before = [...paws];
      pitches.push({ pitch: place.pitch, paws });
    }
    for (let i = 4; i < pitches.length - 4; i++) {
      const about = pitches.slice(i - 4, i + 5).map(({ pitch }) => pitch);
      const grips = [pitches[i].paws.slice(0, 3), pitches[i].paws.slice(3)];
      if (Math.max(...about) < 0.1) {
        rides.held++;
        // On the rim of the car, to the left and to the right of him.
        for (const [i, side] of [-1, 1].entries()) {
          const [x, y, z] = grips[i];
          expect(Math.sign(x)).toBe(side);
          expect(awayFrom(car, new THREE.Vector3(x, y + CAR_SEAT.up, z - CAR_SEAT.back))).toBeLessThan(0.08);
        }
      } else if (pitches[i].pitch === Math.max(...about) && pitches[i].pitch > 0.6) {
        rides.thrown++;
        for (const i of [0, 1]) expect(grips[i][1]).toBeGreaterThan(ARMS_UP[i][1] * 0.7);
      }
    }
    expect(rides.held).toBeGreaterThan(10);
    expect(rides.thrown).toBeGreaterThan(1);
  });

  it("knows the place a finger is over, and none beside the track", () => {
    const state = first("coasting", 1);
    for (let i = 0; i <= 3; i++) expect(TAPS.coasting(state, { x: trackX(i) + 0.9, y: 7, z: 35 })).toBe(i);
    expect(TAPS.coasting(state, { x: trackX(4), y: 7, z: 35 })).toBe(-1);
    expect(TAPS.coasting(state, { x: trackX(0) - 4, y: 7, z: 35 })).toBe(-1);
  });
});

describe("the lantern golf", () => {
  const ground = supportHeight(GOLF_SITE.x, GOLF_SITE.z);
  const local = (thing: Point3) => ({ x: thing.x - GOLF_SITE.x, z: thing.z - GOLF_SITE.z });

  it("lays nothing level with the felt it lies on, nor with the boards of the stage: the two would fight over every dot of the screen", () => {
    const floors = { putting: supportHeight(GOLF_SITE.x, GOLF_SITE.z) + FELT, tiling: supportHeight(STAGE_SITE.x, STAGE_SITE.z) + FLOOR };
    const [face, up] = [new THREE.Triangle(), new THREE.Vector3()];
    const seen = new Set<string>();
    for (const id of ["putting", "tiling"] as const) {
      for (const round of [1, 2, 3]) {
        for (const game of played(id, round, 4)) {
          for (const thing of fairThings(game, { keys: true, screen: "wide" })) {
            const over = thing.y - floors[id];
            const name = `${thing.kind} ${over.toFixed(3)}`;
            // A ball that goes down its hole is on its way through.
            if (seen.has(name) || (thing.kind === "ball" && over < 0)) continue;
            seen.add(name);
            const { solid, glow } = pieceOf(thing.kind);
            for (const model of [solid, glow]) {
              const points = model ? corners(model.index ? model.toNonIndexed() : model) : [];
              for (let i = 0; i < points.length; i += 3) {
                if (face.set(points[i], points[i + 1], points[i + 2]).getNormal(up).y < 0.99) continue;
                const high = over + points[i].y * (thing.size ?? 1);
                expect(high > 0.007 || high < -0.03, `${name}: a face at ${high.toFixed(4)}`).toBe(true);
              }
            }
          }
        }
      }
    }
    expect(seen.size).toBeGreaterThan(15);
  });

  it("rolls the ball just where the rules have it, out of sight while it is in the mill, and into the hole", () => {
    for (const round of [1, 2, 3]) {
      let [rolled, hidden, sunk] = [0, 0, 0];
      for (const game of played("putting", round, 2)) {
        if (game.id !== "putting") continue;
        const { state } = game;
        const [ball] = named(things("putting", state), "ball");
        const { putt } = state;
        const at = putt ? ballAt(putt, state.played - putt.since) : { ...state.ball, inside: false };
        if (at.inside) {
          hidden++;
          expect(ball).toBeUndefined();
          continue;
        }
        expect(local(ball).x).toBeCloseTo(at.x, 5);
        expect(local(ball).z).toBeCloseTo(at.z, 5);
        if (!putt) {
          expect(ball.y).toBeCloseTo(ground + 0.045, 2);
          continue;
        }
        rolled++;
        expect(ball.exact).toBe(true);
        if (putt.result.type === "in" && state.played - putt.since > putt.total + 0.4) {
          sunk++;
          expect(ball.y).toBeLessThan(ground - 0.08);
        }
      }
      expect(rolled).toBeGreaterThan(30);
      expect(sunk).toBeGreaterThan(3);
      expect(hidden > 0).toBe(round === 3);
    }
  });

  it("points the arrow from the ball at the lamp that is aimed at, which stands bigger than the rest", () => {
    for (const round of [1, 2]) {
      const state = first("putting", round);
      for (let aim = 0; aim < state.lamps.length; aim++) {
        const list = things("putting", { ...state, aim });
        const lamps = named(list, "lamp");
        expect(lamps).toHaveLength(7);
        const biggest = [...lamps].sort((a, b) => b.size! - a.size!)[0];
        expect(biggest.size! / Math.min(...lamps.map((lamp) => lamp.size!))).toBeGreaterThan(1.25);
        const [ball] = named(list, "ball");
        const [arrow] = named(list, "aim");
        // Straight on from the arrow's tip there is the lamp.
        const far = Math.hypot(biggest.x - ball.x, biggest.z - ball.z);
        expect(Math.hypot(ball.x + Math.sin(arrow.yaw!) * far - biggest.x, ball.z + Math.cos(arrow.yaw!) * far - biggest.z)).toBeLessThan(0.3);
        expect(Math.hypot(local(biggest).x - state.lamps[aim].x, local(biggest).z - state.lamps[aim].z)).toBeLessThan(0.45);
        // They stand on the wall, off the green.
        for (const lamp of lamps) expect(Math.max(Math.abs(local(lamp).x), Math.abs(local(lamp).z))).toBeGreaterThan(GREEN.half);
      }
    }
  });

  it("sets the chute to the side it is aimed at, and turns it with the mill while the ball is inside", () => {
    const state = first("putting", 3);
    const ways: Record<(typeof SIDES)[number], [number, number]> = { far: [0, -1], right: [1, 0], near: [0, 1], left: [-1, 0] };
    SIDES.forEach((side, aim) => {
      const [chute] = named(things("putting", { ...state, aim }), "chute");
      expect(Math.sin(chute.yaw!)).toBeCloseTo(ways[side][0], 5);
      expect(Math.cos(chute.yaw!)).toBeCloseTo(ways[side][1], 5);
    });
    expect(named(things("putting", state), state.spin === 1 ? "spin-right" : "spin-left")).toHaveLength(1);
    let turned = 0;
    for (const game of played("putting", 3, 7)) {
      if (game.id !== "putting" || !game.state.putt) continue;
      const { putt, aim, spin, played: now } = game.state;
      const out = putt.marks.find((mark) => mark.type === "out")!.at;
      const [chute] = named(things("putting", game.state), "chute");
      if (now - putt.since < out + 0.05) continue;
      // To the right as seen from above is from the far side to the right, from there to the near one, and so on.
      const [x, z] = ways[SIDES[(aim + spin + 4) % 4]];
      expect(Math.sin(chute.yaw!)).toBeCloseTo(x, 4);
      expect(Math.cos(chute.yaw!)).toBeCloseTo(z, 4);
      // That is the side the ball rolls out at.
      const at = ballAt(putt, now - putt.since);
      if (!at.inside) expect(at.x * x + at.z * z).toBeGreaterThan(GREEN.mill - 0.01);
      turned++;
    }
    expect(turned).toBeGreaterThan(10);
  });

  it("shows the way the last ball took in dots, with none over the mill, and rings only where pushes are to be counted", () => {
    for (const round of [1, 2, 3]) {
      let most = 0;
      for (const game of played("putting", round, 11)) {
        if (game.id !== "putting") continue;
        const dots = named(things("putting", game.state), "dot");
        if (!game.state.trail && !game.state.putt && round < 3) expect(dots).toHaveLength(0);
        for (const dot of dots) expect(Math.hypot(local(dot).x, local(dot).z)).toBeGreaterThan(GREEN.mill);
        most = Math.max(most, dots.length);
      }
      expect(most).toBeGreaterThan(5);
      const rings = named(things("putting", first("putting", round)), "rings");
      expect(rings).toHaveLength(round === 2 ? 0 : 1);
    }
  });

  it("lights the lamp to turn to, with a ring round it, and no other: not even the one he aims at already is golden then", () => {
    for (const round of [1, 2]) {
      const state = first("putting", round) as GolfState;
      const { aim: want } = state.want;
      const aim = (want + 2) % 7;
      const list = things("putting", { ...state, lit: true, aim });
      const lamps = named(list, "lamp");
      const lit = list.filter((thing) => thing.halo);
      expect(lit.map((thing) => thing.kind)).toEqual(["lit-lamp"]);
      expect([lit[0].x, lit[0].y, lit[0].z]).toEqual([lamps[want].x, lamps[want].y, lamps[want].z]);
      expect(Math.hypot(local(lamps[want]).x - state.lamps[want].x, local(lamps[want]).z - state.lamps[want].z)).toBeLessThan(0.45);
      expect(lamps[want].size).toBe(Math.max(...lamps.map((lamp) => lamp.size!)));
      lamps.forEach((lamp, i) => {
        if (i === want) expect(apart(lamp.colour!, PAINT.sun)).toBeLessThan(0.1);
        else expect(apart(lamp.colour!, PAINT.sun), `${round}: ${i}`).toBeGreaterThan(0.25);
      });
      // Without help, and once he aims at it, there is no ring, and the lamp he aims at is the bright one.
      for (const calm of [{ ...state, aim }, { ...state, lit: true, aim: want }]) {
        const shown = things("putting", calm);
        expect(shown.filter((thing) => thing.halo || thing.kind === "lit-lamp")).toHaveLength(0);
        const bright = named(shown, "lamp").map((lamp) => lightness(lamp.colour!));
        expect(bright.indexOf(Math.max(...bright))).toBe(calm.aim);
        expect([...bright].sort((a, b) => b - a)[1]).toBeLessThan(Math.max(...bright) - 0.15);
      }
    }
  });

  it("knows the lamp a finger is nearest to, and in the last round the side of the mill it is on", () => {
    const state = first("putting", 1);
    state.lamps.forEach((lamp, i) => expect(TAPS.putting(state, { x: GOLF_SITE.x + lamp.x + 0.3, y: ground, z: GOLF_SITE.z + lamp.z + 1.2 })).toBe(i));
    const last = first("putting", 3);
    for (const [i, [x, z]] of ([[0.4, -3], [2, 0.7], [-0.6, 2.6], [-4, -1]] as const).entries()) expect(TAPS.putting(last, { x: GOLF_SITE.x + x, y: ground, z: GOLF_SITE.z + z })).toBe(i);
    expect(TAPS.putting(state, { x: GOLF_SITE.x + 9, y: ground, z: GOLF_SITE.z })).toBe(-1);
  });
});

describe("the hoop toss", () => {
  it("piles the hoops on the peg each was thrown at, one on the other, and keeps each the same thing from the throw on", () => {
    const state: HoopState = { ...first("tossing", 1), over: [5, 2, 5, 5, 10] };
    const hoops = named(things("tossing", state), "hoop");
    expect(hoops).toHaveLength(5);
    const on = (peg: number) => hoops.filter((hoop) => Math.abs(hoop.x - HOOP_STALL.x - PEG.at[PEGS.indexOf(peg as 2)]) < 0.01).map((hoop) => hoop.y - HOOP_STALL.y - PEG.high);
    expect([on(2).length, on(3).length, on(5).length, on(10).length]).toEqual([1, 0, 3, 1]);
    const pile = on(5).sort((a, b) => a - b);
    expect(pile[0]).toBeGreaterThan(0);
    expect(pile[0]).toBeLessThan(0.1);
    expect(pile[1] - pile[0]).toBeCloseTo(HOOP.thick, 5);
    const thrown = named(things("tossing", { ...state, flying: { since: state.played, peg: 3 } }), "hoop");
    const landed = named(things("tossing", { ...state, over: [...state.over, 3] }), "hoop");
    expect(thrown.map((hoop) => hoop.key)).toEqual(landed.map((hoop) => hoop.key));
  });

  it("flies a hoop from Milo's paws under the edge of the roof, over the top of its peg and down onto the pile", () => {
    const base = first("tossing", 1);
    for (const [i, peg, screen] of PEGS.flatMap((one, k) => (["wide", "tall"] as const).map((kind) => [k, one, kind] as const))) {
      const at = (share: number): Point3 => {
        const flight = things("tossing", { ...base, over: [peg, peg], played: 50, flying: { since: 50 - share * HOOPS.flight, peg } }, true, screen);
        return named(flight, "hoop")[2];
      };
      const local = (share: number) => ({ x: at(share).x - HOOP_STALL.x, y: at(share).y - HOOP_STALL.y, z: at(share).z - HOOP_STALL.z });
      const milo = standAt("tossing", screen);
      expect(Math.hypot(at(0).x - milo.x, at(0).z - milo.z)).toBeLessThan(0.6);
      const x = PEG.at[i];
      for (let share = 0; share <= 1; share += 0.02) {
        const p = local(share);
        // Under the hanging edge of the roof as it goes in.
        if (p.z > 3.4) expect(p.y).toBeLessThan(2.55);
        // By the time it is round the peg it has come down over the top of it.
        const [near, far] = [Math.hypot(p.x - x, p.z - PEG.z), HOOP.radius - PEG.thick - HOOP.thick / 2];
        if (near > far && near < HOOP.radius * 2) expect(p.y, `${peg} ${share.toFixed(2)}`).toBeGreaterThan(PEG.high + PEG.tall);
      }
      expect(local(1).y).toBeCloseTo(PEG.high + 0.045 + 2 * HOOP.thick, 1);
    }
  });

  it("lights the peg to throw at, points at the one the keys have picked, and knows which a finger is over", () => {
    const state: HoopState = { ...first("tossing", 1), total: 7, over: [], pick: 2 };
    const list = things("tossing", { ...state, lit: true });
    const lit = list.filter((thing) => thing.halo);
    expect(lit).toHaveLength(1);
    // Seven to go, whatever the help chooses first: it is lit at the peg it means, for every number it can come to.
    for (const total of [2, 3, 5, 7, 10, 12, 20]) {
      const asked = { ...state, total, lit: true };
      const help = hoopHelp(asked);
      const [frame] = things("tossing", asked).filter((thing) => thing.halo);
      expect(help?.do === "throw" && frame.x, `${total}`).toBeCloseTo(HOOP_STALL.x + PEG.at[PEGS.findIndex((peg) => help?.do === "throw" && peg === help.peg)], 5);
    }
    expect(named(list, "pointer")[0].x).toBeCloseTo(HOOP_STALL.x + PEG.at[2], 5);
    PEG.at.forEach((x, i) => expect(TAPS.tossing(state, { x: HOOP_STALL.x + x + 0.5, y: 3, z: HOOP_STALL.z })).toBe(i));
    expect(TAPS.tossing(state, { x: HOOP_STALL.x + 4, y: 3, z: HOOP_STALL.z })).toBe(-1);
  });
});

describe("the big wheel", () => {
  it("rides each friend in the cabin the rules have them in, wherever the wheel has turned to", () => {
    for (const round of [1, 3]) {
      let turning = 0;
      for (const game of played("wheeling", round, 3)) {
        if (game.id !== "wheeling") continue;
        const { state } = game;
        const riders = wheelRiders(state);
        expect(riders.map((rider) => rider.who).sort()).toEqual([...state.cabins, "wallace"].sort());
        const badges = named(things("wheeling", state), "badge-");
        expect(badges).toHaveLength(4);
        for (const [i, who] of state.cabins.entries()) {
          const pin = cabinAt(i, wheelTurn(state));
          const rider = riders.find((r) => r.who === who)!;
          expect(rider.place).toBe("cabin");
          expect(Math.hypot(rider.x - pin.x, rider.y - pin.y - CABIN.floor - seatHop(state, who))).toBeLessThan(0.05);
          const badge = badges.find((b) => b.kind === `badge-${who}`)!;
          expect(Math.hypot(badge.x - pin.x, badge.y - pin.y - seatHop(state, who))).toBeLessThan(0.05);
          expect(badge.z).toBeGreaterThan(WHEEL.z + CABIN.radius);
          expect(badge.exact).toBe(true);
          if (!state.turning && spotOf(state, who) === "platform") expect(pin.y).toBeLessThan(WHEEL.y + 2.5);
          if (!state.turning && spotOf(state, who) === "right") expect(pin.x).toBeGreaterThan(5);
        }
        if (state.turning) turning++;
      }
      expect(turning).toBeGreaterThan(20);
    }
  });

  it("has the friend who is asked for hop in the seat, just then and nobody else", () => {
    const state = first("wheeling", 1);
    if (state.ask.kind === "tell") throw new Error("nobody is asked for");
    const { who } = state.ask;
    const at = (after: number) => ({ ...state, played: state.since + after });
    const highest = (rider: typeof who) => Math.max(...Array.from({ length: 40 }, (_, i) => seatHop(at(i * 0.05), rider)));
    expect(highest(who)).toBeGreaterThan(0.2);
    for (const other of state.cabins) if (other !== who) expect(highest(other)).toBe(0);
    for (const after of [0, 0.3, 3, 20]) expect(seatHop(at(after), who)).toBe(0);
    expect(seatHop({ ...at(0.6), ask: { kind: "tell", turn: { quarters: 1, way: 1 }, spot: "top" } }, who)).toBe(0);
    expect(seatHop({ ...at(0.6), turning: { since: 0, turn: { quarters: 1, way: 1 }, stage: "go" } }, who)).toBe(0);
  });

  it("frames the place that is asked about, and tips the lever while the wheel turns", () => {
    const state = first("wheeling", 3) as WheelState;
    const asked = (ask: WheelState["ask"]) => named(things("wheeling", { ...state, ask }), "frame")[0];
    const low = asked({ kind: "bring", who: "paco" });
    const top = asked({ kind: "tell", turn: { quarters: 1, way: 1 }, spot: "top" });
    expect(top.y - low.y).toBeCloseTo(12, 0);
    expect(asked({ kind: "tell", turn: { quarters: 1, way: 1 }, spot: "platform" }).y).toBeCloseTo(low.y, 5);
    const lever = (turning: WheelState["turning"]) => named(things("wheeling", { ...state, turning }), "lever")[0].lean!;
    expect(lever(null)).toBe(0);
    const [on, back] = [1, -1].map((way) => lever({ since: state.played - 1, turn: { quarters: 2, way: way as 1 | -1 }, stage: "go" }));
    expect(Math.abs(on)).toBeGreaterThan(0.2);
    expect(back).toBeCloseTo(-on, 5);
  });

  it("draws the turn that is told round the hub: as many quarters, the way it goes, with the arrow head at its end", () => {
    const state = first("wheeling", 3) as WheelState;
    const middleOf = (thing: Thing, corner: (points: THREE.Vector3[]) => THREE.Vector3): number => {
      const turned = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, thing.yaw ?? 0, thing.lean ?? 0, "YXZ"));
      const { x, y } = corner(corners(pieceOf(thing.kind).glow!)).applyMatrix4(turned);
      // Round from the top the way a clock goes, in quarters.
      return (Math.atan2(x, y) / (Math.PI / 2) + 8) % 4;
    };
    const mean = (points: THREE.Vector3[]) => points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);
    const sharp = (points: THREE.Vector3[]) => [...points].sort((a, b) => b.x - a.x)[0].clone();
    for (const way of [1, -1] as const) {
      for (const quarters of [1, 2, 3]) {
        const list = things("wheeling", { ...state, ask: { kind: "tell", turn: { quarters, way }, spot: "platform" } });
        const bands = named(list, "quarter").map((band) => middleOf(band, mean)).sort((a, b) => a - b);
        const want = Array.from({ length: quarters }, (_, k) => (way === 1 ? k + 0.5 : 3.5 - k)).sort((a, b) => a - b);
        expect(bands).toHaveLength(quarters);
        bands.forEach((at, i) => expect(at, `${way} ${quarters}`).toBeCloseTo(want[i], 1));
        const [tip] = named(list, "tip");
        const ahead = (middleOf(tip, sharp) - middleOf(tip, mean) + 6) % 4 - 2;
        expect(Math.sign(ahead), `${way} ${quarters}`).toBe(way);
        const end = (middleOf(tip, sharp) - way * quarters + 10) % 4 - 2;
        expect(Math.abs(end), `${way} ${quarters}`).toBeLessThan(0.2);
      }
    }
    expect(named(things("wheeling", { ...state, ask: { kind: "bring", who: state.cabins[1] } }), "quarter")).toHaveLength(0);
  });

  it("knows whose cabin a finger is on when somebody is to be named, and nobody's when a turn is", () => {
    const state = { ...first("wheeling", 3), ask: { kind: "tell", turn: { quarters: 1, way: 1 }, spot: "top" } } as WheelState;
    state.cabins.forEach((who, i) => {
      const pin = cabinAt(i, wheelTurn(state));
      const finger = { x: pin.x + 0.3, y: pin.y - 1, z: WHEEL.z };
      expect(TAPS.wheeling(state, finger)).toBe(state.riders.indexOf(who));
      expect(TAPS.wheeling({ ...state, ask: { kind: "bring", who } }, finger)).toBe(-1);
    });
    expect(TAPS.wheeling(state, { x: WHEEL.x, y: WHEEL.y + 8, z: WHEEL.z })).toBe(-1);
    expect(SPOTS).toHaveLength(4);
  });
});

describe("the stage", () => {
  const ground = supportHeight(STAGE_SITE.x, STAGE_SITE.z);
  /** The square of the floor a point is over. */
  const square = (state: StageState, x: number, z: number) => [Math.floor((x - STAGE_SITE.x) / SQUARE + state.floor.wide / 2), Math.floor((z - STAGE_SITE.z) / SQUARE + state.floor.deep / 2)];

  it("opens the floor where the rules have it missing, square by square and half by half", () => {
    for (const [round, seed] of [[1, 1], [2, 1], [2, 4], [3, 1]]) {
      const state = first("tiling", round, seed);
      const { floor } = state;
      const holes = [...named(things("tiling", state), "square"), ...named(things("tiling", state), "half-square")];
      expect(holes).toHaveLength(floor.parts.filter((part) => part > 0).length);
      for (const hole of holes) {
        const [x, z] = square(state, hole.x, hole.z);
        const part = floor.parts[z * floor.wide + x];
        expect(hole.kind).toBe(part === WHOLE ? "square" : "half-square");
        // The corner of a half that is still there lies far left before it is turned: the quarters at both its sides are open.
        if (part !== WHOLE) {
          const turns = Math.round((-hole.yaw! / (Math.PI / 2) + 8) % 4) % 4;
          expect(tileSquares("half", turns)[0].part).toBe(part);
        }
        expect(Math.hypot(hole.x - STAGE_SITE.x, hole.z - STAGE_SITE.z) + SQUARE * 0.7).toBeLessThan(5.4);
      }
    }
  });

  it("lays every tile over just its own squares, and floats the one in Milo's paws over where it would lie", () => {
    for (const [round, seed] of [[1, 2], [2, 2], [3, 3]]) {
      let [laid, held, pads] = [0, 0, 0];
      for (const game of played("tiling", round, seed)) {
        if (game.id !== "tiling") continue;
        const { state } = game;
        const list = things("tiling", state);
        const tiles = named(list, "tile-");
        for (const tile of tiles) {
          const i = Number(tile.key.split("-")[2]);
          const up = tile.y - ground;
          if (state.laid[i]) {
            laid++;
            expect(up).toBeLessThan(0.1);
            const { kind, turn, x, z } = state.laid[i]!;
            expect(tile.kind).toBe(`tile-${kind}`);
            // The middle of the box round the turned tile.
            const squares = tileSquares(kind, turn);
            const [wide, deep] = [Math.max(...squares.map((s) => s.x)) + 1, Math.max(...squares.map((s) => s.z)) + 1];
            expect(tile.x).toBeCloseTo(STAGE_SITE.x + (x + wide / 2 - state.floor.wide / 2) * SQUARE, 5);
            expect(tile.z).toBeCloseTo(STAGE_SITE.z + (z + deep / 2 - state.floor.deep / 2) * SQUARE, 5);
            expect(Math.cos(tile.yaw! + (turn * Math.PI) / 2)).toBeCloseTo(1, 5);
          } else {
            held++;
            expect(i).toBe(state.hand);
            expect(up).toBeGreaterThan(TILE_HIGH + 0.3);
          }
        }
        expect(tiles.length).toBe(state.laid.filter(Boolean).length + (state.hand === null ? 0 : 1));
        const [pad] = named(list, "pad-");
        // It is there whenever the tile would fit, and only then.
        const lying = state.step === "lay" ? handLying(state) : null;
        expect(!!pad, `${round} ${state.time}`).toBe(!!lying && hasRoom(state.floor, freeParts(state), lying));
        if (pad) {
          pads++;
          const hand = tiles.find((tile) => tile.key.endsWith(`-${state.hand}`))!;
          expect([pad.x, pad.z, pad.yaw]).toEqual([hand.x, hand.z, hand.yaw]);
        }
      }
      expect(Math.min(laid, held, pads)).toBeGreaterThan(10);
    }
  });

  it("puts a pale line round the tile in hand, and one on the floor where it would lie, whether it fits there or not", () => {
    let [fits, over, lit] = [0, 0, 0];
    for (const [round, seed] of [[1, 2], [2, 2], [3, 3]]) {
      // Whatever a child does, and then a round played by the way that is lit.
      const states = [...played("tiling", round, seed)].map((game) => game.state as StageState);
      let led: StageState = { ...first("tiling", round, seed), lit: true };
      for (let i = 0; i < 40 && stageHelp(led); i++) {
        states.push(led);
        led = { ...pressStage(led, stageHelp(led)!.press).state, lit: true };
      }
      for (const state of states) {
        const list = things("tiling", state);
        const edges = named(list, "edge-").sort((a, b) => b.y - a.y);
        const lying = state.step === "lay" ? handLying(state) : null;
        if (!lying) {
          expect(edges).toHaveLength(0);
          continue;
        }
        const hand = named(list, "tile-").find((tile) => tile.key.endsWith(`-${state.hand}`))!;
        const rims = named(list, "rim-");
        // Where the way is lit, and the tile is over that place already, the light itself is the line.
        const there = rims.some((rim) => rim.x === hand.x && rim.z === hand.z && rim.yaw === hand.yaw);
        expect(edges, `${round} ${state.time}`).toHaveLength(there ? 1 : 2);
        for (const edge of edges) expect([edge.kind, edge.x, edge.z, edge.yaw]).toEqual([`edge-${lying.kind}`, hand.x, hand.z, hand.yaw]);
        // The first goes with the tile, no higher than its top.
        expect(edges[0].y).toBeGreaterThan(hand.y - 0.05);
        expect(edges[0].y).toBeLessThan(hand.y + TILE_HIGH - 0.04);
        if (there) lit++;
        else {
          const room = hasRoom(state.floor, freeParts(state), lying);
          // The other lies on the floor, or on top of the tiles that are in the way.
          if (room) expect(edges[1].y - ground).toBeLessThan(0.08);
          else expect(edges[1].y - ground).toBeGreaterThan(TILE_HIGH + 0.02);
          expect(edges[1].y).toBeLessThan(hand.y - 0.2);
          if (room) fits++;
          else over++;
        }
      }
    }
    expect(Math.min(fits, over, lit)).toBeGreaterThan(5);
  });

  it("lights the place for the tile, or the tile to take up again, and knows the square a finger is on", () => {
    const state = first("tiling", 1, 1);
    const lit = things("tiling", { ...state, lit: true });
    expect(named(lit, "rim-")).toHaveLength(1);
    expect(lit.filter((thing) => thing.halo).map((thing) => thing.kind.slice(0, 4))).toEqual(["rim-"]);
    expect(named(things("tiling", state), "rim-")).toHaveLength(0);
    const { wide, deep } = state.floor;
    for (let z = 0; z < deep; z++) for (let x = 0; x < wide; x++) expect(TAPS.tiling(state, { x: STAGE_SITE.x + (x + 0.7 - wide / 2) * SQUARE, y: ground, z: STAGE_SITE.z + (z + 0.2 - deep / 2) * SQUARE })).toBe(touchOn(z * wide + x, 0.7, 0.2));
    expect(TAPS.tiling(state, { x: STAGE_SITE.x - (wide / 2) * SQUARE - 0.4, y: ground, z: STAGE_SITE.z })).toBe(-1);
    expect(TAPS.tiling({ ...state, step: "count" }, { x: STAGE_SITE.x, y: ground, z: STAGE_SITE.z })).toBe(-1);
  });
});

// ---------------------------------------------------------------------------

const SCREENS = [[1280, 720], [1024, 768], [844, 390], [640, 360], [360, 640], [390, 664], [375, 553]] as const;

/** Where a point is on the screen of a camera, and how far from it. */
function onScreen(shot: ShotRuntime, aspect: number, point: Point3) {
  const camera = new THREE.PerspectiveCamera(viewAngle(aspect), aspect, 0.1, 500);
  camera.position.set(shot.x, shot.y, shot.z);
  camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
  camera.updateMatrixWorld();
  const p = new THREE.Vector3(point.x, point.y, point.z).project(camera);
  return { x: p.x, y: p.y };
}

interface Upright extends Point3 {
  radius: number;
  height: number;
  what: string;
}

/** Whether a spot on the screen lies within the outline of some points there: seen from the spot, they lie all round it. */
function within(points: readonly { x: number; y: number }[], spot: { x: number; y: number }): boolean {
  const ways = points.map((p) => Math.atan2(p.y - spot.y, p.x - spot.x)).sort((a, b) => a - b);
  return ways.every((way, i) => (i + 1 < ways.length ? ways[i + 1] : ways[0] + Math.PI * 2) - way < Math.PI);
}

/** Whether the line from the camera to a point goes through something that stands upright. */
function behind(eye: Point3, point: Point3, thing: Upright): boolean {
  const [dx, dy, dz] = [point.x - eye.x, point.y - eye.y, point.z - eye.z];
  const flat = dx * dx + dz * dz;
  const along = ((thing.x - eye.x) * dx + (thing.z - eye.z) * dz) / flat;
  const near = Math.hypot(eye.x + dx * along - thing.x, eye.z + dz * along - thing.z);
  if (near >= thing.radius) return false;
  const half = Math.sqrt((thing.radius ** 2 - near ** 2) / flat);
  const [a, b] = [Math.max(0, along - half), Math.min(0.985, along + half)];
  if (a >= b) return false;
  const [low, high] = [eye.y + dy * a, eye.y + dy * b].sort((p, q) => p - q);
  return high > thing.y && low < thing.y + thing.height;
}

describe("the camera at the fair's games", () => {
  const local = (thing: Point3) => ({ x: thing.x - GOLF_SITE.x, z: thing.z - GOLF_SITE.z });
  let standing: Upright[] = [];
  beforeAll(() => {
    const { trees, bushes, rocks } = getScenery();
    standing = [
      ...STANDING.map((s) => ({ ...s, what: `a ${s.radius} wide thing at ${s.x.toFixed(0)},${s.z.toFixed(0)}` })),
      ...trees.map((t) => ({ x: t.x, y: t.y, z: t.z, radius: 1.7 * t.scale, height: 7.6 * t.scale, what: `a tree at ${t.x.toFixed(0)},${t.z.toFixed(0)}` })),
      ...[...bushes, ...rocks].map((t) => ({ x: t.x, y: t.y, z: t.z, radius: 0.8 * t.scale, height: 1.1 * t.scale, what: `a bush at ${t.x.toFixed(0)},${t.z.toFixed(0)}` })),
      ...NPCS.map((n) => ({ x: n.x, y: n.y, z: n.z, radius: 0.6, height: 2, what: n.id })),
      // The stars and the gems, each with the light over it.
      ...[...STARS, ...GEMS].map((s) => ({ x: s.x, y: s.y - 0.4, z: s.z, radius: 0.45, height: 6.5, what: `${s.id} at ${s.x.toFixed(0)},${s.z.toFixed(0)}` })),
      // The lanterns, a little row of short uprights along each string.
      ...LANTERN_STRINGS.flatMap((string, i) => Array.from({ length: 25 }, (_, k) => stringAt(string, k / 24)).map((p) => ({ ...p, y: p.y - 0.85, radius: 0.45, height: 0.95, what: `string ${i} at ${p.x.toFixed(0)},${p.z.toFixed(0)}` }))),
    ];
  });
  /** What each game stands in the middle of. */
  const own = (id: FairGameId, thing: Upright) =>
    thing.what.startsWith("funfair-") ? false : id === "coasting" ? COASTER_LEGS.some((leg) => leg.x === thing.x) || Math.abs(thing.z - COASTER_SITE.z) < 1.2 : id === "putting" ? Math.hypot(thing.x - WINDMILL.x, thing.z - WINDMILL.z) < 1 : id === "tossing" ? Math.hypot(thing.x - HOOP_STALL.x, thing.z - HOOP_STALL.z) < 1 : id === "wheeling" ? Math.hypot(thing.x - WHEEL.x, thing.z - WHEEL.z) < 1 || thing.what === "wallace" : thing.z < STAGE_SITE.z - 4.4 && Math.hypot(thing.x - STAGE_SITE.x, thing.z - STAGE_SITE.z) < 7;

  it("shows all of every game in its part of the screen, on every kind of screen, looking north and level", () => {
    const shot = newShot();
    for (const id of IDS) {
      for (const round of [1, 2, 3]) {
        for (const [wide, high] of SCREENS) {
          const state = first(id, round);
          fairShot({ id, state } as FairGame, wide, high, shot);
          const name = `${id} ${round} on ${wide}x${high}`;
          expect(shot.x, name).toBeCloseTo(shot.lookX, 5);
          expect(shot.z, name).toBeGreaterThan(shot.lookZ);
          expect(shot.y - supportHeight(shot.x, shot.z), name).toBeGreaterThan(1);
          for (const point of sightOf({ id, state } as FairGame, screenOf(wide, high))) {
            const { x, y } = onScreen(shot, wide / high, point);
            expect(Math.abs(x), name).toBeLessThan(0.99);
            expect(Math.abs(y), name).toBeLessThan(0.99);
          }
          for (const thing of things(id, state, true, screenOf(wide, high))) {
            const { x, y } = onScreen(shot, wide / high, thing);
            expect(Math.max(Math.abs(x), Math.abs(y)), `${name}: ${thing.key}`).toBeLessThan(1);
          }
        }
      }
    }
  });

  it("leaves the card, two lines of words and the buttons their room on every phone held upright, however low it is", () => {
    for (const id of IDS) {
      let last: Room | null = null;
      for (let high = 500; high <= 1200; high += 4) {
        const { room } = lookOf(id, "tall", high);
        const [over, under] = [((1 - room.top) / 2) * high, ((1 + room.bottom) / 2) * high];
        // In pixels: a card and two lines are as high on a low phone as on a tall one.
        expect(over, `${id} ${high}`).toBeGreaterThanOrEqual(235);
        // The turns of the big wheel are a single row; everybody else has two.
        expect(under, `${id} ${high}`).toBeGreaterThanOrEqual(id === "wheeling" ? 87 : 143);
        expect(high - over - under, `${id} ${high}`).toBeGreaterThan(118);
        // It grows with the phone, and never jumps.
        if (last) for (const side of ["top", "bottom"] as const) expect(Math.abs(room[side] - last[side]), `${id} ${high}`).toBeLessThan(0.01);
        last = room;
      }
      expect(lookOf(id, "tall", 1024).room, id).toEqual(lookOf(id, "tall", 1200).room);
    }
  });

  it("has nothing standing or hanging between it and what is played with", () => {
    const shot = newShot();
    const hidden = new Set<string>();
    for (const id of IDS) {
      const others = standing.filter((thing) => !own(id, thing));
      for (const round of [1, 2, 3]) {
        const state = first(id, round);
        for (const [wide, high] of SCREENS) {
          fairShot({ id, state } as FairGame, wide, high, shot);
          for (const thing of things(id, state)) {
            if (thing.kind === "pointer") continue;
            const point = { x: thing.x, y: thing.y + 0.2, z: thing.z + 0.3 };
            for (const other of others) if (behind(shot, point, other)) hidden.add(`${id} on ${wide}x${high}: ${thing.kind} behind ${other.what}`);
          }
        }
      }
    }
    expect([...hidden].slice(0, 30)).toEqual([]);
  });

  it("looks down on the green steeply enough for the mill never to hide a hole, a lamp or a resting ball", () => {
    const shot = newShot();
    const mill = new THREE.Mesh(joined(stood(buildWindmill(), WINDMILL)).solid!, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const ray = new THREE.Raycaster();
    const [eye, point] = [new THREE.Vector3(), new THREE.Vector3()];
    const hidden = new Set<string>();
    for (const round of [1, 2, 3]) {
      for (let seed = 1; seed <= 30; seed++) {
        const state = first("putting", round, seed);
        for (const [wide, high] of SCREENS) {
          fairShot({ id: "putting", state }, wide, high, shot);
          for (const thing of things("putting", state)) {
            if (!["hole", "ball", "lamp"].includes(thing.kind)) continue;
            eye.set(shot.x, shot.y, shot.z);
            ray.set(eye, point.set(thing.x, thing.y + 0.05, thing.z).sub(eye).normalize());
            if (ray.intersectObject(mill).some((hit) => hit.distance < eye.distanceTo(point.set(thing.x, thing.y, thing.z)) - 0.1)) hidden.add(`${thing.kind} at ${local(thing).x.toFixed(1)},${local(thing).z.toFixed(1)} on ${wide}x${high}`);
          }
        }
      }
    }
    expect([...hidden].slice(0, 8)).toEqual([]);
  }, 60_000);

  it("sees between the poles of the tent and the legs of the wheel, and keeps so far off that nothing of them melts away before it", () => {
    const around: Partial<Record<FairGameId, THREE.Mesh>> = {
      tossing: new THREE.Mesh(joined(stood(buildHoopTent(), HOOP_STALL)).solid!, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })),
      wheeling: new THREE.Mesh(joined(stood(buildWheelStand(), WHEEL)).solid!, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })),
    };
    const { x, y, z } = HOOP_STALL;
    const pegs = PEG.at.flatMap((at, i) => [
      // The number on its board, across and up and down, and the peg over it.
      ...[[0, 0], [-0.33, 0], [0.33, 0], [0, 0.33], [0, -0.25]].map(([a, b]) => ({ what: `the number of peg ${i}`, x: x + at + a, y: y + PEG.high - 0.5 + b, z: z + PEG.z + 0.55 })),
      ...[0.35, 0.8, 1.2].map((up) => ({ what: `peg ${i}`, x: x + at, y: y + PEG.high + up, z: z + PEG.z + PEG.thick + 0.03 })),
      // A hoop, all the way from Milo's paws.
      ...Array.from({ length: 12 }, (_, k) => named(things("tossing", { ...first("tossing", 1), over: [], played: 50, flying: { since: 50 - (k / 12) * HOOPS.flight, peg: PEGS[i] } }), "hoop")[0]).map((hoop) => ({ what: `a hoop to peg ${i}`, x: hoop.x, y: hoop.y + 0.1, z: hoop.z + 0.4 })),
      // And the arrow over the one the keys have picked.
      ...[0.3, 0.6].map((up) => ({ what: `the arrow over peg ${i}`, x: x + at, y: y + PEG.high + PEG.tall + up, z: z + PEG.z + 0.1 })),
    ]);
    const ray = new THREE.Raycaster();
    const [eye, point] = [new THREE.Vector3(), new THREE.Vector3()];
    const hidden = new Set<string>();
    for (const id of ["tossing", "wheeling"] as const) {
      const state = first(id, 1);
      const mesh = around[id]!;
      const looked = id === "tossing" ? pegs : named(things(id, state), "badge").flatMap((badge) => [-0.5, 0, 0.5].map((a) => ({ what: badge.kind, x: badge.x + a, y: badge.y, z: badge.z + 0.05 })));
      const front = Math.max(...corners(mesh.geometry).map((p) => p.z));
      for (const [wide, high] of SCREENS) {
        const shot = fairShot({ id, state } as FairGame, wide, high, newShot());
        // Whatever is nearer to the camera than four metres begins to melt away.
        expect(shot.z - front, `${id} on ${wide}x${high}`).toBeGreaterThan(4);
        eye.set(shot.x, shot.y, shot.z);
        for (const seen of looked) {
          point.set(seen.x, seen.y, seen.z);
          ray.set(eye, point.clone().sub(eye).normalize());
          if (ray.intersectObject(mesh).some((hit) => hit.distance < eye.distanceTo(point) - 0.02)) hidden.add(`${seen.what} on ${wide}x${high}`);
        }
      }
    }
    expect([...hidden]).toEqual([]);
  }, 60_000);

  it("draws the numbers of the hills and the faces on the wheel big enough to be read on the smallest screen, and none over another", () => {
    /** How many pixels wide and high something round is, and where its middle is. */
    const disc = (shot: ShotRuntime, [wide, high]: readonly [number, number], at: Point3, radius: number) => {
      const [middle, side, top] = [at, { ...at, x: at.x + radius }, { ...at, y: at.y + radius }].map((point) => onScreen(shot, wide / high, point));
      return { x: (middle.x * wide) / 2, y: (middle.y * high) / 2, across: (side.x - middle.x) * wide, up: (top.y - middle.y) * high };
    };
    for (const screen of SCREENS) {
      const kind = screenOf(screen[0], screen[1]);
      for (const round of [1, 2, 3]) {
        const state = first("coasting", round);
        const shot = fairShot({ id: "coasting", state } as FairGame, screen[0], screen[1], newShot());
        const numbers = named(things("coasting", state, true, kind), "number-");
        const seen = numbers.map((number) => disc(shot, screen, { ...number, y: number.y + NUMBER_RADIUS * (number.size ?? 1) }, NUMBER_RADIUS * (number.size ?? 1)));
        seen.forEach((one, i) => {
          expect(Math.min(one.across, one.up), `${screen.join("x")}, round ${round}, ${numbers[i].kind}`).toBeGreaterThan(24);
          // All of it is in the game's part of the screen, clear of the card over it.
          expect((one.y * 2 + one.up) / screen[1], `${screen.join("x")}, round ${round}, ${numbers[i].kind}`).toBeLessThan(lookOf("coasting", kind, screen[1]).room.top + 0.01);
          for (const other of seen.slice(i + 1)) expect(Math.hypot(one.x - other.x, one.y - other.y)).toBeGreaterThan((one.across + other.across) / 2);
        });
        // Each stands on top of its gate, however big it is.
        const plain = named(things("coasting", state), "number-");
        numbers.forEach((number, i) => expect(number.y).toBeCloseTo(plain[i].y, 5));
      }
      const state = first("wheeling", 1);
      const shot = fairShot({ id: "wheeling", state } as FairGame, screen[0], screen[1], newShot());
      for (const badge of named(things("wheeling", state, true, kind), "badge")) expect(disc(shot, screen, badge, BADGE.radius * (badge.size ?? 1)).across, `${screen.join("x")} ${badge.kind}`).toBeGreaterThan(29);
    }
  });

  it("stands Milo on something, beside what he plays with and out of its way", () => {
    const body = miloBody(UPRIGHT, { arms: true });
    for (const id of IDS) {
      for (const [wide, high] of SCREENS) {
        const screen = screenOf(wide, high);
        const { x, y, z, yaw } = standAt(id, screen);
        expect(Math.abs(y - (id === "coasting" ? COASTER_SITE.deck : supportHeight(x, z))), id).toBeLessThan(0.1);
        // He looks at it: at the green, the pegs, the wheel, the floor of the stage, and along the track.
        const middle = { coasting: { x: trackX(1), z: COASTER_SITE.z }, putting: GOLF_SITE, tossing: HOOP_STALL, wheeling: WHEEL, tiling: STAGE_SITE }[id];
        const off = Math.atan2(middle.x - x, middle.z - z) - yaw;
        expect(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))), id).toBeLessThan(0.5);
        const state = first(id, 2);
        const shot = fairShot({ id, state } as FairGame, wide, high, newShot());
        const stood = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
        const outlines = body.map(({ points }) => points.map((point) => onScreen(shot, wide / high, point.clone().applyMatrix4(stood))));
        const hidden = new Set<string>();
        const looked: { what: string; x: number; y: number; z: number }[] = things(id, state, true, screen).map((thing) => ({ ...thing, what: thing.key }));
        // The pegs with their numbers, which are a part of the tent.
        if (id === "tossing") PEG.at.forEach((at, i) => [[0, 0], [-0.36, 0], [0.36, 0], [0, 0.36], [0, -0.36], [0, 0.7], [0, 1.6]].forEach(([a, b]) => looked.push({ what: `peg ${i}`, x: HOOP_STALL.x + at + a, y: HOOP_STALL.y + PEG.high - 0.5 + b, z: HOOP_STALL.z + PEG.z + 0.55 })));
        for (const seen of looked) {
          // What is nearer to the camera than he is cannot be behind him.
          if (Math.hypot(seen.x - shot.x, seen.y - shot.y, seen.z - shot.z) < Math.hypot(x - shot.x, y + 0.8 - shot.y, z - shot.z)) continue;
          const spot = onScreen(shot, wide / high, seen);
          if (outlines.some((outline) => within(outline, spot))) hidden.add(seen.what);
        }
        expect([...hidden], `${id} on ${wide}x${high}`).toEqual([]);
        // He is in the picture himself: all of him on a wide screen, and on a tall one, where the buttons are under him and little room is beside, some of him.
        for (const up of wide < high ? [1.2] : [0.7, 1.6]) {
          const on = onScreen(shot, wide / high, { x, y: y + up, z });
          expect(Math.max(Math.abs(on.x), Math.abs(on.y)), `${id} on ${wide}x${high}`).toBeLessThan(wide < high ? 1 : 0.97);
        }
      }
    }
    expect(isFairActivity({ id: "coasting" })).toBe(true);
  });

  it("knows what a finger on the screen is meant for, wherever the thing is seen, on every kind of screen", () => {
    /** Where the line from the camera through a point lands on the board that takes the taps of a game, or null beside it. */
    const landing = (id: FairGameId, eye: Point3, point: Point3): Point3 | null => {
      const board = BOARDS[id];
      const [dx, dy, dz] = [point.x - eye.x, point.y - eye.y, point.z - eye.z];
      const far = board.lying ? (board.y - eye.y) / dy : (board.z - eye.z) / dz;
      const at = { x: eye.x + dx * far, y: eye.y + dy * far, z: eye.z + dz * far };
      return Math.abs(at.x - board.x) < board.wide / 2 && Math.abs(board.lying ? at.z - board.z : at.y - board.y) < board.high / 2 ? at : null;
    };
    const wheel = { ...first("wheeling", 3), ask: { kind: "tell", turn: { quarters: 1, way: 1 }, spot: "top" } } as WheelState;
    const inMill = (x: number, z: number) => ({ x: GOLF_SITE.x + x, y: supportHeight(GOLF_SITE.x, GOLF_SITE.z) + 0.3, z: GOLF_SITE.z + z });
    /** What may be touched in each game, and the place it stands for. */
    const aims = (id: FairGameId, state: FairGame["state"], list: readonly Thing[]): [string, Point3, number][] => {
      const of = (kind: string, place: (thing: Thing) => number): [string, Point3, number][] => named(list, kind).map((thing) => [thing.key, thing, place(thing)]);
      const onTrack = (thing: Thing) => Math.round((thing.x - trackX(0)) / 5);
      if (id === "coasting") return [...of("number", onTrack), ...of("hill", onTrack).map(([key, at, place]): [string, Point3, number] => [key, { ...at, y: at.y + 0.6 }, place]), ...of("start", onTrack)];
      if (id === "putting") return state.round === 3 ? [["far", inMill(0, -2.4), 0], ["right", inMill(2.4, 0), 1], ["near", inMill(0, 2.4), 2], ["left", inMill(-2.4, 0), 3]] : (state as GolfState).lamps.map((lamp, i) => [`lamp ${i}`, inMill(lamp.x, lamp.z), i]);
      if (id === "tossing") return PEG.at.flatMap((x, i) => [0.5, 1.6, 2.3].map((up): [string, Point3, number] => [`peg ${i} at ${up}`, { x: HOOP_STALL.x + x, y: HOOP_STALL.y + up, z: HOOP_STALL.z + PEG.z }, i]));
      if (id === "wheeling") return named(list, "badge").map((thing) => [thing.key, thing, wheel.riders.findIndex((who) => thing.kind === `badge-${who}`)]);
      const { floor } = state as StageState;
      return Array.from({ length: floor.wide * floor.deep }, (_, i): [string, Point3, number] => [
        `square ${i}`,
        { x: STAGE_SITE.x + ((i % floor.wide) + 0.3 - floor.wide / 2) * SQUARE, y: supportHeight(STAGE_SITE.x, STAGE_SITE.z) + TILE_HIGH, z: STAGE_SITE.z + (Math.floor(i / floor.wide) + 0.3 - floor.deep / 2) * SQUARE },
        i,
      ]);
    };
    for (const id of IDS) {
      for (const round of [1, 2, 3]) {
        const state = id === "wheeling" ? wheel : first(id, round);
        const targets = aims(id, state, things(id, state));
        expect(targets.length, `${id} ${round}`).toBeGreaterThan(3);
        for (const [wide, high] of SCREENS) {
          const shot = fairShot({ id, state } as FairGame, wide, high, newShot());
          for (const [what, point, place] of targets) {
            const at = landing(id, shot, point);
            // On the stage a touch says where in its square it is as well: what is behind the point.
            expect(at && Math.floor((TAPS[id] as (state: unknown, at: Point3) => number)(state, at)), `${id} ${round} on ${wide}x${high}: ${what}`).toBe(place);
          }
        }
      }
    }
  });
});

describe("what stands there while nobody plays", () => {
  it("is a coaster whose car would come round, with every hill where a game would have it", () => {
    const list = restingThings("coasting");
    const heightOf = (thing: Thing) => Number(thing.kind.split("-")[1]);
    const hills = named(list, "hill").sort((a, b) => a.x - b.x);
    const [start] = named(list, "start");
    expect(tooTall(heightOf(start), hills.map(heightOf))).toBeNull();
    expect(hills.map((hill) => hill.x)).toEqual(hills.map((_, i) => trackX(i + 1)));
    expect(named(list, "station")[0].x).toBe(trackX(hills.length + 1));
    // The car waits on top of the start.
    const [car] = named(list, "car");
    expect(Math.abs(car.x - start.x)).toBeLessThan(0.8);
    expect(car.y - start.y).toBeCloseTo(heightOf(start) * COASTER.step + 0.17, 1);
  });

  it("is a green with a row of lamps along its far wall and a hole that can be seen", () => {
    const list = restingThings("putting");
    const lamps = named(list, "lamp");
    expect(lamps).toHaveLength(GREEN.lamps);
    expect(new Set(lamps.map((lamp) => lamp.z)).size).toBe(1);
    expect(lamps[0].z - GOLF_SITE.z).toBeLessThan(-GREEN.half);
    const [hole] = named(list, "hole");
    const [x, z] = [hole.x - GOLF_SITE.x, hole.z - GOLF_SITE.z];
    expect(Math.hypot(x, z)).toBeGreaterThan(GREEN.mill + 1);
    expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThan(GREEN.half - 0.5);
  });

  it("costs little, and never two things on one another", () => {
    let count = 0;
    for (const id of ["coasting", "putting"] as const) {
      const list = restingThings(id);
      expect(new Set(list.map((thing) => thing.key)).size).toBe(list.length);
      const places = list.filter((thing) => thing.kind !== "car").map((thing) => `${thing.x.toFixed(2)},${thing.z.toFixed(2)}`);
      expect(new Set(places).size).toBe(places.length);
      for (const { kind } of list) {
        const { solid, glow } = pieceOf(kind);
        count += (solid ? triangles(solid) : 0) + (glow ? triangles(glow) : 0);
      }
    }
    expect(count).toBeLessThan(12_000);
  });
});

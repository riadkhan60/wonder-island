import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PLAYER, viewAngle } from "@/game/config/player";
import { BRIDGING, along, chooseBridge, startBridge, tickBridge, type BridgeState } from "@/game/logic/bridgeBuilder";
import { STACKING, nextNeeded, pressStack, startStack, tickStack, type Block, type StackPress, type StackState } from "@/game/logic/craneStack";
import { DIGGING, type DigTruck } from "@/game/logic/diggerDig";
import { IDLE, KART } from "@/game/logic/kart";
import { PIPING, joined, openings, startPipes, waterSteps, type PipeBoard, type PipeTile } from "@/game/logic/pipeTunnels";
import { ROLLING, barrelAt, pressRoll, rollDistance, startRoll, tickRoll, type RollState } from "@/game/logic/rampRoll";
import { CONTROL_SPOTS, TOWN_BRIDGE, TOWN_DIG, TOWN_REST, TOWN_ROADS } from "@/game/logic/townSite";
import { WEIGHING } from "@/game/logic/weighbridge";
import { CRANE, FOUNTAIN } from "@/game/world/town/layout";
import { CRANE_PLOT, NEW_ROAD, PIPE_YARD, RAMP_RUN, SCALE_YARD } from "@/game/world/town/sites";
import { newCarry } from "../peaks/carry";
import { newShot } from "../peaks/shots";
import { ARM, CAB, DIGGER_SEAT } from "./digger";
import { BARREL, BLOCK_SIZE, CART, DITCH, HOOK, JIB, PIPE_TILE, PLAN_BOARD, RAMP_BOARD, ROLL_MARKS, SPRAY, TAP, TRUCK_SIZE, rampTilt, stackHeight } from "./pieces";
import {
  atWork,
  backsOut,
  barrelPose,
  beamTilt,
  blockWobble,
  blocksNow,
  CARRY,
  carryAtControls,
  craneAtRest,
  craneLight,
  ditchFrame,
  ditchShot,
  hookAt,
  hookNow,
  machineShot,
  machineSights,
  marksReader,
  notchesShown,
  newCraneMemory,
  newHookNow,
  newWater,
  panPin,
  planBoardSpot,
  plankDrop,
  POUR,
  restTilt,
  rockBlock,
  rodNow,
  sandInBucket,
  shapesOf,
  shownLoad,
  slewFor,
  sprayOn,
  stopSpot,
  tileAt,
  tileSpot,
  tileTurn,
  truckAway,
  waterReach,
  watchCrane,
  wet,
  WOBBLE,
  WORK_VIEW,
  workHeading,
  workSide,
  stackShown,
  yardShown,
  type BlockPlace,
  type HookNow,
  type MachineGame,
} from "./playKit";
import { FOUNTAIN_SIZE } from "./landmarks";
import { RAMP_FRAME, SCALE_FRAME } from "./works";

const DT = 1 / 60;
const DEGREE = Math.PI / 180;

// ---------------------------------------------------------------------------
// Crane Stack
// ---------------------------------------------------------------------------

/** A round of Crane Stack played frame by frame, with the drawing's memory watching every frame as it does in the scene. */
function crane(round: number, seed: number) {
  let state = startStack(round, seed, 0);
  const memory = newCraneMemory();
  const now = newHookNow();
  const game = {
    memory,
    state: () => state,
    look: (): HookNow => hookNow(memory, state, now),
    run(seconds: number, each?: (look: HookNow, state: StackState) => void) {
      const until = state.time + seconds;
      while (state.time < until - 1e-9) {
        state = tickStack(state, Math.min(until, state.time + DT)).state;
        watchCrane(memory, state);
        each?.(hookNow(memory, state, now), state);
      }
    },
    press(press: StackPress) {
      state = pressStack(state, press).state;
      watchCrane(memory, state);
    },
    swingTo(stop: number) {
      while (state.hook.stop !== stop) {
        game.press(state.hook.stop < stop ? "right" : "left");
        game.run(STACKING.swing + DT);
      }
    },
  };
  game.run(DT);
  return game;
}

/** Every block of a round, wherever the rules have it. */
function blocksOf(state: StackState): Block[] {
  const blocks = [...state.yard.filter((block): block is Block => block !== null), ...state.pad.flat()];
  if (state.hook.holding) blocks.push(state.hook.holding);
  return blocks;
}

const named = (block: Block) => `${block.colour} ${block.shape}`;

describe("the crane's hook in play", () => {
  it("swings the hook smoothly from stop to stop and never past the jib", () => {
    const stops = Math.max(...STACKING.rounds.map((round) => round.heights.reduce((sum, height) => sum + height, 0) + round.spare + round.heights.length));
    expect(stops).toBe(12);
    // Every stop of the longest row, and every place between two of them, is under the rail the trolley runs along.
    for (let stop = 0; stop <= stops - 1; stop += 0.25) {
      const reach = hookAt(stop);
      expect(reach.out, String(stop)).toBeGreaterThan(JIB.near);
      expect(reach.out, String(stop)).toBeLessThan(JIB.far);
      // The jib turned that far, with the trolley that far out along it, hangs the hook right over the stop.
      const spot = stopSpot(stop);
      expect(CRANE_PLOT.mast.x + Math.sin(reach.yaw) * reach.out).toBeCloseTo(spot.x, 6);
      expect(CRANE_PLOT.mast.z + Math.cos(reach.yaw) * reach.out).toBeCloseTo(spot.z, 6);
    }
    expect(stopSpot(0)).toEqual({ x: CRANE_PLOT.line.x, z: CRANE_PLOT.line.z });
    expect(stopSpot(3).x).toBeCloseTo(CRANE_PLOT.line.x + 3 * CRANE_PLOT.line.step, 9);
    expect(stopSpot(3).z).toBe(CRANE_PLOT.line.z);
    // At rest the jib points where the landmark's mast was turned to.
    expect(hookAt(0).yaw).toBeCloseTo(CRANE.yaw, 9);

    // A swing leaves one stop gently, never jumps, never turns back, and comes to rest right over the next.
    const game = crane(1, 7);
    expect(game.look().stop).toBe(0);
    expect(game.look().hang).toBe(CARRY.hang);
    game.press("right");
    let before = game.look().stop;
    expect(before).toBeCloseTo(0, 9);
    let fastest = 0;
    game.run(STACKING.swing + DT, (look) => {
      expect(look.stop).toBeGreaterThanOrEqual(before);
      fastest = Math.max(fastest, look.stop - before);
      before = look.stop;
      // It travels high, clear of the tallest tower there can be, with room for the tallest block under it.
      expect(look.hang).toBe(CARRY.hang);
    });
    expect(before).toBe(1);
    // Eased, it is quickest in the middle: quicker than a steady swing, but no jump.
    expect(fastest).toBeGreaterThan(DT / STACKING.swing);
    expect(fastest).toBeLessThan((2 * DT) / STACKING.swing);
    // And back again the other way.
    game.press("left");
    game.run(STACKING.swing / 2);
    expect(game.look().stop).toBeGreaterThan(0.2);
    expect(game.look().stop).toBeLessThan(0.8);
    game.run(STACKING.swing / 2 + DT);
    expect(game.look().stop).toBe(0);
    // The plate travels above the tallest tower with the tallest block under it, and under the rail.
    const tallest = Math.max(...STACKING.rounds.map((round) => Math.max(...round.heights))) * Math.max(...Object.values(BLOCK_SIZE.high));
    expect(CARRY.hang - Math.max(...Object.values(BLOCK_SIZE.high))).toBeGreaterThan(tallest + 0.3);
    expect(CARRY.hang).toBeLessThan(CRANE.height + JIB.rail - 2);
  });

  it("comes down to a block before it lifts it, and lets a block go before it rises again", () => {
    const game = crane(1, 5);
    const next = nextNeeded(game.state())!;
    expect(next.from).not.toBeNull();
    game.swingTo(next.from!);
    const high = BLOCK_SIZE.high[next.block.shape];

    // Lower over the block: the hook comes down empty while the block waits on its spot, then goes up with it.
    game.press("down");
    expect(game.state().hook.holding).toEqual(next.block);
    let look = game.look();
    expect(look.block).toBeNull();
    expect(look.waiting).toEqual(next.block);
    expect(look.waitingAt).toBe(next.from);
    expect(look.hang).toBe(CARRY.hang);
    let before = look.hang;
    game.run(STACKING.drop / 2 - DT, (each) => {
      expect(each.block).toBeNull();
      expect(each.waiting).toEqual(next.block);
      expect(each.hang).toBeLessThanOrEqual(before);
      // The plate never goes into the block it comes down on.
      expect(each.hang).toBeGreaterThanOrEqual(high - 1e-9);
      before = each.hang;
    });
    expect(before).toBeLessThan(high + 0.2);
    game.run(2 * DT);
    look = game.look();
    expect(look.block).toEqual(next.block);
    expect(look.waiting).toBeNull();
    before = look.hang;
    game.run(STACKING.drop / 2, (each) => {
      expect(each.block).toEqual(next.block);
      expect(each.hang).toBeGreaterThanOrEqual(before);
      before = each.hang;
    });
    expect(before).toBe(CARRY.hang);
    /** Where a block is drawn just now. */
    const drawnAt = (block: Block) => {
      const places: BlockPlace[] = [];
      const count = blocksNow(game.memory, game.state(), game.look(), places);
      return places.slice(0, count).find((each) => named(each.block) === named(block))!;
    };
    // Carried, the block hangs under the hook's plate: its top at the plate, its foot its own height below.
    expect(drawnAt(next.block).base).toBeCloseTo(CARRY.hang - high, 9);
    expect(drawnAt(next.block).stop).toBe(next.from);

    // Over the tower, it comes down with the block, lets it go on the pad, and goes up empty.
    const tower = game.state().yard.length + next.place;
    game.swingTo(tower);
    const pressed = game.state().played;
    game.press("down");
    expect(game.state().pad[next.place]).toEqual([next.block]);
    expect(game.look().block).toEqual(next.block);
    before = CARRY.hang;
    game.run(STACKING.drop / 2 - DT, (each) => {
      expect(each.block).toEqual(next.block);
      expect(each.hang).toBeLessThanOrEqual(before);
      expect(each.hang).toBeGreaterThanOrEqual(high - 1e-9);
      before = each.hang;
    });
    expect(before).toBeLessThan(high + 0.2);
    game.run(2 * DT);
    expect(game.look().block).toBeNull();
    expect(game.look().waiting).toBeNull();
    game.run(STACKING.drop / 2);
    expect(game.look().hang).toBe(CARRY.hang);
    // The drawing remembers where it landed and when it was let go: its wobble counts from then.
    expect(game.memory.landed).toEqual({ place: next.place, level: 0, at: expect.closeTo(pressed + STACKING.drop / 2, 6) });

    // The next block on that tower is let go on top of the first, not on the ground.
    const second = nextNeeded(game.state())!;
    expect(second.place).toBe(next.place);
    expect(second.height).toBe(1);
    game.swingTo(second.from!);
    game.press("down");
    game.run(STACKING.drop + DT);
    game.swingTo(tower);
    game.press("down");
    let lowest = Infinity;
    game.run(STACKING.drop + DT, (each) => (lowest = Math.min(lowest, each.hang)));
    expect(lowest).toBeCloseTo(high + BLOCK_SIZE.high[second.block.shape], 1);
    expect(lowest).toBeGreaterThanOrEqual(high + BLOCK_SIZE.high[second.block.shape] - 1e-9);
    expect(game.memory.landed).toMatchObject({ place: next.place, level: 1 });
    // Drawn, the first stands on the pad and the second right on top of it: not in it, and not in the air over it.
    game.run(WOBBLE.time + DT);
    expect(drawnAt(next.block)).toMatchObject({ stop: tower, base: 0 });
    expect(drawnAt(second.block).stop).toBe(tower);
    expect(drawnAt(second.block).base).toBeCloseTo(high, 9);
  });

  it("lights the block wanted next while it waits, and only once it hangs on the hook the place it goes", () => {
    for (const round of [1, 2, 3]) {
      for (const seed of [2, 5, 9]) {
        const game = crane(round, seed);
        expect(craneLight(game.state())).toBeNull();
        const lit = () => craneLight({ ...game.state(), lit: true });
        for (let next = nextNeeded(game.state()); next !== null; next = nextNeeded(game.state())) {
          const half = BLOCK_SIZE.high[next.block.shape] / 2;
          expect(lit()).toEqual({ block: next.block, stop: next.from, middle: half });
          game.swingTo(next.from!);
          game.press("down");
          game.run(STACKING.drop + DT);
          const under = stackHeight(game.state().pad[next.place].map((block) => block.shape));
          const tower = game.state().yard.length + next.place;
          expect(lit()).toEqual({ block: null, stop: tower, middle: under + half });
          game.swingTo(tower);
          game.press("down");
          game.run(STACKING.drop + DT);
        }
        // The picture is built: nothing is lit.
        expect(lit()).toBeNull();
      }
    }
  });

  it("carries a block that is not the next one back to its spot, and draws every block once all the while", () => {
    const game = crane(2, 9);
    const places: BlockPlace[] = [];
    const all = blocksOf(game.state()).map(named).sort();
    expect(all).toHaveLength(game.state().yard.length);
    /** Every block of the round is drawn, once, and no two in the same place. */
    const drawnOnce = (look: HookNow, state: StackState) => {
      const count = blocksNow(game.memory, state, look, places);
      const drawn = places.slice(0, count);
      expect(drawn.map((each) => named(each.block)).sort()).toEqual(all);
      for (const one of drawn) {
        for (const other of drawn) {
          if (one === other || Math.abs(one.stop - other.stop) > 0.7) continue;
          const [low, up] = one.base < other.base ? [one, other] : [other, one];
          expect(up.base, `${named(up.block)} on ${named(low.block)}`).toBeGreaterThanOrEqual(low.base + BLOCK_SIZE.high[low.block.shape] - 1e-6);
        }
      }
    };
    // A block the picture does not want next on the first tower: lift it and try it there.
    const next = nextNeeded(game.state())!;
    const from = game.state().yard.findIndex((block) => block !== null && named(block) !== named(next.block) && named(block) !== named(game.state().plan[next.place][0]));
    const wrong = game.state().yard[from]!;
    while (game.state().hook.stop !== from) {
      game.press("right");
      game.run(STACKING.swing + DT, drawnOnce);
    }
    game.press("down");
    game.run(STACKING.drop + DT, drawnOnce);
    expect(game.look().block).toEqual(wrong);
    const tower = game.state().yard.length + next.place;
    while (game.state().hook.stop !== tower) {
      game.press("right");
      game.run(STACKING.swing + DT, drawnOnce);
    }
    game.press("down");
    // The rules have it back on its spot at once; the hook still has to carry it there.
    expect(game.state().yard[from]).toEqual(wrong);
    expect(game.state().hook.stop).toBe(from);
    let look = game.look();
    expect(look.block).toEqual(wrong);
    expect(look.stop).toBe(tower);
    expect(look.hang).toBe(CARRY.hang);
    let before = look.stop;
    let lowest = Infinity;
    let carried = 0;
    game.run(STACKING.back + DT, (each, state) => {
      drawnOnce(each, state);
      expect(each.stop).toBeLessThanOrEqual(before);
      before = each.stop;
      lowest = Math.min(lowest, each.hang);
      if (each.block) carried += DT;
      // It comes down only once it is over the spot.
      if (each.stop > from + 1e-9) expect(each.hang).toBe(CARRY.hang);
    });
    look = game.look();
    expect(look.stop).toBe(from);
    expect(look.block).toBeNull();
    expect(look.hang).toBe(CARRY.hang);
    expect(lowest).toBeCloseTo(BLOCK_SIZE.high[wrong.shape], 1);
    // It is carried most of the way through, and let go before the hook is free again.
    expect(carried).toBeGreaterThan(STACKING.back * 0.6);
    expect(carried).toBeLessThan(STACKING.back * 0.95);

    // A new picture starts the drawing afresh: nothing is moving, nothing has landed.
    const fresh = startStack(3, 4, 0);
    watchCrane(game.memory, fresh);
    expect(game.memory.landed).toBeNull();
    expect(hookNow(game.memory, fresh, newHookNow())).toMatchObject({ stop: 0, hang: CARRY.hang, block: null, waiting: null });
  });

  it("wobbles a placed block a little and then holds it still", () => {
    expect(blockWobble(0)).toBe(0);
    expect(blockWobble(-1)).toBe(0);
    let most = 0;
    let least = 0;
    let early = 0;
    let late = 0;
    for (let since = 0; since <= 2; since += 1 / 240) {
      const lean = blockWobble(since);
      // Never past six degrees either way.
      expect(Math.abs(lean)).toBeLessThanOrEqual(6 * DEGREE);
      most = Math.max(most, lean);
      least = Math.min(least, lean);
      if (since < 0.6) early = Math.max(early, Math.abs(lean));
      else late = Math.max(late, Math.abs(lean));
      // Still for good within 1.2 seconds.
      if (since >= 1.2) expect(lean).toBe(0);
      // No jerk from one frame to the next.
      expect(Math.abs(lean - blockWobble(since + 1 / 240))).toBeLessThan(0.6 * DEGREE);
    }
    // It rocks both ways, enough to see, and dies away.
    expect(most).toBeGreaterThan(3 * DEGREE);
    expect(least).toBeLessThan(-1.5 * DEGREE);
    expect(late).toBeLessThan(early / 2);
    expect(late).toBeGreaterThan(0);
  });

  it("rocks a wobbling block on its bottom edge, never into the block under it", () => {
    const half = BLOCK_SIZE.wide / 2;
    expect(rockBlock(0, half)).toEqual({ x: 0, y: 0 });
    for (const lean of [-6, -3, -0.5, 0.5, 3, 6].map((degrees) => degrees * DEGREE)) {
      const shift = rockBlock(lean, half);
      // The four corners of its square side, turned by the lean about its base's middle and then shifted.
      const corners = [
        [-half, 0],
        [half, 0],
        [half, BLOCK_SIZE.wide],
        [-half, BLOCK_SIZE.wide],
      ].map(([x, y]) => ({ x: x * Math.cos(lean) - y * Math.sin(lean) + shift.x, y: x * Math.sin(lean) + y * Math.cos(lean) + shift.y }));
      const lowest = Math.min(...corners.map((corner) => corner.y));
      expect(lowest).toBeCloseTo(0, 9);
      // The edge it rocks on stays where it stood.
      const edge = corners.find((corner) => Math.abs(corner.y) < 1e-9)!;
      expect(Math.abs(edge.x)).toBeCloseTo(half, 9);
      expect(shift.y).toBeGreaterThan(0);
    }
  });

  it("stands the picture's board behind the yard, clear of the towers and of the hook's row", () => {
    for (const round of [1, 2, 3]) {
      const state = startStack(round, 3, 0);
      const board = planBoardSpot(state);
      // North of the row, by more than half a block and the board's own thickness.
      expect(board.z).toBeLessThan(CRANE_PLOT.line.z - BLOCK_SIZE.deep / 2 - 0.5);
      // Behind the yard's blocks, which are low, and not behind the towers, which would hide it.
      const firstTower = stopSpot(state.yard.length).x;
      expect(board.x + PLAN_BOARD.wide / 2).toBeLessThan(firstTower - BLOCK_SIZE.wide / 2);
      expect(board.x - PLAN_BOARD.wide / 2).toBeGreaterThan(CRANE_PLOT.ground.west);
      // It faces the controls.
      expect(Math.cos(board.yaw)).toBeCloseTo(1, 9);
      expect(CONTROL_SPOTS.stacking.z).toBeGreaterThan(board.z);
    }
  });
});

// ---------------------------------------------------------------------------
// Weighbridge
// ---------------------------------------------------------------------------

describe("the crane while no game is on", () => {
  it("holds the first block of the waiting picture up on its hook over the first spot of the yard, out of everyone's reach", () => {
    const places: BlockPlace[] = [];
    expect(craneAtRest(places)).toBe(1);
    const [held] = places;
    const wanted = nextNeeded(TOWN_REST.stacking);
    expect(held.block).toEqual(wanted?.block);
    expect(held.block).toEqual(TOWN_REST.stacking.plan[0][0]);
    // It hangs under the plate at its riding height, straight and still.
    expect(held.stop).toBe(0);
    expect(held.base).toBeCloseTo(CARRY.hang - BLOCK_SIZE.high[held.block.shape], 9);
    expect(held.lean).toBe(0);
    // A block as tall as it is wide, to be seen from across the plot, rather than a flat brick or a roof.
    expect(BLOCK_SIZE.high[held.block.shape]).toBeGreaterThanOrEqual(BLOCK_SIZE.wide);
    // Milo cannot jump up to it, ears and all, and the digger's roof and folded arm pass under it.
    const jump = PLAYER.jumpSpeed ** 2 / (2 * PLAYER.gravity);
    expect(held.base).toBeGreaterThan(2 * PLAYER.centerHeight + jump + 0.5);
    expect(held.base).toBeGreaterThan(Math.max(CAB.roof, ARM.pivot.y + ARM.length) + 1);
    // Asked again it writes over the same place rather than making another.
    expect(craneAtRest(places)).toBe(1);
    expect(places).toHaveLength(1);
    expect(places[0]).toBe(held);
  });

  it("marks the ground for the round that waits, and for the game's own once one is on", () => {
    expect(stackShown(null)).toBe(TOWN_REST.stacking);
    const game = startStack(2, 7, 0);
    expect(stackShown(game)).toBe(game);
  });
});

describe("the pipe yard while no game is on", () => {
  it("lays the yard that waits, and the game's own once one is on", () => {
    expect(yardShown(null)).toBe(TOWN_REST.piping.board);
    const game = startPipes(2, 7, 0);
    expect(yardShown(game)).toBe(game.board);
    expect(yardShown(game)).not.toBe(TOWN_REST.piping.board);
  });
});

describe("the weighbridge's beam in play", () => {
  it("tilts the beam towards the heavier side and levels it when the sides weigh the same", () => {
    const LONG = 10;
    // Mabel's load is on the left pan (-x): heavier, it goes down, which is a turn that lifts the right.
    expect(beamTilt(5, 2, LONG)).toBeGreaterThan(0);
    expect(beamTilt(3, 5, LONG)).toBeLessThan(0);
    for (let weight = 1; weight <= WEIGHING.most; weight++) {
      expect(beamTilt(weight, weight, LONG)).toBe(0);
      for (let bricks = 0; bricks <= WEIGHING.most; bricks++) {
        const tilt = beamTilt(weight, bricks, LONG);
        expect(Math.sign(tilt)).toBe(Math.sign(weight - bricks));
        // Never past twelve degrees, and far enough to see for a single brick too many or too few.
        expect(Math.abs(tilt)).toBeLessThanOrEqual(12 * DEGREE + 1e-12);
        if (weight !== bricks) expect(Math.abs(tilt)).toBeGreaterThanOrEqual(5 * DEGREE);
        // The same either way round.
        expect(beamTilt(bricks, weight, LONG)).toBeCloseTo(-tilt, 12);
        expect(restTilt(weight, bricks)).toBe(tilt);
      }
    }
    // The further out, the further down, until it rests on its stop at twelve degrees.
    expect(restTilt(4, 3)).toBeLessThan(restTilt(5, 3));
    expect(restTilt(5, 3)).toBeLessThan(restTilt(6, 3));
    expect(restTilt(6, 3)).toBeCloseTo(12 * DEGREE, 12);
    expect(restTilt(12, 0)).toBeCloseTo(12 * DEGREE, 12);
  });

  it("eases the beam from where it was to where it comes to rest", () => {
    const from = restTilt(5, 3);
    const to = restTilt(5, 5);
    expect(beamTilt(5, 5, 0, from)).toBe(from);
    expect(beamTilt(5, 5, -1, from)).toBe(from);
    let before = from;
    let fastest = 0;
    for (let since = DT; since <= WEIGHING.swing + DT; since += DT) {
      const tilt = beamTilt(5, 5, since, from);
      expect(tilt).toBeLessThanOrEqual(before);
      expect(tilt).toBeGreaterThanOrEqual(to);
      fastest = Math.max(fastest, before - tilt);
      before = tilt;
    }
    expect(before).toBe(to);
    expect(beamTilt(5, 5, WEIGHING.swing, from)).toBe(to);
    // Gently off and gently home: quicker in the middle than a steady swing would be.
    expect(fastest).toBeGreaterThan(((from - to) * DT) / WEIGHING.swing);
    expect(beamTilt(5, 5, DT, from)).toBeGreaterThan(from - ((from - to) * DT) / WEIGHING.swing);
    // It has come to rest before the rules rest on a level scale.
    expect(WEIGHING.swing).toBeLessThan(WEIGHING.rest);
  });

  it("hangs each pan from its own end of the beam", () => {
    const { beamHalf, pivot } = SCALE_FRAME;
    expect(panPin(-1, 0)).toEqual({ x: -beamHalf, y: pivot });
    expect(panPin(1, 0)).toEqual({ x: beamHalf, y: pivot });
    for (const tilt of [-12, -6, 6, 12].map((degrees) => degrees * DEGREE)) {
      const left = panPin(-1, tilt);
      const right = panPin(1, tilt);
      // The ends of the beam stay its half-length from the pivot, opposite one another.
      expect(Math.hypot(left.x, left.y - pivot)).toBeCloseTo(beamHalf, 9);
      expect(left.x).toBeCloseTo(-right.x, 9);
      expect(left.y - pivot).toBeCloseTo(-(right.y - pivot), 9);
      // A tilt above nothing lowers the left pan, Mabel's.
      expect(Math.sign(pivot - left.y)).toBe(Math.sign(tilt));
    }
  });
});

// ---------------------------------------------------------------------------
// Ramp Roll
// ---------------------------------------------------------------------------

const FOOT_AT = RAMP_RUN.foot / 2;
/** How far the barrel's middle is from the line of the board's underside, lying on the board. */
const ON_BOARD = RAMP_BOARD.thick + BARREL.radius;

function rollOn(state: RollState, seconds: number): RollState {
  let s = state;
  const until = s.time + seconds;
  while (s.time < until - 1e-9) s = tickRoll(s, Math.min(until, s.time + DT)).state;
  return s;
}

describe("the barrel in play", () => {
  it("rolls the barrel down the ramp and along to where the rules stop it", () => {
    for (let notch = 1; notch <= 5; notch++) {
      let state = rollOn(startRoll(2, 11, 0), DT);
      for (let i = 1; i < notch; i++) state = pressRoll(state, "up").state;
      expect(state.notch).toBe(notch);
      const tilt = rampTilt(notch);
      // Waiting at the top of the board, lying on it.
      const top = barrelPose(state, tilt);
      expect(top.y, String(notch)).toBeCloseTo(ROLLING.ramp * Math.sin(tilt) + ON_BOARD * Math.cos(tilt), 9);
      expect(top.z, String(notch)).toBeCloseTo(FOOT_AT - ROLLING.ramp * Math.cos(tilt) + ON_BOARD * Math.sin(tilt), 9);
      expect(top.spin).toBe(0);

      state = pressRoll(state, "go").state;
      expect(state.phase).toBe("roll");
      let before = { ...top };
      let went = barrelAt(state).along;
      while (state.phase === "roll") {
        state = rollOn(state, DT);
        const pose = barrelPose(state, tilt);
        const at = barrelAt(state);
        // Down and along, never back, and no further in a frame than the rules roll it.
        expect(pose.z).toBeGreaterThanOrEqual(before.z - 1e-9);
        expect(Math.hypot(pose.z - before.z, pose.y - before.y)).toBeLessThanOrEqual(1.5 * Math.abs(at.along - went) + 1e-6);
        // Never into the ground, nor into the board.
        expect(pose.y).toBeGreaterThanOrEqual(BARREL.radius - 1e-9);
        if (pose.z < FOOT_AT) expect((pose.z - FOOT_AT) * Math.sin(tilt) + pose.y * Math.cos(tilt)).toBeGreaterThanOrEqual(ON_BOARD - 1e-6);
        // It turns as far as it has rolled.
        expect(pose.spin).toBeCloseTo(at.turn / BARREL.radius, 9);
        expect(pose.spin).toBeGreaterThanOrEqual(before.spin);
        before = { ...pose };
        went = at.along;
      }
      // At rest where the rules stop it: in the cart, on its floor, or on the ground at another mark.
      expect(state.rolled).toBe(notch);
      const rest = barrelPose(state, tilt);
      expect(rest.z).toBeCloseTo(FOOT_AT + rollDistance(notch), 9);
      expect(rest.y).toBeCloseTo(BARREL.radius + (notch === state.target ? CART.floor : 0), 9);
    }
  });

  it("keeps the barrel on the board as the board is raised, and lifts it over the cart's floor", () => {
    const waiting = rollOn(startRoll(2, 11, 0), DT);
    for (let tilt = rampTilt(1); tilt <= rampTilt(5); tilt += 0.01) {
      const pose = barrelPose(waiting, tilt);
      // Its middle stays the ramp's length up the slope from the hinge, lying on the board.
      expect(-(pose.z - FOOT_AT) * Math.cos(tilt) + pose.y * Math.sin(tilt)).toBeCloseTo(ROLLING.ramp, 9);
      expect((pose.z - FOOT_AT) * Math.sin(tilt) + pose.y * Math.cos(tilt)).toBeCloseTo(ON_BOARD, 9);
    }
    // Rolled from a notch above the cart's, the barrel goes through the cart, over its floor, and on.
    let seed = 1;
    while (startRoll(2, seed, 0).target > 3) seed += 1;
    let state = rollOn(startRoll(2, seed, 0), DT);
    const target = state.target;
    for (let i = 1; i < target + 1; i++) state = pressRoll(state, "up").state;
    state = pressRoll(state, "go").state;
    const cart = FOOT_AT + rollDistance(target);
    let over = 0;
    let highest = 0;
    while (state.phase === "roll") {
      state = rollOn(state, DT);
      const pose = barrelPose(state, rampTilt(state.notch));
      if (Math.abs(pose.z - cart) < CART.long / 2 - 0.15) {
        over += 1;
        expect(pose.y).toBeCloseTo(BARREL.radius + CART.floor, 9);
      } else if (pose.z > FOOT_AT + 1 && Math.abs(pose.z - cart) > CART.long / 2 + 0.2) {
        expect(pose.y).toBeCloseTo(BARREL.radius, 9);
      }
      if (pose.z > FOOT_AT + 1) highest = Math.max(highest, pose.y);
    }
    expect(over).toBeGreaterThan(2);
    expect(highest).toBeCloseTo(BARREL.radius + CART.floor, 9);
    // It came to rest on the ground, a mark past the cart.
    expect(barrelPose(state, rampTilt(state.notch)).y).toBeCloseTo(BARREL.radius, 9);
  });

  it("numbers the post with the notches a round has, and with every notch while no game is on", () => {
    expect(notchesShown(null)).toBe(RAMP_FRAME.notches.length);
    ROLLING.rounds.forEach((round, i) => {
      expect(notchesShown(startRoll(i + 1, 3, 0)), `round ${i + 1}`).toBe(round.notches);
    });
    // The first round's ramp goes no higher than its third notch, and the post numbers no more than that: a 4 and a 5 up there would say otherwise.
    const first = startRoll(1, 3, 0);
    let top = first;
    for (let i = 0; i < 6; i++) top = pressRoll(top, "up").state;
    expect(top.notch).toBe(3);
    expect(notchesShown(top)).toBe(top.notch);
    expect(notchesShown(first)).toBeLessThan(RAMP_FRAME.notches.length);
  });
});

// ---------------------------------------------------------------------------
// Pipe Tunnels
// ---------------------------------------------------------------------------

const TURNS = [0, 1, 2, 3] as const;
/** The turn at which a straight pipe runs west to east, and the turn at which it does not. */
const EAST_WEST = TURNS.find((turn) => [1, 3].every((side) => openings({ kind: "straight", turn }).includes(side as 1 | 3)))!;
const NORTH_SOUTH = ((EAST_WEST + 1) % 4) as PipeTile["turn"];

/** A yard of one row of straight pipes from the tap to the fountain, each turned as given. */
function row(turns: readonly PipeTile["turn"][], path: readonly number[]): PipeBoard {
  return { across: turns.length, down: 1, tiles: turns.map((turn) => ({ kind: "straight", turn })), from: { cell: 0, side: 3 }, to: { cell: turns.length - 1, side: 1 }, path };
}

describe("the water in the pipes", () => {
  it("runs the water tile by tile along the wet pipes", () => {
    const board = row([EAST_WEST, EAST_WEST, EAST_WEST], [0, 1, 2]);
    expect(joined(board)).toBe(true);
    expect(waterSteps(board)).toEqual([1, 2, 3]);
    let water = waterReach(newWater(), board, 0);
    expect([0, 1, 2].map((cell) => wet(water, cell))).toEqual([false, false, false]);
    expect(sprayOn(water, board)).toBe(false);
    // A tile every `flow` seconds, the nearest to the tap first, and the fountain when the last is wet. Half a frame on, so that no check falls on the very moment a tile fills.
    water = waterReach(water, board, DT / 2);
    const frames = Math.round(PIPING.flow / DT);
    expect(frames * DT).toBeCloseTo(PIPING.flow, 9);
    for (let tiles = 1; tiles <= 3; tiles++) {
      for (let frame = 0; frame < frames; frame++) {
        expect([0, 1, 2].filter((cell) => wet(water, cell))).toHaveLength(tiles - 1);
        expect(sprayOn(water, board)).toBe(false);
        water = waterReach(water, board, DT);
      }
      expect([0, 1, 2].map((cell) => wet(water, cell))).toEqual([0, 1, 2].map((cell) => cell < tiles));
    }
    expect(sprayOn(water, board)).toBe(true);
    // It runs no further than the pipes carry it, however long it runs, and nothing happens while the game is held.
    for (let t = 0; t < 2; t += DT) water = waterReach(water, board, DT);
    expect(water.front).toBe(3);
    expect(waterReach(water, board, 0).front).toBe(3);
    expect(sprayOn(water, board)).toBe(true);
  });

  it("stops the water where a pipe is turned away, and runs it on from there when the pipe is turned back", () => {
    const path = [0, 1, 2];
    const shut = row([EAST_WEST, NORTH_SOUTH, EAST_WEST], path);
    expect(waterSteps(shut)).toEqual([1, 0, 0]);
    let water = newWater();
    for (let t = 0; t < 3; t += DT) water = waterReach(water, shut, DT);
    expect([0, 1, 2].map((cell) => wet(water, cell))).toEqual([true, false, false]);
    expect(sprayOn(water, shut)).toBe(false);

    // The middle pipe turned to carry it: the first tile stays wet, and the water runs on from there.
    const open = row([EAST_WEST, EAST_WEST, EAST_WEST], path);
    water = waterReach(water, open, DT);
    expect([0, 1, 2].map((cell) => wet(water, cell))).toEqual([true, false, false]);
    for (let t = 0; t < PIPING.flow; t += DT) water = waterReach(water, open, DT);
    expect([0, 1, 2].map((cell) => wet(water, cell))).toEqual([true, true, false]);
    expect(sprayOn(water, open)).toBe(false);
    for (let t = 0; t < PIPING.flow; t += DT) water = waterReach(water, open, DT);
    expect([0, 1, 2].map((cell) => wet(water, cell))).toEqual([true, true, true]);
    expect(sprayOn(water, open)).toBe(true);

    // Turned away again: the tiles beyond it are dry at once, the first still wet.
    water = waterReach(water, row([EAST_WEST, NORTH_SOUTH, EAST_WEST], path), DT);
    expect([0, 1, 2].map((cell) => wet(water, cell))).toEqual([true, false, false]);

    // The tap's own pipe turned away: all dry.
    water = waterReach(water, row([NORTH_SOUTH, NORTH_SOUTH, EAST_WEST], path), DT);
    expect([0, 1, 2].map((cell) => wet(water, cell))).toEqual([false, false, false]);

    // A new yard starts dry, and fills from its tap.
    for (let t = 0; t < 3; t += DT) water = waterReach(water, open, DT);
    expect(wet(water, 2)).toBe(true);
    const next = row([EAST_WEST, EAST_WEST, EAST_WEST], [0, 1, 2]);
    water = waterReach(water, next, DT);
    expect([0, 1, 2].map((cell) => wet(water, cell))).toEqual([false, false, false]);
    for (let t = 0; t < PIPING.flow + DT; t += DT) water = waterReach(water, next, DT);
    expect([0, 1, 2].map((cell) => wet(water, cell))).toEqual([true, false, false]);
  });

  it("lets the water fall back to a pipe as it is turned, and run on from there again when the pipe still carries it", () => {
    // A tee under the tap that carries the water east at two turns running: turned from one to the other, it never stops carrying.
    const first = TURNS.find((turn) => [turn, (turn + 1) % 4].every((each) => [0, 1].every((side) => openings({ kind: "tee", turn: each as PipeTile["turn"] }).includes(side as 0 | 1))))!;
    expect(first).toBeDefined();
    const path = [0, 1];
    const yard = (tee: number): PipeBoard => ({
      across: 2,
      down: 1,
      tiles: [
        { kind: "tee", turn: (tee % 4) as PipeTile["turn"] },
        { kind: "straight", turn: EAST_WEST },
      ],
      from: { cell: 0, side: 0 },
      to: { cell: 1, side: 1 },
      path,
    });
    const before = yard(first);
    const turned = yard(first + 1);
    expect(waterSteps(before)).toEqual([1, 2]);
    expect(waterSteps(turned)).toEqual([1, 2]);
    let water = newWater();
    for (let t = 0; t < 3; t += DT) water = waterReach(water, before, DT);
    expect([0, 1].map((cell) => wet(water, cell))).toEqual([true, true]);
    expect(sprayOn(water, before)).toBe(true);

    // Turned: the water is back before the tee at once, and the fountain stops...
    water = waterReach(water, turned, DT);
    expect([0, 1].map((cell) => wet(water, cell))).toEqual([false, false]);
    expect(sprayOn(water, turned)).toBe(false);
    // ...and then it runs through again, a tile at a time.
    for (let t = 0; t < PIPING.flow; t += DT) water = waterReach(water, turned, DT);
    expect([0, 1].map((cell) => wet(water, cell))).toEqual([true, false]);
    for (let t = 0; t < PIPING.flow; t += DT) water = waterReach(water, turned, DT);
    expect([0, 1].map((cell) => wet(water, cell))).toEqual([true, true]);
    expect(sprayOn(water, turned)).toBe(true);
  });

  it("turns a tile a quarter turn clockwise at a time, and never back", () => {
    // From its first way to one quarter turn on, in the time the rules give a turn.
    let drawn = 0;
    let before = drawn;
    for (let t = 0; t < PIPING.turn + DT; t += DT) {
      drawn = tileTurn(drawn, 1, DT);
      expect(drawn).toBeGreaterThanOrEqual(before);
      expect(drawn - before).toBeLessThanOrEqual(DT / PIPING.turn + 1e-9);
      before = drawn;
    }
    expect(drawn).toBe(1);
    expect(tileTurn(drawn, 1, DT)).toBe(1);
    // Half way through a turn it is half way round.
    drawn = 1;
    for (let t = 0; t < PIPING.turn / 2 - DT / 2; t += DT) drawn = tileTurn(drawn, 2, DT);
    expect(drawn).toBeGreaterThan(1.3);
    expect(drawn).toBeLessThan(1.7);
    // From three quarters round it goes on to the full turn, which is its first way again, not back the long way.
    drawn = 3;
    for (let t = 0; t < PIPING.turn + DT; t += DT) {
      const next = tileTurn(drawn, 0, DT);
      expect(next).toBeGreaterThanOrEqual(drawn);
      drawn = next;
    }
    expect(drawn % 4).toBe(0);
    // Held, nothing turns.
    expect(tileTurn(1.5, 2, 0)).toBe(1.5);
  });

  it("lays the tiles of a yard out round its middle, the first row to the north", () => {
    for (const { across, down } of PIPING.rounds) {
      const board = { across, down };
      const first = tileSpot(board, 0);
      const last = tileSpot(board, across * down - 1);
      // Square about the yard's middle, the first tile at the north-west corner.
      expect(first.x + last.x).toBeCloseTo(2 * PIPE_YARD.x, 9);
      expect(first.z + last.z).toBeCloseTo(2 * PIPE_YARD.z, 9);
      expect(first.x).toBeCloseTo(PIPE_YARD.x - ((across - 1) * PIPE_YARD.cell) / 2, 9);
      expect(first.z).toBeCloseTo(PIPE_YARD.z - ((down - 1) * PIPE_YARD.cell) / 2, 9);
      for (let cell = 0; cell < across * down; cell++) {
        const spot = tileSpot(board, cell);
        // A cell from its neighbours, east along a row and south from row to row.
        if (cell % across > 0) expect(spot.x - tileSpot(board, cell - 1).x).toBeCloseTo(PIPE_YARD.cell, 9);
        if (cell >= across) expect(spot.z - tileSpot(board, cell - across).z).toBeCloseTo(PIPE_YARD.cell, 9);
        // All of it inside the trench dug for it.
        expect(spot.x - PIPE_YARD.cell / 2).toBeGreaterThanOrEqual(PIPE_YARD.ground.west);
        expect(spot.x + PIPE_YARD.cell / 2).toBeLessThanOrEqual(PIPE_YARD.ground.east);
        expect(spot.z - PIPE_YARD.cell / 2).toBeGreaterThanOrEqual(PIPE_YARD.ground.north);
        expect(spot.z + PIPE_YARD.cell / 2).toBeLessThanOrEqual(PIPE_YARD.ground.south);
      }
    }
  });

  it("finds the tile under a tap, and none off the yard", () => {
    for (const { across, down } of PIPING.rounds) {
      const board = { across, down };
      for (let cell = 0; cell < across * down; cell++) {
        const spot = tileSpot(board, cell);
        // Its middle, and just inside each of its four edges.
        expect(tileAt(board, spot.x, spot.z)).toBe(cell);
        for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, -1]]) {
          expect(tileAt(board, spot.x + dx * (PIPE_YARD.cell / 2 - 0.01), spot.z + dz * (PIPE_YARD.cell / 2 - 0.01)), `tile ${cell} by ${dx}, ${dz}`).toBe(cell);
        }
      }
      // A hair past the yard's four edges, and far from it: no tile.
      const first = tileSpot(board, 0);
      const last = tileSpot(board, across * down - 1);
      const out = PIPE_YARD.cell / 2 + 0.01;
      expect(tileAt(board, first.x - out, first.z)).toBe(-1);
      expect(tileAt(board, first.x, first.z - out)).toBe(-1);
      expect(tileAt(board, last.x + out, last.z)).toBe(-1);
      expect(tileAt(board, last.x, last.z + out)).toBe(-1);
      expect(tileAt(board, PIPE_YARD.x + 40, PIPE_YARD.z)).toBe(-1);
      expect(tileAt(board, Number.NaN, PIPE_YARD.z)).toBe(-1);
    }
  });
});

// ---------------------------------------------------------------------------
// Shapes that come in many forms
// ---------------------------------------------------------------------------

describe("the pieces that come in many forms", () => {
  it("builds each form of a piece once, and lets go of them all together", () => {
    const built: string[] = [];
    let gone = 0;
    const shapes = shapesOf((length: number, numbered: boolean) => {
      built.push(`${length} ${numbered}`);
      const geometry = new THREE.BufferGeometry();
      geometry.addEventListener("dispose", () => gone++);
      return geometry;
    });
    const three = shapes.of(3, true);
    // Asked for again, it is the very same one.
    expect(shapes.of(3, true)).toBe(three);
    expect(shapes.of(3, false)).not.toBe(three);
    expect(shapes.of(4, true)).not.toBe(three);
    expect(shapes.of(4, true)).toBe(shapes.of(4, true));
    expect(built).toEqual(["3 true", "3 false", "4 true"]);
    // Let go of, every one is disposed of once, and built afresh if it is wanted again.
    shapes.dispose();
    expect(gone).toBe(3);
    expect(shapes.of(3, true)).not.toBe(three);
    expect(built).toHaveLength(4);
    shapes.dispose();
    expect(gone).toBe(4);
  });
});

// ---------------------------------------------------------------------------
// Bridge Builder
// ---------------------------------------------------------------------------

/** A round of Bridge Builder driven straight up the road until Hazel begins to measure the ditch ahead. */
function toTheDitch(state: BridgeState): BridgeState {
  let s = state;
  for (let i = 0; i < 60 * 60 && s.phase !== "measure"; i++) {
    // Up to the posts and then off the pedal, to stand still at the edge.
    const ahead = along(TOWN_BRIDGE, s.kart.x, s.kart.z);
    const near = s.ditches[s.at].along - ahead < BRIDGING.edge - 0.4;
    s = tickBridge(s, s.time + DT, { ...IDLE, throttle: near ? 0 : 1 }, TOWN_BRIDGE).state;
  }
  expect(s.phase).toBe("measure");
  return s;
}

function bridgeOn(state: BridgeState, seconds: number, each?: (state: BridgeState) => void): BridgeState {
  let s = state;
  const until = s.time + seconds;
  while (s.time < until - 1e-9) {
    s = tickBridge(s, Math.min(until, s.time + DT), IDLE, TOWN_BRIDGE).state;
    each?.(s);
  }
  return s;
}

describe("the ditches, the rod and the planks in play", () => {
  it("sets a ditch across the new road at its near edge, and the next plank where the last one ends", () => {
    const state = startBridge(3, 5, 0, TOWN_BRIDGE);
    expect(state.ditches).toHaveLength(NEW_ROAD.ditches.length);
    state.ditches.forEach((ditch, i) => {
      const near = ditchFrame(TOWN_BRIDGE, ditch.along);
      expect(near.x).toBeCloseTo(NEW_ROAD.x, 9);
      expect(near.z).toBeCloseTo(NEW_ROAD.z - NEW_ROAD.ditches[i], 9);
      expect(near.y).toBe(TOWN_ROADS.support(near.x, near.z));
      expect(near.yaw).toBe(NEW_ROAD.yaw);
      // It is where the rules measure along the road, in the middle of it.
      expect(along(TOWN_BRIDGE, near.x, near.z)).toBeCloseTo(ditch.along, 9);
      // What is built from the near edge along its own +z lies up the road from there.
      const far = new THREE.Vector3(0, 0, ditch.width).applyEuler(new THREE.Euler(0, near.yaw, 0)).add(new THREE.Vector3(near.x, near.y, near.z));
      expect(along(TOWN_BRIDGE, far.x, far.z)).toBeCloseTo(ditch.along + ditch.width, 9);
      // A second plank starts where the first one ends.
      const second = ditchFrame(TOWN_BRIDGE, ditch.along + 3);
      expect(along(TOWN_BRIDGE, second.x, second.z)).toBeCloseTo(ditch.along + 3, 9);
    });
    // The ditch reaches from fence to fence, wider than the road.
    expect(DITCH.half).toBeGreaterThan(NEW_ROAD.halfWidth);
  });

  it("lays Hazel's rod across the gap a band at a time, and keeps it there while the planks are offered", () => {
    const driving = startBridge(3, 5, 0, TOWN_BRIDGE);
    expect(rodNow(driving)).toEqual({ covered: 0, bands: 0 });
    let state = toTheDitch(driving);
    const gap = state.ditches[0].width;
    // From the near edge, a band more at a time, the whole gap before the planks are offered.
    expect(rodNow(state)).toEqual({ covered: 0, bands: 1 });
    let before = 1;
    let whole = 0;
    state = bridgeOn(state, BRIDGING.measure - 2 * DT, (each) => {
      if (each.phase !== "measure") return;
      const rod = rodNow(each);
      expect(rod.covered).toBe(0);
      expect(rod.bands - before === 0 || rod.bands - before === 1).toBe(true);
      before = rod.bands;
      if (rod.bands === gap) whole += DT;
    });
    expect(before).toBe(gap);
    expect(whole).toBeGreaterThan(0.2);
    state = bridgeOn(state, 4 * DT);
    expect(state.phase).toBe("choose");
    expect(rodNow(state)).toEqual({ covered: 0, bands: gap });

    // A first plank down: the rod is taken up while it goes, then measures what is left, from where the plank ends.
    const first = state.choices[0];
    state = chooseBridge(state, first).state;
    expect(state.phase).toBe("lay");
    expect(rodNow(state)).toEqual({ covered: first, bands: 0 });
    state = bridgeOn(state, BRIDGING.lay + 2 * DT);
    expect(state.phase).toBe("measure");
    expect(rodNow(state)).toEqual({ covered: first, bands: 1 });
    state = bridgeOn(state, BRIDGING.measure + 2 * DT);
    expect(rodNow(state)).toEqual({ covered: first, bands: gap - first });
  });

  it("lowers a plank into place and leaves it lying", () => {
    expect(plankDrop(0)).toBeGreaterThan(1);
    expect(plankDrop(-1)).toBe(plankDrop(0));
    let before = plankDrop(0);
    let down = Infinity;
    for (let since = DT; since <= BRIDGING.lay + 1; since += DT) {
      const height = plankDrop(since);
      expect(height).toBeGreaterThanOrEqual(0);
      expect(height).toBeLessThanOrEqual(before);
      expect(before - height).toBeLessThan(0.12);
      if (height === 0) down = Math.min(down, since);
      before = height;
    }
    // Down well before the digger may drive on over it, and not at once.
    expect(down).toBeLessThan(BRIDGING.lay - 0.3);
    expect(down).toBeGreaterThan(BRIDGING.lay * 0.4);
    expect(plankDrop(BRIDGING.lay)).toBe(0);
  });

  it("shows each band of the rod, and the plank lying, at the moments the rules name: Hazel's taps and the plank's clack are heard then", () => {
    const state = toTheDitch(startBridge(3, 5, 0, TOWN_BRIDGE));
    const gap = state.ditches[0].width;
    const after = (seconds: number): BridgeState => ({ ...state, played: state.since + seconds });
    expect(rodNow(after(0)).bands).toBe(1);
    for (let band = 1; band < gap; band++) {
      const shows = (band * BRIDGING.measure * BRIDGING.rodded) / gap;
      expect(rodNow(after(shows - 0.005)).bands, `band ${band + 1}`).toBe(band);
      expect(rodNow(after(shows + 0.005)).bands, `band ${band + 1}`).toBe(band + 1);
    }
    const lies = BRIDGING.lay * BRIDGING.lands;
    expect(plankDrop(lies - 0.01)).toBeGreaterThan(0);
    expect(plankDrop(lies)).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Digger Dig
// ---------------------------------------------------------------------------

describe("the digger's arm, the truck and the sand in play", () => {
  it("swings the digger's arm round to the pile or the truck within reach, and straight ahead anywhere else", () => {
    const { pile, truck } = TOWN_DIG;
    for (const yaw of [0, 1, -2, 3]) {
      // East of the pile, within reach, whichever way the tracks point: the arm points west, at the pile.
      const byPile = { x: pile.x + pile.reach - 0.3, z: pile.z, yaw };
      for (const bucket of ["empty", "scooping"] as const) {
        const slew = slewFor(byPile, bucket, TOWN_DIG);
        expect(Math.sin(yaw + slew)).toBeCloseTo(-1, 9);
        expect(Math.cos(yaw + slew)).toBeCloseTo(0, 9);
        // The short way round.
        expect(Math.abs(slew)).toBeLessThanOrEqual(Math.PI + 1e-12);
      }
      // A full bucket has nothing to do at the pile.
      expect(slewFor(byPile, "full", TOWN_DIG)).toBe(0);
      // South of the truck with a full bucket: the arm points north, at the truck.
      const byTruck = { x: truck.x, z: truck.z + truck.reach - 0.3, yaw };
      for (const bucket of ["full", "tipping"] as const) {
        const slew = slewFor(byTruck, bucket, TOWN_DIG);
        expect(Math.sin(yaw + slew)).toBeCloseTo(0, 9);
        expect(Math.cos(yaw + slew)).toBeCloseTo(-1, 9);
      }
      expect(slewFor(byTruck, "empty", TOWN_DIG)).toBe(0);
      // Out of reach of both, the arm stays straight ahead.
      const between = { x: (pile.x + truck.x) / 2, z: (pile.z + truck.z) / 2, yaw };
      for (const bucket of ["empty", "scooping", "full", "tipping"] as const) expect(slewFor(between, bucket, TOWN_DIG)).toBe(0);
      expect(slewFor({ x: pile.x + pile.reach + 0.1, z: pile.z, yaw }, "empty", TOWN_DIG)).toBe(0);
    }
    // The digger can stand clear of both at once: no place is within reach of the two.
    expect(Math.hypot(pile.x - truck.x, pile.z - truck.z)).toBeGreaterThan(pile.reach + truck.reach);
    expect(KART.radius).toBeLessThan(pile.reach);
  });

  it("turns the camera to one side of the arm while the digger works, to show the bucket past the cab, and leaves it behind the tracks to drive by", () => {
    const { pile, truck } = TOWN_DIG;
    const byPile = { x: pile.x + pile.reach - 0.3, z: pile.z, yaw: 1 };
    const byTruck = { x: truck.x, z: truck.z + truck.reach - 0.3, yaw: 1 };
    const between = { x: (pile.x + truck.x) / 2, z: (pile.z + truck.z) / 2, yaw: 1 };
    for (const bucket of ["empty", "full"] as const) {
      // Standing within reach of the sand or of the truck it is at work, whatever is in the bucket: the arm is the thing to see.
      expect(atWork({ ...byPile, speed: 0 }, bucket, TOWN_DIG)).toBe(true);
      expect(atWork({ ...byTruck, speed: 0 }, bucket, TOWN_DIG)).toBe(true);
      expect(atWork({ ...byPile, speed: WORK_VIEW.slow - 0.01 }, bucket, TOWN_DIG)).toBe(true);
      expect(atWork({ ...byTruck, speed: -(WORK_VIEW.slow - 0.01) }, bucket, TOWN_DIG)).toBe(true);
      // Driving past, forwards or backing up, it is not: the camera stays behind the tracks to steer by.
      expect(atWork({ ...byPile, speed: WORK_VIEW.slow + 0.01 }, bucket, TOWN_DIG)).toBe(false);
      expect(atWork({ ...byTruck, speed: -(WORK_VIEW.slow + 0.01) }, bucket, TOWN_DIG)).toBe(false);
      // Nor out in the open, however still it stands.
      expect(atWork({ ...between, speed: 0 }, bucket, TOWN_DIG)).toBe(false);
      expect(atWork({ x: pile.x + pile.reach + 0.1, z: pile.z, speed: 0 }, bucket, TOWN_DIG)).toBe(false);
    }
    // While the bucket is in the sand or over the truck it is at work even if the digger is still rolling.
    expect(atWork({ ...byPile, speed: 3 }, "scooping", TOWN_DIG)).toBe(true);
    expect(atWork({ ...byTruck, speed: -3 }, "tipping", TOWN_DIG)).toBe(true);
    // A crawl counts as standing, but nothing like the digger's driving speed does.
    expect(WORK_VIEW.slow).toBeGreaterThanOrEqual(0.5);
    expect(WORK_VIEW.slow).toBeLessThanOrEqual(1.5);

    for (const yaw of [0, 1, -2, 3]) {
      for (let slew = -Math.PI; slew <= Math.PI; slew += Math.PI / 16) {
        for (const side of [-1, 1] as const) {
          // The camera looks at the digger from `WORK_VIEW.side` round from the way the arm points: on the left of it for 1, on the right for -1.
          const heading = workHeading(yaw, slew, side);
          expect(Math.sin(yaw + slew - heading)).toBeCloseTo(Math.sin(side * WORK_VIEW.side), 9);
          expect(Math.cos(yaw + slew - heading)).toBeCloseTo(Math.cos(WORK_VIEW.side), 9);
        }
        // Of the two sides it takes the one that turns it less far from behind the tracks.
        const turn = (side: -1 | 1) => Math.abs(Math.atan2(Math.sin(workHeading(yaw, slew, side) - yaw), Math.cos(workHeading(yaw, slew, side) - yaw)));
        const side = workSide(slew);
        expect(turn(side)).toBeLessThanOrEqual(turn(side === 1 ? -1 : 1) + 1e-9);
      }
    }
    expect(workSide(0.4)).toBe(1);
    expect(workSide(-0.4)).toBe(-1);
    // From there the arm, on its pin in front of the cab, shows well clear of Milo in his seat (he is some 0.3 wide from the middle, the arm 0.1)...
    expect((ARM.pivot.z - DIGGER_SEAT.z) * Math.sin(WORK_VIEW.side)).toBeGreaterThan(0.45);
    // ...and the tracks still point up the picture more than across it, so that driving off is no surprise.
    expect(WORK_VIEW.side).toBeLessThan(Math.PI / 4);
  });

  it("fills a box when the sand has poured, not when the bucket starts to tip", () => {
    const truck: DigTruck = { boxes: 5, already: 0, load: 3, leaving: null };
    expect(shownLoad(truck, "empty", 0)).toBe(3);
    expect(shownLoad(truck, "full", 0)).toBe(3);
    expect(shownLoad(truck, "scooping", DIGGING.scoopTime)).toBe(3);
    // The rules count the scoop as soon as the bucket starts to tip; the box fills as it pours, at the share of the
    // tip the rules name, which is when the sand is heard to land.
    expect(shownLoad(truck, "tipping", DIGGING.tipTime)).toBe(2);
    expect(shownLoad(truck, "tipping", DIGGING.tipTime * (1 - DIGGING.pour) + 0.01)).toBe(2);
    expect(shownLoad(truck, "tipping", DIGGING.tipTime * (1 - DIGGING.pour) - 0.01)).toBe(3);
    expect(shownLoad(truck, "tipping", 0)).toBe(3);
    // The sand is in the bucket from when it has curled up through the pile until it pours out.
    expect(sandInBucket("empty", 0)).toBe(false);
    expect(sandInBucket("full", 0)).toBe(true);
    expect(sandInBucket("scooping", DIGGING.scoopTime)).toBe(false);
    expect(sandInBucket("scooping", DIGGING.scoopTime * (1 - DIGGING.pour) + 0.01)).toBe(false);
    expect(sandInBucket("scooping", DIGGING.scoopTime * (1 - DIGGING.pour) - 0.01)).toBe(true);
    expect(sandInBucket("tipping", DIGGING.tipTime)).toBe(true);
    expect(sandInBucket("tipping", DIGGING.tipTime * (1 - DIGGING.pour) + 0.01)).toBe(true);
    expect(sandInBucket("tipping", DIGGING.tipTime * (1 - DIGGING.pour) - 0.01)).toBe(false);
    expect(POUR).toBe(DIGGING.pour);
    expect(POUR).toBeGreaterThan(0.4);
    expect(POUR).toBeLessThan(0.7);
  });

  it("drives a full truck away and has it gone before the next one comes", () => {
    expect(truckAway(null)).toEqual({ along: 0, scale: 1 });
    expect(truckAway(0)).toEqual({ along: 0, scale: 1 });
    let before = truckAway(0);
    for (let since = DT; since <= DIGGING.leave + 1; since += DT) {
      const now = truckAway(since);
      // Forward only, gathering speed gently, growing smaller as it goes.
      expect(now.along).toBeGreaterThanOrEqual(before.along);
      expect(now.along - before.along).toBeLessThan(0.2);
      expect(now.scale).toBeLessThanOrEqual(before.scale);
      expect(now.scale).toBeGreaterThanOrEqual(0);
      before = { ...now };
    }
    // It stays whole while it pulls away, and is gone by the time the next truck is dealt.
    expect(truckAway(DIGGING.leave * 0.4).scale).toBe(1);
    expect(truckAway(DIGGING.leave * 0.4).along).toBeGreaterThan(0.5);
    expect(truckAway(DIGGING.leave).scale).toBe(0);
    // It never drives out of the quarry's east side into the street beyond.
    expect(truckAway(DIGGING.leave).along).toBeLessThan(8);
    expect(truckAway(DIGGING.leave).along).toBeGreaterThan(4);
  });

  it("drives off away from the digger: backwards where that stands before it, so that it never drives through it", () => {
    const { truck } = TOWN_DIG;
    const { sin, cos, hypot } = Math;
    let [before, others] = [0, 0];
    for (let turn = 0; turn < 72; turn++) {
      for (const far of [KART.radius + TRUCK_SIZE.half, truck.reach]) {
        const kart = { x: truck.x + sin(turn * 5 * DEGREE) * far, z: truck.z + cos(turn * 5 * DEGREE) * far };
        const back = backsOut(kart, truck);
        if (back) before += 1;
        else others += 1;
        // Its middle keeps clear of the digger all the way, but for where it stood already.
        const stood = hypot(kart.x - truck.x, kart.z - truck.z);
        for (let since = 0; since <= DIGGING.leave; since += DT) {
          const { along } = truckAway(since, back);
          const off = hypot(kart.x - truck.x - sin(truck.yaw) * along, kart.z - truck.z - cos(truck.yaw) * along);
          expect(off, `the digger ${turn * 5} degrees round, ${far.toFixed(1)} m off, after ${since.toFixed(2)} s`).toBeGreaterThan(Math.min(stood, KART.radius + TRUCK_SIZE.half) - 1e-9);
        }
      }
    }
    // Forwards, as trucks do, wherever that is just as good.
    expect(before).toBeGreaterThan(8);
    expect(others).toBeGreaterThan(before * 2);
    expect(truckAway(DIGGING.leave, true).along).toBe(-truckAway(DIGGING.leave).along);
  });
});

// ---------------------------------------------------------------------------
// Cameras, and Milo at the controls
// ---------------------------------------------------------------------------

/** Screens the game is played on: a laptop, a phone on its side, a small phone on its side, and a phone held upright. */
const SCREENS: readonly (readonly [number, number])[] = [
  [1280, 720],
  [844, 390],
  [640, 360],
  [360, 640],
];

const MACHINES: readonly MachineGame[] = ["stacking", "weighing", "rolling", "piping"];

/** Where a point of the world is on the screen through a shot: across and up from the middle, -1 to 1 at the edges, and whether it is in front of the camera. */
function lens(shot: { x: number; y: number; z: number; lookX: number; lookY: number; lookZ: number }, aspect: number) {
  const camera = new THREE.PerspectiveCamera(viewAngle(aspect), aspect, 0.1, 500);
  camera.position.set(shot.x, shot.y, shot.z);
  camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return (x: number, y: number, z: number) => {
    const p = new THREE.Vector3(x, y, z).project(camera);
    return { x: p.x, y: p.y, ahead: p.z < 1 };
  };
}

/** How high the ground is at a place in the town. */
const floor = (x: number, z: number) => TOWN_ROADS.support(x, z);

/**
 * The part of the screen left clear at a ditch, in pixels down from the top
 * edge, as measured in the running game: from the foot of Hazel's card and
 * words to the top of the planks to choose from.
 *
 * On a screen held upright the words are under the card and take two lines
 * at their longest, down to 267, and the three planks are one over another
 * in the last 234 of the height. On one held sideways the words are beside
 * the card and the planks are one row, in the last 87 of the height. There
 * the words' foot is at 120 on a phone (a plate of one row, and small words
 * on two lines), 143 on a screen less than 720 high (the same plate, with
 * words of full size on two lines) and 231 under the plate with the game's
 * name and what to do.
 */
function ditchRoom(width: number, height: number): { top: number; bottom: number } {
  if (width < height) return { top: 267, bottom: height - 234 };
  return { top: height <= 496 ? 120 : height < 720 ? 143 : 231, bottom: height - 87 };
}

/** What a child must be able to see of each machine in a round, measured from the town's own data and the pieces' sizes. */
function mustSee(id: MachineGame, round: number): [number, number, number][] {
  if (id === "stacking") {
    const state = startStack(round, 2, 0);
    const stops = state.yard.length + state.plan.length;
    const points: [number, number, number][] = [];
    for (let stop = 0; stop < stops; stop++) {
      const { x, z } = stopSpot(stop);
      const ground = floor(x, z);
      const tall = stop < state.yard.length ? BLOCK_SIZE.high.cube : stackHeight(state.plan[stop - state.yard.length].map((block) => block.shape));
      // The block or tower at the stop, and the hook over it as high as it rides.
      points.push([x - BLOCK_SIZE.wide / 2, ground, z], [x + BLOCK_SIZE.wide / 2, ground, z], [x, ground + tall, z], [x, ground + CARRY.hang + HOOK.drop, z]);
      // Its foot on Milo's side, which is the lowest on the screen.
      points.push([x, ground, z + BLOCK_SIZE.deep / 2]);
    }
    const board = planBoardSpot(state);
    const ground = floor(board.x, board.z);
    points.push([board.x - PLAN_BOARD.wide / 2, ground + PLAN_BOARD.foot, board.z], [board.x + PLAN_BOARD.wide / 2, ground + PLAN_BOARD.foot + PLAN_BOARD.high, board.z]);
    return points;
  }
  if (id === "weighing") {
    const { x, z } = SCALE_YARD.scale;
    const ground = floor(x, z);
    const { beamHalf, pivot, hang, pan } = SCALE_FRAME;
    const swing = beamHalf * Math.sin(12 * DEGREE);
    return [
      [x - beamHalf - pan, ground + pivot - swing - hang, z],
      [x + beamHalf + pan, ground + pivot - swing - hang, z],
      [x - beamHalf, ground + pivot + swing, z],
      [x + beamHalf, ground + pivot + swing, z],
      [x, ground + pivot + 0.2, z],
    ];
  }
  if (id === "rolling") {
    const notches = ROLLING.rounds[round - 1].notches;
    const ground = floor(RAMP_RUN.x, RAMP_RUN.z);
    const east = (metres: number, y = 0, south = 0): [number, number, number] => [RAMP_RUN.x + RAMP_RUN.foot + metres, ground + y, RAMP_RUN.z + south];
    const far = rollDistance(notches);
    return [
      // The barrel at the top of the ramp at its highest, the posts' tops, and the ramp's two ends.
      east(-RAMP_RUN.foot, ROLLING.ramp * Math.sin(rampTilt(notches)) + 2 * BARREL.radius),
      east(-RAMP_RUN.foot, RAMP_FRAME.posts),
      east(-RAMP_RUN.foot),
      east(0),
      // The cart at the furthest place it can stand, and a barrel lying in it.
      east(far + CART.long / 2),
      east(far, CART.floor + 2 * BARREL.radius),
      // The numbers beside the run, from the first to the furthest.
      east(ROLLING.first, 0, ROLL_MARKS.number),
      east(far, 0, ROLL_MARKS.number),
    ];
  }
  const { across, down } = PIPING.rounds[round - 1];
  const ground = floor(PIPE_YARD.x, PIPE_YARD.z);
  const half = PIPE_YARD.cell / 2;
  const first = tileSpot({ across, down }, 0);
  const last = tileSpot({ across, down }, across * down - 1);
  return [
    [first.x - half, ground, first.z - half],
    [last.x + half, ground, first.z - half],
    [first.x - half, ground, last.z + half],
    [last.x + half, ground, last.z + half],
    // The tap to the west of the tiles and the outlet to the east.
    [first.x - half - 0.6, ground + TAP.high, first.z],
    [last.x + half + 0.6, ground + TAP.high, last.z],
  ];
}

/**
 * The part of the screen left clear for what is played with, the middle of
 * the screen at 0 and its edges at 1: under the game's plate and the
 * friend's card at the top, and over the buttons at the bottom. On a wide
 * screen the card is in the middle, under the plate. The barrel's run
 * reaches up behind it, and so keeps below the card. The scale's highest
 * points are the ends of its beam, out to either side of the card, and the
 * crane's and the pipes' cards are at the bottom, so those three may reach up beside it, as far as the plate. The
 * pipes are tapped, not worked with buttons, so on a wide screen they may
 * reach further down too.
 */
function clear(id: MachineGame, aspect: number): { top: number; bottom: number } {
  if (aspect < 1) return { top: 0.32, bottom: -0.52 };
  return { top: id === "rolling" ? 0.44 : 0.57, bottom: id === "piping" ? -0.62 : -0.47 };
}

/**
 * How far down a screen held sideways the friend's card reaches, in pixels,
 * as measured in the running game: 104 under a plate of one row, which is
 * what a screen less than 720 high has at a machine, and 208 under the
 * plate with the game's name and what to do, on a higher one.
 */
const cardFoot = (height: number) => (height < 720 ? 104 : 208);

/** The foot of the plate itself, all there is over the crane: its card is at the bottom of the screen. */
const plateFoot = (height: number) => (height < 720 ? 64 : 160);

/**
 * On a screen held upright, where the friend's card ends and where the
 * friend's words over the levers begin, in pixels down from the top edge,
 * as measured in the running game at a lever machine: a card of two lines
 * under the plate, and words of two lines (of one on the tablet, which is
 * wide enough for the longest). The levers and the words are sized by the
 * screen's height on a phone (see hud.css), so the words begin three
 * quarters of the way down a short one and lower than that on a taller one;
 * a tablet has the plate with the game's name over the card.
 */
const UPRIGHT: readonly { width: number; height: number; card: number; words: number }[] = [
  { width: 360, height: 640, card: 223, words: 480 },
  { width: 360, height: 672, card: 223, words: 504 },
  { width: 375, height: 667, card: 223, words: 500 },
  { width: 360, height: 740, card: 223, words: 562 },
  { width: 360, height: 800, card: 223, words: 622 },
  { width: 390, height: 844, card: 223, words: 659 },
  { width: 412, height: 915, card: 223, words: 701 },
  { width: 768, height: 1024, card: 328, words: 815 },
];

/**
 * From its second round the crane's game has more boxes on its plate than a
 * phone held upright has room for in one row, and the plate takes a second:
 * the friend's card then ends this much lower than the two lines above
 * (235 px on a 360 by 640 phone in round 3).
 */
const PLATE_ROW = 12;

/**
 * How big things must be on the screen, in pixels: a block, a pan of the
 * scale and the barrel on a screen 360 high held sideways (and as much
 * bigger as a screen is higher), and a pipe tile, which is tapped, on any
 * screen.
 */
const SEEN = { block: 31, pan: 80, barrel: 21, tile: { wide: 44, deep: 38 } } as const;

describe("the cameras at the machines and the ditches", () => {
  it("frames each machine from where Milo stands, with the whole of what is played with in view", () => {
    for (const id of MACHINES) {
      const spot = CONTROL_SPOTS[id];
      for (const round of [1, 2, 3]) {
        const points = mustSee(id, round);
        const middle = points.reduce((sum, [x, , z]) => ({ x: sum.x + x / points.length, z: sum.z + z / points.length }), { x: 0, z: 0 });
        let nearest = Infinity;
        for (const [width, height] of SCREENS) {
          const label = `${id} round ${round} at ${width}x${height}`;
          const aspect = width / height;
          const shot = machineShot(id, round, aspect, newShot());
          const see = lens(shot, aspect);
          const room = clear(id, aspect);
          // Everything played with is on the screen, clear of the plate and the words at the top and of the buttons at the bottom.
          for (const [x, y, z] of points) {
            const at = see(x, y, z);
            expect(at.ahead, label).toBe(true);
            expect(Math.abs(at.x), label).toBeLessThanOrEqual(0.93);
            expect(at.y, label).toBeLessThanOrEqual(room.top);
            expect(at.y, label).toBeGreaterThanOrEqual(room.bottom);
          }
          // The kit's own list of sights is in view too: it is what the shot is fitted to.
          const sights = machineSights(id, round);
          expect(sights.played.length, label).toBeGreaterThan(1);
          for (const p of [...sights.played, ...sights.also]) {
            const at = see(p.x, p.y, p.z);
            expect(at.ahead, label).toBe(true);
            expect(Math.abs(at.x), label).toBeLessThanOrEqual(0.985);
            expect(Math.abs(at.y), label).toBeLessThanOrEqual(0.985);
          }
          // The camera is on Milo's side of the machine, over the ground, and looks down on it.
          expect((shot.x - middle.x) * (spot.x - middle.x) + (shot.z - middle.z) * (spot.z - middle.z), label).toBeGreaterThan(0);
          expect(shot.y, label).toBeGreaterThan(TOWN_ROADS.support(shot.x, shot.z) + 1.5);
          expect(shot.y, label).toBeGreaterThan(shot.lookY);
          // As close as the clear part of the screen allows: what is played with fills three quarters of it one way or the other.
          const seen = points.map(([x, y, z]) => see(x, y, z));
          const wide = Math.max(...seen.map((at) => at.x)) - Math.min(...seen.map((at) => at.x));
          const tall = Math.max(...seen.map((at) => at.y)) - Math.min(...seen.map((at) => at.y));
          expect(Math.max(wide / 1.86, tall / (room.top - room.bottom)), label).toBeGreaterThan(0.75);
          nearest = Math.min(nearest, Math.hypot(shot.x - middle.x, shot.y, shot.z - middle.z));
        }
        expect(nearest).toBeGreaterThan(3);
      }
    }
  });

  it("keeps the block the crane carries out from behind the plate, and the cart at the far end of the run out from behind the friend's card on a screen held sideways", () => {
    // The sizes the game is looked at in, and two between them: a small laptop's window and a small tablet.
    for (const [width, height] of [...SCREENS, [1366, 650], [1024, 600]] as const) {
      if (width < height) continue;
      const aspect = width / height;
      for (const id of ["stacking", "rolling"] as const) {
        for (const round of [1, 2, 3]) {
          const see = lens(machineShot(id, round, aspect, newShot()), aspect);
          // Down the screen from its top edge, in pixels.
          const highest = Math.min(...mustSee(id, round).map(([x, y, z]) => ((1 - see(x, y, z).y) / 2) * height));
          expect(highest, `${id} round ${round} at ${width}x${height}`).toBeGreaterThanOrEqual(id === "stacking" ? plateFoot(height) : cardFoot(height));
        }
      }
    }
  });

  /**
   * How far down a wide screen the card with the picture to build begins, in
   * pixels, as measured in the running game: on phones and tablets, and in
   * the windows of computers, where the card of keys is under it in all but
   * the low ones.
   */
  it("keeps the feet of the crane's blocks above the card with the picture to build on every screen held sideways", () => {
    const CARDS = [
      [568, 320, 235], [640, 360, 272], [667, 331, 246], [740, 360, 272], [844, 390, 297], [932, 430, 330], [1024, 768, 575], [1180, 820, 627],
      [1024, 600, 465], [1280, 620, 482], [1366, 650, 507], [1024, 700, 557],
      [1280, 720, 527], [1280, 800, 607], [1366, 768, 562], [1440, 900, 683], [1536, 730, 535], [1600, 900, 659], [1920, 950, 696], [1920, 1080, 791], [2560, 1300, 952],
    ];
    for (const [width, height, card] of CARDS) {
      for (const round of [1, 2, 3]) {
        const see = lens(machineShot("stacking", round, width / height, newShot()), width / height);
        const lowest = Math.max(...mustSee("stacking", round).map(([x, y, z]) => ((1 - see(x, y, z).y) / 2) * height));
        expect(lowest, `round ${round} at ${width}x${height}`).toBeLessThan(card);
      }
    }
  });

  it("keeps each lever machine between the friend's card and the words over the levers on a screen held upright", () => {
    for (const { width, height, card, words } of UPRIGHT) {
      const aspect = width / height;
      for (const id of ["stacking", "weighing", "rolling"] as const) {
        for (const round of [1, 2, 3]) {
          const see = lens(machineShot(id, round, aspect, newShot()), aspect);
          // Down the screen from its top edge, in pixels.
          const down = mustSee(id, round).map(([x, y, z]) => ((1 - see(x, y, z).y) / 2) * height);
          const foot = id === "stacking" && round > 1 && width < 600 ? card + PLATE_ROW : card;
          expect(Math.min(...down), `${id} round ${round} at ${width}x${height}`).toBeGreaterThanOrEqual(foot);
          // Half a pixel's leave: on a short phone the words begin just where the machine's part of the screen ends.
          expect(Math.max(...down), `${id} round ${round} at ${width}x${height}`).toBeLessThanOrEqual(words + 0.5);
        }
      }
    }
  });

  it("says where the numbers on the barrel's run are read from, so each can be painted the right way up", () => {
    for (const [width, height] of SCREENS) {
      const aspect = width / height;
      for (const round of [1, 2, 3]) {
        const label = `round ${round} at ${width}x${height}`;
        const see = lens(machineShot("rolling", round, aspect, newShot()), aspect);
        const reader = marksReader(round, aspect);
        const ground = floor(RAMP_RUN.x, RAMP_RUN.z);
        // The run's own frame is measured from the foot of the ramp: its +z is east, down the run, and its +x north.
        const world = (x: number, z: number) => see(RAMP_RUN.x + RAMP_RUN.foot + z, ground, RAMP_RUN.z - x);
        for (let notch = 1; notch <= 5; notch++) {
          const at = [-ROLL_MARKS.number, rollDistance(notch)] as const;
          const away = Math.hypot(at[0] - reader[0], at[1] - reader[1]);
          expect(away, label).toBeGreaterThan(1);
          // A number painted with its top away from the reader stands upright on the screen: its top is straight above its foot.
          const foot = world(at[0], at[1]);
          const top = world(at[0] + (0.3 * (at[0] - reader[0])) / away, at[1] + (0.3 * (at[1] - reader[1])) / away);
          expect(top.y, `${label} notch ${notch}`).toBeGreaterThan(foot.y);
          expect(Math.abs(Math.atan2((top.x - foot.x) * aspect, top.y - foot.y)), `${label} notch ${notch}`).toBeLessThan(0.01);
        }
        // The reader is on Milo's side of the run, behind the camera's own foot.
        expect(reader[0], label).toBeLessThan(-ROLL_MARKS.number);
      }
    }
    // A new array each time unless one is handed in.
    const out: [number, number] = [0, 0];
    expect(marksReader(2, 16 / 9, out)).toBe(out);
    expect(marksReader(2, 16 / 9)).toEqual(out);
    expect(marksReader(2, 16 / 9)).not.toEqual(marksReader(2, 9 / 16));
  });

  it("looks at a machine the same way on every screen of one shape, and never moves between two frames of one round", () => {
    const ahead = (shot: { x: number; y: number; z: number; lookX: number; lookY: number; lookZ: number }) => {
      const length = Math.hypot(shot.lookX - shot.x, shot.lookY - shot.y, shot.lookZ - shot.z);
      return [(shot.lookX - shot.x) / length, (shot.lookY - shot.y) / length, (shot.lookZ - shot.z) / length];
    };
    const same = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (const id of MACHINES) {
      const first = machineShot(id, 2, 16 / 9, newShot());
      const again = machineShot(id, 2, 16 / 9, newShot());
      expect(again).toEqual(first);
      // A wider screen of the same shape is looked through along the very same line.
      expect(same(ahead(first), ahead(machineShot(id, 2, 844 / 390, newShot()))), id).toBeCloseTo(1, 9);
      expect(same(ahead(machineShot(id, 2, 9 / 16, newShot())), ahead(machineShot(id, 2, 3 / 4, newShot()))), id).toBeCloseTo(1, 9);
      // A screen held upright is looked through from the same side, if not along the same line.
      expect(same(ahead(first), ahead(machineShot(id, 2, 9 / 16, newShot()))), id).toBeGreaterThan(0.75);
      // Only the pipes have more to show when the round's job is done.
      if (id !== "piping") expect(machineShot(id, 2, 16 / 9, newShot(), true)).toEqual(first);
    }
    // The barrel's run lies across a wide screen and runs up a tall one.
    const run = (aspect: number) => {
      const see = lens(machineShot("rolling", 2, aspect, newShot()), aspect);
      const ground = floor(RAMP_RUN.x, RAMP_RUN.z);
      const foot = see(RAMP_RUN.x + RAMP_RUN.foot, ground, RAMP_RUN.z);
      const far = see(RAMP_RUN.x + RAMP_RUN.foot + rollDistance(5), ground, RAMP_RUN.z);
      return { wide: Math.abs(far.x - foot.x) * aspect, tall: Math.abs(far.y - foot.y) };
    };
    expect(run(16 / 9).wide).toBeGreaterThan(run(16 / 9).tall * 1.5);
    expect(run(9 / 16).tall).toBeGreaterThan(run(9 / 16).wide);
  });

  it("shows the blocks, the scale's pans and the barrel big enough to make out on a phone held sideways", () => {
    for (const [width, height] of SCREENS) {
      if (width < height) continue;
      const aspect = width / height;
      const scale = height / 360;
      for (const round of [1, 2, 3]) {
        const label = `round ${round} at ${width}x${height}`;
        // A block of the crane's, in the middle of the row.
        const blocks = startStack(round, 2, 0).yard.length + STACKING.rounds[round - 1].heights.length;
        const row = stopSpot((blocks - 1) / 2);
        let ground = floor(row.x, row.z);
        let see = lens(machineShot("stacking", round, aspect, newShot()), aspect);
        expect(((see(row.x + BLOCK_SIZE.wide / 2, ground + 0.6, row.z).x - see(row.x - BLOCK_SIZE.wide / 2, ground + 0.6, row.z).x) / 2) * width, label).toBeGreaterThanOrEqual(SEEN.block * scale);
        // A pan of the scale.
        const { x, z } = SCALE_YARD.scale;
        ground = floor(x, z);
        see = lens(machineShot("weighing", round, aspect, newShot()), aspect);
        const pan = x - SCALE_FRAME.beamHalf;
        expect(((see(pan + SCALE_FRAME.pan, ground + 0.7, z).x - see(pan - SCALE_FRAME.pan, ground + 0.7, z).x) / 2) * width, label).toBeGreaterThanOrEqual(SEEN.pan * scale);
        // The barrel at the top of the ramp, from its underside to its top.
        ground = floor(RAMP_RUN.x, RAMP_RUN.z);
        see = lens(machineShot("rolling", round, aspect, newShot()), aspect);
        expect(((see(RAMP_RUN.x, ground + 0.8 + BARREL.radius, RAMP_RUN.z).y - see(RAMP_RUN.x, ground + 0.8 - BARREL.radius, RAMP_RUN.z).y) / 2) * height, label).toBeGreaterThanOrEqual(SEEN.barrel * scale);
      }
    }
  });

  it("shows every pipe tile big enough to tap with a finger", () => {
    for (const round of [1, 2, 3]) {
      const { across, down } = PIPING.rounds[round - 1];
      const ground = floor(PIPE_YARD.x, PIPE_YARD.z);
      for (const [width, height] of SCREENS) {
        const label = `round ${round} at ${width}x${height}`;
        const aspect = width / height;
        const see = lens(machineShot("piping", round, aspect, newShot()), aspect);
        // The far row is the smallest on the screen.
        const a = tileSpot({ across, down }, 0);
        const half = PIPE_YARD.cell / 2;
        expect(((see(a.x + half, ground, a.z).x - see(a.x - half, ground, a.z).x) / 2) * width, label).toBeGreaterThanOrEqual(SEEN.tile.wide);
        expect(((see(a.x, ground, a.z - half).y - see(a.x, ground, a.z + half).y) / 2) * height, label).toBeGreaterThanOrEqual(SEEN.tile.deep);
      }
    }
  });

  it("keeps the far row's pipes, which stand up from their tiles, out from under the plate with the game's name on a screen held sideways", () => {
    // Where the plate and the lip under it end, in pixels down from the top edge, as measured in the running game: the plate of one row on a short screen, and the big one with the game's name from 720 px of height.
    const plateFoot = (height: number) => (height < 720 ? 56 : 151) + 7;
    for (const [width, height] of [[1280, 720], [1366, 768], [1024, 768], [1024, 600], [844, 390], [640, 360]]) {
      const aspect = width / height;
      for (const round of [1, 2, 3]) {
        const board = PIPING.rounds[round - 1];
        const ground = floor(PIPE_YARD.x, PIPE_YARD.z);
        const half = PIPE_YARD.cell / 2;
        const first = tileSpot(board, 0);
        const last = tileSpot(board, board.across * board.down - 1);
        const see = lens(machineShot("piping", round, aspect, newShot()), aspect);
        // The collar round a pipe that runs off the far row to the north is the highest thing on a tile, and so the furthest up the screen.
        const crown = ground + PIPE_TILE.high + PIPE_TILE.collar;
        for (const x of [first.x - half, last.x + half]) {
          const down = ((1 - see(x, crown, first.z - half).y) / 2) * height;
          expect(down, `round ${round} at ${width}x${height}`).toBeGreaterThanOrEqual(plateFoot(height));
        }
      }
    }
  });

  it("draws back to show the fountain and its spray once the water is through, under the game's plate and the friend's words", () => {
    const ground = floor(FOUNTAIN.x, FOUNTAIN.z);
    for (const round of [1, 2, 3]) {
      const { across, down } = PIPING.rounds[round - 1];
      for (const [width, height] of SCREENS) {
        const label = `round ${round} at ${width}x${height}`;
        const aspect = width / height;
        const play = machineShot("piping", round, aspect, newShot());
        const done = machineShot("piping", round, aspect, newShot(), true);
        const see = lens(done, aspect);
        // The fountain from rim to rim, and up to the top of its spray: it stands in the middle of the picture, where the plate is, so it must be under the plate to be seen.
        for (const [x, y] of [
          [FOUNTAIN.x - FOUNTAIN_SIZE.rim, FOUNTAIN_SIZE.coping],
          [FOUNTAIN.x + FOUNTAIN_SIZE.rim, FOUNTAIN_SIZE.coping],
          [FOUNTAIN.x, FOUNTAIN_SIZE.top + SPRAY.rise],
        ]) {
          const at = see(x, ground + y, FOUNTAIN.z);
          expect(at.ahead, label).toBe(true);
          expect(Math.abs(at.x), label).toBeLessThanOrEqual(0.97);
          expect(at.y, label).toBeLessThanOrEqual(clear("piping", aspect).top);
          expect(at.y, label).toBeGreaterThanOrEqual(-0.97);
        }
        // The pipes the water came through are still all in the picture.
        const half = PIPE_YARD.cell / 2;
        const first = tileSpot({ across, down }, 0);
        const last = tileSpot({ across, down }, across * down - 1);
        for (const [x, z] of [
          [first.x - half, first.z - half],
          [last.x + half, first.z - half],
          [first.x - half, last.z + half],
          [last.x + half, last.z + half],
        ]) {
          const at = see(x, floor(x, z), z);
          expect(Math.abs(at.x), label).toBeLessThanOrEqual(0.97);
          expect(Math.abs(at.y), label).toBeLessThanOrEqual(0.97);
        }
        // It looks the same way, and has not come any nearer along its line of sight.
        const length = Math.hypot(play.lookX - play.x, play.lookY - play.y, play.lookZ - play.z);
        const ahead = [(play.lookX - play.x) / length, (play.lookY - play.y) / length, (play.lookZ - play.z) / length];
        const reach = Math.hypot(done.lookX - done.x, done.lookY - done.y, done.lookZ - done.z);
        expect(((done.lookX - done.x) * ahead[0] + (done.lookY - done.y) * ahead[1] + (done.lookZ - done.z) * ahead[2]) / reach, label).toBeCloseTo(1, 9);
        expect((done.x - play.x) * ahead[0] + (done.y - play.y) * ahead[1] + (done.z - play.z) * ahead[2], label).toBeLessThanOrEqual(1e-9);
      }
    }
    // In play the spray's top is out of the picture on a phone held sideways, so there is something to draw back for.
    const see = lens(machineShot("piping", 1, 844 / 390, newShot()), 844 / 390);
    expect(see(FOUNTAIN.x, ground + FOUNTAIN_SIZE.top + SPRAY.rise, FOUNTAIN.z).y).toBeGreaterThan(1);
    const back = machineShot("piping", 1, 844 / 390, newShot(), true);
    expect(back.y).toBeGreaterThan(machineShot("piping", 1, 844 / 390, newShot()).y + 0.5);
  });

  it("frames a ditch between Hazel's words and the planks to choose from, on every screen", () => {
    // The sizes the game is looked at in, and some between them: a small laptop's window, a small tablet, and two more phones held upright.
    for (const [width, height] of [...SCREENS, [1366, 650], [1024, 600], [375, 667], [390, 844]] as const) {
      const aspect = width / height;
      const room = ditchRoom(width, height);
      for (const round of [1, 2, 3]) {
        for (const ditch of startBridge(round, 5, 0, TOWN_BRIDGE).ditches) {
          const label = `round ${round}, ditch at ${ditch.along}, ${width}x${height}`;
          const see = lens(ditchShot(TOWN_BRIDGE, ditch, aspect, newShot()), aspect);
          // The gap itself, from bank to bank and fence to fence: what the planks are measured against.
          for (const bank of [ditchFrame(TOWN_BRIDGE, ditch.along), ditchFrame(TOWN_BRIDGE, ditch.along + ditch.width)]) {
            for (const side of [-1, 1]) {
              const at = see(bank.x - side * Math.cos(TOWN_BRIDGE.road.yaw) * DITCH.half, bank.y, bank.z + side * Math.sin(TOWN_BRIDGE.road.yaw) * DITCH.half);
              // Down the screen from its top edge, in pixels.
              const down = ((1 - at.y) / 2) * height;
              expect(down, label).toBeGreaterThanOrEqual(room.top);
              expect(down, label).toBeLessThanOrEqual(room.bottom);
              expect(Math.abs(at.x), label).toBeLessThanOrEqual(0.9);
            }
          }
        }
      }
    }
  });

  it("looks down on a ditch from behind the digger, with the whole gap and the rod in view", () => {
    const state = startBridge(3, 5, 0, TOWN_BRIDGE);
    for (const ditch of state.ditches) {
      for (const [width, height] of SCREENS) {
        const label = `ditch at ${ditch.along}, ${width}x${height}`;
        const aspect = width / height;
        const shot = ditchShot(TOWN_BRIDGE, ditch, aspect, newShot());
        const see = lens(shot, aspect);
        const near = ditchFrame(TOWN_BRIDGE, ditch.along - BRIDGING.edge - KART.radius);
        const far = ditchFrame(TOWN_BRIDGE, ditch.along + ditch.width + 0.5);
        for (const side of [-DITCH.half, DITCH.half]) {
          for (const end of [near, far]) {
            const at = see(end.x + side, end.y, end.z);
            expect(at.ahead, label).toBe(true);
            expect(Math.abs(at.x), label).toBeLessThanOrEqual(0.97);
            expect(at.y, label).toBeLessThanOrEqual(0.7);
            expect(at.y, label).toBeGreaterThanOrEqual(-0.97);
          }
        }
        // From behind the digger and well above it, looking up the road.
        expect(along(TOWN_BRIDGE, shot.x, shot.z), label).toBeLessThan(ditch.along - BRIDGING.edge);
        expect(shot.y - near.y, label).toBeGreaterThan(4);
        expect(along(TOWN_BRIDGE, shot.lookX, shot.lookZ), label).toBeGreaterThan(along(TOWN_BRIDGE, shot.x, shot.z));
      }
    }
  });

  it("stands Milo at each machine's controls, facing it, his paws free", () => {
    for (const id of MACHINES) {
      const spot = CONTROL_SPOTS[id];
      const carry = carryAtControls(id, newCarry());
      expect(carry.x).toBe(spot.x);
      expect(carry.z).toBe(spot.z);
      expect(carry.y).toBe(TOWN_ROADS.support(spot.x, spot.z));
      expect(carry.yaw).toBe(spot.yaw);
      expect(carry.pose).toBe("stand");
      expect(carry.speed).toBe(0);
      expect(carry.pitch).toBe(0);
      expect(carry.roll).toBe(0);
    }
  });
});

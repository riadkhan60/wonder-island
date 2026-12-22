import { describe, expect, it } from "vitest";
import {
  STACKING,
  nextNeeded,
  pressStack,
  stackGlow,
  stackResult,
  startStack,
  stopCount,
  tickStack,
  type Block,
  type StackEvent,
  type StackPress,
  type StackState,
} from "./craneStack";

const FPS = 60;
const STEP = 1 / FPS;

interface Played {
  state: StackState;
  events: StackEvent[];
}

/** Lets the game run on, a frame at a time. */
function run(from: StackState, seconds: number): Played {
  let state = from;
  const events: StackEvent[] = [];
  for (let frame = 1; frame <= Math.round(seconds * FPS); frame++) {
    const tick = tickStack(state, from.time + frame * STEP);
    state = tick.state;
    events.push(...tick.events);
  }
  return { state, events };
}

/** A round that has just begun: the picture has been shown, and nothing has been touched. */
const begun = (round = 1, seed = 7): StackState => tickStack(startStack(round, seed, 0), STEP).state;

/** A lever pressed, and the hook given the time it takes to finish moving. */
function act(from: StackState, press: StackPress): Played {
  const pressed = pressStack(from, press);
  const after = run(pressed.state, Math.max(0, pressed.state.hook.busy - pressed.state.played) + 0.05);
  return { state: after.state, events: [...pressed.events, ...after.events] };
}

/** The hook swung to a stop, a press at a time. */
function goTo(from: StackState, stop: number): Played {
  let state = from;
  const events: StackEvent[] = [];
  for (let presses = 0; state.hook.stop !== stop; presses++) {
    if (presses > 20) throw new Error("the hook never gets there");
    const one = act(state, state.hook.stop < stop ? "right" : "left");
    state = one.state;
    events.push(...one.events);
  }
  return { state, events };
}

const same = (a: Block, b: Block) => a.shape === b.shape && a.colour === b.colour;
const yardOf = (state: StackState, block: Block) => state.yard.findIndex((each) => each !== null && same(each, block));
const padStop = (state: StackState, place: number) => state.yard.length + place;
const of = <T extends StackEvent["type"]>(events: readonly StackEvent[], type: T) =>
  events.filter((event): event is Extract<StackEvent, { type: T }> => event.type === type);

/** The block a tower wants next, fetched from the yard and lowered onto it. */
function placeNext(from: StackState, place: number): Played {
  const block = from.plan[place][from.pad[place].length];
  const there = goTo(from, yardOf(from, block));
  const lifted = act(there.state, "down");
  const over = goTo(lifted.state, padStop(from, place));
  const down = act(over.state, "down");
  return { state: down.state, events: [...there.events, ...lifted.events, ...over.events, ...down.events] };
}

/** A block lifted from the yard and lowered onto a tower that does not want it next. */
function tryWrong(from: StackState, block: Block, place: number): Played {
  const lifted = act(goTo(from, yardOf(from, block)).state, "down").state;
  return pressStack(goTo(lifted, padStop(from, place)).state, "down");
}

/** The whole picture built, tower by tower. */
function buildAll(from: StackState): Played {
  let state = from;
  const events: StackEvent[] = [];
  for (let place = 0; place < from.plan.length; place++) {
    while (state.pad[place].length < state.plan[place].length) {
      const one = placeNext(state, place);
      state = one.state;
      events.push(...one.events);
    }
  }
  return { state, events };
}

describe("Crane Stack", () => {
  it("starts with the hook empty over the first spot in the yard and the pad bare, and shows the picture once", () => {
    const start = startStack(2, 7, 0);
    expect(start.phase).toBe("build");
    expect(start.hook).toEqual({ stop: 0, holding: null, from: null, busy: 0 });
    expect(start.pad).toEqual([[], []]);
    expect(start.right).toBe(0);
    expect(start.slips).toBe(0);
    expect(start.need).toBe(5);
    expect(stackResult(start)).toEqual({ right: 0, need: 5, passed: false });
    const first = tickStack(start, STEP);
    expect(first.events).toEqual([{ type: "ask", first: true }]);
    expect(tickStack(first.state, 2 * STEP).events).toEqual([]);
    // A round there is none of is played as the nearest there is.
    expect(startStack(0, 7, 0).round).toBe(1);
    expect(startStack(9, 7, 0).round).toBe(3);
  });

  it("swings the hook one stop for each press, never past either end", () => {
    let s = begun(1, 7);
    const stops = stopCount(s);
    expect(stops).toBe(s.yard.length + s.plan.length);
    expect(pressStack(s, "left")).toEqual({ state: s, events: [] });
    for (let stop = 1; stop < stops; stop++) {
      const one = act(s, "right");
      expect(one.events).toEqual([{ type: "swing", stop }]);
      expect(one.state.hook.stop).toBe(stop);
      s = one.state;
    }
    expect(pressStack(s, "right")).toEqual({ state: s, events: [] });
    const back = act(s, "left");
    expect(back.events).toEqual([{ type: "swing", stop: stops - 2 }]);
    expect(back.state.hook.stop).toBe(stops - 2);
  });

  it("picks up the block under the hook, and puts it down on the place under the hook", () => {
    const s = begun(1, 7);
    const under = s.yard[0];
    const lifted = act(s, "down");
    expect(lifted.events).toEqual([{ type: "lift", block: under, from: 0 }]);
    expect(lifted.state.hook).toMatchObject({ stop: 0, holding: under, from: 0 });
    expect(lifted.state.yard[0]).toBeNull();
    expect(lifted.state.yard.filter((each) => each === null)).toHaveLength(1);

    const bottom = s.plan[0][0];
    const spot = yardOf(s, bottom);
    const up = act(goTo(s, spot).state, "down").state;
    const down = act(goTo(up, padStop(s, 0)).state, "down");
    expect(down.events).toEqual([{ type: "placed", block: bottom, place: 0, height: 0, right: 1, need: 3 }]);
    expect(down.state.pad).toEqual([[bottom]]);
    expect(down.state.hook).toMatchObject({ stop: padStop(s, 0), holding: null, from: null });
    expect(down.state.yard[spot]).toBeNull();
  });

  it("places a block that matches the picture and says where it went", () => {
    const s = begun(2, 7);
    const one = placeNext(s, 1);
    expect(of(one.events, "placed")).toEqual([{ type: "placed", block: s.plan[1][0], place: 1, height: 0, right: 1, need: 5 }]);
    const two = placeNext(one.state, 1);
    expect(of(two.events, "placed")).toEqual([{ type: "placed", block: s.plan[1][1], place: 1, height: 1, right: 2, need: 5 }]);
    const three = placeNext(two.state, 0);
    expect(of(three.events, "placed")).toEqual([{ type: "placed", block: s.plan[0][0], place: 0, height: 0, right: 3, need: 5 }]);
    expect(three.state.pad).toEqual([[s.plan[0][0]], [s.plan[1][0], s.plan[1][1]]]);
    expect(three.state.slips).toBe(0);
    expect(of([...one.events, ...two.events, ...three.events], "slip")).toEqual([]);
  });

  it("carries a block that is not the one in the picture back to the yard, nothing lost, and says what the picture wanted", () => {
    const s = begun(1, 7);
    // The middle of the tower, which the picture wants only once the bottom is on.
    const middle = s.plan[0][1];
    const tried = tryWrong(s, middle, 0);
    const spot = yardOf(s, middle);
    expect(tried.events).toEqual([
      { type: "slip", block: middle, place: 0, wanted: s.plan[0][0], slips: 1 },
      { type: "back", block: middle, to: spot },
    ]);
    expect(tried.state.hook).toMatchObject({ stop: spot, holding: null, from: null });
    expect(tried.state.yard).toEqual(s.yard);
    expect(tried.state.pad).toEqual([[]]);
    expect(tried.state.right).toBe(0);
    // Carrying it back takes a while, and the hook does nothing else until it is done.
    expect(tried.state.hook.busy - tried.state.played).toBeCloseTo(STACKING.back, 9);
    expect(pressStack(tried.state, "down")).toEqual({ state: tried.state, events: [] });
    const home = run(tried.state, STACKING.back + 0.05);
    expect(home.events).toEqual([]);
    // A spare block, which the picture does not use at all, goes back the same way.
    const spare = s.yard.find((each) => each !== null && !s.plan.flat().some((block) => same(block, each)));
    expect(spare).toBeDefined();
    if (!spare) return;
    const again = tryWrong(home.state, spare, 0);
    expect(again.events).toEqual([
      { type: "slip", block: spare, place: 0, wanted: s.plan[0][0], slips: 2 },
      { type: "back", block: spare, to: yardOf(s, spare) },
      { type: "glow" },
    ]);
    expect(again.state.yard).toEqual(s.yard);
  });

  it("puts a held block back on an empty yard spot", () => {
    const s = begun(1, 7);
    // Lowered again where it came from, a block goes back on its own spot.
    const lifted = act(s, "down");
    const own = act(lifted.state, "down");
    expect(own.events).toEqual([{ type: "back", block: s.yard[0], to: 0 }]);
    expect(own.state.yard).toEqual(s.yard);
    expect(own.state.hook).toMatchObject({ stop: 0, holding: null, from: null });
    // With the bottom of the tower built, its spot is free for another block.
    const gap = yardOf(s, s.plan[0][0]);
    const built = placeNext(s, 0).state;
    const top = s.plan[0][2];
    const topSpot = yardOf(s, top);
    const held = act(goTo(built, topSpot).state, "down").state;
    const moved = act(goTo(held, gap).state, "down");
    expect(moved.events).toEqual([{ type: "back", block: top, to: gap }]);
    expect(moved.state.yard[gap]).toEqual(top);
    expect(moved.state.yard[topSpot]).toBeNull();
    expect(moved.state.hook).toMatchObject({ stop: gap, holding: null, from: null });
  });

  it("nudges when Lower finds nothing to lift, or a tower already finished", () => {
    const s = begun(2, 7);
    const gap = yardOf(s, s.plan[0][0]);
    const one = placeNext(s, 0).state;
    // Nothing to lift: a spot in the yard that is empty, and the pad, where what is built stays built.
    const atGap = goTo(one, gap).state;
    expect(pressStack(atGap, "down")).toEqual({ state: atGap, events: [{ type: "nudge", why: "empty" }] });
    const atPad = goTo(one, padStop(s, 0)).state;
    expect(pressStack(atPad, "down")).toEqual({ state: atPad, events: [{ type: "nudge", why: "empty" }] });
    // A block held over a spot in the yard that has a block on it already.
    const held = act(goTo(one, yardOf(one, s.plan[1][0])).state, "down").state;
    const taken = goTo(held, yardOf(held, s.plan[0][1])).state;
    expect(pressStack(taken, "down")).toEqual({ state: taken, events: [{ type: "nudge", why: "taken" }] });
    // A block held over a tower that is built already.
    const finished = placeNext(one, 0).state;
    expect(finished.pad[0]).toEqual(s.plan[0]);
    const holding = act(goTo(finished, yardOf(finished, s.plan[1][0])).state, "down").state;
    const over = goTo(holding, padStop(s, 0)).state;
    expect(pressStack(over, "down")).toEqual({ state: over, events: [{ type: "nudge", why: "finished" }] });
  });

  it("ignores presses while the hook is moving", () => {
    const s = begun(1, 7);
    const swinging = pressStack(s, "right").state;
    expect(pressStack(swinging, "right")).toEqual({ state: swinging, events: [] });
    expect(pressStack(swinging, "down")).toEqual({ state: swinging, events: [] });
    const halfway = run(swinging, STACKING.swing / 2).state;
    expect(pressStack(halfway, "left")).toEqual({ state: halfway, events: [] });
    const there = run(halfway, STACKING.swing / 2 + 0.05).state;
    // The presses made during the swing were not kept for later.
    expect(there.hook.stop).toBe(1);
    const lowering = pressStack(there, "down").state;
    expect(lowering.hook.holding).toEqual(s.yard[1]);
    const nearlyUp = run(lowering, STACKING.drop - 0.1).state;
    expect(pressStack(nearlyUp, "right")).toEqual({ state: nearlyUp, events: [] });
    expect(pressStack(nearlyUp, "down")).toEqual({ state: nearlyUp, events: [] });
    const up = run(nearlyUp, 0.15).state;
    expect(pressStack(up, "right").events).toEqual([{ type: "swing", stop: 2 }]);
  });

  it("asks for one tower of three, then towers of two and three, then a little house of seven with its roof on top", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const one = startStack(1, seed, 0);
      expect(one.plan.map((tower) => tower.length)).toEqual([3]);
      expect(one.need).toBe(3);
      const two = startStack(2, seed, 0);
      expect(two.plan.map((tower) => tower.length)).toEqual([2, 3]);
      expect(two.need).toBe(5);
      const house = startStack(3, seed, 0);
      expect(house.plan.map((tower) => tower.length)).toEqual([2, 3, 2]);
      expect(house.need).toBe(7);
      // The roof on top of the middle, over a door, with walls either side.
      const [left, middle, right] = house.plan;
      expect(middle[2].shape).toBe("roof");
      expect(middle[0].shape).toBe("arch");
      expect(middle[1].shape).not.toMatch(/arch|roof/);
      for (const wall of [...left, ...right]) expect(wall.shape).not.toMatch(/arch|roof/);
    }
  });

  it("draws a picture a child can read: every block different, none on one of its own colour, arches only at the bottom and roofs only on top", () => {
    const shapes = new Set<string>();
    const colours = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      for (const round of [1, 2, 3]) {
        const { plan } = startStack(round, seed, 0);
        const blocks = plan.flat();
        expect(new Set(blocks.map((block) => `${block.colour} ${block.shape}`)).size).toBe(blocks.length);
        for (const tower of plan) {
          tower.forEach((block, level) => {
            shapes.add(block.shape);
            colours.add(block.colour);
            if (block.shape === "arch") expect(level).toBe(0);
            if (block.shape === "roof") expect(level).toBe(tower.length - 1);
            if (level > 0) expect(block.colour).not.toBe(tower[level - 1].colour);
          });
        }
      }
    }
    expect([...shapes].sort()).toEqual(["arch", "brick", "cube", "drum", "roof"]);
    expect([...colours].sort()).toEqual(["blue", "green", "orange", "red", "yellow"]);
  });

  it("always holds every block the picture needs in the yard, plus the spares", () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const round of [1, 2, 3]) {
        const s = startStack(round, seed, 0);
        const { spare } = STACKING.rounds[round - 1];
        const blocks = s.plan.flat();
        expect(s.yard).toHaveLength(blocks.length + spare);
        expect(s.yard.every((each) => each !== null)).toBe(true);
        for (const block of blocks) expect(s.yard.filter((each) => each !== null && same(each, block))).toHaveLength(1);
        const spares = s.yard.filter((each): each is Block => each !== null && !blocks.some((block) => same(block, each)));
        expect(spares).toHaveLength(spare);
        expect(new Set(spares.map((each) => `${each.colour} ${each.shape}`)).size).toBe(spare);
        // Each spare looks like a block in the picture, the same shape or the same colour, so it is worth a look.
        for (const each of spares) expect(blocks.some((block) => block.shape === each.shape || block.colour === each.colour)).toBe(true);
        expect(stopCount(s)).toBe(s.yard.length + s.plan.length);
      }
    }
  });

  it("mixes up the yard, so the blocks do not wait in the order the picture uses them", () => {
    let inOrder = 0;
    for (let seed = 1; seed <= 40; seed++) {
      for (const round of [2, 3]) {
        const s = startStack(round, seed, 0);
        const blocks = s.plan.flat();
        const waiting = s.yard.filter((each): each is Block => each !== null && blocks.some((block) => same(block, each)));
        if (waiting.every((each, i) => same(each, blocks[i]))) inOrder++;
      }
    }
    expect(inOrder).toBeLessThanOrEqual(2);
  });

  it("lights the next block and its place after two slips or thirty seconds", () => {
    const s = begun(1, 7);
    const before = run(s, STACKING.glowTime - 0.2);
    expect(before.events).toEqual([]);
    expect(before.state.lit).toBe(false);
    const after = run(before.state, 0.4);
    expect(after.events).toEqual([{ type: "glow" }]);
    expect(after.state.lit).toBe(true);
    expect(nextNeeded(after.state)).toEqual({ block: s.plan[0][0], from: yardOf(s, s.plan[0][0]), place: 0, height: 0 });
    // A block carried back while the light is on lights nothing more.
    const slipped = tryWrong(after.state, s.plan[0][1], 0);
    expect(slipped.events).toEqual([
      { type: "slip", block: s.plan[0][1], place: 0, wanted: s.plan[0][0], slips: 1 },
      { type: "back", block: s.plan[0][1], to: yardOf(s, s.plan[0][1]) },
    ]);
    // Placing the block the picture wants puts the light out, and the slips and the quiet while start again.
    const placed = placeNext(run(slipped.state, STACKING.back + 0.05).state, 0);
    expect(placed.state.slips).toBe(0);
    expect(of(placed.events, "glow")).toEqual([]);
    expect(placed.state.lit).toBe(false);
    expect(nextNeeded(placed.state)).toEqual({ block: s.plan[0][1], from: yardOf(s, s.plan[0][1]), place: 0, height: 1 });
    // The quiet while counts from the moment the block was lowered.
    const lowered = placed.state.played - placed.state.since;
    expect(lowered).toBeCloseTo(STACKING.drop + 0.05, 1);
    const quiet = run(placed.state, STACKING.glowTime - lowered - 0.2);
    expect(quiet.events).toEqual([]);
    expect(run(quiet.state, 0.4).events).toEqual([{ type: "glow" }]);
    // Two blocks carried back light it at once.
    const top = s.plan[0][2];
    const first = tryWrong(placed.state, top, 0);
    expect(first.events).toEqual([
      { type: "slip", block: top, place: 0, wanted: s.plan[0][1], slips: 1 },
      { type: "back", block: top, to: yardOf(s, top) },
    ]);
    const second = tryWrong(run(first.state, STACKING.back + 0.05).state, top, 0);
    expect(second.events).toEqual([
      { type: "slip", block: top, place: 0, wanted: s.plan[0][1], slips: 2 },
      { type: "back", block: top, to: yardOf(s, top) },
      { type: "glow" },
    ]);
    expect(second.state.lit).toBe(true);
  });

  it("points the light at the block on the hook, and at the tower that wants it next", () => {
    const s = begun(2, 7);
    // Holding the bottom block of the second tower: the light goes to that tower, and the block is on the hook.
    const held = act(goTo(s, yardOf(s, s.plan[1][0])).state, "down").state;
    expect(nextNeeded(held)).toEqual({ block: s.plan[1][0], from: null, place: 1, height: 0 });
    // Holding a block no tower wants yet: the light goes to the first block wanted, in the yard.
    const other = act(goTo(s, yardOf(s, s.plan[1][2])).state, "down").state;
    expect(nextNeeded(other)).toEqual({ block: s.plan[0][0], from: yardOf(s, s.plan[0][0]), place: 0, height: 0 });
  });

  it("makes up no more than a tenth of a second for a long pause", () => {
    const s = begun();
    const later = tickStack(s, s.time + 100);
    expect(later.state.played - s.played).toBeCloseTo(0.1, 9);
    expect(later.events).toEqual([]);
    expect(later.state.time).toBe(s.time + 100);
  });

  it("finishes when the pad matches the picture, and keeps what is built", () => {
    const s = begun(2, 7);
    const built = buildAll(s);
    expect(of(built.events, "placed").map((event) => event.right)).toEqual([1, 2, 3, 4, 5]);
    // The round finishes once the last block has gone on, not while it is still on its way down.
    const last = s.plan[1][2];
    let almost = s;
    for (const place of [0, 0, 1, 1]) almost = placeNext(almost, place).state;
    const holding = act(goTo(almost, yardOf(almost, last)).state, "down").state;
    const lowering = pressStack(goTo(holding, padStop(s, 1)).state, "down");
    expect(lowering.events).toEqual([{ type: "placed", block: last, place: 1, height: 2, right: 5, need: 5 }]);
    const settling = run(lowering.state, STACKING.drop - 0.1);
    expect(settling.events).toEqual([]);
    expect(run(settling.state, 0.15).events).toEqual([{ type: "finish" }]);
    expect(built.events.slice(-2)).toEqual([
      { type: "placed", block: s.plan[1][2], place: 1, height: 2, right: 5, need: 5 },
      { type: "finish" },
    ]);
    expect(built.state.phase).toBe("finish");
    expect(built.state.pad).toEqual(s.plan);
    expect(stackResult(built.state)).toEqual({ right: 5, need: 5, passed: true });
    expect(nextNeeded(built.state)).toBeNull();
    expect(pressStack(built.state, "left")).toEqual({ state: built.state, events: [] });
    expect(pressStack(built.state, "down")).toEqual({ state: built.state, events: [] });
    const cheering = run(built.state, STACKING.cheer - 0.1);
    expect(cheering.events).toEqual([]);
    const done = run(cheering.state, 0.2);
    expect(done.events).toEqual([{ type: "done", passed: true }]);
    expect(done.state.phase).toBe("done");
    expect(done.state.pad).toEqual(s.plan);
    expect(run(done.state, 5).events).toEqual([]);
    // The little house goes up the same way.
    const house = buildAll(begun(3, 7));
    expect(house.state.phase).toBe("finish");
    expect(house.state.pad).toEqual(house.state.plan);
  });

  it("deals the same picture and yard from the same seed", () => {
    expect(startStack(3, 11, 0)).toEqual(startStack(3, 11, 0));
    const yards = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => JSON.stringify(startStack(2, seed, 0).yard)));
    const pictures = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => JSON.stringify(startStack(2, seed, 0).plan)));
    expect(yards.size).toBeGreaterThan(1);
    expect(pictures.size).toBeGreaterThan(1);
  });
});

describe("the lever lit to help at the crane", () => {
  /** The game with its light on, as after two slips. */
  const lit = (state: StackState): StackState => ({ ...state, lit: true });

  it("is none until the light is on", () => {
    expect(stackGlow(begun())).toBeNull();
  });

  it("leads the empty hook to the lit block a stop at a time, then lowers it", () => {
    const start = lit(begun(2));
    const next = nextNeeded(start);
    if (!next || next.from === null) throw new Error("the first block should wait in the yard");
    for (let stop = 0; stop < stopCount(start); stop++) {
      const there = { ...start, hook: { ...start.hook, stop } };
      expect(stackGlow(there), `hook at stop ${stop}`).toBe(stop < next.from ? "right" : stop > next.from ? "left" : "down");
    }
  });

  it("leads the block on the hook to the tower that wants it, then lowers it on", () => {
    const start = begun(2);
    const first = nextNeeded(start);
    if (!first || first.from === null) throw new Error("the first block should wait in the yard");
    const holding = lit(act(goTo(start, first.from).state, "down").state);
    expect(holding.hook.holding).toEqual(first.block);
    const tower = padStop(holding, first.place);
    expect(stackGlow(holding)).toBe("right");
    expect(stackGlow(goTo(holding, tower).state)).toBe("down");
    expect(stackGlow({ ...holding, hook: { ...holding.hook, stop: stopCount(holding) - 1 } })).toBe(tower === stopCount(holding) - 1 ? "down" : "left");
  });

  it("leads a block no tower wants yet back to the spot it came from", () => {
    const start = begun(1);
    // The top of the one tower: the picture wants two others under it first.
    const top = start.plan[0][start.plan[0].length - 1];
    const from = yardOf(start, top);
    const holding = lit(act(goTo(start, from).state, "down").state);
    expect(holding.hook.holding).toEqual(top);
    expect(stackGlow(holding)).toBe("down");
    const away = goTo(holding, padStop(holding, 0)).state;
    expect(stackGlow(away)).toBe("left");
  });

  it("is none once the picture is built", () => {
    const start = lit(begun());
    expect(stackGlow({ ...start, phase: "finish" })).toBeNull();
    expect(stackGlow({ ...start, pad: start.plan, right: start.need })).toBeNull();
  });

  it("never leads off either end of the crane's reach", () => {
    for (const round of [1, 2, 3]) {
      const start = lit(begun(round, 11));
      expect(stackGlow({ ...start, hook: { ...start.hook, stop: 0 } }), `round ${round}`).not.toBe("left");
      expect(stackGlow({ ...start, hook: { ...start.hook, stop: stopCount(start) - 1 } }), `round ${round}`).not.toBe("right");
    }
  });
});

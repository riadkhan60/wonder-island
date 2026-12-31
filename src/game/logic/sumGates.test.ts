import { describe, expect, it } from "vitest";
import { GATE_OFFSETS, GATE_ROWS } from "@/game/world/canyon/circuit";
import { aheadAlong, nearestOnTrack, roundedLoop, wrapAlong } from "@/game/world/track";
import { CANYON_GATES, circuitPlace, withRounds } from "./canyonDriving";
import { IDLE, KART, parkedKart, wrapYaw, type Kart, type KartInput } from "./kart";
import { driverInput, newDriver, type Driver } from "./kartDriver";
import { spotOn } from "./roadMarks";
import { GATES, gateLook, gatesResult, startGates, tickGates, type GatesCourse, type GatesEvent, type GatesState } from "./sumGates";

const FPS = 60;
const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };
const BACK: KartInput = { steer: 0, throttle: 0, brake: 1 };
const track = CANYON_GATES.road.track;
const ROWS = CANYON_GATES.rows;
const OFFSETS = CANYON_GATES.offsets;

/** Whoever is driving the kart: what they do with the pedals and the wheel, given the game as it stands. */
type Child = (state: GatesState) => KartInput;

const idle: Child = () => IDLE;
const flatOut: Child = () => GO;
/** A child who keeps to a steady eight metres a second, with the wheel straight. */
const steadily: Child = (state) => (state.kart.speed < 8 ? GO : IDLE);
/** A foot on the brake until the kart stands, and not a moment longer, or it would back up. */
const stopping: Child = (state) => ({ steer: 0, throttle: 0, brake: state.kart.speed > 0 ? 1 : 0 });

interface Played {
  state: GatesState;
  events: GatesEvent[];
  seconds: number;
}

/** Plays a game on, a frame at a time, for so long or until something happens. */
function play(
  from: GatesState,
  child: Child,
  limit: number,
  until: (state: GatesState, events: GatesEvent[]) => boolean = () => false,
  watch: (state: GatesState, events: GatesEvent[]) => void = () => undefined,
  fps = FPS,
  course: GatesCourse = CANYON_GATES,
): Played {
  let state = from;
  const events: GatesEvent[] = [];
  let frames = 0;
  while (frames < limit * fps) {
    const tick = tickGates(state, state.time + 1 / fps, child(state), course);
    state = tick.state;
    events.push(...tick.events);
    frames++;
    watch(state, tick.events);
    if (until(state, tick.events)) break;
  }
  return { state, events, seconds: frames / fps };
}

const of = <T extends GatesEvent["type"]>(events: GatesEvent[], type: T) => events.filter((event): event is Extract<GatesEvent, { type: T }> => event.type === type);
/** What the game tells of itself, leaving out the sounds of the kart. */
const told = (events: GatesEvent[]) => events.filter((event) => event.type !== "kart");
const saw =
  (type: GatesEvent["type"]) =>
  (_: GatesState, events: GatesEvent[]) =>
    events.some((event) => event.type === type);
const sorted = (numbers: readonly number[]) => [...numbers].sort((a, b) => a - b);

/** A game just begun: the first sum has been asked, and the kart has not moved. */
const begun = (round = 1, seed = 7): GatesState => play(startGates(round, seed, 0, CANYON_GATES), idle, 1 / FPS).state;

/** The same game with the kart lifted to another place on the road: facing the way the road goes, or turned right round. */
function put(state: GatesState, along: number, side: number, speed = 0, turned = false): GatesState {
  const spot = spotOn(track, { along, side });
  const kart: Kart = { ...parkedKart({ x: spot.x, z: spot.z, yaw: turned ? wrapYaw(spot.yaw + Math.PI) : spot.yaw }, CANYON_GATES.world), speed };
  return { ...state, kart };
}

/** Where the kart is on the circuit. */
const where = (state: GatesState) => circuitPlace(state.kart.x, state.kart.z);
/** How far past a row the kart is, the way the road runs: less than nothing, short of it. */
const past = (state: GatesState, row: number) => aheadAlong(track, ROWS[row], where(state).along);

/**
 * Drives the kart straight across a row, so far to the right of the middle of the road: from eight metres short of
 * the row to six past it, the way the road runs, or against it with the kart turned round.
 */
function across(state: GatesState, row: number, side: number, turned = false, course: GatesCourse = CANYON_GATES): Played {
  const from = put(state, ROWS[row] + (turned ? 8 : -8), side, 8, turned);
  return play(from, steadily, 4, (now) => (turned ? past(now, row) <= -6 : past(now, row) >= 6), undefined, FPS, course);
}

/** Straight through one of a row's gates, counted from the left of the way the road runs. */
const through = (state: GatesState, row: number, gate: number, turned = false) => across(state, row, OFFSETS[gate], turned);

/** Which gate of a row shows the right answer, and which gate shows some other number. */
const rightGate = (state: GatesState, row: number) => state.shown[row].indexOf(state.sum.answer);
const gateOf = (state: GatesState, row: number, shows: number) => state.shown[row].indexOf(shows);
/** The numbers on the gates that are not the answer. */
const others = (state: GatesState) => state.sum.choices.filter((choice) => choice !== state.sum.answer);

/** Every gate of every row, and how it looks. */
function looks(state: GatesState): string[][] {
  return ROWS.map((_, row) => OFFSETS.map((__, gate) => gateLook(state, row, gate)));
}

describe("the canyon's gates", () => {
  it("stand in rows of three across the circuit, filling the road, with the kart starting on the straight well short of the first", () => {
    expect(CANYON_GATES.rows).toEqual(GATE_ROWS);
    expect(CANYON_GATES.offsets).toEqual(GATE_OFFSETS);
    // The start straight runs east along z = 46.
    const start = spotOn(track, CANYON_GATES.start);
    expect(start.z).toBeCloseTo(46, 5);
    expect(start.yaw).toBeCloseTo(Math.PI / 2, 5);
    expect(aheadAlong(track, CANYON_GATES.start.along, ROWS[0])).toBeGreaterThan(40);
    // Each gate reaches half way to the next, and the outer two stop short of the edge of the road.
    for (let gate = 1; gate < OFFSETS.length; gate++) expect(OFFSETS[gate] - OFFSETS[gate - 1]).toBeCloseTo(GATES.reach * 2, 9);
    expect(OFFSETS[OFFSETS.length - 1] + GATES.reach).toBeLessThanOrEqual(CANYON_GATES.road.halfWidth);
    expect(OFFSETS[0] - GATES.reach).toBeGreaterThanOrEqual(-CANYON_GATES.road.halfWidth);
  });
});

describe("the start of Sum Gates", () => {
  it("sets the kart down on the road, standing, with a sum to answer and nothing right yet", () => {
    const state = startGates(1, 7, 100, CANYON_GATES);
    expect(state.phase).toBe("drive");
    expect(state.time).toBe(100);
    expect(state.kart).toMatchObject({ ...spotOn(track, CANYON_GATES.start), speed: 0 });
    expect(state.right).toBe(0);
    expect(state.slips).toBe(0);
    expect(state.tried).toEqual([]);
    expect(state.asked).toEqual([state.sum.text]);
    expect(state.sum.choices).toHaveLength(OFFSETS.length);
    expect(state.sum.choices).toContain(state.sum.answer);
    expect(gatesResult(state)).toEqual({ right: 0, need: GATES.need, passed: false });
    for (const row of looks(state)) expect(row).toEqual(["plain", "plain", "plain"]);
  });

  it("asks the first sum the moment it begins, and only the once", () => {
    const start = startGates(1, 7, 100, CANYON_GATES);
    const first = tickGates(start, 100 + 1 / FPS, IDLE, CANYON_GATES);
    expect(first.events).toEqual([{ type: "ask", sum: start.sum, first: true }]);
    expect(play(first.state, idle, 3).events).toEqual([]);
  });

  it("asks adding in the first round, taking away in the second and times tables in the third", () => {
    for (let seed = 1; seed <= 20; seed++) {
      expect(startGates(1, seed, 0, CANYON_GATES).sum.text).toMatch(/^\d+ \+ \d+$/);
      expect(startGates(2, seed, 0, CANYON_GATES).sum.text).toMatch(/^\d+ − \d+$/);
      expect(startGates(3, seed, 0, CANYON_GATES).sum.text).toMatch(/^\d+ × \d+$/);
    }
    // A round there is none of is played like the nearest there is.
    expect(startGates(0, 7, 0, CANYON_GATES).sum.text).toContain("+");
    expect(startGates(-3, 7, 0, CANYON_GATES).sum.text).toContain("+");
    expect(startGates(9, 7, 0, CANYON_GATES).sum.text).toContain("×");
    expect(startGates(9, 7, 0, CANYON_GATES).round).toBe(3);
    expect(startGates(0, 7, 0, CANYON_GATES).round).toBe(1);
  });

  it("shows the sum's answers on every row of gates, each row in an order of its own", () => {
    const place = [0, 0, 0];
    let mixed = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const state = startGates(1, seed, 0, CANYON_GATES);
      expect(state.shown).toHaveLength(ROWS.length);
      for (const [row, numbers] of state.shown.entries()) {
        expect(sorted(numbers)).toEqual(sorted(state.sum.choices));
        place[rightGate(state, row)]++;
      }
      if (new Set(state.shown.map((numbers) => numbers.join())).size > 1) mixed++;
    }
    // The right answer is as often on the left as in the middle or on the right: about 600 times each of 1,800.
    for (const count of place) expect(count).toBeGreaterThan(520);
    // And the rows are not all alike (six rows the same by chance is one game in thousands).
    expect(mixed).toBeGreaterThan(295);
  });
});

describe("a gate driven through", () => {
  it("with the right answer on it counts one, and a new sum is asked at once", () => {
    const start = begun();
    const gate = rightGate(start, 0);
    const drive = through(start, 0, gate);
    expect(told(drive.events)).toEqual([
      { type: "right", row: 0, gate, answer: start.sum.answer, right: 1, need: GATES.need },
      { type: "ask", sum: drive.state.sum, first: false },
    ]);
    expect(drive.state.sum.text).not.toBe(start.sum.text);
    expect(drive.state.right).toBe(1);
    expect(drive.state.asked).toEqual([start.sum.text, drive.state.sum.text]);
    expect(gatesResult(drive.state)).toEqual({ right: 1, need: GATES.need, passed: false });
    // Every row now shows the new sum's answers.
    for (const numbers of drive.state.shown) expect(sorted(numbers)).toEqual(sorted(drive.state.sum.choices));
  });

  it("with another number on it is a slip: the sum stays to be tried again, and that number is marked on every row", () => {
    const start = begun();
    const [chosen] = others(start);
    const gate = gateOf(start, 0, chosen);
    const drive = through(start, 0, gate);
    expect(told(drive.events)).toEqual([{ type: "slip", row: 0, gate, chosen }]);
    expect(drive.state.sum).toEqual(start.sum);
    expect(drive.state.shown).toEqual(start.shown);
    expect(drive.state.asked).toEqual(start.asked);
    expect(drive.state.right).toBe(0);
    expect(drive.state.slips).toBe(1);
    expect(drive.state.tried).toEqual([chosen]);
    for (let row = 0; row < ROWS.length; row++) {
      for (let at = 0; at < OFFSETS.length; at++) expect(gateLook(drive.state, row, at)).toBe(start.shown[row][at] === chosen ? "tried" : "plain");
    }
  });

  it("lights the right gate up on every row after two slips, and says so once", () => {
    const start = begun();
    const [chosen, other] = others(start);
    const one = through(start, 0, gateOf(start, 0, chosen));
    expect(of(one.events, "glow")).toEqual([]);
    // The same wrong number again, at the next row: it is a second slip all the same.
    const two = through(one.state, 1, gateOf(start, 1, chosen));
    expect(told(two.events)).toEqual([{ type: "slip", row: 1, gate: gateOf(start, 1, chosen), chosen }, { type: "glow" }]);
    expect(two.state.slips).toBe(2);
    expect(two.state.tried).toEqual([chosen]);
    for (let row = 0; row < ROWS.length; row++) {
      for (let at = 0; at < OFFSETS.length; at++) {
        const shows = start.shown[row][at];
        expect(gateLook(two.state, row, at)).toBe(shows === start.sum.answer ? "glow" : shows === chosen ? "tried" : "plain");
      }
    }
    // A third slip, on the other wrong number: nothing more is said of the light.
    const three = through(two.state, 0, gateOf(start, 0, other));
    expect(told(three.events)).toEqual([{ type: "slip", row: 0, gate: gateOf(start, 0, other), chosen: other }]);
    expect(three.state.tried).toEqual([chosen, other]);
    expect(three.state.slips).toBe(3);
    // Through the lit gate at last: the next sum starts with nothing lit and nothing marked.
    const four = through(three.state, 1, rightGate(three.state, 1));
    expect(of(four.events, "right")).toHaveLength(1);
    expect(four.state.slips).toBe(0);
    expect(four.state.tried).toEqual([]);
    for (const row of looks(four.state)) expect(row).toEqual(["plain", "plain", "plain"]);
  });

  it("is the one the middle of the kart goes through, right up to the post between two gates", () => {
    const start = begun();
    const which = (side: number): number | null => {
      const events = told(across(start, 0, side).events);
      expect(events.length).toBeLessThanOrEqual(2);
      const [first] = events;
      if (!first) return null;
      return first.type === "right" || first.type === "slip" ? first.gate : -1;
    };
    expect(which(0.3)).toBe(1);
    expect(which(1.4)).toBe(1);
    expect(which(1.8)).toBe(2);
    expect(which(-1.4)).toBe(1);
    expect(which(-1.8)).toBe(0);
    expect(which(4.6)).toBe(2);
    expect(which(-4.6)).toBe(0);
  });

  it("is not there at the side of the road: a kart that goes round the row is told it missed, and nothing else changes", () => {
    const start = begun();
    for (const [row, side] of [
      [0, -5.2],
      [0, -6.5],
      [1, 5.2],
      [1, GATES.rowReach - 0.5],
    ]) {
      const drive = across(start, row, side);
      expect(told(drive.events), `${row} ${side}`).toEqual([{ type: "missed", row }]);
      expect(drive.state).toMatchObject({ right: 0, slips: 0, tried: [], sum: start.sum, asked: start.asked, shown: start.shown });
    }
  });

  it("is nothing to a kart far out on the sand, level with a row", () => {
    const start = begun();
    // Twelve metres east of the east straight, with the house that stands there taken out of the way.
    const open: GatesCourse = { ...CANYON_GATES, world: { ...CANYON_GATES.world, obstacles: [] } };
    const drive = across(start, 1, GATES.rowReach + 2, false, open);
    expect(past(drive.state, 1)).toBeGreaterThanOrEqual(6);
    expect(where(drive.state).side).toBeCloseTo(GATES.rowReach + 2, 1);
    expect(told(drive.events)).toEqual([]);
  });

  it("is none of a kart's business on the far side of a road that doubles back close by", () => {
    // A long thin loop: out east along z = 0 and back west along z = 12, with one row of gates half way along the way out.
    const thin = roundedLoop([{ x: -80, z: 0, radius: 6 }, { x: 80, z: 0, radius: 6 }, { x: 80, z: 12, radius: 6 }, { x: -80, z: 12, radius: 6 }]);
    const out = nearestOnTrack(thin, 0, 0)!.along;
    const back = nearestOnTrack(thin, 0, 12)!.along;
    const course: GatesCourse = {
      world: { support: () => 0, ground: () => 0, surface: () => "road", deepWater: -1, obstacles: [] },
      road: { track: thin, halfWidth: 5 },
      rows: [out],
      offsets: OFFSETS,
      // On the way back, well before the row, and wide: off the edge of its own side and nearer the middle of the other.
      start: { along: back - 60, side: 6.5 },
    };
    const start = startGates(1, 7, 0, course);
    expect(start.kart.x).toBeCloseTo(60, 6);
    expect(start.kart.z).toBeCloseTo(5.5, 6);
    const run = play(start, flatOut, 8, (state) => state.kart.x < -20, undefined, FPS, course);
    expect(run.state.kart.x).toBeLessThan(-20);
    expect(run.state.kart.z).toBeCloseTo(5.5, 6);
    expect(told(run.events)).toEqual([{ type: "ask", sum: start.sum, first: true }]);
    // The same drive on the way out, the same distance from its middle, goes round the side of the row.
    const outward = play(startGates(1, 7, 0, { ...course, start: { along: out - 20, side: 5.5 } }), flatOut, 8, (state) => state.kart.x > 20, undefined, FPS, course);
    expect(of(outward.events, "missed")).toEqual([{ type: "missed", row: 0 }]);
  });

  it("counts whichever way the kart goes through it: turned right round, or backing", () => {
    const start = begun();
    const gate = rightGate(start, 0);
    const turned = through(start, 0, gate, true);
    expect(of(turned.events, "right")).toEqual([{ type: "right", row: 0, gate, answer: start.sum.answer, right: 1, need: GATES.need }]);
    // Backing through another gate from beyond the row.
    const [chosen] = others(start);
    const wrong = gateOf(start, 1, chosen);
    const backing = play(put(start, ROWS[1] + 8, OFFSETS[wrong]), () => BACK, 6, (now) => past(now, 1) <= -6);
    expect(past(backing.state, 1)).toBeLessThanOrEqual(-6);
    expect(told(backing.events)).toEqual([{ type: "slip", row: 1, gate: wrong, chosen }]);
  });

  it("counts once for a kart that stops on the line and rolls to and fro, until it has gone away and come back", () => {
    const start = begun();
    const [chosen] = others(start);
    const gate = gateOf(start, 0, chosen);
    let state = put(start, ROWS[0] - 0.3, OFFSETS[gate]);
    const events: GatesEvent[] = [];
    let furthest = 0;
    const run = (child: Child, seconds: number) => {
      const played = play(state, child, seconds, undefined, (now) => {
        furthest = Math.max(furthest, Math.abs(past(now, 0)));
      });
      state = played.state;
      events.push(...played.events);
    };
    // Over the line, back over it, and over it again.
    run(flatOut, 0.5);
    expect(past(state, 0)).toBeGreaterThan(0.3);
    run(() => BACK, 1.2);
    expect(past(state, 0)).toBeLessThan(-0.3);
    run(flatOut, 1.1);
    expect(past(state, 0)).toBeGreaterThan(0.3);
    // All of it close by the row.
    expect(furthest).toBeLessThan(GATES.rowBand - 0.5);
    expect(told(events)).toEqual([{ type: "slip", row: 0, gate, chosen }]);
    expect(state.slips).toBe(1);
    // Away, and back through the same gate: now it is a second slip.
    const again = through(state, 0, gate);
    expect(of(again.events, "slip")).toHaveLength(1);
    expect(again.state.slips).toBe(2);
  });

  it("counts at once for a kart that comes back through another gate of the same row", () => {
    const start = begun();
    const [chosen] = others(start);
    // Through a wrong gate, braking: it stops half a metre past the line.
    const wrong = play(put(start, ROWS[0] - 1, OFFSETS[gateOf(start, 0, chosen)], 8), stopping, 1.5);
    expect(of(wrong.events, "slip")).toHaveLength(1);
    expect(wrong.state.kart.speed).toBe(0);
    expect(past(wrong.state, 0)).toBeGreaterThan(0.2);
    expect(past(wrong.state, 0)).toBeLessThan(1);
    // Across to stand before the right gate, still close by the row, and back through that one.
    const gate = rightGate(start, 0);
    const back = play(put(wrong.state, ROWS[0] + 3, OFFSETS[gate]), () => BACK, 3, (now) => past(now, 0) < -2);
    expect(of(back.events, "right")).toEqual([{ type: "right", row: 0, gate, answer: start.sum.answer, right: 1, need: GATES.need }]);
  });
});

/** A game with so many answered right: through the right gate of the first row and of the second, turn about. */
function answered(count: number, round = 1, seed = 7): GatesState {
  let state = begun(round, seed);
  for (let i = 0; i < count; i++) state = through(state, i % 2, rightGate(state, i % 2)).state;
  return state;
}

describe("the last right answer", () => {
  /** One short of done, eight metres short of the right gate of the first row and going well. */
  const nearly = () => {
    const state = answered(GATES.need - 1);
    return put(state, ROWS[0] - 8, OFFSETS[rightGate(state, 0)], 12);
  };
  /** A child who drives straight for the gate, and afterwards keeps a foot hard down with the wheel right over. */
  const heedless: Child = (state) => (state.phase === "drive" ? GO : { steer: 1, throttle: 1, brake: 0 });

  it("finishes the game: the kart is brought to a stop by itself, whatever the child does, and then it is done", () => {
    const from = nearly();
    expect(from.phase).toBe("drive");
    expect(gatesResult(from)).toEqual({ right: GATES.need - 1, need: GATES.need, passed: false });
    const gate = rightGate(from, 0);
    const at: Partial<Record<GatesEvent["type"], number>> = {};
    const last = play(from, heedless, 12, (state) => state.phase === "done", (state, events) => {
      for (const event of events) at[event.type] ??= state.time;
    });
    expect(told(last.events)).toEqual([
      { type: "right", row: 0, gate, answer: from.sum.answer, right: GATES.need, need: GATES.need },
      { type: "finish" },
      { type: "done", passed: true },
    ]);
    // Stopped a few metres past the gate, still in line with it: the wheel was not the child's any more.
    expect(last.state.kart.speed).toBe(0);
    expect(past(last.state, 0)).toBeGreaterThan(0);
    expect(past(last.state, 0)).toBeLessThan(6);
    expect(where(last.state).side).toBeCloseTo(OFFSETS[gate], 1);
    // Done once there has been time for a cheer, and not long after.
    expect(at.done! - at.finish!).toBeGreaterThanOrEqual(GATES.cheer - 1e-9);
    expect(at.done! - at.finish!).toBeLessThan(GATES.cheer + 0.1);
    expect(gatesResult(last.state)).toEqual({ right: GATES.need, need: GATES.need, passed: true });
  });

  it("has passed from the moment it is given, before the kart has stopped", () => {
    const finishing = play(nearly(), heedless, 3, saw("finish")).state;
    expect(finishing.phase).toBe("finish");
    expect(finishing.kart.speed).toBeGreaterThan(5);
    expect(gatesResult(finishing)).toEqual({ right: GATES.need, need: GATES.need, passed: true });
  });

  it("stops a kart that was backing through the gate just the same, within a metre or so, and never sends it forwards", () => {
    const state = answered(GATES.need - 1);
    const from = put(state, ROWS[0] + 8, OFFSETS[rightGate(state, 0)]);
    for (const fps of [60, 15]) {
      let forwards = 0;
      const watch = (now: GatesState) => {
        forwards = Math.max(forwards, now.kart.speed);
      };
      const last = play(from, () => BACK, 12, (now) => now.phase === "done", watch, fps);
      expect(last.state.phase, `${fps}`).toBe("done");
      expect(last.state.kart.speed, `${fps}`).toBe(0);
      expect(forwards, `${fps}`).toBe(0);
      expect(past(last.state, 0), `${fps}`).toBeLessThan(0);
      expect(past(last.state, 0), `${fps}`).toBeGreaterThan(-1.5);
    }
  });

  it("leaves no gate lit or marked, even after slips at the last sum", () => {
    let state = answered(GATES.need - 1);
    const [chosen, other] = others(state);
    state = through(state, 1, gateOf(state, 1, chosen)).state;
    state = through(state, 0, gateOf(state, 0, other)).state;
    expect(looks(state).flat()).toContain("glow");
    expect(looks(state).flat()).toContain("tried");
    const last = through(state, 1, rightGate(state, 1));
    expect(of(last.events, "finish")).toHaveLength(1);
    for (const row of looks(last.state)) expect(row).toEqual(["plain", "plain", "plain"]);
  });

  it("is the end: nothing more happens, however long the game is left or whatever is pressed", () => {
    const done = play(nearly(), heedless, 12, (state) => state.phase === "done").state;
    const after = play(done, heedless, 5);
    expect(after.events).toEqual([]);
    expect(after.state.kart).toEqual(done.kart);
    expect(after.state.phase).toBe("done");
  });

  it("does not wait for ever for a kart that cannot stop: one high in the air is given so long and no longer", () => {
    const finishing = play(nearly(), heedless, 3, saw("finish")).state;
    const flying: GatesState = { ...finishing, kart: { ...finishing.kart, y: finishing.kart.y + 500, airborne: true, lift: 0 } };
    const last = play(flying, heedless, 30, (state) => state.phase === "done");
    expect(last.state.phase).toBe("done");
    expect(last.state.kart.airborne).toBe(true);
    expect(last.state.time - finishing.since).toBeGreaterThanOrEqual(GATES.giveUp - 1e-9);
    expect(last.state.time - finishing.since).toBeLessThan(GATES.giveUp + 0.1);
  });
});

describe("the sums of a game", () => {
  it("are never the same twice", () => {
    for (const round of [1, 2, 3]) {
      for (let seed = 1; seed <= 12; seed++) {
        const state = answered(GATES.need - 1, round, seed);
        expect(state.asked).toHaveLength(GATES.need);
        expect(new Set(state.asked).size, `round ${round} seed ${seed}: ${state.asked.join(", ")}`).toBe(GATES.need);
      }
    }
  });

  it("are the same from the same seed, and others from another", () => {
    expect(startGates(1, 7, 0, CANYON_GATES)).toEqual(startGates(1, 7, 0, CANYON_GATES));
    expect(answered(3, 2, 11)).toEqual(answered(3, 2, 11));
    const firsts = new Set(Array.from({ length: 30 }, (_, seed) => startGates(1, seed + 1, 0, CANYON_GATES).sum.text));
    expect(firsts.size).toBeGreaterThan(15);
  });
});

describe("the kart in Sum Gates", () => {
  it("is the child's to drive, geared down a little: it stands until they press go, and flat out goes at three quarters of its best", () => {
    const start = begun();
    expect(play(start, idle, 3).state.kart).toEqual(start.kart);
    let fastest = 0;
    const run = play(start, flatOut, 3, undefined, (state) => {
      fastest = Math.max(fastest, state.kart.speed);
    });
    expect(GATES.gear).toBeCloseTo(0.75, 9);
    expect(fastest).toBeCloseTo(KART.top * GATES.gear, 6);
    // East along the start straight, left is north.
    expect(run.state.kart.x).toBeGreaterThan(start.kart.x + 20);
    expect(run.state.kart.z).toBeCloseTo(start.kart.z, 6);
    const left = play(start, () => ({ steer: -0.3, throttle: 1, brake: 0 }), 2).state.kart;
    expect(left.z).toBeLessThan(start.kart.z - 1);
    // The brake and backing up are as they always are.
    const backing = play(start, () => BACK, 2).state.kart;
    expect(backing.speed).toBeCloseTo(-KART.reverseTop, 6);
  });

  it("tells what happens to it, for the sound of it: a post in the road is bumped into", () => {
    const start = begun();
    const post = spotOn(track, { along: CANYON_GATES.start.along + 6, side: CANYON_GATES.start.side });
    const course: GatesCourse = { ...CANYON_GATES, world: withRounds(CANYON_GATES.world, [{ x: post.x, z: post.z, reach: 0.4 }]) };
    const run = play(start, flatOut, 2, undefined, undefined, FPS, course);
    const bumps = of(run.events, "kart").filter((event) => event.event.type === "bump");
    expect(bumps).toHaveLength(1);
    expect(told(run.events)).toEqual([]);
  });

  it("goes just the same on a slow phone", () => {
    const start = begun();
    const smooth = play(start, flatOut, 4).state.kart;
    for (const fps of [30, 20, 15]) {
      const slow = play(start, flatOut, 4, undefined, undefined, fps).state.kart;
      expect(Math.hypot(slow.x - smooth.x, slow.z - smooth.z), `${fps}`).toBeLessThan(1e-6);
      expect(slow.speed).toBeCloseTo(smooth.speed, 6);
    }
  });

  it("does not make up for a long pause: the game was in the background", () => {
    const moving = play(begun(), flatOut, 2).state;
    const later = tickGates(moving, moving.time + 30, GO, CANYON_GATES).state;
    expect(later.time).toBe(moving.time + 30);
    const moved = Math.hypot(later.kart.x - moving.kart.x, later.kart.z - moving.kart.z);
    expect(moved).toBeGreaterThan(0.5);
    expect(moved).toBeLessThan(KART.top * 0.1 + 0.01);
  });

  it("is never hurried: left standing for minutes, nothing is lost, and all that comes is the light on the right gates", () => {
    const start = begun();
    const waited = play(start, idle, 240);
    expect(waited.events).toEqual([{ type: "glow" }]);
    expect({ ...waited.state, time: 0, waited: 0 }).toEqual({ ...start, time: 0, waited: 0 });
    const early = play(start, idle, GATES.glowTime - 1);
    expect(early.events).toEqual([]);
    const gate = start.shown[0].indexOf(start.sum.answer);
    expect(gateLook(early.state, 0, gate)).toBe("plain");
    expect(gateLook(waited.state, 0, gate)).toBe("glow");
  });
});

describe("children at the gates", () => {
  /** A driver who keeps to a lane of their choosing, as fast as the road allows. */
  function driving(lane: (state: GatesState, along: number) => number): Child {
    let driver: Driver | null = null;
    return (state) => {
      driver ??= newDriver(where(state).along);
      const drive = driverInput(state.kart, driver, 1 / FPS, CANYON_GATES.road, { lane: lane(state, driver.along), pace: 1 });
      driver = drive.driver;
      return drive.input;
    };
  }
  /** The lane of the right gate of the row ahead. */
  const rightLane = (state: GatesState, along: number): number => {
    let lane = 0;
    let nearest = Infinity;
    for (const [row, at] of ROWS.entries()) {
      const ahead = wrapAlong(track, at - along);
      if (ahead > 1 && ahead < nearest) {
        nearest = ahead;
        lane = OFFSETS[rightGate(state, row)];
      }
    }
    return lane;
  };

  it("one who works every sum out is done in five rows, with time to read each: four seconds and more between them", () => {
    const times: number[] = [];
    const run = play(begun(), driving(rightLane), 200, (state) => state.phase === "done", (state, events) => {
      for (const event of events) if (event.type === "right") times.push(state.time);
    });
    expect(run.state.phase).toBe("done");
    expect(of(run.events, "right").map((event) => event.row)).toEqual([0, 1, 2, 3, 4]);
    expect(of(run.events, "slip")).toEqual([]);
    expect(of(run.events, "missed")).toEqual([]);
    expect(times[0]).toBeGreaterThan(4);
    for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1], `row ${i}`).toBeGreaterThan(4);
  });

  it("one who only ever drives down the middle gets there too: there is no way to lose", () => {
    const run = play(begun(), driving(() => 0), 900, (state) => state.phase === "done");
    expect(run.state.phase).toBe("done");
    expect(gatesResult(run.state)).toEqual({ right: GATES.need, need: GATES.need, passed: true });
    expect(of(run.events, "slip").length).toBeGreaterThan(0);
    expect(of(run.events, "glow").length).toBeGreaterThan(0);
    for (const event of [...of(run.events, "slip"), ...of(run.events, "right")]) expect(event.gate).toBe(1);
  });
});

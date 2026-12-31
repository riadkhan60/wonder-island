import { describe, expect, it } from "vitest";
import { JUMP_STRIP, jumpLineX, jumpPadX } from "@/game/world/canyon/sites";
import { BASE_HEIGHT } from "@/game/world/canyon/terrain";
import { CANYON_JUMP, CANYON_ROADS } from "./canyonDriving";
import { IDLE, KART, flightDistance, flightTime, parkedKart, type KartInput } from "./kart";
import {
  JUMP,
  airTime,
  jumpResult,
  lineLook,
  padGlance,
  padLabel,
  padLook,
  runTime,
  startJump,
  takeoffSpeed,
  tickJump,
  type JumpCourse,
  type JumpEvent,
  type JumpState,
} from "./longJump";

const FPS = 60;
const LEFT: KartInput = { steer: -1, throttle: 0, brake: 0 };
const RIGHT: KartInput = { steer: 1, throttle: 0, brake: 0 };
const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };

const { lines, pads } = CANYON_JUMP;
const LAST = lines.length - 1;
/** How steeply the ramp climbs: metres up for a metre along. */
const RISE = CANYON_JUMP.rampHeight / CANYON_JUMP.rampLength;

/** Whoever is playing: what they do with the wheel and the pedals, given the game as it stands. */
type Child = (state: JumpState) => KartInput;

const idle: Child = () => IDLE;

interface Played {
  state: JumpState;
  events: JumpEvent[];
  seconds: number;
}

/** Plays a game on, a frame at a time, for so long or until something happens. */
function play(
  from: JumpState,
  child: Child,
  limit: number,
  until: (state: JumpState, events: JumpEvent[]) => boolean = () => false,
  watch: (state: JumpState, events: JumpEvent[]) => void = () => undefined,
  fps = FPS,
  course: JumpCourse = CANYON_JUMP,
): Played {
  let state = from;
  const events: JumpEvent[] = [];
  let frames = 0;
  const most = Math.round(limit * fps);
  while (frames < most) {
    const tick = tickJump(state, state.time + 1 / fps, child(state), course);
    state = tick.state;
    events.push(...tick.events);
    frames++;
    watch(state, tick.events);
    if (until(state, tick.events)) break;
  }
  return { state, events, seconds: frames / fps };
}

const saw =
  (type: JumpEvent["type"]) =>
  (_: JumpState, events: JumpEvent[]) =>
    events.some((event) => event.type === type);
const of = <T extends JumpEvent["type"]>(events: JumpEvent[], type: T) => events.filter((event): event is Extract<JumpEvent, { type: T }> => event.type === type);

/** A game that has just begun: the first pad has been asked for, and nothing has been touched. */
const begun = (round = 1, seed = 7, course: JumpCourse = CANYON_JUMP): JumpState => tickJump(startJump(round, seed, 0, course), 1 / FPS, IDLE, course).state;

/** A game that has just begun, asking first for a pad with pads on both sides of it. */
function midGame(round = 1): JumpState {
  for (let seed = 1; seed < 200; seed++) {
    const state = begun(round, seed);
    if (state.target >= 3 && state.target <= 6) return state;
  }
  throw new Error("no game asks first for a pad in the middle");
}

/** One press of the wheel or a pedal, let go again. */
function tap(state: JumpState, input: KartInput, course: JumpCourse = CANYON_JUMP): Played {
  const down = tickJump(state, state.time + 1 / FPS, input, course);
  const up = tickJump(down.state, down.state.time + 1 / FPS, IDLE, course);
  return { state: up.state, events: [...down.events, ...up.events], seconds: 2 / FPS };
}

/** The kart taken to a line with taps of the wheel, and left to roll there. */
function linedUp(state: JumpState, line: number, course: JumpCourse = CANYON_JUMP): JumpState {
  let now = state;
  for (let taps = 0; taps < 40 && now.line !== line; taps++) now = tap(now, now.line < line ? LEFT : RIGHT, course).state;
  return play(now, idle, 10, (at) => at.kart.x === course.lines[line], undefined, FPS, course).state;
}

const down = (state: JumpState) => state.phase === "landed" || state.phase === "finish";

/** From the line the kart stands on: go pressed and let go, and the jump left to itself until the kart is down. */
function jump(state: JumpState, course: JumpCourse = CANYON_JUMP): Played {
  const pressed = tap(state, GO, course);
  const flown = play(pressed.state, idle, 12, down, undefined, FPS, course);
  return { state: flown.state, events: [...pressed.events, ...flown.events], seconds: pressed.seconds + flown.seconds };
}

/** After a landing: the rest on the pad, until the kart is back on a line. */
const backOn = (state: JumpState, course: JumpCourse = CANYON_JUMP): Played => play(state, idle, 10, (now) => now.phase === "aim", undefined, FPS, course);

/** A whole go at a pad: to a line, the jump, the rest, and back to a line (unless that was the last pad of the game). */
function attempt(state: JumpState, line: number, course: JumpCourse = CANYON_JUMP): Played {
  const flown = jump(linedUp(state, line, course), course);
  if (flown.state.phase === "finish") return flown;
  const back = backOn(flown.state, course);
  return { state: back.state, events: [...flown.events, ...back.events], seconds: flown.seconds + back.seconds };
}

/** A jump from a line seen frame by frame, from the press of go until the kart is down; the child does as they like once it is off. */
function watched(line: number, child: Child = idle): { frames: JumpState[]; events: JumpEvent[]; went: number } {
  const start = linedUp(begun(), line);
  const pressed = tickJump(start, start.time + 1 / FPS, GO, CANYON_JUMP);
  const frames: JumpState[] = [pressed.state];
  const flown = play(pressed.state, child, 12, down, (state) => frames.push(state));
  return { frames, events: [...pressed.events, ...flown.events], went: pressed.state.time };
}

/** A child who reads the pad asked for, taps the kart to its line and taps go. */
function reader(): Child {
  let pressed = false;
  return (state) => {
    if (state.phase !== "aim" || pressed) {
      pressed = false;
      return IDLE;
    }
    pressed = true;
    if (state.line < state.target) return LEFT;
    if (state.line > state.target) return RIGHT;
    return GO;
  };
}

/** A child who never touches the wheel: go, and go again. */
function presser(): Child {
  let pressed = false;
  return () => {
    pressed = !pressed;
    return pressed ? GO : IDLE;
  };
}

const standingAt = (x: number) => parkedKart({ x, z: CANYON_JUMP.z, yaw: Math.PI / 2 }, CANYON_ROADS);

describe("the jump strip of Turbo Canyon, as the Long Jump is played on it", () => {
  it("is the strip as it is built: ten lines behind the ramp, ten pads past it", () => {
    expect(CANYON_JUMP.z).toBe(JUMP_STRIP.z);
    expect(CANYON_JUMP.ground).toBe(BASE_HEIGHT);
    expect(CANYON_JUMP.lip).toBe(JUMP_STRIP.lip);
    expect(CANYON_JUMP.rampLength).toBe(JUMP_STRIP.rampLength);
    expect(CANYON_JUMP.rampHeight).toBe(JUMP_STRIP.rampHeight);
    expect(lines).toEqual(Array.from({ length: 10 }, (_, i) => jumpLineX(i + 1)));
    expect(pads).toEqual(Array.from({ length: 10 }, (_, i) => jumpPadX(i + 1)));
  });

  it("has the ground the game takes it to have: level, with the ramp rising evenly to its lip", () => {
    const { z, ground, lip, rampLength, rampHeight } = CANYON_JUMP;
    for (const x of [...lines, ...pads, lip - rampLength - 0.5, lip + 0.5]) expect(CANYON_ROADS.support(x, z), `at ${x}`).toBeCloseTo(ground, 6);
    for (const share of [0.1, 0.5, 0.9, 0.999]) expect(CANYON_ROADS.support(lip - rampLength * (1 - share), z), `${share} of the way up`).toBeCloseTo(ground + rampHeight * share, 6);
  });

  it("sends a kart off the ramp faster the further back it starts, and never faster than a kart can go", () => {
    const speeds = lines.map((_, line) => takeoffSpeed(CANYON_JUMP, line));
    for (let line = 1; line < speeds.length; line++) expect(speeds[line], `line ${line + 1}`).toBeGreaterThan(speeds[line - 1] + 0.5);
    expect(speeds[0]).toBeGreaterThan(7);
    expect(speeds[LAST]).toBeLessThan(KART.top);
  });

  it("flies a kart from each line to the middle of the pad of the same number", () => {
    for (let line = 0; line <= LAST; line++) {
      const speed = takeoffSpeed(CANYON_JUMP, line);
      expect(flightDistance(speed, RISE, CANYON_JUMP.rampHeight), `line ${line + 1}`).toBeCloseTo(pads[line] - CANYON_JUMP.lip, 9);
      expect(airTime(CANYON_JUMP, line), `line ${line + 1}`).toBeCloseTo(flightTime(speed, RISE, CANYON_JUMP.rampHeight), 9);
    }
  });

  it("picks up speed on the run as steadily from one line as from another, and more gently than a kart at full pedal", () => {
    for (let line = 0; line <= LAST; line++) {
      const speed = takeoffSpeed(CANYON_JUMP, line);
      const run = CANYON_JUMP.lip - lines[line];
      const push = (speed * speed) / (2 * run);
      expect(push, `line ${line + 1}`).toBeGreaterThan(4.4);
      expect(push, `line ${line + 1}`).toBeLessThan(4.6);
      expect(runTime(CANYON_JUMP, line), `line ${line + 1}`).toBeCloseTo((2 * run) / speed, 9);
    }
    expect(KART.accel).toBeGreaterThan(4.6);
  });
});

describe("the start of the Long Jump", () => {
  it("stands the kart on the first line, the one nearest the ramp, pointing at it", () => {
    const state = startJump(1, 7, 0, CANYON_JUMP);
    expect(state.phase).toBe("aim");
    expect(state.line).toBe(0);
    expect(state.kart).toEqual(standingAt(lines[0]));
    expect(jumpResult(state)).toEqual({ right: 0, need: JUMP.need, passed: false });
  });

  it("asks for a pad to land on as the game begins, and only then", () => {
    const start = startJump(1, 7, 0, CANYON_JUMP);
    const first = tickJump(start, 1 / FPS, IDLE, CANYON_JUMP);
    expect(first.events).toEqual([{ type: "ask", pad: start.target, label: padLabel(1, start.target), by: 1, first: true }]);
    expect(play(first.state, idle, 5).events).toEqual([]);
  });

  it("never asks first for the pad of the line the kart is already on, and asks for each of the others about as often", () => {
    const counts: number[] = pads.map(() => 0);
    for (let seed = 1; seed <= 900; seed++) counts[startJump(1, seed, 0, CANYON_JUMP).target]++;
    expect(counts[0]).toBe(0);
    for (let pad = 1; pad < counts.length; pad++) expect(counts[pad], `pad ${pad + 1}`).toBeGreaterThan(60);
  });

  it("counts the pads in ones in the first round, in twos in the second and in tens in the third", () => {
    expect(JUMP.by).toEqual([1, 2, 10]);
    expect([0, 4, 9].map((pad) => padLabel(1, pad))).toEqual([1, 5, 10]);
    expect([0, 6, 9].map((pad) => padLabel(2, pad))).toEqual([2, 14, 20]);
    expect([0, 6, 9].map((pad) => padLabel(3, pad))).toEqual([10, 70, 100]);
    // A round there is none of is played like the nearest there is.
    expect(padLabel(0, 4)).toBe(5);
    expect(padLabel(7, 4)).toBe(50);
    expect(startJump(0, 7, 0, CANYON_JUMP).round).toBe(1);
    expect(startJump(7, 7, 0, CANYON_JUMP).round).toBe(3);
    const asked = of(tickJump(startJump(3, 7, 0, CANYON_JUMP), 1 / FPS, IDLE, CANYON_JUMP).events, "ask")[0];
    expect(asked.by).toBe(10);
    expect(asked.label).toBe((asked.pad + 1) * 10);
  });
});

describe("picking a start line", () => {
  it("backs the kart to the next line for a tap of the wheel to the left, and brings it one nearer the ramp for a tap to the right", () => {
    const back = tap(begun(), LEFT);
    expect(back.state.line).toBe(1);
    expect(back.events).toEqual([{ type: "line", line: 1 }]);
    const twice = tap(back.state, LEFT);
    expect(twice.state.line).toBe(2);
    expect(twice.events).toEqual([{ type: "line", line: 2 }]);
    const nearer = tap(twice.state, RIGHT);
    expect(nearer.state.line).toBe(1);
    expect(nearer.events).toEqual([{ type: "line", line: 1 }]);
  });

  it("rolls the kart to its line at an easy pace, backwards or forwards, and stops it exactly there", () => {
    const speeds: number[] = [];
    const back = play(tap(begun(), LEFT).state, idle, 3, undefined, (state) => speeds.push(state.kart.speed)).state;
    expect(back.kart).toEqual(standingAt(lines[1]));
    // Backing all the way at a roll: it takes a moment, it is not just put there.
    expect(Math.min(...speeds)).toBeCloseTo(-JUMP.glide, 6);
    expect(Math.max(...speeds)).toBe(0);
    expect(speeds.filter((speed) => speed < 0).length).toBeGreaterThan(10);
    speeds.length = 0;
    const heights: number[] = [];
    const nearer = play(tap(back, RIGHT).state, idle, 3, undefined, (state) => {
      speeds.push(state.kart.speed);
      heights.push(state.kart.y);
    }).state;
    expect(nearer.kart).toEqual(standingAt(lines[0]));
    expect(Math.max(...speeds)).toBeCloseTo(JUMP.glide, 6);
    expect(Math.min(...speeds)).toBe(0);
    // On the ground all the while.
    expect(new Set(heights)).toEqual(new Set([CANYON_JUMP.ground]));
  });

  it("steps one line at once for a press, and walks on from line to line while the wheel is held over: after a wait, and then at a steady tick", () => {
    const start = begun();
    const steps: number[] = [];
    play(start, () => LEFT, 2, undefined, (state, events) => {
      if (events.some((event) => event.type === "line")) steps.push(state.time - start.time);
    });
    expect(steps).toHaveLength(6);
    expect(steps[0]).toBeCloseTo(1 / FPS, 6);
    expect(steps[1] - steps[0]).toBeCloseTo(JUMP.repeatWait, 6);
    for (let i = 2; i < steps.length; i++) expect(steps[i] - steps[i - 1], `step ${i + 1}`).toBeCloseTo(JUMP.repeatEvery, 6);
  });

  it("stops at the last line, and at the first: there is nothing further back, or nearer", () => {
    const back = play(begun(), () => LEFT, 6);
    expect(back.state.line).toBe(LAST);
    expect(back.state.kart).toEqual(standingAt(lines[LAST]));
    expect(back.events).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map((line) => ({ type: "line", line })));
    // Straight over to the other side is a press like any other.
    const front = play(back.state, () => RIGHT, 6);
    expect(front.state.line).toBe(0);
    expect(front.state.kart).toEqual(standingAt(lines[0]));
    expect(front.events).toEqual([8, 7, 6, 5, 4, 3, 2, 1, 0].map((line) => ({ type: "line", line })));
  });

  it("takes no notice of a wheel only nudged, or of the brake", () => {
    const start = linedUp(begun(), 3);
    const nudges: KartInput[] = [
      { steer: -0.4, throttle: 0, brake: 0 },
      { steer: 0.4, throttle: 0, brake: 0 },
      { steer: 0, throttle: 0, brake: 1 },
    ];
    for (const input of nudges) {
      const played = play(start, () => input, 2);
      expect(played.events).toEqual([]);
      expect(played.state.line).toBe(3);
      expect(played.state.kart).toEqual(start.kart);
    }
  });
});

describe("the go pedal", () => {
  it("starts the run from the line the kart stands on", () => {
    const start = linedUp(begun(), 4);
    const go = tickJump(start, start.time + 1 / FPS, GO, CANYON_JUMP);
    expect(go.state.phase).toBe("run");
    expect(go.events).toEqual([{ type: "go", line: 4 }]);
    expect(go.state.kart).toEqual(start.kart);
  });

  it("does nothing while it is held from before the game began: it has to be let go, and pressed", () => {
    const held = play(startJump(1, 7, 0, CANYON_JUMP), () => GO, 3);
    expect(held.state.phase).toBe("aim");
    expect(of(held.events, "go")).toEqual([]);
    expect(held.state.kart).toEqual(standingAt(lines[0]));
    // Let go for a moment, and pressed again: off it goes.
    expect(tap(tap(held.state, IDLE).state, GO).state.phase).toBe("run");
  });

  it("is not pressed by a foot only resting on it", () => {
    const start = begun();
    const resting = play(start, () => ({ steer: 0, throttle: 0.4, brake: 0 }), 2);
    expect(resting.state.phase).toBe("aim");
    expect(resting.events).toEqual([]);
  });

  it("waits for the kart to reach its line: a tap while it is still rolling there is not lost", () => {
    const rolling = tap(begun(), LEFT).state;
    expect(rolling.kart.x).toBeGreaterThan(lines[1]);
    const tapped = tap(rolling, GO);
    expect(tapped.state.phase).toBe("aim");
    expect(tapped.events).toEqual([]);
    const off = play(tapped.state, idle, 2, saw("go"));
    expect(off.events).toEqual([{ type: "go", line: 1 }]);
    expect(off.state.kart).toEqual(standingAt(lines[1]));
    // And from that line: the pad it comes down on is the second.
    expect(of(play(off.state, idle, 12, down).events, "land")).toEqual([{ type: "land", pad: 1 }]);
  });

  it("can be followed by a change of line, as long as the kart has not got to the first one: the run is from where it ends up", () => {
    const tapped = tap(tap(begun(), LEFT).state, GO).state;
    const changed = tap(tapped, LEFT).state;
    const off = play(changed, idle, 3, saw("go"));
    expect(of(off.events, "go")).toEqual([{ type: "go", line: 2 }]);
    expect(off.state.kart).toEqual(standingAt(lines[2]));
  });
});

describe("the run and the jump", () => {
  it("goes by itself once it is off, whatever is done with the wheel and the pedals", () => {
    const quiet = watched(5);
    const fiddled = watched(5, (state) => ({ steer: Math.sin(state.time * 9), throttle: state.time % 0.3 < 0.1 ? 1 : 0, brake: state.time % 0.5 < 0.25 ? 1 : 0 }));
    expect(fiddled.frames.map((frame) => frame.kart)).toEqual(quiet.frames.map((frame) => frame.kart));
    expect(fiddled.events).toEqual(quiet.events);
    expect(fiddled.frames[fiddled.frames.length - 1].line).toBe(5);
  });

  it("picks up speed all the way to the ramp, and climbs it with the ground under its wheels", () => {
    const run = watched(6).frames.filter((frame) => frame.phase === "run");
    expect(run.length).toBeGreaterThan(100);
    for (let i = 1; i < run.length; i++) {
      expect(run[i].kart.speed, `frame ${i}`).toBeGreaterThan(run[i - 1].kart.speed);
      expect(run[i].kart.x, `frame ${i}`).toBeGreaterThan(run[i - 1].kart.x);
    }
    const foot = CANYON_JUMP.lip - CANYON_JUMP.rampLength;
    for (const { kart } of run) {
      expect(kart.y, `at ${kart.x}`).toBeCloseTo(CANYON_ROADS.support(kart.x, CANYON_JUMP.z), 6);
      expect(kart).toMatchObject({ z: CANYON_JUMP.z, yaw: Math.PI / 2, airborne: false, steer: 0 });
      // On the flat it does not rise at all; on the ramp, as fast as the ramp does under it.
      expect(kart.lift, `at ${kart.x}`).toBeCloseTo(kart.x > foot ? kart.speed * RISE : 0, 6);
    }
    expect(run.filter(({ kart }) => kart.x > foot).length).toBeGreaterThan(5);
  });

  it("leaves the ramp at its lip at the speed of its line, and flies in one smooth arc", () => {
    const { frames, events } = watched(6);
    const speed = takeoffSpeed(CANYON_JUMP, 6);
    expect(of(events, "takeoff")).toEqual([{ type: "takeoff", line: 6, speed }]);
    const air = frames.filter((frame) => frame.phase === "fly");
    expect(air.length).toBeGreaterThan(60);
    for (const { kart } of air) {
      expect(kart).toMatchObject({ airborne: true, speed, leftX: CANYON_JUMP.lip, leftZ: CANYON_JUMP.z, z: CANYON_JUMP.z, yaw: Math.PI / 2 });
      expect(kart.y).toBeGreaterThan(CANYON_JUMP.ground);
      expect(kart.x).toBeGreaterThanOrEqual(CANYON_JUMP.lip);
      expect(kart.x).toBeLessThan(pads[6]);
    }
    // Up and over: it leaves rising as steeply as the ramp, tops out, and comes down.
    const lift = speed * RISE;
    expect(Math.max(...air.map(({ kart }) => kart.y))).toBeCloseTo(CANYON_JUMP.ground + CANYON_JUMP.rampHeight + (lift * lift) / (2 * KART.gravity), 2);
    expect(air[0].kart.lift).toBeGreaterThan(lift - KART.gravity / FPS - 1e-9);
    expect(air[0].kart.lift).toBeLessThanOrEqual(lift);
    expect(air[air.length - 1].kart.lift).toBeLessThan(-lift);
    for (let i = 1; i < air.length; i++) {
      expect(air[i].kart.lift - air[i - 1].kart.lift, `frame ${i}`).toBeCloseTo(-KART.gravity / FPS, 6);
      expect(air[i].kart.x - air[i - 1].kart.x, `frame ${i}`).toBeCloseTo(speed / FPS, 6);
    }
  });

  it("comes down in the middle of the pad of the same number as its line, from every line, and stops there", () => {
    for (let line = 0; line <= LAST; line++) {
      const { state, events } = jump(linedUp(begun(), line));
      expect(of(events, "land"), `line ${line + 1}`).toEqual([{ type: "land", pad: line }]);
      expect(state.kart, `line ${line + 1}`).toEqual(standingAt(pads[line]));
    }
  });

  it("takes as long over the run and over the flight as its line makes them", () => {
    for (const line of [0, 5, LAST]) {
      const { frames, went } = watched(line);
      const off = frames.find((frame) => frame.phase === "fly")!.time - went;
      const landed = frames.find((frame) => frame.phase === "landed" || frame.phase === "finish")!.time - went;
      // Seen at the first frame after it happens.
      expect(off, `line ${line + 1}`).toBeGreaterThan(runTime(CANYON_JUMP, line) - 1e-9);
      expect(off, `line ${line + 1}`).toBeLessThan(runTime(CANYON_JUMP, line) + 1 / FPS + 1e-9);
      expect(landed, `line ${line + 1}`).toBeGreaterThan(runTime(CANYON_JUMP, line) + airTime(CANYON_JUMP, line) - 1e-9);
      expect(landed, `line ${line + 1}`).toBeLessThan(runTime(CANYON_JUMP, line) + airTime(CANYON_JUMP, line) + 1 / FPS + 1e-9);
    }
  });
});

describe("landing", () => {
  it("is right on the pad asked for: it is said so, and counted", () => {
    const start = begun();
    const pad = start.target;
    const { state, events } = jump(linedUp(start, pad));
    expect(events).toEqual([
      { type: "go", line: pad },
      { type: "takeoff", line: pad, speed: takeoffSpeed(CANYON_JUMP, pad) },
      { type: "land", pad },
      { type: "right", pad, label: padLabel(1, pad), right: 1, need: JUMP.need },
    ]);
    expect(state.phase).toBe("landed");
    expect(jumpResult(state)).toEqual({ right: 1, need: JUMP.need, passed: false });
  });

  it("rests the kart on the pad for a moment, whatever is pressed, then puts it back on the line it used and asks for another pad", () => {
    const start = begun();
    const pad = start.target;
    const landed = jump(linedUp(start, pad)).state;
    const resting = play(landed, () => ({ steer: -1, throttle: 1, brake: 1 }), JUMP.rest - 0.1);
    expect(resting.state.phase).toBe("landed");
    expect(resting.events).toEqual([]);
    expect(resting.state.kart).toEqual(landed.kart);
    const back = play(resting.state, idle, 0.2);
    expect(back.state.phase).toBe("aim");
    expect(back.state.line).toBe(pad);
    expect(back.state.kart).toEqual(standingAt(lines[pad]));
    const next = back.state.target;
    expect(next).not.toBe(pad);
    expect(back.events).toEqual([
      { type: "back", line: pad, led: false },
      { type: "ask", pad: next, label: padLabel(1, next), by: 1, first: false },
    ]);
  });

  it("is too short on a pad before the one asked for, and too far on a pad past it: it is said which, and the same pad is still to be landed on", () => {
    const start = midGame(2);
    const pad = start.target;
    const short = attempt(start, pad - 1);
    expect(short.events.slice(2)).toEqual([
      { type: "land", pad: pad - 1 },
      { type: "miss", pad: pad - 1, label: padLabel(2, pad - 1), target: pad, short: true, misses: 1 },
      { type: "show" },
      { type: "back", line: pad - 1, led: false },
    ]);
    expect(short.state.target).toBe(pad);
    expect(short.state.kart).toEqual(standingAt(lines[pad - 1]));
    const far = attempt(short.state, pad + 1);
    expect(far.events.slice(2)).toEqual([
      { type: "land", pad: pad + 1 },
      { type: "miss", pad: pad + 1, label: padLabel(2, pad + 1), target: pad, short: false, misses: 2 },
      { type: "glow" },
      { type: "back", line: pad + 1, led: false },
    ]);
    expect(far.state.target).toBe(pad);
    expect(jumpResult(far.state)).toEqual({ right: 0, need: JUMP.need, passed: false });
  });

  it("needs go let go and pressed again for every jump: a pedal held down all through one does not start the next", () => {
    const start = begun();
    const first = play(tap(linedUp(start, start.target), GO).state, () => GO, 12, (state) => state.phase === "aim");
    expect(first.state.phase).toBe("aim");
    const held = play(first.state, () => GO, 3);
    expect(held.state.phase).toBe("aim");
    expect(of(held.events, "go")).toEqual([]);
    expect(tap(tap(held.state, IDLE).state, GO).state.phase).toBe("run");
  });

  it("counts a pedal let go in the air as let go: the first press once the kart is back starts the run, even in the same moment", () => {
    const start = begun();
    const back = attempt(start, start.target).state;
    const go = tickJump(back, back.time + 1 / FPS, GO, CANYON_JUMP);
    expect(go.events).toEqual([{ type: "go", line: start.target }]);
    expect(go.state.phase).toBe("run");
  });

  it("makes nothing of a press made too early, while the kart is still resting on its pad: go has to be pressed once the kart is back", () => {
    const start = begun();
    const landed = jump(linedUp(start, start.target)).state;
    // A tap during the rest, let go again before the kart is back.
    const early = backOn(tap(landed, GO).state);
    expect(of(early.events, "go")).toEqual([]);
    expect(of(play(early.state, idle, 3).events, "go")).toEqual([]);
    // A press begun during the rest and still held when the kart is back.
    const held = play(play(landed, idle, 1).state, () => GO, 4);
    expect(held.state.phase).toBe("aim");
    expect(of(held.events, "go")).toEqual([]);
  });

  it("takes a wheel still held over when the kart is put back as a press: it steps a line at once", () => {
    // The wheel held to the left from the first, and go pressed with it: the kart is off as soon as it is on the second line.
    const start = begun();
    const hand = (state: JumpState): KartInput => ({ steer: -1, throttle: state.time - start.time < 0.1 ? 1 : 0, brake: 0 });
    const back = play(start, hand, 12, (state, events) => state.phase === "aim" && events.some((event) => event.type === "back"));
    expect(of(back.events, "go")).toEqual([{ type: "go", line: 1 }]);
    expect(of(back.events, "back")).toEqual([{ type: "back", line: 1, led: false }]);
    expect(of(back.events, "line")).toEqual([{ type: "line", line: 1 }]);
    // Still held, all through the jump and the rest: the very next moment it steps on.
    const stepped = tickJump(back.state, back.state.time + 1 / FPS, LEFT, CANYON_JUMP);
    expect(stepped.events).toEqual([{ type: "line", line: 2 }]);
    // And walks on from there as from any press.
    const walked = play(stepped.state, () => LEFT, JUMP.repeatWait + JUMP.repeatEvery / 2);
    expect(walked.events).toEqual([{ type: "line", line: 3 }]);
  });
});

describe("help for a pad that is missed", () => {
  const looks = (state: JumpState) => ({ lines: lines.map((_, line) => lineLook(state, line)), pads: pads.map((_, pad) => padLook(state, pad)) });
  const plain = { lines: lines.map(() => "plain"), pads: pads.map(() => "plain") };
  const but = (all: string[], changes: Record<number, string>) => all.map((look, at) => changes[at] ?? look);

  it("is none at first: every line looks like every other, and every pad", () => {
    // Once the look at the pad that is asked for is over (see below).
    expect(looks(play(begun(), idle, 5).state)).toEqual(plain);
  });

  it("shows the pad to land on after one miss, and marks the line that was tried: from the moment the kart is down", () => {
    const start = midGame();
    const pad = start.target;
    const missed = jump(linedUp(start, pad + 2)).state;
    expect(missed.phase).toBe("landed");
    const shown = { lines: but(plain.lines, { [pad + 2]: "tried" }), pads: but(plain.pads, { [pad]: "target" }) };
    expect(looks(missed)).toEqual(shown);
    expect(looks(backOn(missed).state)).toEqual(shown);
  });

  it("lights the right line after two misses, and keeps every line tried marked: the same line twice is marked once", () => {
    const start = midGame();
    const pad = start.target;
    const once = attempt(start, pad - 2);
    const twice = attempt(once.state, pad + 1);
    expect(of(twice.events, "glow")).toHaveLength(1);
    expect(looks(twice.state)).toEqual({ lines: but(plain.lines, { [pad - 2]: "tried", [pad + 1]: "tried", [pad]: "glow" }), pads: but(plain.pads, { [pad]: "target" }) });
    const again = attempt(twice.state, pad + 1);
    expect(again.state.tried).toEqual([pad - 2, pad + 1]);
    // Said once each, not at every miss after.
    expect(of([...once.events, ...twice.events, ...again.events], "show")).toHaveLength(1);
    expect(of([...once.events, ...twice.events, ...again.events], "glow")).toHaveLength(1);
  });

  it("puts the kart on the right line after three misses, so that go alone will do, and again after every miss from then on", () => {
    const start = midGame();
    const pad = start.target;
    const twice = attempt(attempt(start, pad - 1).state, pad - 1);
    expect(of(twice.events, "back")).toEqual([{ type: "back", line: pad - 1, led: false }]);
    const third = attempt(twice.state, pad - 1);
    expect(of(third.events, "back")).toEqual([{ type: "back", line: pad, led: true }]);
    expect(third.state.line).toBe(pad);
    expect(third.state.kart).toEqual(standingAt(lines[pad]));
    // A child who drives off it and misses once more is put back on it again.
    const fourth = attempt(third.state, pad + 1);
    expect(of(fourth.events, "miss")[0].misses).toBe(4);
    expect(of(fourth.events, "back")).toEqual([{ type: "back", line: pad, led: true }]);
    // From there, go is all it takes.
    const landed = jump(fourth.state);
    expect(of(landed.events, "right")).toHaveLength(1);
  });

  it("is cleared away at the finish too: with the last pad landed on after two misses, nothing is left lit", () => {
    let state = begun();
    for (let landed = 1; landed < JUMP.need; landed++) state = attempt(state, state.target).state;
    const pad = state.target;
    const other = pad === 0 ? 1 : pad - 1;
    const helped = attempt(attempt(state, other).state, other).state;
    expect(lineLook(helped, pad)).toBe("glow");
    const last = jump(linedUp(helped, pad)).state;
    expect(last.phase).toBe("finish");
    expect(looks(last)).toEqual(plain);
    expect(looks(play(last, idle, JUMP.cheer + 0.5).state)).toEqual(plain);
  });

  it("is cleared away once the pad is landed on: nothing is marked, shown or lit for the next", () => {
    const start = midGame();
    const pad = start.target;
    const helped = attempt(attempt(start, pad - 1).state, pad + 1).state;
    const landed = jump(linedUp(helped, pad)).state;
    expect(landed.phase).toBe("landed");
    expect(looks(landed)).toEqual(plain);
    const next = backOn(landed).state;
    expect(looks(next)).toEqual(plain);
    expect(next.misses).toBe(0);
    // And a miss at the next pad is the first miss again.
    const miss = attempt(next, next.target === 0 ? 1 : next.target - 1);
    expect(of(miss.events, "miss")[0].misses).toBe(1);
    expect(of(miss.events, "back")).toEqual([{ type: "back", line: next.target === 0 ? 1 : next.target - 1, led: false }]);
  });
});

describe("a whole game of the Long Jump", () => {
  it("is four pads landed on: a child who reads the numbers right is done in four jumps, in every round", () => {
    for (const round of [1, 2, 3]) {
      const game = play(startJump(round, 11, 0, CANYON_JUMP), reader(), 240, (state) => state.phase === "done");
      expect(game.state.phase, `round ${round}`).toBe("done");
      expect(of(game.events, "go"), `round ${round}`).toHaveLength(JUMP.need);
      expect(of(game.events, "miss"), `round ${round}`).toEqual([]);
      expect(of(game.events, "right").map((event) => event.right)).toEqual([1, 2, 3, 4]);
      expect(of(game.events, "ask").map((event) => event.first)).toEqual([true, false, false, false]);
      const by = JUMP.by[round - 1];
      expect(of(game.events, "ask").every((event) => event.by === by && event.label === (event.pad + 1) * by)).toBe(true);
      expect(of(game.events, "right").every((event) => event.label === (event.pad + 1) * by)).toBe(true);
      expect(game.events.slice(-3).map((event) => event.type)).toEqual(["right", "finish", "done"]);
      expect(jumpResult(game.state)).toEqual({ right: JUMP.need, need: JUMP.need, passed: true });
    }
  });

  it("never asks for the same pad twice", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const game = play(startJump(1 + (seed % 3), seed, 0, CANYON_JUMP), reader(), 240, (state) => state.phase === "done");
      const asked = of(game.events, "ask").map((event) => event.pad);
      expect(asked, `seed ${seed}`).toHaveLength(JUMP.need);
      expect(new Set(asked).size, `seed ${seed}`).toBe(JUMP.need);
      expect(game.state.asked, `seed ${seed}`).toEqual(asked);
    }
  });

  it("asks for short jumps and long ones in the same game: its pads are spread along the strip, not all next to one another", () => {
    const games = 60;
    let spread = 0;
    for (let seed = 1; seed <= games; seed++) {
      const game = play(startJump(1, seed, 0, CANYON_JUMP), reader(), 240, (state) => state.phase === "done");
      const asked = of(game.events, "ask").map((event) => event.pad);
      if (Math.max(...asked) - Math.min(...asked) >= 5) spread++;
    }
    // Four pads picked freely out of ten are five or more apart, nearest to furthest, nearly nine times in ten.
    expect(spread).toBeGreaterThan(games * 0.7);
  });

  it("is not passed until the last pad is landed on", () => {
    let state = begun();
    for (let landed = 1; landed < JUMP.need; landed++) {
      state = attempt(state, state.target).state;
      expect(jumpResult(state)).toEqual({ right: landed, need: JUMP.need, passed: false });
      expect(state.phase).toBe("aim");
    }
  });

  it("gives the finish a moment to be cheered, with the kart on its pad, and is then done for good", () => {
    let state = begun();
    for (let landed = 1; landed < JUMP.need; landed++) state = attempt(state, state.target).state;
    const pad = state.target;
    const last = jump(linedUp(state, pad));
    expect(last.events.slice(2)).toEqual([
      { type: "land", pad },
      { type: "right", pad, label: padLabel(1, pad), right: JUMP.need, need: JUMP.need },
      { type: "finish" },
    ]);
    expect(last.state.phase).toBe("finish");
    expect(jumpResult(last.state).passed).toBe(true);
    const cheering = play(last.state, () => GO, JUMP.cheer - 0.1);
    expect(cheering.state.phase).toBe("finish");
    expect(cheering.events).toEqual([]);
    const done = play(cheering.state, idle, 0.2);
    expect(done.state.phase).toBe("done");
    expect(done.events).toEqual([{ type: "done", passed: true }]);
    expect(done.state.kart).toEqual(standingAt(pads[pad]));
    // Nothing more happens, whatever is pressed and however long it is left.
    const after = play(done.state, (now) => (Math.floor(now.time * 4) % 2 === 0 ? GO : LEFT), 20);
    expect(after.events).toEqual([]);
    expect(after.state).toEqual({ ...done.state, time: after.state.time });
  });

  it("can be finished by a child who only ever presses go: every pad is got to in four jumps at most", () => {
    const game = play(startJump(2, 5, 0, CANYON_JUMP), presser(), 600, (state) => state.phase === "done");
    expect(game.state.phase).toBe("done");
    expect(jumpResult(game.state).passed).toBe(true);
    expect(of(game.events, "go").length).toBeLessThanOrEqual(JUMP.need * (JUMP.leadAfter + 1));
    expect(of(game.events, "line")).toEqual([]);
  });

  it("waits on the line for as long as a child likes: nothing happens by itself", () => {
    const start = begun();
    const left = play(start, idle, 300);
    // Only the help comes: the pad is shown and its line lights up, once.
    expect(left.events).toEqual([{ type: "glow" }]);
    expect(left.state).toEqual({ ...start, time: left.state.time, played: left.state.played, quiet: left.state.quiet, lit: true });
    expect(lineLook(left.state, start.target)).toBe("glow");
    expect(padLook(left.state, start.target)).toBe("target");
    const early = play(start, idle, JUMP.glowTime - 1).state;
    expect(lineLook(early, start.target)).toBe("plain");
    expect(padLook(early, start.target)).toBe("plain");
  });

  it("counts the quiet while from the last press, and starts afresh with the next pad", () => {
    const start = begun();
    const early = play(start, idle, JUMP.glowTime - 5).state;
    const pressed = tickJump(early, early.time + 1 / 60, { ...idle(early), steer: -1 }, CANYON_JUMP).state;
    expect(play(pressed, idle, JUMP.glowTime - 1).events.filter((event) => event.type === "glow")).toEqual([]);
    expect(play(pressed, idle, JUMP.glowTime + 1).events.filter((event) => event.type === "glow")).toHaveLength(1);
    const lit = play(start, idle, JUMP.glowTime + 1).state;
    const next = play({ ...lit, line: lit.target, kart: { ...lit.kart, x: CANYON_JUMP.lines[lit.target] } }, presser(), 30, (state) => state.right === 1 && state.phase === "aim").state;
    expect(next.right).toBe(1);
    expect(lineLook(next, next.target)).toBe("plain");
  });

  it("is the same game for the same seed, and another for another", () => {
    const pads = (seed: number) => of(play(startJump(1, seed, 0, CANYON_JUMP), reader(), 240, (state) => state.phase === "done").events, "ask").map((event) => event.pad);
    expect(pads(3)).toEqual(pads(3));
    const games = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => pads(seed).join(" ")));
    expect(games.size).toBeGreaterThan(5);
  });

  it("asks again for a pad already landed on, sooner than for none, on a strip with fewer pads than a game needs", () => {
    const short: JumpCourse = { ...CANYON_JUMP, lines: lines.slice(0, 3), pads: pads.slice(0, 3) };
    for (let seed = 1; seed <= 24; seed++) {
      const game = play(startJump(1, seed, 0, short), reader(), 240, (state) => state.phase === "done", undefined, FPS, short);
      expect(game.state.phase, `seed ${seed}`).toBe("done");
      const asked = of(game.events, "ask").map((event) => event.pad);
      expect(asked, `seed ${seed}`).toHaveLength(JUMP.need);
      // Every pad of the strip before any of them a second time, and never the pad of the line the kart is on.
      expect(new Set(asked.slice(0, 3)).size, `seed ${seed}`).toBe(3);
      expect(asked[0], `seed ${seed}`).not.toBe(0);
      for (let i = 1; i < asked.length; i++) expect(asked[i], `seed ${seed}`).not.toBe(asked[i - 1]);
    }
  });
});

describe("time in the Long Jump", () => {
  it("is the same jump on a slow phone: where the kart is depends on how long it has been, not on how many frames", () => {
    const off = tap(linedUp(begun(), 7), GO).state;
    const after = (fps: number, seconds: number) => play(off, idle, seconds, undefined, undefined, fps).state;
    // On the run, in the air, and down.
    for (const seconds of [1, 2.4, 3.6, 4.2, 6]) {
      const smooth = after(60, seconds);
      for (const fps of [30, 20, 15]) {
        const slow = after(fps, seconds);
        expect(slow.phase, `${fps} frames a second, after ${seconds} s`).toBe(smooth.phase);
        expect(slow.kart.x, `${fps} frames a second, after ${seconds} s`).toBeCloseTo(smooth.kart.x, 6);
        expect(slow.kart.y, `${fps} frames a second, after ${seconds} s`).toBeCloseTo(smooth.kart.y, 6);
        expect(slow.kart.speed, `${fps} frames a second, after ${seconds} s`).toBeCloseTo(smooth.kart.speed, 6);
      }
    }
    expect([1, 2.4, 3.6, 4.2, 6].map((seconds) => after(60, seconds).phase)).toEqual(["run", "run", "fly", "fly", "landed"]);
  });

  it("is the same game on a slow phone: a child who reads right lands on the same pads", () => {
    const game = (fps: number) => play(startJump(3, 9, 0, CANYON_JUMP), reader(), 240, (state) => state.phase === "done", undefined, fps);
    const smooth = game(60);
    for (const fps of [30, 15]) {
      const slow = game(fps);
      expect(slow.state.phase).toBe("done");
      expect(slow.events.filter((event) => event.type !== "line")).toEqual(smooth.events.filter((event) => event.type !== "line"));
    }
  });

  it("does not leap ahead after a long pause in the air: the jump goes on from where it was", () => {
    const up = play(tap(linedUp(begun(), 7), GO).state, idle, 3.6).state;
    expect(up.phase).toBe("fly");
    const after = tickJump(up, up.time + 30, IDLE, CANYON_JUMP);
    expect(after.state.phase).toBe("fly");
    expect(after.events).toEqual([]);
    expect(after.state.time).toBe(up.time + 30);
    expect(after.state.kart.x).toBeGreaterThan(up.kart.x);
    expect(after.state.kart.x - up.kart.x).toBeLessThan(up.kart.speed * 0.1 + 1e-6);
    expect(of(play(after.state, idle, 5, down).events, "land")).toEqual([{ type: "land", pad: 7 }]);
  });

  it("does not leap ahead after a long pause on the ground either: the kart rolls on to its line from where it was", () => {
    const rolling = tickJump(begun(), 2 / FPS, LEFT, CANYON_JUMP).state;
    const after = tickJump(rolling, rolling.time + 30, IDLE, CANYON_JUMP).state;
    expect(rolling.kart.x - after.kart.x).toBeGreaterThan(0);
    expect(rolling.kart.x - after.kart.x).toBeLessThan(JUMP.glide * 0.1 + 1e-6);
    expect(after.kart.x).toBeGreaterThan(lines[1]);
  });

  it("stands still for no time at all", () => {
    const start = linedUp(begun(), 2);
    const same = tickJump(start, start.time, GO, CANYON_JUMP);
    expect(same.events).toEqual([]);
    expect(same.state).toEqual(start);
    const earlier = tickJump(start, start.time - 5, GO, CANYON_JUMP);
    expect(earlier.events).toEqual([]);
    expect(earlier.state.kart).toEqual(start.kart);
    expect(earlier.state.phase).toBe("aim");
  });
});

describe("the look at the pad that is asked for", () => {
  const { go, rest, back } = JUMP.glance;

  it("goes to the pad while it is asked for, lit up, and back again, each time a new one is", () => {
    let state = begun();
    for (let pad = 0; pad < 2; pad++) {
      const seen: number[] = [];
      const on = play(state, idle, go + rest + back + 0.2, undefined, (s) => {
        seen.push(padGlance(s));
        expect(padLook(s, s.target)).toBe(padGlance(s) > 0 ? "target" : "plain");
      });
      expect(Math.max(...seen)).toBe(1);
      expect(seen.filter((share) => share === 1).length / FPS).toBeCloseTo(rest, 1);
      expect(seen[seen.length - 1]).toBe(0);
      // It never jumps: the camera glides.
      for (let i = 1; i < seen.length; i++) expect(Math.abs(seen[i] - seen[i - 1])).toBeLessThan(0.03);
      // On to the next pad: a line is no longer than its pad, so this one is hit.
      state = play({ ...on.state, line: on.state.target, kart: { ...on.state.kart, x: lines[on.state.target] } }, (s) => (s.phase === "aim" ? GO : IDLE), 30, saw("back")).state;
    }
  });

  it("is called back by the first press of anything, and never comes in the way of a run", () => {
    const there = play(begun(), idle, go + 0.2).state;
    expect(padGlance(there)).toBe(1);
    for (const press of [GO, LEFT]) {
      const pressed = play(there, () => press, 0.1).state;
      expect(padGlance(pressed)).toBe(0);
      expect(padGlance(play(pressed, idle, 0.5).state)).toBe(0);
    }
  });

  it("does not come again after a miss: the words then say which way to go", () => {
    const missed = { ...begun(), misses: 1 };
    expect(padGlance(play(missed, idle, go).state)).toBe(0);
  });
});

import { describe, expect, it } from "vitest";
import { createRng, randRange } from "@/game/core/rng";
import { runHalf, trackOf } from "@/game/world/funfair/run";
import { poseAt } from "@/game/world/track";
import { BALL, meetBalls, rollSpeed, standingBall, stepBall } from "./ball";
import { FAIR_GROUND, FORK, MARBLE_COURSE as COURSE, ROPE_OUT } from "./fairSite";
import { wrapYaw, type KartInput } from "./kart";
import { MARBLES, MARBLE_FRIENDS, forkCall, marbleGlow, marbleLap, raceway, startMarble, tickMarble, type MarbleEvent, type MarbleState } from "./marbleRun";

type Hand = (state: MarbleState, t: number) => KartInput;
const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };
const REST: KartInput = { steer: 0, throttle: 0, brake: 0 };
const go: Hand = () => GO;
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const LAP = COURSE.length;

/** A child who steers along the middle, by one way or the other, lap by lap. */
const along = (ways: readonly ("run" | "short")[]): Hand => (state) => {
  const { ball, far } = state.milo;
  const speed = rollSpeed(ball);
  const to = COURSE.pose(ways[marbleLap(state, COURSE) - 1] ?? "run", far + 4 + speed * 0.5);
  const off = wrapYaw(Math.atan2(to.x - ball.x, to.z - ball.z) - ball.yaw);
  return { steer: Math.max(-1, Math.min(1, -off * 2.2)), throttle: 1, brake: 0 };
};

interface Rolled {
  state: MarbleState;
  events: (MarbleEvent & { at: number })[];
  seconds: number;
}
function roll(state: MarbleState, hand: Hand, seconds: number, look: (state: MarbleState, events: MarbleEvent[]) => void = () => {}, fps = 30): Rolled {
  const events: (MarbleEvent & { at: number })[] = [];
  const from = state.time;
  let now = from;
  while (now - from < seconds - 1e-9 && state.phase !== "done") {
    now += 1 / fps;
    const step = tickMarble(state, now, hand(state, now - from), COURSE);
    state = step.state;
    events.push(...step.events.map((event) => ({ ...event, at: now - from })));
    look(state, step.events);
  }
  return { state, events, seconds: now - from };
}
const race = (round: number, hand: Hand, seed = 77, look?: (state: MarbleState, events: MarbleEvent[]) => void, fps?: number) => roll(startMarble(round, seed, 10, COURSE), hand, 420, look, fps);
/** A race that has begun, with Milo standing at a spot in the run or out of it. */
function begun(round: number, spot?: { x: number; z: number; yaw?: number }, far?: number): MarbleState {
  const { state } = roll(startMarble(round, 5, 10, COURSE), () => REST, 3);
  if (!spot) return state;
  return { ...state, milo: { ...state.milo, ball: standingBall(FAIR_GROUND, { yaw: 0, ...spot }), ...(far === undefined ? {} : { far }) } };
}
const inTheRun = (far: number, way: "run" | "short" = "run") => {
  const p = COURSE.pose(way, far);
  return { x: p.x, z: p.z, yaw: Math.atan2(p.dirX, p.dirZ) };
};
const types = (events: readonly MarbleEvent[]) => events.map((event) => event.type);

describe("lining up for the marble run", () => {
  it("puts Milo and all seven friends on the grid, two by two behind the line, nobody touching anybody", () => {
    for (const round of [1, 2, 3]) {
      const state = startMarble(round, 3, 0, COURSE);
      expect(state.rivals.map((rival) => rival.id).sort()).toEqual([...MARBLE_FRIENDS].sort());
      const all = [state.milo, ...state.rivals];
      for (const one of all) {
        expect(one.far).toBeLessThan(-2);
        expect(one.far).toBeGreaterThan(-14);
        expect(COURSE.open.place(one.ball.x, one.ball.z)).not.toBeNull();
      }
      for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) expect(apart(all[i].ball, all[k].ball)).toBeGreaterThan(BALL.radius * 2 + 0.2);
      // Friends in front of him to roll after, and nobody behind him, where they would be in front of the camera.
      expect(state.rivals.filter((rival) => rival.far > state.milo.far + 1)).toHaveLength(6);
      expect(state.rivals.some((rival) => rival.far < state.milo.far - 1)).toBe(false);
    }
  });

  it("is two laps and then three, the same every time from the same seed, and another field from another", () => {
    expect([1, 2, 3].map((round) => startMarble(round, 1, 0, COURSE).laps)).toEqual([2, 3, 3]);
    expect(startMarble(2, 9, 0, COURSE)).toEqual(startMarble(2, 9, 0, COURSE));
    expect(startMarble(2, 9, 0, COURSE).rivals.map((r) => r.pace)).not.toEqual(startMarble(2, 10, 0, COURSE).rivals.map((r) => r.pace));
  });

  it("starts with ready, steady and go, in words, and nobody rolls before that whatever is pressed", () => {
    const start = startMarble(1, 4, 10, COURSE);
    const { state, events } = roll(start, go, 2.4);
    expect(types(events)).toEqual(["ready", "steady"]);
    expect(state.milo.ball).toEqual(start.milo.ball);
    expect(state.rivals.map((r) => r.ball)).toEqual(start.rivals.map((r) => r.ball));
    const off = roll(state, go, 1);
    expect(off.events[0]).toMatchObject({ type: "go", laps: 2 });
    expect(rollSpeed(off.state.milo.ball)).toBeGreaterThan(1);
  });

  it("gets quicker round by round, and sends friends both ways at the fork once both are open", () => {
    const mean = [1, 2, 3].map((round) => {
      const { rivals } = startMarble(round, 8, 0, COURSE);
      return rivals.reduce((sum, rival) => sum + rival.pace, 0) / rivals.length;
    });
    expect(mean[1]).toBeGreaterThan(mean[0] + 0.1);
    expect(mean[2]).toBeGreaterThan(mean[1] + 0.1);
    for (let seed = 0; seed < 40; seed++) {
      expect(startMarble(1, seed, 0, COURSE).rivals.every((rival) => rival.ways.every((way) => way === "run"))).toBe(true);
      for (const round of [2, 3]) {
        const { rivals, laps } = startMarble(round, seed, 0, COURSE);
        for (let lap = 0; lap < laps; lap++) {
          const short = rivals.filter((rival) => rival.ways[lap] === "short").length;
          expect(short).toBeGreaterThanOrEqual(1);
          expect(short).toBeLessThanOrEqual(4);
        }
      }
    }
  });
});

describe("a race on the marble run", () => {
  it("is finished in every round by a child who only holds Go, who is often first and never last", () => {
    const places: number[] = [];
    for (const [round, seed] of [[1, 77], [1, 231], [2, 77], [3, 154]] as const) {
      const { state, events, seconds } = race(round, go, seed);
      expect(state.phase, `${round}`).toBe("done");
      expect(events.filter((e) => e.type === "finish")).toHaveLength(1);
      expect(events[events.length - 1]).toMatchObject({ type: "done", passed: true, placing: state.milo.home! });
      expect(events.filter((e) => e.type === "lap").map((e) => (e as { lap: number }).lap)).toEqual(round === 1 ? [2] : [2, 3]);
      expect(events.filter((e) => e.type === "lap").map((e) => (e as { last: boolean }).last)).toEqual(round === 1 ? [true] : [false, true]);
      // One word for the first quick hill, and not one for every hill.
      expect(events.filter((e) => e.type === "quick"), `${round}`).toHaveLength(1);
      // Long enough to be a race and never a march.
      expect(seconds).toBeGreaterThan(80);
      expect(seconds).toBeLessThan(170);
      places.push(state.milo.home!);
    }
    expect(Math.max(...places)).toBeLessThanOrEqual(5);
    expect(Math.min(...places)).toBe(1);
  }, 60000);

  it("tells his place as it is, and the place at the end is the true one", () => {
    // He starts in the last row, with six before him.
    let told = 7;
    const { state } = race(1, along(["run", "run"]), 21, (now, events) => {
      for (const event of events) {
        if (event.type !== "place") continue;
        expect(event.was).toBe(told);
        told = event.place;
        expect(told).toBe(1 + now.rivals.filter((rival) => rival.home !== null || rival.far > now.milo.far).length);
      }
      if (now.phase === "race") expect(now.place).toBe(told);
    });
    const before = state.rivals.filter((rival) => rival.home !== null && rival.home < state.milo.home!).length;
    expect(state.milo.home).toBe(before + 1);
    const homes = [state.milo.home, ...state.rivals.map((rival) => rival.home)].filter((home) => home !== null);
    expect(new Set(homes).size).toBe(homes.length);
  }, 30000);

  it("has balls push each other softly and never roll through one another, the friends keeping to the run", () => {
    let nearest = Infinity;
    const { events } = race(3, go, 12, (state) => {
      const all = [state.milo, ...state.rivals];
      for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) nearest = Math.min(nearest, apart(all[i].ball, all[k].ball));
      for (const one of all) expect(COURSE.open.place(one.ball.x, one.ball.z)).not.toBeNull();
    });
    expect(nearest).toBeGreaterThan(BALL.radius * 2 - 0.1);
    expect(events.some((e) => e.type === "nudge")).toBe(true);
  }, 30000);

  it("tells of a push from a friend that can be felt, not of balls that only brush past one another, nor of one after the other all the time", () => {
    const sway: Hand = (_, t) => ({ ...GO, steer: Math.sin(t * 2) * 0.6 });
    for (const round of [1, 2, 3]) {
      for (const hand of [go, sway]) {
        const pushes = race(round, hand, 5).events.flatMap((e) => (e.type === "nudge" ? [e] : []));
        expect(pushes.length, `round ${round}`).toBeGreaterThan(2);
        for (const { speed } of pushes) expect(speed).toBeGreaterThanOrEqual(BALL.bumpQuiet);
        for (const { at } of pushes) expect(pushes.filter((e) => e.at >= at && e.at < at + 1).length, `round ${round}, ${at.toFixed(1)} s`).toBeLessThanOrEqual(4);
      }
    }
  });

  it("waits for a child who runs only half the time, with friends in front of them and behind them", () => {
    const { state, events, seconds } = race(2, (_, t) => (t % 4 < 2 ? GO : REST), 77, (now) => {
      if (now.phase !== "race" || now.played < 20) return;
      const ahead = now.rivals.filter((rival) => rival.home === null).map((rival) => rival.far - now.milo.far);
      if (ahead.length > 0) expect(Math.max(...ahead)).toBeLessThan(75);
    });
    expect(state.phase).toBe("done");
    expect(seconds).toBeLessThan(260);
    expect(state.milo.home).toBeLessThan(8);
    // The race has become shorter for him, and on the lap it was told on it is the last.
    const fewer = events.find((e) => e.type === "fewer") as { laps: number } | undefined;
    if (fewer) expect(fewer.laps).toBeGreaterThanOrEqual(1);
  }, 30000);

  it("is over within a few minutes for one who hardly gets on, and the lap they are on is told to be the last in good time", () => {
    const { state, events, seconds } = race(3, (_, t) => (t % 4 < 2 ? GO : { steer: 0, throttle: 1, brake: 1 }), 77);
    expect(state.phase).toBe("done");
    expect(seconds).toBeLessThan(240);
    const fewer = events.find((e) => e.type === "fewer") as { at: number; laps: number };
    expect(fewer.laps).toBe(1);
    const finish = events.find((e) => e.type === "finish")!;
    expect(finish.at - fewer.at).toBeGreaterThan(20);
    expect(state.laps).toBe(1);
    // Friends who had passed the arch by then come home the next time they come to it, never in the middle of the run.
    for (const rival of state.rivals) if (rival.home !== null) expect(rival.far % LAP, rival.id).toBeLessThan(40);
  }, 30000);

  it("gets a child home who swings the wheel from side to side for all they are worth, and does not leave them last", () => {
    const { state, seconds } = race(3, (_, t) => ({ steer: Math.sin(t * 1.7) + 0.4 * Math.sin(t * 5.1), throttle: 1, brake: 0 }), 231);
    expect(state.phase).toBe("done");
    expect(seconds).toBeLessThan(200);
    expect(state.milo.home).toBeLessThan(8);
  }, 30000);

  it("gets on a good way every few seconds with Go held and the wheel hard over, either way, everywhere on the run", () => {
    for (const round of [1, 2]) {
      for (const steer of [1, -1]) {
        for (let far = 10; far < LAP; far += 42) {
          const start = begun(round, inTheRun(far), far);
          // One friend is enough for this.
          const { state } = roll({ ...start, rivals: start.rivals.slice(0, 1) }, () => ({ steer, throttle: 1, brake: 0 }), 6);
          expect(state.milo.far - far, `${round} ${steer} ${far}`).toBeGreaterThan(8);
        }
      }
    }
  }, 60000);

  it("lets everybody else get home while Milo stands still, and then ends when he next comes round to the line", () => {
    const rested = roll(startMarble(1, 6, 10, COURSE), () => REST, 330);
    expect(rested.state.phase).toBe("race");
    expect(rested.state.homes).toBe(7);
    expect(types(rested.events)).toContain("waiting");
    // Told what to press, again and again but never close together.
    const still = rested.events.filter((e) => e.type === "still").map((e) => e.at);
    expect(still[0]).toBeGreaterThan(8);
    expect(still[0]).toBeLessThan(45);
    expect(still.length).toBeGreaterThan(8);
    for (let i = 1; i < still.length; i++) expect(still[i] - still[i - 1]).toBeGreaterThanOrEqual(MARBLES.stillAgain - 0.1);
    // They have stopped at the sides of the run, past the line, and look back for him; there is room between them.
    for (const rival of rested.state.rivals) {
      expect(rollSpeed(rival.ball), rival.id).toBeLessThan(0.05);
      const at = COURSE.open.place(rival.ball.x, rival.ball.z)!;
      expect(at.far, rival.id).toBeGreaterThan(9);
      expect(at.far, rival.id).toBeLessThan(34);
      expect(Math.abs(at.side), rival.id).toBeGreaterThan(BALL.radius * 2 - 0.35);
      const p = COURSE.pose("run", at.far);
      expect(Math.sin(rival.ball.yaw) * p.dirX + Math.cos(rival.ball.yaw) * p.dirZ, rival.id).toBeLessThan(-0.8);
    }
    const on = roll(rested.state, go, 90);
    expect(on.state.phase).toBe("done");
    expect(on.events.find((e) => e.type === "finish")).toMatchObject({ placing: 8, racers: 8 });
  }, 40000);

  it("ends at the arch for one whom everybody has been waiting for, however many laps there were still to go", () => {
    const far = 1.8 * LAP;
    const state = begun(2, inTheRun(0.8 * LAP), far);
    const waiting = { ...state, rivals: state.rivals.map((rival, i) => ({ ...rival, home: i + 1 })), homes: 7 };
    const { state: end, events } = roll(waiting, go, 40);
    expect(end.phase).toBe("done");
    expect(events.find((e) => e.type === "finish")).toMatchObject({ placing: 8, racers: 8 });
    expect(end.milo.far).toBeLessThan(2 * LAP + 60);
    // While anybody is still on the way there is another lap to roll.
    const running = { ...state, rivals: state.rivals.map((rival, i) => (i < 6 ? { ...rival, home: i + 1 } : rival)), homes: 6 };
    expect(roll(running, go, 40).state.phase).toBe("race");
  }, 30000);

  it("has friends come home at the arch and nowhere else when the race gets shorter behind them", () => {
    // He is half way round his first lap after a long rest; they passed the arch a while ago.
    const state = begun(1, inTheRun(0.49 * LAP), 0.49 * LAP);
    const spread = state.rivals.map((rival, i) => ({ ...rival, ball: standingBall(FAIR_GROUND, inTheRun(340 + 12 * i)), far: LAP + 340 + 12 * i }));
    const homeAt: number[] = [];
    const { state: end, events } = roll({ ...state, played: state.played + 200, rivals: spread }, go, 150, (now, told) => {
      for (const event of told) if (event.type === "home") homeAt.push(now.rivals.find((rival) => rival.id === event.who)!.far);
    });
    expect(types(events)).toContain("fewer");
    expect(end.phase).toBe("done");
    expect(homeAt.length).toBeGreaterThan(0);
    for (const far of homeAt) expect(far).toBeGreaterThan(2 * LAP - 1);
  }, 30000);

  it("goes the same however many pictures a second there are", () => {
    const [slow, twelve, fast, quick] = [30, 12, 60, 144].map((fps) => race(1, along(["run", "run"]), 77, undefined, fps));
    for (const end of [slow, twelve, fast, quick]) expect(end.state.phase).toBe("done");
    expect(Math.abs(slow.seconds - fast.seconds)).toBeLessThan(0.2);
    expect(Math.abs(twelve.seconds - fast.seconds)).toBeLessThan(0.2);
    expect(Math.abs(quick.seconds - fast.seconds)).toBeLessThan(4);
  }, 60000);
});

describe("between the ropes", () => {
  it("never lets a ball out of the run, however hard it is steered at the side of it", () => {
    const rng = createRng(12);
    for (const round of [1, 2]) {
      const way = raceway({ round }, COURSE);
      for (let far = 5; far < LAP; far += 23) {
        for (const start of far > FORK.in && far < FORK.out && round === 2 ? (["run", "short"] as const) : (["run"] as const)) {
          const spot = inTheRun(far, start);
          let ball = { ...standingBall(way.world, { ...spot, yaw: spot.yaw + randRange(rng, -1.4, 1.4) }), speed: 14, drift: randRange(rng, -4, 4) };
          for (let i = 0; i < 60; i++) {
            ball = stepBall(ball, { steer: far % 2 < 1 ? 1 : -1, throttle: 1, brake: 0 }, 1 / 30, way.world).kart;
            const at = way.place(ball.x, ball.z);
            expect(at, `${round} ${far}`).not.toBeNull();
            const near = trackOf(at!.way);
            const along = at!.way === "run" ? at!.far : ((at!.far - FORK.in) / (FORK.out - FORK.in)) * near.length;
            const p = poseAt(near, along);
            expect(apart(ball, p), `${round} ${far}`).toBeLessThan(runHalf(at!.way, along) + ROPE_OUT - BALL.radius + 0.35);
          }
        }
      }
    }
  }, 30000);

  it("leaves a good three balls' width between them, and lets the free ball roll out where the race's cannot", () => {
    const spot = inTheRun(20);
    const out = (world: typeof FAIR_GROUND) => {
      let ball = { ...standingBall(world, { ...spot, yaw: spot.yaw + 1.2 }), speed: 12 };
      for (let i = 0; i < 90; i++) ball = stepBall(ball, { steer: -0.2, throttle: 1, brake: 0 }, 1 / 30, world).kart;
      return COURSE.open.place(ball.x, ball.z);
    };
    expect(out(COURSE.open.world)).not.toBeNull();
    expect(out(FAIR_GROUND)).toBeNull();
  });

  it("does not win a lap for one who rolls to and fro over the line", () => {
    const state = begun(1, inTheRun(4), 4);
    let back = false;
    let laps = 0;
    const { state: on } = roll(state, (now) => {
      if (now.milo.far > 7) back = true;
      if (now.milo.far < -4) back = false;
      return { steer: 0, throttle: back ? 0 : 1, brake: back ? 1 : 0 };
    }, 60, (_, events) => {
      laps += events.filter((e) => e.type === "lap" || e.type === "finish").length;
    });
    expect(laps).toBe(0);
    expect(Math.abs(on.milo.far)).toBeLessThan(30);
  });

  it("tells one who only holds the brake, or holds on to nothing, how to get on, and says nothing to one who gets on", () => {
    expect(types(roll(begun(1), () => ({ steer: 0, throttle: 0, brake: 1 }), 24).events)).toContain("still");
    expect(types(roll(begun(1), go, 40).events)).not.toContain("still");
  });

  it("lights Go from when it is told until he gets on, and at no other time", () => {
    let lit = 0;
    let told = false;
    roll(begun(1), (_, t) => (t < 30 ? REST : GO), 45, (state, events) => {
      if (events.some((event) => event.type === "still")) told = true;
      if (marbleGlow(state)) lit++;
      expect(marbleGlow(state) && !told).toBe(false);
      if (told && state.milo.far < state.best + 0.5 && rollSpeed(state.milo.ball) < 0.1) expect(marbleGlow(state)).toBe(true);
    });
    expect(lit / 30).toBeGreaterThan(15);
    expect(lit / 30).toBeLessThan(25);
    // Never for one who gets on, nor before the start and after the finish.
    race(1, go, 77, (state) => expect(marbleGlow(state)).toBe(false));
    const waited: MarbleState = { ...begun(1), told: 9, onAt: 3 };
    expect((["ready", "race", "finish", "done"] as const).map((phase) => marbleGlow({ ...waited, phase }))).toEqual([false, true, false, false]);
  }, 30000);

  it("finishes after three thousand presses of anything, once somebody plays it", () => {
    const rng = createRng(99);
    let state = begun(2);
    let input = GO;
    for (let i = 0; i < 3000 && state.phase === "race"; i++) {
      if (i % 9 === 0) input = { steer: randRange(rng, -1, 1), throttle: rng() < 0.5 ? 1 : 0, brake: rng() < 0.5 ? 1 : 0 };
      state = tickMarble(state, state.time + 1 / 30, input, COURSE).state;
    }
    const { state: end, seconds } = roll(state, go, 300);
    expect(end.phase).toBe("done");
    expect(seconds).toBeLessThan(150);
  }, 30000);
});

describe("the fork", () => {
  it("is shut on its short side in the first round: whoever makes for the short way is turned along the run", () => {
    const makeFor: Hand = along(["short", "short", "short"]);
    const shut = roll(begun(1, inTheRun(FORK.in - 14), FORK.in - 14), makeFor, 12, (state) => expect(state.milo.way).toBe("run"));
    expect(shut.state.milo.far).toBeGreaterThan(FORK.in + 40);
    expect(types(shut.events)).not.toContain("fork");
    const open = roll(begun(2, inTheRun(FORK.in - 14), FORK.in - 14), makeFor, 6);
    expect(open.state.milo.way).toBe("short");
  });

  it("is told of just before it once both ways are open, until he has been both ways; and then says truly which was quicker for him", () => {
    for (const [ways, quick] of [
      [["short", "run", "run"], "run"],
      [["run", "short", "short"], "run"],
    ] as const) {
      const { events } = race(2, along(ways), 154);
      const forks = events.filter((e) => e.type === "fork") as { tried: string | null; at: number }[];
      expect(forks.map((e) => e.tried)).toEqual([null, ways[0]]);
      const through = events.filter((e) => e.type === "way") as { way: string; quicker: string | null; at: number }[];
      expect(through.map((e) => e.way)).toEqual(ways);
      expect(through[0].quicker).toBeNull();
      expect(through[1].quicker).toBe(quick);
      for (let i = 0; i < 2; i++) expect(through[i].at - forks[i].at).toBeGreaterThan(8);
    }
  }, 60000);

  it("keeps the question up from when it is asked until he has picked his way, on that lap and no other", () => {
    let up = 0;
    let asked: { lap: number; tried: "run" | "short" | null } | null = null;
    const { events } = race(2, along(["run", "short", "run"]), 77, (state, step) => {
      const call = forkCall(state, COURSE);
      const lap = Math.floor(state.milo.far / LAP);
      const past = (((state.milo.far % LAP) + LAP) % LAP) - COURSE.fork.in;
      for (const event of step) {
        if (event.type !== "fork") continue;
        // What is asked is what stands there.
        asked = { lap, tried: event.tried };
        expect(call).toEqual({ tried: event.tried });
      }
      if (!call) return;
      up++;
      expect(asked).toEqual({ lap, tried: call.tried });
      expect(past).toBeGreaterThan(-MARBLES.forkAhead - 2);
      expect(past).toBeLessThan(14);
    });
    // Twice, for as long as it takes to come up to it: once he has been both ways there is nothing more to ask.
    expect(types(events).filter((type) => type === "fork")).toHaveLength(2);
    expect(up / 30).toBeGreaterThan(4);
    expect(forkCall(startMarble(2, 5, 0, COURSE), COURSE)).toBeNull();
    // It stands from where he is told to a little past the place where the ways part.
    const race2: MarbleState = { ...begun(2), forkLap: 0 };
    const stands = (past: number) => forkCall({ ...race2, milo: { ...race2.milo, far: COURSE.fork.in + past } }, COURSE) !== null;
    expect([-30, -20, 0, 8, 14].map(stands)).toEqual([false, true, true, true, false]);
  }, 30000);

  it("says the short way was quicker when for him it was, and that there was nothing in it when there was not", () => {
    // Two passages of the fork are timed by the game itself; what he hears follows from them and nothing else.
    const state = begun(2, { ...inTheRun(FORK.out - 1) }, FORK.out - 1 + LAP);
    for (const [run, spent, quicker] of [[9, 6.4, "short"], [7, 8.4, "run"], [8, 7.4, "same"]] as const) {
      const now: MarbleState = { ...state, took: { run, short: null }, entered: state.played - spent, by: "short" };
      const { events } = roll(now, go, 2);
      expect(events.find((e) => e.type === "way")).toMatchObject({ way: "short", quicker });
    }
  });

  it("takes no time for one who turned back in the middle of it and came through from the start again", () => {
    const state = { ...begun(2, inTheRun(FORK.in + 5), FORK.in + 5 + LAP), entered: 0.5, by: null };
    const back = roll(state, () => ({ steer: 0, throttle: 0, brake: 1 }), 6).state;
    expect(back.milo.far).toBeLessThan(FORK.in + LAP);
    const again = roll(back, go, 4).state;
    expect(again.entered).toBeGreaterThan(state.played + 5);
  });
});

describe("the course at the fair", () => {
  it("gives every place in the run back as it was asked for, by either way", () => {
    for (let far = 0; far < LAP; far += 7) {
      const p = COURSE.pose("run", far);
      const at = COURSE.open.place(p.x, p.z)!;
      const between = far > FORK.in - 1 && far < FORK.in + 12;
      if (at.way === "run") expect(Math.abs(at.far - far), `${far}`).toBeLessThan(0.5);
      else expect(Math.abs(at.far - far), `${far}`).toBeLessThan(between ? 4 : 8);
    }
    for (let far = FORK.in + 20; far < FORK.out - 25; far += 5) {
      const p = COURSE.pose("short", far);
      expect(COURSE.open.place(p.x, p.z)).toMatchObject({ way: "short" });
      expect(COURSE.open.place(p.x, p.z)!.far).toBeCloseTo(far, 0);
    }
    expect(trackOf("run").length).toBe(LAP);
  });

  it("has two balls that meet head on roll apart softly, and one behind another push it along", () => {
    const flat = { support: () => 0 };
    const a = { ...standingBall(flat, { x: 0, z: 0, yaw: 0 }), speed: 6 };
    const b = { ...standingBall(flat, { x: 0.4, z: 2, yaw: Math.PI }), speed: 6 };
    const met = meetBalls(a, b)!;
    expect(apart(met.a, met.b)).toBeCloseTo(BALL.radius * 2, 5);
    expect(met.closing).toBeGreaterThan(10);
    expect(met.a.speed).toBeLessThan(0);
    expect(met.b.speed).toBeLessThan(0);
    expect(rollSpeed(met.a)).toBeLessThan(rollSpeed(a));
    const front = { ...standingBall(flat, { x: 0, z: 2, yaw: 0 }), speed: 2 };
    const pushed = meetBalls(a, front)!;
    expect(pushed.b.speed).toBeGreaterThan(4);
    expect(pushed.a.speed).toBeLessThan(6);
    expect(meetBalls(a, { ...front, z: 2.4 })).toBeNull();
    expect(meetBalls(a, { ...front, y: 4 })).toBeNull();
  });
});

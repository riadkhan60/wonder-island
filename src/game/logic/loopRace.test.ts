import { describe, expect, it } from "vitest";
import { INNER_LOOP } from "@/game/world/railway/tracks";
import { RACE, WHISTLE_BOARDS, raceGlow, rivalAlong, startLoopRace, tickLoopRace, type LoopRaceEvent, type LoopRaceState } from "./loopRace";
import { ENGINE, bendSpeed, type EngineInput } from "./railEngine";
import { LOOP_LINE, onLoop } from "./railwaySite";

const GO: EngineInput = { steer: 0, throttle: 1, brake: 0 };
const NOTHING: EngineInput = { steer: 0, throttle: 0, brake: 0 };
type Driver = (state: LoopRaceState) => EngineInput;

function race(round: number, driver: Driver, seconds = 400, until: (s: LoopRaceState) => boolean = (s) => s.phase === "done") {
  let s = startLoopRace(round, 5, 0);
  const events: LoopRaceEvent[] = [];
  let now = 0;
  while (now < seconds && !until(s)) {
    now += 1 / 30;
    const step = tickLoopRace(s, now, driver(s));
    s = step.state;
    events.push(...step.events);
  }
  return { s, events, now, types: events.map((e) => e.type) };
}

/** Somebody who does what lights up. */
const careful: Driver = (s) => {
  const lit = raceGlow(s);
  if (lit === "brake") return { steer: 0, throttle: 0, brake: 1 };
  return { ...GO, whistle: lit === "whistle" };
};

describe("Loop Line Race", () => {
  it("speaks of the first two wobbles of a race and no more, however many there are", () => {
    for (const round of [1, 2, 3]) {
      const { events } = race(round, () => GO);
      const told = events.flatMap((e) => (e.type === "wobble" ? [e.told] : []));
      expect(told.length, `round ${round}`).toBeGreaterThan(3);
      expect(told.map((is, i) => is === i < RACE.told), `round ${round}`).not.toContain(false);
    }
  });

  it("waits for the child to press Go before anyone sets off", () => {
    const { s, types } = race(1, () => NOTHING, 20);
    expect(s.phase).toBe("ready");
    expect(s.rivals.map((r) => r.run)).toEqual(RACE.rivals.map((r) => r.ahead));
    expect(types).toEqual(["ready"]);
    // Backing up starts nothing either.
    expect(race(1, () => ({ ...NOTHING, brake: 1 }), 3).s.phase).toBe("ready");
  });

  it("runs two laps, two laps and three, and is always passed, whoever drives", () => {
    for (const round of [1, 2, 3]) {
      for (const driver of [careful, () => GO]) {
        const { s, events } = race(round, driver);
        expect(s.phase).toBe("done");
        expect(events.filter((e) => e.type === "lap")).toHaveLength(RACE.laps[round - 1] - 1);
        expect(events[events.length - 1]).toEqual({ type: "done", passed: true });
        expect(events.filter((e) => e.type === "finish")).toEqual([{ type: "finish", place: s.place }]);
        expect(s.run).toBeGreaterThan(RACE.laps[round - 1] * INNER_LOOP.length);
      }
    }
  });

  it("is won by a careful driver, and sooner than by one who only pulls Go", () => {
    for (const round of [1, 2, 3]) {
      const good = race(round, careful);
      const hasty = race(round, () => GO);
      expect(good.s.place, `round ${round}`).toBe(1);
      expect(good.now).toBeLessThan(hasty.now - 3);
      expect(good.types).not.toContain("wobble");
      expect(hasty.types).toContain("wobble");
    }
  });

  it("is not won in the later rounds by one who never brakes for a bend, and never whistles", () => {
    expect(race(2, () => GO).s.place).toBeGreaterThan(1);
    expect(race(3, () => GO).s.place).toBeGreaterThan(1);
  });

  it("asks for the brake before the bend by the tunnel and for the whistle after, and clears the line only once the bend is behind", () => {
    const { events, s } = race(1, careful, 60, (x) => x.whistled === "tunnel");
    expect(s.whistled).toBe("tunnel");
    expect(events.map((e) => e.type)).not.toContain("wobble");
    // From the tunnel's board there is only straight line ahead, all the way through.
    for (let on = 1; on < 30; on += 1) {
      const at = onLoop(WHISTLE_BOARDS[0].at + on);
      expect(bendSpeed(LOOP_LINE.graph, at.edge, at.along), `${on} past the board`).toBe(Infinity);
    }
    // The whistle never lights up in place of the brake: the brake for that bend has been and gone.
    let braked = false;
    race(1, (x) => {
      if (raceGlow(x) === "brake" && x.run > INNER_LOOP.length / 2) braked = true;
      if (x.board === "tunnel") expect(braked).toBe(true);
      return careful(x);
    }, 60, (x) => x.whistled === "tunnel");
    expect(braked).toBe(true);
  });

  it("stays a race: the cousins are never far away, ahead or behind", () => {
    for (const driver of [careful, () => GO, () => ({ ...GO, throttle: 0.4 })] as Driver[]) {
      let furthest = 0;
      race(2, (s) => {
        if (s.phase === "race") for (const r of s.rivals) furthest = Math.max(furthest, Math.abs(r.run - s.run));
        return driver(s);
      }, 500);
      expect(furthest).toBeLessThan(170);
    }
  });

  it("has a cousin puffing along close behind whoever leads in the first round, and now and then beside him, but never past him at the end", () => {
    for (const driver of [careful, (() => GO) as Driver]) {
      let [led, near, beside, last, home] = [0, 0, 0, Infinity, Infinity];
      const { s } = race(1, (x) => {
        // From half a lap on, wherever he is in front.
        if (x.phase === "race" && x.place === 1 && x.run > INNER_LOOP.length / 2) {
          led++;
          const back = Math.min(...x.rivals.map((r) => x.run - r.run));
          if (back < 12) near++;
          if (back < 2.5) beside++;
          const left = x.need * INNER_LOOP.length - x.run;
          if (left < 60) last = Math.min(last, back);
          if (left < 15) home = Math.min(home, back);
        }
        return driver(x);
      });
      expect(s.place).toBe(1);
      expect(near / led).toBeGreaterThan(0.75);
      expect(beside).toBeGreaterThan(15);
      expect(beside / led).toBeLessThan(0.4);
      // The last stretch is his, even where he takes its bend too fast and slows right down for that.
      expect(last).toBeGreaterThan(0.5);
      expect(home).toBeGreaterThan(4.5);
      expect(home).toBeLessThan(40);
    }
  });

  it("gives a clear line for a whistle at a board, once a lap, and eases off without one", () => {
    const { events } = race(1, careful);
    expect(events.filter((e) => e.type === "ease")).toEqual([]);
    const clear = events.filter((e) => e.type === "clear");
    expect(clear.map((e) => "place" in e && e.place)).toEqual(["tunnel", "crossing", "tunnel", "crossing"]);
    const hasty = race(1, () => GO).events;
    expect(hasty.filter((e) => e.type === "clear")).toEqual([]);
    expect(hasty.some((e) => e.type === "ease")).toBe(true);
    // A whistle anywhere else is only a whistle.
    const early = race(1, () => ({ ...GO, whistle: true }), 5);
    expect(early.types).toEqual(["ready", "go", "whistle"]);
  });

  it("makes a clear line quicker than the engine's own best, and an engine that has not whistled ease right off", () => {
    const fastest = (driver: Driver) => {
      let top = 0;
      let slowest = Infinity;
      race(1, (s) => {
        top = Math.max(top, s.engine.speed);
        if (s.easing) slowest = Math.min(slowest, s.engine.speed);
        return driver(s);
      });
      return { top, slowest };
    };
    expect(fastest(careful).top).toBeGreaterThan(ENGINE.top + 0.5);
    expect(fastest(() => GO).top).toBeLessThanOrEqual(ENGINE.top);
    expect(fastest(() => GO).slowest).toBeLessThan(RACE.ease + 0.5);
  });

  it("has the cousins wait for an engine that dawdles, and hurry after one that is well ahead", () => {
    // Half-way along the north side, with straight line before and behind; in the first round one of them keeps close behind instead.
    const running = race(2, () => GO, 60, (s) => s.run > INNER_LOOP.length / 2 + 9).s;
    const speed = (lead: number) => {
      let s: LoopRaceState = { ...running, rivals: running.rivals.map((r) => ({ ...r, run: running.run + lead })) };
      for (let i = 0; i < 30; i++) s = tickLoopRace(s, s.time + 1 / 30, NOTHING).state;
      return s.rivals[0].speed;
    };
    expect(speed(33)).toBeLessThan(speed(0) - 1);
    expect(speed(-33)).toBeGreaterThan(speed(0) + 1);
  });

  it("puts a board before the tunnel and one before the crossing, with the whistle in good time", () => {
    expect(WHISTLE_BOARDS.map((b) => b.place)).toEqual(["tunnel", "crossing"]);
    for (const board of WHISTLE_BOARDS) expect(board.at).toBeGreaterThan(RACE.reach);
    expect(WHISTLE_BOARDS[1].at).toBeGreaterThan(INNER_LOOP.length - 25);
  });

  it("lights Go for an engine left standing, and nothing once it is over", () => {
    expect(raceGlow(race(1, () => NOTHING, 3).s)).toBeNull();
    expect(raceGlow(race(1, () => NOTHING, 8).s)).toBe("go");
    expect(raceGlow(race(1, careful).s)).toBeNull();
  });

  it("keeps each cousin's place on the outer loop, and does not play through a pause", () => {
    expect(rivalAlong({ run: 0 })).toBeGreaterThan(300);
    expect(rivalAlong({ run: -RACE.start })).toBeCloseTo(0, 6);
    const going = race(1, () => GO, 5).s;
    const after = tickLoopRace(going, going.time + 100, GO).state;
    expect(after.run - going.run).toBeLessThan(2);
    // The branch is shut while the race is on, whichever way the wheel is pushed.
    expect(race(1, () => ({ ...GO, steer: -1 })).s.phase).toBe("done");
  });
});

import { describe, expect, it } from "vitest";
import { createRng } from "@/game/core/rng";
import { SKY_CORRIDOR, SKY_JOIN, SKY_SITES, SKY_STAR_SHARES, SKY_TRACK } from "@/game/world/peaks/courses";
import { homeLength } from "@/game/world/peaks/skyPath";
import {
  asksTheWay,
  flightCalls,
  flightComplete,
  flightCue,
  FLIGHT,
  isUp,
  landNow,
  roundSites,
  startFlight,
  tickFlight,
  upcomingSite,
  wayShown,
  type FlightCourse,
  type FlightEvent,
  type FlightState,
  type Want,
} from "./eagleFlight";
import { CALL_SOON, WAIT } from "./waiting";

/**
 * A plain loop 320 long with the eight places spread round it, like the
 * mountain's, and the nest beside where a flight joins it: the way home is
 * longer the further round the loop Skye is, and a little longer high or low.
 */
const LOOP = 320;
const COURSE: FlightCourse = {
  length: LOOP,
  sites: (["hoops", "rainbow", "hoops", "cloud", "hoops", "rainbow", "hoops", "cloud"] as const).map((kind, i) => ({
    id: `site-${i}`,
    kind,
    at: (LOOP * (i + 1)) / 9.5,
  })),
  stars: [1.5, 4.5, 7.5].map((share) => (LOOP * share) / 9.5),
  up: 3.2,
  down: 3.2,
  home: (flown, rise) => 12 + 0.45 * Math.min(flown % LOOP, LOOP - (flown % LOOP)) + Math.abs(rise),
};

/** The eagle's own loop round Breezy Peaks. */
const MOUNTAIN: FlightCourse = {
  length: SKY_TRACK.length,
  sites: SKY_SITES.map((site) => ({ ...site, at: (site.at - SKY_JOIN + SKY_TRACK.length) % SKY_TRACK.length })),
  stars: SKY_STAR_SHARES.map((share) => SKY_TRACK.length * share),
  up: SKY_CORRIDOR.up,
  down: SKY_CORRIDOR.down,
  home: homeLength,
};

const DT = 1 / 60;
type Policy = (state: FlightState, now: number, course: FlightCourse) => number;

/** Steers to where Skye asked to go at the next place, once she has asked. */
const listening: Policy = (state, _now, course) => {
  const next = upcomingSite(state, course);
  if (!next || state.calledPass < next.pass) return 0;
  const want = (isUp(state.wants[next.index]) ? 1 : -1) * FLIGHT.lane;
  return Math.abs(want - state.rise) < 0.2 ? 0 : Math.sign(want - state.rise);
};

/** Steers the other way at the places named, on the first time round only, and listens otherwise. */
function missing(ids: readonly string[]): Policy {
  return (state, now, course) => {
    const next = upcomingSite(state, course);
    if (!next || state.calledPass < next.pass) return 0;
    const firstLap = next.pass < course.sites.length;
    if (!firstLap || !ids.includes(course.sites[next.index].id)) return listening(state, now, course);
    const want = (isUp(state.wants[next.index]) ? -1 : 1) * FLIGHT.lane;
    return Math.abs(want - state.rise) < 0.2 ? 0 : Math.sign(want - state.rise);
  };
}

function wiggly(seed: number): Policy {
  const rng = createRng(seed);
  let steer = 0;
  let until = 0;
  return (_state, now) => {
    if (now >= until) {
      steer = rng() < 0.2 ? 0 : rng() < 0.5 ? -1 : 1;
      until = now + 0.2 + rng() * 0.8;
    }
    return steer;
  };
}

function fly(policy: Policy, course = COURSE, options: { round?: number; seed?: number; seconds?: number } = {}) {
  let state = startFlight(options.round ?? 1, options.seed ?? 3, 0, course);
  const states: FlightState[] = [state];
  const events: (FlightEvent & { at: number })[] = [];
  for (let now = DT; now < (options.seconds ?? 400); now += DT) {
    const result = tickFlight(state, now, policy(state, now, course), course);
    state = result.state;
    states.push(state);
    for (const event of result.events) events.push({ ...event, at: now });
    if (state.phase === "done") break;
  }
  return { state, states, events };
}

const ofType = <T extends FlightEvent["type"]>(events: readonly (FlightEvent & { at: number })[], type: T) =>
  events.filter((e): e is Extract<FlightEvent, { type: T }> & { at: number } => e.type === type);

describe("a flight with Skye", () => {
  it("takes off from the nest, joins the loop and lands there again", () => {
    const { states, events } = fly(listening);
    expect(events[0].type).toBe("takeoff");
    const joined = states.find((s) => s.phase === "loop")!;
    expect(joined.time).toBeCloseTo(FLIGHT.takeoff, 1);
    expect(joined.flown).toBeLessThan(0.5);
    expect(ofType(events, "home")).toHaveLength(1);
    expect(ofType(events, "landed")).toHaveLength(1);
    expect(states[states.length - 1].phase).toBe("done");
  });

  it("asks about the hoops in the first round, the rainbows and clouds in the second, and everything in the third", () => {
    expect(roundSites(1, COURSE).map((i) => COURSE.sites[i].kind)).toEqual(["hoops", "hoops", "hoops", "hoops"]);
    expect(roundSites(2, COURSE).map((i) => COURSE.sites[i].kind).sort()).toEqual(["cloud", "cloud", "rainbow", "rainbow"]);
    expect(roundSites(3, COURSE)).toHaveLength(8);
    for (const round of [1, 2, 3]) {
      const { events } = fly(listening, COURSE, { round });
      const asked = new Set(ofType(events, "call").map((e) => e.site));
      expect([...asked].sort()).toEqual(roundSites(round, COURSE).sort());
    }
  });

  it("asks high or low at the hoops, over or under at the rainbows and clouds, always some of each way", () => {
    for (let seed = 0; seed < 40; seed++) {
      const wants = flightCalls(seed, COURSE);
      COURSE.sites.forEach((site, i) => {
        expect(site.kind === "hoops" ? ["high", "low"] : ["over", "under"]).toContain(wants[i]);
      });
      for (const round of [1, 2, 3]) {
        const asked = roundSites(round, COURSE).map((i) => isUp(wants[i]));
        expect(asked).toContain(true);
        expect(asked).toContain(false);
      }
      expect(flightCalls(seed, COURSE)).toEqual(wants);
    }
  });

  it("asks well ahead of each place, and cheers each one passed the way she asked", () => {
    const { events, states } = fly(listening, COURSE, { round: 3 });
    for (const call of ofType(events, "call")) {
      const then = states.find((s) => s.time >= call.at - 1e-9)!;
      const ahead = upcomingSite(then, COURSE)!;
      expect(ahead.index).toBe(call.site);
      expect(ahead.pos - then.flown).toBeGreaterThan(FLIGHT.callAhead - 1);
    }
    expect(ofType(events, "through")).toHaveLength(8);
    expect(ofType(events, "missed")).toHaveLength(0);
  });

  it("knows that she is asking from the moment she does until the place is behind her", () => {
    const { events, states } = fly(listening, COURSE, { round: 3 });
    for (const call of ofType(events, "call")) {
      const then = states.findIndex((s) => s.time >= call.at - 1e-9);
      expect([states[then - 1], states[then]].map(asksTheWay)).toEqual([false, true]);
      const past = states.findIndex((s, i) => i > then && s.nextPass > states[then].calledPass);
      expect(states.slice(then, past).every(asksTheWay)).toBe(true);
      expect(asksTheWay(states[past])).toBe(false);
    }
  });

  it("flies one lap and lands when every place of the round is done", () => {
    const { events, states } = fly(listening, COURSE, { round: 1 });
    const home = ofType(events, "home")[0];
    const then = states.find((s) => s.time >= home.at - 1e-9)!;
    expect(then.flown).toBeGreaterThanOrEqual(LOOP - 0.01);
    expect(then.flown).toBeLessThan(LOOP + 1);
    expect(ofType(events, "lap")).toHaveLength(0);
  });

  it("brings a missed place round again on the next lap, with more help, and lands once it is done", () => {
    // The second round, whose help starts below the most there is.
    const { events, states } = fly(missing(["site-3"]), COURSE, { round: 2 });
    const missed = ofType(events, "missed");
    expect(missed).toHaveLength(1);
    expect(missed[0].site).toBe(3);
    expect(ofType(events, "lap")).toEqual([expect.objectContaining({ type: "lap", lap: 1 })]);
    const calls = ofType(events, "call").filter((e) => e.site === 3);
    expect(calls).toHaveLength(2);
    expect(calls[1].cue).toBeGreaterThan(calls[0].cue);
    // The second time round, only the missed place is asked about.
    const roundAgain = ofType(events, "lap")[0].at;
    expect(ofType(events, "call").filter((e) => e.at > roundAgain).map((e) => e.site)).toEqual([3]);
    const home = ofType(events, "home")[0];
    expect(states.find((s) => s.time >= home.at - 1e-9)!.flown).toBeGreaterThanOrEqual(2 * LOOP - 0.01);
  });

  it("lands after the third round's first lap with six places done, and goes round again with five", () => {
    const six = fly(missing(["site-1", "site-6"]), COURSE, { round: 3 });
    expect(ofType(six.events, "through")).toHaveLength(6);
    expect(ofType(six.events, "lap")).toHaveLength(0);
    const five = fly(missing(["site-1", "site-4", "site-6"]), COURSE, { round: 3 });
    expect(ofType(five.events, "lap")).toHaveLength(1);
    expect(ofType(five.events, "through").length).toBeGreaterThanOrEqual(6);
    expect(five.state.phase).toBe("done");
  });

  it("hovers in front of a place for a child who has not chosen, reminding them soon and then only now and then, and flies on once they do", () => {
    const { states, events } = fly((state, now, course) => (now < 80 ? 0 : listening(state, now, course)), COURSE, { round: 1 });
    const first = COURSE.sites[0].at;
    const hovering = states.filter((s) => s.time > 15 && s.time < 80);
    for (const s of hovering) {
      expect(s.speed).toBe(0);
      expect(first - s.flown).toBeGreaterThan(FLIGHT.passZone);
    }
    expect(ofType(events, "hover")).toHaveLength(1);
    const from = ofType(events, "hover")[0].at;
    const told = [from, ...ofType(events, "remind").filter((e) => e.at > from && e.at < 80).map((e) => e.at)];
    // The first time soon, and then in the rhythm of the other games.
    const gaps = told.slice(1).map((at, i) => at - told[i]);
    [CALL_SOON, WAIT.again, WAIT.help].forEach((gap, i) => expect(gaps[i], `${i}`).toBeCloseTo(gap, 1));
    expect(gaps.slice(3).every((gap) => gap > WAIT.help - 0.1)).toBe(true);
    // Once she has asked twice more, the way is shown.
    expect(hovering.map((s) => wayShown(s, 0))).toEqual(hovering.map((s) => s.time >= told[2] - 1e-6));
    expect(wayShown(hovering[hovering.length - 1], 1)).toBe(false);
    expect(ofType(events, "through")).toHaveLength(4);
  });

  it("waits for a slow child at every place, not just the first: back to the middle between places, and hovering until they choose", () => {
    // A child who answers six seconds after Skye asks, when at full speed she would be long past the place.
    for (const round of [1, 2, 3]) {
      const askedAt = new Map<number, number>();
      const slow: Policy = (state, now, course) => {
        const next = upcomingSite(state, course);
        if (!next || state.calledPass < next.pass) return 0;
        if (!askedAt.has(next.pass)) askedAt.set(next.pass, now);
        return now - askedAt.get(next.pass)! < 6 ? 0 : listening(state, now, course);
      };
      const { state, events } = fly(slow, COURSE, { round, seconds: 900 });
      expect(state.phase, `round ${round}`).toBe("done");
      expect(ofType(events, "missed"), `round ${round}`).toHaveLength(0);
      // She waited in front of every place she went through.
      expect(ofType(events, "hover").length, `round ${round}`).toBe(ofType(events, "through").length);
    }
  });

  it("keeps the height a child chose once they have answered, even when they let go of the stick at once", () => {
    // A quick push the right way just after Skye asks, then nothing.
    const pushed = new Map<number, number>();
    const quick: Policy = (state, now, course) => {
      const next = upcomingSite(state, course);
      if (!next || state.calledPass < next.pass) return 0;
      if (!pushed.has(next.pass)) pushed.set(next.pass, now);
      return now - pushed.get(next.pass)! < 0.4 ? (isUp(state.wants[next.index]) ? 1 : -1) : 0;
    };
    const { state, events } = fly(quick, COURSE, { round: 3 });
    expect(state.phase).toBe("done");
    expect(ofType(events, "missed")).toHaveLength(0);
    expect(ofType(events, "hover")).toHaveLength(0);
    expect(ofType(events, "through")).toHaveLength(8);
  });

  it("goes the way of a child's last push when they change their mind, even after letting go", () => {
    // A push the other way just after Skye asks, then a longer one her way, then nothing.
    const pushed = new Map<number, number>();
    const changing: Policy = (state, now, course) => {
      const next = upcomingSite(state, course);
      if (!next || state.calledPass < next.pass) return 0;
      if (!pushed.has(next.pass)) pushed.set(next.pass, now);
      const since = now - pushed.get(next.pass)!;
      const way = isUp(state.wants[next.index]) ? 1 : -1;
      return since < 0.3 ? -way : since < 0.8 ? way : 0;
    };
    const { state, events } = fly(changing, COURSE, { round: 3 });
    expect(state.phase).toBe("done");
    expect(ofType(events, "missed")).toHaveLength(0);
    expect(ofType(events, "through")).toHaveLength(8);
  });

  it("goes cleanly through the middle of a hoop, or well over or under a rainbow or cloud, however it is steered", () => {
    for (let seed = 1; seed <= 10; seed++) {
      for (const round of [1, 2, 3]) {
        const { states } = fly(wiggly(seed), COURSE, { round, seed });
        for (const s of states) {
          if (s.phase !== "loop") continue;
          expect(s.rise).toBeLessThanOrEqual(COURSE.up + 1e-9);
          expect(s.rise).toBeGreaterThanOrEqual(-COURSE.down - 1e-9);
          for (const index of roundSites(round, COURSE)) {
            if (!s.pending[index]) continue;
            const site = COURSE.sites[index];
            const lapPos = ((s.flown % LOOP) + LOOP) % LOOP;
            if (Math.abs(lapPos - site.at) < FLIGHT.passZone) {
              expect(Math.abs(Math.abs(s.rise) - FLIGHT.lane), `seed ${seed}, ${site.id}`).toBeLessThan(1e-6);
            }
          }
        }
      }
    }
  });

  it("picks up each star in the sky as she passes it, once a flight", () => {
    const { events } = fly(missing(["site-0"]), COURSE, { round: 1 });
    expect(ofType(events, "lap")).toHaveLength(1);
    expect(ofType(events, "star").map((e) => e.index)).toEqual([0, 1, 2]);
  });

  it("can come home at once whenever a child wants, from anywhere on the loop", () => {
    let state = startFlight(1, 3, 0, COURSE);
    let now = 0;
    for (; now < 12; now += DT) state = tickFlight(state, now, 0, COURSE).state;
    const { state: going, events } = landNow(state, now, COURSE);
    expect(events).toEqual([{ type: "home" }]);
    expect(going.phase).toBe("landing");
    let done = going;
    for (let t = now; t < now + going.landing + 0.2; t += DT) done = tickFlight(done, t, 0, COURSE).state;
    expect(done.phase).toBe("done");
  });

  it("rises on up to her loop when a child would like to stop as she takes off, and then turns straight for home", () => {
    let state = startFlight(1, 3, 0, COURSE);
    let now = 0;
    for (; now < 1; now += DT) state = tickFlight(state, now, 0, COURSE).state;
    const asked = landNow(state, now, COURSE);
    // She says so at once, but cannot turn until she is up.
    expect(asked.events).toEqual([{ type: "home" }]);
    expect(asked.state.phase).toBe("takeoff");
    // Asking again says nothing more.
    expect(landNow(asked.state, now + 0.5, COURSE).events).toEqual([]);
    let going = asked.state;
    const states: FlightState[] = [];
    const events: (FlightEvent & { at: number })[] = [];
    for (let t = now + DT; t < 30 && going.phase !== "done"; t += DT) {
      // However the child steers.
      const result = tickFlight(going, t, 1, COURSE);
      going = result.state;
      states.push(going);
      for (const event of result.events) events.push({ ...event, at: t });
    }
    // Up at her loop she turns for home at once, from where she joins it, flying none of it and asking nothing.
    const home = states.find((s) => s.phase !== "takeoff")!;
    expect(home.phase).toBe("landing");
    expect(home.since).toBeCloseTo(FLIGHT.takeoff, 9);
    expect([home.flown, home.rise]).toEqual([0, 0]);
    expect(home.landing).toBeCloseTo(Math.max(FLIGHT.landing, COURSE.home(0, 0) / FLIGHT.homeSpeed), 9);
    expect(events.map((e) => e.type)).toEqual(["landed"]);
    expect(events[0].at).toBeGreaterThanOrEqual(home.since + home.landing - 1e-9);
    expect(events[0].at).toBeLessThan(home.since + home.landing + DT + 1e-9);
  });

  it("glides home for longer the further she has to fly, at her gliding speed, and lands just as the glide is over", () => {
    const at = (flown: number, rise: number): FlightState => ({ ...startFlight(1, 3, 0, COURSE), phase: "loop", since: FLIGHT.takeoff, time: 20, flown, rise });
    // Beside the nest the glide home takes the usual time.
    expect(landNow(at(1, 0), 20, COURSE).state.landing).toBe(FLIGHT.landing);
    for (const [flown, rise] of [
      [LOOP / 2, 0],
      [LOOP / 3, 2.5],
      [LOOP * 1.7, -3],
    ] as const) {
      const going = landNow(at(flown, rise), 20, COURSE).state;
      expect(going.landing).toBeCloseTo(COURSE.home(flown, rise) / FLIGHT.homeSpeed, 9);
      expect(going.landing).toBeGreaterThan(FLIGHT.landing * 1.5);
      let state = going;
      const landed: number[] = [];
      for (let now = 20 + DT; now < 20 + going.landing + 1; now += DT) {
        const result = tickFlight(state, now, 0, COURSE);
        state = result.state;
        if (result.events.some((event) => event.type === "landed")) landed.push(now);
      }
      expect(landed).toHaveLength(1);
      expect(landed[0]).toBeGreaterThanOrEqual(20 + going.landing - 1e-9);
      expect(landed[0]).toBeLessThan(20 + going.landing + DT + 1e-9);
    }
  });

  it("times the glide home the same way when a round is done at the end of a lap", () => {
    const farNest: FlightCourse = { ...COURSE, home: () => 60 };
    const { states, events } = fly(listening, farNest);
    const going = states.find((s) => s.phase === "landing")!;
    expect(going.landing).toBeCloseTo(60 / FLIGHT.homeSpeed, 9);
    expect(ofType(events, "landed")[0].at - ofType(events, "home")[0].at).toBeCloseTo(going.landing, 1);
  });

  it("says whether a flight did all its round asks, so one brought home early is simply flown again", () => {
    expect(flightComplete(fly(listening, COURSE, { round: 1 }).state, COURSE)).toBe(true);
    expect(flightComplete(fly(missing(["site-1", "site-6"]), COURSE, { round: 3 }).state, COURSE)).toBe(true);
    let state = startFlight(1, 3, 0, COURSE);
    let now = 0;
    // Partway round: some of the hoops done, and some still to do.
    for (; now < 20; now += DT) state = tickFlight(state, now, listening(state, now, COURSE), COURSE).state;
    const hoops = roundSites(1, COURSE);
    expect(hoops.some((i) => !state.pending[i])).toBe(true);
    expect(hoops.some((i) => state.pending[i])).toBe(true);
    let home = landNow(state, now, COURSE).state;
    for (let t = now; t < now + home.landing + 0.2; t += DT) home = tickFlight(home, t, 0, COURSE).state;
    expect(home.phase).toBe("done");
    expect(flightComplete(home, COURSE)).toBe(false);
  });

  it("shows the most help in the first round, less after, and more at a place each time it is missed", () => {
    expect(flightCue(1, 0)).toBe(2);
    expect(flightCue(2, 0)).toBe(1);
    expect(flightCue(3, 0)).toBe(0);
    expect(flightCue(3, 1)).toBe(1);
    expect(flightCue(3, 5)).toBe(2);
  });
});

describe("over the mountain", () => {
  it("flies the eagle's own loop in a ride of about a minute", () => {
    const { events, state } = fly(listening, MOUNTAIN, { round: 3 });
    expect(ofType(events, "through")).toHaveLength(8);
    const landed = ofType(events, "landed")[0].at;
    expect(landed).toBeGreaterThan(30);
    expect(landed).toBeLessThan(75);
    expect(state.phase).toBe("done");
  });

  it("meets its places in order, spread out so there is time to think between them", () => {
    const at = MOUNTAIN.sites.map((s) => s.at);
    for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThan(FLIGHT.callAhead + 2);
    expect(at[0]).toBeGreaterThan(FLIGHT.callAhead);
    // Steering never takes Skye out of the room kept clear for her.
    expect(FLIGHT.lane + 0.5).toBeLessThanOrEqual(Math.min(MOUNTAIN.up, MOUNTAIN.down));
  });
});

describe("words", () => {
  it("names each way plainly", () => {
    const wants: Want[] = ["high", "low", "over", "under"];
    expect(wants.map(isUp)).toEqual([true, false, true, false]);
  });
});

import { describe, expect, it } from "vitest";
import { GRID, GRID_ACROSS, HOME_SLOTS, LAP_LENGTH, LAP_MARKS, gridSpot, roadSpot } from "@/game/world/canyon/circuit";
import { CIRCUIT } from "@/game/world/canyon/sites";
import { aheadAlong } from "@/game/world/track";
import { FPS, GO, TRIO, apart, away, driving, flatOut, idle, of, play, saw, type Child } from "@/test/cupRace";
import { CANYON_CUP, circuitPlace, withRounds } from "./canyonDriving";
import { CUP_FIELD } from "./cupField";
import { IDLE, KART, parkedKart, wrapYaw, type Kart, type KartInput } from "./kart";
import { newDriver } from "./kartDriver";
import {
  CUP,
  READY_WORDS,
  bandedPace,
  cupGlow,
  cupResult,
  lapsFor,
  racerPlan,
  ralliedPace,
  rankPace,
  rematch,
  startCup,
  tickCup,
  type CupCourse,
  type CupEvent,
  type CupState,
  type RacerId,
  type Rival,
} from "./lapRace";

/** How many karts are in the whole field's race: everyone who races, and Milo. */
const KARTS = CUP_FIELD.length + 1;

/** A change in Milo's place: when, who was named, how many places he went up (down, less than nothing), and who he got in front of. */
interface Overtake {
  time: number;
  passed: RacerId | null;
  up: number;
  went: RacerId[];
}

/** Watches a race from `start` for each change in Milo's place. */
function overtakesFrom(start: CupState): { overtakes: Overtake[]; watch: (state: CupState, events: CupEvent[]) => void } {
  const overtakes: Overtake[] = [];
  let before = start;
  const watch = (state: CupState, events: CupEvent[]) => {
    for (const event of of(events, "place")) {
      const went = state.rivals.filter((rival, i) => before.rivals[i].ahead && !rival.ahead).map((rival) => rival.id);
      overtakes.push({ time: state.time, passed: event.passed, up: event.was - event.place, went });
    }
    before = state;
  };
  return { overtakes, watch };
}

/** Each change in Milo's place where who was named is not as it should be: past one racer, that one, if nobody has been named for `CUP.nameEvery`; past two at once, or down a place, nobody. */
function misnamed(overtakes: readonly Overtake[]): string[] {
  const wrong: string[] = [];
  let last = -Infinity;
  for (const { time, passed, up, went } of overtakes) {
    const due = up === 1 && went.length === 1 && time - last >= CUP.nameEvery ? went[0] : null;
    if (passed !== due) wrong.push(`${time.toFixed(2)} s: ${passed} named, not ${due}`);
    if (due !== null) last = time;
  }
  return wrong;
}

/** The same race with Milo's kart lifted to another place on the road: facing the way the road goes, or turned right round. */
function put(state: CupState, along: number, side: number, speed = 0, turned = false): CupState {
  const spot = roadSpot(along, side);
  const kart: Kart = { ...parkedKart({ x: spot.x, z: spot.z, yaw: turned ? wrapYaw(spot.yaw + Math.PI) : spot.yaw }, CANYON_CUP.world), speed };
  return { ...state, milo: { ...state.milo, kart } };
}

/** The same race with Milo that far through his laps: on a lap, with a stripe to cross next. */
const upTo = (state: CupState, lap: number, mark: number): CupState => ({ ...state, milo: { ...state.milo, lap, mark } });

const track = CANYON_CUP.road.track;
const BACK: KartInput = { steer: 0, throttle: 0, brake: 1 };
/** Go pumped rather than held: lifted for a blink three times a second. Held up by something, such a child's nose does not come round by itself, and what is told of Brake is the way out. */
const pumping: Child = (state) => ({ steer: 0, throttle: Math.floor(state.time * FPS + 0.5) % 20 === 0 ? 0 : 1, brake: 0 });

/** The place at the right-hand end of the front row of the grid. */
const FRONT_RIGHT = GRID.filter((slot) => slot.along === GRID[0].along).reduce((most, slot) => (slot.side > most.side ? slot : most));

/** Which place on the grid a kart stands in: -1 for none. */
function slotOf(kart: Kart): number {
  return GRID.findIndex((_, slot) => {
    const spot = gridSpot(slot);
    return Math.hypot(spot.x - kart.x, spot.z - kart.z) < 1e-6;
  });
}

/** The racers in a race, quickest first. */
const byPace = (state: CupState): Rival[] => [...state.rivals].sort((a, b) => b.pace - a.pace);

/** A racer that keeps to one pace and one lane all race long: its own, unless it is given another pace. */
const calm = (rival: Rival, pace = rival.pace): Rival => ({ ...rival, pace, sway: { ...rival.sway, pace: 0, lane: 0 } });

/** A racer set down on the road that far along it and across it, keeping to that pace and that lane all race long: going that fast up the road, or standing. */
const setDown = (rival: Rival, along: number, side: number, pace = rival.pace, speed = 0): Rival => ({
  ...calm(rival, pace),
  lane: side,
  kart: { ...parkedKart(roadSpot(along, side), CANYON_CUP.world), speed },
  driver: newDriver((along + LAP_LENGTH) % LAP_LENGTH),
  progress: along,
});

/** Where a pair of karts comes in the race's list of which are touching: Milo is kart 0, and the racers follow in turn. */
const pairOf = (a: number, b: number, karts: number) => a * karts - (a * (a + 1)) / 2 + (b - a - 1);

describe("the field of the Canyon Cup", () => {
  it("is every friend from every world, with Skip, Pepper, Monty and the marmots: a hundred and twelve karts on the grid with Milo's, each in a place of its own", () => {
    const state = startCup(1, 1, 7, 100, CANYON_CUP);
    expect(state.phase).toBe("ready");
    expect(state.rivals.map((rival) => rival.id)).toEqual(CUP_FIELD);
    expect(state.rivals).toHaveLength(111);
    expect(GRID).toHaveLength(112);
    const entrants = [state.milo, ...state.rivals];
    const slots = entrants.map((entrant) => slotOf(entrant.kart));
    expect(Math.min(...slots)).toBe(0);
    expect(new Set(slots).size).toBe(112);
    for (const [i, entrant] of entrants.entries()) {
      expect(entrant.kart.speed).toBe(0);
      expect(entrant.progress).toBe(GRID[slots[i]].along);
    }
    // No lap begun, and the start line the first stripe to cross.
    expect(state.milo.lap).toBe(0);
    expect(state.milo.mark).toBe(0);
    expect(state.placing).toBeNull();
    expect(state.homes).toBe(0);
    // Every pair of karts is kept an eye on, for whether they are touching.
    expect(state.touching).toHaveLength((112 * 111) / 2);
  });

  it("starts Milo part-way down the grid, with racers in front of him and behind him: his place counts the karts in front", () => {
    const places = new Set<number>();
    for (let seed = 1; seed <= 30; seed++) {
      const state = startCup(1, 1, seed, 0, CANYON_CUP);
      const mine = slotOf(state.milo.kart);
      const before = state.rivals.filter((rival) => slotOf(rival.kart) < mine);
      expect(before.length, `${seed}`).toBeGreaterThanOrEqual(12);
      expect(state.rivals.length - before.length, `${seed}`).toBeGreaterThanOrEqual(12);
      expect(state.place, `${seed}`).toBe(mine + 1);
      for (const rival of state.rivals) expect(rival.ahead, `${seed} ${rival.id}`).toBe(slotOf(rival.kart) < mine);
      expect(cupResult(state)).toEqual({ placing: mine + 1, passed: false });
      places.add(mine);
    }
    // And somewhere different from race to race, over three rows or more of the grid.
    expect(places.size).toBeGreaterThanOrEqual(8);
    expect(Math.max(...places) - Math.min(...places)).toBeGreaterThanOrEqual(2 * GRID_ACROSS.length);
    // With the whole field, from sixteen to twenty-seven of the others in front of him, and all the rest behind.
    expect([Math.round(KARTS * CUP.miloFrom), Math.round(KARTS * CUP.miloTo)]).toEqual([16, 27]);
  });

  it("starts Milo nearer the front when the others are held under his pace, raced again: never on the front row, with racers to get past", () => {
    const places = new Set<number>();
    for (let seed = 1; seed <= 30; seed++) {
      const state = startCup(1, 2, seed, 0, CANYON_CUP, CUP_FIELD, 0.5);
      const mine = slotOf(state.milo.kart);
      expect(mine, `${seed}`).toBeGreaterThanOrEqual(Math.round(KARTS * CUP.againFrom));
      expect(mine, `${seed}`).toBeLessThanOrEqual(Math.round(KARTS * CUP.againTo));
      expect(state.place, `${seed}`).toBe(mine + 1);
      places.add(mine);
      // Raced again with nobody held, after a race he never finished, he starts as far back as ever.
      const back = slotOf(startCup(1, 2, seed, 0, CANYON_CUP).milo.kart);
      expect(back, `${seed}`).toBeGreaterThanOrEqual(Math.round(KARTS * CUP.miloFrom));
      expect(back, `${seed}`).toBeLessThanOrEqual(Math.round(KARTS * CUP.miloTo));
    }
    expect(places.size).toBeGreaterThanOrEqual(6);
    expect(Math.round(KARTS * CUP.againFrom)).toBeGreaterThanOrEqual(GRID_ACROSS.length);
    expect(CUP.againTo).toBeLessThanOrEqual(CUP.miloFrom);
    // With the whole field, from five to twelve of the others in front of him: not long in the crowd behind them in the first bends.
    expect([Math.round(KARTS * CUP.againFrom), Math.round(KARTS * CUP.againTo)]).toEqual([5, 12]);
  });

  it("draws a new grid for every race, and the same one for the same race", () => {
    const order = (seed: number) => startCup(1, 1, seed, 0, CANYON_CUP).rivals.map((rival) => slotOf(rival.kart));
    expect(order(7)).toEqual(order(7));
    expect(order(8)).not.toEqual(order(7));
    const fronts = new Set(
      Array.from({ length: 10 }, (_, seed) =>
        startCup(1, 1, seed + 1, 0, CANYON_CUP)
          .rivals.filter((rival) => slotOf(rival.kart) < GRID_ACROSS.length)
          .map((rival) => rival.id)
          .sort()
          .join(),
      ),
    );
    expect(fronts.size).toBeGreaterThanOrEqual(8);
  });

  it("gives every racer a pace of its own for the race, drawn afresh each time: any of them can be the quickest", () => {
    const quickest = new Set<RacerId>();
    for (let seed = 1; seed <= 12; seed++) {
      const state = startCup(1, 1, seed, 0, CANYON_CUP);
      expect(state.rivals.map((rival) => rival.rank).sort((a, b) => a - b)).toEqual(state.rivals.map((_, i) => i));
      for (const rival of state.rivals) expect(Math.abs(rival.pace - rankPace(rival.rank, CUP_FIELD.length, 1, 1)), rival.id).toBeLessThanOrEqual(CUP.paceWobble + 1e-12);
      quickest.add(state.rivals.find((rival) => rival.rank === 0)!.id);
    }
    expect(quickest.size).toBeGreaterThanOrEqual(8);
  });

  it("lines the racers up roughly in order of their pace for the race, the quicker towards the front: never quite in order, and none far out of it", () => {
    const mean = (rivals: Rival[]) => rivals.reduce((sum, rival) => sum + rival.rank, 0) / rivals.length;
    const poles = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) {
      const state = startCup(1, 1, seed, 0, CANYON_CUP);
      const order = [...state.rivals].sort((a, b) => slotOf(a.kart) - slotOf(b.kart));
      let unordered = 0;
      for (const [place, rival] of order.entries()) {
        expect(Math.abs(place - rival.rank), `${seed} ${rival.id}`).toBeLessThanOrEqual(2 * CUP.gridShuffle);
        for (const behind of order.slice(place + 1)) if (behind.rank < rival.rank) unordered++;
      }
      // Plenty of them start in front of someone quicker.
      expect(unordered, `${seed}`).toBeGreaterThan(CUP_FIELD.length);
      // The front three rows are mostly the quick ones, and the back three mostly the gentle ones.
      const three = 3 * GRID_ACROSS.length;
      expect(mean(order.slice(0, three)), `${seed}`).toBeLessThan(three);
      expect(mean(order.slice(-three)), `${seed}`).toBeGreaterThan(CUP_FIELD.length - three);
      poles.add(order.findIndex((rival) => rival.rank === 0));
    }
    // The quickest does not always start at the very front.
    expect(poles.size).toBeGreaterThanOrEqual(4);
    expect(CUP.gridShuffle).toBeGreaterThanOrEqual(6);
    // With gentle racers far in front of quick ones, five abreast, there would be no way through for a lap.
    expect(CUP.gridShuffle).toBeLessThanOrEqual(10);
  });
});

describe("the start of the Canyon Cup", () => {
  it("is two laps in the first round and three after that", () => {
    expect(lapsFor(1)).toBe(2);
    expect(lapsFor(2)).toBe(3);
    expect(lapsFor(3)).toBe(3);
    // A round there is none of is raced like the nearest there is.
    expect(lapsFor(0)).toBe(2);
    expect(lapsFor(-2)).toBe(2);
    expect(lapsFor(4)).toBe(3);
    expect(lapsFor(99)).toBe(3);
    expect(startCup(1, 1, 7, 0, CANYON_CUP).laps).toBe(2);
    expect(startCup(3, 1, 7, 0, CANYON_CUP).laps).toBe(3);
  });

  it("is waved away with words, never with numbers counting down", () => {
    expect(READY_WORDS).toHaveLength(3);
    for (const word of READY_WORDS) expect(word).not.toMatch(/[0-9]/);
    const start = startCup(1, 1, 7, 100, CANYON_CUP, TRIO);
    const said: [string, number][] = [];
    play(start, flatOut, 4, undefined, (state, events) => {
      for (const event of events) said.push([event.type, Math.round((state.time - 100) * 10) / 10]);
    });
    expect(said.slice(0, 3)).toEqual([
      ["ready", 0.5],
      ["steady", 1.5],
      ["go", 2.5],
    ]);
  });

  describe("before everyone is there to be seen", () => {
    /** Starts a race with the field still coming for so many seconds, and gives what is said and when. */
    const started = (coming: number, seconds: number) => {
      const start = startCup(1, 1, 7, 100, CANYON_CUP, TRIO);
      const said: [string, number][] = [];
      let state = start;
      for (let frame = 0; frame < seconds * FPS; frame++) {
        const tick = tickCup(state, state.time + 1 / FPS, GO, CANYON_CUP, frame < coming * FPS);
        state = tick.state;
        for (const event of tick.events) said.push([event.type, Math.round((state.time - 100) * 10) / 10]);
      }
      return { start, state, said };
    };

    it("waits with its first word until they are, saying that they are coming, and then says all three at their usual gaps", () => {
      const { start, state, said } = started(6, 6);
      expect(said).toEqual([["gather", 0.5]]);
      expect(state.phase).toBe("ready");
      expect(state.milo.kart).toEqual(start.milo.kart);
      expect(state.rivals.map((rival) => rival.kart)).toEqual(start.rivals.map((rival) => rival.kart));
      const all = started(6, 9);
      expect(all.said.slice(0, 4)).toEqual([
        ["gather", 0.5],
        ["ready", 6],
        ["steady", 7],
        ["go", 8],
      ]);
      expect(all.state.went - 100).toBeCloseTo(8, 1);
    });

    it("lets what it says be heard, even if they are all there a moment later", () => {
      const ready = 0.5 + CUP.gatherFor;
      expect(CUP.gatherFor).toBeLessThan(3);
      expect(started(0.7, 6).said.slice(0, 4)).toEqual([
        ["gather", 0.5],
        ["ready", ready],
        ["steady", ready + 1],
        ["go", ready + 2],
      ]);
    });

    it("never waits for longer than twenty seconds, even if they never come: the race goes on all the same", () => {
      const { state, said } = started(60, 30);
      expect(said.slice(0, 4)).toEqual([
        ["gather", 0.5],
        ["ready", 20.5],
        ["steady", 21.5],
        ["go", 22.5],
      ]);
      expect(state.phase).toBe("race");
    });

    it("waits on a slow device as well, whose every frame moves the game on by exactly a tenth of a second: at whatever moment it is started", () => {
      let now = 0;
      for (let from = 0; from < 300; from++) {
        now += 0.1;
        let state = startCup(1, 1, 7, now, CANYON_CUP, TRIO);
        const said: string[] = [];
        for (let frame = 0, at = now; frame < 8; frame++) {
          at += 0.1;
          const tick = tickCup(state, at, IDLE, CANYON_CUP, true);
          state = tick.state;
          said.push(...tick.events.map((event) => event.type));
        }
        expect(said, `started at ${now}`).toEqual(["gather"]);
      }
    });

    it("says nothing of it when they come before it has begun to speak, nor once it has", () => {
      expect(started(0.4, 4).said.slice(0, 3)).toEqual([
        ["ready", 0.5],
        ["steady", 1.5],
        ["go", 2.5],
      ]);
      // Somebody gone from sight between two of its words is not waited for.
      let state = play(startCup(1, 1, 7, 100, CANYON_CUP, TRIO), idle, 1).state;
      const said: string[] = [];
      for (let frame = 0; frame < 2 * FPS; frame++) {
        const tick = tickCup(state, state.time + 1 / FPS, IDLE, CANYON_CUP, true);
        state = tick.state;
        said.push(...tick.events.map((event) => event.type));
      }
      expect(said.slice(0, 2)).toEqual(["steady", "go"]);
    });
  });

  it("holds every kart on the grid until the word is given, whatever a child does with the pedals", () => {
    const start = startCup(1, 1, 7, 0, CANYON_CUP, TRIO);
    const waiting = play(start, () => ({ steer: 1, throttle: 1, brake: 0 }), 2.4).state;
    expect(waiting.phase).toBe("ready");
    expect(waiting.milo.kart).toEqual(start.milo.kart);
    expect(waiting.rivals.map((rival) => rival.kart)).toEqual(start.rivals.map((rival) => rival.kart));
    const going = play(waiting, flatOut, 1.5).state;
    expect(going.phase).toBe("race");
    expect(going.went).toBe(going.since);
    expect(going.milo.kart.x).toBeGreaterThan(start.milo.kart.x + 2);
    for (const [i, rival] of going.rivals.entries()) expect(rival.kart.x, rival.id).toBeGreaterThan(start.rivals[i].kart.x + 2);
  });

  it("gets the whole field away from the grid, row by row: soon after the word every kart is on its way, none of them pushed off the road", () => {
    const start = away(1, 1, 7, CUP_FIELD);
    let widest = 0;
    const race = play(start, driving(), 15, undefined, (state) => {
      for (const rival of state.rivals) widest = Math.max(widest, circuitPlace(rival.kart.x, rival.kart.z, rival.driver.along).distance);
    });
    for (const [i, rival] of race.state.rivals.entries()) expect(rival.progress - start.rivals[i].progress, rival.id).toBeGreaterThan(25);
    expect(widest).toBeLessThan(CIRCUIT.halfWidth);
  }, 30_000);
});

describe("driving in the race", () => {
  it("leaves Milo's kart to the child: it stands until they press go, and goes where they steer", () => {
    const start = away();
    const stood = play(start, idle, 2).state;
    expect(stood.milo.kart).toEqual(start.milo.kart);
    const straight = play(start, flatOut, 2).state.milo.kart;
    expect(straight.x).toBeGreaterThan(start.milo.kart.x + 12);
    expect(straight.z).toBeCloseTo(start.milo.kart.z, 6);
    // East along the start straight, left is north.
    const left = play(start, () => ({ steer: -0.3, throttle: 1, brake: 0 }), 2).state.milo.kart;
    expect(left.z).toBeLessThan(start.milo.kart.z - 1);
  });

  it("sends the other racers off round the circuit by themselves, the quickest pulling away", () => {
    const { state } = play(away(), idle, 12);
    const [first, second, third] = byPace(state);
    expect(third.progress).toBeGreaterThan(60);
    expect(second.progress).toBeGreaterThan(third.progress + 3);
    expect(first.progress).toBeGreaterThan(second.progress + 3);
    // Each still on the road.
    for (const rival of state.rivals) expect(circuitPlace(rival.kart.x, rival.kart.z).distance, rival.id).toBeLessThan(CIRCUIT.halfWidth - KART.radius);
  });
});

describe("a race Milo sits out on the grid", () => {
  const start = away();
  let closest = Infinity;
  let moved = 0;
  const nudges: CupEvent[] = [];
  const race = play(
    start,
    idle,
    260,
    (state) => state.rivals.every((rival) => rival.home !== null && rival.kart.speed === 0),
    (state, events) => {
      const karts = state.rivals.map((rival) => rival.kart);
      for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) closest = Math.min(closest, apart(karts[i], karts[j]));
      moved = Math.max(moved, apart(state.milo.kart, start.milo.kart));
      nudges.push(...of(events, "nudge"), ...of(events, "kart"));
    },
  );

  it("is run all the same: the three racers come home in the order of their pace", () => {
    expect(of(race.events, "home").map((event) => [event.racer, event.placing])).toEqual(byPace(start).map((rival, i) => [rival.id, i + 1]));
  });

  it("is run without anyone touching anyone: they go round Milo each lap, and never shunt him", () => {
    expect(closest).toBeGreaterThan(KART.radius * 2 + 0.1);
    expect(nudges).toEqual([]);
    expect(moved).toBe(0);
    expect(race.state.milo.kart).toEqual(start.milo.kart);
  });

  it("drops Milo to the back as the racers go by, and keeps him there: his place only ever goes down, and nobody is said to have been passed", () => {
    expect(start.place).toBeLessThan(4);
    const places = of(race.events, "place");
    expect(places.length).toBeGreaterThan(0);
    for (const event of places) {
      expect(event.place).toBeGreaterThan(event.was);
      expect(event.passed).toBeNull();
    }
    expect(places[places.length - 1].place).toBe(4);
    expect(race.state.place).toBe(4);
  });

  it("ends with the racers pulled up past the line at the side of the road, out of the way", () => {
    for (const rival of race.state.rivals) {
      const slot = HOME_SLOTS[rival.home! - 1];
      const spot = roadSpot(slot.along, slot.side);
      expect(rival.kart.speed, rival.id).toBe(0);
      expect(Math.hypot(rival.kart.x - spot.x, rival.kart.z - spot.z), rival.id).toBeLessThan(2);
      // Each has slowed gently to a stop just short of its place, never past it.
      const at = circuitPlace(rival.kart.x, rival.kart.z, slot.along);
      const short = aheadAlong(track, at.along, slot.along);
      expect(short, rival.id).toBeGreaterThanOrEqual(0);
      expect(short, rival.id).toBeLessThanOrEqual(CUP.homeShort);
      expect(Math.abs(at.side - slot.side), rival.id).toBeLessThan(0.5);
    }
  });

  it("lets a kart that presses on against one that has pulled up keep a crawl, forwards or backing, so that it can steer away", () => {
    const parked = race.state.rivals[2].kart;
    const reach = KART.radius * 2 + 0.5;
    /** Milo that far along the road from the parked kart (behind it, if less than nothing), pointing the way it does. */
    const beside = (along: number, speed = 0): CupState => {
      const kart: Kart = { ...parkedKart({ x: parked.x + Math.sin(parked.yaw) * along, z: parked.z + Math.cos(parked.yaw) * along, yaw: parked.yaw }, CANYON_CUP.world), speed };
      return { ...race.state, milo: { ...race.state.milo, kart } };
    };
    const forwards = play(beside(-reach), flatOut, 1.5).state;
    expect(forwards.milo.kart.speed).toBeCloseTo(KART.crawl, 6);
    expect(apart(forwards.milo.kart, parked)).toBeCloseTo(KART.radius * 2, 6);
    const backing = play(beside(reach), () => BACK, 2).state;
    expect(backing.milo.kart.speed).toBeCloseTo(-KART.crawl, 6);
    // With the brake on as well as the go pedal, the brake wins: it stops.
    const both = play(beside(-reach), () => ({ steer: 0, throttle: 1, brake: 1 }), 0.2).state;
    expect(both.milo.kart.speed).toBe(0);
    // A kart that only rolls into it, with no foot down, is not pressing on: it stops against it, either way.
    const rolled = play(beside(-reach, 6), idle, 0.3).state;
    expect(rolled.milo.kart.speed).toBe(0);
    expect(apart(rolled.milo.kart, parked)).toBeCloseTo(KART.radius * 2, 6);
    const rolledBack = play(beside(reach, -4), idle, 0.3).state;
    expect(rolledBack.milo.kart.speed).toBe(0);
    // The kart that had pulled up is not moved by any of it.
    for (const state of [forwards, backing, both, rolled, rolledBack]) expect(state.rivals[2].kart).toMatchObject({ x: parked.x, z: parked.z, speed: 0 });
  });

  it("is driven round by a racer still on its laps, with room to spare, when another has pulled up beside the road", () => {
    // The quickest racer home already and stopped at its place; the next comes by in a lane that would brush it.
    const slot = HOME_SLOTS[0];
    const skip = { ...start.rivals[0], kart: parkedKart(roadSpot(slot.along, slot.side), CANYON_CUP.world), driver: newDriver(slot.along), progress: start.laps * LAP_LENGTH + slot.along, home: 1 };
    const pepper = { ...calm(start.rivals[1], 0.8), lane: slot.side - 1 };
    let nearest = Infinity;
    const by = play({ ...start, rivals: [skip, pepper, start.rivals[2]], homes: 1 }, idle, 8, undefined, (state) => {
      nearest = Math.min(nearest, apart(state.rivals[1].kart, state.rivals[0].kart));
    });
    expect(by.state.rivals[1].progress).toBeGreaterThan(slot.along + 20);
    expect(nearest).toBeGreaterThan(KART.radius * 2 + 0.4);
    // The one that had pulled up stays just where it stopped.
    const { x, z, yaw } = skip.kart;
    expect(by.state.rivals[0].kart).toMatchObject({ x, z, yaw, speed: 0 });
  });

  it("makes nothing of a touch as soft as rolling up to a kart that has pulled up, and one nudge of a firmer one", () => {
    const parked = race.state.rivals[0].kart;
    /** Milo that far behind the parked kart, pointing at it. */
    const behind = (gap: number, speed: number): CupState => {
      const back = KART.radius * 2 + gap;
      const kart: Kart = { ...parkedKart({ x: parked.x - Math.sin(parked.yaw) * back, z: parked.z - Math.cos(parked.yaw) * back, yaw: parked.yaw }, CANYON_CUP.world), speed };
      return { ...race.state, milo: { ...race.state.milo, kart } };
    };
    let touched = false;
    const soft = play(behind(0.02, 0.7), idle, 1, undefined, (state) => {
      touched ||= state.touching[pairOf(0, 1, 4)];
    });
    expect(touched).toBe(true);
    expect(of(soft.events, "nudge")).toEqual([]);
    const firm = play(behind(0.4, 3), flatOut, 1);
    const nudges = of(firm.events, "nudge");
    expect(nudges).toHaveLength(1);
    expect(nudges[0].racer).toBe("skip");
    expect(nudges[0].speed).toBeGreaterThan(3);
    // Where they touched: between the two karts.
    expect(Math.hypot(nudges[0].x - parked.x, nudges[0].z - parked.z)).toBeCloseTo(KART.radius, 1);
    // The kart that had pulled up is not moved by it, nor turned.
    expect(firm.state.rivals[0].kart).toMatchObject({ x: parked.x, z: parked.z, yaw: parked.yaw, speed: 0 });
  });

  it("never ends by itself: it waits for Milo for as long as a child likes, and he can still finish", () => {
    expect(race.state.phase).toBe("race");
    expect(race.state.placing).toBeNull();
    const waited = play(race.state, idle, 60);
    // Nothing is said but how to drive on, and that only now and then: a child may like to sit and watch.
    expect(waited.events.filter((event) => event.type !== "help" || event.how !== "go")).toEqual([]);
    expect(waited.events.length).toBeLessThanOrEqual(5);
    expect(waited.state.phase).toBe("race");
    const late = play(waited.state, driving(), 120, saw("done"));
    expect(of(late.events, "finish")).toEqual([{ type: "finish", placing: 4 }]);
    expect(of(late.events, "done")).toEqual([{ type: "done", placing: 4, passed: true }]);
    // His place stays what it was at the line.
    expect(late.state.place).toBe(4);
    // Round the karts that have pulled up, without touching them.
    expect(of(late.events, "nudge")).toEqual([]);
  });
});

describe("a race driven well", () => {
  const start = away();
  const places: number[] = [start.place];
  const { overtakes, watch } = overtakesFrom(start);
  let finishedAt = 0;
  const race = play(start, driving(), 120, saw("done"), (state, events) => {
    if (state.place !== places[places.length - 1]) places.push(state.place);
    if (events.some((event) => event.type === "finish")) finishedAt = state.time;
    watch(state, events);
  });

  it("crosses every stripe in turn, twice round, and the line a third time to finish", () => {
    expect(of(race.events, "mark").map((event) => event.mark)).toEqual([0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5, 0]);
    expect(of(race.events, "missed")).toEqual([]);
    expect(of(race.events, "wrongWay")).toEqual([]);
  });

  it("counts the laps as the line is crossed, and says which is the last", () => {
    expect(of(race.events, "lap")).toEqual([
      { type: "lap", lap: 1, last: false },
      { type: "lap", lap: 2, last: true },
    ]);
    expect(race.state.milo.lap).toBe(2);
  });

  it("takes Milo up the order to first, and names who he has just got past", () => {
    expect(start.place).toBeGreaterThan(1);
    expect(places[places.length - 1]).toBe(1);
    for (let i = 1; i < places.length; i++) expect(places[i]).toBeLessThan(places[i - 1]);
    expect(overtakes.length).toBeGreaterThan(0);
    expect(misnamed(overtakes)).toEqual([]);
    expect(overtakes.some((overtake) => overtake.passed !== null)).toBe(true);
  });

  it("is won: first over the line, which finishes the round", () => {
    expect(of(race.events, "finish")).toEqual([{ type: "finish", placing: 1 }]);
    expect(of(race.events, "done")).toEqual([{ type: "done", placing: 1, passed: true }]);
    expect(race.state.phase).toBe("done");
    expect(cupResult(race.state)).toEqual({ placing: 1, passed: true });
    expect(of(race.events, "nudge")).toEqual([]);
    // Home, he has raced the whole race: the others are behind him, and hurry to the line.
    expect(race.state.milo.progress).toBe(race.state.laps * LAP_LENGTH);
  });

  it("remembers how long Milo took, from the word go to the line", () => {
    expect(start.took).toBeNull();
    // The race began in the moment the word was given.
    expect(start.since).toBe(start.time);
    expect(start.went).toBe(start.since);
    expect(start.since).toBeGreaterThan(2.4);
    expect(play(start, driving(), 20).state.took).toBeNull();
    expect(race.state.took).toBeCloseTo(finishedAt - start.since, 9);
    expect(race.state.took).toBeGreaterThan(50);
    expect(race.state.took).toBeLessThan(65);
  });

  it("gives the finish a moment to be cheered before the race is done, with the kart pulled up by itself", () => {
    expect(race.state.time - finishedAt).toBeGreaterThanOrEqual(CUP.cheer);
    expect(race.state.time - finishedAt).toBeLessThan(8);
    const kart = race.state.milo.kart;
    expect(kart.speed).toBe(0);
    // Past the line, on the road, short of the first bend.
    const place = circuitPlace(kart.x, kart.z);
    expect(place.along).toBeGreaterThan(5);
    expect(place.along).toBeLessThan(40);
    expect(place.distance).toBeLessThan(CIRCUIT.halfWidth - KART.radius);
  });

  it("is over once it is done: nothing more happens however long it is left", () => {
    const after = play(race.state, flatOut, 3);
    expect(after.events).toEqual([]);
    expect(after.state.milo.kart).toEqual(race.state.milo.kart);
    expect(after.state.rivals).toEqual(race.state.rivals);
    expect(after.state.phase).toBe("done");
  });
});

describe("the finish", () => {
  it("takes the pedals and the wheel away once Milo is over the line: the kart slows and pulls up by itself", () => {
    // Coming up to the line on the last lap, flat out, well over to the left, with the others long gone from the grid.
    const last = put(upTo(play(away(), idle, 8).state, 2, 0), -8, -3, KART.top);
    const wild: Child = () => ({ steer: -1, throttle: 1, brake: 0 });
    const over = play(last, wild, 2, saw("finish"));
    expect(over.state.phase).toBe("finish");
    const end = play(over.state, wild, 12, saw("done"));
    expect(end.state.phase).toBe("done");
    const kart = end.state.milo.kart;
    expect(kart.speed).toBe(0);
    const place = circuitPlace(kart.x, kart.z);
    expect(place.distance).toBeLessThan(CIRCUIT.halfWidth);
    expect(place.along).toBeLessThan(42);
    expect(of(end.events, "kart")).toEqual([]);
  });

  it("is three laps in the later rounds", () => {
    const race = play(away(2), driving(), 150, saw("done"));
    expect(of(race.events, "lap")).toEqual([
      { type: "lap", lap: 1, last: false },
      { type: "lap", lap: 2, last: false },
      { type: "lap", lap: 3, last: true },
    ]);
    expect(of(race.events, "mark")).toHaveLength(19);
    expect(of(race.events, "done")).toEqual([{ type: "done", placing: 1, passed: true }]);
  });

  it("gives a dead heat to Milo", () => {
    // Milo behind all three, then set down side by side with the quickest of them a step or two from the line, at the end of the last lap.
    const start = away();
    const behind = { ...start, rivals: start.rivals.map((rival) => ({ ...rival, ahead: true })), place: 4 };
    const level = put(upTo(behind, 2, 0), -0.3, 2.5, 15);
    const beside = roadSpot(-0.3, -2.5);
    const skip = { ...behind.rivals[0], kart: { ...behind.rivals[0].kart, x: beside.x, z: beside.z, speed: 15 }, driver: newDriver(LAP_LENGTH - 0.3), progress: start.laps * LAP_LENGTH - 0.3 };
    const together: string[][] = [];
    const both = play({ ...level, rivals: [skip, behind.rivals[1], behind.rivals[2]] }, flatOut, 0.1, undefined, (_, events) => {
      const over = events.filter((event) => event.type === "finish" || event.type === "home").map((event) => event.type);
      if (over.length > 0) together.push(over);
    });
    // Both over the line in the same moment, and Milo is the one placed first.
    expect(together).toEqual([["finish", "home"]]);
    expect(of(both.events, "finish")).toEqual([{ type: "finish", placing: 1 }]);
    expect(of(both.events, "home")).toEqual([{ type: "home", racer: "skip", placing: 2 }]);
    // Level with it before the line, he was second; nothing more is said of places once he is over it.
    expect(of(both.events, "place")).toEqual([{ type: "place", place: 2, was: 4, passed: null }]);
  });

  it("is done after a while even if the kart cannot get to its place to pull up", () => {
    const last = put(upTo(play(away(), idle, 8).state, 2, 0), -8, 0, KART.top);
    const over = play(last, flatOut, 2, saw("finish")).state;
    // Lifted back to the hairpin: much too far from its place to drive there in the time.
    const end = play(put(over, 300, 0, 0), flatOut, 20, saw("done"));
    expect(of(end.events, "done")).toEqual([{ type: "done", placing: 1, passed: true }]);
    expect(end.seconds).toBeGreaterThan(CUP.giveUp - 0.1);
    expect(end.seconds).toBeLessThan(CUP.giveUp + 0.1);
    expect(end.state.milo.kart.speed).toBeGreaterThan(1);
  });

  it("finishes the round in whatever place he comes home, the last of all as well as the first", () => {
    const state = away();
    expect(cupResult({ ...state, placing: 1 }).passed).toBe(true);
    expect(cupResult({ ...state, placing: 3 })).toEqual({ placing: 3, passed: true });
    expect(cupResult({ ...state, placing: 4 })).toEqual({ placing: 4, passed: true });
    expect(cupResult({ ...state, placing: 30 })).toEqual({ placing: 30, passed: true });
    expect(cupResult({ ...state, placing: CUP_FIELD.length + 1 })).toEqual({ placing: CUP_FIELD.length + 1, passed: true });
    // Until he is over the line nothing is finished, wherever he is in the race.
    expect(cupResult({ ...state, place: 2 })).toEqual({ placing: 2, passed: false });
    expect(cupResult({ ...state, place: 1 })).toEqual({ placing: 1, passed: false });
  });

  it("waits to be cheered even when the kart has stopped at once: over the line backwards, it is still not done for a moment", () => {
    // On the last lap, just past the line with every stripe crossed but that one, and backing over it.
    const last = put(upTo(away(), 2, 0), 1.2, 0, -4);
    let finished = -1;
    let stopped = -1;
    const end = play(last, (state) => (state.phase === "race" ? BACK : IDLE), 14, saw("done"), (state, events) => {
      if (events.some((event) => event.type === "finish")) finished = state.time;
      if (finished >= 0 && stopped < 0 && state.milo.kart.speed === 0) stopped = state.time;
    });
    expect(of(end.events, "finish")).toEqual([{ type: "finish", placing: 1 }]);
    // The kart is brought to a stand before it sets off for its place: that is not the end of the race.
    expect(stopped - finished).toBeLessThan(1);
    expect(end.state.time - finished).toBeGreaterThanOrEqual(CUP.cheer - 1e-6);
    expect(end.state.milo.kart.speed).toBe(0);
  });

  it("has Milo at a standstill in his place within a few seconds of the line, and is over, however many frames a second the screen shows", () => {
    for (const fps of [30, 60, 90, 120, 144, 240]) {
      let finished = Infinity;
      const last = put(upTo(away(), lapsFor(1), 0), LAP_LENGTH - 20, 0, 14);
      const end = play(last, flatOut, 14, saw("done"), (state, events) => (finished = events.some((event) => event.type === "finish") ? state.time : finished), fps);
      expect(of(end.events, "done"), `${fps}`).toHaveLength(1);
      expect(end.state.milo.kart.speed, `${fps}`).toBe(0);
      expect(end.state.time - finished, `${fps}`).toBeLessThan(6);
    }
  });

  it("can be raced again as often as a child likes: the same round, with the same racers, from a grid drawn afresh", () => {
    const first = play(away(2, 1), idle, 3).state;
    const again = rematch(first, 8, 500, CANYON_CUP);
    expect(again).toMatchObject({ phase: "ready", round: 2, tries: 2, laps: 3, since: 500, time: 500, placing: null });
    expect(again.rivals.map((rival) => rival.id)).toEqual(TRIO);
    expect(slotOf(again.milo.kart)).toBeGreaterThanOrEqual(0);
    expect(again.place).toBe(slotOf(again.milo.kart) + 1);
    expect(rematch(again, 9, 600, CANYON_CUP).tries).toBe(3);
    // The whole field races again as the whole field.
    expect(rematch(startCup(1, 1, 7, 0, CANYON_CUP), 8, 500, CANYON_CUP).rivals.map((rival) => rival.id)).toEqual(CUP_FIELD);
  });
});

describe("the end of a race for the racers outside the first three", () => {
  const FIVE: readonly RacerId[] = ["skip", "pepper", "monty", "barley", "bramble"];
  const start = away(1, 1, 7, FIVE);
  const home = play(start, idle, 320, (state) => state.rivals.every((rival) => rival.home !== null && (rival.home > CUP.podium || rival.kart.speed === 0)));
  // Over a lap later: the first three still where they stopped, the others still going round. Once they have settled to it, how they go.
  const cruising: { side: number; speed: number; along: number }[] = [];
  const later = play(home.state, idle, 80, undefined, (state) => {
    if (state.time - home.state.time < 10) return;
    for (const rival of state.rivals) {
      if (rival.home! <= CUP.podium) continue;
      const at = circuitPlace(rival.kart.x, rival.kart.z, rival.driver.along);
      cruising.push({ side: at.side, speed: rival.kart.speed, along: at.along });
    }
  });

  it("brings the first three home to their places by the line, and sends the rest on round at an easy pace, over on the far side of the road", () => {
    expect(of(home.events, "home").map((event) => event.placing)).toEqual([1, 2, 3, 4, 5]);
    for (const rival of later.state.rivals.filter((one) => one.home! <= CUP.podium)) {
      const slot = HOME_SLOTS[rival.home! - 1];
      const spot = roadSpot(slot.along, slot.side);
      expect(rival.kart.speed, rival.id).toBe(0);
      expect(Math.hypot(rival.kart.x - spot.x, rival.kart.z - spot.z), rival.id).toBeLessThan(2);
    }
    const cruisers = later.state.rivals.filter((rival) => rival.home! > CUP.podium);
    expect(cruisers).toHaveLength(2);
    for (const rival of cruisers) expect(rival.progress - home.state.rivals[later.state.rivals.indexOf(rival)].progress, rival.id).toBeGreaterThan(400);
    // Never more than an easy pace.
    for (const seen of cruising) expect(seen.speed).toBeLessThanOrEqual(CUP.cruisePace * KART.top + 0.05);
    // Past the karts that have pulled up, well over on the other side of the road.
    const byTheLine = cruising.filter((seen) => seen.along > 8 && seen.along < 36);
    expect(byTheLine.length).toBeGreaterThan(300);
    for (const seen of byTheLine) expect(Math.abs(seen.side - CUP.cruiseLane)).toBeLessThan(0.6);
    expect(CUP.cruiseLane * HOME_SLOTS[0].side).toBeLessThan(0);
  });

  it("pulls Milo up in the last place by the line, wherever he comes", () => {
    const late = play(later.state, driving(), 200, saw("done"));
    expect(of(late.events, "finish")).toEqual([{ type: "finish", placing: 6 }]);
    expect(of(late.events, "done")).toEqual([{ type: "done", placing: 6, passed: true }]);
    const slot = HOME_SLOTS[HOME_SLOTS.length - 1];
    const spot = roadSpot(slot.along, slot.side);
    expect(late.state.milo.kart.speed).toBe(0);
    expect(Math.hypot(late.state.milo.kart.x - spot.x, late.state.milo.kart.z - spot.z)).toBeLessThan(2);
  });
});

describe("the stripes a lap is counted by, in the race", () => {
  const second = LAP_MARKS[1];

  it("count wherever across the road and its verges a kart crosses them", () => {
    for (const side of [-6.5, -4, 0, 4, 6.5]) {
      const before = put(upTo(away(), 1, 1), second - 3, side, 10);
      const over = play(before, flatOut, 1);
      expect(of(over.events, "mark"), `${side}`).toEqual([{ type: "mark", mark: 1 }]);
      expect(over.state.milo.mark, `${side}`).toBe(2);
    }
  });

  it("do not count for a kart that goes by far out on the sand", () => {
    const before = put(upTo(away(), 1, 1), second - 3, CUP.markReach + 2, 8);
    const over = play(before, flatOut, 1.5);
    expect(of(over.events, "mark")).toEqual([]);
    expect(over.state.milo.mark).toBe(1);
  });

  it("do not count a lap twice for a kart that backs over the line and comes forward again", () => {
    const start = away();
    const events: CupEvent[] = [];
    // Over the line, back behind it, and over it again.
    let state = play(start, flatOut, 30, (now) => circuitPlace(now.milo.kart.x, now.milo.kart.z).along > 6 && now.milo.kart.x > 0, (_, seen) => events.push(...seen)).state;
    state = play(state, () => ({ steer: 0, throttle: 0, brake: 1 }), 30, (now) => now.milo.kart.x < -4, (_, seen) => events.push(...seen)).state;
    state = play(state, flatOut, 30, (now) => now.milo.kart.x > 6, (_, seen) => events.push(...seen)).state;
    expect(of(events, "lap")).toEqual([{ type: "lap", lap: 1, last: false }]);
    expect(of(events, "mark")).toEqual([{ type: "mark", mark: 0 }]);
    expect(of(events, "missed")).toEqual([]);
    expect(state.milo.lap).toBe(1);
    expect(state.milo.mark).toBe(1);
  });

  it("are not crossed by a short cut over the sand from one leg of the hairpin to the next", () => {
    // On the way into the hairpin, a kart turns off the road and drives straight across to the way out of it.
    const into = roadSpot(LAP_MARKS[4] - 30, 0);
    const start = upTo(away(), 1, 4);
    const kart: Kart = { ...parkedKart({ x: into.x, z: into.z, yaw: 0 }, CANYON_CUP.world), speed: 8 };
    const cut = play({ ...start, milo: { ...start.milo, kart } }, flatOut, 6, (state) => state.milo.kart.z > into.z + 22);
    expect(cut.state.milo.kart.z).toBeGreaterThan(into.z + 22);
    expect(of(cut.events, "mark")).toEqual([]);
    expect(cut.state.milo.mark).toBe(4);
  });

  it("tell a kart that comes to one out of turn which stripe it has missed, once", () => {
    // Out of the hairpin without having been round it: the next stripe along is not the one to cross.
    const skipped = put(upTo(away(), 1, 4), LAP_MARKS[5] - 4, 0, 10);
    const on = play(skipped, flatOut, 1.5);
    expect(of(on.events, "mark")).toEqual([]);
    expect(of(on.events, "missed")).toEqual([{ type: "missed", mark: 4 }]);
    expect(on.state.milo.mark).toBe(4);
    // And the line does not count a lap, nor say it again: with the others, just off the grid, out of his way.
    const line = play({ ...put(on.state, -4, 0, 10), rivals: [], touching: [] }, flatOut, 1.5);
    expect(line.events.filter((event) => event.type !== "place")).toEqual([]);
    expect(line.state.milo.lap).toBe(1);
  });

  it("let a missed stripe be made up from either side, and the lap go on from there", () => {
    const skipped = play(put(upTo(away(), 1, 4), LAP_MARKS[5] - 4, 0, 10), flatOut, 1.5).state;
    // Back to the hairpin the wrong way round, and over its stripe.
    const back = play(put(skipped, LAP_MARKS[4] + 4, 0, 6, true), flatOut, 2);
    expect(of(back.events, "mark")).toEqual([{ type: "mark", mark: 4 }]);
    expect(of(back.events, "wrongWay")).toEqual([]);
    expect(skipped.milo.astray).toBe(true);
    expect(back.state.milo.astray).toBe(false);
    expect(back.state.milo.mark).toBe(5);
    const on = play(put(back.state, LAP_MARKS[5] - 4, 0, 10), flatOut, 1.5);
    expect(of(on.events, "mark")).toEqual([{ type: "mark", mark: 5 }]);
    expect(of(on.events, "missed")).toEqual([]);
  });

  it("say nothing of a missed stripe to a kart that comes to one backwards, going the wrong way round", () => {
    // Just over the start line on a lap, and turned right round: back over the last stripe of the lap, in the hairpin's way out.
    const turned = put(upTo(away(), 1, 1), LAP_MARKS[5] + 4, 0, 8, true);
    const back = play(turned, flatOut, 1.5);
    expect(circuitPlace(back.state.milo.kart.x, back.state.milo.kart.z).along).toBeLessThan(LAP_MARKS[5] - 2);
    expect(of(back.events, "missed")).toEqual([]);
    expect(of(back.events, "mark")).toEqual([]);
    expect(back.state.milo.astray).toBe(false);
  });

  it("say nothing to a kart that goes back over the stripe it has just crossed", () => {
    const past = put(upTo(away(), 1, 2), second + 3, 0, 0);
    const events: CupEvent[] = [];
    let state = play(past, () => ({ steer: 0, throttle: 0, brake: 1 }), 20, (now) => circuitPlace(now.milo.kart.x, now.milo.kart.z).along < second - 3, (_, seen) => events.push(...seen)).state;
    state = play(state, flatOut, 20, (now) => circuitPlace(now.milo.kart.x, now.milo.kart.z).along > second + 3, (_, seen) => events.push(...seen)).state;
    expect(events.filter((event) => event.type === "mark" || event.type === "missed")).toEqual([]);
    expect(state.milo.mark).toBe(2);
  });
});

describe("which way round", () => {
  // The east straight runs dead straight for thirty metres and more, so a kart with its wheel left alone stays on the road there.
  const TOP = LAP_MARKS[1] + 11;
  const MIDDLE = LAP_MARKS[1] - 3;
  const FOOT = LAP_MARKS[1] - 15;
  /** On the east straight, a lap begun and the first stripe behind him. */
  const onStraight = (along: number, speed: number, turned: boolean) => put(upTo(away(), 1, 2), along, 0, speed, turned);
  /** A child who keeps to a gentle speed, a good deal faster than a walk. */
  const gently: Child = (state) => (state.milo.kart.speed < 6 ? GO : IDLE);
  /** A child who keeps to a gentle speed and follows the road round its bends, the wrong way round it. */
  const backwards: Child = (state) => {
    const { kart } = state.milo;
    const next = roadSpot(circuitPlace(kart.x, kart.z).along - 6, 0);
    const turn = wrapYaw(Math.atan2(next.x - kart.x, next.z - kart.z) - kart.yaw);
    return { ...gently(state), steer: Math.max(-1, Math.min(1, -2 * turn)) };
  };
  /** How far from the middle of the road Milo's kart is. */
  const offMiddle = (state: CupState) => circuitPlace(state.milo.kart.x, state.milo.kart.z).distance;

  it("tells a child who has been driving the wrong way for a moment, once", () => {
    const wrong = play(onStraight(TOP, 6, true), gently, 3.5);
    expect(of(wrong.events, "wrongWay")).toEqual([{ type: "wrongWay" }]);
    expect(offMiddle(wrong.state)).toBeLessThan(0.01);
    // Not at once: a spin and a quick turn back is nobody's business.
    const brief = play(onStraight(TOP, 6, true), gently, CUP.wrongFor - 0.2);
    expect(of(brief.events, "wrongWay")).toEqual([]);
  });

  it("reminds a child still going the wrong way a while after being told, and again a while after that", () => {
    const told = play(onStraight(LAP_MARKS[2] - 5, 6, true), backwards, CUP.wrongFor + CUP.remind - 0.1);
    expect(of(told.events, "wrongWay")).toHaveLength(1);
    const reminded = play(told.state, backwards, 0.2);
    expect(of(reminded.events, "wrongWay")).toHaveLength(1);
    const again = play(reminded.state, backwards, CUP.remind);
    expect(of(again.events, "wrongWay")).toHaveLength(1);
    // All the while on the road, the wrong way along it.
    expect(offMiddle(again.state)).toBeLessThan(2);
    expect(circuitPlace(again.state.milo.kart.x, again.state.milo.kart.z).along).toBeLessThan(LAP_MARKS[2] - 5 - 6 * (CUP.wrongFor + 2 * CUP.remind) * 0.8);
  });

  describe("getting no further round", () => {
    const helps = (events: CupEvent[]) => of(events, "help").map((event) => event.how);
    /** On the start straight, just past the line on the first lap. */
    const setOff = (along = 30) => put(upTo(away(), 1, 1), along, 0);

    it("tells a child who stands still, or backs away with no foot on the go pedal, to hold it: a while after the start, and again a while after that", () => {
      for (const [who, child] of [["still", idle], ["backing", () => BACK]] as [string, Child][]) {
        const soon = play(setOff(), child, CUP.remind - 0.1);
        expect(helps(soon.events), who).toEqual([]);
        expect(cupGlow(soon.state), who).toBeNull();
        const told = play(soon.state, child, 0.2);
        expect(helps(told.events), who).toEqual(["go"]);
        expect(cupGlow(told.state), who).toBe("go");
        // Again, but not so soon: the pedal is lit all the while.
        const quiet = play(told.state, child, CUP.again - 0.4, undefined, (state) => expect(cupGlow(state), who).toBe("go"));
        expect(helps(quiet.events), who).toEqual([]);
        const again = play(quiet.state, child, 0.4);
        expect(helps(again.events), who).toEqual(["go"]);
        expect(cupGlow(again.state), who).toBe("go");
      }
    });

    it("says nothing on the grid before the word go, nor once Milo is over the line", () => {
      const grid = play(startCup(1, 1, 7, 0, CANYON_CUP, TRIO), idle, 60, saw("go"));
      expect(helps(grid.events)).toEqual([]);
      expect(cupGlow(grid.state)).toBeNull();
      const over = play(put(upTo(away(), lapsFor(1), 0), LAP_LENGTH - 20, 0, 14), flatOut, 30, saw("done"));
      expect(of(over.events, "done")).toHaveLength(1);
      expect(helps(over.events)).toEqual([]);
      expect(cupGlow(over.state)).toBeNull();
      // Nor to one who had stopped just before it for nearly as long.
      const near = play(put(upTo(away(), lapsFor(1), 0), LAP_LENGTH - 3, 0), idle, CUP.remind - 1).state;
      const late = play(near, flatOut, 30, saw("done"));
      expect(of(late.events, "done")).toHaveLength(1);
      expect(helps(late.events)).toEqual([]);
    });

    it("tells a child who only taps the go pedal now and then, and hardly moves, to hold it", () => {
      let t = 0;
      const tapping: Child = () => {
        t += 1 / FPS;
        return { steer: 0, throttle: t % 3 < 0.2 ? 1 : 0, brake: 0 };
      };
      const from = setOff();
      const told = play(from, tapping, 1.5 * CUP.remind, saw("help"));
      expect(helps(told.events)).toEqual(["go"]);
      expect(apart(told.state.milo.kart, from.milo.kart)).toBeGreaterThan(0.5);
    });

    it("brings the nose round for a child who only holds the go pedal down, before there is anything to tell", () => {
      const wall = [-2.2, 0, 2.2].map((side) => ({ ...roadSpot(34, side), reach: 1.2 }));
      const walled: CupCourse = { ...CANYON_CUP, world: withRounds(CANYON_CUP.world, wall) };
      const met = play(setOff(), flatOut, 9, (state) => state.milo.kart.touching, undefined, FPS, walled).state;
      const on = play(met, flatOut, 4, undefined, undefined, FPS, walled);
      expect(helps(on.events)).toEqual([]);
      expect(apart(on.state.milo.kart, met.milo.kart)).toBeGreaterThan(5);
    });

    it("tells a child who pumps the go pedal against something in the way to back up, and lights the brake", () => {
      const wall = [-2.2, 0, 2.2].map((side) => ({ ...roadSpot(34, side), reach: 1.2 }));
      const walled: CupCourse = { ...CANYON_CUP, world: withRounds(CANYON_CUP.world, wall) };
      const told = play(setOff(), pumping, CUP.remind + 3, saw("help"), undefined, FPS, walled);
      expect(helps(told.events)).toEqual(["back"]);
      expect(cupGlow(told.state)).toBe("brake");
      // Still lit while the child backs away; and once they drive on again it has done its work.
      const away = play(told.state, () => BACK, 1.5, undefined, (state) => expect(cupGlow(state)).toBe("brake"), FPS, walled);
      expect(told.state.milo.progress - away.state.milo.progress).toBeGreaterThan(1.5);
      const on = play(away.state, flatOut, 2, (state) => state.milo.kart.speed > CUP.wrongSpeed + 0.5, undefined, FPS, walled);
      expect(cupGlow(on.state)).toBeNull();
    });

    it("says nothing more for a while to a child who has backed off for a good while and is driving on again", () => {
      const wall = [-2.2, 0, 2.2].map((side) => ({ ...roadSpot(34, side), reach: 1.2 }));
      const walled: CupCourse = { ...CANYON_CUP, world: withRounds(CANYON_CUP.world, wall) };
      const told = play(setOff(), pumping, CUP.remind + 3, saw("help"), undefined, FPS, walled).state;
      const off = play(told, () => BACK, CUP.remind + 1, undefined, undefined, FPS, walled);
      expect(helps(off.events)).toEqual([]);
      expect(cupGlow(off.state)).toBe("brake");
      // Round and round, clear of the wall: they are doing as they were told, and are still behind where they were.
      const on = play(off.state, () => ({ steer: 1, throttle: 0.5, brake: 0 }), CUP.remind - 1, undefined, undefined, FPS, walled);
      expect(on.state.milo.progress).toBeLessThan(told.milo.progress);
      expect(helps(on.events)).toEqual([]);
      expect(cupGlow(on.state)).toBeNull();
    });

    it("keeps the brake lit while the kart bumps along what is in its way, clear of it for a moment and against it again, and until the child has backed off", () => {
      const wall = [-2.2, 0, 2.2].map((side) => ({ ...roadSpot(34, side), reach: 1.2 }));
      const walled: CupCourse = { ...CANYON_CUP, world: withRounds(CANYON_CUP.world, wall) };
      const told = play(setOff(), pumping, CUP.remind + 3, saw("help"), undefined, FPS, walled).state;
      expect(told.milo.kart.touching).toBe(true);
      expect(told.milo.kart.speed).toBeGreaterThan(0);
      for (const [doing, child] of [["pushing", flatOut], ["braking", () => BACK]] as [string, Child][]) {
        const bumped = play(told, child, 1.5 / FPS).state;
        expect(bumped.milo.kart.touching, doing).toBe(false);
        expect(bumped.milo.kart.speed, doing).toBeGreaterThan(0);
        expect(cupGlow(bumped), doing).toBe("brake");
      }
    });

    it("points a child who drives about and gets nowhere to the arrows on the road, and lights no pedal: those they have found", () => {
      // Round and round on the sand.
      const circling: Child = () => ({ steer: 1, throttle: 0.4, brake: 0 });
      const told = play(put(setOff(), 30, 14, 5), circling, 3 * CUP.remind, saw("help"));
      expect(helps(told.events)).toEqual(["arrows"]);
      expect(Math.abs(told.state.milo.kart.speed)).toBeGreaterThan(2);
      expect(cupGlow(told.state)).toBeNull();
      // Or on the road itself, half of every turn the right way along it.
      const spinning = play(put(setOff(), 30, 0, 5), circling, 3 * CUP.remind, saw("help"));
      expect(helps(spinning.events)).toEqual(["arrows"]);
      expect(offMiddle(spinning.state)).toBeLessThan(CUP.markReach);
    });

    it("tells a child who has missed a stripe of it again if they have not been back for it in a good while", () => {
      const onwards = driving({ lane: 0, pace: 0.4 }, FPS);
      // Straight from the start straight to the second stripe, across the sand.
      const wide = play(put(setOff(), LAP_MARKS[2] - 6, 0, 8), onwards, 3, saw("missed"));
      expect(of(wide.events, "missed")).toEqual([{ type: "missed", mark: 1 }]);
      const on = play(wide.state, onwards, CUP.again - 0.1);
      expect(of(on.events, "missed")).toEqual([]);
      const told = play(on.state, onwards, 0.2);
      expect(of(told.events, "missed")).toEqual([{ type: "missed", mark: 1 }]);
      const more = play(told.state, onwards, CUP.again);
      expect(of(more.events, "missed")).toEqual([{ type: "missed", mark: 1 }]);
      for (const { events } of [wide, on, told, more]) expect(helps(events)).toEqual([]);
      // A pedal lit until then goes dark, even for one who had stood right in front of the stripe and drove round it: it is the way back that they are to look for.
      const lit = play(setOff(LAP_MARKS[1] - 2), idle, CUP.remind + 0.1).state;
      expect(cupGlow(lit)).toBe("go");
      const missed = play(put(lit, LAP_MARKS[2] - 6, 0, 8), onwards, 3, saw("missed")).state;
      expect(cupGlow(missed)).toBeNull();
    });

    it("says nothing to a child who gets on, however slowly, nor about anything but the way to one going the wrong way", () => {
      const slow = play(setOff(), driving({ lane: 0, pace: 0.06 }, FPS), 4 * CUP.remind);
      expect(slow.state.milo.progress).toBeGreaterThan(30 + 20);
      expect(helps(slow.events)).toEqual([]);
      const wrong = play(onStraight(LAP_MARKS[2] - 5, 6, true), backwards, CUP.wrongFor + 2 * CUP.remind + 0.5);
      expect(of(wrong.events, "wrongWay")).toHaveLength(3);
      expect(helps(wrong.events)).toEqual([]);
      // One who then stops where they are is told how to go on.
      const stopped = play(wrong.state, idle, CUP.remind + 3, saw("help"));
      expect(helps(stopped.events)).toEqual(["go"]);
    });

    it("lets the pedal go dark once the child is getting on again, and says nothing more for as long as before", () => {
      const told = play(setOff(), idle, CUP.remind + 0.1).state;
      expect(cupGlow(told)).toBe("go");
      expect(cupGlow(play(told, flatOut, 0.3).state)).toBe("go");
      const off = play(told, flatOut, 5, (state) => cupGlow(state) === null).state;
      expect(off.time - told.time).toBeLessThan(2.5);
      expect(helps(play(off, idle, CUP.remind - 0.2).events)).toEqual([]);
    });

    it("says nothing to a child who has turned round the right way again and is on the way back to where they turned", () => {
      const wrong = play(onStraight(LAP_MARKS[2] - 5, 6, true), backwards, CUP.wrongFor + CUP.remind + 1);
      const { along } = circuitPlace(wrong.state.milo.kart.x, wrong.state.milo.kart.z);
      expect(LAP_MARKS[2] - 5 - along).toBeGreaterThan(40);
      const back = play(put(wrong.state, along, 0, 3), driving({ lane: 0, pace: 0.2 }, FPS), 3 * CUP.remind, (state) => state.milo.progress > LAP_MARKS[2] - 10);
      expect(back.seconds).toBeGreaterThan(CUP.remind);
      expect(helps(back.events)).toEqual([]);
    });

    it("says nothing to a child who sets off with the whole field at the word go, wherever on the grid they start", () => {
      for (const tries of [1, 2, 3, 4]) {
        const race = play(startCup(1, tries, 40 + tries, 0, CANYON_CUP), driving({ lane: 0, pace: 0.8 }, 30), 25, undefined, undefined, 30);
        expect(race.state.phase, `${tries}`).toBe("race");
        expect(helps(race.events), `${tries}`).toEqual([]);
      }
    }, 90_000);
  });

  it("tells them again only after they have set off the right way and turned back once more", () => {
    const wrong = play(onStraight(TOP, 6, true), gently, 3).state;
    const right = play(put(wrong, FOOT, 0, 6), gently, 2);
    expect(of(right.events, "wrongWay")).toEqual([]);
    const again = play(put(right.state, TOP, 0, 6, true), gently, 3);
    expect(of(again.events, "wrongWay")).toEqual([{ type: "wrongWay" }]);
    expect(offMiddle(again.state)).toBeLessThan(0.01);
  });

  it("says nothing to a kart that backs up, whichever way it points, or stands still facing the wrong way", () => {
    for (const turned of [false, true]) {
      const backing = play(onStraight(MIDDLE, 0, turned), () => BACK, 3.5);
      expect(backing.state.milo.kart.speed, `${turned}`).toBeLessThan(-CUP.wrongSpeed);
      expect(offMiddle(backing.state), `${turned}`).toBeLessThan(0.01);
      expect(of(backing.events, "wrongWay"), `${turned}`).toEqual([]);
    }
    expect(of(play(onStraight(MIDDLE, 0, true), idle, 4).events, "wrongWay")).toEqual([]);
  });

  it("says nothing to a kart that is off across the sand, whichever way it goes there", () => {
    // Well south of the start straight, past the pit lane, heading west: against the way the straight runs.
    const far = put(upTo(away(), 1, 1), 30, CUP.markReach + 8, 8, true);
    let nearest = Infinity;
    let against = 0;
    const off = play(far, flatOut, 2.5, undefined, (state) => {
      const { kart } = state.milo;
      nearest = Math.min(nearest, circuitPlace(kart.x, kart.z).distance);
      // The straight runs east: a kart going west faster than a walk is going against it.
      if (kart.speed > CUP.wrongSpeed && Math.sin(kart.yaw) < -0.9) against += 1 / FPS;
    });
    expect(nearest).toBeGreaterThan(CUP.markReach);
    expect(against).toBeGreaterThan(CUP.wrongFor + 0.5);
    expect(of(off.events, "wrongWay")).toEqual([]);
  });

  it("does not tell them a second time for stopping a while and going on the wrong way", () => {
    const wrong = play(onStraight(TOP, 6, true), gently, 2);
    expect(of(wrong.events, "wrongWay")).toHaveLength(1);
    // The brake until the kart stands, and not a moment longer, or it would back up.
    const stopped = play(wrong.state, (state) => ({ steer: 0, throttle: 0, brake: state.milo.kart.speed > 0 ? 1 : 0 }), 0.5);
    const waited = play(stopped.state, idle, CUP.rightFor + 0.5);
    expect(waited.state.milo.kart.speed).toBe(0);
    const on = play(waited.state, gently, CUP.wrongFor + 1);
    expect(on.state.milo.kart.speed).toBeGreaterThan(CUP.wrongSpeed);
    // Still on the straight, still going the wrong way along it.
    expect(offMiddle(on.state)).toBeLessThan(0.01);
    expect(circuitPlace(on.state.milo.kart.x, on.state.milo.kart.z).along).toBeGreaterThan(LAP_MARKS[1] - 19);
    expect([...stopped.events, ...waited.events, ...on.events].filter((event) => event.type === "wrongWay")).toEqual([]);
  });
});

describe("Milo's place in the race", () => {
  it("is his place on the grid at the start: one more than the karts in front of him", () => {
    const start = away();
    expect(start.place).toBe(slotOf(start.milo.kart) + 1);
    expect(start.place).toBe(start.rivals.filter((rival) => rival.ahead).length + 1);
  });

  it("does not move up for a kart that has skipped part of the lap", () => {
    // A lap begun and nothing more crossed: lifted to the far end of the lap, Milo is still only as far as his next stripe.
    const start = play(away(), idle, 6).state;
    const jumped = play(put(upTo(start, 1, 1), LAP_LENGTH - 30, 0, 10), flatOut, 0.5).state;
    expect(jumped.milo.progress).toBeLessThanOrEqual(LAP_MARKS[1] + 1e-6);
    // And a kart that has not yet crossed the start line is not ahead of anyone who has.
    const early = play(put(start, 300, 0, 10), flatOut, 0.5).state;
    expect(early.milo.progress).toBeLessThanOrEqual(0);
    expect(early.place).toBe(4);
  });

  it("is reckoned from the stripes he has crossed, however he came to be where he is", () => {
    const start = play(away(), idle, 6).state;
    const still = (state: CupState) => play(state, idle, 1 / FPS).state;
    // Set down past the line without having crossed it: he has not started.
    expect(still(put(start, 20, 0)).milo.progress).toBe(0);
    // A lap begun, and set down well past the stripe he has to cross next: he is only as far as that stripe.
    expect(still(put(upTo(start, 1, 1), 200, 0)).milo.progress).toBeCloseTo(LAP_MARKS[1], 6);
    // Gone back behind the stripe he crossed last: he is still as far as that.
    expect(still(put(upTo(start, 1, 2), LAP_MARKS[1] - 15, 0)).milo.progress).toBeCloseTo(LAP_MARKS[1], 6);
    // Between the two, as far as he is; and on a later lap, the laps before as well.
    expect(still(put(upTo(start, 1, 2), LAP_MARKS[1] + 30, 0)).milo.progress).toBeCloseTo(LAP_MARKS[1] + 30, 1);
    expect(still(put(upTo(start, 2, 2), LAP_MARKS[1] + 30, 0)).milo.progress).toBeCloseTo(LAP_LENGTH + LAP_MARKS[1] + 30, 1);
  });

  it("is known wherever on the circuit he turns up, even far from where he was a moment ago", () => {
    const start = play(away(), idle, 1).state;
    expect(start.milo.driver.along).toBeCloseTo(LAP_LENGTH + GRID[slotOf(start.milo.kart)].along, 1);
    const lifted = play(put(start, 300, 1.5), idle, 1 / FPS).state;
    expect(lifted.milo.driver.along).toBeCloseTo(300, 1);
  });

  it("is behind a racer from the moment it comes home, however narrowly", () => {
    // Milo a hand's breadth from the line at the end of his last lap, standing; the quickest racer comes past him to the line.
    const start = away();
    const laps = start.laps;
    const spot = roadSpot(-0.3, GRID[0].side);
    const skip = { ...start.rivals[0], kart: { ...parkedKart(spot, CANYON_CUP.world), speed: 10 }, driver: newDriver(LAP_LENGTH - 0.3), progress: laps * LAP_LENGTH - 0.3, ahead: false };
    const others = start.rivals.slice(1).map((rival) => ({ ...rival, ahead: false }));
    const close = { ...put(upTo(start, laps, 0), -0.2, 2.2), rivals: [skip, ...others], place: 1 };
    let atHome: number | null = null;
    const race = play(close, idle, 0.2, undefined, (state, events) => {
      if (events.some((event) => event.type === "home")) atHome = state.place;
    });
    expect(of(race.events, "home")).toEqual([{ type: "home", racer: "skip", placing: 1 }]);
    expect(atHome).toBe(2);
    expect(of(race.events, "place")).toEqual([{ type: "place", place: 2, was: 1, passed: null }]);
  });

  it("changes only when one kart is clearly in front of the other, so two side by side do not swap and swap again", () => {
    // Milo behind both the other racers, level with them across the front row, in his own place on it.
    const start = away(1, 1, 7, TRIO.slice(0, 2));
    const behind = { ...start, rivals: start.rivals.map((rival) => ({ ...rival, ahead: true })), place: 3 };
    const level = GRID[0].along;
    const side = GRID[slotOf(start.milo.kart)].side;
    const nosing = play(put(behind, level + CUP.swap - 0.2, side), idle, 1 / FPS).state;
    expect(nosing.place).toBe(3);
    const clear = play(put(behind, level + CUP.swap + 0.2, side), idle, 1 / FPS).state;
    expect(clear.place).toBe(1);
    // And once in front, he stays in front until they are clearly past him again.
    const slipping = play(put(clear, level - CUP.swap + 0.2, side), idle, 1 / FPS).state;
    expect(slipping.place).toBe(1);
    const passed = play(put(clear, level - CUP.swap - 0.2, side), idle, 1 / FPS).state;
    expect(passed.place).toBe(3);
  });

  it("goes down again when a racer comes back past, and nobody is said to have been passed", () => {
    // Milo a little way up the road from the grid, standing still: all three come by.
    const ahead = put(upTo(away(), 1, 1), 30, 0, 0);
    const first = play(ahead, idle, 0.2).state;
    expect(first.place).toBe(1);
    const passed = play(first, idle, 8);
    expect(of(passed.events, "place")).toEqual([
      { type: "place", place: 2, was: 1, passed: null },
      { type: "place", place: 3, was: 2, passed: null },
      { type: "place", place: 4, was: 3, passed: null },
    ]);
    expect(of(passed.events, "nudge")).toEqual([]);
  });

  it("names the racer he has just got past at most once every few seconds, however many he gets past one after another: the whole field, driven well", () => {
    const start = away(1, 1, 7, CUP_FIELD);
    const { overtakes, watch } = overtakesFrom(start);
    play(start, driving(), 40, undefined, watch);
    expect(misnamed(overtakes)).toEqual([]);
    const named = overtakes.filter((overtake) => overtake.passed !== null).map((overtake) => overtake.time);
    expect(named.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < named.length; i++) expect(named[i] - named[i - 1]).toBeGreaterThanOrEqual(CUP.nameEvery);
    // Past many more of them than are named: in a burst of overtakes, only the first is.
    const past = overtakes.reduce((sum, overtake) => sum + Math.max(0, overtake.up), 0);
    expect(past).toBeGreaterThan(named.length * 3);
  }, 30_000);
});

describe("the other racers' pace", () => {
  it("is spread from the quickest to the gentlest, a different pace for each place in the order, quicker in each round, and never the kart's best", () => {
    for (const count of [3, CUP_FIELD.length]) {
      expect(rankPace(0, count, 1, 1)).toBe(CUP.quickest);
      expect(rankPace(count - 1, count, 1, 1)).toBeCloseTo(CUP.gentlest, 12);
      for (const round of [1, 2, 3]) {
        for (let rank = 0; rank < count; rank++) {
          const pace = rankPace(rank, count, round, 1);
          expect(pace).toBeLessThanOrEqual(CUP.ceiling);
          if (rank > 0) expect(pace).toBeLessThan(rankPace(rank - 1, count, round, 1));
          if (round > 1) expect(pace).toBeGreaterThan(rankPace(rank, count, round - 1, 1));
        }
      }
    }
    // A racer on its own is the quickest.
    expect(rankPace(0, 1, 1, 1)).toBe(CUP.quickest);
    // A few quick ones at the front, and more and more of the field nearer the gentlest: plenty of karts for a child to pass, and a race for the first three.
    expect(rankPace(Math.round(CUP_FIELD.length / 2), CUP_FIELD.length, 1, 1)).toBeLessThan((CUP.quickest + CUP.gentlest) / 2);
    expect(rankPace(2, CUP_FIELD.length, 1, 1)).toBeGreaterThan(0.8);
    // And few enough quick ones for a child to get past in two laps, however many race: no more than there were in a field of sixty-two.
    const quickerThan = (pace: number) => CUP_FIELD.filter((_, rank) => rankPace(rank, CUP_FIELD.length, 1, 1) > pace).length;
    expect(quickerThan(0.8)).toBeLessThanOrEqual(5);
    expect(quickerThan(0.7)).toBeLessThanOrEqual(18);
    expect(quickerThan(0.7)).toBeGreaterThanOrEqual(12);
    expect(CUP.quickest).toBeLessThan(0.9);
    expect(CUP.gentlest).toBeLessThanOrEqual(0.5);
  });

  it("is gentler every time a child races the round again, down to a pace anyone can beat", () => {
    for (const count of [3, CUP_FIELD.length]) {
      for (let rank = 0; rank < count; rank++) {
        const floor = CUP.floorQuickest - ((CUP.floorQuickest - CUP.floorGentlest) * rank) / (count - 1);
        for (let tries = 2; tries <= 12; tries++) {
          expect(rankPace(rank, count, 1, tries)).toBeLessThanOrEqual(rankPace(rank, count, 1, tries - 1));
          expect(rankPace(rank, count, 1, tries)).toBeGreaterThanOrEqual(floor - 1e-12);
        }
        expect(rankPace(rank, count, 1, 2)).toBeLessThan(rankPace(rank, count, 1, 1) - 0.03);
        expect(rankPace(rank, count, 3, 12)).toBeCloseTo(floor, 12);
      }
    }
    // The gentlest ends up at well under half the kart's best.
    expect(CUP.floorGentlest).toBeLessThanOrEqual(0.45);
    // Raced again, the quickest is gentler than the quickest was, the next quickest than the next, and so on all the way down.
    const first = startCup(1, 1, 7, 0, CANYON_CUP);
    const again = rematch(first, 7, 10, CANYON_CUP);
    const before = byPace(first).map((rival) => rival.pace);
    for (const [k, rival] of byPace(again).entries()) expect(rival.pace).toBeLessThan(before[k] - 0.03);
  });

  it("is never more, for all but the two quickest, than Milo managed last time, and spread down from there: raced again, a child who came well down the field has the first three to aim for, and the others to pass one at a time", () => {
    /** A race that Milo finished at that share of the kart's best, all told, well down the field. */
    const finishedAt = (pace: number): CupState => {
      const state = startCup(1, 1, 7, 0, CANYON_CUP);
      return { ...state, phase: "done", placing: 40, took: (state.laps * LAP_LENGTH) / (pace * KART.top) };
    };
    const usual = (rival: Rival) => rankPace(rival.rank, CUP_FIELD.length, 1, 2);
    const near = (rival: Rival) => expect(Math.abs(rival.pace - usual(rival)), rival.id).toBeLessThanOrEqual(CUP.paceWobble + 1e-12);
    /** The racers Milo has to get past to come in the first three, from the quickest of them to the gentlest. */
    const toPass = (rivals: readonly Rival[]) => rivals.filter((rival) => rival.rank >= CUP.podium - 1).sort((a, b) => a.rank - b.rank);
    /** The quickest of them at that pace, and each of the rest a little gentler than the one before, down to the gentlest at a share of it: no two at one pace, to drive along as one block. */
    const spreadFrom = (rivals: readonly Rival[], top: number) => {
      const passing = toPass(rivals);
      expect(passing[0].pace).toBeCloseTo(top, 12);
      for (let k = 1; k < passing.length; k++) expect(passing[k].pace, passing[k].id).toBeLessThan(passing[k - 1].pace);
      expect(passing[passing.length - 1].pace).toBeCloseTo(top * CUP.keepSpread, 12);
    };
    const again = rematch(finishedAt(0.5), 8, 900, CANYON_CUP).rivals;
    for (const rival of again) if (rival.rank < CUP.podium - 1) near(rival);
    spreadFrom(again, 0.5 * CUP.keepUp);
    expect(CUP.keepSpread).toBeGreaterThanOrEqual(0.5);
    expect(CUP.keepSpread).toBeLessThanOrEqual(0.7);
    expect(CUP.keepUp).toBeLessThanOrEqual(0.92);
    expect(CUP.keepUp).toBeGreaterThanOrEqual(0.8);
    // A child who was quick enough already meets the usual easing, and so does one who never finished.
    for (const rival of rematch(finishedAt(0.95), 8, 900, CANYON_CUP).rivals) near(rival);
    for (const rival of rematch(startCup(1, 1, 7, 0, CANYON_CUP), 8, 900, CANYON_CUP).rivals) near(rival);
    // However long a child took, the others still drive, and still one after another: at a walk, not at a standstill...
    spreadFrom(rematch(finishedAt(0.05), 8, 900, CANYON_CUP).rivals, CUP.slowest);
    expect(CUP.slowest).toBeGreaterThanOrEqual(0.1);
    expect(CUP.slowest).toBeLessThanOrEqual(0.15);
    // ...and more gently still every time after that.
    for (const [tries, times] of [
      [2, 1],
      [3, 2],
      [6, 5],
    ]) {
      const again = rematch({ ...finishedAt(0.001), tries }, 8, 900, CANYON_CUP);
      expect(again.tries).toBe(tries + 1);
      spreadFrom(again.rivals, CUP.slowest * CUP.slowestEase ** times);
    }
    expect(CUP.slowestEase).toBeLessThanOrEqual(0.7);
    expect(CUP.slowestEase).toBeGreaterThanOrEqual(0.5);
    // And it lasts only for the race after: it is what Milo managed last time that counts.
    for (const rival of startCup(1, 3, 8, 900, CANYON_CUP).rivals) {
      expect(Math.abs(rival.pace - rankPace(rival.rank, CUP_FIELD.length, 1, 3)), rival.id).toBeLessThanOrEqual(CUP.paceWobble + 1e-12);
    }
  });

  it("eases off while the leader is well ahead of Milo, and picks up a little while he leads", () => {
    expect(bandedPace(0.8, 0)).toBeCloseTo(0.8, 12);
    expect(bandedPace(0.8, CUP.easeOver)).toBeCloseTo(0.8 * (1 - CUP.ease), 12);
    expect(bandedPace(0.8, CUP.easeOver * 5)).toBeCloseTo(0.8 * (1 - CUP.ease), 12);
    expect(bandedPace(0.8, -CUP.hurryOver)).toBeCloseTo(0.8 * (1 + CUP.hurry), 12);
    expect(bandedPace(0.8, -CUP.hurryOver * 5)).toBeCloseTo(0.8 * (1 + CUP.hurry), 12);
    // Steadily: the further ahead, the slower, with no jumps.
    for (let gap = -100; gap < 150; gap += 1) {
      expect(bandedPace(0.8, gap + 1)).toBeLessThanOrEqual(bandedPace(0.8, gap));
      expect(bandedPace(0.8, gap) - bandedPace(0.8, gap + 1)).toBeLessThan(0.01);
    }
    // However far ahead he is, never the kart's very best: a child who drives well stays ahead.
    expect(bandedPace(0.96, -200)).toBe(CUP.ceiling);
    expect(CUP.ceiling).toBeLessThan(1);
    expect(CUP.ease).toBeGreaterThanOrEqual(0.2);
    expect(CUP.ease).toBeLessThanOrEqual(0.4);
  });

  it("eases off the whole field together, by how far the leader is ahead of Milo: a racer just in front of him as much as the leader, far up the road", () => {
    const begun = put(away(1, 1, 7, ["pepper", "monty"]), -30, 0);
    const placed = (rival: Rival, along: number, side: number): Rival => ({ ...setDown(rival, along, side, 0.8), ahead: along > -30 });
    const near = placed(begun.rivals[0], -24, 2.5);
    const own = near.pace * KART.top;
    /** How fast the racer just in front of Milo goes down the start straight, with the leader that far along the road: still racing, or home already. */
    const fastest = (leader: number, home: number | null = null) => {
      let top = 0;
      const rivals = [near, { ...placed(begun.rivals[1], leader, -2.5), home }];
      play({ ...begun, rivals, place: 1 + rivals.filter((rival) => rival.ahead).length }, idle, 6, undefined, (state) => {
        const rival = state.rivals[0];
        if (rival.progress > 5 && rival.progress < 30) top = Math.max(top, rival.kart.speed);
      });
      return top;
    };
    // Milo stands still. Only a few metres up the road from him, it waits for him just as much as the leader does, far beyond.
    const waiting = fastest(200);
    expect(waiting).toBeGreaterThan(own * (1 - CUP.ease) - 0.2);
    expect(waiting).toBeLessThan(own * (1 - CUP.ease) + 0.2);
    // With itself in the lead, a few metres up the road, it hardly waits at all to begin with.
    expect(fastest(-60)).toBeGreaterThan(waiting + 1);
    // And so too with the one far up the road home already: it is the leader of those still racing that counts.
    expect(fastest(200, 1)).toBeGreaterThan(waiting + 1);
  });

  it("waits for Milo by the leader of those he has to beat when the others are held under his pace, raced again: not by the two quickest, out of his reach far up the road", () => {
    const begun = put(play(startCup(1, 2, 7, 0, CANYON_CUP, ["pepper", "monty", "barley"], 0.5), idle, 5, saw("go")).state, -30, 0);
    const placed = (rival: Rival, along: number, side: number): Rival => ({ ...setDown(rival, along, side, 0.8), ahead: along > -30 });
    const third = begun.rivals.findIndex((rival) => rival.rank === CUP.podium - 1);
    const near = placed(begun.rivals[third], -24, 2.5);
    const own = near.pace * KART.top;
    // The two quickest far up the road, and the third a few metres up it from Milo, who stands still.
    const rivals = begun.rivals.map((rival, i) => (i === third ? near : placed(rival, 190 + 10 * rival.rank, rival.rank === 0 ? -2.5 : 0)));
    let top = 0;
    play({ ...begun, rivals, place: 1 + rivals.filter((rival) => rival.ahead).length }, idle, 6, undefined, (state) => {
      const rival = state.rivals[third];
      if (rival.progress > 5 && rival.progress < 30) top = Math.max(top, rival.kart.speed);
    });
    // It leads those he has to beat, so it hardly waits at all to begin with.
    expect(top).toBeGreaterThan(own * (1 - CUP.ease) + 1);
  });

  it("picks up for a racer a long way behind Milo, more the further back it is, though never to the kart's best: the back of the field keeps with the rest", () => {
    // Anywhere near him it drives as it would beside him, easing off or hurrying with the others.
    for (const usual of [0.03, 0.35, 0.5, 0.95]) for (const behind of [-300, 0, CUP.rallyFrom]) expect(ralliedPace(usual, behind)).toBe(usual);
    // Far back, it goes about as quick as the quickest, however gentle it is by itself and however much the others are easing off just then.
    for (const usual of [0.03, 0.1, 0.35, 0.5]) for (const behind of [CUP.rallyBy, 400]) expect(ralliedPace(usual, behind)).toBeCloseTo(CUP.rally, 12);
    expect(CUP.rally).toBeGreaterThanOrEqual(CUP.quickest);
    expect(CUP.rally).toBeLessThanOrEqual(CUP.ceiling);
    // Steadily: the further back, the quicker, with no jumps.
    for (const usual of [0.03, 0.35, 0.5]) {
      for (let behind = 0; behind < 400; behind += 1) {
        expect(ralliedPace(usual, behind + 1)).toBeGreaterThanOrEqual(ralliedPace(usual, behind));
        expect(ralliedPace(usual, behind + 1) - ralliedPace(usual, behind)).toBeLessThan(0.01);
      }
    }
    // One that goes quicker still by itself does not slow down for it.
    for (const behind of [CUP.rallyBy, 400]) expect(ralliedPace(0.95, behind)).toBe(0.95);
    // Only out of his sight behind him: whoever he can see back there is not suddenly quicker for it.
    expect(CUP.rallyFrom).toBeGreaterThanOrEqual(30);
    // And long before he could come round behind the last of them: they are strung out over a good hundred and fifty metres of the lap themselves.
    expect(CUP.rallyBy).toBeLessThan(LAP_LENGTH / 2);
  });

  it("keeps the back of the field from being lapped: nobody near the front comes up behind karts a lap down on their way to the line", () => {
    // Two draws where the leaders used to run into the back of the field on the last bend.
    for (const seed of [2, 4]) {
      let furthest = 0;
      play(away(1, 1, seed, CUP_FIELD), driving(), 200, (state) => {
        const front = Math.max(state.milo.progress, ...state.rivals.map((rival) => rival.progress));
        furthest = Math.max(furthest, front - Math.min(...state.rivals.map((rival) => rival.progress)));
        return state.placing !== null || state.rivals.some((rival) => rival.home !== null);
      });
      expect(furthest, `${seed}`).toBeGreaterThan(100);
      expect(furthest, `${seed}`).toBeLessThan(LAP_LENGTH - 30);
    }
  }, 120_000);

  it("keeps the back of the field from being lapped by a child who is far quicker than all the others, raced again: he never comes round behind the last of them, to be stuck there", () => {
    // Raced again for the third time by a child who only just got round before, and now drives at half the kart's best: five times the pace of the others.
    const start = play(startCup(1, 4, 104, 0, CANYON_CUP, CUP_FIELD, 0.12), idle, 5, saw("go"), undefined, 30).state;
    let furthest = 0;
    const race = play(start, driving({ lane: 0, pace: 0.5 }, 30), 400, saw("done"), (state) => {
      furthest = Math.max(furthest, state.milo.progress - Math.min(...state.rivals.map((rival) => rival.progress)));
    }, 30);
    expect(of(race.events, "done")).toHaveLength(1);
    expect(furthest).toBeGreaterThan(100);
    expect(furthest).toBeLessThan(LAP_LENGTH - 100);
  }, 120_000);

  it("really is how they drive: down the straight, slower than their own pace with Milo left far behind, and quicker with him ahead", () => {
    const begun = away();
    const start = { ...begun, rivals: begun.rivals.map((rival) => calm(rival)) };
    const quickest = start.rivals.indexOf(byPace(start)[0]);
    const own = start.rivals[quickest].pace * KART.top;
    const fastest = (child: Child) => {
      let top = 0;
      play(start, child, 55, undefined, (state) => {
        // The quickest racer on the east straight of its second lap.
        const rival = state.rivals[quickest];
        if (rival.progress > LAP_LENGTH + 85 && rival.progress < LAP_LENGTH + 105) top = Math.max(top, rival.kart.speed);
      });
      return top;
    };
    // Milo still on the grid, a lap and more behind: it waits for him, as much as it ever does.
    const alone = fastest(idle);
    expect(alone).toBeGreaterThan(own * (1 - CUP.ease) - 0.2);
    expect(alone).toBeLessThan(own * (1 - CUP.ease) + 0.2);
    // Milo driven as well as can be, and past it by then: it hurries after him.
    const led = fastest(driving());
    expect(led).toBeGreaterThan(own + 0.3);
    expect(led).toBeLessThanOrEqual(own * (1 + CUP.hurry) + 0.05);
  });

  it("comes and goes through the race, for each racer in its own time: a spell a little quicker, then a little gentler, and a little to one side, then the other", () => {
    const start = startCup(1, 1, 7, 0, CANYON_CUP);
    const spells = new Set<number>();
    for (const rival of start.rivals) {
      const { sway } = rival;
      expect(sway.every, rival.id).toBeGreaterThanOrEqual(CUP.swayFrom);
      expect(sway.every, rival.id).toBeLessThanOrEqual(CUP.swayTo);
      expect(sway.pace, rival.id).toBeGreaterThanOrEqual(CUP.mood / 2);
      expect(sway.pace, rival.id).toBeLessThanOrEqual(CUP.mood);
      expect(sway.lane, rival.id).toBeGreaterThanOrEqual(CUP.drift / 2);
      expect(sway.lane, rival.id).toBeLessThanOrEqual(CUP.drift);
      // At the word go each is in its own lane, where it stands on the grid; and in it again after a whole spell.
      expect(racerPlan(rival, 0).lane, rival.id).toBeCloseTo(rival.lane, 12);
      expect(racerPlan(rival, sway.every).lane, rival.id).toBeCloseTo(rival.lane, 9);
      // Over a minute, a spell to either side of its own pace and lane, and never further.
      const plans = Array.from({ length: 120 }, (_, i) => racerPlan(rival, i / 2));
      const paces = plans.map((plan) => plan.pace / rival.pace - 1);
      const lanes = plans.map((plan) => plan.lane - rival.lane);
      expect(Math.max(...paces), rival.id).toBeGreaterThan(sway.pace * 0.9);
      expect(Math.min(...paces), rival.id).toBeLessThan(-sway.pace * 0.9);
      expect(Math.max(...paces.map(Math.abs)), rival.id).toBeLessThanOrEqual(sway.pace + 1e-12);
      expect(Math.max(...lanes), rival.id).toBeGreaterThan(sway.lane * 0.9);
      expect(Math.min(...lanes), rival.id).toBeLessThan(-sway.lane * 0.9);
      expect(Math.max(...lanes.map(Math.abs)), rival.id).toBeLessThanOrEqual(sway.lane + 1e-12);
      spells.add(Math.round(sway.every * 10));
    }
    expect(spells.size).toBeGreaterThan(20);
  });

  it("really does come and go in the race: the same racer gets further in a quicker spell than in a gentler one", () => {
    const begun = away();
    const run = (sway: Rival["sway"]) => {
      const rival = { ...calm(begun.rivals[0], 0.7), sway };
      return play({ ...begun, rivals: [rival, ...begun.rivals.slice(1)] }, idle, 12).state.rivals[0].progress;
    };
    const steady = run({ pace: 0, lane: 0, every: 48, phase: 0 });
    expect(run({ pace: 0.15, lane: 0, every: 48, phase: Math.PI / 2 })).toBeGreaterThan(steady + 3);
    expect(run({ pace: 0.15, lane: 0, every: 48, phase: -Math.PI / 2 })).toBeLessThan(steady - 3);
  });

  it("varies a little from race to race, and not at all for the same race", () => {
    const one = play(away(1, 1, 7), driving(), 20);
    const same = play(away(1, 1, 7), driving(), 20);
    expect(same.state).toEqual(one.state);
    expect(same.events).toEqual(one.events);
    const other = away(1, 1, 8);
    expect(other.rivals.map((rival) => [rival.lane, rival.pace])).not.toEqual(one.state.rivals.map((rival) => [rival.lane, rival.pace]));
  });

  it("varies either way: a racer is a touch quicker in some races and slower in others than its place in the order says, and a little to the left or the right of its place on the grid", () => {
    const paces: number[] = [];
    const lanes: number[] = [];
    for (let seed = 1; seed <= 8; seed++) {
      for (const rival of startCup(1, 1, seed, 0, CANYON_CUP).rivals) {
        paces.push(rival.pace - rankPace(rival.rank, CUP_FIELD.length, 1, 1));
        lanes.push(rival.lane - GRID[slotOf(rival.kart)].side);
      }
    }
    expect(Math.min(...paces)).toBeLessThan(-CUP.paceWobble / 2);
    expect(Math.max(...paces)).toBeGreaterThan(CUP.paceWobble / 2);
    expect(Math.max(...paces.map(Math.abs))).toBeLessThanOrEqual(CUP.paceWobble + 1e-12);
    expect(Math.min(...lanes)).toBeLessThan(-CUP.laneWobble / 2);
    expect(Math.max(...lanes)).toBeGreaterThan(CUP.laneWobble / 2);
    expect(Math.max(...lanes.map(Math.abs))).toBeLessThanOrEqual(CUP.laneWobble + 1e-12);
  });

  it("is kept in a lane of each racer's own: down the straight with nobody near, each is where it means to be across the road just then", () => {
    const start = away();
    const astray: number[][] = start.rivals.map(() => []);
    play(start, idle, 22, undefined, (state) => {
      for (const [i, rival] of state.rivals.entries()) {
        if (rival.progress <= 85 || rival.progress >= 105) continue;
        const side = circuitPlace(rival.kart.x, rival.kart.z, rival.driver.along).side;
        astray[i].push(side - racerPlan(rival, state.time - state.went).lane);
      }
    });
    for (const [i, rival] of start.rivals.entries()) {
      expect(astray[i].length, rival.id).toBeGreaterThan(30);
      for (const off of astray[i]) expect(Math.abs(off), rival.id).toBeLessThan(0.4);
    }
  });
});

describe("how often the racers make up their minds", () => {
  /** Races the whole field on for a second from the word go, and counts for each racer the steps at which it made up its mind anew, near Milo and far from him; and the most who did so far from him at one step, and of how many. */
  function minds(from: CupState, child: Child) {
    let before = from;
    const near = { steps: 0, minds: 0 };
    const far = { steps: 0, minds: 0 };
    let longest = 0;
    let busiest = 0;
    const waits = from.rivals.map(() => 0);
    play(from, child, 1, undefined, (state) => {
      let at = 0;
      let off = 0;
      state.rivals.forEach((rival, i) => {
        const was = before.rivals[i];
        const anew = rival.hand !== was.hand;
        waits[i] = anew ? 0 : waits[i] + 1;
        longest = Math.max(longest, waits[i]);
        // At the word go they all do, and whoever is on the brake does as well.
        if (was.hand === null || was.hand.brake > 0) return;
        const group = apart(was.kart, before.milo.kart) <= CUP.watched ? near : far;
        group.steps++;
        if (anew) group.minds++;
        if (group === far) {
          off++;
          if (anew) at++;
        }
      });
      if (off > 0) busiest = Math.max(busiest, at / off);
      before = state;
    });
    return { near, far, longest, busiest };
  }

  it("is at every step near Milo, and every third step far from him, a third of them at a time: a phone has a third of the work with those nobody can watch", () => {
    // Half a lap round from him, most of the field is far away.
    const { near, far, longest, busiest } = minds(put(away(1, 1, 7, CUP_FIELD), GRID[0].along - 60, 0), idle);
    expect(near.steps).toBeGreaterThan(600);
    expect(near.minds).toBe(near.steps);
    expect(far.steps).toBeGreaterThan(600);
    expect(far.minds / far.steps).toBeGreaterThan(0.32);
    expect(far.minds / far.steps).toBeLessThan(0.36);
    expect(longest).toBe(2);
    // One that comes off the brake takes another turn, so they are never a third to the head; all at one step would be 1.
    expect(busiest).toBeLessThan(0.6);
  });

  it("is at once when one comes up against something or is on the brake, however far from Milo it is", () => {
    const start = put(away(), LAP_LENGTH / 2, 0);
    const pressed: CupState = { ...start, rivals: start.rivals.map((rival) => ({ ...rival, hand: rival.id === "pepper" ? BACK : GO, thought: 0, kart: { ...rival.kart, touching: rival.id === "skip" } })) };
    const next = tickCup(pressed, pressed.time + 1 / FPS, IDLE, CANYON_CUP).state;
    expect(next.rivals.map((rival, i) => rival.hand !== pressed.rivals[i].hand)).toEqual(pressed.rivals.map((rival) => rival.id !== "monty"));
  });

  it("counts all the time since it last did: one that comes up against something between two turns has been there since the last", () => {
    const start = put(away(), LAP_LENGTH / 2, 0);
    const pressed: CupState = { ...start, rivals: start.rivals.map((rival) => ({ ...rival, hand: GO, thought: 1 / FPS, kart: { ...rival.kart, touching: true } })) };
    const next = tickCup(pressed, pressed.time + 1 / FPS, IDLE, CANYON_CUP).state;
    for (const rival of next.rivals) expect(rival.driver.stuck, rival.id).toBeCloseTo(2 / FPS, 6);
  });

  it("lets a racer far off back away for as long as one beside Milo", () => {
    const start = put(away(), LAP_LENGTH / 2, 0);
    const backing: CupState = { ...start, rivals: start.rivals.map((rival) => ({ ...rival, driver: { ...rival.driver, backing: 1 } })) };
    const { state, seconds } = play(backing, idle, 3, (now) => now.rivals.every((rival) => rival.driver.backing <= 0));
    expect(state.rivals.every((rival) => apart(rival.kart, state.milo.kart) > CUP.watched)).toBe(true);
    expect(seconds).toBeGreaterThan(0.93);
    expect(seconds).toBeLessThan(1.07);
  });

  it("keeps the field on the road all the same, up against nothing and on its way", () => {
    // Milo is behind the grid, out of everybody's way: nearly all of them drive far from him.
    const start = put(away(1, 1, 3, CUP_FIELD), GRID[GRID.length - 1].along - 30, 0);
    const { state } = play(start, idle, 30, undefined, (now) => {
      for (const { id, kart, driver } of now.rivals) {
        if (kart.touching || circuitPlace(kart.x, kart.z, driver.along).distance > CIRCUIT.halfWidth) expect.fail(`${id} left the road, or ran into something`);
      }
    });
    const far = state.rivals.map((rival) => rival.progress).sort((a, b) => a - b);
    expect(far[0]).toBeGreaterThan(0);
    expect(far[Math.floor(far.length / 2)]).toBeGreaterThan(100);
  });
});

describe("touching another racer", () => {
  it("is one soft nudge, as hard as the two were closing, when Milo drives into the back of the kart in front", () => {
    // A racer a little way up the road from Milo, in his lane, keeping to it: straight off the grid with no steering, he catches it.
    const begun = away(1, 1, 7, ["pepper"]);
    const mine = GRID[slotOf(begun.milo.kart)];
    const ahead = mine.along + 5;
    const pepper: Rival = {
      ...calm(begun.rivals[0], 0.8),
      lane: mine.side,
      kart: parkedKart(roadSpot(ahead, mine.side), CANYON_CUP.world),
      driver: newDriver(LAP_LENGTH + ahead),
      progress: ahead,
      ahead: true,
    };
    let before = 0;
    let after = 0;
    let milo = 0;
    const race = play({ ...begun, rivals: [pepper], place: 2 }, flatOut, 3.6, undefined, (state, events) => {
      if (events.some((event) => event.type === "nudge")) {
        after = state.rivals[0].kart.speed;
        milo = state.milo.kart.speed;
      } else if (after === 0) before = state.rivals[0].kart.speed;
    });
    const nudges = of(race.events, "nudge");
    expect(nudges).toHaveLength(1);
    expect(nudges[0].racer).toBe("pepper");
    expect(nudges[0].speed).toBeGreaterThan(KART.bumpQuiet);
    expect(nudges[0].speed).toBeLessThan(5);
    // The racer in front is neither slowed nor shoved on; Milo drops to its pace and no lower.
    expect(after).toBeGreaterThanOrEqual(before - 1e-9);
    expect(after).toBeLessThan(before + 0.2);
    expect(milo).toBeGreaterThanOrEqual(after);
    expect(milo).toBeLessThan(KART.top - 1);
    for (const rival of race.state.rivals) expect(apart(rival.kart, race.state.milo.kart)).toBeGreaterThanOrEqual(KART.radius * 2 - 1e-6);
  });

  it("never moves Milo, even parked right across the hairpin: the racers find a way round and all come home", () => {
    const apex = roadSpot(LAP_MARKS[4], 0);
    const start = away();
    const across: Kart = parkedKart({ x: apex.x, z: apex.z, yaw: Math.PI / 2 }, CANYON_CUP.world);
    const race = play({ ...start, milo: { ...start.milo, kart: across } }, idle, 300, (state) => state.rivals.every((rival) => rival.home !== null));
    expect(race.state.rivals.map((rival) => rival.home).sort()).toEqual([1, 2, 3]);
    expect(race.state.milo.kart).toEqual(across);
    // What the other karts brush against on their way round is their own affair: nothing is told of it.
    expect(of(race.events, "kart")).toEqual([]);
    expect(of(race.events, "nudge")).toEqual([]);
  });

  it("is steered clear of by the racers, even when a child drives at them the wrong way down the straight, in any lane: on their own or two abreast, they keep a gap from him", () => {
    const meetings: [number[], number][] = [];
    for (const lane of GRID_ACROSS) for (const side of [0, -2.2, 2.2]) meetings.push([[lane], side]);
    meetings.push([[1.05, 3.15], 3.15], [[1.05, 3.15], 2.2], [[-1.05, -3.15], -3.15], [[-1.05, 1.05], 0]);
    for (const [lanes, side] of meetings) {
      const begun = away(1, 1, 7, TRIO.slice(0, lanes.length));
      // The racers coming up the straight from the last corner, at a good lick, and Milo near the far end of it, facing them.
      const coming = { ...begun, rivals: begun.rivals.map((rival, i) => setDown(rival, -30, lanes[i], 0.8, 10)) };
      const facing = put(upTo(coming, 1, 1), 35, side, 0, true);
      let closest = Infinity;
      const race = play(facing, (state) => (state.milo.kart.speed < 10 ? GO : IDLE), 6, undefined, (state) => {
        for (const rival of state.rivals) closest = Math.min(closest, apart(rival.kart, state.milo.kart));
      });
      const what = `lanes ${lanes.join(" and ")}, side ${side}`;
      // They see him coming, and how fast, and go by with a clear gap between their karts and his.
      expect(closest, what).toBeGreaterThan(2 * KART.radius + 0.5);
      expect(of(race.events, "nudge"), what).toEqual([]);
      // And on round the lap.
      for (const rival of race.state.rivals) expect(rival.progress, `${rival.id}, ${what}`).toBeGreaterThan(40);
    }
  });

  it("does not hold a racer up for long, with Milo's kart set down right in front of it: it steers round at a crawl", () => {
    const start = away();
    const slot = GRID[slotOf(start.rivals[0].kart)];
    const block = put(start, slot.along + KART.radius * 2 + 0.3, slot.side);
    let pastAt = Infinity;
    const race = play(block, idle, 15, undefined, (state) => {
      if (state.rivals[0].progress > 2) pastAt = Math.min(pastAt, state.time - block.time);
    });
    expect(pastAt).toBeLessThan(5);
    expect(race.state.rivals[0].progress).toBeGreaterThan(60);
    // Milo's kart is not moved, and nobody is told of a bump.
    expect(race.state.milo.kart).toEqual(block.milo.kart);
    expect(of(race.events, "kart")).toEqual([]);
  });

  it("tells nothing of what the other racers bump into: a post nobody saw, right in front of one of them on the grid", () => {
    // A racer on its own, so that nobody else racing away from Milo has it wait for him, with the width of the road between the two of them.
    const begun = put(away(1, 1, 7, ["skip"]), GRID[0].along, GRID[0].side);
    const slot = FRONT_RIGHT;
    const start = { ...begun, rivals: [setDown(begun.rivals[0], slot.along, slot.side)] };
    const post = roadSpot(slot.along + 3, slot.side);
    const course: CupCourse = { ...CANYON_CUP, world: withRounds(CANYON_CUP.world, [{ x: post.x, z: post.z, reach: 0.4 }]) };
    let pastAt = Infinity;
    let met = false;
    const race = play(start, idle, 12, undefined, (state) => {
      const { kart, progress } = state.rivals[0];
      met ||= Math.hypot(kart.x - post.x, kart.z - post.z) < 0.4 + KART.radius + 0.02;
      if (progress > 4) pastAt = Math.min(pastAt, state.time - start.time);
    }, FPS, course);
    expect(met).toBe(true);
    expect(of(race.events, "kart")).toEqual([]);
    expect(of(race.events, "nudge")).toEqual([]);
    // It remembers that it ran into something there, and finds its way round.
    expect(pastAt).toBeLessThan(6);
    expect(race.state.rivals[0].progress).toBeGreaterThan(60);
  });

  it("backs away from what it cannot steer round at a crawl, and then goes round: a row of posts nobody saw, across its side of the road", () => {
    // A racer on its own, at the right-hand end of the front row, keeping to the lane of its place there.
    const begun = away(1, 1, 7, ["skip"]);
    const slot = FRONT_RIGHT;
    const start = { ...begun, rivals: [setDown(begun.rivals[0], slot.along, slot.side, 0.88)] };
    const posts = [-1.2, 0, 1.2].map((side) => {
      const spot = roadSpot(slot.along + 4, slot.side + side);
      return { x: spot.x, z: spot.z, reach: 0.8 };
    });
    const course: CupCourse = { ...CANYON_CUP, world: withRounds(CANYON_CUP.world, posts) };
    let pastAt = Infinity;
    let backed = false;
    const race = play(start, idle, 14, undefined, (state) => {
      backed ||= state.rivals[0].kart.speed < -1;
      if (state.rivals[0].progress > 8) pastAt = Math.min(pastAt, state.time - start.time);
    }, FPS, course);
    // It remembers being held up there: it backs off to make room, and comes by on the other side of the road.
    expect(backed).toBe(true);
    expect(pastAt).toBeLessThan(9);
    expect(race.state.rivals[0].progress).toBeGreaterThan(60);
    expect(of(race.events, "kart")).toEqual([]);
  });

  it("is no business of Milo's when two of the others touch: nothing is told of it", () => {
    // The first racer set down right behind the second on the grid, already rolling.
    const start = away();
    const slot = GRID[slotOf(start.rivals[1].kart)];
    const spot = roadSpot(slot.along - KART.radius * 2 - 0.4, slot.side);
    const skip = { ...start.rivals[0], kart: { ...start.rivals[0].kart, x: spot.x, z: spot.z, speed: 6 }, driver: newDriver(LAP_LENGTH + slot.along - KART.radius * 2 - 0.4) };
    let touched = false;
    const race = play({ ...start, rivals: [skip, start.rivals[1], start.rivals[2]] }, idle, 1.5, undefined, (state) => {
      touched ||= state.touching[pairOf(1, 2, 4)];
    });
    expect(touched).toBe(true);
    expect(of(race.events, "nudge")).toEqual([]);
    expect(of(race.events, "kart")).toEqual([]);
    expect(race.state.milo.kart).toEqual(start.milo.kart);
  });

  it("tells what happens to Milo's own kart, for the sound of it: straight on at the first bend, he bumps into the tyres", () => {
    const race = play(put(upTo(away(), 1, 1), 20, 3, KART.top), flatOut, 4);
    const bumps = of(race.events, "kart").filter((event) => event.event.type === "bump");
    expect(bumps.length).toBeGreaterThanOrEqual(1);
    expect(of(race.events, "nudge")).toEqual([]);
  });
});

describe("time in the race", () => {
  it("does not leap ahead after a long pause, when the game was in the background", () => {
    const start = play(away(), flatOut, 2).state;
    const later = tickCup(start, start.time + 30, GO, CANYON_CUP).state;
    expect(later.time).toBe(start.time + 30);
    expect(apart(later.milo.kart, start.milo.kart)).toBeLessThan(KART.top * 0.1 + 0.01);
    for (const [i, rival] of later.rivals.entries()) expect(apart(rival.kart, start.rivals[i].kart)).toBeLessThan(KART.top * 0.1 + 0.01);
  });

  it("is the same race on a slow phone: its long frames are taken in the same short steps", () => {
    const start = away();
    const smooth = play(start, flatOut, 6).state;
    for (const fps of [30, 20, 15]) {
      const jerky = play(start, flatOut, 6, undefined, undefined, fps).state;
      expect(apart(jerky.milo.kart, smooth.milo.kart), `${fps}`).toBeLessThan(1e-6);
      for (const [i, rival] of jerky.rivals.entries()) expect(apart(rival.kart, smooth.rivals[i].kart), `${fps}`).toBeLessThan(1e-6);
    }
  });

  it("stands still for no time at all", () => {
    const start = play(away(), flatOut, 2).state;
    const same = tickCup(start, start.time, GO, CANYON_CUP);
    expect(same.state).toEqual(start);
    expect(same.events).toEqual([]);
  });
});

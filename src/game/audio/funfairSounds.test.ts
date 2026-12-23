import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRng } from "@/game/core/rng";
import type { ActivityEvent } from "@/game/logic/activities";
import { roundWon } from "@/game/logic/activities";
import { activityWords } from "@/game/logic/actionWords";
import { BALL, rollSpeed, standingBall } from "@/game/logic/ball";
import { PEGS } from "@/game/logic/hoopToss";
import { turnTime, wheelTurn } from "@/game/logic/bigWheel";
import { fairRideAt, fairRideTime, HELTER_TIMES } from "@/game/logic/fairRides";
import { FAIR_GROUND, MARBLE_COURSE } from "@/game/logic/fairSite";
import { wrapYaw, type KartInput } from "@/game/logic/kart";
import { MARBLES, marbleLap } from "@/game/logic/marbleRun";
import { MINIGAMES } from "@/game/logic/minigames";
import { completePuzzleRound, createProgress } from "@/game/logic/progression";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { FUNFAIR_GAMES, type LittleKind, type NpcId, type Species } from "@/game/world/types";
import { ALL_WORLDS } from "@/game/world/worlds";
import { fairMove } from "@/test/fairGames";
import { audio, SFX_IDS, SOUND_NAMES, type SfxId } from "./audio";
import { connectAudio, sayingTime } from "./director";
import { answersFairCall, ballRoll, rideSounds, settlesFairCall } from "./funfairSounds";
import { voice } from "./voice";

let disconnect: () => void;
const play = vi.spyOn(audio, "play").mockImplementation(() => {});
const setMusic = vi.spyOn(audio, "setMusic").mockImplementation(() => {});
const setEngine = vi.spyOn(audio, "setEngine").mockImplementation(() => {});
const speak = vi.spyOn(voice, "speak").mockImplementation(() => {});
const played = () => play.mock.calls.map(([id]) => id);
const game = () => useGameStore.getState();

type FairGame = (typeof FUNFAIR_GAMES)[number];
type EventOf<G extends FairGame> = Extract<ActivityEvent, { game: G }>["event"];

/** What one thing that happens in one of the fair's games sounds like, at once and in the seconds after it. */
function sounds<G extends FairGame>(id: G, event: EventOf<G>, wait = 0): SfxId[] {
  play.mockClear();
  gameEvents.emit("activity-event", { game: id, event } as ActivityEvent);
  if (wait) vi.advanceTimersByTime(wait * 1000);
  return played();
}
/** How fast the one sound of it is played: 1 is as it was made, more is higher. */
function pitch<G extends FairGame>(id: G, event: EventOf<G>, which: SfxId): number {
  sounds(id, event);
  const call = play.mock.calls.find(([sound]) => sound === which);
  expect(call, which).toBeDefined();
  return call![1]?.rate ?? 1;
}
const climbs = (rates: readonly number[]) => rates.every((rate, i) => i === 0 || rate > rates[i - 1]);

beforeEach(() => {
  vi.useFakeTimers();
  useProgressStore.setState({ progress: createProgress(), world: "funfair" });
  useGameStore.setState({ phase: "playing", activity: null, dialog: null, drive: null });
  for (const spy of [play, setMusic, setEngine, speak]) spy.mockClear();
  disconnect = connectAudio();
});
afterEach(() => {
  disconnect();
  gameEvents.clear();
  useGameStore.setState({ activity: null, drive: null });
  useProgressStore.getState().reset();
  vi.useRealTimers();
});

describe("the sounds of Lantern Fair", () => {
  it("greet Milo in seven voices that nobody else on the island has", () => {
    const voices = new Map<Species, SfxId>();
    for (const world of ALL_WORLDS) {
      for (const { id, species } of world.npcs) {
        play.mockClear();
        gameEvents.emit("dialog-line", { speaker: id as NpcId, text: "Hello!" });
        gameEvents.emit("dialog-closed", {});
        expect(played(), id).toHaveLength(1);
        voices.set(species, played()[0]);
      }
    }
    for (const species of ["bat", "pangolin", "possum", "kiwi", "tapir", "wombat", "nightingale"] as const) {
      const own = voices.get(species)!;
      expect(SFX_IDS, species).toContain(own);
      expect([...voices].filter(([, sound]) => sound === own).map(([who]) => who), own).toEqual([species]);
    }
  });

  it("squeak for a batling higher than for any other little one", () => {
    const rate = (kind: LittleKind) => {
      play.mockClear();
      gameEvents.emit("little-one-found", { id: "x", name: "Dusky", kind, count: 1, total: 5 });
      expect(played()).toEqual(["peep"]);
      return play.mock.lastCall![1]?.rate ?? 1;
    };
    const others = ["duckling", "chick", "hatchling", "hoglet", "trike", "calf", "pup", "mouseling", "seafoal", "cub", "kit", "beaverkit", "fawn", "puffling", "buglet"] as const;
    for (const kind of others) expect(rate("batling"), kind).toBeGreaterThan(rate(kind));
    // High, and still a peep and no whistle.
    expect(rate("batling")).toBeLessThan(1.6);
  });

  it("have a tune of their own, from the moment the balloon lands", () => {
    disconnect();
    useProgressStore.setState({ world: "meadow" });
    disconnect = connectAudio();
    useProgressStore.getState().travel("funfair");
    expect(setMusic.mock.lastCall).toEqual(["music-funfair"]);
    expect(SOUND_NAMES).toContain("music-funfair");
  });

  it("puff like a pump as a soft animal is blown up", () => {
    gameEvents.emit("job-done", { id: "x", kind: "pump", count: 2, total: 6 });
    expect(played()).toEqual(["inflate"]);
  });
});

describe("Milo's ball", () => {
  const rolling = (speed: number) => {
    const ball = { ...standingBall(FAIR_GROUND, { x: MARBLE_COURSE.pose("run", 20).x, z: MARBLE_COURSE.pose("run", 20).z, yaw: 0 }), speed };
    useGameStore.setState({ drive: { mode: "driving", kart: ball } as never });
    return setEngine.mock.lastCall?.[0] ?? null;
  };

  it("lets him in with a wobble and out again with another, and starts no engine", () => {
    gameEvents.emit("kart-in", {});
    gameEvents.emit("kart-out", {});
    expect(played()).toEqual(["ballin", "ballout"]);
    // Only at the fair.
    play.mockClear();
    useProgressStore.setState({ world: "canyon" });
    gameEvents.emit("kart-in", {});
    gameEvents.emit("kart-out", {});
    expect(played()).toEqual(["rev", "putter"]);
  });

  it("rolls with a sound of its own, higher and louder the faster it goes, and is quiet while it lies still", () => {
    expect(rolling(0)).toBeNull();
    const slow = rolling(3)!;
    const fast = rolling(BALL.top)!;
    for (const hum of [slow, fast]) expect(hum.id).toBe("engine-ball");
    expect(fast.rate).toBeGreaterThan(slow.rate);
    expect(fast.volume).toBeGreaterThan(slow.volume);
    expect(fast.volume).toBeLessThanOrEqual(1);
    // Backwards sounds the same.
    expect(ballRoll(-3)).toEqual(ballRoll(3));
    expect(ballRoll(rollSpeed({ ...standingBall(FAIR_GROUND, { x: 0, z: 60, yaw: 0 }) }))).toBeNull();
  });

  it("is told of only every so often as it speeds up, and grows by small steps", () => {
    const steps: number[] = [];
    let last: ReturnType<typeof ballRoll> = null;
    for (let speed = 0; speed <= BALL.top; speed += 0.02) {
      const now = ballRoll(speed);
      if (last && now && (now.rate !== last.rate || now.volume !== last.volume)) steps.push(now.volume - last.volume);
      last = now;
    }
    expect(steps.length).toBeLessThan(80);
    for (const step of steps) expect(step).toBeLessThan(0.11);
    // It comes in softly: there is no jump from nothing to a roar.
    const first = ballRoll(0.6) ?? ballRoll(1);
    expect(first!.volume).toBeLessThan(0.3);
  });

  it("bumps softly, as the kart does", () => {
    gameEvents.emit("kart-event", { type: "bump", x: 0, z: 0, speed: 4 });
    expect(played()).toEqual(["bonk"]);
    expect(play.mock.lastCall![1]!.volume).toBeLessThanOrEqual(1);
  });
});

describe("the two rides", () => {
  const told = (id: "helter" | "carousel", part: Parameters<typeof rideSounds>[0]["part"], wait = 0) => {
    play.mockClear();
    gameEvents.emit("fair-ride", { id, part });
    if (wait) vi.advanceTimersByTime(wait * 1000);
    return played();
  };

  it("take him up the tower click by click, each a little higher, for just as long as the basket goes up", () => {
    const up = HELTER_TIMES.out - HELTER_TIMES.up;
    const clicks = told("helter", "up", up);
    expect(clicks.length).toBeGreaterThan(4);
    expect(new Set(clicks)).toEqual(new Set(["ratchet"]));
    expect(climbs(play.mock.calls.map(([, options]) => options!.rate!))).toBe(true);
    vi.advanceTimersByTime(20_000);
    expect(played()).toHaveLength(clicks.length);
  });

  it("whistle him down the slide, and swish at every bend until he is off it", () => {
    const heard = told("helter", "slide", HELTER_TIMES.off - HELTER_TIMES.slide);
    expect(heard[0]).toBe("slide");
    expect(heard.filter((sound) => sound === "swish").length).toBeGreaterThan(1);
    vi.advanceTimersByTime(20_000);
    expect(played()).toHaveLength(heard.length);
  });

  it("set off to the little organ on the carousel", () => {
    expect(told("carousel", "round")).toEqual(["organ"]);
  });

  it("hop with the sound of Milo's own hop, wherever he hops", () => {
    for (const [id, part] of [["helter", "out"], ["helter", "off"], ["carousel", "on"], ["carousel", "down"]] as const) expect(told(id, part), `${id} ${part}`).toEqual(["jump"]);
    // Into the basket he hops only once he has walked in at the door.
    const walk = fairRideTimeOfHop();
    expect(told("helter", "in")).toEqual([]);
    vi.advanceTimersByTime(walk * 1000 - 100);
    expect(played()).toEqual([]);
    vi.advanceTimersByTime(200);
    expect(played()).toEqual(["jump"]);
  });

  /** When his feet leave the ground on the way into the basket, by the ride itself. */
  function fairRideTimeOfHop(): number {
    const ride = { id: "helter", since: 0, from: { x: -37, y: 0, z: -28, yaw: 0 }, seat: 0, turned: 0, round: 0, told: "in" } as const;
    for (let t = 0; t < fairRideTime(ride); t += 0.02) if (fairRideAt(ride, t).feet === "air") return t;
    throw new Error("he never hops");
  }

  it("leave nothing behind to be heard once he has got off in the middle", () => {
    told("helter", "up", 1);
    expect(told("helter", "off")).toEqual(["jump"]);
    vi.advanceTimersByTime(20_000);
    expect(played()).toEqual(["jump"]);
    told("helter", "slide", 1);
    expect(told("helter", "off", 20)).toEqual(["jump"]);
  });

  it("wait while the game is paused, as the picture does", () => {
    told("helter", "up", 1);
    const before = played().length;
    useGameStore.setState({ phase: "paused" });
    vi.advanceTimersByTime(10_000);
    expect(played()).toHaveLength(before);
    useGameStore.setState({ phase: "playing" });
    vi.advanceTimersByTime(10_000);
    expect(played().length).toBeGreaterThan(before);
  });
});

describe("the fair's six games", () => {
  it("ring before a friend asks something", () => {
    expect(sounds("coasting", { type: "ask", round: 1, first: true, hills: [2, 4, 6] })).toEqual(["callout"]);
    expect(sounds("putting", { type: "ask", round: 1, first: true, spin: 0 })).toEqual(["callout"]);
    expect(sounds("tossing", { type: "ask", round: 1, first: true, total: 9, again: false })).toEqual(["callout"]);
    expect(sounds("wheeling", { type: "ask", round: 1, first: true, kind: "bring", who: "posy" } as EventOf<"wheeling">)).toEqual(["callout"]);
    expect(sounds("tiling", { type: "ask", round: 1, first: true, floor: "mushroom", again: false })).toEqual(["callout"]);
    expect(sounds("tiling", { type: "question", choices: [9, 10, 11] })).toEqual(["callout"]);
    expect(sounds("marbling", { type: "fork", tried: null })).toEqual(["callout"]);
  });

  it("chime when it is right, and make the same gentle sound as ever when it is something else", () => {
    const right: SfxId[][] = [
      sounds("coasting", { type: "right", right: 1, need: 2 }),
      // The ball rattles round its cup first.
      sounds("putting", { type: "right", right: 1, need: 3 }, 0.5),
      sounds("tossing", { type: "right", pegs: [5, 2], total: 7, right: 1, need: 3 }),
      sounds("wheeling", { type: "right", who: "posy", right: 1, need: 3 }),
      sounds("tiling", { type: "covered" }),
      sounds("tiling", { type: "right", squares: 12, right: 1, need: 3 }),
      sounds("marbling", { type: "way", way: "short", quicker: "run" }),
    ];
    for (const heard of right) {
      expect(heard).toContain("correct");
      expect(heard).not.toContain("tryagain");
    }
    const other: SfxId[][] = [
      sounds("coasting", { type: "short", hill: 2, height: 6, reach: 5 }),
      sounds("coasting", { type: "spare", start: 9 }),
      sounds("putting", { type: "short", by: 2 }),
      sounds("putting", { type: "past", by: 1 }),
      sounds("putting", { type: "wide", turn: "left" }),
      sounds("putting", { type: "bump", turn: "left" }),
      sounds("putting", { type: "along", go: "nearer" }),
      sounds("putting", { type: "side", came: "left", turn: "right", quarters: 1 }),
      sounds("tossing", { type: "over", sum: 12, by: 2 }),
      sounds("tossing", { type: "short", sum: 8, by: 2 }),
      sounds("tossing", { type: "count", hoops: 2 }),
      sounds("tossing", { type: "same", pegs: [5, 2] }),
      sounds("wheeling", { type: "other", who: "posy", spot: "top" }),
      sounds("tiling", { type: "other", answer: 9, right: "more" }),
      sounds("tiling", { type: "stuck" }),
    ];
    for (const heard of other) expect(heard).toEqual(["tryagain"]);
  });

  it("play a flourish on the little organ when a game is finished, and make no sound for a light or a word said again", () => {
    for (const id of FUNFAIR_GAMES) {
      const finish = id === "marbling" ? { type: "finish", placing: 2, racers: 8 } : { type: "finish" };
      expect(sounds(id, finish as never, 5), id).toEqual(["organ"]);
      expect(sounds(id, (id === "marbling" ? { type: "done", placing: 2, passed: true } : { type: "done" }) as never, 5), id).toEqual([]);
    }
    for (const id of FUNFAIR_GAMES.filter((other) => other !== "marbling")) {
      expect(sounds(id, { type: "glow" } as never, 5), id).toEqual([]);
      expect(sounds(id, { type: "remind" } as never, 5), id).toEqual([]);
    }
  });

  it("answer every press with one sound, and a press that can do nothing with a soft one", () => {
    const moves: [string, SfxId[]][] = [
      ["lift", sounds("coasting", { type: "lift", height: 4, at: 2 })],
      ["swap", sounds("coasting", { type: "swap", height: 4, at: 3 })],
      ["drop", sounds("coasting", { type: "drop", height: 4, at: 3 })],
      ["start", sounds("coasting", { type: "start", start: 7 })],
      ["send", sounds("coasting", { type: "send" })],
      ["off", sounds("coasting", { type: "off" })],
      ["aim", sounds("putting", { type: "aim", lamp: 3 })],
      ["turn", sounds("putting", { type: "turn", side: "left" })],
      ["strength", sounds("putting", { type: "strength", strength: 3 })],
      ["putt", sounds("putting", { type: "putt" })],
      ["throw", sounds("tossing", { type: "throw", peg: 5 })],
      ["take", sounds("tossing", { type: "take", peg: 5, sum: 3 })],
      ["hold", sounds("tiling", { type: "hold", kind: "two" })],
      ["tile", sounds("tiling", { type: "turn", kind: "two" })],
      ["lay", sounds("tiling", { type: "lay", kind: "two", left: 3 })],
      ["lift a tile", sounds("tiling", { type: "lift", kind: "two" })],
    ];
    for (const [what, heard] of moves) expect(heard, what).toHaveLength(1);
    for (const heard of moves.map(([, sound]) => sound[0])) expect(["correct", "tryagain", "boop"]).not.toContain(heard);
    const nudges = [
      ...(["end", "top", "bottom"] as const).map((why) => sounds("coasting", { type: "nudge", why })),
      ...(["end", "soft", "hard"] as const).map((why) => sounds("putting", { type: "nudge", why })),
      ...(["over", "there", "three", "empty"] as const).map((why) => sounds("tossing", { type: "nudge", why })),
      ...(["end", "last", "edge", "room", "turn"] as const).map((why) => sounds("tiling", { type: "nudge", why })),
    ];
    for (const heard of nudges) expect(heard).toEqual(["boop"]);
  });

  it("sound lower for a taller hill, a bigger peg and a softer push, and rise with the start of the coaster", () => {
    const heights = [1, 2, 3, 4, 5, 6, 7];
    for (const type of ["lift", "drop"] as const) {
      const first = sounds("coasting", { type, height: 1, at: 1 })[0];
      expect(climbs(heights.map((height) => -pitch("coasting", { type, height, at: 1 }, first))), type).toBe(true);
    }
    expect(climbs([5, 6, 7, 8, 9, 10].map((start) => pitch("coasting", { type: "start", start }, "ratchet")))).toBe(true);
    expect(climbs(PEGS.map((peg) => -pitch("tossing", { type: "land", peg, sum: peg, left: 4 }, "hoopla")))).toBe(true);
    expect(climbs([1, 2, 3, 4, 5, 6, 7].map((strength) => pitch("putting", { type: "strength", strength }, "tock")))).toBe(true);
  });

  it("ring for every hill the car gets over, higher from one to the next", () => {
    expect(climbs([1, 2, 3, 4, 5].map((hill) => pitch("coasting", { type: "over", hill, of: 5 }, "chime")))).toBe(true);
  });

  it("clonk once for every quarter the big wheel turns, just as it gets there, higher from one to the next", () => {
    for (const quarters of [1, 2, 3, 4] as const) {
      expect(sounds("wheeling", { type: "turn", quarters, way: 1 }).filter((sound) => sound === "quarter")).toEqual([]);
      const at: number[] = [];
      for (let t = 0; t < 12; t += 0.05) {
        vi.advanceTimersByTime(50);
        while (at.length < played().filter((sound) => sound === "quarter").length) at.push(t);
      }
      expect(at, `${quarters}`).toHaveLength(quarters);
      expect(climbs(play.mock.calls.filter(([sound]) => sound === "quarter").map(([, options]) => options?.rate ?? 1))).toBe(true);
      // By the wheel itself: it is a quarter further round at every one of them.
      const wheel = { quarters: 0, turning: { since: 0, turn: { quarters, way: 1 as const }, stage: "go" as const } };
      at.forEach((t, i) => expect(Math.abs(wheelTurn({ ...wheel, played: t }) - (i + 1)), `${i + 1} of ${quarters}`).toBeLessThan(0.12));
      expect(at[quarters - 1]).toBeLessThan(turnTime(quarters) + 0.06);
    }
    // On the way back after another answer nothing is counted, and nothing is said to be wrong.
    expect(sounds("wheeling", { type: "back" }, 5)).toEqual(["creak"]);
  });

  it("race as the other races do: two soft beeps and a higher one, bells for a lap and the big bell for the last", () => {
    expect(sounds("marbling", { type: "ready" })).toEqual(["boop"]);
    expect(sounds("marbling", { type: "steady" })).toEqual(["boop"]);
    expect(pitch("marbling", { type: "go", laps: 2 }, "boop")).toBe(2);
    expect(sounds("marbling", { type: "lap", lap: 2, last: false })).toEqual(["lap"]);
    expect(sounds("marbling", { type: "lap", lap: 3, last: true })).toEqual(["ding"]);
    expect(sounds("marbling", { type: "fewer", laps: 2 })).toEqual(["ding"]);
    // Two balls touch: softly, and louder the harder.
    const nudge = (speed: number) => {
      expect(sounds("marbling", { type: "nudge", who: "posy", speed })).toEqual(["bonk"]);
      return play.mock.lastCall![1]!.volume!;
    };
    expect(nudge(8)).toBeGreaterThan(nudge(1));
    expect(sounds("marbling", { type: "kart", event: { type: "bump", x: 0, z: 0, speed: 3 } })).toEqual(["bonk"]);
    // Only a place gained that is told of is heard, and nobody's coming home, nor a child who is helped on.
    expect(sounds("marbling", { type: "place", place: 2, was: 3 })).toHaveLength(1);
    for (const event of [{ type: "place", place: 3, was: 2 }, { type: "place", place: 6, was: 7 }, { type: "home", who: "posy", placing: 1 }, { type: "still" }, { type: "waiting" }, { type: "way", way: "run", quicker: null }] as const) expect(sounds("marbling", event), event.type).toEqual([]);
  });

  it("have every sound they use", () => {
    for (const id of ["organ", "ratchet", "trundle", "putt", "holed", "hoopla", "quarter", "inflate", "ballin", "ballout"] as SfxId[]) expect(SFX_IDS).toContain(id);
    expect(new Set(SFX_IDS).size).toBe(SFX_IDS.length);
  });
});

describe("whose turn it is to talk at the fair", () => {
  const answers = (event: ActivityEvent) => answersFairCall(event as Parameters<typeof answersFairCall>[0]);
  const settles = (event: ActivityEvent) => settlesFairCall(event as Parameters<typeof settlesFairCall>[0]);

  it("the right answer ends the question it answers, and what the game is about: praise that waited for either would never be heard", () => {
    const lines = heard("tossing", [
      [0, { type: "ask", round: 1, first: false, total: 8, again: false }],
      [0.5, { type: "right", pegs: [5, 3], total: 8, right: 1, need: 3 }],
      [2.5, { type: "ask", round: 1, first: false, total: 13, again: false }],
    ]);
    expect(lines).toHaveLength(3);
    expect(lines[1].at).toBeLessThan(550);
    expect(lines[1].line).toMatch(/Just right/);
    // Any other try leaves it to be heard, and is told of after it.
    const over = heard("tossing", [
      [0, { type: "ask", round: 1, first: false, total: 8, again: false }],
      [0.5, { type: "over", sum: 10, by: 2 }],
    ]);
    expect(over).toHaveLength(2);
    expect(over[1].at).toBeGreaterThanOrEqual(sayingTime(over[0].line));
  });

  it("a question is old news once it is answered right, and still to be heard after any other try", () => {
    const right: ActivityEvent = { game: "tossing", event: { type: "right", pegs: [5, 2], total: 7, right: 1, need: 3 } };
    const over: ActivityEvent = { game: "tossing", event: { type: "over", sum: 9, by: 2 } };
    const land: ActivityEvent = { game: "tossing", event: { type: "land", peg: 5, sum: 5, left: 2 } };
    const covered: ActivityEvent = { game: "tiling", event: { type: "covered" } };
    const stuck: ActivityEvent = { game: "tiling", event: { type: "stuck" } };
    const way: ActivityEvent = { game: "marbling", event: { type: "way", way: "short", quicker: "run" } };
    expect([right, over, land, covered, stuck, way].map(answers)).toEqual([true, true, false, true, true, true]);
    expect([right, over, land, covered, stuck, way].map(settles)).toEqual([true, false, false, true, false, true]);
  });

  /** Says these one after the other, with a game as it stands at its start, and gives back what is heard, with nobody waited for longer than it takes. */
  function heard(id: FairGame, events: readonly [at: number, event: EventOf<FairGame>][]): { line: string; at: number }[] {
    const lines: { line: string; at: number }[] = [];
    game().startMinigame(id);
    vi.advanceTimersByTime(20_000);
    const from = Date.now();
    speak.mockImplementation((line: string) => void lines.push({ line, at: Date.now() - from }));
    for (const [at, event] of events) {
      vi.advanceTimersByTime(at * 1000 - (Date.now() - from));
      gameEvents.emit("activity-event", { game: id, event } as ActivityEvent);
    }
    vi.advanceTimersByTime(20_000);
    return lines;
  }

  it("the choice at the fork takes over from a quick word at once, and no quick word cuts it off", () => {
    const lines = heard("marbling", [
      [0, { type: "place", place: 2, was: 3 }],
      [0.4, { type: "fork", tried: null }],
      [1, { type: "quick" }],
    ]);
    expect(lines).toHaveLength(3);
    expect(lines[1].at).toBeLessThan(450);
    expect(lines[1].line).toMatch(/left/);
    expect(lines[2].at).toBeGreaterThanOrEqual(400 + sayingTime(lines[1].line));
  });

  it("says which ways there are before even a quick ball is at the fork", () => {
    for (const tried of [null, "run", "short"] as const) {
      const words = activityWords({ game: "marbling", event: { type: "fork", tried } }, game().activity?.game ?? ({ id: "marbling" } as never))!;
      const first = words.line.split(/(?<=[.!?])\s/)[0];
      expect(sayingTime(first), first).toBeLessThan((MARBLES.forkAhead / 13) * 1000);
    }
  });

  it("Nina's first words only repeat what her game is about, so they are left out where that has just been told in full", () => {
    const lines: string[] = [];
    speak.mockImplementation((line: string) => void lines.push(line));
    const begun = (instruction: string, first: boolean) => {
      vi.advanceTimersByTime(20_000);
      lines.length = 0;
      gameEvents.emit("minigame-started", { id: "tiling", round: 1, instruction });
      gameEvents.emit("activity-event", { game: "tiling", event: { type: "ask", round: 1, first, floor: "mushroom", again: false } });
      vi.advanceTimersByTime(20_000);
      return [...lines];
    };
    game().startMinigame("tiling");
    const { instruction } = MINIGAMES.tiling;
    expect(begun(instruction, true)).toEqual([instruction]);
    // A round that begins with no more than its number has them, and so has every floor after the first.
    expect(begun("Round 2!", true)).toEqual(["Round 2!", "Cover the whole mushroom with these tiles!"]);
    expect(begun(instruction, false)).toEqual([instruction, "Now cover the whole mushroom!"]);
  });
});

/** Whole rounds, played through the store with the voice's own clock going along. */
describe("the fair's games with everything read aloud", () => {
  const FRAME = 1 / 30;
  const aloud = vi.spyOn(voice, "aloud", "get");
  /** What a child does: the right thing almost at once, the right thing after some thought, the right thing after some that are not, or nothing until the light has come on. */
  type Child = "knows" | "thinks" | "tries" | "waits";

  interface Said {
    line: string;
    from: number;
    /** When it is over, or was cut off. */
    until: number;
    full: boolean;
  }
  interface Told {
    lines: Said[];
    /** Everything that happened, with the words that belong to it. */
    events: { type: string; at: number; line: string | null; answer: boolean; settles: boolean; tone: string | null }[];
    moves: number[];
  }

  /** Every test has its own boards, and the same ones whenever it is run. */
  let boards = 0;
  beforeEach(() => {
    aloud.mockReturnValue(true);
    vi.spyOn(Math, "random").mockImplementation(createRng(++boards));
  });
  afterEach(() => vi.mocked(Math.random).mockRestore());

  /** A child who steers along the middle of the run, by one way and then the other. */
  function steer(): KartInput {
    const { game: now } = game().activity!;
    if (now.id !== "marbling" || now.state.phase === "ready") return { steer: 0, throttle: 1, brake: 0 };
    const { ball, far } = now.state.milo;
    const way = now.state.round > 1 && marbleLap(now.state, MARBLE_COURSE) % 2 === 0 ? "short" : "run";
    const to = MARBLE_COURSE.pose(way, far + 4 + rollSpeed(ball) * 0.5);
    const off = wrapYaw(Math.atan2(to.x - ball.x, to.z - ball.z) - ball.yaw);
    return { steer: Math.max(-1, Math.min(1, -off * 2.2)), throttle: 1, brake: 0 };
  }

  function rounds(id: FairGame, many: number, child: Child): Told {
    const told: Told = { lines: [], events: [], moves: [] };
    gameEvents.on("activity-event", (activity) => {
      if (activity.game !== id) return;
      const words = activityWords(activity, game().activity!.game);
      told.events.push({ type: activity.event.type, at: Date.now(), line: words?.say ?? words?.line ?? null, tone: words?.tone ?? null, answer: answersFairCall(activity as never), settles: settlesFairCall(activity as never) });
    });
    speak.mockImplementation((line: string) => {
      const last = told.lines[told.lines.length - 1];
      if (last && last.until > Date.now()) Object.assign(last, { until: Date.now(), full: false });
      told.lines.push({ line, from: Date.now(), until: Date.now() + sayingTime(line), full: true });
    });
    runtime.time = 0;
    game().startMinigame(id);
    let quiet = 0;
    let tries = 0;
    let left = many;
    // Three stages of many small tiles, five seconds a tile, take longest: a good ten minutes.
    for (let t = 0; t < 1500 && left > 0; t += FRAME) {
      vi.advanceTimersByTime(FRAME * 1000);
      runtime.time += FRAME;
      game().tickActivity(runtime.time, { ...(id === "marbling" ? steer() : { steer: 0, throttle: 0, brake: 0 }), milo: { x: 0, z: 0 } });
      const session = game().activity!;
      if (session.status !== "playing") {
        left--;
        vi.advanceTimersByTime(20_000);
        if (left > 0) game().nextActivity();
        continue;
      }
      const state = session.game.state as { lit?: boolean; phase: string };
      const move = roundWon(session.game) || state.phase !== "play" ? null : fairMove(session.game);
      if (!move) {
        quiet = 0;
        continue;
      }
      quiet += FRAME;
      if (quiet < { knows: 1.6, thinks: 5, tries: 1.1, waits: 1.6 }[child] || (child === "waits" && !state.lit && quiet < 40)) continue;
      quiet = 0;
      told.moves.push(Date.now());
      const wrong = child === "tries" && ++tries % 4 === 0;
      if (wrong && id !== "tiling") {
        if (id === "tossing" || id === "wheeling") game().tapActivity(tries % 3);
        else game().pressActivity("go");
      } else if ("press" in move) game().pressActivity(move.press);
      else game().tapActivity(move.tap);
    }
    expect(left, `${id} ${child}`).toBe(0);
    return told;
  }

  const standing = FUNFAIR_GAMES.filter((id) => id !== "marbling");

  it.each(standing.flatMap((id) => (["knows", "thinks", "tries", "waits"] as const).map((child) => [id, child] as const)))("%s: every question is heard to its end, or is answered before it is over, for a child who %s", (id, child) => {
    const told = rounds(id, 3, child);
    const asks = told.events.filter(({ type }) => type === "ask" || type === "question");
    expect(asks.length).toBeGreaterThanOrEqual(6);
    for (const ask of asks) {
      const answered = told.events.find(({ settles, at }) => settles && at >= ask.at)?.at ?? Infinity;
      const said = told.lines.find(({ line, from }) => line === ask.line && from >= ask.at - 1);
      // Nina's very first words are left out: her game's own have just said the same.
      if (id === "tiling" && ask === asks[0]) continue;
      if (said && said.full && said.from < answered) {
        // And not long after it was asked: only what was being said is waited for.
        expect(said.from - ask.at, ask.line!).toBeLessThan(7000);
        continue;
      }
      expect(answered - ask.at, `${ask.line} was never heard`).toBeLessThan(9000);
    }
  }, 60000);

  it.each(standing.map((id) => [id]))("%s: what came of a try is heard to its end, and cut off by nothing but what came of the next", (id) => {
    const told = rounds(id, 3, "tries");
    const outcomes = told.events.filter(({ answer, line }) => answer && line);
    expect(outcomes.length).toBeGreaterThan(5);
    // It is said as soon as whoever is talking has finished. Only a child who is through with the next try before that hears no more of the last.
    const unheard = outcomes.filter(({ line, at }) => !told.lines.some((one) => one.line === line && one.full && one.from >= at - 1 && one.from < at + 6000));
    expect(unheard.length, `${unheard.map(({ line }) => line).join(" / ")} of ${outcomes.length}`).toBeLessThanOrEqual(Math.ceil(outcomes.length * 0.1));
    // And what was right is praised before the next thing is asked, two seconds later, though the question was still being read: at once, or when what was said of the last try is over.
    const right = told.events.filter(({ type }) => type === "right");
    expect(right.length).toBeGreaterThan(5);
    const unpraised = right.filter(({ line, at }) => !told.lines.some((one) => one.line === line && one.full && one.from >= at - 1 && one.from < at + 2000));
    expect(unpraised.map(({ line }) => line)).toEqual([]);
  }, 60000);

  it.each(standing.map((id) => [id]))("%s: a child who does nothing is told what to do after a quiet while, and again, and never left in silence", (id) => {
    const told = rounds(id, 1, "waits");
    const words = told.lines.filter(({ full }) => full);
    // From one thing said to the next no quiet is longer than a reminder takes to come, unless the child is at it or something is on the move.
    for (let i = 1; i < words.length; i++) {
      const [from, to] = [words[i - 1].until, words[i].from];
      if (told.moves.some((at) => at > from - 3000 && at < to + 100)) continue;
      expect(to - from, `between "${words[i - 1].line}" and "${words[i].line}"`).toBeLessThan(14_000);
    }
    const reminders = told.events.filter(({ type }) => type === "remind");
    expect(reminders.length).toBeGreaterThan(0);
    for (const { line, at } of reminders) expect(told.lines.some((one) => one.line === line && Math.abs(one.from - at) < 4000), line!).toBe(true);
  }, 60000);

  it.each([1, 2, 3])("the race, round %i: the fork's choice is heard at once and in full, and so is which way was quicker", (round) => {
    useProgressStore.setState((state) => ({ progress: Array.from({ length: round - 1 }, (_, i) => i + 1).reduce((progress, won) => completePuzzleRound(progress, "marbling", won), state.progress) }));
    const told = rounds("marbling", 1, "knows");
    const forks = told.events.filter(({ type }) => type === "fork");
    expect(forks).toHaveLength(round === 1 ? 0 : 2);
    for (const { line, at } of forks) {
      const said = told.lines.find((one) => one.line === line && one.from >= at - 1);
      expect(said, line!).toBeDefined();
      expect(said!.from - at).toBeLessThan(100);
      expect(said!.full, line!).toBe(true);
    }
    for (const { line, at } of told.events.filter(({ type, line: words }) => type === "way" && words)) {
      const said = told.lines.find((one) => one.line === line && one.from >= at - 1);
      expect(said?.full, line!).toBe(true);
      expect(said!.from - at).toBeLessThan(3000);
    }
    // The game's own words are told to their end: ready, steady and go only beep under them.
    expect(told.lines[0]).toMatchObject({ line: MINIGAMES.marbling.instruction, full: true });
  }, 60000);

  it("the last words of a round are said, and then its end, in every game", () => {
    for (const id of FUNFAIR_GAMES) {
      const told = rounds(id, 1, "thinks");
      const finish = told.events.find(({ type }) => type === "finish")!;
      const cheer = told.lines.findIndex(({ line }) => line === finish.line);
      expect(told.lines[cheer]?.full, `${id}: ${finish.line}`).toBe(true);
      expect(told.lines.slice(cheer + 1).length, id).toBeGreaterThan(0);
      game().leaveActivity();
      vi.advanceTimersByTime(1000);
      gameEvents.clear();
      disconnect();
      disconnect = connectAudio();
    }
  }, 120000);
});

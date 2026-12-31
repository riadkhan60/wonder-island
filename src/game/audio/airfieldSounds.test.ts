import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRng } from "@/game/core/rng";
import { activityWords } from "@/game/logic/actionWords";
import type { ActivityEvent } from "@/game/logic/activities";
import { roundWon } from "@/game/logic/activities";
import { AIRFIELD_SKY, planeAtHome } from "@/game/logic/airfieldSite";
import { RING_CALLS } from "@/game/logic/airfieldWords";
import { LOADING } from "@/game/logic/levelLoad";
import { MINIGAMES } from "@/game/logic/minigames";
import { PLANE, stepPlane, type Plane, type PlaneEvent, type PlaneInput } from "@/game/logic/plane";
import { completePuzzleRound, createProgress } from "@/game/logic/progression";
import type { RingWay } from "@/game/logic/ringRace";
import { SKY_FIGURES, type SkyFigureId } from "@/game/logic/skyDrawing";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { AIRFIELD_GAMES, type LittleKind, type NpcId, type Species } from "@/game/world/types";
import { ALL_WORLDS } from "@/game/world/worlds";
import { ace, airfieldMove, airfieldOther, halting, keys, steady, wobbly, type Pilot } from "@/test/airfieldGames";
import { answersAirfieldCall, planeHum, settlesAirfieldCall } from "./airfieldSounds";
import { audio, SFX_IDS, SOUND_NAMES, type SfxId } from "./audio";
import { connectAudio, sayingTime } from "./director";
import { soundFile } from "./soundFiles";
import { voice } from "./voice";

let disconnect: () => void;
const play = vi.spyOn(audio, "play").mockImplementation(() => {});
const setMusic = vi.spyOn(audio, "setMusic").mockImplementation(() => {});
const setEngine = vi.spyOn(audio, "setEngine").mockImplementation(() => {});
const speak = vi.spyOn(voice, "speak").mockImplementation(() => {});
const played = () => play.mock.calls.map(([id]) => id);
const game = () => useGameStore.getState();
const hum = () => setEngine.mock.lastCall?.[0] ?? null;

type AirGame = (typeof AIRFIELD_GAMES)[number];
type EventOf<G extends AirGame> = Extract<ActivityEvent, { game: G }>["event"];
type Volume = { volume?: number; rate?: number };

/** What one thing that happens in one of the airfield's games sounds like, at once and in the seconds after it. */
function sounds<G extends AirGame>(id: G, event: EventOf<G>, wait = 0): SfxId[] {
  play.mockClear();
  gameEvents.emit("activity-event", { game: id, event } as ActivityEvent);
  if (wait) vi.advanceTimersByTime(wait * 1000);
  return played();
}
/** How the one sound of that name is played in it: how fast, where 1 is as it was made and more is higher, and how loud. */
function how<G extends AirGame>(id: G, event: EventOf<G>, which: SfxId, wait = 0): Required<Volume> {
  sounds(id, event, wait);
  const calls = play.mock.calls.filter(([sound]) => sound === which);
  expect(calls, which).toHaveLength(1);
  return { rate: calls[0][1]?.rate ?? 1, volume: calls[0][1]?.volume ?? 1 };
}
/** What Buttercup does between the games. */
function heardOf(event: PlaneEvent, wait = 0): SfxId[] {
  play.mockClear();
  gameEvents.emit("plane-event", event);
  if (wait) vi.advanceTimersByTime(wait * 1000);
  return played();
}
const climbs = (rates: readonly number[]) => rates.every((rate, i) => i === 0 || rate > rates[i - 1]);
const sitsIn = (plane: Partial<Plane>) => useGameStore.setState({ drive: { mode: "driving", kart: { ...planeAtHome(), ...plane } } as never });

beforeEach(() => {
  vi.useFakeTimers();
  useProgressStore.setState({ progress: createProgress(), world: "airfield" });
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

describe("the sounds of Skylark Airfield", () => {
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
    const friends = { sugarglider: "chirrup", goose: "ahonk", macaw: "ara", stork: "clatter", quokka: "skippity", yak: "hrumm", rhino: "snorfle" } as const;
    for (const [species, own] of Object.entries(friends)) expect([...voices].filter(([, sound]) => sound === own).map(([who]) => who), own).toEqual([species]);
  });

  it("squeak for a little glider in a voice of its own: high, for one so light, and still a peep", () => {
    const rate = (kind: LittleKind) => {
      play.mockClear();
      gameEvents.emit("little-one-found", { id: "x", name: "Puff", kind, count: 1, total: 5 });
      expect(played()).toEqual(["peep"]);
      return play.mock.lastCall![1]?.rate ?? 1;
    };
    const glider = rate("glider");
    const kinds = new Set(ALL_WORLDS.map(({ mission }) => mission.kind));
    kinds.delete("glider");
    expect(kinds.size).toBeGreaterThan(15);
    for (const kind of kinds) expect(Math.abs(rate(kind) - glider), kind).toBeGreaterThan(0.03);
    expect(glider).toBeGreaterThan(1.3);
    expect(glider).toBeLessThan(1.6);
  });

  it("have a tune of their own, from the moment the balloon lands", () => {
    disconnect();
    useProgressStore.setState({ world: "meadow" });
    disconnect = connectAudio();
    useProgressStore.getState().travel("airfield");
    expect(setMusic.mock.lastCall).toEqual(["music-airfield"]);
    expect(SOUND_NAMES).toContain("music-airfield");
  });

  it("whirr as a pinwheel is set spinning", () => {
    gameEvents.emit("job-done", { id: "x", kind: "spin", count: 2, total: 6 });
    expect(played()).toEqual(["pinwheel"]);
  });
});

describe("Buttercup", () => {
  it("starts up as he climbs in and whirrs to a stop as he climbs out, and only here", () => {
    gameEvents.emit("kart-in", {});
    gameEvents.emit("kart-out", {});
    expect(played()).toEqual(["propUp", "propDown"]);
    play.mockClear();
    useProgressStore.setState({ world: "canyon" });
    gameEvents.emit("kart-in", {});
    gameEvents.emit("kart-out", {});
    expect(played()).toEqual(["rev", "putter"]);
  });

  it("hums for as long as he sits in her, with a hum of her own: higher and louder the faster she goes", () => {
    expect(SOUND_NAMES).toContain("engine-plane");
    expect(hum()).toBeNull();
    sitsIn({ speed: 0 });
    const still = hum()!;
    sitsIn({ speed: PLANE.fly });
    const slow = hum()!;
    sitsIn({ speed: PLANE.cruise, airborne: true });
    const fast = hum()!;
    for (const now of [still, slow, fast]) expect(now.id).toBe("engine-plane");
    expect(climbs([still.rate, slow.rate, fast.rate])).toBe(true);
    expect(climbs([still.volume, slow.volume, fast.volume])).toBe(true);
    expect(fast.volume).toBeLessThanOrEqual(1);
    // Standing on the apron she only purrs, and backwards she sounds as forwards.
    expect(still.volume).toBeLessThan(0.5);
    expect(planeHum({ ...planeAtHome(), speed: -3 })).toEqual(planeHum({ ...planeAtHome(), speed: 3 }));
    // Once he is out she is not heard.
    useGameStore.setState({ drive: { mode: "parked", kart: planeAtHome() } as never });
    expect(hum()).toBeNull();
  });

  it("hums a little higher as she climbs and a little lower as she sinks", () => {
    const at = (lift: number) => planeHum({ speed: PLANE.cruise, lift });
    expect(climbs([at(-PLANE.down).rate, at(0).rate, at(PLANE.up).rate])).toBe(true);
    // Only by a tone or so: it is the same plane.
    expect(at(PLANE.up).rate / at(-PLANE.down).rate).toBeLessThan(1.35);
    expect(at(-PLANE.down).volume).toBeLessThan(at(0).volume);
    expect(at(PLANE.up).volume).toBe(at(0).volume);
  });

  it("hums higher for as long as a gold ring pushes her on, but no louder", () => {
    const cruising = { speed: PLANE.cruise, lift: 0 };
    const pushed = planeHum({ ...cruising, speed: PLANE.cruise * PLANE.pushed });
    expect(pushed.rate).toBeGreaterThan(planeHum(cruising).rate + 0.05);
    expect(pushed.volume).toBe(planeHum(cruising).volume);
    // However fast she is ever told to be, she does not whine.
    expect(planeHum({ ...cruising, speed: 60, lift: 60 }).rate).toBeLessThan(1.5);
  });

  it("is told of only every so often as she rolls, takes off, climbs and comes down again, and never with a jolt", () => {
    let plane = planeAtHome();
    let last = planeHum(plane);
    let told = 0;
    const jolts: string[] = [];
    for (let t = 0; t < 40; t += 1 / 60) {
      const input: PlaneInput = { steer: t > 12 && t < 30 ? 0.6 : 0, throttle: t < 14 ? 1 : 0, brake: t > 24 ? 1 : 0 };
      plane = stepPlane(plane, input, 1 / 60, AIRFIELD_SKY).plane;
      const now = planeHum(plane);
      if (now.rate === last.rate && now.volume === last.volume) continue;
      told++;
      if (Math.abs(now.rate - last.rate) > 0.05 || Math.abs(now.volume - last.volume) > 0.11) jolts.push(`${t.toFixed(2)}: ${last.rate}/${last.volume} to ${now.rate}/${now.volume}`);
      last = now;
    }
    expect(jolts).toEqual([]);
    expect(told).toBeGreaterThan(15);
    expect(told).toBeLessThan(160);
  });

  it("is heard in the four games that are flown in her, and in neither of the two on the ground", () => {
    const heard: Partial<Record<AirGame, string | null>> = {};
    for (const id of AIRFIELD_GAMES) {
      runtime.time = 0;
      game().startMinigame(id);
      for (let t = 0; t < 5; t += 1 / 30) game().tickActivity((runtime.time += 1 / 30), { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 } });
      heard[id] = hum()?.id ?? null;
      game().leaveActivity();
      useGameStore.setState({ activity: null, drive: null });
    }
    const plane = "engine-plane";
    expect(heard).toEqual({ zooming: plane, drawing: plane, posting: plane, spotting: plane, landing: null, balancing: null });
  });

  it("takes off with a rush of air, touches down on her wheels, and splashes where there is water", () => {
    sitsIn({ speed: PLANE.fly });
    expect(heardOf({ type: "takeoff", x: 0, z: 0 })).toEqual(["takeoff"]);
    expect(heardOf({ type: "land", x: 0, z: 0, water: false })).toEqual(["touchdown"]);
    expect(heardOf({ type: "land", x: 0, z: 0, water: true })).toEqual(["splash"]);
  });

  it("whistles up, over and down for just as long as a loop takes", () => {
    sitsIn({ speed: PLANE.cruise, airborne: true });
    expect(heardOf({ type: "loop" }, 5)).toEqual(["looping"]);
    const long = playingTime("looping");
    expect(long).toBeGreaterThan(PLANE.loopTime * 1000 * 0.95);
    expect(long).toBeLessThan(PLANE.loopTime * 1000 * 1.3);
  });

  it("swishes for each side as she waggles her wings, while she does it", () => {
    sitsIn({ speed: PLANE.cruise, airborne: true });
    expect(heardOf({ type: "waggle" }, PLANE.waggleTime)).toEqual(["swish", "swish"]);
    expect(heardOf({ type: "waggle" }, 0)).toEqual(["swish"]);
    vi.advanceTimersByTime(5000);
    expect(played()).toHaveLength(2);
  });

  it("is turned round at the edge of the sky by a gust that is heard", () => {
    sitsIn({ speed: PLANE.cruise, airborne: true });
    expect(heardOf({ type: "edge" })).toEqual(["gust"]);
  });

  it("bumps softly, and louder the faster she was", () => {
    sitsIn({ speed: 3 });
    const loud = (speed: number) => {
      expect(heardOf({ type: "bump", x: 0, z: 0, speed })).toEqual(["bonk"]);
      return play.mock.lastCall![1]!.volume!;
    };
    expect(loud(8)).toBeGreaterThan(loud(2));
    expect(loud(9)).toBeLessThanOrEqual(1);
  });

  it("is heard softly as she comes home by herself, the softer the further off she is, and from far away not at all", () => {
    const landing = (far: number): number | null => {
      const kart = { ...planeAtHome(), x: 10, z: 20 };
      useGameStore.setState({ drive: { mode: "parked", kart } as never });
      runtime.player.x = kart.x + far;
      runtime.player.z = kart.z;
      return heardOf({ type: "land", x: kart.x, z: kart.z, water: false }).length ? (play.mock.lastCall![1]?.volume ?? 1) : null;
    };
    const loud = [2, 15, 30, 45].map((far) => landing(far)!);
    expect(climbs([...loud].reverse())).toBe(true);
    // From the middle of the runway she is still heard as she touches down at its end.
    expect(loud[3]).toBeGreaterThan(0.1);
    expect(loud[0]).toBeLessThanOrEqual(1);
    expect(landing(90)).toBeNull();
    // With him in her it does not matter where he was last seen.
    sitsIn({ x: 10, z: 20 });
    heardOf({ type: "land", x: 10, z: 20, water: false });
    expect(play.mock.lastCall![1]?.volume ?? 1).toBe(1);
  });

  it("lets him hop out in the air, and his parachute flaps open right after", () => {
    gameEvents.emit("plane-jump", {});
    expect(played()).toEqual(["jump"]);
    vi.advanceTimersByTime(400);
    expect(played()).toEqual(["jump", "chute"]);
    vi.advanceTimersByTime(5000);
    expect(played()).toHaveLength(2);
  });
});

describe("the air over the airfield", () => {
  it("flaps his parachute open as he comes down from a cloud, and blows as well where the fan's wind lifts him", () => {
    gameEvents.emit("chute-open", { lifted: false });
    vi.advanceTimersByTime(1000);
    expect(played()).toEqual(["chute"]);
    play.mockClear();
    gameEvents.emit("chute-open", { lifted: true });
    expect(played()).toEqual(["gust"]);
    vi.advanceTimersByTime(1000);
    expect(played()).toEqual(["gust", "chute"]);
  });
});

describe("the airfield's six games", () => {
  const asks: { [G in Exclude<AirGame, "zooming">]: EventOf<G> } = {
    drawing: { type: "ask", figure: "kite", by: 2, from: 3 },
    posting: { type: "ask", clue: "shape", wanted: ["africa"], first: true },
    spotting: { type: "ask", thing: "heart", turned: 0, first: true },
    landing: { type: "ask", rule: { kind: "lowest" }, waiting: 5, first: true },
    balancing: { type: "ask", first: true, side: "tail", theirs: [2], crates: 1 },
  };
  const asking = Object.keys(asks) as (keyof typeof asks)[];

  it("ring before a friend asks something", () => {
    for (const id of asking) expect(sounds(id, asks[id] as never, 5), id).toEqual(["callout"]);
  });

  it("ring for every ring that Amelia calls, higher for one further up and lower for one further down", () => {
    const pitch = (way: RingWay) => how("zooming", { type: "call", way }, "callout").rate;
    for (const way of Object.keys(RING_CALLS) as RingWay[]) expect(sounds("zooming", { type: "call", way }, 5), way).toEqual(["callout"]);
    expect(climbs([pitch("down"), pitch("ahead"), pitch("up")])).toBe(true);
    for (const way of ["left", "right"] as const) expect(pitch(way), way).toBe(pitch("ahead"));
  });

  it("chime when it is right, and make the same gentle sound as ever when it is something else", () => {
    const right: SfxId[][] = [
      sounds("posting", { type: "post", at: "africa", animal: "giraffe", left: 0 }, 2),
      sounds("posting", { type: "post", at: "africa", animal: "giraffe", left: 1 }, 2),
      sounds("spotting", { type: "snap", thing: "heart", left: 2 }, 2),
      sounds("landing", { type: "land", n: 300, rule: { kind: "lowest" }, left: 4 }, 2),
      sounds("balancing", { type: "level", theirs: [2], ours: [2], left: 2 }, 2),
    ];
    for (const heard of right) {
      expect(heard.filter((sound) => sound === "correct")).toHaveLength(1);
      expect(heard).not.toContain("tryagain");
    }
    const other: SfxId[][] = [
      sounds("drawing", { type: "other", n: 9, after: 3, by: 2, next: 5 }, 2),
      sounds("posting", { type: "other", at: "asia", wanted: ["africa"] }, 2),
      sounds("posting", { type: "splash", wanted: ["africa"] }, 2),
      sounds("spotting", { type: "other", thing: "star", wanted: "heart" }, 2),
      sounds("spotting", { type: "nothing" }, 2),
      sounds("landing", { type: "other", n: 500, rule: { kind: "lowest" }, look: "lower" }, 2),
      sounds("balancing", { type: "spare", over: false }, 2),
      sounds("balancing", { type: "spare", over: true }, 2),
      sounds("balancing", { type: "tips", down: "nose", go: "nearer" }, 2),
    ];
    for (const heard of other) {
      expect(heard.filter((sound) => sound === "tryagain")).toHaveLength(1);
      expect(heard).not.toContain("correct");
    }
  });

  it("sing like a skylark when a game is finished, and make no sound for a light, a word said again or somebody else coming home", () => {
    for (const id of AIRFIELD_GAMES) {
      expect(sounds(id, (id === "zooming" ? { type: "finish", place: 1 } : { type: "finish" }) as never, 5), id).toEqual(["skylark"]);
      expect(sounds(id, { type: "done", passed: true } as never, 5), id).toEqual([]);
    }
    for (const id of asking) expect(sounds(id, { type: "glow" } as never, 5), id).toEqual([]);
    for (const id of asking.filter((other) => other !== "spotting")) expect(sounds(id, { type: "remind" } as never, 5), id).toEqual([]);
    expect(sounds("spotting", { type: "hint", way: "north" }, 5)).toEqual([]);
    for (const event of [{ type: "miss" }, { type: "astray" }, { type: "waiting" }, { type: "home", rider: "suki", place: 1 }] as const) expect(sounds("zooming", event, 5), event.type).toEqual([]);
  });

  it("answer every press at once, with a sound that says neither yes nor no", () => {
    const presses: [string, SfxId[]][] = [
      ["a parcel let go", sounds("posting", { type: "drop" })],
      ["the camera", sounds("spotting", { type: "click" })],
      ["a plane called", sounds("landing", { type: "call", n: 400 })],
      ["a crate put in", sounds("balancing", { type: "put", at: 2, left: 0 })],
      ["one taken out", sounds("balancing", { type: "take", at: 2 })],
      ["one that hops over", sounds("balancing", { type: "move", from: 1, at: 2 })],
    ];
    for (const [what, heard] of presses) {
      expect(heard, what).toHaveLength(1);
      expect(["correct", "tryagain", "boop"], what).not.toContain(heard[0]);
    }
    expect(new Set(presses.slice(0, 4).map(([, [first]]) => first)).size).toBe(4);
  });

  it("race as the other races do: soft beeps and a higher one, a bell for a lap and the big bell for the last", () => {
    expect(sounds("zooming", { type: "ready" }, 2.9)).toEqual(["boop", "boop"]);
    expect(play.mock.calls.every(([, options]) => (options?.rate ?? 1) === 1)).toBe(true);
    expect(how("zooming", { type: "go" }, "boop").rate).toBe(2);
    expect(sounds("zooming", { type: "lap", lap: 1, left: 2 })).toEqual(["lap"]);
    expect(sounds("zooming", { type: "lap", lap: 2, left: 1 })).toEqual(["ding"]);
    expect(sounds("zooming", { type: "passed", rider: "suki" }, 3)).toEqual(["nyoom"]);
  });

  it("make Buttercup sound in the race as she does between the games", () => {
    sitsIn({ speed: PLANE.cruise, airborne: true });
    for (const event of [{ type: "loop" }, { type: "waggle" }, { type: "edge" }] as const) {
      const between = heardOf(event, 3);
      expect(sounds("zooming", { type: "plane", event }, 3), event.type).toEqual(between);
      expect(between.length).toBeGreaterThan(0);
    }
  });

  it("ring higher for every ring in a row, up to a note that is still a pleasant one, and start again after one is missed", () => {
    const pitch = (row: number) => how("zooming", { type: "ring", row }, "skyring").rate;
    const rows = [1, 2, 3, 4, 5, 6].map(pitch);
    expect(climbs(rows)).toBe(true);
    expect(rows[0]).toBeLessThanOrEqual(1);
    // Every one is a note of the five that go together, whatever tune is being played.
    for (const rate of rows) expect([0, 2, 4, 7, 9]).toContain(Math.round(12 * Math.log2(rate / rows[0])) % 12);
    // However long the row: no higher than an octave and a bit over the first.
    for (const row of [7, 12, 40]) expect(pitch(row), `${row}`).toBeLessThanOrEqual(rows[0] * 2.3);
    expect(pitch(40)).toBeGreaterThanOrEqual(rows[5]);
    expect(pitch(1)).toBe(rows[0]);
  });

  it("puff higher from number to number, and end on the same high note whichever picture it is", () => {
    const top: number[] = [];
    for (const figure of Object.keys(SKY_FIGURES) as SkyFigureId[]) {
      const count = SKY_FIGURES[figure].corners.length;
      const scale = Array.from({ length: count }, (_, i) => how("drawing", { type: "puff", n: 4 * (i + 1), left: count - 1 - i, first: i === 0 }, "skypuff").rate);
      expect(climbs(scale), figure).toBe(true);
      expect(scale[0], figure).toBeGreaterThan(0.5);
      top.push(scale[count - 1]);
    }
    expect(new Set(top).size).toBe(1);
    // It is a scale as everybody sings it, and the last step leads home, as a tune ends.
    const down = Array.from({ length: 10 }, (_, left) => how("drawing", { type: "puff", n: 9, left, first: false }, "skypuff").rate);
    expect(down.map((rate) => Math.round(120 * Math.log2(top[0] / rate)) / 10)).toEqual([0, 1, 3, 5, 7, 8, 10, 12, 13, 15]);
  });

  it("let a parcel down under its own little parachute, and it comes down with a soft thud, or with a splash", () => {
    const small = how("posting", { type: "drop" }, "chute");
    // Smaller than Milo's, so higher and softer.
    expect(small.rate).toBeGreaterThan(1.2);
    expect(small.volume).toBeLessThan(1);
    expect(sounds("posting", { type: "post", at: "asia", animal: "panda", left: 0 })).toEqual(["pomp"]);
    expect(sounds("posting", { type: "other", at: "asia", wanted: ["africa"] })).toEqual(["pomp"]);
    expect(sounds("posting", { type: "splash", wanted: ["africa"] })).toEqual(["splash"]);
  });

  it("tell a plane called down by the tower's radio first, and by what comes of it right after", () => {
    expect(sounds("landing", { type: "call", n: 700 })).toEqual(["radio"]);
    expect(sounds("landing", { type: "land", n: 700, rule: { kind: "highest" }, left: 1 })).toEqual([]);
    vi.advanceTimersByTime(700);
    expect(played()).toEqual(["correct"]);
    expect(sounds("landing", { type: "other", n: 700, rule: { kind: "lowest" }, look: "lower" })).toEqual([]);
    vi.advanceTimersByTime(700);
    expect(played()).toEqual(["tryagain"]);
    // And its wheels are heard as they touch, softer than her own.
    play.mockClear();
    gameEvents.emit("plane-down", {});
    expect(played()).toEqual(["touchdown"]);
    expect(play.mock.lastCall![1]!.volume!).toBeLessThan(1);
  });

  it("clonk as a crate comes to stand, lower the further out it stands, for it counts for more there", () => {
    const steps = Array.from({ length: LOADING.steps }, (_, i) => i + 1);
    const put = steps.map((at) => how("balancing", { type: "put", at, left: 0 }, "stack", 2).rate);
    const moved = steps.map((at) => how("balancing", { type: "move", from: at === 1 ? 2 : 1, at }, "stack", 2).rate);
    expect(climbs([...put].reverse())).toBe(true);
    expect(moved).toEqual(put);
    // As it is taken up it sounds as the hold did that it stood in, and it is set down on the grass without a clonk.
    const lifted = steps.map((at) => how("balancing", { type: "take", at }, "pick", 2).rate);
    expect(climbs([...lifted].reverse())).toBe(true);
    expect(sounds("balancing", { type: "take", at: 2 }, 3)).toEqual(["pick"]);
  });

  it("tell what a load does only once the crate stands: she creaks as she tips, and chimes when she is level", () => {
    const at = (event: EventOf<"balancing">, which: SfxId): number => {
      vi.advanceTimersByTime(5000);
      sounds("balancing", event);
      for (let ms = 0; ms < 4000; ms += 10) {
        if (played().includes(which)) return ms;
        vi.advanceTimersByTime(10);
      }
      return Infinity;
    };
    const clonk = at({ type: "put", at: 3, left: 0 }, "stack");
    expect(clonk).toBeGreaterThan(300);
    expect(at({ type: "level", theirs: [3], ours: [3], left: 1 }, "correct")).toBeGreaterThanOrEqual(clonk);
    const tips = { type: "tips", down: "tail", go: "further" } as const;
    expect(at(tips, "creak")).toBeGreaterThanOrEqual(clonk - 200);
    expect(at(tips, "tryagain")).toBeGreaterThan(at(tips, "creak"));
    expect(at({ type: "spare", over: false }, "tryagain")).toBeGreaterThanOrEqual(clonk);
    // With one crate still to come and the end down already she creaks as well; level she does not.
    expect(sounds("balancing", { type: "spare", over: true }, 3)).toContain("creak");
    expect(sounds("balancing", { type: "spare", over: false }, 3)).not.toContain("creak");
  });

  it("leave nothing behind to be heard once he has left the game", () => {
    game().startMinigame("balancing");
    expect(sounds("balancing", { type: "tips", down: "tail", go: "further" })).toEqual([]);
    game().leaveActivity();
    vi.advanceTimersByTime(5000);
    expect(played()).not.toContain("tryagain");
  });

  it("have every sound they use", () => {
    for (const id of ["pinwheel", "propUp", "propDown", "takeoff", "touchdown", "looping", "gust", "chute", "skyring", "skypuff", "pomp", "camera", "radio", "skylark"] as SfxId[]) expect(SFX_IDS).toContain(id);
    expect(new Set(SFX_IDS).size).toBe(SFX_IDS.length);
  });
});

describe("whose turn it is to talk at the airfield", () => {
  const answers = (event: ActivityEvent) => answersAirfieldCall(event as Parameters<typeof answersAirfieldCall>[0]);
  const settles = (event: ActivityEvent) => settlesAirfieldCall(event as Parameters<typeof settlesAirfieldCall>[0]);

  /** Lets these things happen one after the other, long after a game has begun, and gives back what is said and when. */
  function heard<G extends AirGame>(id: G, events: readonly [at: number, event: EventOf<G>][]): { line: string; at: number }[] {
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

  it("praise takes over at once from the question it answers, and what is said of another try comes after it", () => {
    const ask = { type: "ask", rule: { kind: "lowest" }, waiting: 5, first: true } as const;
    const right = heard("landing", [
      [0, ask],
      [0.5, { type: "land", n: 300, rule: { kind: "lowest" }, left: 4 }],
      [2.5, { ...ask, waiting: 4, first: false }],
    ]);
    expect(right.map(({ line }) => line)).toEqual(["Five planes want to land. Call the lowest one!", "300 is the lowest!", "Which is the lowest now?"]);
    expect(right[1].at).toBeLessThan(550);
    const other = heard("landing", [
      [0, ask],
      [0.5, { type: "other", n: 500, rule: { kind: "lowest" }, look: "lower" }],
    ]);
    expect(other).toHaveLength(2);
    expect(other[1].at).toBeGreaterThanOrEqual(sayingTime(other[0].line));
  });

  it("praise takes over at once from what was said of the last try as well, for a quick child would else be behind with it all through the game", () => {
    const lands = (n: number) => ({ type: "land", n, rule: { kind: "lowest" }, left: 3 }) as const;
    const other = (n: number) => ({ type: "other", n, rule: { kind: "lowest" }, look: "lower" }) as const;
    for (const first of [other(500), lands(200)]) {
      const lines = heard("landing", [[0, first], [1, lands(300)]]);
      expect(lines.map(({ line }) => line)[1], first.type).toBe("300 is the lowest!");
      expect(lines[1].at, first.type).toBeLessThan(1050);
    }
    // What is said of one try after another, none of them right, is told one after the other.
    const both = heard("landing", [[0, other(500)], [1, other(600)]]);
    expect(both).toHaveLength(2);
    expect(both[1].at).toBeGreaterThanOrEqual(sayingTime(both[0].line));
  });

  it("a question is old news once it has been answered right, and is still to be heard after any other try", () => {
    const table: [event: ActivityEvent, answers: boolean, settles: boolean][] = [
      [{ game: "drawing", event: { type: "puff", n: 5, left: 5, first: false } }, true, true],
      [{ game: "drawing", event: { type: "other", n: 9, after: 5, by: 2, next: 7 } }, true, false],
      [{ game: "posting", event: { type: "post", at: "africa", animal: "giraffe", left: 0 } }, true, true],
      [{ game: "posting", event: { type: "other", at: "asia", wanted: ["africa"] } }, true, false],
      [{ game: "posting", event: { type: "splash", wanted: ["africa"] } }, true, false],
      [{ game: "posting", event: { type: "drop" } }, false, false],
      [{ game: "spotting", event: { type: "snap", thing: "heart", left: 1 } }, true, true],
      [{ game: "spotting", event: { type: "other", thing: "star", wanted: "heart" } }, true, false],
      [{ game: "spotting", event: { type: "nothing" } }, true, false],
      [{ game: "spotting", event: { type: "hint", way: "north" } }, false, false],
      [{ game: "landing", event: { type: "land", n: 300, rule: { kind: "lowest" }, left: 4 } }, true, true],
      [{ game: "landing", event: { type: "other", n: 500, rule: { kind: "lowest" }, look: "lower" } }, true, false],
      [{ game: "balancing", event: { type: "level", theirs: [2], ours: [2], left: 2 } }, true, true],
      [{ game: "balancing", event: { type: "tips", down: "tail", go: "nearer" } }, true, false],
      [{ game: "balancing", event: { type: "spare", over: true } }, true, false],
      [{ game: "balancing", event: { type: "put", at: 1, left: 1 } }, false, false],
    ];
    for (const [event, answered, settled] of table) {
      const name = `${event.game} ${event.event.type}`;
      expect(answers(event), name).toBe(answered);
      expect(settles(event), name).toBe(settled);
    }
    // One of two parcels leaves the question to be heard, for it says where the other belongs; and so does the number a count begins with.
    expect(settles({ game: "posting", event: { type: "post", at: "africa", animal: "giraffe", left: 1 } })).toBe(false);
    expect(settles({ game: "drawing", event: { type: "puff", n: 3, left: 6, first: true } })).toBe(false);
  });

  it("the count to go by is heard in full from the number it begins with, and is over with the next: that one is said at once", () => {
    const ask = { type: "ask", figure: "kite", by: 2, from: 3 } as const;
    const begun = heard("drawing", [
      [0, ask],
      [1, { type: "puff", n: 3, left: 6, first: true }],
    ]);
    expect(begun.map(({ line }) => line)).toEqual(["Start at 3, and count on in twos! What will it be?", "3!"]);
    expect(begun[1].at).toBeGreaterThanOrEqual(sayingTime(begun[0].line));
    const on = heard("drawing", [
      [0, ask],
      [1, { type: "puff", n: 3, left: 6, first: true }],
      [2.5, { type: "puff", n: 5, left: 5, first: false }],
      [4, { type: "puff", n: 7, left: 4, first: false }],
    ]);
    expect(on.slice(1).map(({ line, at }) => [line, Math.round(at / 100) / 10])).toEqual([["5!", 2.5], ["7!", 4]]);
  });

  it("Amelia's calls take over from a quick word at once, for the ring is only a moment off, and no quick word cuts one off", () => {
    const lines = heard("zooming", [
      [0, { type: "passed", rider: "suki" }],
      [0.6, { type: "call", way: "left" }],
      [1.2, { type: "passed", rider: "rufus" }],
      [1.5, { type: "plane", event: { type: "edge" } }],
    ]);
    expect(lines.map(({ line }) => line)).toEqual(["You flew past Suki!", "Turn left for the next ring!", "The wind turns you round!"]);
    expect(lines[1].at).toBeLessThan(650);
    expect(lines[2].at).toBeGreaterThanOrEqual(600 + sayingTime(lines[1].line));
  });

  it("leaves time for a number of hundreds to be said: it is far longer than it looks", () => {
    const spoken: [figures: string, words: string][] = [
      ["470 is the highest!", "Four hundred and seventy is the highest!"],
      ["300 is the lowest!", "Three hundred is the lowest!"],
      ["1000 is the last one! Down it comes!", "One thousand is the last one! Down it comes!"],
      ["Which belongs between 340 and 430?", "Which belongs between three hundred and forty and four hundred and thirty?"],
    ];
    for (const [figures, words] of spoken) {
      expect(sayingTime(figures), figures).toBeGreaterThan(sayingTime(words) - 250);
      expect(sayingTime(figures), figures).toBeLessThan(sayingTime(words) + 400);
    }
    // Smaller ones take about as long as ever.
    for (const line of ["5!", "Start at 12, and count on in fours!", "Hello!"]) expect(sayingTime(line), line).toBe(300 + 75 * line.length);
  });
});

/** Whole rounds, played through the store with the voice's own clock going along. */
describe("the airfield's games with everything read aloud", () => {
  const FRAME = 1 / 30;
  const aloud = vi.spyOn(voice, "aloud", "get");
  /** What a child does: the right thing almost at once, the right thing after some thought, something else first every other time, or nothing until the light has come on. */
  type Child = "knows" | "thinks" | "tries" | "waits";
  const PAUSE: Record<Child, number> = { knows: 1.6, thinks: 5, tries: 1.1, waits: 1.6 };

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
    /** When the child was at it. */
    moves: number[];
  }

  /** Every test has its own boards, and the same ones whenever it is run. */
  let boards = 0;
  beforeEach(() => {
    aloud.mockReturnValue(true);
    vi.spyOn(Math, "random").mockImplementation(createRng(++boards));
  });
  afterEach(() => vi.mocked(Math.random).mockRestore());

  const asking = AIRFIELD_GAMES.filter((id) => id !== "zooming");
  const won = (id: AirGame, rounds: number) => useProgressStore.setState((state) => ({ progress: Array.from({ length: rounds }, (_, i) => i + 1).reduce((progress, round) => completePuzzleRound(progress, id, round), state.progress) }));

  function rounds(id: AirGame, many: number, child: Child, pilot: Pilot = ace): Told {
    const told: Told = { lines: [], events: [], moves: [] };
    // How long the child has had it before them, and whether they are on their way to something else.
    let quiet = 0;
    let asked = 0;
    let astray = false;
    gameEvents.on("activity-event", (activity) => {
      if (activity.game !== id) return;
      const words = activityWords(activity, game().activity!.game);
      const event = { type: activity.event.type, at: Date.now(), line: words?.say ?? words?.line ?? null, tone: words?.tone ?? null, answer: answersAirfieldCall(activity as never), settles: settlesAirfieldCall(activity as never) };
      told.events.push(event);
      if (event.type === "ask" || event.answer) quiet = 0;
      if (event.type === "ask" || event.type === "puff") astray = child === "tries" && ++asked % 2 === 0;
      if (event.tone === "oops") astray = false;
    });
    speak.mockImplementation((line: string) => {
      const last = told.lines[told.lines.length - 1];
      if (last && last.until > Date.now()) Object.assign(last, { until: Date.now(), full: false });
      told.lines.push({ line, from: Date.now(), until: Date.now() + sayingTime(line), full: true });
    });
    runtime.time = 0;
    game().startMinigame(id);
    let left = many;
    for (let t = 0; t < 1200 && left > 0; t += FRAME) {
      vi.advanceTimersByTime(FRAME * 1000);
      runtime.time += FRAME;
      const session = game().activity!;
      if (session.status !== "playing") {
        left--;
        vi.advanceTimersByTime(20_000);
        if (left > 0) game().nextActivity();
        continue;
      }
      const state = session.game.state as { lit?: boolean; phase: string };
      quiet += FRAME;
      const ready = id === "zooming" || (state.phase === "play" && !roundWon(session.game) && quiet >= PAUSE[child] && (child !== "waits" || state.lit === true || quiet > 40));
      const move = !ready ? null : session.game.id === "zooming" ? { hands: pilot(session.game.state) } : (astray && airfieldOther(session.game)) || airfieldMove(session.game);
      if (move) told.moves.push(Date.now());
      game().tickActivity(runtime.time, { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 }, ...(move && "hands" in move ? move.hands : {}) });
      if (move && "tap" in move) {
        quiet = 0;
        game().tapActivity(move.tap);
      }
    }
    expect(left, `${id} ${child}`).toBe(0);
    return told;
  }

  it.each(asking.flatMap((id) => (["knows", "thinks", "tries", "waits"] as const).map((child) => [id, child] as const)))("%s: every question is heard to its end, or is answered before it is over, for a child who %s", (id, child) => {
    const told = rounds(id, 3, child);
    const asks = told.events.filter(({ type }) => type === "ask");
    expect(asks.length).toBeGreaterThanOrEqual(3);
    for (const ask of asks) {
      const answered = told.events.find(({ settles, at }) => settles && at >= ask.at)?.at ?? Infinity;
      const said = told.lines.find(({ line, from }) => line === ask.line && from >= ask.at - 1);
      if (said && said.full && said.from < answered) {
        // And not long after it was asked: only what was being said is waited for.
        expect(said.from - ask.at, ask.line!).toBeLessThan(6500);
        continue;
      }
      expect(answered - ask.at, `${ask.line} was never heard`).toBeLessThan(11_000);
    }
  }, 60000);

  it.each(asking.map((id) => [id]))("%s: what came of a try is heard to its end, and what was right is praised before the next thing is asked", (id) => {
    const told = rounds(id, 3, "tries");
    const outcomes = told.events.filter(({ answer, line }) => answer && line);
    expect(outcomes.length).toBeGreaterThan(5);
    expect(outcomes.filter(({ tone }) => tone === "oops").length).toBeGreaterThan(1);
    // It is said as soon as whoever is talking has finished. Only a child who is through with the next try before that hears no more of the last, or one who tried before the question was heard.
    const asks = told.events.filter(({ type }) => type === "ask");
    const unheard = outcomes.filter(({ line, at }, i) => {
      const said = told.lines.find((one) => one.line === line && one.from >= at - 1 && one.from < at + 6000);
      if (said?.full) return false;
      const next = outcomes[i + 1]?.at ?? Infinity;
      if (said) return said.until < next - 1;
      const talking = told.lines.find((one) => one.from < at && one.until > at);
      const question = asks.filter((ask) => ask.at <= at).pop();
      const later = told.lines.some((one) => one.line === question?.line && one.from > at && one.from < at + 6000);
      return !later && !(talking && next <= talking.until);
    });
    expect(unheard.map(({ line }) => line)).toEqual([]);
    const heard = outcomes.filter(({ line, at }) => told.lines.some((one) => one.line === line && one.full && one.from >= at - 1 && one.from < at + 6000));
    // Nor is it so with most, though such a child has tried again hardly a second later.
    expect(heard.length / outcomes.length, `${heard.length} of ${outcomes.length}`).toBeGreaterThan(0.5);
    const right = told.events.filter(({ settles, line }) => settles && line);
    expect(right.length).toBeGreaterThan(5);
    // Praise comes within two seconds, and only what came right after it takes over from it.
    const unpraised = right.filter(({ line, at }, i) => !told.lines.some((one) => one.line === line && one.from >= at - 1 && one.from < at + 2000 && (one.full || one.until >= (right[i + 1]?.at ?? Infinity) - 1)));
    expect(unpraised.map(({ line }) => line)).toEqual([]);
  }, 60000);

  it.each(asking.map((id) => [id]))("%s: a child who does nothing is told what to do after a quiet while, and again, and never left in silence", (id) => {
    const told = rounds(id, 1, "waits");
    const words = told.lines.filter(({ full }) => full);
    for (let i = 1; i < words.length; i++) {
      const [from, to] = [words[i - 1].until, words[i].from];
      if (told.moves.some((at) => at > from - 3000 && at < to + 100)) continue;
      expect(to - from, `between "${words[i - 1].line}" and "${words[i].line}"`).toBeLessThan(14_000);
    }
    // Over the lagoon and over the hedges she finds the numbers and the lawns by herself, before anything has to be told again.
    const reminders = told.events.filter(({ type }) => type === "remind" || type === "hint");
    if (id !== "drawing" && id !== "posting") expect(reminders.length).toBeGreaterThan(0);
    for (const { line, at } of reminders) expect(told.lines.some((one) => one.line === line && Math.abs(one.from - at) < 4000), line!).toBe(true);
  }, 60000);

  it("counts aloud as the picture grows: every number of the count from the second on is said just as she flies through it", () => {
    for (const child of ["knows", "thinks"] as const) {
      const told = rounds("drawing", 3, child);
      const puffs = told.events.filter(({ type }) => type === "puff");
      expect(puffs.length).toBe(Object.values(SKY_FIGURES).reduce((all, { corners }) => all + corners.length, 0));
      const late = puffs.filter(({ line, at, settles }) => settles && !told.lines.some((one) => one.line === line && one.from >= at - 1 && one.from < at + 150));
      expect(late.map(({ line }) => line), child).toEqual([]);
      game().leaveActivity();
      vi.advanceTimersByTime(20_000);
      gameEvents.clear();
      disconnect();
      disconnect = connectAudio();
    }
  }, 60000);

  it.each([1, 2, 3])("the race, round %i: its own words are told to their end, and every ring is called while it is still ahead", (round) => {
    for (const [name, pilot] of Object.entries({ ace, steady, keys, wobbly, halting })) {
      won("zooming", round - 1);
      const told = rounds("zooming", 1, "knows", pilot);
      expect(told.lines[0], name).toMatchObject({ line: MINIGAMES.zooming.instruction, full: true });
      const calls = told.events.filter(({ type }) => type === "call");
      const passed = (at: number) => told.events.find((event) => (event.type === "ring" || event.type === "miss") && event.at > at)?.at ?? Infinity;
      expect(calls.length, name).toBeGreaterThanOrEqual(2);
      const begun = told.lines[0].until;
      const late: string[] = [];
      for (const { line, at } of calls.filter((call) => call.at >= begun)) {
        const said = told.lines.find((one) => one.line === line && one.from >= at - 1 && one.from < at + 3000);
        // Half a second at the most is waited for the last call to be over, and the ring is then still in front of him.
        if (!said || said.from - at > 500 || said.from >= passed(at)) late.push(`${name}: ${line} ${said ? said.from - at : "never"}`);
      }
      expect(late, name).toEqual([]);
      // What Milo hears of the race besides: the last lap, and how it came out.
      for (const type of ["lap", "finish"]) {
        for (const { line, at } of told.events.filter((event) => event.type === type)) expect(told.lines.some((one) => one.line === line && one.from >= at - 1 && one.from < at + 3500), `${name}: ${line}`).toBe(true);
      }
      game().leaveActivity();
      vi.advanceTimersByTime(20_000);
      gameEvents.clear();
      disconnect();
      disconnect = connectAudio();
    }
  }, 120000);

  it("the last words of a round are said, and then its end, in every game", () => {
    for (const id of AIRFIELD_GAMES) {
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

/** How long the file of a sound plays, in milliseconds, by the count of its frames (see audio.test.ts). */
function playingTime(name: SfxId): number {
  const bytes = readFileSync(join(process.cwd(), "public", soundFile(name)));
  const start = bytes.toString("latin1", 0, 3) === "ID3" ? 10 + ((bytes.readUInt8(6) << 21) | (bytes.readUInt8(7) << 14) | (bytes.readUInt8(8) << 7) | bytes.readUInt8(9)) : 0;
  const head = bytes.toString("latin1", start, start + 256);
  const count = Math.max(head.indexOf("Xing"), head.indexOf("Info"));
  return (bytes.readUInt32BE(start + count + 8) * 1152 * 1000) / 44100;
}

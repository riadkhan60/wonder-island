import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { activityWords } from "@/game/logic/actionWords";
import { startActivity, type ActivityEvent } from "@/game/logic/activities";
import { METAL, SPARK_THINGS, startSparks } from "@/game/logic/brightSparks";
import type { CityGame } from "@/game/logic/cityGames";
import { GEAR_TEETH, startGears, type GearEvent } from "@/game/logic/gearTrain";
import { HOVER } from "@/game/logic/hover";
import type { HoverCupEvent } from "@/game/logic/hoverCup";
import { parkedKart } from "@/game/logic/kart";
import { createProgress } from "@/game/logic/progression";
import type { OrdersEvent } from "@/game/logic/robotOrders";
import { vehicleIn } from "@/game/logic/vehicles";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { CITY_GAMES, type CityGameId, type LittleKind, type NpcId } from "@/game/world/types";
import { byTouch, STANDING } from "@/test/cityGames";
import { audio, AudioManager, SFX_IDS, SOUND_NAMES, type Player, type SfxId } from "./audio";
import { answersCityCall, settlesCityCall } from "./citySounds";
import { connectAudio, sayingTime, talking } from "./director";
import { voice } from "./voice";

let disconnect: () => void;
let play: MockInstance<typeof audio.play>;
let setMusic: MockInstance<typeof audio.setMusic>;
let setEngine: MockInstance<typeof audio.setEngine>;

const played = () => play.mock.calls.map(([id]) => id);
const rateOf = (at = 0) => play.mock.calls[at][1]?.rate ?? 1;
const volumeOf = (at = 0) => play.mock.calls[at][1]?.volume ?? 1;

/** The city's own sounds: those heard once in a while, and those that come with every press, every hop or every step of a robot. */
const NOW_AND_THEN = ["burr", "mrrow", "caw", "hoho", "gekko", "lilt", "wuffle", "hoverUp", "hoverDown", "boost", "tubeIn", "tubeOut", "windup", "beepboop", "cogbell", "cuckoo", "lever", "bloom", "cityclock"] as const;
const OFTEN = ["hop", "cushion", "card", "bip", "gear", "crank", "clip", "flick", "spark", "fizzle", "glint", "belt", "plop"] as const;

type EventOf<G extends CityGameId> = Extract<ActivityEvent, { game: G }>["event"];

/** A game being played, as the store keeps it. */
function playing(id: CityGameId, round: 1 | 2 | 3 = 1, seed = 7) {
  const game = startActivity(id, round, seed, 0);
  useGameStore.setState({ activity: { id, round, game, status: "playing", leaving: false } });
}
/** What one thing that happens in a game sounds like, with whatever comes a moment after it. */
function heard<G extends CityGameId>(game: G, event: EventOf<G>): SfxId[] {
  play.mockClear();
  gameEvents.emit("activity-event", { game, event } as ActivityEvent);
  vi.advanceTimersByTime(1000);
  return played();
}

beforeEach(() => {
  vi.useFakeTimers();
  gameEvents.clear();
  useProgressStore.setState({ progress: createProgress(), world: "city" });
  useGameStore.setState({ activity: null, drive: null, phase: "playing" });
  play = vi.spyOn(audio, "play").mockImplementation(() => {});
  vi.spyOn(voice, "speak").mockImplementation(() => {});
  vi.spyOn(voice, "stop").mockImplementation(() => {});
  setMusic = vi.spyOn(audio, "setMusic").mockImplementation(() => {});
  setEngine = vi.spyOn(audio, "setEngine").mockImplementation(() => {});
  disconnect = connectAudio();
});

afterEach(() => {
  disconnect();
  useGameStore.setState({ activity: null, drive: null, phase: "menu" });
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("the sounds of Cogwheel City", () => {
  it("have a tune of their own", () => {
    expect(setMusic.mock.lastCall).toEqual(["music-city"]);
  });

  it("greet Milo in seven voices, each a friend's own", () => {
    const voices: [NpcId, SfxId][] = [
      ["kora", "burr"],
      ["jett", "mrrow"],
      ["ada", "caw"],
      ["gordon", "hoho"],
      ["greta", "gekko"],
      ["iris", "lilt"],
      ["pascal", "wuffle"],
    ];
    for (const [speaker, sound] of voices) {
      play.mockClear();
      gameEvents.emit("dialog-line", { speaker, text: "Hello!" });
      expect(played(), speaker).toEqual([sound]);
      gameEvents.emit("dialog-closed", {});
    }
  });

  it("peep for a joey at a pitch no other little one has", () => {
    const kinds: LittleKind[] = ["duckling", "chick", "hatchling", "hoglet", "trike", "calf", "pup", "mouseling", "seafoal", "cub", "kit", "beaverkit", "fawn", "puffling", "buglet", "joey"];
    for (const kind of kinds) gameEvents.emit("little-one-found", { id: kind, name: "Dot", kind, count: 1, total: 5 });
    expect(played()).toEqual(kinds.map(() => "peep"));
    expect(new Set(kinds.map((_, at) => rateOf(at))).size).toBe(kinds.length);
  });

  it("wind a clockwork toy up with a sound of its own", () => {
    gameEvents.emit("job-done", { id: "spot", kind: "wind", count: 2, total: 6 });
    expect(played()).toEqual(["windup"]);
  });

  it("draw Milo into the letter tube and pop him out again; the mountain's cabin clunks as it always did", () => {
    gameEvents.emit("cable-boarded", { from: "bottom", to: "top" });
    gameEvents.emit("cable-arrived", { at: "top" });
    expect(played()).toEqual(["tubeIn", "tubeOut"]);
    play.mockClear();
    useProgressStore.setState({ world: "peaks" });
    gameEvents.emit("cable-boarded", { from: "bottom", to: "top" });
    gameEvents.emit("cable-arrived", { at: "top" });
    expect(played()).toEqual(["clunk", "clunk"]);
  });

  it("are all there, none with the name of another", () => {
    const own: readonly SfxId[] = [...NOW_AND_THEN, ...OFTEN];
    expect(own).toHaveLength(32);
    for (const id of own) expect(SFX_IDS, id).toContain(id);
    expect(new Set(SFX_IDS).size).toBe(SFX_IDS.length);
  });

  it("are none of them played as loud as a star, and what comes with every press or step is a good deal softer", () => {
    const loud = new Map<string, number>();
    const manager = new AudioManager({
      read: () => Promise.resolve(null),
      createPlayer: (name) => ({ play: () => 1, stop: () => undefined, volume: ((volume: number) => loud.set(name, volume)) as Player["volume"], rate: () => undefined, fade: () => undefined, state: () => "loaded", once: () => undefined, unload: () => undefined }),
      mute: () => undefined,
    });
    manager.embed(Object.fromEntries(SOUND_NAMES.map((name) => [name, name])));
    manager.load();
    for (const id of ["star", ...NOW_AND_THEN, ...OFTEN] as const) manager.play(id);
    const star = loud.get("star")!;
    for (const id of NOW_AND_THEN) expect(loud.get(id)!, id).toBeLessThan(star * 0.9);
    for (const id of OFTEN) expect(loud.get(id)!, id).toBeLessThan(star * 0.65);
  });
});

describe("the hover racer", () => {
  const racerAt = (speed: number) => {
    const vehicle = vehicleIn("city")!;
    const kart = { ...parkedKart(vehicle.home, vehicle.roads), speed };
    useGameStore.setState({ drive: { mode: "driving", kart } as never });
    const last = setEngine.mock.lastCall![0];
    useGameStore.setState({ drive: null });
    return last!;
  };

  it("lifts off softly as Milo hops in and settles as he hops out", () => {
    gameEvents.emit("kart-in", {});
    gameEvents.emit("kart-out", {});
    expect(played()).toEqual(["hoverUp", "hoverDown"]);
  });

  it("hums as itself, higher and a little louder the faster it goes, and the same way backwards", () => {
    const [still, slow, fast, back] = [0, 4, HOVER.top, -4].map(racerAt);
    expect(still.id).toBe("engine-hover");
    expect(slow.rate).toBeGreaterThan(still.rate);
    expect(fast.rate).toBeGreaterThan(slow.rate);
    expect(fast.volume).toBeGreaterThan(still.volume);
    expect(fast.volume).toBeLessThanOrEqual(1);
    expect(back).toEqual(slow);
    // A boost takes it past its top: the hum goes no higher and no louder for it.
    expect(racerAt(HOVER.top * 1.35)).toEqual(fast);
  });

  it("stops humming as Milo gets out", () => {
    racerAt(3);
    expect(setEngine.mock.lastCall).toEqual([null]);
  });

  it("hops, comes down on its cushion of air, is given a push by a strip, splashes, and bumps softly, on its rounds as in the race", () => {
    const things = [
      [{ type: "crouch", x: 0, z: 0 }, "pick"],
      [{ type: "hop", x: 0, z: 0, over: false }, "hop"],
      [{ type: "land", x: 0, z: 0, distance: 6 }, "cushion"],
      [{ type: "boost", x: 0, z: 0, strip: 1 }, "boost"],
      [{ type: "splash", x: 0, z: 0 }, "splash"],
      [{ type: "bump", x: 0, z: 0, speed: 4 }, "bonk"],
    ] as const;
    playing("hovering");
    for (const [event, sound] of things) {
      play.mockClear();
      gameEvents.emit("hover-event", event);
      expect(played(), event.type).toEqual([sound]);
      expect(heard("hovering", { type: "hover", event }), event.type).toEqual([sound]);
    }
  });
});

describe("the Hover Cup", () => {
  const cup = (event: HoverCupEvent) => heard("hovering", event);
  beforeEach(() => playing("hovering"));

  it("starts like every race, rings its laps, and rings in the last one with the big bell", () => {
    expect(cup({ type: "ready" })).toEqual(["boop"]);
    expect(cup({ type: "steady" })).toEqual(["boop"]);
    expect(cup({ type: "go" })).toEqual(["boop"]);
    expect(rateOf()).toBe(2);
    expect(cup({ type: "lap", lap: 2, last: false })).toEqual(["lap"]);
    expect(cup({ type: "lap", lap: 3, last: true })).toEqual(["ding"]);
    expect(cup({ type: "finish", placing: 4, racers: 8 })).toEqual(["cityclock"]);
  });

  it("chimes for a hop over the canal, and says nothing of a child who goes through it but the splash", () => {
    expect(cup({ type: "over" })).toEqual(["correct"]);
    expect(cup({ type: "wet" })).toEqual([]);
  });

  it("zooms past a friend who is named and into the first three, and keeps quiet as a place goes again", () => {
    expect(cup({ type: "place", place: 6, was: 7, passed: "kora" })).toEqual(["nyoom"]);
    expect(cup({ type: "place", place: 3, was: 4, passed: null })).toEqual(["nyoom"]);
    expect(cup({ type: "place", place: 6, was: 7, passed: null })).toEqual([]);
    expect(cup({ type: "place", place: 3, was: 2, passed: null })).toEqual([]);
  });

  it("nudges the others softly, softer the slower", () => {
    expect(cup({ type: "nudge", racer: "kora", x: 0, z: 0, speed: 6 })).toEqual(["bonk"]);
    const loud = volumeOf();
    expect(cup({ type: "nudge", racer: "kora", x: 0, z: 0, speed: 1 })).toEqual(["bonk"]);
    expect(volumeOf()).toBeLessThan(loud);
  });

  it("has no sound for somebody who only stands still, and a gentle one for a lap begun again", () => {
    for (const hint of ["go", "back", "turn", "road"] as const) expect(cup({ type: "hint", hint })).toEqual([]);
    expect(cup({ type: "skipped", lap: 1 })).toEqual(["tryagain"]);
    for (const event of [{ type: "bend", way: "left" }, { type: "canal" }, { type: "flag" }, { type: "home", racer: "kora", placing: 1 }, { type: "done", placing: 1, passed: true, boosts: 3 }] as const) {
      expect(cup(event), event.type).toEqual([]);
    }
  });
});

describe("the benches", () => {
  const BENCHES = CITY_GAMES.filter((id) => id !== "hovering");
  const THING = { shape: "round", coat: "striped", size: "big", bow: false, colour: 0 } as const;
  /** A question with all that any of the five friends tells of. */
  const ASK = { type: "ask", round: 1, turn: 0, first: true, rule: null, cards: [], things: 6, wish: null, dark: false, slots: 0, links: 3, flowers: 1, mirrors: 1, pegs: 1, length: 3, prize: "cuckoo" };

  it("each ring in a question, chime when it is right, are gentle about a try, and strike the city's clock for a round", () => {
    for (const id of BENCHES) {
      playing(id);
      const say = (event: { type: string }) => heard(id, event as never);
      expect(say(ASK), id).toEqual(["callout"]);
      expect(say({ type: "right" }), id).toContain("correct");
      const tries = { coding: { why: "beyond" }, gearing: { why: "way", way: 1, length: 3 }, wiring: { why: "lit", thing: "spoon" }, beaming: null, sifting: { why: "box", thing: THING, yes: true, misses: [] } }[id as Exclude<CityGameId, "hovering">];
      if (tries) expect(say({ type: "other", ...tries } as never), id).toEqual(["tryagain"]);
      expect(say({ type: "finish" }), id).toEqual(["cityclock"]);
      expect(say({ type: "remind", plain: true, hint: { kind: "go" } } as never), id).toEqual([]);
      expect(say({ type: "done" }), id).toEqual([]);
      expect(say({ type: "pick" }), id).toEqual(["pick"]);
    }
  });

  it("answer a press that can do nothing just now, softly", () => {
    const whys = { coding: ["full", "empty"], gearing: ["biggest", "empty", "gear", "way"], wiring: ["none-left", "there", "nothing", "empty"], beaming: [], sifting: ["which", "watch", "all", "out"] };
    for (const id of BENCHES) {
      playing(id);
      for (const why of whys[id as keyof typeof whys]) {
        expect(heard(id, { type: "nudge", why } as never), `${id} ${why}`).toEqual(["boop"]);
        expect(volumeOf()).toBeLessThan(1);
        expect(rateOf()).toBeLessThan(1);
      }
    }
    playing("beaming", 2);
    expect(heard("beaming", { type: "dark", mirror: 1 })).toEqual(["boop"]);
    // An arrow at the end of the cards, and the like.
    for (const id of BENCHES) {
      playing(id);
      expect(heard(id, { type: "end" } as never), id).toEqual(["boop"]);
      expect(volumeOf()).toBeLessThan(1);
    }
  });

  it("Robot Orders: cards are laid and taken with a soft slap, and Tock beeps as he does each one", () => {
    playing("coding");
    const say = (event: OrdersEvent) => heard("coding", event);
    expect(say({ type: "lay", card: "forward", at: 0 })).toEqual(["card"]);
    const laid = rateOf();
    expect(say({ type: "take", card: "forward", at: 0 })).toEqual(["card"]);
    expect(rateOf()).toBeLessThan(laid);
    expect(say({ type: "send", cards: 3 })).toEqual(["lever"]);
    const beep = (...moves: ("go" | "turn" | "bump" | "wait")[]) => say({ type: "step", card: 0, pass: 0, moves });
    expect(beep("go")).toEqual(["bip"]);
    const going = rateOf();
    expect(beep("turn")).toEqual(["bip"]);
    expect(rateOf()).not.toBe(going);
    // Two robots beep one after the other, each in a voice of its own; one that waits says nothing.
    expect(beep("go", "go")).toEqual(["bip", "bip"]);
    expect(rateOf(1)).not.toBe(rateOf(0));
    expect(beep("wait")).toEqual([]);
    // Something in the way is a soft bonk, and nobody is hurt.
    expect(beep("bump")).toEqual(["bonk"]);
    expect(volumeOf()).toBeLessThan(0.7);
    expect(say({ type: "right", right: 1, need: 3 })).toEqual(["beepboop", "correct"]);
  });

  it("the Gear Train: the bigger the gear, the lower it clinks on its peg, and each prize has its own sound", () => {
    playing("gearing");
    const say = (event: GearEvent) => heard("gearing", event);
    const rates = [...new Set([...GEAR_TEETH[1], ...GEAR_TEETH[3]])].sort((a, b) => a - b).map((teeth) => {
      expect(say({ type: "put", peg: 1, teeth, sits: "touching" })).toEqual(["gear"]);
      return rateOf();
    });
    for (let i = 1; i < rates.length; i++) expect(rates[i]).toBeLessThan(rates[i - 1]);
    // One that will not go on its peg is set down again with a soft knock.
    expect(say({ type: "put", peg: 1, teeth: 16, sits: "big" })).toEqual(["gear", "boop"]);
    expect(say({ type: "take", peg: 1 })).toEqual(["gear"]);
    expect(volumeOf()).toBeLessThan(1);
    expect(say({ type: "say", way: 1 })).toEqual(["pick"]);
    expect(say({ type: "turn", way: 1 })).toEqual(["crank"]);
    const sounds = new Map<string, SfxId[]>();
    for (let seed = 1; seed < 40 && sounds.size < 3; seed++) {
      const { prize } = startGears(1, seed, 0).board;
      if (!prize) continue;
      playing("gearing", 1, seed);
      sounds.set(prize, say({ type: "right", right: 1, need: 3 }));
    }
    expect([...sounds.keys()].sort()).toEqual(["cuckoo", "roundabout", "windmill"]);
    expect(sounds.get("cuckoo")).toEqual(["cuckoo", "correct"]);
    expect(new Set([...sounds.values()].map(([first]) => first)).size).toBe(3);
  });

  it("the Gear Train's bell is told by ear from the handle, and nothing else sounds as it is counted", () => {
    playing("gearing", 3);
    expect(heard("gearing", { type: "ring", rings: 1 })).toEqual(["cogbell"]);
    // The handle's rounds are counted too: a soft wooden tock.
    expect(heard("gearing", { type: "round", turns: 1 })).toEqual(["tock"]);
    expect(volumeOf()).toBeLessThan(1);
    // What the bell rang for has been heard: there is no other prize to be heard.
    expect(heard("gearing", { type: "right", right: 1, need: 3 })).toEqual(["correct"]);
  });

  it("Bright Sparks: links clip in and out, metal clinks and the rest does not, and the spark sings higher as it comes along", () => {
    playing("wiring");
    expect(heard("wiring", { type: "put", place: 1, left: 1 })).toEqual(["clip"]);
    const put = rateOf();
    expect(heard("wiring", { type: "take", place: 1, left: 2 })).toEqual(["clip"]);
    expect(rateOf()).toBeLessThan(put);
    playing("wiring", 2);
    const sounds = SPARK_THINGS.map((thing) => [thing, heard("wiring", { type: "lay", thing, place: 0 })] as const);
    for (const [thing, sound] of sounds) {
      expect(sound, thing).toHaveLength(1);
      expect(sound[0] === "coin", thing).toBe(METAL.has(thing));
    }
    // The rubber duck squeaks, of course.
    expect(new Map(sounds).get("duck")).toEqual(["squeak"]);
    expect(heard("wiring", { type: "lift", thing: "key", place: 0 })).toEqual(["coin"]);
    expect(volumeOf()).toBeLessThan(1);
    playing("wiring", 3);
    expect(heard("wiring", { type: "flick", place: 1, on: true })).toEqual(["flick"]);
    const on = rateOf();
    expect(heard("wiring", { type: "flick", place: 1, on: false })).toEqual(["flick"]);
    expect(rateOf()).toBeLessThan(on);
    expect(heard("wiring", { type: "throw" })).toEqual(["lever"]);
    const notes = [0, 1, 2, 3].map((place) => {
      expect(heard("wiring", { type: "pass", place })).toEqual(["spark"]);
      return rateOf();
    });
    for (let i = 1; i < notes.length; i++) expect(notes[i]).toBeGreaterThan(notes[i - 1]);
    expect(heard("wiring", { type: "stop", place: 2, leg: "there" })).toEqual(["fizzle"]);
    const lamps = startSparks(3, 7, 0).board.lamps.map((lamp) => {
      expect(heard("wiring", { type: "lamp", lamp: lamp.id })).toEqual(["glow"]);
      return rateOf();
    });
    expect(new Set(lamps).size).toBe(lamps.length);
  });

  it("Bounce the Beam: the light rings on every mirror it comes to, higher from one to the next, and a flower opens like a little harp", () => {
    playing("beaming", 2);
    const notes = [0, 1, 2].map((at) => {
      expect(heard("beaming", { type: "catch", thing: { kind: "mirror", at } })).toEqual(["glint"]);
      return rateOf();
    });
    for (let i = 1; i < notes.length; i++) expect(notes[i]).toBeGreaterThan(notes[i - 1]);
    expect(heard("beaming", { type: "catch", thing: { kind: "flower", at: 0 } })).toEqual(["glint"]);
    expect(rateOf()).toBeGreaterThan(notes[2]);
    expect(heard("beaming", { type: "wake", flower: 0, left: 1 })).toEqual(["bloom"]);
    const first = rateOf();
    // Two sisters who wake together sound together, not one on top of the other.
    expect(heard("beaming", { type: "wake", flower: 1, left: 0 })).toEqual(["bloom"]);
    expect(rateOf()).not.toBe(first);
    // Her light has rung on the flower already.
    expect(heard("beaming", { type: "half", flower: 0 })).toEqual([]);
  });

  it("the Sorting Machine: things roll off on the belt and drop into their box, and the lever is heard where there is one", () => {
    playing("sifting");
    expect(heard("sifting", { type: "send", thing: THING, yes: true })).toEqual(["belt"]);
    expect(heard("sifting", { type: "in", thing: THING, yes: true, left: 3 })).toEqual(["plop"]);
    const left = rateOf();
    expect(heard("sifting", { type: "in", thing: THING, yes: false, left: 2 })).toEqual(["plop"]);
    expect(rateOf()).not.toBe(left);
    playing("sifting", 3);
    expect(heard("sifting", { type: "send", thing: THING, yes: true })).toEqual(["lever", "belt"]);
    expect(heard("sifting", { type: "choose", card: 1 })).toEqual(["card"]);
  });
});

describe("the questions of the city's friends", () => {
  type Answered = Parameters<typeof answersCityCall>[0];
  const answers = (game: CityGameId, type: string) => answersCityCall({ game, event: { type } } as Answered);
  const settles = (game: CityGameId, type: string) => settlesCityCall({ game, event: { type } } as Answered);

  it("are old news once they are answered, and still to be heard after a try; the race asks none", () => {
    for (const id of CITY_GAMES) {
      const race = id === "hovering";
      expect(answers(id, "right"), id).toBe(!race);
      expect(answers(id, "other"), id).toBe(!race);
      expect(answers(id, "pick"), id).toBe(false);
      expect(settles(id, "right"), id).toBe(!race);
      expect(settles(id, "other"), id).toBe(false);
    }
  });
});

describe("the city's games with everything read aloud", () => {
  /** How a child plays: how long they look at a new question, how long they take over each thing, and whether they first let things run as they are. */
  interface Child {
    looks: number;
    every: number;
    tries: boolean;
  }
  const CHILDREN: Readonly<Record<string, Child>> = {
    quick: { looks: 0, every: 0.3, tries: false },
    "who tries things": { looks: 0.5, every: 0.8, tries: true },
    slow: { looks: 7, every: 3.5, tries: false },
  };

  interface Said {
    line: string;
    from: number;
    /** When it is over, and when it would have been. */
    until: number;
    full: number;
    /** Which thing that happened it tells of. */
    of: string | null;
  }
  interface Told {
    said: Said[];
    events: { type: string; at: number; line: string | null }[];
    status: string | undefined;
  }

  /** Plays one round through the store, a frame at a time, with the voice's own clock going along. */
  function playAloud(id: CityGameId, round: 1 | 2 | 3, child: Child | null, seconds = 150): Told {
    const told: Told = { said: [], events: [], status: undefined };
    const game = () => useGameStore.getState();
    vi.spyOn(voice, "aloud", "get").mockReturnValue(true);
    vi.mocked(voice.speak).mockImplementation((line: string) => {
      const last = told.said[told.said.length - 1];
      if (last) last.until = Math.min(last.until, Date.now());
      const until = Date.now() + sayingTime(line);
      told.said.push({ line, from: Date.now(), until, full: until, of: [...told.events].reverse().find((event) => event.line === line)?.type ?? null });
    });
    const off = gameEvents.on("activity-event", (activity) => {
      const words = game().activity ? activityWords(activity, game().activity!.game) : null;
      told.events.push({ type: activity.event.type, at: Date.now(), line: words ? (words.say ?? words.line) : null });
    });
    // The story's own words come before what is said of them, so the listener is put in front of the sound's.
    disconnect();
    disconnect = connectAudio();
    runtime.time = 0;
    game().startMinigame(id);
    for (let to = 1; to < round; to++) {
      useGameStore.setState({ activity: { ...game().activity!, status: "round-complete" } });
      vi.advanceTimersByTime(20_000);
      game().nextActivity();
    }
    let next = 0.8;
    let tries = 0;
    for (let t = 0; t < seconds; t += 1 / 30) {
      vi.advanceTimersByTime(1000 / 30);
      runtime.time += 1 / 30;
      const session = game().activity;
      if (!session || session.status !== "playing") break;
      const asked = told.events.filter(({ type }) => type === "ask").pop();
      const looking = asked !== undefined && Date.now() - asked.at < (child?.looks ?? 0) * 1000;
      const does = child && !looking ? byTouch(session.game as CityGame) : {};
      game().tickActivity(runtime.time, { steer: 0, throttle: 0, brake: 0, ...does.held, milo: { x: 0, z: 0 }, talking: id !== "hovering" && talking() });
      if (t < next || !child || looking) continue;
      next = t + child.every;
      if (child.tries && tries < 2 && does.press !== "go") {
        tries++;
        game().pressActivity("go");
      } else {
        if (does.press !== undefined) game().pressActivity(does.press);
        if (does.number !== undefined) game().answerActivity(does.number);
        if (does.tap !== undefined) game().tapActivity(does.tap);
      }
    }
    told.status = game().activity?.status;
    vi.advanceTimersByTime(20_000);
    off();
    return told;
  }
  const cutOff = (told: Told) => told.said.filter(({ until, full }) => until < full - 50);

  it.each(Object.keys(CHILDREN))("Gordon's bell is never talked over, for a child %s", (child) => {
    const { said, events, status } = playAloud("gearing", 3, CHILDREN[child]);
    expect(status).toBe("finished");
    const rings = events.filter(({ type }) => type === "ring" || type === "round");
    expect(rings.length).toBeGreaterThan(3);
    expect(rings.flatMap(({ at, type }) => said.filter(({ from, until }) => from <= at && at < until).map(({ line }) => `"${line}" over a ${type}`))).toEqual([]);
  });

  it.each(STANDING)("at %s no question is cut off, and a child who takes their time hears every one", (id) => {
    for (const round of [1, 2, 3] as const) {
      for (const child of Object.values(CHILDREN)) {
        const told = playAloud(id, round, child);
        expect(told.status, `round ${round}`).toMatch(/round-complete|finished/);
        expect(cutOff(told).filter(({ of }) => of === "ask" || of === "other").map(({ line }) => line), `round ${round}`).toEqual([]);
        if (child !== CHILDREN.slow) continue;
        const asked = told.events.filter(({ type }) => type === "ask");
        expect(told.said.filter(({ of }) => of === "ask").map(({ line }) => line), `round ${round}`).toEqual(asked.map(({ line }) => line));
      }
    }
  });

  it.each(STANDING)("at %s somebody who does nothing is told what to do, in full and never in the middle of something, and told again", (id) => {
    for (const round of [1, 2, 3] as const) {
      const told = playAloud(id, round, null, 60);
      expect(cutOff(told), `round ${round}`).toEqual([]);
      const reminded = told.events.filter(({ type }) => type === "remind");
      expect(reminded.length, `round ${round}`).toBeGreaterThanOrEqual(3);
      expect(told.said.filter(({ of }) => of === "remind").map(({ line }) => line), `round ${round}`).toEqual(reminded.map(({ line }) => line));
      // Not at once, and not after an age.
      const asked = told.events.find(({ type }) => type === "ask")!;
      expect(reminded[0].at - asked.at).toBeGreaterThan(8000);
      expect(reminded[0].at - asked.at).toBeLessThan(20_000);
    }
  });

  it("in the Hover Cup a bend and the canal are heard to their end, whoever is passed just then", () => {
    for (const round of [1, 2, 3] as const) {
      const told = playAloud("hovering", round, CHILDREN.quick, 220);
      expect(told.status, `round ${round}`).toMatch(/round-complete|finished/);
      const calls = told.events.filter(({ type }) => type === "bend" || type === "canal");
      expect(calls.length).toBeGreaterThan(2);
      const heard = told.said.filter(({ of }) => of === "bend" || of === "canal");
      // The very first may come while the game itself is still being told of.
      expect(heard.length, `round ${round}`).toBeGreaterThanOrEqual(calls.length - 1);
      expect(cutOff(told).filter(({ of }) => of !== "place").map(({ line }) => line), `round ${round}`).toEqual([]);
    }
  }, 30_000);

  it("in the Hover Cup a friend who has been passed is named only while nothing else is being said", () => {
    playing("hovering");
    const speak = vi.mocked(voice.speak);
    const say = (event: HoverCupEvent) => gameEvents.emit("activity-event", { game: "hovering", event });
    say({ type: "bend", way: "zigzag" });
    say({ type: "place", place: 1, was: 2, passed: "iris" });
    expect(speak.mock.calls.map(([line]) => line)).toEqual(["Zigzag! Left, then right, then left!"]);
    vi.advanceTimersByTime(5000);
    say({ type: "place", place: 1, was: 2, passed: "iris" });
    say({ type: "canal" });
    expect(speak.mock.calls.map(([line]) => line).slice(1)).toEqual(["Past Iris! First now!", "Here comes the canal! Press Hop!"]);
  });

  it("waits for nobody when nothing is read aloud", () => {
    vi.spyOn(voice, "aloud", "get").mockReturnValue(false);
    expect(talking()).toBe(false);
  });
});

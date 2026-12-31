import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startActivity, type ActivityEvent } from "@/game/logic/activities";
import { castleWords } from "@/game/logic/castleWords";
import { MINIGAMES } from "@/game/logic/minigames";
import { LETTERS } from "@/game/logic/moatLetters";
import { jobLine, joinedLine } from "@/game/logic/narration";
import { GAITS, IDLE_REINS, PONY, STRIDE, THANKS, standingPony, stepPony, type Gait, type Pony, type PonyEvent, type PonyWorld } from "@/game/logic/pony";
import type { OrderStep } from "@/game/logic/royalOrders";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { CASTLE_FRIENDS, GREAT_BRIDGE, NORTH_BRIDGE, PONY_PLACE, SHUTTERS } from "@/game/world/castle/layout";
import type { ActionGameId, LittleKind, NpcId } from "@/game/world/types";
import { ALL_WORLDS, getWorld } from "@/game/world/worlds";
import { WORD_GAMES, type WordGame } from "@/test/castleWordGames";
import { audio, SFX_IDS, type SfxId } from "./audio";
import { HOOFBEATS, Hooves, underHoof } from "./castleSounds";
import { connectAudio, sayingTime, talking } from "./director";
import { voice } from "./voice";

let disconnect: () => void;
const play = vi.spyOn(audio, "play").mockImplementation(() => {});
const setMusic = vi.spyOn(audio, "setMusic").mockImplementation(() => {});
const setEngine = vi.spyOn(audio, "setEngine").mockImplementation(() => {});
const speak = vi.spyOn(voice, "speak").mockImplementation(() => {});
const played = () => play.mock.calls.map(([id]) => id);
const game = () => useGameStore.getState();
const CASTLE = getWorld("castle");
const OTHERS = ALL_WORLDS.filter((world) => world.id !== "castle");

type Of<G extends ActionGameId> = Extract<ActivityEvent, { game: G }>["event"];

/** What one thing that happens in one of the castle's games sounds like, until all of it has been heard. */
function sounds<G extends ActionGameId>(id: G, event: Of<G>): string[] {
  play.mockClear();
  gameEvents.emit("activity-event", { game: id, event } as ActivityEvent);
  vi.advanceTimersByTime(3000);
  return played();
}

beforeEach(() => {
  vi.useFakeTimers();
  useProgressStore.getState().travel("castle");
  useGameStore.setState({ phase: "playing", activity: null, drive: null, dialog: null, nearKart: false, celebrations: [] });
  disconnect = connectAudio();
  play.mockClear();
  setMusic.mockClear();
  setEngine.mockClear();
  speak.mockReset();
});
afterEach(() => {
  disconnect();
  useGameStore.setState({ activity: null, drive: null, phase: "menu" });
  useProgressStore.getState().reset();
  vi.useRealTimers();
});

describe("the sounds of Storybook Castle", () => {
  it("has a tune of its own", () => {
    disconnect();
    setMusic.mockClear();
    disconnect = connectAudio();
    expect(setMusic.mock.calls).toEqual([["music-castle"]]);
  });

  it("each friend says hello with a sound no other friend has", () => {
    const hello = (speaker: NpcId) => {
      play.mockClear();
      gameEvents.emit("dialog-line", { speaker, text: "Hello!" });
      const [sound, ...more] = played();
      expect(more, speaker).toEqual([]);
      gameEvents.emit("dialog-closed", {});
      return sound;
    };
    const others = new Set(OTHERS.flatMap((world) => world.npcs.map((friend) => hello(friend.id))));
    const own = CASTLE_FRIENDS.map(hello);
    expect(own).toEqual(["burble", "aroom", "prrow", "whoop", "peeow", "awoo", "mip"]);
    expect(new Set(own).size).toBe(7);
    expect(own.filter((sound) => others.has(sound))).toEqual([]);
  });

  it("a dragonet peeps in a voice of its own, neither shrill nor gruff", () => {
    const rate = (kind: LittleKind) => {
      play.mockClear();
      gameEvents.emit("little-one-found", { id: "x", name: "Toasty", kind, count: 1, total: 5 });
      expect(played()).toEqual(["peep"]);
      return play.mock.lastCall![1]?.rate ?? 1;
    };
    const all = new Set(OTHERS.map((world) => rate(world.mission.kind)));
    expect(all.has(rate("dragonet"))).toBe(false);
    expect(rate("dragonet")).toBeGreaterThan(0.75);
    expect(rate("dragonet")).toBeLessThan(1.5);
  });

  it("a window opens with a sound of its own, and the two halves of its word are said and joined before the count", () => {
    for (const spot of SHUTTERS) {
      vi.advanceTimersByTime(20_000);
      play.mockClear();
      speak.mockClear();
      gameEvents.emit("job-done", { id: spot.id, kind: "open", count: 2, total: 6 });
      expect(played()).toEqual(["shutters"]);
      expect(speak.mock.calls.map(([line]) => line)).toEqual([[joinedLine(spot.id), jobLine("open", 2, 6)].filter(Boolean).join(" ")]);
      expect(speak.mock.lastCall![0].toLowerCase()).toContain(`${spot.word.left}${spot.word.right}`);
    }
    const [{ id }] = SHUTTERS;
    const counts = [1, 2, 3, 4, 5, 6].filter((count) => jobLine("open", count, 6));
    expect(counts.length).toBeGreaterThan(0);
    for (const count of counts) {
      vi.advanceTimersByTime(20_000);
      gameEvents.emit("job-done", { id, kind: "open", count, total: 6 });
      expect(speak.mock.lastCall![0]).toBe(`${joinedLine(id)} ${jobLine("open", count, 6)}`);
    }
  });

  it("a job of another world is counted as it always was", () => {
    gameEvents.emit("job-done", { id: "garden-props-1", kind: "prop", count: 2, total: 6 });
    expect(speak.mock.calls.map(([line]) => line)).toEqual([jobLine("prop", 2, 6)].filter(Boolean));
  });

  it("Esme's bubble closes round Milo, is asked down with a small bloop, and pops softly", () => {
    const heard = (what: "bubble-in" | "bubble-down" | "bubble-out", with_: object) => {
      play.mockClear();
      gameEvents.emit(what, with_ as never);
      return played();
    };
    expect(heard("bubble-in", { from: "den", to: "courtyard" })).toEqual(["bubbleon"]);
    expect(heard("bubble-down", { to: "courtyard" })).toEqual(["bloop"]);
    expect(heard("bubble-out", { at: "courtyard" })).toEqual(["bubbleoff"]);
  });

  it("no sound has the name of another", () => {
    expect(new Set(SFX_IDS).size).toBe(SFX_IDS.length);
  });
});

describe("Domino, who is a friend and not a machine", () => {
  /** Somewhere on the castle's grass, and a wide flat field with nothing in her way. */
  const LAWN = { x: 40, z: 30 };
  const FIELD: PonyWorld = { support: () => 2, ground: () => 2, surface: () => "road", deepWater: -0.75, obstacles: [], hurdles: [] };

  /** Domino as she is at one moment. */
  function seen(x: number, y: number, z: number, gait: Gait, stride: number, airborne = false): Pony {
    const { kart, mind } = standingPony({ x, z, yaw: 0 }, FIELD);
    return { kart: { ...kart, y, airborne }, mind: { ...mind, gait, stride } };
  }

  it("whickers as Milo gets up; and is given her two pats, and three bites of an apple, when he gets down", () => {
    gameEvents.emit("kart-in", {});
    vi.advanceTimersByTime(5000);
    expect(played()).toEqual(["whicker"]);
    play.mockClear();
    const began = Date.now();
    const heard: [string, number][] = [];
    play.mockImplementation((id) => void heard.push([id, Math.round(Date.now() - began)]));
    gameEvents.emit("kart-out", {});
    vi.advanceTimersByTime(5000);
    play.mockImplementation(() => {});
    expect(heard.map(([id]) => id)).toEqual(["patpat", "apple", "apple", "apple"]);
    // She bites when she is seen to.
    expect(heard.slice(1).map(([, at]) => at / 1000)).toEqual([...THANKS.bites]);
    expect(heard[0][1]).toBeLessThan(THANKS.bites[0] * 1000 - 200);
  });

  it("leaves the rest of the apple unheard when Milo gets up again before it is eaten", () => {
    gameEvents.emit("kart-out", {});
    vi.advanceTimersByTime(1000);
    play.mockClear();
    gameEvents.emit("kart-in", {});
    vi.advanceTimersByTime(5000);
    expect(played()).toEqual(["whicker"]);
  });

  it("a kart of another world still starts up and putters to a stop", () => {
    useProgressStore.getState().travel("canyon");
    play.mockClear();
    gameEvents.emit("kart-in", {});
    gameEvents.emit("kart-out", {});
    vi.advanceTimersByTime(5000);
    expect(played()).toEqual(["rev", "putter"]);
  });

  const said: [PonyEvent, string[]][] = [
    [{ type: "gait", gait: "trot", up: true }, []],
    [{ type: "leap", id: "a", kind: "log", clean: false }, ["jump"]],
    [{ type: "leap", id: "a", kind: "log", clean: true }, ["jump", "chime"]],
    [{ type: "hop" }, ["jump"]],
    [{ type: "land", id: "a", clean: true }, ["hoofland"]],
    [{ type: "land", id: null, clean: false }, ["hoofland"]],
    [{ type: "late", id: "a", kind: "log" }, ["whicker"]],
    [{ type: "over", id: "a", kind: "log" }, []],
    [{ type: "bump", x: 0, z: 0, speed: 5 }, ["patpat"]],
    [{ type: "shy", x: 0, z: 0 }, ["whicker"]],
  ];
  it.each(said)("%j sounds of her, never of a machine", (event, expected) => {
    play.mockClear();
    gameEvents.emit("pony-event", event);
    vi.advanceTimersByTime(3000);
    expect(played()).toEqual(expected);
    // And just the same in the two games played on her back.
    expect(sounds("galloping", { type: "pony", event })).toEqual(expected);
    expect(sounds("reading", { type: "pony", event })).toEqual(expected);
  });

  interface Heard {
    id: SfxId;
    at: number;
  }

  /** She goes straight on over the field with the reins held one way: when each hoof is heard, and how she went. */
  function ride(seconds: number, throttle: number, fps: number): { heard: Heard[]; steps: { gait: Gait; stride: number; at: number }[] } {
    const hooves = new Hooves();
    const heard: Heard[] = [];
    const steps: { gait: Gait; stride: number; at: number }[] = [];
    let pony = standingPony({ ...LAWN, yaw: 0 }, FIELD);
    for (let frame = 1; frame <= seconds * fps; frame++) {
      const at = frame / fps;
      pony = stepPony(pony, { ...IDLE_REINS, throttle }, 1 / fps, FIELD).pony;
      for (const [id, , after = 0] of hooves.step(pony, at)) heard.push({ id, at: at + after / 1000 });
      steps.push({ gait: pony.mind.gait, stride: pony.mind.stride, at });
    }
    return { heard, steps };
  }

  /** Milo rides her about the castle: what is heard of it, through the game itself. */
  function rideAbout(seconds: number, throttle: number, fps = 60): Heard[] {
    const heard: Heard[] = [];
    const milo = { x: PONY_PLACE.x, z: PONY_PLACE.z };
    runtime.time = 100;
    game().tickDrive(runtime.time, IDLE_REINS, milo);
    game().hopKart();
    expect(game().drive!.mode).not.toBe("parked");
    vi.advanceTimersByTime(3000);
    play.mockImplementation((id) => void heard.push({ id, at: Date.now() / 1000 }));
    for (let frame = 0; frame < seconds * fps; frame++) {
      vi.advanceTimersByTime(1000 / fps);
      runtime.time += 1 / fps;
      game().tickDrive(runtime.time, { ...IDLE_REINS, throttle }, milo);
    }
    play.mockImplementation(() => {});
    return heard;
  }

  it("clip-clops along as Milo rides her about, stops when she stops, and never hums: there is no engine in her", () => {
    const heard = rideAbout(4, PONY.tops.walk / PONY.tops.gallop);
    const every = STRIDE.walk / PONY.tops.walk / 4;
    const hooves = heard.filter(({ id }) => id === "hoof").slice(-10);
    expect(hooves).toHaveLength(10);
    for (let i = 1; i < 10; i++) expect(Math.abs(hooves[i].at - hooves[i - 1].at - every)).toBeLessThan(0.008);
    for (let i = 0; i < 120; i++) {
      vi.advanceTimersByTime(1000 / 60);
      runtime.time += 1 / 60;
      game().tickDrive(runtime.time, { ...IDLE_REINS, brake: i < 20 ? 1 : 0 }, LAWN);
    }
    play.mockClear();
    vi.advanceTimersByTime(3000);
    expect(played()).toEqual([]);
    expect(setEngine.mock.calls.filter(([engine]) => engine !== null)).toEqual([]);
  });

  it("is quiet while the game is paused, and in the games played standing up", () => {
    rideAbout(3, PONY.tops.trot / PONY.tops.gallop);
    useGameStore.setState({ phase: "paused" });
    play.mockClear();
    vi.advanceTimersByTime(5000);
    expect(played()).toEqual([]);
  });

  it("is heard in the Gallop too", () => {
    game().startMinigame("galloping");
    play.mockClear();
    for (let frame = 0; frame < 60 * 8; frame++) {
      vi.advanceTimersByTime(1000 / 60);
      runtime.time += 1 / 60;
      game().tickActivity(runtime.time, { ...IDLE_REINS, throttle: 1, milo: LAWN });
    }
    expect(played()).toContain("hoof");
    expect(played()).toContain("hoofcanter");
    expect(setEngine.mock.calls.filter(([engine]) => engine !== null)).toEqual([]);
  });

  it("each gait has its beat: four at a walk, two at a trot, and a stride at a time at a canter and at a gallop", () => {
    const beats = (gait: Gait) => HOOFBEATS[gait].at;
    expect(beats("walk")).toEqual([0, 0.25, 0.5, 0.75]);
    expect(beats("trot")).toEqual([0, 0.5]);
    expect(beats("canter")).toEqual([0]);
    expect(beats("gallop")).toEqual([0]);
    expect(new Set([HOOFBEATS.trot.sound, HOOFBEATS.canter.sound, HOOFBEATS.gallop.sound]).size).toBe(3);
    // And the faster she goes the more there is of it.
    for (let i = 2; i < GAITS.length; i++) expect(HOOFBEATS[GAITS[i]].volume, GAITS[i]).toBeGreaterThan(HOOFBEATS[GAITS[i - 1]].volume);
  });

  it.each([
    ["walk", 30],
    ["walk", 60],
    ["trot", 30],
    ["trot", 60],
    ["canter", 30],
    ["canter", 120],
    ["gallop", 30],
    ["gallop", 60],
    ["gallop", 144],
  ] as const)("her hooves keep even time at a %s, at %i pictures a second", (gait, fps) => {
    const { heard, steps } = ride(12, PONY.tops[gait] / PONY.tops.gallop, fps);
    const from = steps.find((step) => step.gait === gait)!.at + 5;
    const steady = heard.filter((hoof) => hoof.at > from);
    const { at, sound } = HOOFBEATS[gait];
    const every = STRIDE[gait] / PONY.tops[gait] / at.length;
    expect(steady.length, "how many are heard").toBeGreaterThan(1.8 / every);
    expect(new Set(steady.map((hoof) => hoof.id))).toEqual(new Set([sound]));
    const apart = steady.slice(1).map((hoof, i) => hoof.at - steady[i].at);
    // A hundredth of a second out is not to be heard; two are a limp.
    expect(Math.max(...apart.map((time) => Math.abs(time - every))), `${apart.map((time) => Math.round(time * 1000)).join(" ")} for ${Math.round(every * 1000)}`).toBeLessThan(0.008);
  });

  it("they fall as her feet are seen to come down", () => {
    const { heard, steps } = ride(8, PONY.tops.walk / PONY.tops.gallop, 60);
    const hooves = heard.filter(({ at }) => at > 3 && at < 7.9);
    expect(hooves.length).toBeGreaterThan(25);
    for (const hoof of hooves) {
      const next = steps.findIndex((step) => step.at >= hoof.at);
      const [a, b] = [steps[next - 1], steps[next]];
      const stride = a.stride + ((hoof.at - a.at) / (b.at - a.at)) * (b.stride - a.stride);
      const off = Math.abs(stride * 4 - Math.round(stride * 4)) / 4;
      expect(off * (STRIDE.walk / PONY.tops.walk), "seconds from the nearest foot").toBeLessThan(0.02);
    }
  });

  it("no hoof is heard standing still, in the air, or once Milo is down; and never the same one twice", () => {
    const hooves = new Hooves();
    let now = 10;
    const at = (stride: number | null, gait: Gait = "trot", up = false) => {
      now += 1 / 60;
      return hooves.step(stride === null ? null : seen(LAWN.x, 5, LAWN.z, gait, stride, up), now).length;
    };
    expect(at(3.2)).toBe(0);
    expect(at(3.2)).toBe(0);
    // Two beats of a trot are half a stride apart: each is heard once, however small the steps.
    let count = 0;
    for (let stride = 3.2; stride <= 5.2 + 1e-9; stride += 0.01) count += at(stride);
    expect(count).toBe(4);
    // In the air there are none, and none are made up for when she is down.
    for (let stride = 5.2; stride < 6.6; stride += 0.02) expect(at(stride, "gallop", true)).toBe(0);
    expect(at(6.62, "canter")).toBe(0);
    expect(at(null)).toBe(0);
    // Somebody else's strides, or the next ride's, are not made up for either.
    expect(at(40.3, "walk")).toBe(0);
    expect(at(40.31, "walk")).toBeLessThanOrEqual(1);
  });

  it("they ring on the stone of the great bridge, sound hollow on the wooden one, and splash in the brook", () => {
    expect(underHoof({ x: GREAT_BRIDGE.x, y: 4, z: GREAT_BRIDGE.z })).toBe("stone");
    expect(underHoof({ x: NORTH_BRIDGE.x, y: 4, z: NORTH_BRIDGE.z })).toBe("wood");
    expect(underHoof({ x: LAWN.x, y: 2, z: LAWN.z })).toBe("turf");
    const sea = CASTLE.config.seaLevel;
    expect(underHoof({ x: LAWN.x, y: sea - 0.3, z: LAWN.z })).toBe("water");
    // The bridges are high and dry over the moat.
    expect(underHoof({ x: GREAT_BRIDGE.x, y: sea - 0.3, z: GREAT_BRIDGE.z })).toBe("stone");
    const trot = (x: number, y: number, z: number) => {
      const hooves = new Hooves();
      hooves.step(seen(x, y, z, "trot", 1.4), 1);
      return hooves.step(seen(x, y, z, "trot", 1.52), 1.05);
    };
    const [[turf, soft]] = trot(LAWN.x, 2, LAWN.z);
    const [[stone, ringing]] = trot(GREAT_BRIDGE.x, 4, GREAT_BRIDGE.z);
    const [[wood, hollow]] = trot(NORTH_BRIDGE.x, 4, NORTH_BRIDGE.z);
    expect([turf, stone, wood]).toEqual(["hoof", "hoof", "hoof"]);
    expect(ringing!.rate!).toBeGreaterThan(soft!.rate! * 1.1);
    expect(hollow!.rate!).toBeLessThan(soft!.rate! * 0.9);
    expect(trot(LAWN.x, sea - 0.3, LAWN.z).map(([id]) => id)).toContain("splash");
    // Each hoof in the water is heard, though one follows the other fast.
    for (const [id, options] of trot(LAWN.x, sea - 0.3, LAWN.z)) if (id === "splash") expect(options!.each).toBe(true);
  });
});

describe("the castle's six games", () => {
  const step: OrderStep = { do: "stop", where: "barrel" };

  it("every one ends with the horns on the gate tower, and help comes without a sound", () => {
    expect(sounds("galloping", { type: "finish", place: 3 })).toEqual(["herald"]);
    for (const id of ["reading", "spelling", "rhyming", "telling", "shelving"] as const) {
      expect(sounds(id, { type: "finish" }), id).toEqual(["herald"]);
      expect(sounds(id, { type: "glow" }), id).toEqual([]);
      expect(sounds(id, { type: "remind" }), id).toEqual([]);
      expect(sounds(id, { type: "done", passed: true }), id).toEqual([]);
    }
  });

  it("a question calls out, the right answer chimes, and another one makes the same gentle sound as everywhere", () => {
    const asks: string[][] = [
      sounds("reading", { type: "order", order: { steps: [step] }, first: true }),
      sounds("spelling", { type: "ask", word: "cat", first: true, lead: null }),
      sounds("rhyming", { type: "ask", task: "hang", word: "cat", offers: ["hat", "dog", "sun", "bat"], first: true }),
      sounds("telling", { type: "ask", story: "hat", count: 3, first: true }),
      sounds("shelving", { type: "ask", task: "first", book: "Ant", first: true }),
    ];
    for (const ask of asks) expect(ask).toContain("callout");
    const rights: string[][] = [
      sounds("reading", { type: "right", did: step, left: 2 }),
      sounds("spelling", { type: "spelled", word: "cat", parts: ["c", "a", "t"], right: 1, left: 2 }),
      sounds("rhyming", { type: "up", word: "hat", with: "cat", left: 1 }),
      sounds("rhyming", { type: "down", word: "dog", others: ["hat", "bat", "cat"] }),
      sounds("telling", { type: "whole", story: "hat", right: 1, left: 1 }),
      sounds("shelving", { type: "shelved", task: "first", shelf: ["Ant", "Bee"], right: 1, left: 1 }),
    ];
    for (const right of rights) expect(right).toContain("correct");
    const others: string[][] = [
      sounds("reading", { type: "other", did: step }),
      sounds("reading", { type: "early", did: step }),
      sounds("spelling", { type: "plop", row: 0, column: 1, letters: "b", have: "", word: "cat" }),
      sounds("rhyming", { type: "apart", task: "hang", word: "dog", with: "cat" }),
      sounds("telling", { type: "later", line: "Then it rained.", hung: 0, count: 3 }),
      sounds("shelving", { type: "later", task: "first", book: "Zoo", sooner: "Ant" }),
      sounds("shelving", { type: "gap", book: "Zoo", side: "after", beside: "Ant" }),
    ];
    for (const other of others) {
      expect(other).toContain("tryagain");
      expect(other).not.toContain("correct");
    }
  });

  it("each letter of a word rings higher than the last, just as Milo lands on it", () => {
    const heard: { id: string; rate: number; at: number }[] = [];
    [2, 1, 0].forEach((left, row) => {
      const began = Date.now();
      play.mockImplementation((id, options) => void heard.push({ id, rate: options?.rate ?? 1, at: (Date.now() - began) / 1000 }));
      gameEvents.emit("activity-event", { game: "spelling", event: { type: "hop", row, column: 1, letters: "a", left } });
      vi.advanceTimersByTime(3000);
    });
    play.mockImplementation(() => {});
    const stones = heard.filter(({ id }) => id === "stone");
    expect(stones).toHaveLength(3);
    expect(stones[1].rate).toBeGreaterThan(stones[0].rate * 1.05);
    expect(stones[2].rate).toBeGreaterThan(stones[1].rate * 1.05);
    for (const { at } of stones) expect(Math.abs(at - LETTERS.hop)).toBeLessThan(0.07);
    // He is heard to leave the last one, too.
    expect(heard.filter(({ id, at }) => id === "jump" && at === 0)).toHaveLength(3);
  });

  it("a stone further on is answered softly, as every press that can do nothing just now", () => {
    expect(sounds("spelling", { type: "far", have: "c" })).toEqual(["boop"]);
    expect(play.mock.lastCall![1]!.volume).toBeLessThan(1);
  });

  it("a verse, a story and a shelf that are whole have a harp drawn up under them, and each picture of the story turns a page", () => {
    expect(sounds("rhyming", { type: "verse", family: "at", right: 1, left: 2 })).toEqual(["harp"]);
    expect(sounds("telling", { type: "whole", story: "hat", right: 1, left: 1 })).toContain("harp");
    expect(sounds("shelving", { type: "shelved", task: "first", shelf: ["Ant", "Bee"], right: 1, left: 1 })).toContain("harp");
    expect(sounds("telling", { type: "tell", picture: 1, line: "Then it rained." })).toEqual(["page"]);
  });

  it("banners unroll, pictures are hung and books slide home, one a little higher than the last", () => {
    expect(sounds("rhyming", { type: "up", word: "hat", with: "cat", left: 1 })).toContain("unroll");
    expect(sounds("telling", { type: "hang", picture: 0, line: "Then it rained.", left: 2 })).toContain("unroll");
    const rates = [0, 1, 2].map((place) => {
      sounds("shelving", { type: "shelve", book: "Ant", place, left: 3 - place });
      expect(played()).toContain("shelve");
      return play.mock.calls.find(([id]) => id === "ding")![1]!.rate!;
    });
    expect(rates[1]).toBeGreaterThan(rates[0]);
    expect(rates[2]).toBeGreaterThan(rates[1]);
  });

  it("in the Gallop a jump is called out, a lap rings and the last one rings its bell, and nobody passes with a roar", () => {
    expect(sounds("galloping", { type: "ready" })).toEqual(["whicker"]);
    expect(sounds("galloping", { type: "go" })).toEqual(["boop"]);
    expect(sounds("galloping", { type: "call" })).toEqual(["callout"]);
    expect(sounds("galloping", { type: "lap", lap: 1, left: 2 })).toEqual(["lap"]);
    expect(sounds("galloping", { type: "lap", lap: 2, left: 1 })).toEqual(["ding"]);
    expect(sounds("galloping", { type: "passed", rider: "leo" })).toEqual(["swish"]);
    expect(sounds("galloping", { type: "wide" })).toEqual(["rustle"]);
    expect(sounds("galloping", { type: "astray" })).toEqual(["tryagain"]);
    expect(sounds("galloping", { type: "waiting" })).toEqual([]);
    expect(sounds("galloping", { type: "home", rider: "leo", place: 1 })).toEqual([]);
  });

  it("a child who goes on before the cheer is over hears a tap, as from any button", () => {
    for (const { id } of WORD_GAMES) expect(sounds(id as "rhyming", { type: "onward" }), id).toEqual(["tap"]);
  });

  it("plays only sounds there are", () => {
    for (const { sound } of Object.values(HOOFBEATS)) expect(SFX_IDS).toContain(sound);
  });
});

/** Every line that is said, with when it began and when it is over: a line said while another is still going cuts it off. */
interface Said {
  line: string;
  from: number;
  until: number;
  whole: boolean;
}

describe("the castle's words, read aloud", () => {
  const aloud = vi.spyOn(voice, "aloud", "get");
  let said: Said[];
  const FRAME = 1 / 60;

  beforeEach(() => {
    aloud.mockReturnValue(true);
    said = [];
    speak.mockImplementation((line: string) => {
      const last = said[said.length - 1];
      const now = Date.now();
      if (last && last.until > now) Object.assign(last, { until: now, whole: false });
      said.push({ line, from: now, until: now + sayingTime(line), whole: true });
    });
  });
  const lines = () => said.map(({ line }) => line);

  const begin = (id: ActionGameId, round = 1) => {
    const now = runtime.time;
    useGameStore.setState({ activity: { id, round, game: startActivity(id, round, 5, now), status: "playing", leaving: false } as never });
  };

  it.each([
    ["reading", { type: "order", order: null, first: false }, { type: "right", did: { do: "stop", where: "barrel" }, left: 2 }],
    ["spelling", { type: "ask", word: "dog", first: false, lead: null }, { type: "spelled", word: "dog", parts: ["d", "o", "g"], right: 1, left: 2 }],
    ["rhyming", { type: "ask", task: "odd", word: null, first: false }, { type: "verse", family: "at", right: 1, left: 2 }],
    ["telling", { type: "ask", story: "hat", count: 3, first: false }, { type: "whole", story: "hat", right: 1, left: 1 }],
    ["shelving", { type: "ask", task: "first", book: null, first: false }, { type: "shelved", task: "first", shelf: ["apple"], right: 1, left: 1 }],
  ] as const)("%s: a question that is answered before it has been heard is old news", (id, question, answer) => {
    begin(id);
    const event = (what: object) => gameEvents.emit("activity-event", { game: id, event: what } as never);
    event({ type: "remind" });
    const before = lines().length;
    expect(before).toBe(1);
    vi.advanceTimersByTime(100);
    event(question);
    expect(lines()).toHaveLength(before);
    event(answer);
    vi.advanceTimersByTime(20_000);
    const { line, say } = castleWords({ game: id, event: question } as never, game().activity!.game)!;
    expect(lines(), "the question").not.toContain(say ?? line);
    expect(lines(), "the answer").toHaveLength(before + 1);
  });

  it("in the Gallop, who is passed is said only when nothing else is: Leo's calls to jump come first", () => {
    begin("galloping");
    const event = (what: object) => gameEvents.emit("activity-event", { game: "galloping", event: what } as never);
    event({ type: "passed", rider: "percy" });
    expect(lines()).toHaveLength(1);
    expect(lines()[0]).toMatch(/Percy/);
    vi.advanceTimersByTime(20_000);
    event({ type: "call" });
    vi.advanceTimersByTime(300);
    event({ type: "passed", rider: "esme" });
    vi.advanceTimersByTime(20_000);
    expect(lines()).toHaveLength(2);
    expect(said.every(({ whole }) => whole)).toBe(true);
    // And it makes way for the next call.
    event({ type: "passed", rider: "esme" });
    vi.advanceTimersByTime(300);
    event({ type: "call" });
    expect(lines()).toHaveLength(4);
    expect(said[3].from - said[2].from).toBe(300);
  });

  describe("a word that is asked for", () => {
    const ask = (text: string) => gameEvents.emit("say", { text });
    const event = (id: ActionGameId, what: object) => gameEvents.emit("activity-event", { game: id, event: what } as never);
    const RIGHT = { type: "right", did: { do: "stop", where: "barrel" }, left: 2 };

    it("is said at once, whoever is talking", () => {
      begin("reading");
      gameEvents.emit("minigame-started", { id: "reading", round: 1, instruction: MINIGAMES.reading.instruction });
      vi.advanceTimersByTime(500);
      ask("Trot to the well.");
      expect(lines()).toEqual([MINIGAMES.reading.instruction, "Trot to the well."]);
      expect(said[1].from - said[0].from).toBe(500);
    });

    it("is never talked over: what a friend says meanwhile comes after it, or is let go", () => {
      begin("reading");
      ask("Trot to the well, and then jump the log.");
      vi.advanceTimersByTime(300);
      event("reading", { type: "remind" });
      vi.advanceTimersByTime(300);
      event("reading", RIGHT);
      vi.advanceTimersByTime(300);
      event("reading", { type: "order", order: null, first: false });
      vi.advanceTimersByTime(20_000);
      expect(said[0].whole).toBe(true);
      expect(lines()[0]).toBe("Trot to the well, and then jump the log.");
      expect(lines()[lines().length - 1]).toBe("Here is another order!");
      expect(said.every(({ whole }) => whole)).toBe(true);
    });

    it("has what is said of the child's answer come after it, and the words of a reward card too", () => {
      begin("spelling");
      ask("Dog!");
      vi.advanceTimersByTime(200);
      event("spelling", { type: "plop", row: 0, column: 1, letters: "u", have: "d", word: "dog" });
      vi.advanceTimersByTime(20_000);
      expect(lines()).toHaveLength(2);
      expect(said.every(({ whole }) => whole)).toBe(true);
      ask("Dog!");
      vi.advanceTimersByTime(200);
      gameEvents.emit("celebration", { kind: "badge", title: "A new sticker!", subtitle: "Stone Speller" });
      vi.advanceTimersByTime(20_000);
      expect(lines()).toHaveLength(4);
      expect(lines()[3]).toMatch(/sticker/);
      expect(said.every(({ whole }) => whole)).toBe(true);
    });

    it("lets a friend's question that was waiting be heard after it", () => {
      begin("spelling");
      event("spelling", { type: "spelled", word: "cat", parts: ["c", "a", "t"], right: 1, left: 2 });
      vi.advanceTimersByTime(200);
      event("spelling", { type: "ask", word: "dog", first: false, lead: null });
      vi.advanceTimersByTime(200);
      ask("Dog!");
      vi.advanceTimersByTime(20_000);
      expect(lines().slice(1, 2)).toEqual(["Dog!"]);
      expect(lines()).toHaveLength(3);
      expect(lines()[2]).toMatch(/^Now spell the word/);
      expect(said.slice(1).every(({ whole }) => whole)).toBe(true);
    });

    describe("while a friend is still saying what to do", () => {
      const QUESTION = { type: "ask", task: "hang", word: "king", offers: ["ring", "bug", "fan", "wing"], first: false };
      const WORDS = "King. Ring, bug, fan, wing.";
      /** Percy asks, and before he is done the child presses the speaker. */
      const cutShort = () => {
        begin("rhyming");
        event("rhyming", QUESTION);
        vi.advanceTimersByTime(300);
        ask(WORDS);
      };

      it("has the friend say it again afterwards, whole: a child who cannot read would not know what to do", () => {
        cutShort();
        vi.advanceTimersByTime(20_000);
        expect(lines()).toHaveLength(3);
        expect(lines()[0]).toMatch(/rhyme with king/);
        expect(lines().slice(1)).toEqual([WORDS, lines()[0]]);
        expect(said.map(({ whole }) => whole)).toEqual([false, true, true]);
      });

      it("has what a game begins with said again too", () => {
        begin("reading");
        gameEvents.emit("minigame-started", { id: "reading", round: 1, instruction: MINIGAMES.reading.instruction });
        vi.advanceTimersByTime(500);
        ask("Trot to the well.");
        vi.advanceTimersByTime(20_000);
        expect(lines()).toEqual([MINIGAMES.reading.instruction, "Trot to the well.", MINIGAMES.reading.instruction]);
      });

      it("has what was waiting its turn said in its place: that is what is to be done now", () => {
        begin("rhyming");
        gameEvents.emit("minigame-started", { id: "rhyming", round: 1, instruction: MINIGAMES.rhyming.instruction });
        event("rhyming", QUESTION);
        vi.advanceTimersByTime(300);
        ask(WORDS);
        vi.advanceTimersByTime(20_000);
        expect(lines().slice(0, 2)).toEqual([MINIGAMES.rhyming.instruction, WORDS]);
        expect(lines()).toHaveLength(3);
        expect(lines()[2]).toMatch(/rhyme with king/);
      });

      it("has it said only once more, however often the speaker is pressed", () => {
        cutShort();
        for (let i = 0; i < 3; i++) {
          vi.advanceTimersByTime(300);
          ask(WORDS);
        }
        vi.advanceTimersByTime(20_000);
        expect(lines().slice(1)).toEqual([WORDS, WORDS, WORDS, WORDS, lines()[0]]);
      });

      it("does not have it said again once it has been heard, or once the child has done it", () => {
        begin("rhyming");
        event("rhyming", QUESTION);
        vi.advanceTimersByTime(20_000);
        ask(WORDS);
        vi.advanceTimersByTime(20_000);
        expect(lines()).toHaveLength(2);
        said = [];
        cutShort();
        vi.advanceTimersByTime(300);
        event("rhyming", { type: "right", word: "ring" });
        vi.advanceTimersByTime(20_000);
        expect(lines().filter((line) => /^Find two/.test(line))).toHaveLength(1);
      });

      it("lets go of what was only being said of an answer", () => {
        begin("rhyming");
        event("rhyming", { type: "up", word: "ring", with: "king", left: 1 });
        vi.advanceTimersByTime(300);
        ask(WORDS);
        vi.advanceTimersByTime(20_000);
        expect(lines()).toHaveLength(2);
        expect(lines()[1]).toBe(WORDS);
      });
    });

    it("begins again when it is asked for again", () => {
      begin("rhyming");
      ask("Hat, dog, sun, bat.");
      vi.advanceTimersByTime(400);
      ask("Hat, dog, sun, bat.");
      vi.advanceTimersByTime(20_000);
      expect(lines()).toHaveLength(2);
      expect(said[1].whole).toBe(true);
    });

    it("outside the games it is said as it always was", () => {
      ask("Rain. Bow.");
      vi.advanceTimersByTime(100);
      ask("Rainbow!");
      expect(lines()).toEqual(["Rain. Bow.", "Rainbow!"]);
    });
  });

  /** Plays rounds of a word game through the store, a frame at a time, with the voice's own clock going along. */
  function playAloud(play: WordGame, rounds: number, { muddled = false, pause = 1.2, speaker = false, onward = false }: { muddled?: boolean; pause?: number; speaker?: boolean; onward?: boolean } = {}) {
    const events: { event: { type: string; line?: string; first?: boolean }; at: number; line: string | null }[] = [];
    const off = gameEvents.on("activity-event", (activity) => {
      const words = castleWords(activity, game().activity!.game);
      events.push({ event: activity.event as never, at: Date.now(), line: words ? (words.say ?? words.line) : null });
    });
    const asked: number[] = [];
    const offSay = gameEvents.on("say", () => void asked.push(Date.now()));
    runtime.time = 0;
    game().startMinigame(play.id);
    let wait = 0;
    let wrong = 0;
    let turn = "";
    for (let t = 0; t < 900 && rounds > 0; t += FRAME) {
      vi.advanceTimersByTime(FRAME * 1000);
      runtime.time += FRAME;
      game().tickActivity(runtime.time, { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 }, talking: talking() });
      const session = game().activity!;
      if (session.status !== "playing") {
        rounds--;
        vi.advanceTimersByTime(20_000);
        if (rounds > 0) game().nextActivity();
        continue;
      }
      const state = session.game.state as unknown as ReturnType<WordGame["start"]>;
      if (state.phase !== "play") {
        // A child who wants to go on presses the big button as soon as the cheer has been seen, and once a second after that.
        if (onward && state.phase === "rest" && t >= wait) {
          game().pressActivity("go");
          wait = t + 1;
        } else if (!onward) wait = t + pause;
        continue;
      }
      if (t < wait) continue;
      const next = play.next(state);
      if (next === null) continue;
      wait = t + pause;
      if (speaker && turn !== `${state.round} ${state.right}`) {
        turn = `${state.round} ${state.right}`;
        game().interact();
        continue;
      }
      const other = muddled && wrong < 1 ? play.open(state).findIndex((free, at) => free && !play.fits(state, at)) : -1;
      const to = other >= 0 ? other : next;
      wrong = other >= 0 ? wrong + 1 : 0;
      game().answerActivity(to);
    }
    off();
    offSay();
    expect(rounds, "the rounds are played to their end").toBe(0);
    return { events, asked };
  }

  /** What was cut off, other than by a child who asked for something to be read. */
  const cutOff = (asked: number[]) => said.filter(({ whole, until }) => !whole && !asked.includes(until)).map(({ line }) => line);

  describe.each(WORD_GAMES.map((play) => [play.id, play] as const))("%s", (_id, play) => {
    it.each([
      ["who knows it", {}],
      ["who tries another first", { muddled: true }],
      ["in a hurry", { pause: 0.45 }],
      ["who has everything read to them", { speaker: true }],
    ] as const)("says every question, verse and story whole, in all three rounds, to a child %s", (_who, how) => {
      const { events, asked } = playAloud(play, 3, how);
      const calls = events.filter(({ event }) => ["verse", "tell"].includes(event.type));
      for (const { line, at } of calls) {
        const heard = said.find((one) => one.line === line && one.from >= at);
        expect(heard, `${line} is said`).toBeDefined();
        expect(heard!.whole, `${line} is said whole`).toBe(true);
        // What is on the card is what is being said.
        expect(heard!.from - at, `${line} is said as it is shown`).toBeLessThan(4200);
        // And it is said before anything new begins.
        const after = events.find((one) => one.at > at && (one.event.type === "ask" || one.event.type === "tell" || one.event.type === "finish"))!;
        expect(after.at, `${line} is over before the ${after.event.type} that follows`).toBeGreaterThanOrEqual(heard!.until);
      }
      expect(cutOff(asked), "cut off").toEqual([]);
    });

    it("asks for the next one before it is time to choose, and does not talk on about the last", () => {
      const { events } = playAloud(play, 3);
      for (const { line, at } of events.filter(({ event }) => event.type === "ask" && !event.first)) {
        const heard = said.find((one) => one.line === line && one.from >= at);
        expect(heard, `${line} is said`).toBeDefined();
        expect(heard!.from - at, `${line} is said soon`).toBeLessThan(1200);
      }
    });

    it("lets go of whatever was being said when the child goes on, and asks for the next one at once", () => {
      const { events } = playAloud(play, 1, { onward: true });
      const on = events.filter(({ event }) => event.type === "onward");
      expect(on.length).toBeGreaterThan(1);
      for (const { at } of on) {
        const next = events.find((one) => one.at >= at && ["ask", "tell", "finish"].includes(one.event.type))!;
        expect(next.at - at, "goes on").toBeLessThan(100);
        expect(said.find((one) => one.line === next.line && one.from >= next.at)?.from, `${next.line} is said at once`).toBeLessThanOrEqual(next.at + 20);
      }
    });

    it("reads to a child who asks, whole and at once", () => {
      const { asked } = playAloud(play, 3, { speaker: true });
      expect(asked.length).toBeGreaterThan(5);
      for (const at of asked) {
        const heard = said.find((one) => one.from === at);
        expect(heard, "said at once").toBeDefined();
        expect(heard!.whole, `${heard!.line} is said whole`).toBe(true);
      }
    });
  });
});

import { beforeAll, describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { GAME_THINGS, NPCS } from "@/game/world/garden/layout";
import { ACTION_GAMES, GARDEN_GAMES, isGardenGame, type GardenGameId } from "@/game/world/types";
import { playGarden, pondHands, type GardenMood, type Heard } from "@/test/gardenGames";
import { ACTIVITY_HOSTS, DROP_OFF, activityKart, activityOutcome, activityShimmer, answerActivity, pressActivity, startActivity, stopActivity, tapActivity, tickActivity, tryActivityAgain, type ActivityGame } from "./activities";
import { activityWords, type ActionWords } from "./actionWords";
import { pressesFor, type PressKeys } from "./actionInput";
import { GARDEN_AIR } from "./gardenAir";

const IDLE = { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 } };
const MOODS: readonly GardenMood[] = ["deft", "muddled", "quiet"];

let all: { id: GardenGameId; round: number; mood: GardenMood; game: ActivityGame; heard: Heard[] }[] = [];
beforeAll(() => {
  all = [];
  for (const id of GARDEN_GAMES) for (const round of [1, 2, 3]) for (const mood of MOODS) for (const seed of [3, 8]) all.push({ id, round, mood, ...playGarden(id, round, seed, mood) });
}, 120_000);

/** Ticks a game with nothing pressed. */
function wait(game: ActivityGame, seconds: number): ActivityGame {
  for (let now = game.state.time; now < seconds; now += 0.05) game = tickActivity(game, now, IDLE).game;
  return game;
}

describe("the garden's games in the hub", () => {
  it("are finished by every child in every round, however they go about it", () => {
    for (const { id, round, mood, game } of all) expect(activityOutcome(game), `${id} ${round} ${mood}`).toBe("passed");
  });

  it("tell which game each event comes from, and begin afresh when asked for once more", () => {
    for (const { id, round, heard, game } of all) {
      expect(new Set(heard.map(([event]) => event.game))).toEqual(new Set([id]));
      const again = tryActivityAgain(game, 5, 100);
      expect([again.id, again.state.round, activityOutcome(again)]).toEqual([id, round, null]);
    }
  });

  it("set Milo down before the friend, on clear ground, and leave him on Shimmer after Pond Laps", () => {
    expect(DROP_OFF.skimming).toBeNull();
    for (const id of GARDEN_GAMES.filter((game) => game !== "skimming")) {
      const spot = DROP_OFF[id]!;
      const host = NPCS.find((npc) => npc.id === ACTIVITY_HOSTS[id])!;
      const away = Math.hypot(spot.x - host.x, spot.z - host.z);
      expect(away, id).toBeGreaterThan(1.2);
      expect(away, id).toBeLessThan(5);
      expect(Math.cos(Math.atan2(host.x - spot.x, host.z - spot.z) - spot.yaw), id).toBeCloseTo(1, 4);
      for (const thing of Object.values(GAME_THINGS)) expect(Math.hypot(thing.x - spot.x, thing.z - spot.z), id).toBeGreaterThan(PLAYER.radius);
    }
  });

  it("have Shimmer only in Pond Laps, flown with the hands of the child, and no kart anywhere", () => {
    for (const id of ACTION_GAMES) expect(activityShimmer(startActivity(id, 1, 7, 0)) !== null, id).toBe(id === "skimming");
    for (const id of GARDEN_GAMES) expect(activityKart(startActivity(id, 1, 7, 0)), id).toBeNull();
    let game = wait(startActivity("skimming", 1, 7, 0), 4);
    const from = activityShimmer(game)!;
    // With no hands on her she only hovers.
    expect(from.speed).toBe(0);
    for (let now = 4; now < 5.5; now += 0.05) game = tickActivity(game, now, { ...IDLE, flight: pondHands(game) }).game;
    expect(Math.hypot(activityShimmer(game)!.x - from.x, activityShimmer(game)!.z - from.z)).toBeGreaterThan(3);
    expect(GARDEN_AIR.landings.length).toBeGreaterThan(0);
  });

  it("can each be left at once", () => {
    for (const id of GARDEN_GAMES) expect(stopActivity(startActivity(id, 1, 7, 0), 1), id).toBeNull();
  });

  it("take numbers only for seeds and dew, in the second round, and taps only on wings and drums", () => {
    for (const id of GARDEN_GAMES) {
      for (const round of [1, 2, 3]) {
        let game = wait(startActivity(id, round, 7, 0), 1);
        const choices = game.id === "planting" || game.id === "doubling" ? game.state.choices : [];
        expect(choices.length > 0, `${id} ${round}`).toBe((id === "planting" || id === "doubling") && round === 2);
        expect(answerActivity(game, 999).game).toBe(game);
        if (choices.length > 0) expect(answerActivity(game, choices[0]).game).not.toBe(game);
        const tap = tapActivity(game, 2);
        const takes = id === "mirroring" || (id === "drumming" && round === 3);
        expect(tap.game !== game, `${id} ${round} tapped`).toBe(takes);
        expect(tap.events.length > 0).toBe(takes);
        game = tapActivity(game, 999).game;
        expect(game.id).toBe(id);
      }
    }
  });

  it("know nothing of a scoop, and the drum knows no down", () => {
    for (const id of GARDEN_GAMES) {
      const game = wait(startActivity(id, 1, 7, 0), 1);
      expect(pressActivity(game, "scoop")).toEqual({ game, events: [] });
    }
    const drum = wait(startActivity("drumming", 3, 7, 0), 1);
    expect(pressActivity(drum, "down")).toEqual({ game: drum, events: [] });
    expect(pressActivity(drum, "right").game).not.toBe(drum);
  });
});

describe("the keys of the garden's games", () => {
  const up: PressKeys = { left: false, right: false, up: false, down: false, jump: false };
  const every: PressKeys = { left: true, right: true, up: true, down: true, jump: true };
  it("are the arrows, with Space for the big button", () => {
    for (const id of ["planting", "doubling", "mirroring", "slicing"] as const) expect(pressesFor(id, every, up), id).toEqual(["left", "right", "up", "down", "go"]);
    expect(pressesFor("drumming", every, up)).toEqual(["left", "right", "up", "go"]);
    // The arrows fly Shimmer: no presses there.
    expect(pressesFor("skimming", every, up)).toEqual([]);
  });
});

describe("the words of the garden's games", () => {
  const lines = () => {
    const seen = new Map<string, { kind: string; type: string; words: ActionWords }>();
    for (const { heard } of all) {
      for (const [event, game] of heard) {
        const words = activityWords(event, game);
        if (words) seen.set(`${event.game}|${event.event.type}|${words.line}`, { kind: `${event.game} ${event.event.type}`, type: event.event.type, words });
      }
    }
    return [...seen.values()];
  };

  it("say something of every kind of thing, or nothing of it on purpose", () => {
    const quiet = new Set<string>();
    const spoken = new Set<string>();
    for (const { heard } of all) for (const [event, game] of heard) (activityWords(event, game) ? spoken : quiet).add(`${event.game} ${event.event.type}`);
    expect([...spoken].filter((kind) => quiet.has(kind))).toEqual([]);
    expect([...quiet].sort()).toEqual(
      [
        ...["doubling done", "doubling drop", "drumming band", "drumming done", "drumming hear", "drumming move", "drumming set", "drumming tap"],
        ...["mirroring done", "mirroring move", "mirroring paint", "planting done", "planting plant", "planting set"],
        ...["skimming done", "skimming miss", "skimming ring", "slicing cut", "slicing done", "slicing set"],
      ].sort(),
    );
    // None of these children brushes against anything, now that her nose comes round to the next ring by itself; that is quiet too.
    expect(activityWords({ game: "skimming", event: { type: "fly", event: { type: "brush" } } }, startActivity("skimming", 1, 7, 0))).toBeNull();
    expect([...spoken].sort()).toEqual(
      [
        ...["ask", "finish", "glow", "nudge", "other", "right", "row", "slip"].map((t) => `planting ${t}`),
        ...["ask", "finish", "glow", "nudge", "other", "right", "slip"].map((t) => `doubling ${t}`),
        ...["ask", "finish", "glow", "match"].map((t) => `mirroring ${t}`),
        ...["ask", "finish", "glow", "nudge", "other", "right"].map((t) => `slicing ${t}`),
        ...["ask", "finish", "nudge", "other", "right", "turn"].map((t) => `drumming ${t}`),
        ...["astray", "call", "finish", "go", "lap", "ready", "waiting"].map((t) => `skimming ${t}`),
      ].sort(),
    );
  });

  it("are short and kind, and never tell a child they are wrong", () => {
    expect(lines().length).toBeGreaterThan(90);
    for (const { kind, words } of lines()) {
      const label = `${kind}: ${words.line}`;
      expect(words.line.length, label).toBeLessThanOrEqual(60);
      // Past twenty a number stays a figure, as everywhere.
      expect(words.line, label).toMatch(/^([A-Z]|2[1-9]|[3-9]\d)/);
      expect(words.line, label).toMatch(/[!?.…]$/);
      expect(words.line, label).not.toMatch(/\b(wrong|fail|failed|lose|lost|bad|no|not|missed|mistake|oops)\b/i);
      expect(words.line, label).not.toMatch(/undefined|NaN|null|\b1?\d\b/);
    }
  });

  it("ask as a call, cheer as a cheer, and hold help out as help", () => {
    for (const { kind, type, words } of lines()) {
      const label = `${kind}: ${words.line}`;
      expect(words.tone === "call", label).toBe(type === "ask" || type === "ready");
      if (type === "finish") expect(words.tone, label).toBe("cheer");
      if (["glow", "call", "astray", "waiting"].includes(type)) expect(words.tone, label).toBe("help");
      if (["other", "slip", "nudge"].includes(type)) expect(words.tone, label).toBe("oops");
      if (type === "right" || type === "match") expect(words.tone, label).toBe("good");
    }
  });

  it("call what hangs on Griff's string by what it is: a flower for each beat, a ring for each rest", () => {
    const game = startActivity("drumming", 1, 1, 0);
    const [beat, rest] = (["beat", "rest"] as const).map((why) => activityWords({ game: "drumming", event: { type: "other", why } }, game)!.line);
    expect(beat).toMatch(/\bflower\b/);
    expect(beat).not.toMatch(/\b(ring|rest|drum)\b/);
    expect(rest).toMatch(/\bring is a rest\b/);
    expect(rest).not.toMatch(/\b(flower|drum)\b/);
  });

  it("say the sums just as they are", () => {
    const text = lines().map(({ words }) => words.line);
    const has = (pattern: RegExp) => expect(text.some((line) => pattern.test(line)), String(pattern)).toBe(true);
    has(/^Plant \w+ rows? of \w+!$/);
    has(/^\w+ rows? of \w+\. How many seeds is that\?$/);
    has(/^[\w ]+ seeds, \w+ in each row\. How many rows\?$/);
    has(/^Double \w+ is \w+!$/);
    has(/^Half of \w+ is \w+!$/);
    has(/^Two quarters! That is a half!$/);
    has(/^Four quarters, all the same!$/);
    for (const { heard } of all) {
      for (const [event, game] of heard) {
        if (event.game === "doubling" && event.event.type === "right") expect(event.event.both).toBe(2 * event.event.one);
        if (event.game === "planting" && event.event.type === "right") expect(event.event.total).toBe(event.event.rows * event.event.each);
        if (game.id === "slicing") expect(game.state.want).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("say nothing in another game", () => {
    const others = ACTION_GAMES.map((id) => startActivity(id, 1, 4, 0));
    const seen = new Set<string>();
    for (const { heard } of all) {
      for (const [event, game] of heard) {
        const kind = `${event.game} ${event.event.type}`;
        if (seen.has(kind) || !activityWords(event, game)) continue;
        seen.add(kind);
        for (const other of others) if (other.id !== event.game) expect(activityWords(event, other), `${kind} in ${other.id}`).toBeNull();
      }
    }
    expect([...seen].every((kind) => isGardenGame(kind.split(" ")[0] as GardenGameId))).toBe(true);
  });
});

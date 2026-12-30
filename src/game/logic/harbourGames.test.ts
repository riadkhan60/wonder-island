/** Puffin Harbour's six games through the hub every action game is run by, and what its friends say as they go. */
import { describe, expect, it } from "vitest";
import { BUILDING_GAMES, HARBOUR_GAMES, WORLD_IDS, isActionGame, isBoatGame, isBuildingGame, isHarbourGame, type HarbourGameId } from "@/game/world/types";
import { ALL_WORLDS, getWorld } from "@/game/world/worlds";
import { createRng, pick } from "@/game/core/rng";
import { compassGuide, sameSquare, squareAt } from "./captainsCompass";
import { pressesFor, type PressKeys } from "./actionInput";
import { activityWords, stillTrue, againWords, type ActionWords } from "./actionWords";
import { ACTIVITY_HOSTS, DROP_OFF, activityKart, activityOutcome, answerActivity, pressActivity, regattaCourse, startActivity, stopActivity, tapActivity, tickActivity, tryActivityAgain, type ActivityEvent, type ActivityGame, type ActivityInput } from "./activities";
import { npcDialog } from "./dialogs";
import { sharesHelp } from "./fairShares";
import { compassAskLine, shopAskLine, tallyQuestionLine } from "./harbourWords";
import { shopHelp } from "./harbourShop";
import { COMPASS_COURSE, QUAY_SPOTS, waterEdge } from "./harbourSite";
import { IDLE, wrapYaw } from "./kart";
import { berthHelp } from "./measureBerth";
import { MINIGAMES } from "./minigames";
import { BADGES, LEVELS, collectStar, completePuzzleRound, computeXp, createProgress, earnedBadges, goals } from "./progression";
import { regattaGuide } from "./regatta";
import { tallyHelp } from "./tallyCatch";

const STEP = 1 / 20;
const still: ActivityInput = { ...IDLE, milo: { x: 0, z: 0 } };

type Heard = [ActivityEvent, ActivityGame];

/** What a child who does well does now: the pedals and wheel, and one press. A `wild` child presses anything. */
function hands(game: ActivityGame, wild: (() => number) | null): { input: ActivityInput; press: (g: ActivityGame) => { game: ActivityGame; events: ActivityEvent[] } } {
  const none = (g: ActivityGame) => ({ game: g, events: [] as ActivityEvent[] });
  const drive = (yaw: number, at: number) => {
    const off = wrapYaw(yaw - at);
    return { ...still, throttle: 1, steer: Math.abs(off) < 0.12 ? 0 : off > 0 ? -1 : 1 };
  };
  if (wild && game.id !== "sailing" && game.id !== "charting") {
    const n = Math.floor(wild() * 24);
    return { input: still, press: (g) => (n < 10 ? pressActivity(g, pick(wild, ["left", "right", "up", "down", "go", "go"] as const)) : n < 20 ? answerActivity(g, pick(wild, [0, 1, 2, 3, 4, 5, 6, 8, 10, 20])) : tapActivity(g, n - 20)) };
  }
  switch (game.id) {
    case "sailing": {
      const guide = regattaGuide(game.state, regattaCourse(game.state.round));
      return { input: guide ? { ...drive(guide.yaw, game.state.milo.boat.yaw), throttle: wild ? 0.5 : 1 } : still, press: none };
    }
    case "charting": {
      const guide = compassGuide({ ...game.state, stops: 3 }, COMPASS_COURSE);
      if (!guide) return { input: still, press: none };
      const near = sameSquare(squareAt(COMPASS_COURSE, game.state.boat.x, game.state.boat.z), game.state.clue.square) && guide.distance < 6.5;
      return { input: near ? { ...still, brake: game.state.boat.speed > 0.3 ? 1 : 0 } : drive(guide.yaw, game.state.boat.yaw), press: none };
    }
    case "paying": {
      const next = shopHelp({ ...game.state, lit: true });
      return { input: still, press: (g) => (next === "pay" ? pressActivity(g, "go") : next === "back" ? pressActivity(g, "down") : next ? answerActivity(g, next) : none(g)) };
    }
    case "sharing": {
      const next = sharesHelp({ ...game.state, lit: true });
      return { input: still, press: (g) => (!next ? none(g) : next.do === "load" ? tapActivity(g, next.boat) : next.do === "answer" ? answerActivity(g, next.answer) : pressActivity(g, next.do === "fair" ? "go" : "down")) };
    }
    case "mooring": {
      const next = berthHelp({ ...game.state, lit: true });
      return { input: still, press: (g) => (!next ? none(g) : next.do === "answer" ? answerActivity(g, next.answer) : pressActivity(g, next.do === "lay" ? "right" : next.do === "lift" ? "left" : "go")) };
    }
    case "tallying": {
      const next = tallyHelp({ ...game.state, lit: true });
      return { input: still, press: (g) => (next === null ? none(g) : answerActivity(g, next)) };
    }
    default:
      return { input: still, press: none };
  }
}

function play(id: HarbourGameId, round: number, seed: number, mood: "well" | "wild" | "idle", seconds: number): { game: ActivityGame; heard: Heard[] } {
  let game = startActivity(id, round, seed, 0);
  const heard: Heard[] = [];
  const rng = createRng(seed);
  const note = (step: { game: ActivityGame; events: ActivityEvent[] }) => {
    game = step.game;
    for (const event of step.events) heard.push([event, game]);
  };
  for (let i = 1; i <= seconds / STEP && game.state.phase !== "done"; i++) {
    const { input, press } = hands(game, mood === "wild" ? rng : null);
    note(tickActivity(game, i * STEP, mood === "idle" ? still : input));
    if (mood !== "idle" && i % 12 === 0) note(press(game));
  }
  return { game, heard };
}

let everything: Heard[] | null = null;
/** Every game in every round, played well, played wildly and left alone: every event heard. */
function everyEvent(): Heard[] {
  if (everything) return everything;
  const heard: Heard[] = [];
  for (const id of HARBOUR_GAMES) {
    for (const round of [1, 2, 3]) {
      for (const seed of [1, 2, 3, 4]) heard.push(...play(id, round, seed, "well", 400).heard, ...play(id, round, seed + 50, "wild", 240).heard);
      heard.push(...play(id, round, 9, "idle", 130).heard);
    }
  }
  // A boat that wanders: to every square and every buoy but the one that is wanted.
  for (const id of ["sailing", "charting"] as const) {
    for (const [x, z] of [[-8.5, 10.5], [8.5, -6.5], [-8.5, -6.5], [25.5, -6.5], [33, -32], [-4, -42]] as const) {
      let game = startActivity(id, 1, 3, 0);
      if (game.id === "sailing") game = { ...game, state: { ...game.state, phase: "race", milo: { ...game.state.milo, boat: { ...game.state.milo.boat, x, z } } } };
      if (game.id === "charting") game = { ...game, state: { ...game.state, stops: 1, boat: { ...game.state.boat, x, z } } };
      for (let i = 1; i < 60; i++) {
        const step = tickActivity(game, i * STEP, still);
        game = step.game;
        for (const event of step.events) heard.push([event, game]);
      }
    }
  }
  // Paying the right price with more coins than it takes: 1s all the way to 11 or 12.
  let shop = startActivity("paying", 2, 1, 0);
  if (shop.id === "paying") shop = { ...shop, state: { ...shop.state, price: 12, due: 12 } };
  for (let i = 0; i < 12; i++) shop = answerActivity(shop, 1).game;
  for (const event of pressActivity(shop, "go").events) heard.push([event, shop]);
  return (everything = heard);
}

describe("the harbour's games in the hub", () => {
  it("are six, after the town's, and only they are the harbour's", () => {
    expect(getWorld("harbour").puzzles).toEqual(HARBOUR_GAMES);
    for (const id of HARBOUR_GAMES) {
      expect(isActionGame(id)).toBe(true);
      expect(isHarbourGame(id)).toBe(true);
      expect(isBuildingGame(id)).toBe(false);
      expect(ACTIVITY_HOSTS[id]).toBe(MINIGAMES[id].host);
      expect(getWorld("harbour").npcs.some((npc) => npc.id === MINIGAMES[id].host)).toBe(true);
    }
    for (const id of BUILDING_GAMES) expect(isHarbourGame(id)).toBe(false);
    expect(new Set(HARBOUR_GAMES.map((id) => MINIGAMES[id].host)).size).toBe(6);
  });

  it.each(HARBOUR_GAMES)("%s is passed in every round by playing it, and again on another go", (id) => {
    for (const round of [1, 2, 3]) {
      const { game } = play(id, round, 6, "well", 400);
      expect(activityOutcome(game), `round ${round}`).toBe("passed");
      expect(game.state.round).toBe(round);
      const again = tryActivityAgain(game, 8, 500);
      expect(again.id).toBe(id);
      expect(again.state.round).toBe(round);
      expect(activityOutcome(again)).toBeNull();
      // He can stop whenever he likes.
      expect(stopActivity(again, 501)).toBeNull();
    }
  }, 30_000);

  it("have the boat in the two that are sailed and none in the others, and set Milo down on dry land after those", () => {
    const harbour = getWorld("harbour");
    for (const id of HARBOUR_GAMES) {
      const kart = activityKart(startActivity(id, 1, 1, 0));
      expect(kart !== null, id).toBe(isBoatGame(id));
      const spot = DROP_OFF[id];
      expect(spot === null, id).toBe(isBoatGame(id));
      if (!spot) continue;
      expect(harbour.terrainHeight(spot.x, spot.z), id).toBeGreaterThan(0.5);
      const host = harbour.npcs.find((npc) => npc.id === MINIGAMES[id].host)!;
      expect(Math.hypot(spot.x - host.x, spot.z - host.z)).toBeCloseTo(2.6, 5);
    }
    for (const spot of Object.values(QUAY_SPOTS)) expect(waterEdge(spot.x, spot.z)).toBeGreaterThan(0);
  });

  it("are pressed with the arrows and Space, once a press", () => {
    const up: PressKeys = { left: false, right: false, up: false, down: false, jump: false };
    for (const id of ["paying", "sharing", "mooring", "tallying"] as const) {
      expect(pressesFor(id, { ...up, right: true }, up)).toEqual(["right"]);
      expect(pressesFor(id, { ...up, right: true }, { ...up, right: true })).toEqual([]);
      expect(pressesFor(id, { ...up, jump: true }, up)).toEqual(["go"]);
    }
    expect(pressesFor("tallying", { ...up, up: true }, up)).toEqual([]);
    for (const id of ["sailing", "charting"] as const) expect(pressesFor(id, { ...up, left: true, jump: true }, up)).toEqual([]);
  });

  it("leave the very same game when a press does nothing", () => {
    for (const id of HARBOUR_GAMES) {
      const game = startActivity(id, 1, 1, 0);
      expect(pressActivity(game, "scoop")).toEqual({ game, events: [] });
      expect(answerActivity(game, 99).game).toBe(game);
      expect(tapActivity(game, 99).game).toBe(game);
    }
  });
});

describe("the words of a harbour game", () => {
  const lines = (): { kind: string; type: string; words: ActionWords }[] => {
    const out = new Map<string, { kind: string; type: string; words: ActionWords }>();
    for (const [event, game] of everyEvent()) {
      const words = activityWords(event, game);
      if (words) out.set(`${event.game}|${event.event.type}|${words.line}`, { kind: `${event.game} ${event.event.type}`, type: event.event.type, words });
    }
    return [...out.values()];
  };

  it("are heard for every event there is, or kept quiet on purpose", () => {
    const quiet = new Set<string>();
    const spoken = new Set<string>();
    for (const [event, game] of everyEvent()) (activityWords(event, game) ? spoken : quiet).add(`${event.game} ${event.event.type}`);
    const games: Record<HarbourGameId, string[]> = {
      sailing: ["ready", "steady", "go", "buoy", "lap", "astray", "hint", "home", "finish"],
      charting: ["ask", "reached", "other", "glow", "lead", "finish"],
      paying: ["ask", "coin", "back", "nudge", "off", "many", "right", "glow", "finish"],
      sharing: ["ask", "load", "unload", "nudge", "uneven", "again", "fair", "question", "other", "right", "glow", "finish"],
      mooring: ["ask", "lay", "lift", "nudge", "short", "long", "measured", "boat", "question", "other", "right", "glow", "finish"],
      tallying: ["ask", "mark", "other", "chart", "question", "wrong", "right", "glow", "finish"],
    };
    expect([...spoken].sort()).toEqual(HARBOUR_GAMES.flatMap((id) => games[id].map((type) => `${id} ${type}`)).sort());
    expect([...quiet].filter((kind) => !spoken.has(kind) && !kind.endsWith(" kart") && !kind.endsWith(" done")).sort()).toEqual(["sailing nudge", "sailing place", "sharing at", "tallying next"]);
  }, 120_000);

  it("never tell a child they are wrong, and are short, whole sentences", () => {
    const all = lines();
    expect(all.length).toBeGreaterThan(150);
    for (const { kind, words } of all) {
      const label = `${kind}: ${words.line}`;
      expect(words.line.length, label).toBeLessThanOrEqual(60);
      for (const line of [words.line, words.say ?? words.line]) {
        expect(line, label).toMatch(/^[A-Z0-9]/);
        expect(line, label).toMatch(/[!?.…]$/);
        expect(line, label).not.toMatch(/\b(wrong|fail|failed|lose|lost|bad|no|not|missed|mistake|oops|last place)\b/i);
        expect(line, label).not.toMatch(/undefined|NaN|null|\$|£|€/);
      }
    }
  });

  it("ask as a call, cheer at the end, and hold out help as help", () => {
    for (const { type, words, kind } of lines()) {
      if (type === "ask" || type === "question") expect(words.tone, kind).toBe("call");
      if (type === "finish") expect(words.tone, kind).toBe("cheer");
      if (type === "glow" || type === "lead") expect(words.tone, kind).toBe("help");
      if (["off", "many", "uneven", "again", "other", "short", "long", "wrong", "astray", "nudge"].includes(type)) expect(words.tone, kind).toBe("oops");
    }
  });

  it("say nothing of a game that is not being played", () => {
    const other = startActivity("racing", 1, 1, 0);
    for (const [event] of everyEvent()) expect(activityWords(event, other)).toBeNull();
  });

  it("say where to sail, what to pay and what to read as a child would hear it", () => {
    expect(compassAskLine({ square: { col: 2, row: 1 }, from: null, legs: [] })).toBe("Sail to C2, and stop there!");
    expect(compassAskLine({ square: { col: 1, row: 2 }, from: { col: 0, row: 0 }, legs: [{ count: 2, point: "north" }, { count: 1, point: "east" }] })).toBe("From A1: 2 north, then 1 east!");
    expect(compassAskLine({ square: { col: 1, row: 3 }, from: { col: 0, row: 0 }, legs: [{ count: 1, point: "north" }, { count: 1, point: "east" }, { count: 2, point: "north" }] })).toBe("From A1: 1 north, 1 east, then 2 north!");
    expect(shopAskLine("pay", "hat", 7, null)).toBe("Put down 7 for the hat!");
    expect(shopAskLine("change", "hat", 7, 10)).toBe("7 for the hat. Here is 10! Give the change!");
    expect(tallyQuestionLine({ what: "more", of: 1, than: 2 })).toBe("How many more shells than pieces of seaweed?");
    expect(tallyQuestionLine({ what: "more", of: 2, than: 0 })).toBe("How many more pieces of seaweed than fish biscuits?");
    expect(tallyQuestionLine({ what: "many", of: 2 })).toBe("How many pieces of seaweed? Count the pictures!");
    expect(new Set(HARBOUR_GAMES.map((id) => againWords(id).line)).size).toBe(6);
  });

  it("name the square a way starts from, in the clue and aloud, so that the clue stays true once the boat has left it", () => {
    let ways = 0;
    for (const [event, game] of everyEvent()) {
      if (event.game !== "charting" || event.event.type !== "ask" || !event.event.clue.from) continue;
      const { line, say } = activityWords(event, game)!;
      const start = `${"ABCD"[event.event.clue.from.col]}${event.event.clue.from.row + 1}`;
      expect(line).toContain(`From ${start}: `);
      expect(say).toContain(start);
      ways++;
    }
    expect(ways).toBeGreaterThan(10);
  });

  it("tell of a boat that is home while Milo is still racing, and leave him his cheer once he is home himself", () => {
    const game = startActivity("sailing", 1, 1, 0);
    if (game.id !== "sailing") throw new Error("not the regatta");
    const event: ActivityEvent = { game: "sailing", event: { type: "home", boat: game.state.rivals[0].id, placing: 2 } };
    expect(activityWords(event, { ...game, state: { ...game.state, phase: "race" } })?.line).toMatch(/is home! Sail on, Milo!$/);
    for (const phase of ["finish", "done"] as const) expect(activityWords(event, { ...game, state: { ...game.state, phase } })).toBeNull();
  });

  it("never name a thing the island does not have, in a friend's own talk, before and after", () => {
    let progress = createProgress();
    const before = HARBOUR_GAMES.map((id) => npcDialog(MINIGAMES[id].host, progress));
    for (const id of HARBOUR_GAMES) progress = completePuzzleRound(progress, id, 3);
    const after = HARBOUR_GAMES.map((id) => npcDialog(MINIGAMES[id].host, progress));
    for (const [i, script] of before.entries()) {
      expect(script.lines).toHaveLength(3);
      expect(after[i].lines).toHaveLength(2);
      expect(script.lines[0].split("!")[0]).toBe(after[i].lines[0].split("!")[0]);
      for (const line of [...script.lines, ...after[i].lines]) expect(line.length, line).toBeLessThanOrEqual(90);
    }
  });

  it("takes the words about the brake away as soon as the boat is clear, and leaves the others where they are", () => {
    const race = startActivity("sailing", 1, 5, 0);
    if (race.id !== "sailing") throw new Error("not the regatta");
    const told = (hint: "back" | "way"): ActivityEvent => ({ game: "sailing", event: { type: "hint", hint, next: 1, point: "north" } });
    const stands = (hint: "back" | "way", now: "back" | "way" | null) => stillTrue(told(hint), { id: "sailing", state: { ...race.state, hint: now } }, "Hold Brake!", race);
    expect(stands("back", "back")).toBe(true);
    expect(stands("back", null)).toBe(false);
    expect(stands("way", null)).toBe(true);
  });
});

describe("the harbour in a child's progress", () => {
  it("has six levels of its own, after the town's", () => {
    expect(LEVELS.slice(68, 74).map((l) => [l.level, l.xp])).toEqual([[69, 6110], [70, 6210], [71, 6315], [72, 6415], [73, 6520], [74, 6625]]);
  });

  it("gives a sticker for each of its games, and one for its stars", () => {
    const own = ["regatta-sailor", "chart-captain", "super-shopkeeper", "fair-sharer", "master-measurer", "tally-champion"] as const;
    for (const [i, id] of HARBOUR_GAMES.entries()) {
      const badges = earnedBadges(completePuzzleRound(createProgress(), id, 3));
      expect(badges).toContain(own[i]);
      expect(BADGES[own[i]].title.length).toBeGreaterThan(3);
    }
    let progress = createProgress();
    for (const star of getWorld("harbour").stars) progress = collectStar(progress, star.id);
    expect(earnedBadges(progress)).toContain("harbour-star");
    expect(computeXp(progress)).toBeGreaterThan(0);
  });

  it("has eleven things to do in the sticker book", () => {
    expect(goals(createProgress(), "harbour")).toHaveLength(11);
    expect(ALL_WORLDS.map((w) => w.id)).toEqual(WORLD_IDS);
  });
});

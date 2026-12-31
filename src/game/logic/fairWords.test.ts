/** What is said at Lantern Fair: the welcome, the friends' own talk, the hints, and a line for everything worth one in the six games. */
import { describe, expect, it } from "vitest";
import { createRng, pick } from "@/game/core/rng";
import { NPCS, SOFT_ANIMALS } from "@/game/world/funfair/layout";
import { COASTER_SITE, DISH, HELTER_SITE, HOOPS_SITE, START_ARCH } from "@/game/world/funfair/sites";
import { FUNFAIR_GAMES, type FunfairGameId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { HOLD_GO, fairMove } from "@/test/fairGames";
import { activityWords, againWords, type ActionWords } from "./actionWords";
import { answerActivity, pressActivity, startActivity, tapActivity, tickActivity, type ActivityEvent, type ActivityGame, type AnyPress } from "./activities";
import { RIDERS, type WheelEvent } from "./bigWheel";
import { celebrationFromRewards } from "./celebrations";
import type { CoasterEvent } from "./coasterHills";
import { npcDialog } from "./dialogs";
import { FAIR } from "./fairGame";
import { PEGS, type HoopEvent } from "./hoopToss";
import type { GolfEvent } from "./lanternGolf";
import { MARBLE_FRIENDS, type MarbleEvent } from "./marbleRun";
import { placesFor } from "./stageShapes";
import { MINIGAMES } from "./minigames";
import { jobAction, jobAsk, jobLine, welcomeLine } from "./narration";
import { completeMission, completePuzzleRound, createProgress, findLittleOne, startMission } from "./progression";
import { freeParts, pressStage, startStage, tickStage, type StageEvent } from "./stageTiles";

const fair = getWorld("funfair");
const batlings = fair.mission.littleOnes.map((b) => b.id);
const found = (ids: readonly string[]) => ids.reduce((p, id) => findLittleOne(p, id), startMission(createProgress(), "funfair"));

/** Words nobody at the fair uses: a child is not told they are wrong, nothing is a gamble, and nothing frightens. */
const NEVER = /\b(wrong|fail|failed|lose|lost|bad|not|missed|mistake|oops|last place|win|won|winner|prize|ticket|luck|lucky|bet|scary|ghost|crash|smash|hurry|late|slow|slowest)\b/i;

describe("the words of Lantern Fair", () => {
  it("welcome Milo and tell him that the ball is his", () => {
    const welcome = welcomeLine("funfair", createProgress());
    expect(welcome).toMatch(/^Welcome to Lantern Fair! .*your ball/);
    expect(welcome.length).toBeLessThanOrEqual(95);
    expect(celebrationFromRewards([{ type: "world-complete", world: "funfair" }])).toMatchObject({ title: "Lantern Fair Champion!", icon: "🎡" });
  });

  it("ask for a hand with the soft animals, and thank him when they are all up", () => {
    const n = SOFT_ANIMALS.length;
    expect(jobAsk("pump")).toMatch(/pump it up\?$/);
    expect(jobAction("pump")).toBe("Pump it up");
    expect(jobLine("pump", 1, n)).toMatch(/bounce/);
    expect(jobLine("pump", n / 2, n)).toMatch(/^Three .*! Three more to go!$/);
    expect(jobLine("pump", n, n)).toMatch(/^All six /);
    expect(welcomeLine("funfair", found([]))).toMatch(/^Welcome back to Lantern Fair! Six .* pump them up\?$/);
  });

  it("have Vera ask for her five batlings, count them, and thank Milo", () => {
    const ask = npcDialog("vera", createProgress());
    expect(ask.action).toEqual({ type: "start-rescue" });
    // The last line says where the first of them is hiding.
    expect(ask.lines).toHaveLength(4);
    expect(ask.lines[0]).toMatch(/^[A-Z][a-z, -]+! Hello, Milo! .*Lantern Fair/);
    expect(ask.lines.join(" ")).toMatch(/Dusky, Velvet, Echo, Inky and Tinsel/);
    expect(npcDialog("vera", found([])).lines[0]).toMatch(/five batlings are still out/);
    expect(npcDialog("vera", found(batlings.slice(0, 4))).lines[0]).toBe("You found four! Only one more to find.");
    expect(npcDialog("vera", found(batlings)).action).toEqual({ type: "complete-rescue" });
    expect(npcDialog("vera", completeMission(found(batlings), "funfair")).lines[0]).toMatch(/^Thank you/);
  });

  it("give every batling a hint that is true", () => {
    const at = Object.fromEntries(fair.mission.littleOnes.map((b) => [b.id, b]));
    const hint = (before: number) => npcDialog("vera", found(batlings.slice(0, before))).lines[1];
    // West is the way x falls, and north the way z falls.
    expect(hint(0)).toMatch(/^Dusky .* by the lantern arch\.$/);
    expect(Math.hypot(at.dusky.x - START_ARCH.x, at.dusky.z - START_ARCH.north)).toBeLessThan(5);
    expect(hint(1)).toMatch(/^Velvet .* next to the big slide\.$/);
    expect(at.velvet.x).toBeLessThan(HELTER_SITE.x - HELTER_SITE.radius);
    expect(Math.hypot(at.velvet.x - HELTER_SITE.x, at.velvet.z - HELTER_SITE.z)).toBeLessThan(9);
    expect(hint(2)).toMatch(/^Echo .* by the sea, far past Tulip's hoops\.$/);
    expect(at.echo.x).toBeGreaterThan(HOOPS_SITE.x + 30);
    expect(Math.abs(at.echo.z - HOOPS_SITE.z)).toBeLessThan(8);
    expect(fair.coastRadius(Math.atan2(at.echo.z, at.echo.x)) - Math.hypot(at.echo.x, at.echo.z)).toBeLessThan(25);
    expect(hint(3)).toMatch(/^Inky .* far past the big grassy dish\.$/);
    expect(at.inky.x).toBeLessThan(DISH.x - DISH.radius - 20);
    expect(Math.abs(at.inky.z - DISH.z)).toBeLessThan(10);
    expect(hint(4)).toMatch(/^Tinsel .* right beside the coaster\.$/);
    expect(at.tinsel.x).toBeGreaterThan(COASTER_SITE.from);
    expect(at.tinsel.x).toBeLessThan(COASTER_SITE.to);
    expect(at.tinsel.z).toBeGreaterThan(COASTER_SITE.z);
    expect(at.tinsel.z).toBeLessThan(COASTER_SITE.z + 10);
  });

  it("host each game by a friend of its own, who says hello, how it is played, and afterwards asks for another go", () => {
    const done = FUNFAIR_GAMES.reduce((p, game) => completePuzzleRound(p, game, 3), createProgress());
    for (const game of FUNFAIR_GAMES) {
      const { host } = MINIGAMES[game];
      const invite = npcDialog(host, createProgress());
      expect(invite.action, game).toEqual({ type: "start-puzzle", puzzle: game });
      expect(invite.lines, game).toHaveLength(3);
      expect(invite.lines[0], game).toMatch(/^[A-Z][a-z, -]+! Hello, Milo! /);
      const again = npcDialog(host, done);
      expect(again.actionLabel, game).toBe("Play again!");
      expect(again.lines, game).toHaveLength(2);
      expect(again.lines[0].split("!")[0]).toBe(invite.lines[0].split("!")[0]);
      expect(again.lines[1], game).toMatch(/^Do you want to .* again\?$/);
    }
  });

  it("are short, and gentle, whoever is talking and however far Milo has come", () => {
    const scripts = [createProgress(), ...batlings.map((_, i) => found(batlings.slice(0, i))), found(batlings), completeMission(found(batlings), "funfair"), FUNFAIR_GAMES.reduce((p, game) => completePuzzleRound(p, game, 3), createProgress())].flatMap((p) => NPCS.map((npc) => npcDialog(npc.id, p)));
    for (const line of scripts.flatMap((script) => script.lines)) {
      expect(line.length, line).toBeLessThanOrEqual(90);
      expect(line, line).toMatch(/^[A-Z].*[!?.]$/);
      expect(line, line).not.toMatch(NEVER);
    }
  });
});

// ---------------------------------------------------------------------------
// The six games
// ---------------------------------------------------------------------------

/** Every kind of event each game has, and whether it is worth a line. A new kind of event does not pass the type check until it is here. */
const HEARD: {
  marbling: Record<MarbleEvent["type"], boolean>;
  coasting: Record<CoasterEvent["type"], boolean>;
  putting: Record<GolfEvent["type"], boolean>;
  tossing: Record<HoopEvent["type"], boolean>;
  wheeling: Record<WheelEvent["type"], boolean>;
  tiling: Record<StageEvent["type"], boolean>;
} = {
  marbling: { ready: true, steady: true, go: true, lap: true, fork: true, way: true, still: true, fewer: true, quick: true, place: true, nudge: false, kart: false, home: true, waiting: true, finish: true, done: false },
  coasting: { ask: true, lift: true, swap: false, show: false, drop: false, start: true, nudge: true, send: true, over: false, short: true, spare: true, right: true, ride: false, off: false, glow: false, remind: true, finish: true, done: false },
  putting: { ask: true, aim: false, turn: false, strength: true, nudge: true, putt: false, wall: false, mill: true, out: false, short: true, past: true, wide: true, bump: true, along: true, side: true, right: true, glow: false, remind: true, finish: true, done: false },
  tossing: { ask: true, throw: false, land: true, take: true, nudge: true, over: true, short: true, count: true, same: true, right: true, glow: false, remind: true, finish: true, done: false },
  wheeling: { ask: true, turn: true, other: true, back: false, right: true, glow: false, remind: true, finish: true, done: false },
  tiling: { ask: true, hold: true, turn: false, lay: true, lift: false, nudge: true, stuck: true, covered: true, question: true, other: true, right: true, glow: false, remind: true, finish: true, done: false },
};

type Heard = [ActivityEvent, ActivityGame];
const still = { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 } };
const STANDING = FUNFAIR_GAMES.filter((id) => id !== "marbling");
const PRESSES: readonly AnyPress[] = ["left", "right", "up", "down", "go", "go", "turn", "next"];

/** Plays a standing game: as it helps itself, or anyhow, or not at all for a while. */
function played(id: FunfairGameId, round: number, seed: number, child: "well" | "wild" | "quiet"): Heard[] {
  const out: Heard[] = [];
  const rng = createRng(seed * 31 + round);
  let game = startActivity(id, round, seed, 0);
  let next = 0.6;
  for (let t = 0.15; t < (child === "quiet" ? 40 : 90) && game.state.phase !== "done"; t += 0.15) {
    const ticked = tickActivity(game, t, still);
    game = ticked.game;
    for (const event of ticked.events) out.push([event, game]);
    if (child === "quiet" || t < next) continue;
    next = t + (child === "well" ? 0.3 : 0.45);
    // Even who lays every tile right may count the squares wrong the first time, and one or the other gets off the coaster early.
    const counts = child === "well" && game.id === "tiling" && game.state.step === "count" && game.state.tries === 0;
    const gets = child === "well" && game.id === "coasting" && game.state.riding && seed % 2 === 0;
    const move = counts ? { answer: Math.floor(rng() * 3) } : gets ? { press: "go" as const } : child === "well" ? fairMove(game) : rng() < 0.55 ? { press: pick(rng, PRESSES) } : { tap: Math.floor(rng() * 8) + (rng() < 0.2 ? 100 : 0) };
    if (!move) continue;
    const worked = "answer" in move ? answerActivity(game, move.answer) : "press" in move ? pressActivity(game, move.press) : tapActivity(game, move.tap);
    game = worked.game;
    for (const event of worked.events) out.push([event, game]);
  }
  return out;
}

/** The race: what it says by itself to a child who holds Go, and everything else it can say. */
function raced(): Heard[] {
  const out: Heard[] = [];
  let game = startActivity("marbling", 2, 5, 0);
  // As far as the second lap, on which he rolls down the long way for the first time.
  for (let t = 0.1; t < 105; t += 0.1) {
    const ticked = tickActivity(game, t, { ...still, ...HOLD_GO });
    game = ticked.game;
    for (const event of ticked.events) out.push([event, game]);
  }
  const ways = ["run", "short"] as const;
  const more: MarbleEvent[] = [
    ...[1, 2, 3].map((laps): MarbleEvent => ({ type: "go", laps })),
    { type: "lap", lap: 2, last: false },
    { type: "lap", lap: 3, last: true },
    ...[null, ...ways].map((tried): MarbleEvent => ({ type: "fork", tried })),
    ...ways.flatMap((way) => ([null, "same", ...ways] as const).map((quicker): MarbleEvent => ({ type: "way", way, quicker }))),
    { type: "still" },
    { type: "fewer", laps: 1 },
    { type: "waiting" },
    ...MARBLE_FRIENDS.map((who, i): MarbleEvent => ({ type: "home", who, placing: i + 1 })),
    ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((place): MarbleEvent[] => [{ type: "finish", placing: place, racers: 8 }, { type: "place", place, was: place + 1 }, { type: "place", place, was: place - 1 }]),
    { type: "kart", event: { type: "bump", x: 0, z: 0, speed: 3 } },
    { type: "done", placing: 1, passed: true },
  ];
  for (const event of more) out.push([{ game: "marbling", event }, game]);
  return out;
}

let all: Heard[] | null = null;
/** Everything that happens in the six games, played by children of three kinds. */
const everyEvent = (): Heard[] => (all ??= [...raced(), ...STANDING.flatMap((id) => [1, 2, 3].flatMap((round) => [...[1, 2, 3, 4].flatMap((seed) => played(id, round, seed, "well")), ...[5, 6, 7, 8, 9, 10].flatMap((seed) => played(id, round, seed, "wild")), ...played(id, round, 11, "quiet")]))]);

interface Line {
  game: FunfairGameId;
  type: string;
  words: ActionWords;
}
/** Every different line there is, with where it came from. */
function everyLine(): Line[] {
  const out = new Map<string, Line>();
  for (const [event, game] of everyEvent()) {
    const words = activityWords(event, game);
    if (words) out.set(`${event.game} ${event.event.type} ${words.line}`, { game: event.game as FunfairGameId, type: event.event.type, words });
  }
  return [...out.values()];
}

describe("what is said in the fair's games", () => {
  it("is a line for every event that is worth one, and nothing for the others", () => {
    const [heard, happened] = [new Set<string>(), new Set<string>()];
    for (const [event, game] of everyEvent()) {
      happened.add(`${event.game} ${event.event.type}`);
      if (activityWords(event, game)) heard.add(`${event.game} ${event.event.type}`);
    }
    const kinds = FUNFAIR_GAMES.flatMap((id) => Object.entries(HEARD[id]).map(([type, worth]) => ({ kind: `${id} ${type}`, worth })));
    // Nothing in the list that never happens, so that every line has been looked at.
    expect(kinds.map(({ kind }) => kind).filter((kind) => !happened.has(kind))).toEqual([]);
    expect([...heard].sort()).toEqual(kinds.filter(({ worth }) => worth).map(({ kind }) => kind).sort());
  }, 60_000);

  it("is short, whole and kind", () => {
    const lines = everyLine();
    expect(lines.length).toBeGreaterThan(200);
    for (const { game, type, words } of lines) {
      const label = `${game} ${type}: ${words.line}`;
      expect(words.line.length, label).toBeLessThanOrEqual(60);
      // Whoever steers has their eyes on the run: what is shown there meanwhile is no longer than two short rows. (A call is shown on the friend's card.)
      if (game === "marbling" && words.tone !== "call" && type !== "finish") expect(words.line.length, label).toBeLessThanOrEqual(40);
      for (const line of [words.line, words.say ?? words.line]) {
        expect(line, label).toMatch(/^[A-Z0-9]/);
        expect(line, label).toMatch(/[!?.…]$/);
        expect(line, label).not.toMatch(NEVER);
        expect(line, label).not.toMatch(/undefined|NaN|null|\.\d/);
        expect(line, label).not.toMatch(/\ba [aeiou]/i);
        // A finger on something is an answer or a move: nobody is asked to lay one down just to look.
        expect(line, label).not.toMatch(/finger/i);
        // One of a thing is one thing.
        expect(line, label).not.toMatch(/\b(?:one|1) (?:rings|hoops|tiles|squares|laps)\b/i);
      }
    }
  }, 60_000);

  it("asks as a call, cheers at the end, and holds out help as help", () => {
    const tones: Record<string, ActionWords["tone"]> = { ask: "call", question: "call", finish: "cheer", remind: "help", still: "help", short: "oops", spare: "oops", past: "oops", wide: "oops", bump: "oops", along: "oops", side: "oops", over: "oops", count: "oops", same: "oops", other: "oops", nudge: "oops", stuck: "oops", right: "good", fork: "call" };
    for (const { game, type, words } of everyLine()) if (type in tones) expect(words.tone, `${game} ${type}: ${words.line}`).toBe(tones[type]);
  }, 60_000);

  it("is nothing for a game that is not being played", () => {
    const other = startActivity("racing", 1, 1, 0);
    for (const [event] of everyEvent()) expect(activityWords(event, other)).toBeNull();
  }, 60_000);

  it("is a different question after each game, when a round is to be played again", () => {
    expect(new Set(FUNFAIR_GAMES.map((id) => againWords(id).line)).size).toBe(6);
  });

  it("calls everybody by the name they have", () => {
    const names = new Map(NPCS.map((npc) => [npc.id, npc.name.split(" ")[0]]));
    const home = (who: (typeof MARBLE_FRIENDS)[number]) => activityWords({ game: "marbling", event: { type: "home", who, placing: 1 } }, startActivity("marbling", 1, 1, 0))!.line;
    for (const who of MARBLE_FRIENDS) expect(home(who)).toContain(names.get(who));
    const wheel = startActivity("wheeling", 1, 1, 0);
    for (const who of RIDERS) expect(activityWords({ game: "wheeling", event: { type: "ask", round: 1, first: true, kind: "bring", who } }, wheel)!.line).toContain(`${names.get(who)} `);
  });
});

/** The line for one event of a game as it stands. */
const said = (event: ActivityEvent, game: ActivityGame): string | null => activityWords(event, game)?.line ?? null;
/** All the events of one kind in a game, with the game as it was then. */
const everySaid = <E>(id: FunfairGameId, type: string): { event: E; game: ActivityGame; line: string }[] =>
  everyEvent().flatMap(([event, game]) => (event.game === id && event.event.type === type ? [{ event: event.event as E, game, line: said(event, game)! }] : []));

describe("what is said is true", () => {
  it("of a place gained and of who is home, and only of the first of them", () => {
    const race = startActivity("marbling", 1, 1, 0);
    const line = (event: MarbleEvent) => said({ game: "marbling", event }, race);
    expect(line({ type: "place", place: 1, was: 2 })).toMatch(/lead/);
    expect(line({ type: "place", place: 3, was: 4 })).toMatch(/third/);
    // Being passed is nothing to speak of, and nor is a place far down the field.
    expect(line({ type: "place", place: 3, was: 2 })).toBeNull();
    expect(line({ type: "place", place: 6, was: 7 })).toBeNull();
    expect(line({ type: "home", who: "posy", placing: 2 })).toBeNull();
    // Whoever comes home behind everybody is not told so.
    expect(line({ type: "finish", placing: 1, racers: 8 })).toMatch(/First/);
    expect(line({ type: "finish", placing: 5, racers: 8 })).toMatch(/fifth/);
    expect(line({ type: "finish", placing: 8, racers: 8 })).not.toMatch(/eighth|last/i);
  });

  it("of the fork: the way he has not been, and the way that was quicker", () => {
    const race = startActivity("marbling", 2, 1, 0);
    const line = (event: MarbleEvent) => said({ game: "marbling", event }, race);
    expect(line({ type: "fork", tried: "run" })).toMatch(/grass/);
    expect(line({ type: "fork", tried: "run" })).not.toMatch(/left/i);
    expect(line({ type: "fork", tried: "short" })).toMatch(/left/i);
    expect(line({ type: "fork", tried: "short" })).not.toMatch(/grass/);
    for (const way of ["run", "short"] as const) {
      expect(line({ type: "way", way, quicker: null })).toBeNull();
      expect(line({ type: "way", way, quicker: "run" })).toMatch(/^The long way was quicker/);
      expect(line({ type: "way", way, quicker: "short" })).toMatch(/^The short way was quicker/);
      expect(line({ type: "way", way, quicker: "same" })).toMatch(/^Both ways/);
    }
  });

  it("of the hill the car could not climb, and of what would help", () => {
    const short = everySaid<Extract<CoasterEvent, { type: "short" }>>("coasting", "short");
    expect(short.length).toBeGreaterThan(20);
    for (const { event, game, line } of short) {
      const [reach, height] = line.match(/\d+/g)!.map(Number);
      expect([reach, height]).toEqual([event.reach, event.height]);
      expect(reach).toBeLessThan(height);
      // Hills are carried in the first two rounds; in the last they stand, and the start goes up.
      expect(line).toMatch(game.state.round === 3 ? /start higher/i : /tall/i);
    }
  });

  it("of how far the ball was out, and of the way to turn", () => {
    for (const { event, line } of everySaid<Extract<GolfEvent, { type: "short" }>>("putting", "short")) {
      expect(Number.isInteger(event.by)).toBe(true);
      expect(line).toMatch(event.by > 2 ? /short.*Push harder!$/ : /short.*Push a little harder!$/);
    }
    for (const { event, line } of everySaid<Extract<GolfEvent, { type: "past" }>>("putting", "past")) expect(line).toMatch(event.by > 2 ? /past.*Push softer!$/ : /past.*Push a little softer!$/);
    for (const type of ["wide", "bump", "side"]) {
      const turns = everySaid<Extract<GolfEvent, { type: "side" }>>("putting", type);
      expect(turns.length, type).toBeGreaterThan(0);
      for (const { event, line } of turns) expect(line).toMatch(event.quarters === 2 ? /halfway round/ : new RegExp(`to the ${event.turn}`));
    }
    // A ball that went to one side of the hole may have stopped long before it: only which side the hole is on is true of them all.
    for (const { line } of everySaid("putting", "wide")) expect(line).toMatch(/^The hole is more to the (left|right)\. Turn the arrow that way!$/);
    for (const { event, line } of everySaid<Extract<GolfEvent, { type: "along" }>>("putting", "along")) expect(line).toMatch(event.go === "nearer" ? /nearer/ : /further/);
    // The mill turns the way it says.
    const asks = everySaid<Extract<GolfEvent, { type: "ask" }>>("putting", "ask").filter(({ event }) => event.round === 3);
    expect(new Set(asks.map(({ event }) => event.spin))).toEqual(new Set([1, -1]));
    for (const { event, line } of asks) expect(line).toMatch(event.spin === 1 ? /right/ : /left/);
  });

  it("of the hoops: every sum comes out, and the pegs named are those they are on", () => {
    const numbers = (line: string) => line.match(/\d+/g)!.map(Number);
    for (const { event, line } of everySaid<Extract<HoopEvent, { type: "right" }>>("tossing", "right")) {
      expect(numbers(line)).toEqual(event.pegs.length === 1 ? [event.total] : [...event.pegs, event.total]);
      expect(event.pegs.reduce((sum, peg) => sum + peg, 0)).toBe(event.total);
    }
    const lands = everySaid<Extract<HoopEvent, { type: "land" }>>("tossing", "land");
    expect(lands.length).toBeGreaterThan(50);
    for (const { event, line } of lands) {
      if (event.sum === event.peg) expect(numbers(line)[0]).toBe(event.peg);
      else expect(numbers(line).slice(0, 3)).toEqual([event.sum - event.peg, event.peg, event.sum]);
      // One more cannot be thrown: there is no peg for it.
      expect(/take one back/i.test(line), line).toBe(event.left === 1);
    }
    expect(PEGS as readonly number[]).not.toContain(1);
    for (const { event, line } of everySaid<Extract<HoopEvent, { type: "over" }>>("tossing", "over")) expect(numbers(line)).toEqual([event.sum, event.by]);
    // Whatever is on the pegs and does not count as it is, the last hoop has to come back first, and that is said.
    for (const type of ["over", "short", "count", "same"]) for (const { line } of everySaid("tossing", type)) expect(line, type).toMatch(/take (one|it) back/i);
    for (const { event, game, line } of everySaid<Extract<HoopEvent, { type: "short" }>>("tossing", "short")) expect(numbers(line)).toEqual([event.sum, game.id === "tossing" ? game.state.total : 0]);
  });

  it("of who is where on the wheel", () => {
    const other = everySaid<Extract<WheelEvent, { type: "other" }>>("wheeling", "other");
    expect(new Set(other.map(({ event }) => event.spot)).size).toBeGreaterThan(3);
    for (const { event, line } of other) {
      expect(line.toLowerCase()).toContain(event.who);
      expect(line).toMatch({ platform: /down here/, left: /on the left/, top: /at the top/, right: /on the right/ }[event.spot]);
    }
    const tells = everySaid<Extract<WheelEvent, { type: "ask"; kind: "tell" }>>("wheeling", "ask").filter(({ event }) => event.kind === "tell");
    expect(tells.length).toBeGreaterThan(10);
    for (const { event, line } of tells) {
      expect(line).toMatch([/./, /^A quarter turn/, /^A half turn/, /^Three quarter/, /^A whole turn/][event.turn.quarters]);
      expect(line).toMatch(event.turn.way === 1 ? / clockwise/ : / counterclockwise/);
      expect(line).toMatch(event.spot === "top" ? /at the top\?$/ : /down here\?$/);
    }
  });

  it("of the floor: its name, its squares, and that two halves make one only where there are halves", () => {
    for (const { event, line } of everySaid<Extract<StageEvent, { type: "ask" }>>("tiling", "ask")) expect(line).toContain(event.floor);
    for (const { event, line } of everySaid<Extract<StageEvent, { type: "right" }>>("tiling", "right")) expect(line.toLowerCase()).toContain(["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen"][event.squares]);
    const others = everySaid<Extract<StageEvent, { type: "other" }>>("tiling", "other");
    expect(others.length).toBeGreaterThan(5);
    for (const { event, game, line } of others) {
      expect(line).toMatch(event.right === "more" ? /more than/ : /fewer than/);
      expect(/hal(f|ves)/.test(line), line).toBe(game.id === "tiling" && game.state.tiles.includes("half"));
    }
  });
});

describe("a quiet while", () => {
  it("on the stage is broken by something that can be done as the tiles lie", () => {
    const told = { place: 0, other: 0, up: 0 };
    const rng = createRng(8);
    for (let k = 0; k < 240; k++) {
      let state = tickStage(startStage(1 + (k % 3), k * 7, 0), 0.1).state;
      for (let i = 0; i < 40 && state.step === "lay" && state.hand !== null; i++) {
        state = { ...pressStage(state, pick(rng, ["left", "right", "up", "down", "go", "go", "turn", "next"] as const)).state, lit: false };
        if (state.step !== "lay" || state.hand === null) break;
        const { line } = activityWords({ game: "tiling", event: { type: "remind" } }, { id: "tiling", state })!;
        const free = freeParts(state);
        const fits = state.tiles.map((kind, tile) => state.laid[tile] === null && placesFor(state.floor, free, kind).length > 0);
        const label = `${state.floor.name}: ${line}`;
        if (fits[state.hand]) {
          expect(line, label).toMatch(/free place/);
          told.place++;
        } else if (fits.includes(true)) {
          expect(line, label).toMatch(/another/);
          told.other++;
        } else {
          expect(line, label).toBe("Take one up again, to make room for the next tile!");
          told.up++;
        }
      }
    }
    for (const times of Object.values(told)) expect(times).toBeGreaterThan(20);
  });

  it("is broken after eleven seconds by what to do, said for the game as it stands, and again when the help is lit", () => {
    for (const id of STANDING) {
      for (const round of [1, 2, 3]) {
        let game = startActivity(id, round, 4, 0);
        const lines: { at: number; line: string }[] = [];
        for (let t = 0.1; t < 36; t += 0.1) {
          const step = tickActivity(game, t, still);
          game = step.game;
          for (const event of step.events) {
            const words = activityWords(event, game);
            if (words) lines.push({ at: t, line: words.line });
          }
        }
        // The question, what to do twice, and then what lights up: never two lines within a few seconds.
        expect(lines.map(({ at }) => Math.round(at)), `${id} ${round}`).toEqual([0, FAIR.remindAfter, 2 * FAIR.remindAfter, 3 * FAIR.remindAfter]);
        expect(lines[1].line).toBe(lines[2].line);
        expect(lines[3].line, `${id} ${round}`).toMatch(/glowing/);
        expect(lines[1].line, `${id} ${round}`).not.toMatch(/glowing/);
      }
    }
  });

  it("asks for a hoop back as soon as no other can be tossed, and for one more while it can", () => {
    const reminded = (round: number, total: number, over: readonly number[]) => {
      const game = startActivity("tossing", round, 4, 0) as Extract<ActivityGame, { id: "tossing" }>;
      return activityWords({ game: "tossing", event: { type: "remind" } }, { ...game, state: { ...game.state, total, over } })!.line;
    };
    // Too many; just as many, but not with three; and three that are too few.
    for (const [round, total, over] of [[1, 7, [5, 5]], [2, 10, [10]], [2, 20, [5, 5, 5]]] as const) expect(reminded(round, total, over)).toBe("Take one back, and try another peg!");
    expect(reminded(2, 20, [5, 5])).toBe("That is 10 so far, and we want 20!");
    expect(reminded(1, 20, [5, 5, 5])).toBe("That is 15 so far, and we want 20!");
  });
});

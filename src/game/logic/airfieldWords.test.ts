/** What is said at Skylark Airfield: the welcome, the friends' own talk, the hints, and a line for everything worth one in the six games. */
import { describe, expect, it } from "vitest";
import { sayingTime } from "@/game/audio/director";
import { createRng, randInt, randRange } from "@/game/core/rng";
import { CONTINENT_IDS, ashore, continent, continentAt, type ContinentId } from "@/game/world/airfield/continents";
import { AIRFIELD_FRIENDS, NPCS, PINWHEELS } from "@/game/world/airfield/layout";
import { CARGO_SITE, HANGARS, PATCHWORKS, RUNWAY, SPIRAL, WINDMILL_SITE } from "@/game/world/airfield/sites";
import { AIRFIELD_GAMES, PLANE_GAMES, type AirfieldGameId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { airfieldMove } from "@/test/airfieldGames";
import { activityWords, againWords, stillTrue, type ActionWords } from "./actionWords";
import { pressActivity, startActivity, tapActivity, tickActivity, type ActivityEvent, type ActivityGame, type AnyPress } from "./activities";
import { byTheWay } from "./castleWords";
import { celebrationFromRewards } from "./celebrations";
import { npcDialog } from "./dialogs";
import { FAIR } from "./fairGame";
import type { HighLowEvent } from "./highLow";
import type { LevelLoadEvent } from "./levelLoad";
import { MINIGAMES } from "./minigames";
import { jobAction, jobAsk, jobLine, welcomeLine } from "./narration";
import { photoTo as photoPlaceOf, type PhotoFlightEvent } from "./photoFlight";
import type { PlaneEvent } from "./plane";
import { completeMission, completePuzzleRound, createProgress, findLittleOne, startMission } from "./progression";
import type { RingRaceEvent, RingRaceState } from "./ringRace";
import type { SkyDrawingEvent } from "./skyDrawing";
import type { WorldPostEvent } from "./worldPost";

const airfield = getWorld("airfield");
const gliders = airfield.mission.littleOnes.map((g) => g.id);
const found = (ids: readonly string[]) => ids.reduce((p, id) => findLittleOne(p, id), startMission(createProgress(), "airfield"));

/** Words nobody at the airfield uses: a child is not told they are wrong, nothing falls out of the sky, nothing is let down on anybody, and nothing frightens. */
const NEVER = /\b(wrong|fail\w*|lose|lost|bad|not|missed|mistake|oops|last place|win|won|winner|prize|crash\w*|fall|falls|falling|fell|hit|hits|shoot\w*|shot|bomb\w*|drop\w*|fire\w*|danger\w*|safe\w*|alarm|emergency|scary|hurry|late|slow|slowest)\b/i;

describe("the words of Skylark Airfield", () => {
  it("welcome Milo and tell him that the plane is his", () => {
    const welcome = welcomeLine("airfield", createProgress());
    expect(welcome).toMatch(/^Welcome to Skylark Airfield! .*your plane/);
    expect(welcome.length).toBeLessThanOrEqual(95);
    expect(celebrationFromRewards([{ type: "world-complete", world: "airfield" }])).toMatchObject({ title: "Skylark Airfield Champion!", icon: "✈️" });
  });

  it("ask for a hand with the pinwheels, and thank him when they all go round", () => {
    const n = PINWHEELS.length;
    expect(jobAsk("spin")).toMatch(/spin\?$/);
    expect(jobAction("spin")).toMatch(/spin/i);
    expect(jobLine("spin", 1, n)).toMatch(/^Round and round/);
    expect(jobLine("spin", n / 2, n)).toMatch(/^Three .*! Three more to go!$/);
    expect(jobLine("spin", n, n)).toMatch(/^All six /);
    expect(welcomeLine("airfield", found([]))).toMatch(/^Welcome back to Skylark Airfield! Six .* pinwheels .*\?$/);
    expect(welcomeLine("airfield", found([])).length).toBeLessThanOrEqual(95);
  });

  it("have Suki ask for her five gliders, count them, thank Milo, and then ask him to a party", () => {
    const ask = npcDialog("suki", createProgress());
    expect(ask.action).toEqual({ type: "start-rescue" });
    // The last line says where the first of them is hiding.
    expect(ask.lines).toHaveLength(4);
    expect(ask.lines[0]).toMatch(/^[A-Z][a-z, -]+! Hello, Milo! .*Skylark Airfield/);
    expect(ask.lines.join(" ")).toMatch(/Puff, Gust, Breeze, Flit and Drift/);
    expect(npcDialog("suki", found([])).lines[0]).toMatch(/five gliders are still out/);
    expect(npcDialog("suki", found(gliders.slice(0, 4))).lines[0]).toBe("You found four! Only one more to find.");
    expect(npcDialog("suki", found(gliders)).action).toEqual({ type: "complete-rescue" });
    expect(npcDialog("suki", found(gliders)).lines.join(" ")).toMatch(/Thank you, Milo/);
    // From then on the last chapter has the word (see its own words).
    expect(npcDialog("suki", completeMission(found(gliders), "airfield")).lines[0]).toMatch(/our big party/);
  });

  it("give every glider a hint that is true", () => {
    const at = Object.fromEntries(airfield.mission.littleOnes.map((g) => [g.id, g]));
    const hint = (before: number) => npcDialog("suki", found(gliders.slice(0, before))).lines[1];
    const between = (p: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(p.x - a.x, p.z - a.z) + Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(a.x - b.x, a.z - b.z);
    // West is the way x falls, and north the way z falls.
    expect(hint(0)).toMatch(/^Puff .* between the windmill and the hedge that goes round and round\.$/);
    expect(at.puff.x).toBeLessThan(-70);
    expect(between(at.puff, SPIRAL, WINDMILL_SITE)).toBeLessThan(5);
    expect(hint(1)).toMatch(/^Gust .* between Suki and the striped tents\.$/);
    expect(at.gust.x - (RUNWAY.x + RUNWAY.halfLength)).toBeGreaterThan(5);
    expect(at.gust.x - (RUNWAY.x + RUNWAY.halfLength)).toBeLessThan(15);
    expect(Math.abs(at.gust.z - RUNWAY.z)).toBeLessThan(15);
    expect(hint(2)).toMatch(/^Breeze .* between the blue hangar and the windmill\.$/);
    const west = HANGARS.reduce((a, b) => (a.x < b.x ? a : b));
    expect(between(at.breeze, west, WINDMILL_SITE)).toBeLessThan(5);
    expect(hint(3)).toMatch(/^Flit .* by the sea, past the fields of flowers\.$/);
    expect(at.flit.x).toBeLessThan(-60);
    for (const field of PATCHWORKS) expect(at.flit.z).toBeLessThan(field.z - 12);
    expect(hint(4)).toMatch(/^Drift .* near the big cargo plane\.$/);
    expect(at.drift.x - (CARGO_SITE.x + CARGO_SITE.radius)).toBeGreaterThan(2);
    expect(at.drift.x - (CARGO_SITE.x + CARGO_SITE.radius)).toBeLessThan(10);
    expect(Math.abs(at.drift.z - CARGO_SITE.z)).toBeLessThan(5);
  });

  it("host each game by a friend of its own, who says hello, how it is played, and afterwards asks for another go", () => {
    const done = AIRFIELD_GAMES.reduce((p, game) => completePuzzleRound(p, game, 3), createProgress());
    for (const game of AIRFIELD_GAMES) {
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
    const scripts = [createProgress(), ...gliders.map((_, i) => found(gliders.slice(0, i))), found(gliders), completeMission(found(gliders), "airfield"), AIRFIELD_GAMES.reduce((p, game) => completePuzzleRound(p, game, 3), createProgress())].flatMap((p) => NPCS.map((npc) => npcDialog(npc.id, p)));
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
  zooming: Record<RingRaceEvent["type"], boolean>;
  drawing: Record<SkyDrawingEvent["type"], boolean>;
  posting: Record<WorldPostEvent["type"], boolean>;
  spotting: Record<PhotoFlightEvent["type"], boolean>;
  landing: Record<HighLowEvent["type"], boolean>;
  balancing: Record<LevelLoadEvent["type"], boolean>;
} = {
  zooming: { ready: true, go: true, plane: true, ring: true, miss: false, call: true, lap: true, passed: true, astray: true, waiting: true, home: true, finish: true, done: false },
  drawing: { ask: true, puff: true, other: true, glow: false, remind: true, finish: true, done: false },
  posting: { ask: true, drop: false, post: true, other: true, splash: true, glow: false, remind: true, finish: true, done: false },
  spotting: { ask: true, click: false, snap: true, other: true, nothing: true, hint: true, glow: false, finish: true, done: false },
  landing: { ask: true, call: false, land: true, other: true, glow: false, remind: true, finish: true, done: false },
  balancing: { ask: true, put: true, take: false, move: false, spare: true, tips: true, level: true, glow: false, remind: true, finish: true, done: false },
};
const PLANE_HEARD: Record<PlaneEvent["type"], boolean> = { bump: false, takeoff: false, land: false, loop: true, waggle: true, edge: true };

type Heard = [ActivityEvent, ActivityGame];
const still = { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 } };
const GROUND = AIRFIELD_GAMES.filter((id) => !PLANE_GAMES.includes(id));
const PRESSES: readonly AnyPress[] = ["left", "right", "go", "go", "up"];

/** Plays a game as somebody who can, or anyhow, or not at all for a while. */
function played(id: AirfieldGameId, round: number, seed: number, child: "well" | "wild" | "quiet"): Heard[] {
  const out: Heard[] = [];
  const rng = createRng(seed * 31 + round);
  let game = startActivity(id, round, seed, 0);
  let hands = still;
  let next = 0.6;
  for (let t = 0.1; t < (child === "quiet" ? 45 : 110) && game.state.phase !== "done"; t += 0.1) {
    const move = child === "well" ? airfieldMove(game) : null;
    const ticked = tickActivity(game, t, { ...still, ...(move && "hands" in move ? move.hands : hands) });
    game = ticked.game;
    for (const event of ticked.events) out.push([event, game]);
    if (child === "quiet" || t < next) continue;
    next = t + (child === "well" ? 0.4 : randRange(rng, 0.4, 1.4));
    hands = { ...still, steer: randInt(rng, -1, 1), throttle: randInt(rng, 0, 1), brake: randInt(rng, 0, 1), ...{ hop: rng() < 0.4 } };
    if (!GROUND.includes(id)) continue;
    const worked = move && "tap" in move ? tapActivity(game, move.tap) : child === "well" ? null : rng() < 0.5 ? pressActivity(game, PRESSES[randInt(rng, 0, PRESSES.length - 1)]) : tapActivity(game, randInt(rng, 0, 5));
    if (!worked) continue;
    game = worked.game;
    for (const event of worked.events) out.push([event, game]);
  }
  return out;
}

const race = (round = 1, over: Partial<RingRaceState> = {}): Extract<ActivityGame, { id: "zooming" }> => {
  const game = startActivity("zooming", round, 1, 0) as Extract<ActivityGame, { id: "zooming" }>;
  return { ...game, state: { ...game.state, ...over } };
};

/** The race: everything it can say. */
function raced(): Heard[] {
  const events: RingRaceEvent[] = [
    { type: "ready" },
    { type: "miss" },
    { type: "astray" },
    { type: "waiting" },
    ...(["up", "down", "left", "right", "ahead"] as const).map((way): RingRaceEvent => ({ type: "call", way })),
    ...[1, 2, 3, 4, 5, 6, 10, 11, 25].map((row): RingRaceEvent => ({ type: "ring", row })),
    { type: "lap", lap: 1, left: 1 },
    { type: "lap", lap: 1, left: 2 },
    { type: "lap", lap: 2, left: 1 },
    ...AIRFIELD_FRIENDS.flatMap((rider): RingRaceEvent[] => [{ type: "passed", rider }, ...[1, 2, 7].map((place): RingRaceEvent => ({ type: "home", rider, place }))]),
    ...[1, 2, 3, 4, 5, 6, 7, 8].map((place): RingRaceEvent => ({ type: "finish", place })),
    { type: "done", passed: true },
    ...([{ type: "bump" }, { type: "takeoff" }, { type: "land" }, { type: "loop" }, { type: "waggle" }, { type: "edge" }] as PlaneEvent[]).map((event): RingRaceEvent => ({ type: "plane", event })),
  ];
  return [...events.map((event): Heard => [{ game: "zooming", event }, race()]), ...[1, 2, 3].map((round): Heard => [{ game: "zooming", event: { type: "go" } }, race(round)]), [{ game: "zooming", event: { type: "ring", row: 1 } }, race(1, { next: 1 })]];
}

let all: Heard[] | null = null;
/** Everything that happens in the six games, played by children of three kinds. */
const everyEvent = (): Heard[] =>
  (all ??= [
    ...raced(),
    ...AIRFIELD_GAMES.slice(1).flatMap((id) => [1, 2, 3].flatMap((round) => [...[1, 2, 3, 4, 5, 6].flatMap((seed) => played(id, round, seed, "well")), ...[7, 8, 9, 10, 11, 12, 13, 14].flatMap((seed) => played(id, round, seed, "wild")), ...[15, 16].flatMap((seed) => played(id, round, seed, "quiet"))])),
  ]);

interface Line {
  game: AirfieldGameId;
  type: string;
  words: ActionWords;
}
/** Every different line there is, with where it came from. */
function everyLine(): Line[] {
  const out = new Map<string, Line>();
  for (const [event, game] of everyEvent()) {
    const words = activityWords(event, game);
    if (words) out.set(`${event.game} ${event.event.type} ${words.line}`, { game: event.game as AirfieldGameId, type: event.event.type, words });
  }
  return [...out.values()];
}

describe("what is said in the airfield's games", () => {
  it("is a line for every event that is worth one, and nothing for the others", () => {
    const [heard, happened] = [new Set<string>(), new Set<string>()];
    for (const [event, game] of everyEvent()) {
      happened.add(`${event.game} ${event.event.type}`);
      if (activityWords(event, game)) heard.add(`${event.game} ${event.event.type}`);
    }
    const kinds = AIRFIELD_GAMES.flatMap((id) => Object.entries(HEARD[id]).map(([type, worth]) => ({ kind: `${id} ${type}`, worth })));
    // Nothing in the list that never happens, so that every line has been looked at.
    expect(kinds.map(({ kind }) => kind).filter((kind) => !happened.has(kind))).toEqual([]);
    expect([...heard].sort()).toEqual(kinds.filter(({ worth }) => worth).map(({ kind }) => kind).sort());
    for (const [type, worth] of Object.entries(PLANE_HEARD)) expect(activityWords({ game: "zooming", event: { type: "plane", event: { type } as PlaneEvent } }, race()) !== null, type).toBe(worth);
  }, 60_000);

  it("is short, whole and kind", () => {
    const lines = everyLine();
    expect(lines.length).toBeGreaterThan(200);
    for (const { game, type, words } of lines) {
      const label = `${game} ${type}: ${words.line}`;
      expect(words.line.length, label).toBeLessThanOrEqual(60);
      // Whoever races has their eyes on the rings: what is shown there meanwhile is no longer than two short rows.
      if (game === "zooming" && type !== "finish") expect(words.line.length, label).toBeLessThanOrEqual(40);
      for (const line of [words.line, words.say ?? words.line]) {
        expect(line, label).toMatch(/^[A-Z0-9]/);
        expect(line, label).toMatch(/[!?.…]$/);
        expect(line, label).not.toMatch(NEVER);
        expect(line, label).not.toMatch(/undefined|NaN|null|\.\d|\bthe the\b/);
        expect(line, label).not.toMatch(/\ba [aeiou]/i);
        // One of a thing is one thing.
        expect(line, label).not.toMatch(/\b(?:one|1) (?:rings|laps|crates|planes|parcels)\b/i);
      }
    }
  }, 60_000);

  it("asks as a call, cheers at the end, and holds out help as help", () => {
    const tones: Record<string, ActionWords["tone"]> = { ask: "call", call: "call", finish: "cheer", remind: "help", hint: "help", waiting: "help", astray: "help", other: "oops", splash: "oops", nothing: "oops", tips: "oops", spare: "oops", puff: "count", put: "count", post: "good", snap: "good", land: "good", level: "good", ring: "good", passed: "good" };
    for (const { game, type, words } of everyLine()) if (type in tones) expect(words.tone, `${game} ${type}: ${words.line}`).toBe(tones[type]);
  }, 60_000);

  it("is nothing for a game that is not being played", () => {
    const other = startActivity("racing", 1, 1, 0);
    for (const [event] of everyEvent()) expect(activityWords(event, other)).toBeNull();
  }, 60_000);

  it("is a different question after each game, when a round is to be played again", () => {
    expect(new Set(AIRFIELD_GAMES.map((id) => againWords(id).line)).size).toBe(6);
  });

  it("calls everybody by the name they have", () => {
    const names = new Map(NPCS.map((npc) => [npc.id, npc.name.split(" ")[0]]));
    for (const rider of AIRFIELD_FRIENDS) {
      expect(activityWords({ game: "zooming", event: { type: "passed", rider } }, race())!.line).toContain(names.get(rider));
      expect(activityWords({ game: "zooming", event: { type: "home", rider, place: 1 } }, race())!.line).toContain(names.get(rider));
    }
  });
});

/** The line for one event of a game as it stands. */
const said = (event: ActivityEvent, game: ActivityGame): string | null => activityWords(event, game)?.line ?? null;
/** All the events of one kind in a game, with the game as it was then. */
const everySaid = <E>(id: AirfieldGameId, type: string): { event: E; game: ActivityGame; line: string }[] =>
  everyEvent().flatMap(([event, game]) => (event.game === id && event.event.type === type ? [{ event: event.event as E, game, line: said(event, game)! }] : []));
const numbers = (line: string) => (line.match(/\d+/g) ?? []).map(Number);
/** Where a line tells to look, as it is seen from above: so far to the right and so far down. */
const wayIn = (line: string) => ({ x: /\bright\b/.test(line) ? 1 : /\bleft\b/.test(line) ? -1 : 0, z: /\bdown\b/.test(line) ? 1 : /\bup\b/.test(line) ? -1 : 0 });

describe("what is said is true", () => {
  it("of a place in the race, and only of the first of them", () => {
    const line = (event: RingRaceEvent, round = 1) => said({ game: "zooming", event }, race(round));
    for (const [round, laps] of [[1, /^Go! Two laps/], [2, /^Go! Two laps/], [3, /^Go! Three laps/]] as const) expect(line({ type: "go" }, round)).toMatch(laps);
    expect(line({ type: "lap", lap: 1, left: 1 })).toMatch(/^Last lap/);
    expect(line({ type: "lap", lap: 1, left: 2 })).toMatch(/two more/i);
    expect(line({ type: "home", rider: "marco", place: 2 })).toBeNull();
    expect(line({ type: "finish", place: 1 })).toMatch(/First/);
    expect(line({ type: "finish", place: 5 })).toMatch(/fifth/);
    // Whoever comes home behind everybody is not told so.
    expect(line({ type: "finish", place: 8 })).not.toMatch(/eighth|last/i);
    // Three in a row, and then every five of them; and what a ring is for, at the very first.
    expect([1, 2, 3, 4, 5, 6, 10, 11, 15].filter((row) => line({ type: "ring", row }) !== null)).toEqual([3, 5, 10, 15]);
    expect(line({ type: "ring", row: 10 })).toMatch(/^Ten rings/);
    expect(said({ game: "zooming", event: { type: "ring", row: 1 } }, race(2, { next: 1 }))).toMatch(/push/);
    for (const way of ["up", "down", "left", "right"] as const) expect(line({ type: "call", way })!.toLowerCase()).toContain(way);
    expect(line({ type: "call", way: "ahead" })).toMatch(/^Straight on/);
    // Who is flown past is a remark by the way, and cuts nothing short.
    for (const [event, game] of raced()) expect(byTheWay(event), said(event, game) ?? "").toBe(event.event.type === "passed");
  });

  it("of the count in Sky Drawing: the number flown through, the last one before it, and how the count goes on", () => {
    for (const { event, game, line } of everySaid<Extract<SkyDrawingEvent, { type: "ask" }>>("drawing", "ask")) {
      expect(numbers(line)).toEqual([event.from]);
      expect(line).toMatch({ 1: / twos!/, 2: / threes!/, 3: / fours!/ }[game.state.round]!);
    }
    for (const { event, line } of everySaid<Extract<SkyDrawingEvent, { type: "puff" }>>("drawing", "puff")) {
      expect(numbers(line)).toEqual([event.n]);
      expect(/last/.test(line)).toBe(event.left === 0);
    }
    const others = everySaid<Extract<SkyDrawingEvent, { type: "other" }>>("drawing", "other");
    expect(others.length).toBeGreaterThan(20);
    for (const { event, line } of others) {
      if (event.after === null) expect(numbers(line)).toEqual([event.n, event.next]);
      else {
        expect(numbers(line)).toEqual([event.n, event.by, event.after]);
        expect(event.after + event.by).toBe(event.next);
        // What comes next is for the child to say.
        expect(line).toMatch(/What is \d more than \d+\?$/);
      }
    }
    for (const { game, line } of everySaid("drawing", "finish")) expect(line).toContain((game.state as { figure: string }).figure);
  }, 60_000);

  it("of the World Garden: whose lawn it is, who lives there, and which way the right one lies", () => {
    const asks = everySaid<Extract<WorldPostEvent, { type: "ask" }>>("posting", "ask");
    for (const { event, line } of asks) {
      for (const id of event.wanted) {
        expect(line.includes(continent(id).animal), line).toBe(event.clue === "animal");
        expect(line.includes(continent(id).name), line).toBe(event.clue !== "animal");
      }
    }
    for (const { event, line } of everySaid<Extract<WorldPostEvent, { type: "post" }>>("posting", "post")) {
      expect(line).toContain(continent(event.at).name);
      expect(line.includes(event.animal), line).toBe(event.left === 0);
      expect(continent(event.at).animal).toBe(event.animal);
    }
    const others = everySaid<Extract<WorldPostEvent, { type: "other" }>>("posting", "other");
    expect(others.length).toBeGreaterThan(20);
    const far = (a: ContinentId, b: ContinentId) => Math.hypot(continent(a).middle.x - continent(b).middle.x, continent(a).middle.z - continent(b).middle.z);
    for (const { event, game, line } of others) {
      const near = event.wanted.reduce((a, b) => (far(event.at, b) < far(event.at, a) ? b : a));
      const [x, z] = [continent(near).middle.x - continent(event.at).middle.x, continent(near).middle.z - continent(event.at).middle.z];
      const way = wayIn(line);
      expect(Math.abs(way.x) + Math.abs(way.z), line).toBe(1);
      expect(way.x * x + way.z * z, line).toBeGreaterThan(0);
      // Antarctica lies along the whole foot of the map: below everybody, however far off its middle is.
      if (near === "antarctica") expect(way, line).toEqual({ x: 0, z: 1 });
      else expect(Math.abs(way.x * x + way.z * z), line).toBeCloseTo(Math.max(Math.abs(x), Math.abs(z)), 6);
      const animal = game.id === "posting" && game.state.clue === "animal";
      // Where the animal lives is what is asked: only who lives here is told.
      expect(line.includes(continent(near).name), line).toBe(!animal);
      expect(line).toContain(animal ? continent(event.at).animal : continent(event.at).name);
    }
  }, 60_000);

  it("of which way a lawn lies from another: whoever flies that way comes to it, and not past it", () => {
    const game = startActivity("posting", 3, 1, 0);
    /** Places all over a continent's own lands. */
    const over = (id: ContinentId) => {
      const out: { x: number; z: number }[] = [];
      for (let x = -70; x <= 70; x += 3) for (let z = -105; z <= -18; z += 3) if (continentAt(x, z) === id) out.push({ x, z });
      return out;
    };
    const places = new Map(CONTINENT_IDS.map((id) => [id, over(id)]));
    const wrong: string[] = [];
    for (const at of CONTINENT_IDS) for (const to of CONTINENT_IDS) {
      if (at === to) continue;
      const { line } = activityWords({ game: "posting", event: { type: "other", at, wanted: [to] } }, game)!;
      const way = wayIn(line);
      // From how many places over the one the nearest shore of the other lies more or less that way. (Most lie aslant from one another: two ways are as good as each other then.)
      const from = places.get(at)!;
      const good = from.filter((place) => {
        const goal = ashore(to, place.x, place.z);
        const [x, z] = [goal.x - place.x, goal.z - place.z];
        return way.x * x + way.z * z > Math.hypot(x, z) * Math.cos((60 * Math.PI) / 180);
      });
      if (good.length < from.length / 3) wrong.push(`${line} (${good.length} of ${from.length})`);
    }
    expect(wrong).toEqual([]);
  });

  it("of the photos: what is on them, which are turned, and which way to fly", () => {
    const asks = everySaid<Extract<PhotoFlightEvent, { type: "ask" }>>("spotting", "ask");
    expect(new Set(asks.map(({ event }) => event.turned)).size).toBe(4);
    for (const { event, line } of asks) expect(/turned/.test(line), line).toBe(event.turned > 0);
    const others = everySaid<Extract<PhotoFlightEvent, { type: "other" }>>("spotting", "other");
    expect(new Set(others.map(({ line }) => line)).size).toBeGreaterThan(5);
    const words: Record<string, RegExp> = { heart: /heart/, star: /star/, spiral: /spiral/, cargo: /cargo plane/, pier: /pier/, lighthouse: /lighthouse/, "tent-round": /round tent/, "tent-square": /square tent/, "tent-corners": /three-cornered tent/ };
    for (const { event, line } of [...others, ...everySaid<Extract<PhotoFlightEvent, { type: "snap" }>>("spotting", "snap")]) if (event.thing in words) expect(line).toMatch(words[event.thing]);
    // Two patchworks have the same four fields, and only their places differ.
    for (const { event, line } of others) expect(/order/.test(line), line).toBe(event.thing.startsWith("patch") && event.wanted.startsWith("patch"));
    const hints = [...everySaid<Extract<PhotoFlightEvent, { type: "hint" }>>("spotting", "hint")];
    expect(hints.length).toBeGreaterThan(5);
    const ways = { north: [0, -1], "north-east": [1, -1], east: [1, 0], "south-east": [1, 1], south: [0, 1], "south-west": [-1, 1], west: [-1, 0], "north-west": [-1, -1] } as const;
    for (const [way, [x, z]] of Object.entries(ways)) {
      const line = said({ game: "spotting", event: { type: "hint", way: way as keyof typeof ways } }, startActivity("spotting", 1, 1, 0))!;
      expect(wayIn(line), line).toEqual({ x, z });
    }
  }, 60_000);

  it("of the planes: which is the lowest, the highest or in between, and where the right one is", () => {
    const lands = everySaid<Extract<HighLowEvent, { type: "land" }>>("landing", "land");
    expect(lands.length).toBeGreaterThan(50);
    for (const { event, game, line } of lands) {
      // The question has just named the two it lies between: said again, three numbers of hundreds would take longer than the plane does to land.
      expect(numbers(line)).toEqual([event.n]);
      if (event.rule.kind === "between") {
        expect(line).toContain("in between");
        expect(event.n > event.rule.low && event.n < event.rule.high).toBe(true);
      } else {
        // The only one left of five is not the lowest of any.
        expect(line).toContain(event.left === 0 && game.state.round < 3 ? "last" : event.rule.kind);
      }
      // And it is over before the next question has waited long for it, though a number of hundreds takes two seconds.
      expect(sayingTime(line), line).toBeLessThan(event.left === 0 && game.state.round < 3 ? 4600 : 4000);
    }
    const others = everySaid<Extract<HighLowEvent, { type: "other" }>>("landing", "other");
    expect(new Set(others.map(({ event }) => event.rule.kind)).size).toBe(3);
    for (const { event, game, line } of others) {
      if (game.id !== "landing") throw new Error("not the tower");
      expect(line).toMatch(event.look === "lower" ? /lower!$/ : /higher!$/);
      const up = game.state.planes.filter((p) => !p.landed).map((p) => p.n);
      expect(up.some((n) => (event.look === "lower" ? n < event.n : n > event.n)), line).toBe(true);
      expect(numbers(line)[0]).toBe(event.n);
      if (event.rule.kind !== "between") continue;
      const other = numbers(line)[1];
      expect(line).toMatch(event.look === "lower" ? / more than / : / less than /);
      expect(other, line).toBe(event.look === "lower" ? event.rule.high : event.rule.low);
      expect(event.look === "lower" ? event.n > other : event.n < other, line).toBe(true);
    }
    for (const { event, game, line } of everySaid<Extract<HighLowEvent, { type: "ask" }>>("landing", "ask")) {
      if (event.rule.kind === "between") expect(numbers(line)).toEqual([event.rule.low, event.rule.high]);
      else expect(line).toContain(event.waiting === 1 ? "last" : event.rule.kind);
      // How many there are is only told as they come: so many as there are.
      if (event.first || game.state.round === 3) expect(line.toLowerCase()).toContain(event.waiting === 5 ? "five" : "four");
    }
    // In the last round one of each four is called down, and the others still wait in their clouds when it is over.
    const ends = everySaid<Extract<HighLowEvent, { type: "finish" }>>("landing", "finish");
    expect(new Set(ends.map(({ game }) => game.state.round)).size).toBe(3);
    for (const { game, line } of ends) {
      if (game.id !== "landing") throw new Error("not the tower");
      expect(/all the planes/i.test(line), line).toBe(game.state.planes.every((p) => p.landed));
    }
  }, 60_000);

  it("of the crates: which end is down, where the crate belongs, and what holds up what", () => {
    const steps = (list: readonly number[]) => [...list].sort((a, b) => a - b);
    const levels = everySaid<Extract<LevelLoadEvent, { type: "level" }>>("balancing", "level");
    expect(new Set(levels.map(({ event }) => `${event.ours}/${event.theirs}`)).size).toBeGreaterThan(6);
    for (const { event, line } of levels) {
      const [all, first] = [numbers(line), new Set(event.ours).size];
      expect(event.ours.reduce((a, b) => a + b, 0)).toBe(event.theirs.reduce((a, b) => a + b, 0));
      if (event.ours.length === event.theirs.length) continue;
      expect(all.slice(0, first), line).toEqual([...new Set(steps(event.ours))]);
      expect(all.slice(first), line).toEqual([...new Set(steps(event.theirs))]);
    }
    for (const { event, line } of everySaid<Extract<LevelLoadEvent, { type: "ask" }>>("balancing", "ask")) expect(numbers(line), line).toEqual([...new Set(steps(event.theirs))]);
    const tips = everySaid<Extract<LevelLoadEvent, { type: "tips" }>>("balancing", "tips");
    expect(new Set(tips.map(({ event }) => `${event.down} ${event.go}`)).size).toBe(4);
    for (const { event, game, line } of tips) {
      expect(line).toContain(`The ${event.down} is down`);
      expect(line).toMatch(event.go === "further" ? /further out!$/ : /nearer in!$/);
      if (game.id !== "balancing") throw new Error("not the cargo plane");
      // Down at Milo's end: his crates stand too far out.
      expect(event.go, line).toBe(event.down === game.state.side ? "nearer" : "further");
      expect(/your crate/.test(line), line).toBe(game.state.crates === 1);
    }
    for (const { event, game, line } of everySaid<Extract<LevelLoadEvent, { type: "put" }>>("balancing", "put")) {
      if (game.id !== "balancing") throw new Error("not the cargo plane");
      // Only while there is one to come, and all is well so far.
      const more = game.state.ours.reduce((a, b) => a + b, 0) - game.state.theirs.reduce((a, b) => a + b, 0);
      if (event.left > 0 && more < 0) expect(line).toBe("One crate to go!");
      else expect(line).toBeNull();
    }
  }, 60_000);
});

describe("a quiet while", () => {
  it("is broken after eleven seconds by what to do, said for the game as it stands, and again when the help is lit", () => {
    for (const id of AIRFIELD_GAMES.slice(1)) {
      for (const round of [1, 2, 3]) {
        // In the air she finds her own way after a while: up to then the two are alike.
        const lines: { at: number; line: string; type: string }[] = [];
        let game = startActivity(id, round, 4, 0);
        for (let t = 0.1; t < (GROUND.includes(id) ? 36 : 12); t += 0.1) {
          const step = tickActivity(game, t, still);
          game = step.game;
          for (const event of step.events) {
            const words = activityWords(event, game);
            if (words) lines.push({ at: Math.round(t), line: words.line, type: event.event.type });
          }
        }
        const told = lines.filter(({ type }) => type === "remind" || type === "hint");
        expect(lines[0], `${id} ${round}`).toMatchObject({ at: 0, type: "ask" });
        expect(told[0]?.at ?? FAIR.remindAfter, `${id} ${round}`).toBe(FAIR.remindAfter);
        if (!GROUND.includes(id)) continue;
        expect(lines.map(({ at }) => at), `${id} ${round}`).toEqual([0, FAIR.remindAfter, 2 * FAIR.remindAfter, 3 * FAIR.remindAfter]);
        expect(lines[1].line).toBe(lines[2].line);
        expect(lines[3].line, `${id} ${round}`).toMatch(/glowing/);
        expect(lines[1].line, `${id} ${round}`).not.toMatch(/glowing/);
      }
    }
  });

  it("asks for the very thing that comes next", () => {
    const unlit = (id: AirfieldGameId, round: number, over: object = {}) => {
      const game = startActivity(id, round, 3, 0);
      return { ...game, state: { ...game.state, lit: false, ...over } } as ActivityGame;
    };
    const reminded = (game: ActivityGame) => said({ game: game.id, event: { type: "remind" } } as ActivityEvent, game)!;
    for (const round of [1, 2, 3]) {
      for (const next of [1, 4]) {
        const game = unlit("drawing", round, { next });
        if (game.id !== "drawing") throw new Error("not the drawing");
        const line = reminded(game);
        const [by, last] = numbers(line);
        expect(by, line).toBe(game.state.by);
        expect(last + by, line).toBe(game.state.puffs.find((puff) => puff.step === next)!.n);
      }
      const post = unlit("posting", round);
      if (post.id !== "posting") throw new Error("not the post");
      const { name, animal } = continent(post.state.wanted[0]);
      expect(reminded(post)).toContain(round === 2 ? animal : name);
      expect(reminded(post).includes(name), reminded(post)).toBe(round !== 2);
    }
    // With one plane left there is nothing to choose.
    for (const round of [1, 2]) {
      const five = unlit("landing", round);
      if (five.id !== "landing") throw new Error("not the tower");
      expect(reminded(five)).toMatch(round === 1 ? /Which is the lowest\?$/ : /Which is the highest\?$/);
      const one = unlit("landing", round, { planes: five.state.planes.map((plane, i) => ({ ...plane, landed: i > 0 })) });
      expect(reminded(one)).toMatch(/One is still up there/);
    }
    expect(reminded(unlit("landing", 3, { rule: { kind: "between", low: 300, high: 700 } }))).toBe("Which is more than 300 and less than 700?");
  });

  it("speaks of what glows only while it does", () => {
    for (const id of AIRFIELD_GAMES.slice(1)) {
      for (const { game, line } of everySaid(id, "remind")) expect(/glowing/.test(line), `${id}: ${line}`).toBe((game.state as { lit: boolean }).lit);
    }
  }, 60_000);
});

/** Where the thing on the photo is that is asked for. */
const photoPlace = (game: Extract<ActivityGame, { id: "spotting" }>) => photoPlaceOf(game.state);

describe("a line that stays on the screen", () => {
  const stands = (event: ActivityEvent, now: ActivityGame, then: ActivityGame) => stillTrue(event, now, activityWords(event, then)!.line, then);

  it("of a ring that was called goes when the ring is behind him", () => {
    const [then, on] = [race(2, { next: 4, calling: true }), race(2, { next: 5, calling: true })];
    const call: ActivityEvent = { game: "zooming", event: { type: "call", way: "up" } };
    expect([stands(call, then, then), stands(call, on, then)]).toEqual([true, false]);
    const astray: ActivityEvent = { game: "zooming", event: { type: "astray" } };
    expect([stands(astray, race(2, { astray: true }), then), stands(astray, race(2, { astray: false }), then)]).toEqual([true, false]);
    const waiting: ActivityEvent = { game: "zooming", event: { type: "waiting" } };
    expect([stands(waiting, race(2, { idle: 7 }), then), stands(waiting, race(2, { idle: 0 }), then)]).toEqual([true, false]);
    expect(stands({ game: "zooming", event: { type: "passed", rider: "marco" } }, on, then)).toBe(true);
  });

  it("of which way a photo's thing lies goes as soon as it lies another way", () => {
    const then = startActivity("spotting", 1, 1, 0) as Extract<ActivityGame, { id: "spotting" }>;
    const at = (dx: number, dz: number): ActivityGame => {
      const { x, z } = photoPlace(then);
      return { ...then, state: { ...then.state, plane: { ...then.state.plane, x: x - dx, z: z - dz } } };
    };
    const hint: ActivityEvent = { game: "spotting", event: { type: "hint", way: "north" } };
    expect(stands(hint, at(0, -30), then)).toBe(true);
    expect(stands(hint, at(30, 0), then)).toBe(false);
    expect(stands(hint, at(0, 30), then)).toBe(false);
  });

  it("of the crates goes as soon as one of them is somewhere else, and what is to be done with it", () => {
    const load = (over: object): ActivityGame => {
      const game = startActivity("balancing", 1, 1, 0) as Extract<ActivityGame, { id: "balancing" }>;
      return { ...game, state: { ...game.state, side: "tail", theirs: [2], crates: 1, ours: [4], ...over } };
    };
    const tips: ActivityEvent = { game: "balancing", event: { type: "tips", down: "tail", go: "nearer" } };
    expect([stands(tips, load({}), load({})), stands(tips, load({ ours: [] }), load({}))]).toEqual([true, false]);
    const spare: ActivityEvent = { game: "balancing", event: { type: "spare", over: true } };
    expect([stands(spare, load({ crates: 2 }), load({ crates: 2 })), stands(spare, load({ crates: 2, ours: [] }), load({ crates: 2 }))]).toEqual([true, false]);
    const remind: ActivityEvent = { game: "balancing", event: { type: "remind" } };
    expect([stands(remind, load({ lit: true }), load({ lit: true })), stands(remind, load({ lit: false }), load({ lit: true }))]).toEqual([true, false]);
    expect(stands(remind, load({ lit: true, phase: "rest" }), load({ lit: true }))).toBe(false);
  });

  it("stays, of everything else, until something new is said", () => {
    for (const [event, game] of everyEvent()) {
      const words = activityWords(event, game);
      if (!words || ["astray", "waiting", "hint"].includes(event.event.type)) continue;
      if (!stillTrue(event, game, words.line, game)) throw new Error(`${event.game} ${event.event.type}: ${words.line}`);
    }
  }, 60_000);
});

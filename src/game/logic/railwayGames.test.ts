/**
 * Whistle Junction's games as the rest of the game knows them: their cards
 * and friends, the keys that play them, where Milo stands afterwards, the
 * words that are said, and the stickers and levels they lead to.
 */
import { describe, expect, it } from "vitest";
import { NPCS } from "@/game/world/railway/layout";
import { ACTION_GAMES, RAILWAY_GAMES, TRAIN_GAMES, isTrainGame, type RailwayGameId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { leversFor, pressesFor } from "./actionInput";
import { activityWords, againWords, type ActionWords } from "./actionWords";
import { DROP_OFF, activityEngine, activityKart, activityOutcome, pressActivity, startActivity, tickActivity, tryActivityAgain, type ActivityEvent, type ActivityGame, type ActivityInput, type ActivityPress } from "./activities";
import { npcDialog } from "./dialogs";
import { raceGlow } from "./loopRace";
import { MINIGAMES, minigameOfHost } from "./minigames";
import { engineNumber, stopGlow } from "./numberStop";
import { planEnd, routeGlow } from "./routePlan";
import { BADGES, BADGE_ORDER, LEVELS, collectStar, completeMission, completePuzzleRound, createProgress, earnedBadges, findLittleOne, startMission } from "./progression";
import { ENGINE_LINE } from "./railwaySite";
import { engineAtRest } from "./railEngine";
import { clockGlow } from "./stationClock";
import { tensGlow } from "./tensTrain";
import { yardGlow } from "./tenYard";
import { solids } from "@/game/world/clearance";

const STILL: ActivityInput = { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 } };
const PRESSES: readonly ActivityPress[] = ["left", "right", "up", "down", "go"];

/** What a child who follows the light presses, or how they drive. */
function guided(game: ActivityGame): { input: ActivityInput; press: ActivityPress | null } {
  switch (game.id) {
    case "steaming": {
      const lit = raceGlow(game.state);
      return { input: { ...STILL, throttle: lit === "brake" ? 0 : 1, brake: lit === "brake" ? 1 : 0, whistle: lit === "whistle" }, press: null };
    }
    case "stopping": {
      const gap = game.state.target - engineNumber(game.state.engine);
      const { speed } = game.state.engine;
      if (gap > 0) return { input: speed > 0 && gap * 0.72 < (speed * speed) / 9 + 0.6 ? { ...STILL, brake: 1 } : { ...STILL, throttle: 1 }, press: null };
      return { input: gap < -1.2 ? { ...STILL, brake: 1 } : { ...STILL, throttle: speed < 0 ? 1 : 0, brake: speed > 0 ? 1 : 0 }, press: null };
    }
    case "coupling":
      return { input: STILL, press: tensGlow({ ...game.state, lit: true }) };
    case "shunting": {
      const at = yardGlow({ ...game.state, lit: true });
      return { input: STILL, press: at === null ? null : at === game.state.at ? "go" : at > game.state.at ? "right" : "left" };
    }
    case "chiming":
      return { input: STILL, press: clockGlow({ ...game.state, lit: true }) };
    case "routing":
      return { input: STILL, press: routeGlow({ ...game.state, lit: true }) };
    default:
      return { input: STILL, press: null };
  }
}

type Heard = [ActivityEvent, ActivityGame];

function play(id: RailwayGameId, round: number, seed: number, child: (game: ActivityGame, tick: number) => { input: ActivityInput; press: ActivityPress | null }, seconds = 400): { game: ActivityGame; heard: Heard[] } {
  let game = startActivity(id, round, seed, 0);
  const heard: Heard[] = [];
  for (let i = 1; i <= seconds * 30 && activityOutcome(game) === null; i++) {
    const { input, press } = child(game, i);
    let step = tickActivity(game, i / 30, input);
    game = step.game;
    for (const event of step.events) heard.push([event, game]);
    if (press) {
      step = pressActivity(game, press);
      game = step.game;
      for (const event of step.events) heard.push([event, game]);
    }
  }
  return { game, heard };
}

/** Somebody who tries everything: a press now and then, or the levers this way and that. */
const muddler = (seed: number) => (game: ActivityGame, tick: number) => {
  const turn = Math.floor(tick / 40) * 7 + seed * 13;
  if (isTrainGame(game.id)) {
    const pull = turn % 5;
    return { input: { ...STILL, throttle: pull < 3 ? 1 : 0, brake: pull === 4 ? 1 : 0, whistle: turn % 3 === 0 && tick % 40 < 5 }, press: null };
  }
  return { input: STILL, press: tick % 40 === 0 ? PRESSES[turn % 5] : null };
};

let all: Heard[] | null = null;
/** Everything that can happen in the six games, played by careful children, muddled ones and one who does nothing. */
function everything(): Heard[] {
  if (all) return all;
  all = [];
  for (const id of RAILWAY_GAMES) {
    for (const round of [1, 2, 3]) {
      for (const seed of [1, 2, 3]) {
        all.push(...play(id, round, seed, guided).heard);
        all.push(...play(id, round, seed, muddler(seed), 240).heard);
      }
    }
    all.push(...play(id, 1, 4, () => ({ input: STILL, press: null }), 50).heard);
  }
  return all;
}

describe("the railway's six games", () => {
  it("each belong to a friend of the railway, with a title and a card of their own", () => {
    expect(RAILWAY_GAMES.map((id) => MINIGAMES[id].title)).toEqual(["Loop Line Race", "Tens and Ones Train", "Stop at the Number", "Ten Truck Yard", "Station Clock", "Plan the Route"]);
    expect(RAILWAY_GAMES.map((id) => MINIGAMES[id].host)).toEqual(["freddie", "maggie", "clyde", "pippa", "gilbert", "angus"]);
    for (const id of RAILWAY_GAMES) {
      expect(getWorld("railway").npcs.map((npc) => npc.id)).toContain(MINIGAMES[id].host);
      expect(minigameOfHost(MINIGAMES[id].host)).toBe(id);
    }
    expect(minigameOfHost("daphne")).toBeNull();
  });

  it("can all be finished through three rounds, and are passed", () => {
    for (const id of RAILWAY_GAMES) {
      for (const round of [1, 2, 3]) {
        const { game } = play(id, round, 5, guided);
        expect(activityOutcome(game), `${id} round ${round}`).toBe("passed");
        expect(tryActivityAgain(game, 6, 900)).toMatchObject({ id, state: { round, right: 0 } });
      }
    }
  });

  it("put Milo in the engine for the two that are driven, and in front of the friend after the others", () => {
    for (const id of RAILWAY_GAMES) {
      const game = startActivity(id, 1, 3, 0);
      expect(activityEngine(game) !== null, id).toBe(TRAIN_GAMES.includes(id as (typeof TRAIN_GAMES)[number]));
      expect(activityKart(game) !== null, id).toBe(isTrainGame(id));
      const spot = DROP_OFF[id];
      if (isTrainGame(id)) {
        expect(spot).toBeNull();
        expect(ENGINE_LINE.rails.graph.edges[activityEngine(game)!.edge]).toBeDefined();
        expect(engineAtRest(activityEngine(game)!)).toBe(true);
        continue;
      }
      const host = NPCS.find((npc) => npc.id === MINIGAMES[id].host)!;
      const away = Math.hypot(spot!.x - host.x, spot!.z - host.z);
      expect(away, id).toBeGreaterThan(1.2);
      expect(away, id).toBeLessThan(5);
      for (const thing of solids("railway")) {
        if (Math.hypot(thing.x - host.x, thing.z - host.z) < 1e-6) continue;
        expect(Math.hypot(thing.x - spot!.x, thing.z - spot!.z) - thing.reach, id).toBeGreaterThan(0.5);
      }
    }
  });

  it("take no press they have no button for, and leave the very same game", () => {
    for (const id of RAILWAY_GAMES) {
      const game = startActivity(id, 1, 3, 0);
      expect(pressActivity(game, "scoop")).toEqual({ game, events: [] });
      if (isTrainGame(id)) for (const press of PRESSES) expect(pressActivity(game, press).game).toBe(game);
    }
    const yard = startActivity("shunting", 1, 3, 0);
    expect(pressActivity(yard, "up").game).toBe(yard);
  });

  it("are played with the arrow keys and Space", () => {
    const none = { left: false, right: false, up: false, down: false, jump: false };
    for (const id of ["coupling", "chiming", "routing"] as const) {
      for (const key of ["left", "right", "up", "down"] as const) expect(pressesFor(id, { ...none, [key]: true }, none), id).toEqual([key]);
      expect(pressesFor(id, { ...none, jump: true }, none)).toEqual(["go"]);
    }
    expect(pressesFor("shunting", { ...none, left: true, up: true, jump: true }, none)).toEqual(["left", "go"]);
    for (const id of TRAIN_GAMES) expect(pressesFor(id, { left: true, right: true, up: true, down: true, jump: true }, none)).toEqual([]);
  });

  it("whistle with the jump key, which never brakes the engine", () => {
    const keys = { up: true, down: false, left: false, right: true };
    expect(leversFor(keys, { x: 0, y: 0 }, true)).toEqual({ steer: 1, throttle: 1, brake: 0, whistle: true });
    expect(leversFor({ ...keys, up: false }, { x: -0.5, y: -1 }, false)).toEqual({ steer: 0.5, throttle: 0, brake: 1, whistle: false });
  });
});

describe("what is said in the railway's games", () => {
  const lines = (): { event: ActivityEvent; words: ActionWords }[] =>
    everything().flatMap(([event, game]) => {
      const words = activityWords(event, game);
      return words ? [{ event, words }] : [];
    });

  it("says every kind of thing there is to say, and passes over the rest on purpose", () => {
    const quiet = ["steaming whistle", "steaming done", "coupling done", "stopping whistle", "stopping done", "shunting nudge", "shunting done", "chiming done", "routing undo", "routing done"];
    const said = new Set(lines().map(({ event }) => `${event.game} ${event.event.type}`));
    const happened = new Set(everything().map(([event]) => `${event.game} ${event.event.type}`));
    expect([...happened].filter((kind) => !said.has(kind)).sort()).toEqual(quiet.sort());
    for (const id of RAILWAY_GAMES) expect(happened, id).toContain(`${id} finish`);
    for (const kind of ["steaming ease", "steaming wobble", "coupling slip", "coupling nudge", "stopping slip", "shunting slip", "chiming slip", "routing slip", "routing nudge", "coupling glow", "stopping glow", "shunting glow", "chiming glow", "routing glow"]) expect(said, kind).toContain(kind);
  });

  it("speaks of a wobble only as long as the race has it told, and after that lets it be a sound", () => {
    const race = startActivity("steaming", 1, 1, 0);
    expect(activityWords({ game: "steaming", event: { type: "wobble", told: true } }, race)?.line).toBe("Wibble, wobble! Brake before the bend!");
    expect(activityWords({ game: "steaming", event: { type: "wobble", told: false } }, race)).toBeNull();
  });

  it("never tells a child they are wrong, hurries nobody, and keeps every line short", () => {
    for (const { words } of lines()) {
      expect(words.line, words.line).not.toMatch(/\b(wrong|bad|fail|failed|lost|lose|late|hurry|quick|mistake|missed|no|not|undefined|null|NaN)\b/i);
      expect(words.line.length, words.line).toBeLessThanOrEqual(60);
      expect(words.line, words.line).toMatch(/[.!?]$/);
    }
    for (const id of RAILWAY_GAMES) expect(againWords(id).line).toMatch(/again\?$/);
  });

  it("says what happened and what to try after a slip", () => {
    const words = (event: ActivityEvent, game: ActivityGame) => activityWords(event, game)?.line;
    const train = startActivity("coupling", 1, 1, 0);
    expect(words({ game: "coupling", event: { type: "slip", seats: 1, friends: 13, why: "few" } }, train)).toBe("That is 1 seat. 13 friends need more!");
    const clock = startActivity("chiming", 1, 1, 0);
    expect(words({ game: "chiming", event: { type: "slip", minutes: 60, target: 180 } }, clock)).toBe("It says 1 o'clock. The train is at 3 o'clock!");
    const line = startActivity("stopping", 1, 1, 0);
    expect(words({ game: "stopping", event: { type: "slip", at: 52, target: 40, side: "past" } }, line)).toBe("This is 52. Hold Brake to back up to 40!");
    const yard = startActivity("shunting", 1, 1, 0);
    expect(words({ game: "shunting", event: { type: "slip", front: 6, truck: 3, makes: 9, goal: 10 } }, yard)).toBe("6 and 3 make 9. Try a truck with more!");
    if (line.id === "stopping") expect(stopGlow({ ...line.state, lit: true })).toBe(line.state.target);
    const route = startActivity("routing", 2, 1, 0);
    if (route.id === "routing") expect(planEnd(route.state).ways.length).toBeGreaterThan(1);
  });
});

describe("the friends of the railway", () => {
  it("ask for the fawns, count them home, and thank Milo", () => {
    const fawns = getWorld("railway").mission.littleOnes.map((fawn) => fawn.id);
    const asked = npcDialog("daphne", createProgress());
    expect(asked.action).toEqual({ type: "start-rescue" });
    for (const fawn of getWorld("railway").mission.littleOnes) expect(asked.lines.join(" ")).toContain(fawn.name);
    let p = startMission(createProgress(), "railway");
    for (const [i, id] of fawns.entries()) {
      const lines = npcDialog("daphne", p).lines;
      expect(lines[1], id).toContain(getWorld("railway").mission.littleOnes[i].name);
      p = findLittleOne(p, id);
    }
    expect(npcDialog("daphne", p).action).toEqual({ type: "complete-rescue" });
    expect(npcDialog("daphne", completeMission(p, "railway")).lines[0]).toBe("Thank you for bringing my fawns home, Milo!");
  });
});

describe("the railway's stickers and levels", () => {
  const MINE = BADGE_ORDER.slice(118, 130);

  it("are twelve, each for its own deed", () => {
    expect(MINE).toHaveLength(12);
    const deeds = [["steaming", "engine-driver"], ["coupling", "train-builder"], ["stopping", "super-stopper"], ["shunting", "truck-matcher"], ["chiming", "clock-setter"], ["routing", "route-planner"]] as const;
    for (const [id, badge] of deeds) {
      expect(earnedBadges(completePuzzleRound(createProgress(), id, 3))).toEqual([badge]);
      expect(earnedBadges(completePuzzleRound(createProgress(), id, 2))).toEqual([]);
    }
    const world = getWorld("railway");
    const stars = world.stars.map((star) => star.id);
    expect(earnedBadges(stars.slice(0, 19).reduce(collectStar, createProgress()))).not.toContain("railway-star");
    expect(earnedBadges(stars.reduce(collectStar, createProgress()))).toContain("railway-star");
    for (const badge of MINE) {
      expect(BADGES[badge].id).toBe(badge);
      expect(BADGES[badge].description.length, badge).toBeGreaterThan(15);
    }
    expect(new Set(BADGE_ORDER.map((badge) => BADGES[badge].title)).size).toBe(BADGE_ORDER.length);
  });

  it("give six levels, the last for doing nearly all of it", () => {
    expect(LEVELS.slice(62, 68).map((level) => level.title)).toEqual(["Ticket Puncher", "Bell Ringer", "Train Spotter", "Points Changer", "Station Boss", "Hero of Whistle Junction"]);
    expect(LEVELS.slice(62, 68).map((level) => level.xp)).toEqual([5485, 5585, 5690, 5790, 5895, 6000]);
    expect(ACTION_GAMES.slice(16, 22)).toEqual([...RAILWAY_GAMES]);
  });
});

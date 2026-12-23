import { beforeAll, describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { castleObstacles } from "@/game/world/clearance";
import { NPCS } from "@/game/world/castle/layout";
import { terrainHeight } from "@/game/world/castle/terrain";
import { ACTION_GAMES, CASTLE_GAMES, isCastleGame, type ActionGameId, type CastleGameId } from "@/game/world/types";
import { ordersHands, skilled } from "@/test/castleGames";
import { WORD_GAMES, playWords } from "@/test/castleWordGames";
import {
  ACTIVITY_HOSTS,
  DROP_OFF,
  activityKart,
  activityOutcome,
  activityPony,
  answerActivity,
  pressActivity,
  roundCount,
  roundWon,
  startActivity,
  stopActivity,
  tapActivity,
  tickActivity,
  tryActivityAgain,
  type ActivityEvent,
  type ActivityGame,
  type ActivityInput,
} from "./activities";
import { driveFor, pressesFor, reinsFor, type PressKeys } from "./actionInput";
import { bannersNext, type BannersState } from "./rhymeBanners";
import { GALLOP } from "./gallopRace";
import { pressCastle, tickCastleActivity, type CastleActivity } from "./castleHub";
import type { CastleState } from "./castleGame";
import { libraryNext } from "./castleLibrary";
import { lettersNext } from "./moatLetters";
import { IDLE_REINS } from "./pony";
import { tapestryNext } from "./storyTapestry";

const RIDDEN: readonly CastleGameId[] = ["galloping", "reading"];
const STANDING = CASTLE_GAMES.filter((id) => !RIDDEN.includes(id));
const STILL: ActivityInput = { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 } };

/** The place that is right now in one of the games played standing up. */
function next(game: ActivityGame): number | null {
  if (game.id === "spelling") return lettersNext(game.state);
  if (game.id === "rhyming") return bannersNext(game.state);
  if (game.id === "telling") return tapestryNext(game.state);
  if (game.id === "shelving") return libraryNext(game.state);
  return null;
}

/** A second later, for a child who has looked at what there is to choose from. */
function looked(game: ActivityGame): ActivityGame {
  const from = game.state.time;
  for (let t = 0.05; t < 1; t += 0.05) game = tickActivity(game, from + t, STILL).game;
  return game;
}

/** One round through the hub by a child who does it well. */
function playHub(id: CastleGameId, round: number, seed: number): { game: ActivityGame; events: ActivityEvent[]; wonAt: number; doneAt: number } {
  const orders = ordersHands("deft");
  let game = startActivity(id, round, seed, 0);
  const events: ActivityEvent[] = [];
  let wonAt = NaN;
  let now = 0;
  const fps = RIDDEN.includes(id) ? 60 : 20;
  for (let frame = 1; frame < 600 * fps && game.state.phase !== "done"; frame++) {
    now = frame / fps;
    const reins = game.id === "galloping" ? skilled(game.state) : game.id === "reading" ? orders(game.state) : null;
    let step = tickActivity(game, now, reins ? { ...STILL, ...reins } : STILL);
    events.push(...step.events);
    game = step.game;
    const right = frame % 8 === 0 ? next(game) : null;
    if (right !== null) {
      step = answerActivity(game, right);
      events.push(...step.events);
      game = step.game;
    }
    if (Number.isNaN(wonAt) && roundWon(game)) wonAt = now;
  }
  return { game, events, wonAt, doneAt: now };
}

let all: { id: CastleGameId; round: number; seed: number; play: ReturnType<typeof playHub> }[] = [];
beforeAll(() => {
  all = [];
  for (const id of CASTLE_GAMES) for (const round of [1, 2, 3]) for (const seed of RIDDEN.includes(id) ? [3] : [3, 8]) all.push({ id, round, seed, play: playHub(id, round, seed) });
}, 60_000);

describe("the castle's games in the hub", () => {
  it("are finished in every round, tell which game each event comes from, and begin afresh when asked for once more", () => {
    for (const { id, round, play } of all) {
      expect(activityOutcome(play.game), `${id} ${round}`).toBe("passed");
      expect(new Set(play.events.map((event) => event.game))).toEqual(new Set([id]));
      const again = tryActivityAgain(play.game, 5, 100);
      expect([again.id, again.state.round, activityOutcome(again)]).toEqual([id, round, null]);
    }
  });

  it("take the reins to Domino: Jump makes her leap in the Gallop, and hop in the meadow", () => {
    const leaps = all.filter(({ id }) => id === "galloping").map(({ play }) => play.events.filter((e) => e.game === "galloping" && e.event.type === "pony" && e.event.event.type === "leap" && e.event.event.clean).length);
    for (const count of leaps) expect(count).toBeGreaterThan(4);
    let game = tickActivity(startActivity("reading", 1, 7, 0), 0.05, STILL).game;
    const hops: ActivityEvent[] = [];
    for (let now = 0.1; now < 1; now += 0.05) {
      const step = tickActivity(game, now, { ...STILL, jump: true });
      game = step.game;
      hops.push(...step.events);
    }
    expect(hops.filter((e) => e.game === "reading" && e.event.type === "pony" && e.event.event.type === "hop")).toHaveLength(1);
  });

  it("are won before the cheer is over, so that the round can be kept at once", () => {
    for (const { id, round, play } of all) {
      expect(play.wonAt, `${id} ${round}`).toBeGreaterThan(1);
      expect(play.doneAt - play.wonAt, `${id} ${round}`).toBeGreaterThan(1);
    }
  });

  it("count what is done of a round: laps in the Gallop, and turns in the others", () => {
    for (const id of CASTLE_GAMES) for (const round of [1, 2, 3]) {
      const count = roundCount(startActivity(id, round, 7, 0))!;
      expect(count.done, id).toBe(0);
      expect(count.need, id).toBeGreaterThanOrEqual(2);
      if (id === "galloping") expect(count.need).toBe(GALLOP.laps[round - 1]);
    }
    for (const { id, play } of all) {
      const count = roundCount(play.game)!;
      expect(count.done, id).toBe(count.need);
    }
  });

  it("have Domino in the two games ridden on her and in no other, and no kart beside her", () => {
    for (const id of ACTION_GAMES) {
      const game = startActivity(id, 1, 7, 0);
      const pony = activityPony(game);
      expect(pony !== null, id).toBe(RIDDEN.includes(id as CastleGameId));
      if (isCastleGame(id)) expect(activityKart(game), id).toBe(pony?.kart ?? null);
    }
  });

  it("leave Milo on her back after those two, and set him down before the friend after the others, on clear dry ground", () => {
    for (const id of RIDDEN) expect(DROP_OFF[id]).toBeNull();
    for (const id of STANDING) {
      const spot = DROP_OFF[id]!;
      const host = NPCS.find((npc) => npc.id === ACTIVITY_HOSTS[id])!;
      const away = Math.hypot(spot.x - host.x, spot.z - host.z);
      expect(away, id).toBeGreaterThan(1.2);
      expect(away, id).toBeLessThan(5);
      expect(Math.cos(Math.atan2(host.x - spot.x, host.z - spot.z) - spot.yaw), id).toBeCloseTo(1, 4);
      expect(terrainHeight(spot.x, spot.z), id).toBeGreaterThan(0.3);
      for (const thing of castleObstacles()) expect(Math.hypot(thing.x - spot.x, thing.z - spot.z), id).toBeGreaterThan(thing.reach + PLAYER.radius);
    }
  });

  it("rest until the friend has done talking, all four of them, and go on at once for a child who presses", () => {
    for (const play of WORD_GAMES) {
      const at = playWords(play, 1, 9, "deft", { most: 200 }).heard.findIndex(({ state }) => state.phase === "rest");
      const from = playWords(play, 1, 9, "deft", { most: 200 }).heard[at].state;
      const rested = (talk: number, press = Infinity): number => {
        let game = { id: play.id, state: from } as CastleActivity;
        for (let i = 1; i < 60 * 60; i++) {
          const now = from.time + i / 20;
          game = tickCastleActivity(game, now, IDLE_REINS, i / 20 < talk).game;
          if (i / 20 >= press) game = pressCastle(game, "go").game;
          if ((game.state as CastleState).phase !== "rest") return i / 20;
        }
        return Infinity;
      };
      const usual = rested(0);
      expect(rested(usual + 3), play.id).toBeGreaterThan(usual + 3);
      // A story waits before each of its pictures, and they are gone through one press at a time; a verse or a word is over at one.
      if (play.id === "telling") continue;
      expect(rested(usual + 3), play.id).toBeLessThan(usual + 3.5);
      expect(rested(1000, 1.5), play.id).toBeLessThan(1.8);
    }
  });

  it("can each be left at once", () => {
    for (const id of CASTLE_GAMES) expect(stopActivity(startActivity(id, 1, 7, 0), 1), id).toBeNull();
  });

  it("take answers and taps where there is something to choose, and nothing in the games on the pony's back", () => {
    for (const id of CASTLE_GAMES) for (const round of [1, 2, 3]) {
      const game = tickActivity(startActivity(id, round, 7, 0), 0.05, STILL).game;
      const right = next(game);
      expect(right === null, id).toBe(RIDDEN.includes(id));
      expect(answerActivity(game, 999).game, id).toBe(game);
      expect(tapActivity(game, 999).game, id).toBe(game);
      expect(answerActivity(game, right ?? 0).game !== game, id).toBe(right !== null);
      if (right !== null) expect(answerActivity(game, right).events[0].event.type).not.toMatch(/plop|apart|later|gap/);
    }
  });

  it("take a tap on the thing itself: a stone by its place among the nine, a picture once to read it and again to hang it", () => {
    const at = (id: ActionGameId, round = 1) => tickActivity(startActivity(id, round, 7, 0), 0.05, STILL).game;
    const letters = at("spelling", 3);
    expect(tapActivity(letters, 3 + next(letters)!).events[0]).toMatchObject({ game: "spelling", event: { type: "hop" } });
    const banners = at("rhyming");
    expect(tapActivity(banners, next(banners)!).events[0]).toMatchObject({ game: "rhyming", event: { type: "up", with: (banners.state as BannersState).word } });
    const books = at("shelving", 2);
    expect(tapActivity(books, next(books)!).events[0]).toMatchObject({ game: "shelving", event: { type: "shelve" } });
    for (let seed = 1; seed < 9; seed++) {
      const story = tickActivity(startActivity("telling", 1, seed, 0), 0.05, STILL).game;
      const picture = next(story)!;
      const read = tapActivity(story, picture);
      expect(read.events, `picture ${picture}`).toEqual([]);
      expect(tapActivity(looked(read.game), picture).events[0]).toMatchObject({ game: "telling", event: { type: "hang" } });
    }
  });
});

describe("the keys at the castle", () => {
  const up: PressKeys = { left: false, right: false, up: false, down: false, jump: false };
  const down = (key: keyof PressKeys): PressKeys => ({ ...up, [key]: true });
  const free = { left: false, right: false, up: false, down: false };

  it("jump with Space on the pony's back, where it is no brake, and brake with it everywhere else as before", () => {
    expect(reinsFor({ ...free, up: true }, { x: 0, y: 0 }, true)).toEqual({ steer: 0, throttle: 1, brake: 0, jump: true });
    expect(reinsFor({ ...free, left: true }, { x: -0.4, y: -0.5 }, false)).toEqual({ steer: -1, throttle: 0, brake: 0.5, jump: false });
    expect(driveFor(free, { x: 0, y: 0 }, true, "laps").brake).toBe(1);
  });

  it("press what there is to press in each game, once for each time a key goes down", () => {
    for (const id of RIDDEN) for (const key of Object.keys(up) as (keyof PressKeys)[]) expect(pressesFor(id, down(key), up), id).toEqual([]);
    for (const id of STANDING) {
      expect(pressesFor(id, down("left"), up)).toEqual(["left"]);
      expect(pressesFor(id, down("right"), up)).toEqual(["right"]);
      expect(pressesFor(id, down("jump"), up)).toEqual(["go"]);
      expect(pressesFor(id, down("jump"), down("jump"))).toEqual([]);
      // Only the stones lie one behind the other.
      expect(pressesFor(id, down("up"), up)).toEqual(id === "spelling" ? ["up"] : []);
      expect(pressesFor(id, down("down"), up)).toEqual(id === "spelling" ? ["down"] : []);
    }
  });

  it("move what is picked out and choose it, through the hub", () => {
    for (const id of STANDING) {
      let game = looked(startActivity(id, 1, 7, 0));
      const right = next(game)!;
      const pick = () => (game.state as { pick: number }).pick;
      // No picture is picked out to begin with: the first press begins the choice.
      if (id === "telling") game = pressActivity(game, "right").game;
      for (let i = 0; i < 9 && pick() < right; i++) game = pressActivity(game, "right").game;
      expect(pick(), id).toBe(right);
      game = looked(game);
      const step = pressActivity(game, "go");
      expect(step.events.length, id).toBeGreaterThan(0);
      expect(step.events[0].event.type).not.toMatch(/plop|apart|later|gap/);
      // There is no scoop here.
      expect(pressActivity(game, "scoop")).toEqual({ game, events: [] });
    }
  });
});

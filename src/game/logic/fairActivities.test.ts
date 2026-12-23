/** Lantern Fair's six games in the hub that starts, plays and finishes every game played out in the world. */
import { describe, expect, it } from "vitest";
import { NPCS, STANDING } from "@/game/world/funfair/layout";
import { terrainHeight } from "@/game/world/funfair/terrain";
import { ACTION_GAMES, FUNFAIR_GAMES, isFunfairGame } from "@/game/world/types";
import { HOLD_GO, fairMove } from "@/test/fairGames";
import {
  ACTIVITY_HOSTS,
  DROP_OFF,
  activityKart,
  activityOutcome,
  answerActivity,
  pressActivity,
  roundCount,
  roundWon,
  startActivity,
  tapActivity,
  tickActivity,
  tryActivityAgain,
  type ActivityEvent,
  type ActivityGame,
  type ActivityPress,
} from "./activities";
import { pressesFor } from "./actionInput";
import { MARBLE_COURSE } from "./fairSite";

const STANDING_GAMES = FUNFAIR_GAMES.filter((id) => id !== "marbling");
const IDLE = { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 } };
const step = (game: ActivityGame, seconds = 0.1) => tickActivity(game, game.state.time + seconds, { ...IDLE, ...HOLD_GO });
const wait = (game: ActivityGame, seconds: number) => {
  const events: ActivityEvent[] = [];
  let on = game;
  for (let t = 0; t < seconds; t += 0.1) {
    const next = step(on);
    on = next.game;
    events.push(...next.events);
  }
  return { game: on, events };
};

describe("the fair's games in the hub", () => {
  it("are six, after the garden's, and only they are the fair's", () => {
    expect(FUNFAIR_GAMES).toEqual(["marbling", "coasting", "putting", "tossing", "wheeling", "tiling"]);
    expect(ACTION_GAMES.slice(-6)).toEqual(FUNFAIR_GAMES);
    expect(ACTION_GAMES.filter(isFunfairGame)).toEqual(FUNFAIR_GAMES);
    expect(FUNFAIR_GAMES.map((id) => ACTIVITY_HOSTS[id])).toEqual(["paco", "posy", "kiri", "tulip", "wallace", "nina"]);
  });

  it("start at the round asked for and the dice given, and every event says which game it is from", () => {
    for (const id of FUNFAIR_GAMES) {
      for (const round of [1, 2, 3]) {
        const game = startActivity(id, round, 7, 4);
        expect(game.id).toBe(id);
        expect(game.state.round).toBe(round);
        expect(startActivity(id, round, 7, 4)).toEqual(game);
        const { events } = wait(game, 2);
        for (const event of events) expect(event.game).toBe(id);
        expect(events[0].event.type).toBe(id === "marbling" ? "ready" : "ask");
      }
      expect(JSON.stringify(startActivity(id, 2, 7, 4))).not.toBe(JSON.stringify(startActivity(id, 2, 8, 4)));
    }
  });

  it("have the ball in the race and nothing to drive in the others", () => {
    const race = startActivity("marbling", 1, 7, 0);
    const ball = activityKart(race)!;
    expect(race.id === "marbling" && race.state.milo.ball).toBe(ball);
    const line = MARBLE_COURSE.pose("run", 0);
    expect(Math.hypot(ball.x - line.x, ball.z - line.z)).toBeLessThan(25);
    expect(DROP_OFF.marbling).toBeNull();
    for (const id of STANDING_GAMES) expect(activityKart(startActivity(id, 1, 7, 0)), id).toBeNull();
  });

  it("set Milo down before the friend of each game that is played standing, on free and level ground", () => {
    for (const id of STANDING_GAMES) {
      const spot = DROP_OFF[id]!;
      const host = NPCS.find((npc) => npc.id === ACTIVITY_HOSTS[id])!;
      const away = Math.hypot(spot.x - host.x, spot.z - host.z);
      expect(away, id).toBeGreaterThan(1.2);
      expect(away, id).toBeLessThan(4);
      const toHost = Math.atan2(host.x - spot.x, host.z - spot.z);
      expect(Math.cos(toHost - spot.yaw), id).toBeGreaterThan(0.999);
      for (const thing of STANDING) expect(Math.hypot(thing.x - spot.x, thing.z - spot.z), `${id} ${thing.x},${thing.z}`).toBeGreaterThan(thing.radius + 0.5);
      expect(Math.abs(terrainHeight(spot.x, spot.z) - terrainHeight(host.x, host.z)), id).toBeLessThan(0.9);
    }
  });

  it("are pressed with the arrows and Space, once a press; on the stage two more keys turn the tile and take the next", () => {
    const up = { left: false, right: false, up: false, down: false, jump: false };
    for (const id of STANDING_GAMES) {
      expect(pressesFor(id, { ...up, left: true }, up), id).toEqual(["left"]);
      expect(pressesFor(id, { ...up, right: true }, up), id).toEqual(["right"]);
      expect(pressesFor(id, { ...up, up: true }, up), id).toEqual(["up"]);
      expect(pressesFor(id, { ...up, down: true }, up), id).toEqual(["down"]);
      expect(pressesFor(id, { ...up, jump: true }, up), id).toEqual(["go"]);
      expect(pressesFor(id, { ...up, jump: true }, { ...up, jump: true }), id).toEqual([]);
      expect(pressesFor(id, { ...up, turn: true, next: true }, up), id).toEqual(id === "tiling" ? ["turn", "next"] : []);
      expect(pressesFor(id, { ...up, turn: true }, { ...up, turn: true }), id).toEqual([]);
    }
    for (const key of ["left", "right", "up", "down", "jump", "turn", "next"] as const) expect(pressesFor("marbling", { ...up, [key]: true }, up)).toEqual([]);
    expect(pressesFor("piping", { ...up, turn: true, next: true }, up)).toEqual([]);
  });

  it("leave the very same game when a press, a touch or an answer is not for it", () => {
    for (const id of FUNFAIR_GAMES) {
      const { game } = wait(startActivity(id, 1, 7, 0), 0.3);
      const none: ActivityPress[] = id === "tiling" ? ["scoop"] : id === "marbling" ? ["scoop", "turn", "next", "left", "go"] : ["scoop", "turn", "next"];
      for (const press of none) expect(pressActivity(game, press), `${id} ${press}`).toEqual({ game, events: [] });
      for (const press of none) expect(pressActivity(game, press).game).toBe(game);
      expect(tapActivity(game, 999).game, id).toBe(game);
      expect(answerActivity(game, 999).game, id).toBe(game);
    }
    const pipes = startActivity("piping", 1, 7, 0);
    for (const press of ["turn", "next"] as const) expect(pressActivity(pipes, press).game).toBe(pipes);
  });

  it("take an answer by a button that shows it, and a press by one that does it, telling what came of it", () => {
    let { game } = wait(startActivity("tiling", 1, 7, 0), 0.3);
    expect(pressActivity(game, "turn").events.map((e) => e.event.type)).toEqual(["turn"]);
    expect(pressActivity(game, "next").events.map((e) => e.event.type)).toEqual(["hold"]);
    for (let i = 0; i < 200 && game.id === "tiling" && game.state.step === "lay"; i++) game = pressActivity(game, (fairMove(game) as { press: ActivityPress }).press).game;
    if (game.id !== "tiling") throw new Error("not the stage");
    const right = game.state.choices.indexOf(game.state.floor.squares);
    expect(answerActivity(game, right).events.map((e) => e.event.type)).toContain("right");
    expect(answerActivity(game, (right + 1) % 3).events.map((e) => e.event.type)).toContain("other");
    const hoops = wait(startActivity("tossing", 1, 7, 0), 0.3).game;
    expect(tapActivity(hoops, 1).events).toEqual([{ game: "tossing", event: { type: "throw", peg: 3 } }]);
    const wheel = wait(startActivity("wheeling", 1, 7, 0), 0.3).game;
    expect(tapActivity(wheel, 2).events.map((e) => e.event.type)).toEqual(["turn"]);
    const golf = wait(startActivity("putting", 1, 7, 0), 0.3).game;
    expect(tapActivity(golf, 5).game).not.toBe(golf);
    const hills = wait(startActivity("coasting", 1, 7, 0), 0.3).game;
    expect(tapActivity(hills, 1).events.map((e) => e.event.type)).toEqual(["lift"]);
  });

  it("are each played to their end, and won for good at the very last thing that is asked, before anybody cheers", () => {
    for (const id of STANDING_GAMES) {
      for (const round of [1, 2, 3]) {
        let game = startActivity(id, round, 11, 0);
        const { need } = roundCount(game)!;
        expect(need, id).toBeGreaterThanOrEqual(2);
        let wonAt: number | null = null;
        for (let i = 0; i < 6000 && activityOutcome(game) === null; i++) {
          const count = roundCount(game)!;
          expect(roundWon(game), `${id} ${round}`).toBe(count.done >= need);
          if (wonAt === null && roundWon(game)) wonAt = game.state.time;
          if (count.done < need) {
            const move = fairMove(game);
            if (move) game = ("press" in move ? pressActivity(game, move.press) : tapActivity(game, move.tap)).game;
          }
          game = step(game).game;
        }
        expect(activityOutcome(game), `${id} ${round}`).toBe("passed");
        expect(roundCount(game)).toEqual({ done: need, need });
        expect(game.state.time - wonAt!, `${id} ${round}`).toBeGreaterThan(1.5);
      }
    }
  });

  it("run the race with the pedals, and have it won for good as Milo rolls over the line", () => {
    let game = startActivity("marbling", 1, 5, 0);
    expect(roundCount(game)).toBeNull();
    let finished = 0;
    let wonAt: number | null = null;
    for (let i = 0; i < 6000 && activityOutcome(game) === null; i++) {
      const next = tickActivity(game, game.state.time + 1 / 30, { ...IDLE, ...HOLD_GO });
      game = next.game;
      finished += next.events.filter((e) => e.event.type === "finish").length;
      if (wonAt === null && roundWon(game)) wonAt = game.state.time;
      expect(roundWon(game)).toBe(finished > 0);
    }
    expect(finished).toBe(1);
    expect(activityOutcome(game)).toBe("passed");
    expect(game.state.time - wonAt!).toBeGreaterThan(1);
    // With nobody at the pedals he stays where he is, but for a nudge from a friend rolling by.
    const rolled = (input: typeof HOLD_GO) => {
      let on = startActivity("marbling", 1, 5, 0);
      const from = activityKart(on)!;
      for (let i = 0; i < 300; i++) on = tickActivity(on, on.state.time + 1 / 30, { ...IDLE, ...input }).game;
      return Math.hypot(activityKart(on)!.x - from.x, activityKart(on)!.z - from.z);
    };
    expect(rolled(IDLE)).toBeLessThan(rolled(HOLD_GO) / 4);
  }, 40000);

  it("start afresh when a round is played again", () => {
    for (const id of FUNFAIR_GAMES) {
      const played = wait(startActivity(id, 2, 7, 0), 1).game;
      expect(tryActivityAgain(played, 9, 50)).toEqual(startActivity(id, 2, 9, 50));
    }
  });
});

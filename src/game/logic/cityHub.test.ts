import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { NPCS, STANDING as SOLID } from "@/game/world/city/layout";
import { ACTION_GAMES, CITY_GAMES, type CityGameId } from "@/game/world/types";
import { STANDING, byKeys, byTouch, type Hands } from "@/test/cityGames";
import {
  ACTIVITY_HOSTS,
  DROP_OFF,
  activityKart,
  activityOutcome,
  activityShimmer,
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
} from "./activities";
import { hoverFor, pressesFor, type PressKeys } from "./actionInput";
import { RACER_HOME } from "./cityDriving";
import type { CityGame } from "./cityGames";

const IDLE = { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 } };
const DT = 1 / 30;

/** Plays one of the city's games through the hub, with a pair of hands, until it is over. */
function play(id: CityGameId, round: number, hands: (game: CityGame) => Hands, seconds = 420) {
  let game = startActivity(id, round, 5, 0);
  const events: ActivityEvent[] = [];
  let next = 0;
  let held = {};
  /** The moment the round was first won. */
  let won: ActivityGame | null = null;
  for (let now = DT; now < seconds && game.state.phase !== "done"; now += DT) {
    if (now >= next || id === "hovering") {
      next = now + 0.4;
      const does = hands(game as CityGame);
      held = does.held ?? {};
      for (const step of [
        does.press ? pressActivity(game, does.press) : null,
        does.number === undefined ? null : answerActivity(game, does.number),
        does.tap === undefined ? null : tapActivity(game, does.tap),
      ]) {
        if (!step) continue;
        game = step.game;
        events.push(...step.events);
      }
    }
    const step = tickActivity(game, now, { ...IDLE, ...held });
    game = step.game;
    events.push(...step.events);
    if (!won && roundWon(game)) won = game;
  }
  return { game, events, won };
}

describe("the city's games in the hub", () => {
  it("are finished in every round by the keys and by touch, and kept as soon as they are won", () => {
    for (const id of CITY_GAMES) {
      for (const round of [1, 2, 3]) {
        for (const hands of id === "hovering" ? [byKeys] : [byKeys, byTouch]) {
          const { game, events, won } = play(id, round, hands);
          expect(activityOutcome(game), `${id} ${round}`).toBe("passed");
          expect(new Set(events.map((event) => event.game)), id).toEqual(new Set([id]));
          // The round is the child's before the cheer begins or as it does, not after it.
          expect(won!.state.phase, `${id} ${round}`).not.toBe("done");
          const again = tryActivityAgain(game, 9, 500);
          expect([again.id, again.state.round, activityOutcome(again), roundWon(again)]).toEqual([id, round, null, false]);
        }
      }
    }
  }, 120_000);

  it("count their turns, all but the race, which tells of laps and places", () => {
    expect(roundCount(startActivity("hovering", 1, 5, 0))).toBeNull();
    for (const id of STANDING) {
      const start = roundCount(startActivity(id, 1, 5, 0))!;
      expect(start.done, id).toBe(0);
      expect(start.need, id).toBeGreaterThanOrEqual(2);
      expect(roundCount(play(id, 1, byKeys).game), id).toEqual({ done: start.need, need: start.need });
    }
  });

  it("set Milo down before the friend on clear ground, and leave him in his racer after the Hover Cup", () => {
    expect(DROP_OFF.hovering).toBeNull();
    for (const id of STANDING) {
      const spot = DROP_OFF[id]!;
      const host = NPCS.find((npc) => npc.id === ACTIVITY_HOSTS[id])!;
      const away = Math.hypot(spot.x - host.x, spot.z - host.z);
      expect(away, id).toBeGreaterThan(1.2);
      expect(away, id).toBeLessThan(5);
      expect(Math.cos(Math.atan2(host.x - spot.x, host.z - spot.z) - spot.yaw), id).toBeCloseTo(1, 4);
      for (const thing of SOLID) expect(Math.hypot(thing.x - spot.x, thing.z - spot.z) - thing.radius, `${id}: ${thing.id}`).toBeGreaterThan(PLAYER.radius);
    }
  });

  it("have a racer only in the Hover Cup, driven with the pedals and Hop, and Shimmer nowhere", () => {
    for (const id of ACTION_GAMES.filter((game) => CITY_GAMES.includes(game as CityGameId))) {
      const game = startActivity(id, 1, 7, 0);
      expect(activityKart(game) !== null, id).toBe(id === "hovering");
      expect(activityShimmer(game), id).toBeNull();
    }
    // Through the words that begin it, and then away.
    let game = startActivity("hovering", 1, 7, 0);
    const from = activityKart(game)!;
    let hopped = false;
    for (let now = DT; now < 9; now += DT) {
      const step = tickActivity(game, now, { ...IDLE, throttle: 1, hop: now > 8 });
      game = step.game;
      hopped ||= step.events.some((event) => event.game === "hovering" && event.event.type === "hover" && event.event.event.type === "hop");
    }
    expect(Math.hypot(activityKart(game)!.x - from.x, activityKart(game)!.z - from.z)).toBeGreaterThan(8);
    expect(hopped).toBe(true);
    expect(RACER_HOME).toBeDefined();
  });

  it("can each be left at once", () => {
    for (const id of CITY_GAMES) expect(stopActivity(startActivity(id, 1, 7, 0), 1), id).toBeNull();
  });

  it("know nothing of a scoop, and leave the very same game when a number or a tap means nothing", () => {
    for (const id of CITY_GAMES) {
      let game = startActivity(id, 1, 7, 0);
      for (let now = DT; now < 1; now += DT) game = tickActivity(game, now, IDLE).game;
      expect(pressActivity(game, "scoop"), id).toEqual({ game, events: [] });
      expect(answerActivity(game, 999).game, id).toBe(game);
      expect(tapActivity(game, 999).game, id).toBe(game);
    }
  });

  it("wait with their reminders while somebody is talking", () => {
    for (const id of STANDING) {
      const reminded = (talking: boolean) => {
        let game = startActivity(id, 1, 7, 0);
        for (let now = DT; now < 30; now += DT) {
          const step = tickActivity(game, now, { ...IDLE, talking: talking && now < 14 });
          game = step.game;
          if (step.events.some((event) => (event.event as { type: string }).type === "remind")) return now;
        }
        return Infinity;
      };
      expect(reminded(true), id).toBeGreaterThan(reminded(false) + 1);
      expect(reminded(true), id).toBeLessThan(26);
    }
  });
});

describe("the keys of the city's games", () => {
  const up: PressKeys = { left: false, right: false, up: false, down: false, jump: false };
  const every: PressKeys = { left: true, right: true, up: true, down: true, jump: true };

  it("are the arrows, with Space for the big button", () => {
    for (const id of ["coding", "gearing", "wiring", "sifting"] as const) expect(pressesFor(id, every, up), id).toEqual(["left", "right", "up", "down", "go"]);
    // Left and right are held, to turn the mirror; up, down and Space go from one mirror to another.
    expect(pressesFor("beaming", every, up)).toEqual(["up", "down", "go"]);
    // The arrows drive the racer.
    expect(pressesFor("hovering", every, up)).toEqual([]);
  });

  it("drive the hover racer as a kart is driven, but for the jump key: that is its Hop, and never a brake", () => {
    const keys = { up: true, down: false, left: true, right: false };
    expect(hoverFor(keys, { x: 0, y: 0 }, true)).toEqual({ steer: -1, throttle: 1, brake: 0, hop: true });
    expect(hoverFor(keys, { x: 0.5, y: -1 }, false)).toEqual({ steer: -0.5, throttle: 1, brake: 1, hop: false });
    expect(hoverFor({ up: false, down: false, left: false, right: false }, { x: 0, y: 0.4 }, false)).toEqual({ steer: 0, throttle: 0.4, brake: 0, hop: false });
  });
});

/** Skylark Airfield's six games in the hub that starts, plays and finishes every game played out in the world. */
import { describe, expect, it } from "vitest";
import { NPCS, PARKED_PLANES, STANDING } from "@/game/world/airfield/layout";
import { ACTION_GAMES, AIRFIELD_GAMES, PLANE_GAMES, isAirfieldGame } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { airfieldMove, idle, pointAt } from "@/test/airfieldGames";
import {
  ACTIVITY_HOSTS,
  DROP_OFF,
  activityKart,
  activityOutcome,
  afterRound,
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
  type AnyPress,
} from "./activities";
import { pressesFor } from "./actionInput";
import { AIRFIELD_SKY } from "./airfieldSite";
import { SKY_FIELD } from "./skyDrawing";
import { POST_FIELD } from "./worldPost";
import { photoField } from "./photoFlight";
import { handsTowards } from "./pilot";
import { asPlane, PLANE, planePose, type Plane, type PlaneInput } from "./plane";

const FLOWN = PLANE_GAMES;
const STANDING_GAMES = AIRFIELD_GAMES.filter((id) => !(FLOWN as readonly string[]).includes(id));
const LOW_GAMES = FLOWN.filter((id) => id !== "zooming");
const REST = { steer: 0, throttle: 0, brake: 0, milo: { x: 0, z: 0 } };
const fieldOf = (game: ActivityGame) => (game.id === "drawing" ? SKY_FIELD : game.id === "posting" ? POST_FIELD : game.id === "spotting" ? photoField(game.state.round) : null);

/** One picture on, with what the child does in it. */
function step(game: ActivityGame, move: ReturnType<typeof airfieldMove> = null, seconds = 1 / 30): { game: ActivityGame; events: ActivityEvent[] } {
  const hands: PlaneInput = move && "hands" in move ? move.hands : REST;
  const { game: on, events } = tickActivity(game, game.state.time + seconds, { ...REST, ...hands });
  if (!move || !("tap" in move)) return { game: on, events };
  const tapped = tapActivity(on, move.tap);
  return { game: tapped.game, events: [...events, ...tapped.events] };
}
function wait(game: ActivityGame, seconds: number): { game: ActivityGame; events: ActivityEvent[] } {
  const events: ActivityEvent[] = [];
  let on = game;
  for (let t = 0; t < seconds; t += 1 / 30) {
    const next = step(on);
    on = next.game;
    events.push(...next.events);
  }
  return { game: on, events };
}
/** Plays a round to its end, looking at it after every picture. */
function playOut(id: (typeof AIRFIELD_GAMES)[number], round: number, seed: number, look?: (game: ActivityGame, events: readonly ActivityEvent[]) => void): ActivityGame {
  let game = startActivity(id, round, seed, 0);
  for (let i = 0; i < 12_000 && activityOutcome(game) === null; i++) {
    const next = step(game, airfieldMove(game));
    game = next.game;
    look?.(game, next.events);
  }
  return game;
}

describe("the airfield's games in the hub", () => {
  it("are six, after the fair's, and only they are the airfield's", () => {
    expect(AIRFIELD_GAMES).toEqual(["zooming", "drawing", "posting", "spotting", "landing", "balancing"]);
    expect(ACTION_GAMES.slice(-6)).toEqual(AIRFIELD_GAMES);
    expect(ACTION_GAMES.filter(isAirfieldGame)).toEqual(AIRFIELD_GAMES);
    expect(FLOWN).toEqual(AIRFIELD_GAMES.slice(0, 4));
    expect(AIRFIELD_GAMES.map((id) => ACTIVITY_HOSTS[id])).toEqual(["amelia", "marco", "stefan", "quinn", "yasmin", "rufus"]);
  });

  it("start at the round asked for and the dice given, and every event says which game it is from", () => {
    for (const id of AIRFIELD_GAMES) {
      for (const round of [1, 2, 3]) {
        const game = startActivity(id, round, 7, 4);
        expect(game.id).toBe(id);
        expect(game.state.round).toBe(round);
        expect(startActivity(id, round, 7, 4)).toEqual(game);
        const { events } = wait(game, 2);
        for (const event of events) expect(event.game).toBe(id);
        expect(events[0].event.type).toBe(id === "zooming" ? "ready" : "ask");
      }
      expect(JSON.stringify(startActivity(id, 2, 7, 4))).not.toBe(JSON.stringify(startActivity(id, 2, 8, 4)));
    }
  });

  it("have Buttercup in the four that are flown, where she is drawn, and nothing in the two on the ground", () => {
    const race = startActivity("zooming", 1, 7, 0);
    expect(race.id === "zooming" && race.state.plane).toBe(activityKart(race));
    for (const id of LOW_GAMES) {
      let game = startActivity(id, 2, 7, 0);
      for (const turn of [0, 1, -1]) {
        for (let i = 0; i < 25; i++) game = step(game, { hands: { steer: turn, throttle: 1 - Math.abs(turn), brake: 0 } }).game;
        const kart = activityKart(game)!;
        const { plane } = game.state as { plane: { x: number; z: number; yaw: number; speed: number; turning: number } };
        expect(kart).toMatchObject({ x: plane.x, y: fieldOf(game)!.height, z: plane.z, yaw: plane.yaw, speed: plane.speed, airborne: true });
        const pose = planePose(asPlane(kart));
        expect(pose).toMatchObject({ x: plane.x, y: fieldOf(game)!.height, z: plane.z, yaw: plane.yaw, pitch: 0 });
        // Into her bends: her heading goes down as she turns to the right, and then she leans to the right.
        expect(Math.sign(pose.lean) || 0, `${id} ${turn}`).toBe(Math.abs(plane.turning) < 1e-9 ? 0 : -Math.sign(plane.turning));
      }
    }
    for (const id of STANDING_GAMES) expect(activityKart(startActivity(id, 1, 7, 0)), id).toBeNull();
  });

  it("leave Milo in the air after the race, and set him down before the friend of every other game, on free and level ground", () => {
    expect(DROP_OFF.zooming).toBeNull();
    for (const id of AIRFIELD_GAMES.slice(1)) {
      const spot = DROP_OFF[id]!;
      const host = NPCS.find((npc) => npc.id === ACTIVITY_HOSTS[id])!;
      const away = Math.hypot(spot.x - host.x, spot.z - host.z);
      expect(away, id).toBeGreaterThan(1.2);
      expect(away, id).toBeLessThan(4);
      const toHost = Math.atan2(host.x - spot.x, host.z - spot.z);
      expect(Math.cos(toHost - spot.yaw), id).toBeGreaterThan(0.999);
      for (const thing of STANDING) expect(Math.hypot(thing.x - spot.x, thing.z - spot.z), `${id} ${thing.x},${thing.z}`).toBeGreaterThan(thing.radius + 0.5);
      const { supportHeight } = getWorld("airfield");
      expect(supportHeight(spot.x, spot.z), id).toBeGreaterThan(0.5);
      expect(Math.abs(supportHeight(spot.x, spot.z) - supportHeight(host.x, host.z)), id).toBeLessThan(0.6);
    }
  });

  it("are pressed with left, right and Space on the ground, once a press, and with nothing but the stick in the air", () => {
    const up = { left: false, right: false, up: false, down: false, jump: false };
    for (const id of STANDING_GAMES) {
      expect(pressesFor(id, { ...up, left: true }, up), id).toEqual(["left"]);
      expect(pressesFor(id, { ...up, right: true }, up), id).toEqual(["right"]);
      expect(pressesFor(id, { ...up, jump: true }, up), id).toEqual(["go"]);
      expect(pressesFor(id, { ...up, jump: true }, { ...up, jump: true }), id).toEqual([]);
    }
    for (const id of FLOWN) for (const key of ["left", "right", "up", "down", "jump"] as const) expect(pressesFor(id, { ...up, [key]: true }, up), id).toEqual([]);
  });

  it("leave the very same game when a press, a touch or an answer is not for it", () => {
    for (const id of AIRFIELD_GAMES) {
      const { game } = wait(startActivity(id, 1, 7, 0), 0.3);
      const none: AnyPress[] = (FLOWN as readonly string[]).includes(id) ? ["scoop", "turn", "next", "left", "right", "up", "down", "go"] : ["scoop", "turn", "next", "up", "down"];
      for (const press of none) {
        expect(pressActivity(game, press), `${id} ${press}`).toEqual({ game, events: [] });
        expect(pressActivity(game, press).game).toBe(game);
      }
      for (const place of [-1, 999]) expect(tapActivity(game, place).game, id).toBe(game);
      expect(answerActivity(game, 1).game, id).toBe(game);
    }
    for (const id of FLOWN) {
      const { game } = wait(startActivity(id, 1, 7, 0), 0.3);
      expect(tapActivity(game, 1).game, id).toBe(game);
    }
  });

  it("take a touch on a plane or a hold, and a press by a key, telling what came of it", () => {
    const planes = wait(startActivity("landing", 1, 7, 0), 0.3).game;
    if (planes.id !== "landing") throw new Error("not the tower");
    const right = (airfieldMove(planes) as { tap: number }).tap;
    expect(tapActivity(planes, right).events.map((e) => e.event.type)).toEqual(["call", "land"]);
    expect(tapActivity(planes, (right + 1) % 5).events.map((e) => e.event.type)).toEqual(["call", "other"]);
    const on = pressActivity(planes, "right").game;
    expect(on.id === "landing" && on.state.pick).toBe(1);
    expect(pressActivity(on, "go").events).toEqual(tapActivity(on, 1).events);
    const load = wait(startActivity("balancing", 1, 7, 0), 0.3).game;
    expect(tapActivity(load, 2).events[0].event.type).toBe("put");
    expect(pressActivity(load, "go").events).toEqual(tapActivity(load, 0).events);
  });

  it("are each played to their end, and won for good at the very last thing that is asked, before anybody cheers", () => {
    for (const id of AIRFIELD_GAMES.slice(1)) {
      for (const round of [1, 2, 3]) {
        const { need } = roundCount(startActivity(id, round, 11, 0))!;
        expect(need, id).toBeGreaterThanOrEqual(1);
        let wonAt: number | null = null;
        const game = playOut(id, round, 11, (now) => {
          const count = roundCount(now)!;
          expect(count.need).toBe(need);
          expect(roundWon(now), `${id} ${round}`).toBe(count.done >= need);
          if (wonAt === null && roundWon(now)) wonAt = now.state.time;
        });
        expect(activityOutcome(game), `${id} ${round}`).toBe("passed");
        expect(roundCount(game)).toEqual({ done: need, need });
        expect(game.state.time - wonAt!, `${id} ${round}`).toBeGreaterThan(1.5);
      }
    }
  });

  it("have the race won for good as Milo flies over the line, whatever place he comes in", () => {
    let finished = 0;
    let wonAt: number | null = null;
    const game = playOut("zooming", 1, 5, (now, events) => {
      finished += events.filter((e) => e.event.type === "finish").length;
      if (wonAt === null && roundWon(now)) wonAt = now.state.time;
      if (roundWon(now) !== finished > 0) throw new Error("won too early or too late");
    });
    expect(roundCount(game)).toBeNull();
    expect(finished).toBe(1);
    expect(activityOutcome(game)).toBe("passed");
    expect(game.state.time - wonAt!).toBeGreaterThan(1);
    // A child who never touches anything is last or nearly, and has finished it all the same.
    let slow = startActivity("zooming", 1, 5, 0);
    for (let i = 0; i < 12_000 && activityOutcome(slow) === null; i++) slow = step(slow, { hands: idle(slow.state as never)! }).game;
    expect(slow.id === "zooming" && slow.state.place!).toBeGreaterThan(4);
    expect(activityOutcome(slow)).toBe("passed");
  }, 40_000);

  it("let Milo fly low over a friend's parking place while all of them are up in the race: nothing unseen lifts him there", () => {
    let { game } = wait(startActivity("zooming", 1, 5, 0), 3.5);
    if (game.id !== "zooming") throw new Error("not the race");
    const { x, z } = PARKED_PLANES.find((plane) => plane.id === "stefan")!;
    game = { ...game, state: { ...game.state, plane: { ...game.state.plane, x: x - 16, y: 4, z, yaw: Math.PI / 2, level: 4, lift: 0, airborne: true, speed: PLANE.cruise } } };
    let highest = -Infinity;
    for (let i = 0; i < 90; i++) {
      game = step(game, { hands: { ...REST, brake: 1 } }).game;
      const plane = activityKart(game)!;
      if (Math.abs(plane.x - x) < 2) highest = Math.max(highest, plane.y - AIRFIELD_SKY.top(plane.x, plane.z));
    }
    expect(highest).toBeGreaterThan(0);
    expect(highest).toBeLessThan(PLANE.air + 0.8);
  });

  it("fly on behind the card that tells how the round came out, with not a word about it, and stand still on the ground", () => {
    for (const id of FLOWN) {
      const over = playOut(id, 1, 3);
      let game = over;
      for (let i = 0; i < 600; i++) {
        const next = afterRound(game, game.state.time + 1 / 30);
        const [a, b] = [activityKart(game)!, activityKart(next)!];
        const far = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
        if (far < 0.2 || far > 0.75) throw new Error(`${id}: ${far} m in a picture`);
        game = next;
      }
      expect(game.state.phase).toBe("done");
      expect(roundCount(game)).toEqual(roundCount(over));
      const field = fieldOf(game);
      const { x, z } = activityKart(game)!;
      if (field) expect(Math.abs(x - field.x) < field.halfX && Math.abs(z - field.z) < field.halfZ, id).toBe(true);
      const quiet = wait(over, 20);
      expect(quiet.events, id).toEqual([]);
      expect(quiet.game.state.time, id).toBeCloseTo(over.state.time + 20, 1);
      // Not even those who are still on their way home are told of.
      const home = (now: ActivityGame) => (now.id === "zooming" ? now.state.riders.filter((r) => r.home !== null).length : 0);
      if (id === "zooming") expect([home(over) < 7, home(quiet.game)]).toEqual([true, 7]);
    }
    for (const id of [...STANDING_GAMES, "weighing"] as const) {
      const game = wait(startActivity(id, 1, 3, 0), 1).game;
      expect(afterRound(game, game.state.time + 5)).toBe(game);
    }
  }, 40_000);

  it("keep her in the air: whoever holds Down all the way flies on, low over the runway and the lawns", () => {
    for (const id of FLOWN) {
      let game = startActivity(id, 1, 3, 0);
      for (let i = 0; i < 1800; i++) {
        const { x, z } = activityKart(game)!;
        // Over the runway, which would be a landing anywhere else.
        const hands = id === "zooming" ? { ...handsTowards(activityKart(game) as Plane, { x: 0, y: 0, z: -8 }), throttle: 0, brake: 1 } : pointAt({ x, z }, { x, z: z + 9 });
        game = step(game, { hands }).game;
        if (!activityKart(game)!.airborne) throw new Error(`${id} is down after ${i / 30} s`);
      }
    }
  });

  it("start afresh when a round is played again", () => {
    for (const id of AIRFIELD_GAMES) {
      const played = wait(startActivity(id, 2, 7, 0), 1).game;
      expect(tryActivityAgain(played, 9, 50)).toEqual(startActivity(id, 2, 9, 50));
    }
  });
});

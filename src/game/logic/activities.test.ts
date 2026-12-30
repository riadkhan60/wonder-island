import { describe, expect, it } from "vitest";
import { PLAYER } from "@/game/config/player";
import { PADDOCK, SKY_JOIN, SKY_SITES, SKY_TRACK } from "@/game/world/peaks/courses";
import { MEADOW_GATE, NPCS } from "@/game/world/peaks/layout";
import { RUN_FINISH, RUN_FORKS, RUN_TRACK } from "@/game/world/peaks/run";
import { NPCS as TOWN_NPCS } from "@/game/world/town/layout";
import { poseAt } from "@/game/world/track";
import { ACTION_GAMES, DRIVING_GAMES, isBoatGame, isBuildingGame, isRailwayGame, isTrainGame, isDiggerGame, isDrivingGame, isCastleGame, isCityGame, isAirfieldGame, isFunfairGame, isGardenGame, isHarbourGame, isPlaneGame, type ActionGameId, type DrivingGameId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import {
  ACTIVITY_HOSTS,
  DROP_OFF,
  FLIGHT_COURSE,
  HERD_FIELD,
  RACE_COURSE,
  SKY_STAR_IDS,
  activityKart,
  activityOutcome,
  answerActivity,
  meadowLambs,
  pickActivityHold,
  pressActivity,
  startActivity,
  stopActivity,
  tapActivity,
  tickActivity,
  startNextRound,
  tryActivityAgain,
  type ActivityEvent,
  type ActivityGame,
  type ActivityInput,
  type AnyPress,
} from "./activities";
import { chooseBridge } from "./bridgeBuilder";
import { CANYON_CUP, CANYON_GATES, CANYON_JUMP, CANYON_PARK, CANYON_POST, CANYON_ROADS, CANYON_SKITTLES, CIRCUIT_ROAD } from "./canyonDriving";
import { pressStack } from "./craneStack";
import { scoopDig } from "./diggerDig";
import { FLIGHT, isUp, upcomingSite } from "./eagleFlight";
import { IDLE, KART, type KartInput } from "./kart";
import { MINIGAMES } from "./minigames";
import { pressPipes, tapPipes } from "./pipeTunnels";
import { pressRoll } from "./rampRoll";
import { spotOn } from "./roadMarks";
import { TOWN_BRIDGE, TOWN_DIG, TOWN_ROADS } from "./townSite";
import { pressWeigh } from "./weighbridge";

const DT = 1 / 30;
const FAR_AWAY = { x: 200, z: 200 };

type Steering = (game: ActivityGame) => number;
const still: Steering = () => 0;

/** Steers the sled to the side Yuki called, and Skye the way she asked, once each has asked. */
const listening: Steering = (game) => {
  if (game.id === "racing") {
    const { next, calls, called, milo } = game.state;
    if (next >= calls.length || called <= next) return 0;
    const want = (calls[next] === "left" ? -1 : 1) * 2.4;
    return Math.abs(want - milo.across) < 0.15 ? 0 : Math.sign(want - milo.across);
  }
  if (game.id === "flying") {
    const next = upcomingSite(game.state, FLIGHT_COURSE);
    if (!next || game.state.calledPass < next.pass) return 0;
    const want = (isUp(game.state.wants[next.index]) ? 1 : -1) * FLIGHT.lane;
    return Math.abs(want - game.state.rise) < 0.2 ? 0 : Math.sign(want - game.state.rise);
  }
  return 0;
};

/** Steers the sled away from every call. */
const contrary: Steering = (game) => (game.id === "racing" ? -listening(game) : 0);

function play(game: ActivityGame, seconds: number, steering: Steering = still, from = 0, milo = FAR_AWAY, pedals: Pick<KartInput, "throttle" | "brake"> = IDLE) {
  const events: ActivityEvent[] = [];
  let now = from;
  while (now < from + seconds && activityOutcome(game) === null) {
    now += DT;
    const input: ActivityInput = { steer: steering(game), throttle: pedals.throttle, brake: pedals.brake, milo };
    const step = tickActivity(game, now, input);
    game = step.game;
    events.push(...step.events);
  }
  return { game, events, now };
}

const kinds = (events: readonly ActivityEvent[]) => events.map((e) => e.event.type);

describe("the mountain's courses", () => {
  it("race down the mountain's own sled run, past its forks to the finish line", () => {
    expect(RACE_COURSE.length).toBe(RUN_TRACK.length);
    expect(RACE_COURSE.finish).toBe(RUN_FINISH);
    expect(RACE_COURSE.forks.map((fork) => fork.at)).toEqual(RUN_FORKS.map((fork) => fork.at));
  });

  it("fly Skye's own loop from her nest, past its places in the order she meets them", () => {
    expect(FLIGHT_COURSE.length).toBe(SKY_TRACK.length);
    expect(FLIGHT_COURSE.sites.map((site) => site.id)).toEqual(SKY_SITES.map((site) => site.id));
    const ats = FLIGHT_COURSE.sites.map((site) => site.at);
    for (let i = 1; i < ats.length; i++) expect(ats[i]).toBeGreaterThan(ats[i - 1]);
    expect(ats[0]).toBeGreaterThan(0);
    expect(ats[ats.length - 1]).toBeLessThan(FLIGHT_COURSE.length);
  });

  it("have the mountain's three stars in the sky right where Skye passes them", () => {
    expect(new Set(SKY_STAR_IDS).size).toBe(3);
    expect(FLIGHT_COURSE.stars).toHaveLength(3);
    const stars = getWorld("peaks").stars;
    SKY_STAR_IDS.forEach((id, i) => {
      const star = stars.find((s) => s.id === id)!;
      const pose = poseAt(SKY_TRACK, (SKY_JOIN + FLIGHT_COURSE.stars[i]) % SKY_TRACK.length);
      expect(Math.hypot(star.x - pose.x, star.y - pose.y, star.z - pose.z), id).toBeLessThan(0.01);
    });
  });

  it("round the lambs up in the meadow: blue bells to the west pen, yellow to the east, the gate shut", () => {
    expect([HERD_FIELD.x, HERD_FIELD.z, HERD_FIELD.halfWidth, HERD_FIELD.halfDepth]).toEqual([
      PADDOCK.x,
      PADDOCK.z,
      PADDOCK.halfWidth,
      PADDOCK.halfDepth,
    ]);
    const west = HERD_FIELD.pens.find((pen) => pen.id === "pen-west")!;
    const east = HERD_FIELD.pens.find((pen) => pen.id === "pen-east")!;
    expect(west.x).toBeLessThan(east.x);
    expect([west.bell, east.bell]).toEqual(["blue", "yellow"]);
    expect(HERD_FIELD.gate).toEqual(MEADOW_GATE);
  });

  it("set Milo down by the friend of each game when he leaves it, except among the lambs, where he walks", () => {
    for (const id of ACTION_GAMES.filter((game) => !isDrivingGame(game) && !isBuildingGame(game) && !isRailwayGame(game) && !isHarbourGame(game) && !isGardenGame(game) && !isCityGame(game) && !isCastleGame(game) && !isFunfairGame(game) && !isAirfieldGame(game))) {
      const spot = DROP_OFF[id];
      if (id === "herding") {
        expect(spot).toBeNull();
        continue;
      }
      const host = NPCS.find((npc) => npc.id === ACTIVITY_HOSTS[id])!;
      expect(spot, id).not.toBeNull();
      const away = Math.hypot(spot!.x - host.x, spot!.z - host.z);
      expect(away, id).toBeGreaterThan(1.2);
      expect(away, id).toBeLessThan(5);
      // Facing the friend.
      const toHost = Math.atan2(host.x - spot!.x, host.z - spot!.z);
      expect(Math.abs(Math.atan2(Math.sin(toHost - spot!.yaw), Math.cos(toHost - spot!.yaw))), id).toBeLessThan(0.01);
    }
  });
});

describe("playing any of the games the same way", () => {
  it("starts each game at the round asked for, and says which game it is", () => {
    for (const id of ACTION_GAMES) {
      const game = startActivity(id, 2, 7, 0);
      expect(game.id).toBe(id);
      expect(game.state.round).toBe(2);
    }
  });

  it("moves each game along, telling which game every event comes from", () => {
    const first: Record<ActionGameId, string> = {
      racing: "ready",
      flying: "takeoff",
      climbing: "ask",
      herding: "go",
      laps: "ready",
      gates: "ask",
      jumps: "ask",
      parcels: "ask",
      parking: "ask",
      skittles: "set",
      digging: "ask",
      stacking: "ask",
      bridging: "ask",
      weighing: "ask",
      rolling: "ask",
      piping: "ask",
      steaming: "ready",
      coupling: "ask",
      stopping: "ask",
      shunting: "ask",
      chiming: "ask",
      routing: "ask",
      sailing: "ready",
      charting: "ask",
      paying: "ask",
      sharing: "ask",
      mooring: "ask",
      tallying: "ask",
      skimming: "ready",
      planting: "ask",
      doubling: "ask",
      mirroring: "ask",
      slicing: "ask",
      drumming: "ask",
      hovering: "ready",
      coding: "ask",
      gearing: "ask",
      wiring: "ask",
      beaming: "ask",
      sifting: "ask",
      galloping: "ready",
      reading: "order",
      spelling: "ask",
      rhyming: "ask",
      telling: "ask",
      shelving: "ask",
      marbling: "ready",
      coasting: "ask",
      putting: "ask",
      tossing: "ask",
      wheeling: "ask",
      tiling: "ask",
      zooming: "ready",
      drawing: "ask",
      posting: "ask",
      spotting: "ask",
      landing: "ask",
      balancing: "ask",
    };
    for (const id of ACTION_GAMES) {
      const { events } = play(startActivity(id, 1, 7, 0), 3);
      expect(events.length, id).toBeGreaterThan(0);
      for (const event of events) expect(event.game).toBe(id);
      expect(kinds(events), id).toContain(first[id]);
    }
  });

  it("has no outcome while a game is still going", () => {
    for (const id of ACTION_GAMES) expect(activityOutcome(play(startActivity(id, 1, 7, 0), 3).game), id).toBeNull();
  });

  it("steers the sled and Skye with the steering, and moves the lambs with Milo's place", () => {
    const sled = play(startActivity("racing", 1, 7, 0), 6, () => 1).game;
    expect(sled.id === "racing" && sled.state.milo.across).toBeGreaterThan(0.5);
    const skye = play(startActivity("flying", 1, 7, 0), FLIGHT.takeoff + 1, () => 1).game;
    expect(skye.id === "flying" && skye.state.rise).toBeGreaterThan(0.5);

    const herd = play(startActivity("herding", 1, 7, 0), 2).game;
    if (herd.id !== "herding") throw new Error("not the round-up");
    const lamb = herd.state.lambs[0];
    const close = play(herd, 0.5, still, 2, { x: lamb.x + 1.6, z: lamb.z }).game;
    expect(close.id === "herding" && close.state.lambs[0].mode).toBe("trot");
    const alone = play(herd, 0.5, still, 2).game;
    expect(alone.id === "herding" && alone.state.lambs[0].mode).toBe("graze");
  });
});

describe("the canyon's driving games", () => {
  const GO = { throttle: 1, brake: 0 };
  const driving = (id: DrivingGameId, round = 1, seed = 7) => startActivity(id, round, seed, 0);
  const kartOf = (game: ActivityGame) => {
    const kart = activityKart(game);
    if (!kart) throw new Error(`no kart in ${game.id}`);
    return kart;
  };

  it("are fifty-eight games in all with the mountain's, the town's, the railway's, the harbour's, the garden's, the city's, the castle's, the fair's and the airfield's, each with the friend on its card", () => {
    expect(ACTION_GAMES).toHaveLength(58);
    for (const id of ACTION_GAMES) expect(ACTIVITY_HOSTS[id], id).toBe(MINIGAMES[id].host);
    expect(new Set(ACTION_GAMES.map((id) => ACTIVITY_HOSTS[id])).size).toBe(58);
  });

  it("leave Milo in his kart, where it stands, once a game is over or left", () => {
    for (const id of DRIVING_GAMES) expect(DROP_OFF[id], id).toBeNull();
  });

  it("begin with Milo's kart standing where each game's own course starts", () => {
    const cup = driving("laps");
    if (cup.id !== "laps") throw new Error("not the cup");
    const starts: Record<DrivingGameId, { x: number; z: number; yaw: number }> = {
      // His own place on the grid, drawn for the race.
      laps: spotOn(CIRCUIT_ROAD.track, CANYON_CUP.grid[cup.state.place - 1]),
      gates: spotOn(CIRCUIT_ROAD.track, CANYON_GATES.start),
      jumps: { x: CANYON_JUMP.lines[0], z: CANYON_JUMP.z, yaw: Math.PI / 2 },
      parcels: CANYON_POST.start,
      parking: CANYON_PARK.start,
      skittles: CANYON_SKITTLES.start,
    };
    for (const id of DRIVING_GAMES) {
      const kart = kartOf(driving(id));
      expect(Math.hypot(kart.x - starts[id].x, kart.z - starts[id].z), id).toBeLessThan(0.001);
      expect(Math.cos(kart.yaw - starts[id].yaw), id).toBeCloseTo(1, 6);
      expect(kart.speed, id).toBe(0);
      expect(kart.y, id).toBeCloseTo(CANYON_ROADS.support(kart.x, kart.z), 6);
    }
  });

  it("have a kart only in the canyon's games, the digger in the town's digger games, the engine in the railway's driving games, the boat in the harbour's sailing games, the racer in the Hover Cup, the pony in the two of the castle's ridden on her, the ball on the marble run and the plane in the airfield's flights: the others have none", () => {
    for (const id of ACTION_GAMES)
      expect(activityKart(startActivity(id, 1, 7, 0)) !== null, id).toBe(
        isDrivingGame(id) || isDiggerGame(id) || isTrainGame(id) || isBoatGame(id) || id === "hovering" || id === "galloping" || id === "reading" || id === "marbling" || isPlaneGame(id),
      );
  });

  it("drive the kart with the go pedal, the brake and the wheel", () => {
    for (const id of ["gates", "parcels", "parking", "skittles"] as const) {
      const start = kartOf(driving(id));
      const off = kartOf(play(driving(id), 1.5, still, 0, FAR_AWAY, GO).game);
      const ahead = (off.x - start.x) * Math.sin(start.yaw) + (off.z - start.z) * Math.cos(start.yaw);
      expect(ahead, id).toBeGreaterThan(3);
      expect(off.speed, id).toBeGreaterThan(4);
      expect(off.yaw, id).toBeCloseTo(start.yaw, 6);
      // The wheel to the right turns the kart to its right: that way round, its heading comes down.
      const turning = kartOf(play(driving(id), 1.5, () => 1, 0, FAR_AWAY, GO).game);
      expect(Math.sin(turning.yaw - start.yaw), id).toBeLessThan(-0.2);
      // And the brake stops it again.
      const moving = play(driving(id), 1.5, still, 0, FAR_AWAY, GO);
      const stopped = kartOf(play(moving.game, 0.4, still, moving.now, FAR_AWAY, { throttle: 0, brake: 1 }).game);
      expect(stopped.speed, id).toBeLessThan(off.speed - 4);
      // With no pedal down and the wheel straight, it stays where it is.
      const waiting = kartOf(play(driving(id), 1.5).game);
      expect([waiting.x, waiting.z], id).toEqual([start.x, start.z]);
    }
  });

  it("hold the kart on the grid until Zola says go, then race it with the pedals", () => {
    const early = play(driving("laps"), 2, still, 0, FAR_AWAY, GO);
    expect(kinds(early.events)).not.toContain("go");
    expect(kartOf(early.game).speed).toBe(0);
    const off = play(driving("laps"), 6, still, 0, FAR_AWAY, GO);
    expect(kinds(off.events)).toEqual(expect.arrayContaining(["ready", "steady", "go"]));
    expect(kartOf(off.game).speed).toBeGreaterThan(KART.top * 0.6);
  });

  it("keep Zola from her first word in the Cup while the field is not there yet, and go on once it is", () => {
    let game = driving("laps");
    const events: ActivityEvent[] = [];
    for (let now = DT; now < 5; now += DT) {
      const step = tickActivity(game, now, { steer: 0, ...GO, milo: FAR_AWAY, waiting: true });
      game = step.game;
      events.push(...step.events);
    }
    expect(kinds(events)).toEqual(["gather"]);
    expect(kartOf(game).speed).toBe(0);
    const off = play(game, 3, still, 5, FAR_AWAY, GO);
    expect(kinds(off.events)).toEqual(expect.arrayContaining(["ready", "steady", "go"]));
  });

  it("pick a start line at the long jump with the wheel, and set off with the go pedal", () => {
    const aimed = play(driving("jumps"), 3, () => -1);
    expect(kinds(aimed.events)).toContain("line");
    expect(kinds(aimed.events)).not.toContain("go");
    if (aimed.game.id !== "jumps") throw new Error("not the long jump");
    expect(aimed.game.state.line).toBeGreaterThan(0);
    const run = play(aimed.game, 3, still, aimed.now, FAR_AWAY, GO);
    expect(kinds(run.events)).toContain("go");
    expect(kartOf(run.game).x).toBeGreaterThan(kartOf(aimed.game).x + 2);
  });

  /** Flat out down the skittle lane until the question is asked. */
  const bowled = (round = 1, seed = 7) => {
    const go = play(driving("skittles", round, seed), 30, still, 0, FAR_AWAY, GO);
    let { game } = go;
    let { now } = go;
    const events = [...go.events];
    while (game.id === "skittles" && game.state.phase !== "ask" && now < 60) {
      const more = play(game, DT, still, now, FAR_AWAY, GO);
      game = more.game;
      now = more.now;
      events.push(...more.events);
    }
    if (game.id !== "skittles" || !game.state.sum) throw new Error("no question was asked");
    return { game, now, events, sum: game.state.sum };
  };

  it("take the answer to the skittles' question from a button", () => {
    const asked = bowled();
    expect(kinds(asked.events)).toEqual(expect.arrayContaining(["set", "fall", "count", "ask"]));
    const other = asked.sum.choices.find((number) => number !== asked.sum.answer)!;
    const slip = answerActivity(asked.game, other);
    expect(slip.events).toEqual([{ game: "skittles", event: { type: "slip", chosen: other, slips: 1 } }]);
    expect(slip.game.id === "skittles" && slip.game.state.tried).toEqual([other]);
    const right = answerActivity(slip.game, asked.sum.answer);
    expect(kinds(right.events)).toEqual(["right"]);
    expect(right.events[0].game).toBe("skittles");
    expect(right.game.id === "skittles" && right.game.state.right).toBe(1);
    // An answer that is not on offer, or one given when nothing is asked, changes nothing at all.
    const none = answerActivity(asked.game, 99);
    expect(none.game).toBe(asked.game);
    expect(none.events).toEqual([]);
    const late = answerActivity(right.game, asked.sum.answer);
    expect(late.game).toBe(right.game);
    expect(late.events).toEqual([]);
  });

  it("have answer buttons only at the skittle lane and the new road's ditches, and holds to pick only on the climbing rock", () => {
    // The castle's answer buttons are in castleHub.test.ts, and the fair's answers in fairActivities.test.ts.
    for (const id of ACTION_GAMES.filter((game) => game !== "skittles" && game !== "bridging" && !isCastleGame(game) && !isFunfairGame(game) && !isAirfieldGame(game))) {
      const game = play(startActivity(id, 1, 7, 0), 2).game;
      const answered = answerActivity(game, 3);
      expect(answered.game, id).toBe(game);
      expect(answered.events, id).toEqual([]);
    }
    for (const id of DRIVING_GAMES) {
      const game = play(driving(id), 2).game;
      const picked = pickActivityHold(game, 0, 2);
      expect(picked.game, id).toBe(game);
      expect(picked.events, id).toEqual([]);
    }
  });

  it("always finish, the cup as well, in whatever place Milo comes home", () => {
    const done = (game: ActivityGame): ActivityGame => ({ ...game, state: { ...game.state, phase: "done" } }) as ActivityGame;
    for (const id of DRIVING_GAMES.filter((game) => game !== "laps")) {
      expect(activityOutcome(driving(id)), id).toBeNull();
      expect(activityOutcome(done(driving(id))), id).toBe("passed");
    }
    const cup = driving("laps", 2);
    if (cup.id !== "laps") throw new Error("not the cup");
    for (const placing of [1, 3, 4, 26, 112]) expect(activityOutcome({ id: "laps", state: { ...cup.state, phase: "done", placing } }), `${placing}`).toBe("passed");
    expect(activityOutcome({ id: "laps", state: { ...cup.state, phase: "finish", placing: 1 } })).toBeNull();
  });

  it("go on to a gentler round of the cup for a child who came in behind the first three, and to the usual one in every other case", () => {
    /** The first round of the cup, with Milo home in that place after so many seconds. */
    const home = (placing: number, took: number): ActivityGame => {
      const cup = driving("laps", 1);
      if (cup.id !== "laps") throw new Error("not the cup");
      return { id: "laps", state: { ...cup.state, phase: "done", placing, took } };
    };
    const usual = startActivity("laps", 2, 8, 300);
    const next = startNextRound(home(40, 200), 2, 8, 300);
    if (next.id !== "laps" || usual.id !== "laps") throw new Error("not the cup");
    expect(next.state).toMatchObject({ round: 2, laps: usual.state.laps, phase: "ready", since: 300, placing: null, held: true });
    // The quickest goes more gently than the quickest would, the next than the next, and so on down the whole field.
    const paces = (rivals: readonly { pace: number }[]) => rivals.map((rival) => rival.pace).sort((a, b) => b - a);
    const before = paces(usual.state.rivals);
    expect(next.state.rivals).toHaveLength(before.length);
    paces(next.state.rivals).forEach((pace, k) => expect(pace, `${k}`).toBeLessThan(before[k]));
    expect(next.state.place).toBeLessThan(usual.state.place);
    // Twice running it is gentler again, by what he managed in the race just over.
    const third = startNextRound({ id: "laps", state: { ...next.state, phase: "done", placing: 4, took: 400 } }, 3, 8, 900);
    expect(third).toMatchObject({ state: { round: 3, tries: 3, held: true } });
    // In the first three a child needs no help.
    for (const placing of [1, 3]) expect(startNextRound(home(placing, 90), 2, 8, 300)).toEqual(usual);
    for (const id of DRIVING_GAMES.filter((game) => game !== "laps")) expect(startNextRound(driving(id, 1), 2, 8, 300), id).toEqual(startActivity(id, 2, 8, 300));
  });

  it("start afresh when a round is played again", () => {
    for (const id of DRIVING_GAMES) {
      const moved = play(driving(id, 3), 2, () => -1, 0, FAR_AWAY, GO);
      const fresh = tryActivityAgain(moved.game, 8, moved.now);
      expect(fresh.id, id).toBe(id);
      expect(fresh.state.round, id).toBe(3);
      // With the new dice, and from now.
      expect(fresh, id).toEqual(startActivity(id, 3, 8, moved.now));
    }
  });

  it("set each game up with the dice it is given, so no two visits are alike", () => {
    for (const id of DRIVING_GAMES) {
      const told = (seed: number) => JSON.stringify(startActivity(id, 2, seed, 0).state);
      expect(told(7), id).toBe(told(7));
      expect(new Set([7, 8, 12345, 99991].map(told)).size, id).toBeGreaterThan(1);
    }
  });

  it("play each game from the moment it is set up, whenever that is", () => {
    // Sixty ticks of the same length, flat out, from whenever the game was set up.
    const sixty = (id: DrivingGameId, from: number) => {
      let game = startActivity(id, 1, 7, from);
      const events: ActivityEvent[] = [];
      for (let tick = 1; tick <= 60; tick++) {
        const step = tickActivity(game, from + tick / 32, { steer: 0, ...GO, milo: FAR_AWAY });
        game = step.game;
        events.push(...step.events);
      }
      return { game, events };
    };
    for (const id of DRIVING_GAMES) {
      const early = sixty(id, 0);
      // A time that sixty-fourths of a second add up from exactly, so both games take the very same steps.
      const late = sixty(id, 512);
      expect(kinds(late.events), id).toEqual(kinds(early.events));
      const [a, b] = [kartOf(early.game), kartOf(late.game)];
      expect(b.x, id).toBeCloseTo(a.x, 9);
      expect(b.z, id).toBeCloseTo(a.z, 9);
      expect(b.speed, id).toBeCloseTo(a.speed, 9);
    }
  });

  it("can be left at once: there is nobody to fly Milo home", () => {
    for (const id of DRIVING_GAMES) expect(stopActivity(play(driving(id), 2, still, 0, FAR_AWAY, GO).game, 2), id).toBeNull();
  });

  it("tell what happens to the kart itself, for the sound of it, as coming from the game", () => {
    // Flat out down the skittle lane, the kart runs into the hay at the end.
    const { events } = bowled();
    const bumps = events.filter((e) => e.game === "skittles" && e.event.type === "kart");
    expect(bumps.length).toBeGreaterThan(0);
  });
});

describe("the town's building games", () => {
  const GO = { throttle: 1, brake: 0 };
  const PRESSES: readonly AnyPress[] = ["left", "right", "up", "down", "go", "scoop", "turn", "next"];

  /** What a game's own rules make of a press, or null for a press it does not take. */
  function own(game: ActivityGame, press: AnyPress): { state: unknown; events: readonly unknown[] } | null {
    switch (game.id) {
      case "stacking":
        return press === "left" || press === "right" || press === "down" ? pressStack(game.state, press) : null;
      case "weighing":
        return press === "up" || press === "down" ? pressWeigh(game.state, press) : null;
      case "rolling":
        return press === "up" || press === "down" || press === "go" ? pressRoll(game.state, press) : null;
      case "piping":
        return press === "scoop" || press === "turn" || press === "next" ? null : pressPipes(game.state, press);
      case "digging":
        return press === "scoop" ? scoopDig(game.state, TOWN_DIG) : null;
      default:
        return null;
    }
  }

  /** A game a moment in, once its friend has asked, where every press it takes does something. */
  function underway(id: ActionGameId): ActivityGame {
    if (id === "stacking") {
      // The hook swung a stop along and come to rest, so it can swing either way.
      const crane = play(startActivity(id, 1, 7, 0), 1).game;
      if (crane.id !== "stacking") throw new Error("not the crane");
      return play({ id: "stacking", state: pressStack(crane.state, "right").state }, 2, still, 1).game;
    }
    if (id === "piping") {
      // A yard with the tap halfway down its west side, the cursor on the pipe beside it, which can go every way.
      for (let seed = 1; seed < 400; seed++) {
        const pipes = startActivity(id, 2, seed, 0);
        if (pipes.id !== "piping") break;
        const { board } = pipes.state;
        if (board.from.cell !== board.across || board.tiles[board.across + 1].kind === "blank") continue;
        const on = play(pipes, 1).game;
        if (on.id !== "piping") break;
        return { id: "piping", state: pressPipes(on.state, "right").state };
      }
      throw new Error("no yard with the tap halfway down its side");
    }
    return play(startActivity(id, 1, 7, 0), 1).game;
  }

  it("begin with the digger where each digger game's course starts, and drive it with the go pedal and the wheel", () => {
    const starts = { digging: TOWN_DIG.start, bridging: TOWN_BRIDGE.start };
    for (const id of ["digging", "bridging"] as const) {
      const start = activityKart(startActivity(id, 1, 7, 0))!;
      expect(Math.hypot(start.x - starts[id].x, start.z - starts[id].z), id).toBeLessThan(0.001);
      expect(Math.cos(start.yaw - starts[id].yaw), id).toBeCloseTo(1, 6);
      expect(start.speed, id).toBe(0);
      expect(start.y, id).toBeCloseTo(TOWN_ROADS.support(start.x, start.z), 6);
      const off = activityKart(play(startActivity(id, 1, 7, 0), 1.5, still, 0, FAR_AWAY, GO).game)!;
      expect((off.x - start.x) * Math.sin(start.yaw) + (off.z - start.z) * Math.cos(start.yaw), id).toBeGreaterThan(2);
      // The wheel to the right turns the digger to its right.
      const turning = activityKart(play(startActivity(id, 1, 7, 0), 1.5, () => 1, 0, FAR_AWAY, GO).game)!;
      expect(Math.sin(turning.yaw - start.yaw), id).toBeLessThan(-0.1);
      // With no pedal down, it stays where it is.
      const waiting = activityKart(play(startActivity(id, 1, 7, 0), 1.5).game)!;
      expect([waiting.x, waiting.z], id).toEqual([start.x, start.z]);
    }
  });

  it("sets Milo down in front of the host after a machine game, and leaves him in the digger after a digger game", () => {
    expect(DROP_OFF.digging).toBeNull();
    expect(DROP_OFF.bridging).toBeNull();
    for (const id of ["stacking", "weighing", "rolling", "piping"] as const) {
      const spot = DROP_OFF[id];
      const host = TOWN_NPCS.find((npc) => npc.id === ACTIVITY_HOSTS[id])!;
      expect(spot, id).not.toBeNull();
      const away = Math.hypot(spot!.x - host.x, spot!.z - host.z);
      expect(away, id).toBeGreaterThan(1.2);
      expect(away, id).toBeLessThan(5);
      // Just where the friend is looking, and facing them.
      const fromHost = Math.atan2(spot!.x - host.x, spot!.z - host.z);
      expect(Math.abs(Math.atan2(Math.sin(fromHost - host.yaw), Math.cos(fromHost - host.yaw))), id).toBeLessThan(0.01);
      const toHost = Math.atan2(host.x - spot!.x, host.z - spot!.z);
      expect(Math.abs(Math.atan2(Math.sin(toHost - spot!.yaw), Math.cos(toHost - spot!.yaw))), id).toBeLessThan(0.01);
      // Somewhere he can stand, clear of everything hard but the friend.
      for (const thing of TOWN_ROADS.obstacles) {
        if (Math.hypot(thing.x - host.x, thing.z - host.z) < 1e-6) continue;
        expect(Math.hypot(thing.x - spot!.x, thing.z - spot!.z) - thing.reach, `${id}: ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`).toBeGreaterThan(PLAYER.radius);
      }
    }
  });

  it("routes each press to the game that uses it and leaves every other game as it was", () => {
    // The railway's games have tests of their own, in `railwayGames.test.ts`, and so have the harbour's and, in `gardenHub.test.ts`, `cityHub.test.ts`, `castleHub.test.ts` and `fairActivities.test.ts`, the garden's, the city's, the castle's and the fair's, which take presses of their own.
    for (const id of ACTION_GAMES.filter((game) => !isRailwayGame(game) && !isHarbourGame(game) && !isGardenGame(game) && !isCityGame(game) && !isCastleGame(game) && !isFunfairGame(game) && !isAirfieldGame(game))) {
      const game = underway(id);
      for (const press of PRESSES) {
        const theirs = own(game, press);
        const step = pressActivity(game, press);
        if (theirs === null) {
          expect(step.game, `${id} ${press}`).toBe(game);
          expect(step.events, `${id} ${press}`).toEqual([]);
          continue;
        }
        expect(theirs.events.length, `${id} ${press} does something there`).toBeGreaterThan(0);
        expect(step, `${id} ${press}`).toEqual({ game: { id, state: theirs.state }, events: theirs.events.map((event) => ({ game: id, event })) });
      }
    }
  });

  it("leaves the very same game when a press changes nothing: the hook at the end of its way, or the beam still swinging", () => {
    const crane = play(startActivity("stacking", 1, 7, 0), 1).game;
    const left = pressActivity(crane, "left");
    expect(left.game).toBe(crane);
    expect(left.events).toEqual([]);
    const scale = play(startActivity("weighing", 1, 7, 0), 1).game;
    const loaded = pressActivity(scale, "up").game;
    expect(loaded).not.toBe(scale);
    const again = pressActivity(loaded, "up");
    expect(again.game).toBe(loaded);
    expect(again.events).toEqual([]);
  });

  it("routes a tapped pipe only to Pipe Tunnels, and leaves the games before the harbour's as they were", () => {
    // Taps on the garden's boards are in gardenHub.test.ts, on the city's in cityHub.test.ts, those at the castle in castleHub.test.ts and touches at the fair in fairActivities.test.ts.
    for (const id of ACTION_GAMES.filter((game) => game !== "sharing" && !isGardenGame(game) && !isCityGame(game) && !isCastleGame(game) && !isFunfairGame(game) && !isAirfieldGame(game))) {
      const game = underway(id);
      if (game.id !== "piping") {
        const step = tapActivity(game, 0);
        expect(step.game, id).toBe(game);
        expect(step.events, id).toEqual([]);
        continue;
      }
      const cell = game.state.cursor - 1;
      const theirs = tapPipes(game.state, cell);
      expect(theirs.events.length).toBeGreaterThan(0);
      expect(tapActivity(game, cell)).toEqual({ game: { id: "piping", state: theirs.state }, events: theirs.events.map((event) => ({ game: "piping", event })) });
      // A tap off the yard changes nothing.
      const off = tapActivity(game, game.state.board.tiles.length);
      expect(off.game).toBe(game);
      expect(off.events).toEqual([]);
    }
  });

  it("routes a tapped plank to Bridge Builder as well as numbers to Kart Skittles", () => {
    // Up the new road until the digger stands at the first ditch and Hazel offers planks.
    const at = play(startActivity("bridging", 1, 7, 0), 30, still, 0, FAR_AWAY, GO).game;
    if (at.id !== "bridging" || at.state.phase !== "choose") throw new Error("no planks were offered");
    expect(at.state.choices.length).toBeGreaterThan(1);
    for (const length of at.state.choices) {
      const theirs = chooseBridge(at.state, length);
      expect(answerActivity(at, length), `${length}`).toEqual({
        game: { id: "bridging", state: theirs.state },
        events: theirs.events.map((event) => ({ game: "bridging", event })),
      });
    }
    // A plank not on offer changes nothing.
    const none = answerActivity(at, 99);
    expect(none.game).toBe(at);
    expect(none.events).toEqual([]);
  });
});

describe("Lola's lambs before the round-up", () => {
  it("graze in the meadow, as many and with the same bells as the round will have", () => {
    for (let round = 1; round <= 4; round++) {
      const lambs = meadowLambs(round);
      const herd = startActivity("herding", round, 7, 0);
      if (herd.id !== "herding") throw new Error("not the round-up");
      expect(lambs.map((lamb) => lamb.bell), `round ${round}`).toEqual(herd.state.lambs.map((lamb) => lamb.bell));
      for (const lamb of lambs) {
        expect(lamb.mode).toBe("graze");
        expect(Math.abs(lamb.x - PADDOCK.x), lamb.id).toBeLessThan(PADDOCK.halfWidth);
        expect(Math.abs(lamb.z - PADDOCK.z), lamb.id).toBeLessThan(PADDOCK.halfDepth);
      }
    }
  });

  it("are where the round-up starts, whatever the dice, so none of them jumps as it begins", () => {
    for (let round = 1; round <= 4; round++) {
      const before = meadowLambs(round).map(({ id, bell, x, z, yaw }) => ({ id, bell, x, z, yaw }));
      for (const seed of [1, 7, 12345, 2 ** 31 - 1]) {
        for (const now of [0, 42.5]) {
          const herd = startActivity("herding", round, seed, now);
          if (herd.id !== "herding") throw new Error("not the round-up");
          const start = herd.state.lambs.map(({ id, bell, x, z, yaw }) => ({ id, bell, x, z, yaw }));
          expect(start, `round ${round}, seed ${seed}`).toEqual(before);
        }
      }
    }
  });

  it("stand somewhere new in each round", () => {
    const spots = [1, 2, 3].map((round) => meadowLambs(round).map((lamb) => `${lamb.x.toFixed(2)},${lamb.z.toFixed(2)}`));
    expect(spots[0][0]).not.toBe(spots[1][0]);
    expect(spots[1][0]).not.toBe(spots[2][0]);
  });
});

describe("finishing a game, and trying again", () => {
  it("finishes a race followed call by call, and races one that was not again, with more help", () => {
    expect(activityOutcome(play(startActivity("racing", 1, 7, 0), 300, listening).game)).toBe("passed");
    const missed = play(startActivity("racing", 2, 7, 0), 300, contrary);
    expect(activityOutcome(missed.game)).toBe("again");
    const again = tryActivityAgain(missed.game, 8, missed.now);
    if (again.id !== "racing" || missed.game.id !== "racing") throw new Error("not a race");
    expect(again.state.round).toBe(2);
    expect(again.state.phase).toBe("ready");
    expect(again.state.tries).toBe(2);
    expect(again.state.cue).toBeGreaterThan(missed.game.state.cue);
    expect(activityOutcome(again)).toBeNull();
  });

  it("lands a flight that did all its round asks as done, and flies one brought home early again", () => {
    expect(activityOutcome(play(startActivity("flying", 1, 7, 0), 300, listening).game)).toBe("passed");
    const partway = play(startActivity("flying", 1, 7, 0), 20, listening);
    const home = stopActivity(partway.game, partway.now)!;
    expect(home).not.toBeNull();
    expect(home.events).toEqual([{ game: "flying", event: { type: "home" } }]);
    // However far round her loop she was, she is home by the time her glide is over.
    const glide = home.game.id === "flying" ? home.game.state.landing : 0;
    expect(glide).toBeGreaterThanOrEqual(FLIGHT.landing);
    const landed = play(home.game, glide + 1, still, partway.now);
    expect(kinds(landed.events)).toContain("landed");
    expect(activityOutcome(landed.game)).toBe("again");
    const again = tryActivityAgain(landed.game, 8, landed.now);
    expect(again.id === "flying" && again.state.phase).toBe("takeoff");
    expect(again.state.round).toBe(1);
  });

  it("climbs to the holds the child picks, and always finishes the climb", () => {
    let game = startActivity("climbing", 1, 7, 0);
    const events: ActivityEvent[] = [];
    let now = 0;
    let wrong = true;
    while (activityOutcome(game) === null && now < 120) {
      now += DT;
      const step = tickActivity(game, now, { steer: 0, throttle: 0, brake: 0, milo: FAR_AWAY });
      game = step.game;
      events.push(...step.events);
      if (game.id === "climbing" && game.state.phase === "choose") {
        const row = game.state.rows[game.state.row];
        // One wrong pick on the way up, then the right ones.
        const column = wrong ? (row.answer + 1) % row.letters.length : row.answer;
        wrong = false;
        const picked = pickActivityHold(game, column, now);
        game = picked.game;
        events.push(...picked.events);
      }
    }
    expect(kinds(events).filter((k) => k === "nope")).toHaveLength(1);
    expect(kinds(events).filter((k) => k === "reach")).toHaveLength(7);
    expect(activityOutcome(game)).toBe("passed");
  });

  it("finishes the round-up once every lamb is in its pen", () => {
    const herd = startActivity("herding", 1, 7, 0);
    if (herd.id !== "herding") throw new Error("not the round-up");
    expect(activityOutcome({ id: "herding", state: { ...herd.state, phase: "cheer" } })).toBeNull();
    expect(activityOutcome({ id: "herding", state: { ...herd.state, phase: "done" } })).toBe("passed");
  });

  it("picks holds only on the climbing rock", () => {
    for (const id of ["racing", "flying", "herding"] as const) {
      const game = play(startActivity(id, 1, 7, 0), 2).game;
      const picked = pickActivityHold(game, 0, 2);
      expect(picked.game).toBe(game);
      expect(picked.events).toEqual([]);
    }
  });

  it("can be left at once, but Skye first flies Milo home to her nest", () => {
    for (const id of ["racing", "climbing", "herding"] as const) {
      expect(stopActivity(play(startActivity(id, 1, 7, 0), 4).game, 4), id).toBeNull();
    }
    const flying = play(startActivity("flying", 1, 7, 0), 4).game;
    const stop = stopActivity(flying, 4)!;
    expect(stop.game.id === "flying" && stop.game.state.phase).toBe("landing");
    // Asked again on the way home, she just keeps going.
    expect(stopActivity(stop.game, 4.5)).toEqual({ game: stop.game, events: [] });
    // Once she has landed, there is nothing to wait for.
    expect(stopActivity(play(stop.game, FLIGHT.landing + 1, still, 4).game, 9)).toBeNull();
  });
});

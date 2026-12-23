/** Lantern Fair in the store: Milo's ball between the games, the six games kept round by round, and the two rides. */
import { beforeEach, describe, expect, it } from "vitest";
import { ACTIVITY_HOSTS, DROP_OFF, roundCount, roundWon } from "@/game/logic/activities";
import { BALL, rollSpeed, type Ball } from "@/game/logic/ball";
import { carouselAngle, FAIR_RIDES, fairRideAt, fairRideOff, fairRideTime, spinNow, type FairRideId } from "@/game/logic/fairRides";
import { BALL_HOME, FAIR_GROUND } from "@/game/logic/fairSite";
import { setDownSpot } from "@/game/logic/freeDrive";
import type { EngineInput } from "@/game/logic/railEngine";
import { createProgress } from "@/game/logic/progression";
import { CAROUSEL, CHIMES, HELTER } from "@/game/world/funfair/layout";
import { carouselTurn, helterPoint } from "@/game/world/funfair/rides";
import { FUNFAIR_GAMES } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { HOLD_GO, fairMove } from "@/test/fairGames";
import { gameEvents, type GameEventMap } from "./events";
import { actionNow, atTheWheel, isInputBlocked, kartNow, useGameStore } from "./gameStore";
import { useProgressStore } from "./progressStore";
import { runtime } from "./runtime";
import { DEFAULT_SETTINGS } from "./save";
import { useSettingsStore } from "./settingsStore";

const FAIR = getWorld("funfair");
const game = () => useGameStore.getState();
const progress = () => useProgressStore.getState().progress;
const STEP = 1 / 30;
const STILL: EngineInput = { steer: 0, throttle: 0, brake: 0 };
const GO: EngineInput = { steer: 0, throttle: 1, brake: 0 };
const IDLE = { ...STILL, milo: { x: 0, z: 0 } };
const onGround = (x: number, z: number, yaw = 0) => ({ x, y: FAIR.groundHeight(x, z), z, yaw });
const FAR = onGround(FAIR.spawn.x, FAIR.spawn.z);
const BESIDE_BALL = onGround(BALL_HOME.x + 1.8, BALL_HOME.z);
const door = helterPoint(0, 4.7);
const AT: Record<FairRideId, ReturnType<typeof onGround>> = {
  helter: onGround(door.x, door.z, HELTER.yaw + Math.PI),
  carousel: onGround(CAROUSEL.x + CAROUSEL.radius + 0.6, CAROUSEL.z, -Math.PI / 2),
};

function record<K extends keyof GameEventMap>(type: K): GameEventMap[K][] {
  const seen: GameEventMap[K][] = [];
  gameEvents.on(type, (payload) => seen.push(payload));
  return seen;
}

/** Milo standing somewhere, as the scene tells the store each frame. */
function stand(at: ReturnType<typeof onGround>): void {
  Object.assign(runtime.player, at);
}
/** Lets time go by at the fair between the games: Milo in his ball, on a ride, or standing where he was put. */
function go(seconds: number, input: EngineInput = STILL, until: () => boolean = () => false): void {
  for (let t = 0; t < seconds && !until(); t += STEP) {
    runtime.time += STEP;
    const kart = atTheWheel(game()) ? game().drive?.kart : null;
    if (kart) Object.assign(runtime.player, { x: kart.x, y: kart.y, z: kart.z, yaw: kart.yaw });
    game().tickDrive(runtime.time, input, runtime.player);
    game().tickFairRide(runtime.time, runtime.player);
  }
}
/** Lets one of the fair's games go by, played as it should be. */
function playOn(seconds: number, until: () => boolean = () => false): void {
  for (let t = 0; t < seconds && !until(); t += STEP) {
    runtime.time += STEP;
    game().tickActivity(runtime.time, { ...IDLE, ...HOLD_GO });
    const session = game().activity;
    if (!session || session.status !== "playing" || roundWon(session.game)) continue;
    const move = fairMove(session.game);
    if (move && "press" in move) game().pressActivity(move.press);
    else if (move) game().tapActivity(move.tap);
  }
}

beforeEach(() => {
  gameEvents.clear();
  localStorage.clear();
  useSettingsStore.setState({ ...DEFAULT_SETTINGS });
  useProgressStore.setState({ progress: createProgress(), world: "funfair" });
  useGameStore.setState(useGameStore.getInitialState(), true);
  runtime.time = 0;
  runtime.teleport = null;
  stand(FAR);
  game().play();
});

describe("Milo's ball at the fair", () => {
  it("waits on its stand from the first moment, and is offered to whoever comes up to it", () => {
    go(STEP);
    expect(game().drive).toMatchObject({ mode: "parked" });
    expect(kartNow(game())).toMatchObject({ x: BALL_HOME.x, z: BALL_HOME.z });
    expect(actionNow(game())).toBeNull();
    stand(BESIDE_BALL);
    go(STEP);
    expect(actionNow(game())).toBe("kart-in");
    game().interact();
    expect(atTheWheel(game())).toBe(true);
  });

  it("rolls with the pedals, lets Milo out as soon as it has stopped, and stays there", () => {
    stand(BESIDE_BALL);
    go(STEP);
    game().interact();
    const outs = record("kart-out");
    go(4, GO);
    expect(rollSpeed(game().drive!.kart)).toBeGreaterThan(3);
    game().interact();
    expect(outs).toEqual([]);
    go(4, GO);
    expect(outs).toHaveLength(1);
    const ball = game().drive!;
    expect(ball.mode).toBe("parked");
    expect(rollSpeed(ball.kart)).toBe(0);
    const down = setDownSpot(ball.kart, FAIR_GROUND);
    expect(runtime.teleport).toMatchObject({ x: down.x, z: down.z });
    stand(onGround(down.x, down.z));
    go(3, GO);
    expect(game().drive!.kart).toEqual(ball.kart);
  });
});

describe("the fair's games in the store", () => {
  it("are each a friend's, who asks Milo to play, and starts the game when he says yes", () => {
    for (const id of FUNFAIR_GAMES) {
      game().setNearbyNpc(ACTIVITY_HOSTS[id]);
      expect(actionNow(game()), id).toBe("talk");
      for (let press = 0; press < 8 && !game().activity; press++) game().interact();
      expect(game().activity?.game.id, id).toBe(id);
      expect(game().activity?.game.state.round, id).toBe(1);
      game().leaveActivity();
      game().setNearbyNpc(null);
      expect(game().activity, id).toBeNull();
    }
  });

  it("can each be started, left at once and started again, with nothing lost", () => {
    for (const id of FUNFAIR_GAMES) {
      game().startMinigame(id);
      expect(game().activity!.id).toBe(id);
      playOn(1);
      runtime.teleport = null;
      game().leaveActivity();
      expect(game().activity, id).toBeNull();
      const drop = DROP_OFF[id];
      if (drop) expect(runtime.teleport, id).toMatchObject({ x: drop.x, z: drop.z });
      else expect(runtime.teleport).toBeNull();
    }
    expect(progress()).toEqual(createProgress());
  });

  it("keep each round from its very last piece on, before anybody cheers, and go on to the next", () => {
    for (const id of FUNFAIR_GAMES.filter((game) => game !== "marbling")) {
      game().startMinigame(id);
      for (let round = 1; round <= 3; round++) {
        playOn(400, () => roundWon(game().activity!.game));
        const count = roundCount(game().activity!.game)!;
        expect(count.done, `${id} ${round}`).toBe(count.need);
        playOn(STEP);
        expect(game().activity!.status, `${id} ${round}`).toBe("playing");
        expect(progress().funfair.puzzles[id], `${id} ${round}`).toBe(round);
        playOn(60, () => game().activity!.status !== "playing");
        expect(game().activity!.status, `${id} ${round}`).toBe(round === 3 ? "finished" : "round-complete");
        game().nextActivity();
      }
      expect(game().activity).toBeNull();
      expect(runtime.teleport).toMatchObject({ x: DROP_OFF[id]!.x });
      while (game().celebrations.length > 0) game().dismissCelebration();
    }
  }, 60000);

  it("leave Milo in his ball after the race, wherever it is, to roll on from there", () => {
    game().startMinigame("marbling");
    playOn(400, () => game().activity!.status !== "playing");
    expect(progress().funfair.puzzles.marbling).toBe(1);
    const home = kartNow(game())! as Ball;
    game().leaveActivity();
    expect(game().activity).toBeNull();
    expect(atTheWheel(game())).toBe(true);
    expect(game().drive).toMatchObject({ mode: "driving", kart: { x: home.x, z: home.z } });
    while (game().celebrations.length > 0) game().dismissCelebration();
    go(4, GO);
    expect(Math.hypot(game().drive!.kart.x - home.x, game().drive!.kart.z - home.z)).toBeGreaterThan(5);
    // Rolling freely again, sideways too, and out of it like any other time.
    game().interact();
    go(4);
    expect(game().drive!.mode).toBe("parked");
  }, 60000);

  it("keep him in it when he leaves the race for the menu in the middle", () => {
    game().startMinigame("marbling");
    playOn(9);
    const ball = kartNow(game())!;
    expect(ball.speed).toBeGreaterThan(3);
    game().quitToMenu();
    expect(game().activity).toBeNull();
    game().play();
    expect(game().drive).toMatchObject({ mode: "driving", kart: { x: ball.x, z: ball.z } });
    go(1);
    expect(FAIR_GROUND.ground(game().drive!.kart.x, game().drive!.kart.z)).toBeGreaterThan(BALL.wade);
  });
});

describe("the two rides in the store", () => {
  const RIDES = Object.keys(FAIR_RIDES) as FairRideId[];
  const board = (id: FairRideId) => {
    stand(AT[id]);
    go(STEP);
    expect(game().nearFairRide, id).toBe(id);
    game().interact();
    expect(game().fairRide?.id, id).toBe(id);
  };

  it("are offered at their foot, on foot, and nowhere else", () => {
    go(STEP);
    expect(actionNow(game())).toBeNull();
    for (const id of RIDES) {
      stand(AT[id]);
      go(STEP);
      expect(actionNow(game()), id).toBe("ride-in");
      stand(FAR);
      go(STEP);
      expect(actionNow(game()), id).toBeNull();
      expect(game().nearFairRide).toBeNull();
    }
  });

  it("are never offered in the ball or in another world, and at the ball itself it is the ball that is offered", () => {
    go(STEP);
    // The ball left as near to the carousel as it can come.
    const reach = CAROUSEL.radius + 1.15 + BALL.radius + 0.02;
    const { drive } = game();
    const ball = { ...drive!.kart, ...onGround(CAROUSEL.x + reach, CAROUSEL.z) };
    useGameStore.setState({ drive: { ...drive!, kart: ball } });
    stand(onGround(ball.x - BALL.radius - 0.45, ball.z));
    go(STEP);
    expect(actionNow(game())).toBe("kart-in");
    stand(onGround(CAROUSEL.x + CAROUSEL.radius + 0.42, CAROUSEL.z));
    go(STEP);
    expect(actionNow(game())).toBe("ride-in");
    useGameStore.setState({ drive: { ...drive!, mode: "driving", kart: ball } });
    go(STEP, GO);
    expect(game().nearFairRide).toBeNull();
    expect(actionNow(game())).toBe("kart-out");
    useProgressStore.setState({ world: "forest" });
    useGameStore.setState({ drive: null });
    stand(AT.carousel);
    game().tickFairRide(runtime.time, runtime.player);
    expect(game().nearFairRide).toBeNull();
  });

  it("carry Milo all the way and set him down on the ground, telling each part as it begins, with nothing won and nothing lost", () => {
    for (const id of RIDES) {
      const told = record("fair-ride");
      board(id);
      expect(told).toEqual([{ id, part: id === "helter" ? "in" : "on" }]);
      expect(isInputBlocked(game())).toBe(true);
      const ride = game().fairRide!;
      const time = fairRideTime(ride);
      runtime.teleport = null;
      go(time - 1);
      expect(game().fairRide, id).not.toBeNull();
      expect(runtime.teleport).toBeNull();
      go(2, STILL, () => game().fairRide === null);
      expect(game().fairRide, id).toBeNull();
      expect(told.map((e) => e.part)).toEqual([...(id === "helter" ? ["in", "up", "out", "slide", "off"] : ["on", "round", "down"]), "over"]);
      const off = fairRideOff(ride, ride.since + time);
      expect(runtime.teleport).toMatchObject({ x: off.x, z: off.z, yaw: off.yaw });
      expect(isInputBlocked(game())).toBe(false);
      gameEvents.clear();
    }
    expect(progress()).toEqual(createProgress());
  });

  it("let him off at once with the same button, at any moment but the first blink", () => {
    for (const id of RIDES) {
      for (const after of [0.7, 3, 9, 14]) {
        board(id);
        const ride = game().fairRide!;
        const told = record("fair-ride");
        // The second tap of a double tap is not a wish to get off.
        go(0.2);
        game().interact();
        expect(game().fairRide, id).not.toBeNull();
        go(after - 0.2);
        expect(actionNow(game()), id).toBe("ride-out");
        runtime.teleport = null;
        game().interact();
        expect(game().fairRide, `${id} ${after}`).toBeNull();
        const off = fairRideOff(ride, runtime.time);
        expect(runtime.teleport).toMatchObject({ x: off.x, z: off.z, yaw: off.yaw });
        expect(told[told.length - 1]).toEqual({ id, part: "off" });
        gameEvents.clear();
      }
    }
  });

  it("leave no animal of the carousel anywhere else than it was, however soon he gets on again", () => {
    /** How far round it is drawn: with him on it, or running on without him. */
    const angle = () => (game().fairRide?.id === "carousel" ? carouselAngle(game().fairRide, runtime.time) : carouselTurn(runtime.time) - spinNow(game().fairSpin, runtime.time));
    for (const [after, wait] of [[9, 3], [4, 6], [30, 2]]) {
      const before = angle();
      board("carousel");
      expect(Math.abs(angle() - before)).toBeLessThan(0.05);
      go(after, STILL, () => game().fairRide === null);
      const at = angle();
      if (game().fairRide) game().interact();
      expect(game().fairRide).toBeNull();
      expect(angle()).toBeCloseTo(at, 3);
      go(wait);
    }
    // A turn on the other ride changes nothing here.
    const spin = game().fairSpin;
    board("helter");
    go(3);
    game().interact();
    expect(game().fairRide).toBeNull();
    expect(game().fairSpin).toBe(spin);
  });

  it("wait while the game is paused, and set him down when he leaves for the menu", () => {
    board("carousel");
    go(5);
    const ride = game().fairRide!;
    game().pause();
    expect(actionNow(game())).toBeNull();
    game().interact();
    game().tickFairRide(runtime.time + 100, runtime.player);
    expect(game().fairRide).toBe(ride);
    const place = fairRideOff(ride, runtime.time);
    game().quitToMenu();
    expect(game().fairRide).toBeNull();
    expect(runtime.teleport).toMatchObject({ x: place.x, z: place.z });
    game().play();
    expect(isInputBlocked(game())).toBe(false);
  });

  it("stop a tune he was copying, and are over once he flies off", () => {
    const by = CHIMES[0];
    stand(onGround(by.x, by.z));
    game().playMusicBox(runtime.time);
    expect(game().tune).not.toBeNull();
    board("helter");
    expect(game().tune).toBeNull();
    expect(game().takeOff("forest")).toBe(true);
    expect(game().fairRide).toBeNull();
    expect(game().nearFairRide).toBeNull();
  });

  it("keep the button for the card or the page that is open over them", () => {
    board("helter");
    go(2);
    game().openPanel("goals");
    expect(actionNow(game())).toBeNull();
    game().interact();
    expect(game().fairRide).not.toBeNull();
    game().closePanel();
    useGameStore.setState({ celebrations: [{ id: 1 }] as unknown as ReturnType<typeof game>["celebrations"] });
    expect(actionNow(game())).toBeNull();
    game().interact();
    expect(game().fairRide).not.toBeNull();
    useGameStore.setState({ celebrations: [] });
    expect(actionNow(game())).toBe("ride-out");
  });

  it("leave the ball standing where it was, in sight", () => {
    stand(BESIDE_BALL);
    go(STEP);
    const { kart } = game().drive!;
    board("carousel");
    go(8);
    expect(game().drive).toMatchObject({ mode: "parked" });
    expect(kartNow(game())).toEqual(kart);
    const at = fairRideAt(game().fairRide!, runtime.time);
    expect(Math.hypot(at.x - CAROUSEL.x, at.z - CAROUSEL.z)).toBeLessThan(CAROUSEL.radius);
  });
});

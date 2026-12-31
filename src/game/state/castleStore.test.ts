import { beforeEach, describe, expect, it } from "vitest";
import { createProgress } from "@/game/logic/progression";
import { DOMINO_HOME } from "@/game/logic/castleSite";
import type { Reins } from "@/game/logic/freeRide";
import { FRIEND_SITES } from "@/game/world/castle/sites";
import { BUBBLE_STOPS, MUSIC_BOX } from "@/game/world/castle/layout";
import { bubbleAt } from "@/game/logic/bubbleRide";
import { getWorld } from "@/game/world/worlds";
import { gameEvents, type GameEventMap } from "./events";
import { actionNow, atTheWheel, isInputBlocked, kartNow, useGameStore } from "./gameStore";
import { useProgressStore } from "./progressStore";
import { runtime } from "./runtime";
import { DEFAULT_SETTINGS } from "./save";
import { useSettingsStore } from "./settingsStore";
import { activityPony } from "@/game/logic/activities";
import { hurdleAhead } from "@/game/logic/pony";
import { courseGround } from "@/game/logic/castleSite";
import { readAloud } from "@/game/logic/castleWords";
import { skilled } from "@/test/castleGames";

const CASTLE = getWorld("castle");
const game = () => useGameStore.getState();
const STEP = 1 / 30;
const STILL: Reins = { steer: 0, throttle: 0, brake: 0, jump: false };
const FAR = { x: CASTLE.spawn.x, z: CASTLE.spawn.z };
const BESIDE = { x: DOMINO_HOME.x + 1.5, z: DOMINO_HOME.z };

function record<K extends keyof GameEventMap>(type: K): GameEventMap[K][] {
  const seen: GameEventMap[K][] = [];
  gameEvents.on(type, (payload) => seen.push(payload));
  return seen;
}

/** Lets time go by between the games, with Milo on Domino's back or, on foot, where he is told. */
function rideOn(seconds: number, reins: Reins = STILL, onFoot: { x: number; z: number } = FAR): void {
  for (let t = 0; t < seconds; t += STEP) {
    runtime.time += STEP;
    const she = game().drive;
    game().tickDrive(runtime.time, reins, she && atTheWheel(game()) ? she.kart : onFoot);
  }
}
function getUp(): void {
  rideOn(STEP, STILL, BESIDE);
  game().interact();
  expect(atTheWheel(game())).toBe(true);
}

beforeEach(() => {
  gameEvents.clear();
  localStorage.clear();
  useSettingsStore.setState({ ...DEFAULT_SETTINGS });
  useProgressStore.setState({ progress: createProgress(), world: "castle" });
  useGameStore.setState(useGameStore.getInitialState(), true);
  runtime.time = 0;
  runtime.teleport = null;
  game().play();
});

describe("Domino in Storybook Castle", () => {
  it("waits by the stables, and the button offers her back only to a Milo who stands by her", () => {
    rideOn(0.2);
    expect(kartNow(game())).toMatchObject({ x: DOMINO_HOME.x, z: DOMINO_HOME.z, yaw: DOMINO_HOME.yaw });
    expect(actionNow(game())).toBeNull();
    rideOn(STEP, STILL, BESIDE);
    expect(actionNow(game())).toBe("kart-in");
  });

  it("carries him off at a word, up through her gaits, and tells of each", () => {
    const told = record("pony-event");
    getUp();
    rideOn(4.5, { ...STILL, throttle: 1 });
    expect(told.filter((e) => e.type === "gait").map((e) => e.type === "gait" && e.gait)).toEqual(["walk", "trot", "canter", "gallop"]);
    expect(actionNow(game())).toBe("kart-out");
  });

  it("jumps when the jump key goes down, once", () => {
    const told = record("pony-event");
    getUp();
    rideOn(1, { ...STILL, throttle: 0.3 });
    rideOn(1, { ...STILL, throttle: 0.3, jump: true });
    expect(told.filter((e) => e.type === "hop")).toHaveLength(1);
  });

  it("pulls up and sets him down beside her when he asks to get down, and stays where she is", () => {
    const outs = record("kart-out");
    getUp();
    rideOn(3, { ...STILL, throttle: 1 });
    game().interact();
    rideOn(2);
    expect(outs).toHaveLength(1);
    expect(atTheWheel(game())).toBe(false);
    const { kart } = game().drive!;
    expect(runtime.teleport).not.toBeNull();
    expect(Math.hypot(runtime.teleport!.x - kart.x, runtime.teleport!.z - kart.z)).toBeLessThan(3);
    rideOn(20, { ...STILL, throttle: 1 });
    expect(game().drive!.kart).toEqual(kart);
  });

  it("stands while the settings are open, and goes on when they are shut", () => {
    getUp();
    rideOn(2, { ...STILL, throttle: 0.6 });
    game().openPanel("settings");
    rideOn(1.5, { ...STILL, throttle: 1 });
    expect(game().drive!.kart.speed).toBe(0);
    expect(atTheWheel(game())).toBe(true);
    game().closePanel();
    rideOn(1, { ...STILL, throttle: 1 });
    expect(game().drive!.kart.speed).toBeGreaterThan(2);
  });

  it("comes to a stand by a friend who talks, with Milo on her back, and goes on when all is said", () => {
    const said = record("dialog-line");
    getUp();
    rideOn(2.5, { ...STILL, throttle: 1 });
    expect(game().drive!.kart.speed).toBeGreaterThan(5);
    game().setNearbyNpc("esme");
    // The friend comes first, whatever else the button could do.
    expect(actionNow(game())).toBe("talk");
    game().interact();
    expect(said.map((line) => line.speaker)).toEqual(["esme"]);
    // The thumb is still on Go: she stands all the same, and soon.
    rideOn(1.5, { ...STILL, throttle: 1 });
    expect(game().drive!.kart.speed).toBe(0);
    expect(atTheWheel(game())).toBe(true);
    const { x, z } = game().drive!.kart;
    rideOn(5, { ...STILL, throttle: 1, steer: 1 });
    expect(game().drive!.kart).toMatchObject({ x, z });
    for (let i = 0; i < 12 && game().dialog; i++) game().interact();
    expect(game().dialog).toBeNull();
    rideOn(1, { ...STILL, throttle: 1 });
    expect(game().drive!.kart.speed).toBeGreaterThan(2);
  });

  it("lets him down beside a friend as well, once that friend has said everything, and is for the talk again when he comes anew", () => {
    getUp();
    game().setNearbyNpc("esme");
    expect(actionNow(game())).toBe("talk");
    game().interact();
    for (let i = 0; i < 12 && game().dialog; i++) game().interact();
    expect(actionNow(game())).toBe("kart-out");
    // A word with somebody else beside him comes first, and so does the next with her, once he has been away.
    game().setNearbyNpc("percy");
    expect(actionNow(game())).toBe("talk");
    game().setNearbyNpc("esme");
    expect(actionNow(game())).toBe("talk");
    // On his feet he can have it all said again at once.
    for (let i = 0; i < 12 && (i === 0 || game().dialog); i++) game().interact();
    game().interact();
    rideOn(2, STILL);
    expect(atTheWheel(game())).toBe(false);
    expect(actionNow(game())).toBe("talk");
  });

  it("does not stand between Milo and the music box: from her back the button lets him down there", () => {
    getUp();
    game().setNearMusic(true);
    expect(actionNow(game())).toBe("kart-out");
    expect(Math.hypot(MUSIC_BOX.x - FRIEND_SITES.percy.x, MUSIC_BOX.z - FRIEND_SITES.percy.z)).toBeGreaterThan(4);
  });
});

describe("the castle's games in the store", () => {
  /** The Gallop, ridden well until `until` is so. */
  function gallop(until: () => boolean): void {
    game().startMinigame("galloping");
    for (let i = 0; i < 6000 && !until(); i++) {
      runtime.time += 1 / 60;
      const { game: race } = game().activity!;
      if (race.id !== "galloping") throw new Error("not the Gallop");
      game().tickActivity(runtime.time, { ...skilled(race.state), milo: { x: race.state.pony.kart.x, z: race.state.pony.kart.z } });
    }
    expect(until()).toBe(true);
  }
  const pony = () => activityPony(game().activity!.game)!;

  it("leave him on Domino's back where she is, and a leap she is in the middle of is finished", () => {
    gallop(() => pony().mind.leap !== null && pony().kart.y > 2.3);
    const { kart, mind } = pony();
    game().leaveActivity();
    expect(game().activity).toBeNull();
    expect(game().drive).toMatchObject({ kart, pony: mind });
    expect(atTheWheel(game())).toBe(true);
    const told = record("pony-event");
    rideOn(1.5);
    expect(told.some((e) => e.type === "land")).toBe(true);
    // She stops by herself, on the ground, and is still his to ride.
    rideOn(4);
    expect(game().drive!.kart.speed).toBe(0);
    expect(actionNow(game())).toBe("kart-out");
    game().interact();
    rideOn(1);
    expect(atTheWheel(game())).toBe(false);
  });

  it("leave him on her back when he goes to the menu out of the Gallop too", () => {
    gallop(() => pony().kart.speed > 6 && hurdleAhead(pony().kart, courseGround(0).hurdles, 8) === null);
    const { kart, mind } = pony();
    game().quitToMenu();
    expect(game().drive).toMatchObject({ kart, pony: mind });
  });
});

describe("Esme's bubble in the store", () => {
  const stop = (id: string) => BUBBLE_STOPS.find((s) => s.id === id)!;
  /** Lets the bubble float until `until` is so, at most a minute. */
  function float(until: () => boolean): void {
    for (let i = 0; i < 60 * 60 && !until(); i++) {
      runtime.time += 1 / 60;
      game().tickBubble(runtime.time);
    }
    expect(until()).toBe(true);
  }
  const down = () => game().bubble === null;
  function getIn(id: "den" | "courtyard" | "maze"): void {
    game().setNearBubble(id);
    game().interact();
    expect(game().bubble).toMatchObject({ from: id });
  }

  it("is offered to Milo at a hoop, on his feet, and takes him over the castle to the next", () => {
    const [ins, outs] = [record("bubble-in"), record("bubble-out")];
    expect(actionNow(game())).toBeNull();
    game().setNearBubble("den");
    expect(actionNow(game())).toBe("bubble-in");
    game().interact();
    expect(ins).toEqual([{ from: "den", to: "maze" }]);
    // Up there nothing else can be done with his hands and feet.
    expect(isInputBlocked(game())).toBe(true);
    float(down);
    expect(outs).toEqual([{ at: "maze" }]);
    expect(runtime.teleport).toMatchObject({ x: stop("maze").stand.x, z: stop("maze").stand.z, yaw: stop("maze").stand.yaw });
    expect(isInputBlocked(game())).toBe(false);
  });

  it("comes down in the courtyard when he asks for it on the way, once, and has no button when there is nothing sooner", () => {
    const asked = record("bubble-down");
    getIn("maze");
    // A second press at the hoop asks for nothing.
    expect(actionNow(game())).toBeNull();
    game().interact();
    expect(asked).toEqual([]);
    float(() => bubbleAt(game().bubble!).x < 50);
    expect(actionNow(game())).toBe("bubble-down");
    game().interact();
    expect(asked).toEqual([{ to: "courtyard" }]);
    expect(actionNow(game())).toBeNull();
    game().interact();
    expect(asked).toHaveLength(1);
    float(down);
    expect(runtime.teleport).toMatchObject({ x: stop("courtyard").stand.x, z: stop("courtyard").stand.z });
    getIn("courtyard");
    expect(actionNow(game())).toBeNull();
  });

  it("waits while the game is paused, and does not jump ahead afterwards", () => {
    getIn("den");
    float(() => bubbleAt(game().bubble!).x > -40);
    const before = bubbleAt(game().bubble!);
    game().pause();
    runtime.time += 30;
    game().tickBubble(runtime.time);
    expect(bubbleAt(game().bubble!)).toEqual(before);
    game().resume();
    game().tickBubble(runtime.time);
    const after = bubbleAt(game().bubble!);
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeLessThan(1);
  });

  it("sets him down where it was going when he leaves for the menu, never in the moat, and is gone when he flies to another world", () => {
    getIn("den");
    float(() => bubbleAt(game().bubble!).x > -30);
    game().quitToMenu();
    expect(game().bubble).toBeNull();
    expect(runtime.teleport).toMatchObject({ x: stop("maze").stand.x, z: stop("maze").stand.z });
    game().play();
    getIn("den");
    game().travel("forest");
    expect([game().bubble, game().nearBubble]).toEqual([null, null]);
  });

  it("is for Milo on his feet: from Domino's back the button lets him down at the hoop", () => {
    getUp();
    game().setNearBubble("courtyard");
    expect(actionNow(game())).toBe("kart-out");
    game().interact();
    expect(game().bubble).toBeNull();
  });

  it("does not take him while a friend is talking or a card is up", () => {
    game().setNearBubble("den");
    game().openPanel("settings");
    game().interact();
    expect(game().bubble).toBeNull();
    game().closePanel();
    game().setNearbyNpc("esme");
    expect(actionNow(game())).toBe("talk");
  });
});

describe("E while one of the castle's games is played", () => {
  /** A round of a game, some seconds after it began, with nothing pressed. */
  function begin(id: "reading" | "spelling" | "galloping" | "planting"): void {
    game().startMinigame(id);
    for (let t = 0; t < 4; t += STEP) {
      runtime.time += STEP;
      game().tickActivity(runtime.time, { throttle: 0, brake: 0, steer: 0, jump: false } as never);
    }
  }

  it("reads aloud what there is to be read, as often as the child asks", () => {
    begin("reading");
    const said = record("say");
    const before = game().activity;
    game().interact();
    game().interact();
    const text = readAloud(game().activity!.game)!;
    expect(text).toMatch(/^(Jump|Stop) /);
    expect(said).toEqual([{ text }, { text }]);
    // It costs nothing and changes nothing.
    expect(game().activity).toBe(before);
  });

  it("reads aloud all the same while a card for what was found on the way waits for the round to be over", () => {
    begin("reading");
    useGameStore.setState({ celebrations: [{ id: 1, kind: "badge", title: "", subtitle: "", badges: [] } as never] });
    const said = record("say");
    game().interact();
    expect(said).toEqual([{ text: readAloud(game().activity!.game)! }]);
  });

  it("says again what the friend asked for last where there is nothing to read: in the Gallop, and in the games of other worlds", () => {
    const said = record("say");
    for (const id of ["galloping", "planting"] as const) {
      begin(id);
      game().interact();
      game().leaveActivity();
    }
    expect(said).toEqual([{ text: "Domino is ready. Are you?" }, { text: expect.stringMatching(/^Plant /) }]);
    // A new game begins with nothing asked yet.
    game().startMinigame("planting");
    game().interact();
    expect(said).toHaveLength(2);
  });

  it("says what was asked by itself to a child who has gone quiet, and not while the game is stopped", () => {
    const again = record("ask-again");
    begin("planting");
    const quiet = (seconds: number) => {
      for (let t = 0; t < seconds; t += STEP) {
        runtime.time += STEP;
        game().tickActivity(runtime.time, { throttle: 0, brake: 0, steer: 0, jump: false } as never);
      }
    };
    quiet(6);
    game().pause();
    quiet(20);
    game().resume();
    expect(again).toEqual([]);
    quiet(4);
    expect(again).toEqual([{ text: expect.stringMatching(/^Plant /) }]);
  });
});

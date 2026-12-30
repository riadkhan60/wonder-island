/** The last chapter in the store: how Milo gets there and away, what is saved and when, and that nothing goes wrong whenever he stops. */
import { beforeEach, describe, expect, it } from "vitest";
import { GUEST_WORLDS, type GuestWorld } from "@/game/chapter/cast";
import type { Chapter } from "@/game/chapter/chapter";
import { PARTY, newParty, type PartyEvent, type PartyInput, type PartyState } from "@/game/chapter/party";
import { PARTY_START, PARTY_WORLD } from "@/game/chapter/partyPlaces";
import { STAR } from "@/game/chapter/photo";
import { newSea, type SeaState } from "@/game/chapter/rescue";
import { bringHome, computeXp, createProgress, isEverybodyHome, takePhotograph, type Progress } from "@/game/logic/progression";
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { NOTHING, ace, besideIsland, idle, type SeaChild } from "@/test/bigRescue";
import { invitedProgress } from "@/test/invited";
import { gameEvents, type GameEventMap } from "./events";
import { actionNow, celebrationUp, isInputBlocked, mayPause, useGameStore } from "./gameStore";
import { useProgressStore } from "./progressStore";
import { runtime } from "./runtime";
import { DEFAULT_SETTINGS, sanitizeProgress } from "./save";
import { useSettingsStore } from "./settingsStore";

const game = () => useGameStore.getState();
const progress = () => useProgressStore.getState().progress;
const world = () => useProgressStore.getState().world;
const AIRFIELD = getWorld("airfield");
const INVITED = invitedProgress();
const HOME = GUEST_WORLDS.reduce(bringHome, INVITED);
const FPS = 30;

function record<K extends keyof GameEventMap>(type: K): GameEventMap[K][] {
  const seen: GameEventMap[K][] = [];
  gameEvents.on(type, (payload) => seen.push(payload));
  return seen;
}

/** As the balloon flies: the veil closes, the world is swapped, it is got ready, and he is set down. */
function flyTo(to: WorldId | "sea" | "party"): void {
  expect(game().takeOff(to), `takes off for ${to}`).toBe(true);
  arrive();
}
function arrive(): void {
  const { flight } = game();
  expect(flight).not.toBeNull();
  expect(game().travel(flight!), `travels to ${flight}`).toBe(true);
  expect(game().worldReady).toBe(false);
  game().setWorldReady(true);
  game().land();
}
/** Everything as a child would find it: the game is on, in this world, with this much done. */
function begin({ at = "airfield", done = INVITED, open = false }: { at?: WorldId; done?: Progress; open?: boolean } = {}): void {
  useSettingsStore.setState({ ...DEFAULT_SETTINGS, openWorlds: open });
  useProgressStore.setState({ progress: done, world: at });
  useGameStore.setState(useGameStore.getInitialState(), true);
  game().setWorldReady(true);
  game().play();
}
const sea = (): SeaState => {
  const { chapter } = game();
  if (chapter?.stage !== "sea") throw new Error("He is not over the sea");
  return chapter.sea;
};
const party = (): PartyState => {
  const { chapter } = game();
  if (chapter?.stage !== "party") throw new Error("He is not at the party");
  return chapter.party;
};
/** Flies on over the sea until something is so, as the scene moves the store on each frame. */
function fly(child: SeaChild, until: () => boolean, minutes = 3): void {
  for (let i = 0; i < minutes * 60 * FPS && !until(); i++) {
    runtime.time += 1 / FPS;
    if (game().chapter?.stage === "sea") game().tickSea(runtime.time, child(sea()));
  }
  expect(until()).toBe(true);
}
const AT_PARTY: PartyInput = { milo: { ...PARTY_START }, hands: true, hopped: false, ready: () => true };
/** Lets the party go on, with somebody at the pads. */
function celebrate(seconds: number, input: Partial<PartyInput> = {}, until: () => boolean = () => false): void {
  for (let t = 0; t < seconds && !until(); t += 1 / FPS) {
    runtime.time += 1 / FPS;
    game().tickParty(runtime.time, { ...AT_PARTY, ...input });
  }
}
/** Puts him beside a sleeping island, with nothing done there yet. */
const beside = (island: GuestWorld): void => {
  const { plane } = besideIsland(island);
  useGameStore.setState({ chapter: { stage: "sea", sea: { ...sea(), plane, target: island } } });
};
const EVERYBODY_HERE = PARTY.first + 17 * PARTY.every + PARTY.late + 0.2;
/** By then he has seen all of the party from afar, and may run into it. */
const MAY_GO = PARTY.arrives.least + 0.2;

beforeEach(() => {
  gameEvents.clear();
  runtime.time = 100;
  begin();
});

describe("getting to the sea", () => {
  it("is not possible before Suki's gliders are home, and Milo stays where he is", () => {
    begin({ done: createProgress() });
    expect(game().takeOff("sea")).toBe(false);
    expect(game().travel("sea")).toBe(false);
    expect(game().flight).toBeNull();
    expect(game().chapter).toBeNull();
  });

  it("is possible from any island: the save goes to the airfield, the sea is got ready behind the veil, and nobody else is told that he landed on an island", () => {
    const travelled = record("travel");
    const chapters = record("chapter");
    begin({ at: "castle", done: createProgress(), open: true });
    expect(game().takeOff("sea")).toBe(true);
    expect(game().flight).toBe("sea");
    // Up in the balloon nothing has changed yet.
    expect(world()).toBe("castle");
    expect(game().chapter).toBeNull();
    expect(game().travel("sea")).toBe(true);
    expect(world()).toBe("airfield");
    expect(game().chapter).toEqual<Chapter>({ stage: "sea", sea: newSea([], runtime.time) });
    expect(game().worldReady).toBe(false);
    game().setWorldReady(true);
    game().land();
    expect(game().flight).toBeNull();
    expect(chapters).toEqual([{ stage: "sea", again: false }]);
    expect(travelled).toEqual([]);
  });

  it("leaves everything behind that was going on", () => {
    game().openPanel("worlds");
    useGameStore.setState({ nearBalloon: true, nearbyNpc: "suki", nearKart: true });
    flyTo("sea");
    expect(game()).toMatchObject({ panel: null, nearBalloon: false, nearbyNpc: null, nearKart: false, drive: null });
  });

  it("there he only flies: he does not walk, talk or drive, and a press of E does nothing", () => {
    flyTo("sea");
    useGameStore.setState({ nearbyNpc: "suki", nearBalloon: true });
    expect(isInputBlocked(game())).toBe(true);
    expect(actionNow(game())).toBeNull();
    const before = game().chapter;
    game().interact();
    expect(game().dialog).toBeNull();
    expect(game().panel).toBeNull();
    expect(game().chapter).toBe(before);
    // Nothing of the airfield's own goes on underneath.
    game().tickDrive(runtime.time, { steer: 0, throttle: 1, brake: 0 }, { x: 0, y: 1.6, z: 22 });
    expect(game().drive).toBeNull();
    expect(game().nearKart).toBe(false);
  });

  it("begins as the veil lifts: behind it nothing goes on that nobody would see, and nobody is taken for one who has let go", () => {
    expect(game().takeOff("sea")).toBe(true);
    expect(game().travel("sea")).toBe(true);
    game().setWorldReady(true);
    const waits = sea();
    // On a slow phone it may take a while until there is enough to be seen.
    for (let i = 0; i < 8 * FPS; i++) game().tickSea((runtime.time += 1 / FPS), NOTHING);
    expect(sea()).toEqual(waits);
    game().land();
    expect(sea()).toEqual(newSea([], runtime.time));
    game().tickSea((runtime.time += 1 / FPS), NOTHING);
    expect(sea().now).toBe(runtime.time);
    // On his way home she flies on until the veil is closed.
    expect(game().takeOff("airfield")).toBe(true);
    game().tickSea((runtime.time += 1 / FPS), NOTHING);
    expect(sea().now).toBe(runtime.time);
  });

  it("has those with him who were fetched before", () => {
    begin({ done: bringHome(bringHome(INVITED, "snow"), "castle") });
    flyTo("sea");
    expect(sea()).toEqual(newSea(["snow", "castle"], runtime.time));
  });
});

describe("out over the sea", () => {
  it("everything goes on by the game's clock and with the child's hands, and is told", () => {
    flyTo("sea");
    const seen = record("sea-event");
    const straight = sea().plane;
    for (let i = 0; i < FPS; i++) game().tickSea((runtime.time += 1 / FPS), { ...NOTHING, steer: 1 });
    expect(sea().now).toBe(runtime.time);
    expect(sea().plane.yaw).toBeLessThan(straight.yaw - 0.3);
    beside("forest");
    fly(ace, () => seen.some((event) => event.type === "wakes"));
    expect(seen.filter((event) => event.type === "pop")).toHaveLength(5);
  });

  it("an island is saved the moment it is said that this is everybody, with its points, and no card comes up out there", () => {
    flyTo("sea");
    const [cards, seen] = [record("celebration"), record("sea-event")];
    beside("beach");
    const points = computeXp(progress());
    const thatIsAll = () => seen.some((event) => event.type === "caught" && event.left === 0);
    fly(ace, () => {
      expect(progress().chapter.home).toEqual(thatIsAll() ? ["beach"] : []);
      return thatIsAll();
    });
    // Whoever leaves on that word has it already, a good second before their cloud joins the others.
    expect(seen.some((event) => event.type === "together")).toBe(false);
    expect(computeXp(progress())).toBe(points + 10);
    // And whoever stays gets nothing twice.
    fly(ace, () => sea().show?.kind === "joining");
    expect(progress().chapter.home).toEqual(["beach"]);
    expect(computeXp(progress())).toBe(points + 10);
    expect(game().celebrations).toEqual([]);
    expect(cards).toEqual([]);
  });

  it("and in any case once its cloud joins the others", () => {
    flyTo("sea");
    const seen = record("sea-event");
    beside("beach");
    fly(ace, () => seen.some((event) => event.type === "caught" && event.left === 0));
    // As if that had not saved it.
    useProgressStore.setState({ progress: INVITED });
    fly(ace, () => sea().show?.kind === "joining");
    expect(progress().chapter.home).toEqual(["beach"]);
  });

  it("what was won out there is on one card, once he has been set down on an island", () => {
    // Half of them are fetched: two stickers in one flight.
    flyTo("sea");
    const cards = record("celebration");
    for (const island of GUEST_WORLDS.slice(0, 9)) {
      beside(island);
      fly(ace, () => progress().chapter.home.includes(island) && sea().show === null);
    }
    expect(game().celebrations).toEqual([]);
    expect(game().takeOff("airfield")).toBe(true);
    expect(game().travel("airfield")).toBe(true);
    // Not under the veil.
    expect(cards).toEqual([]);
    game().setWorldReady(true);
    game().land();
    expect(cards).toHaveLength(1);
    expect(game().celebrations).toHaveLength(1);
    expect(game().celebrations[0].badges).toEqual(["cloud-waker", "parade-leader"]);
    game().dismissCelebration();
    // Told once and for all.
    flyTo("forest");
    expect(game().celebrations).toEqual([]);
  }, 40_000);

  it("he can leave at any moment, with all that was won, and is set down at the airfield", () => {
    const travelled = record("travel");
    flyTo("sea");
    beside("moon");
    fly(ace, () => progress().chapter.home.length === 1);
    flyTo("airfield");
    expect(travelled).toEqual([{ world: "airfield" }]);
    expect(game().chapter).toBeNull();
    expect(world()).toBe("airfield");
    expect(progress().chapter.home).toEqual(["moon"]);
    expect(runtime.player).toMatchObject({ x: AIRFIELD.spawn.x, z: AIRFIELD.spawn.z, grounded: true });
    expect(isInputBlocked({ ...game(), celebrations: [] })).toBe(false);
  });

  it("the way back is open even if the grown-ups' switch is off again", () => {
    begin({ done: createProgress(), open: true });
    flyTo("sea");
    useSettingsStore.setState({ openWorlds: false });
    flyTo("airfield");
    expect(game().chapter).toBeNull();
  });

  it("stands still while the game is paused, and flies by itself while a card is looked at", () => {
    flyTo("sea");
    game().pause();
    const held = game().chapter;
    game().tickSea((runtime.time += 1), NOTHING);
    expect(game().chapter).toBe(held);
    game().resume();
    game().openPanel("settings");
    const heading = sea().plane.yaw;
    for (let i = 0; i < FPS / 2; i++) game().tickSea((runtime.time += 1 / FPS), { ...NOTHING, steer: 1 });
    expect(sea().plane.yaw).toBeCloseTo(heading, 3);
    expect(sea().idle).toBeGreaterThan(0.4);
  });

  it("nobody has to touch anything: from the last island to the party by itself", () => {
    begin({ done: GUEST_WORLDS.slice(0, 17).reduce(bringHome, INVITED) });
    flyTo("sea");
    const chapters = record("chapter");
    beside("funfair");
    fly(idle, () => game().flight === "party", 6);
    expect(isEverybodyHome(progress())).toBe(true);
    expect(sea().phase).toBe("done");
    arrive();
    expect(chapters).toEqual([{ stage: "party", again: false }]);
    expect(party().stage).toBe("arrival");
    expect(party().taken).toBe(0);
    expect(runtime.player).toMatchObject({ x: PARTY_START.x, z: PARTY_START.z });
    expect(runtime.player.y).toBeCloseTo(PARTY_WORLD.groundHeight(PARTY_START.x, PARTY_START.z), 6);
  }, 40_000);

  it("he goes to the party even if he was just leaving as the great cloud opened, or the party could not begin at once", () => {
    begin({ done: HOME });
    flyTo("sea");
    useGameStore.setState({ chapter: { stage: "sea", sea: { ...sea(), phase: "done" } } });
    game().tickSea((runtime.time += 1 / FPS), NOTHING);
    expect(game().flight).toBe("party");
    // The balloon comes down again without having gone anywhere: he is not left in an empty sky.
    game().land();
    game().tickSea((runtime.time += 1 / FPS), NOTHING);
    expect(game().flight).toBe("party");
    // One who is on his way home already is not called back.
    game().land();
    expect(game().takeOff("airfield")).toBe(true);
    game().tickSea((runtime.time += 1 / FPS), NOTHING);
    expect(game().flight).toBe("airfield");
  });

  it("flown again, it changes nothing that is saved and gives nothing twice", () => {
    begin({ done: takePhotograph(HOME) });
    flyTo("sea");
    const before = progress();
    beside("reef");
    fly(ace, () => sea().islands.reef.stage === "following");
    expect(progress()).toBe(before);
    flyTo("airfield");
    expect(game().celebrations).toEqual([]);
  });
});

describe("at the party", () => {
  beforeEach(() => {
    begin({ done: HOME });
    flyTo("party");
  });

  it("the ticket leads straight there, he sees all of it from afar, and then Milo runs about as he likes", () => {
    expect(game().chapter?.stage).toBe("party");
    const seen = record("party-event");
    celebrate(PARTY.arrives.least - 0.2);
    expect(party().stage).toBe("arrival");
    expect(isInputBlocked(game())).toBe(true);
    expect(actionNow(game())).toBeNull();
    celebrate(0.4);
    expect(party().stage).toBe("party");
    expect(isInputBlocked(game())).toBe(false);
    celebrate(EVERYBODY_HERE - MAY_GO);
    expect(seen.filter((event) => event.type === "comes")).toHaveLength(18);
    expect(party().now).toBe(runtime.time);
  });

  it("begins as the veil lifts, however long it took to get it ready, so that he does see all of it", () => {
    begin({ done: HOME });
    const seen = record("party-event");
    expect(game().takeOff("party")).toBe(true);
    expect(game().travel("party")).toBe(true);
    game().setWorldReady(true);
    celebrate(PARTY.arrives.most + 3, { hands: false });
    expect(seen).toEqual([]);
    expect(party().stage).toBe("arrival");
    game().land();
    expect(party()).toEqual(newParty(runtime.time, false));
    celebrate(PARTY.arrives.least - 0.2);
    expect(party().stage).toBe("arrival");
    celebrate(0.4);
    expect(party().stage).toBe("party");
  });

  it("goes on where it was if the balloon comes down again without having gone anywhere, and until the veil is closed", () => {
    begin({ done: HOME, open: true });
    flyTo("party");
    celebrate(EVERYBODY_HERE);
    expect(game().takeOff("castle")).toBe(true);
    celebrate(0.5);
    expect(party().now).toBe(runtime.time);
    // The grown-ups' switch is turned off just then.
    useSettingsStore.setState({ openWorlds: false });
    expect(game().travel("castle")).toBe(false);
    const goesOn = party();
    game().land();
    expect(game().flight).toBeNull();
    expect(party()).toBe(goesOn);
  });

  it("he is seen to hop into the balloon there as on any island; to come here by it is a flight behind the veil, for the party has an arrival of its own", () => {
    begin({ done: HOME });
    expect(game().takeOff("party")).toBe(true);
    game().travel("party");
    game().bringDown();
    expect(game().aloft).toBeNull();
    game().setWorldReady(true);
    game().arrive();
    expect([game().flight, game().aloft]).toEqual([null, null]);
    celebrate(EVERYBODY_HERE);
    const { balloon } = PARTY_WORLD;
    const beside = { x: balloon.x - 2, y: balloon.y, z: balloon.z, yaw: 0 };
    Object.assign(runtime.player, beside);
    game().setNearBalloon(true);
    expect(game().takeOff("airfield")).toBe(true);
    expect(game().aloft).toEqual({ way: "up", place: beside, seen: true, hurried: false });
  });

  it("a card that is still waiting keeps nobody from talking with a friend: what the button offers, it does", () => {
    begin({ done: GUEST_WORLDS.slice(0, 17).reduce(bringHome, INVITED) });
    flyTo("sea");
    beside("funfair");
    fly(ace, () => isEverybodyHome(progress()));
    game().quitToMenu();
    game().setWorldReady(true);
    // From the title screen straight to the party, while the families are still coming.
    flyTo("party");
    celebrate(MAY_GO);
    expect(game().celebrations).toHaveLength(1);
    expect(celebrationUp(game())).toBe(false);
    game().setNearbyNpc("quinn");
    expect(actionNow(game())).toBe("talk");
    game().interact();
    expect(game().dialog).not.toBeNull();
  });

  it("waits while the game is paused", () => {
    celebrate(1);
    game().pause();
    const held = game().chapter;
    celebrate(1);
    expect(game().chapter).toBe(held);
    game().resume();
    celebrate(1);
    expect(party().now).toBe(runtime.time);
  });

  it("a card for what was won comes up once everybody has hopped off", () => {
    begin({ done: { ...HOME, chapter: { ...HOME.chapter, home: GUEST_WORLDS.slice(0, 17) } } });
    flyTo("sea");
    beside("funfair");
    fly(ace, () => game().flight === "party", 6);
    arrive();
    expect(game().celebrations).toEqual([]);
    celebrate(EVERYBODY_HERE - 0.5);
    expect(game().celebrations).toEqual([]);
    celebrate(1);
    expect(game().celebrations).toHaveLength(1);
    expect(game().celebrations[0].badges).toEqual(["everybodys-hero"]);
    // Whoever looks at a card is not away from the pads.
    celebrate(PARTY.itself + 5, { hands: false });
    expect(party().stage).toBe("party");
    game().dismissCelebration();
    celebrate(PARTY.itself + 1, { hands: false });
    expect(party().stage).toBe("gathering");
  }, 40_000);

  it("his hops are the crowd's, but not while he listens to somebody or looks at a card", () => {
    celebrate(0.5, { hopped: true }, () => party().hops.length > 0);
    expect(party().hops).toHaveLength(1);
    celebrate(6);
    expect(party().hops).toHaveLength(0);
    game().openPanel("goals");
    celebrate(0.5, { hopped: true });
    expect(party().hops).toHaveLength(0);
  });

  /** Asks Quinn for the photograph, as a child does. */
  function askQuinn(): void {
    game().setNearbyNpc("quinn");
    expect(actionNow(game())).toBe("talk");
    game().interact();
    expect(game().dialog?.script.speaker).toBe("quinn");
    expect(game().dialog?.script.action).toEqual({ type: "photograph" });
    for (let i = 0; i < 6 && game().dialog; i++) game().interact();
    expect(game().dialog).toBeNull();
    game().setNearbyNpc(null);
  }

  it("Quinn takes the photograph when she is asked: saved at the second click, looked at, and then back to the party", () => {
    celebrate(EVERYBODY_HERE);
    const seen: PartyEvent[] = record("party-event");
    askQuinn();
    celebrate(0.1);
    expect(party().stage).toBe("gathering");
    // He is stood beside the camera, and may not go while it is taken.
    expect(runtime.teleport).toMatchObject({ x: expect.any(Number), y: expect.any(Number) });
    expect(isInputBlocked(game())).toBe(true);
    expect(actionNow(game())).toBeNull();
    celebrate(30, {}, () => party().stage === "missing");
    expect(progress().chapter.photo).toBe(false);
    // Now he may run, and has nothing else to do.
    expect(isInputBlocked(game())).toBe(false);
    game().setNearbyNpc("quinn");
    expect(actionNow(game())).toBeNull();
    game().interact();
    expect(game().dialog).toBeNull();
    game().setNearbyNpc(null);
    celebrate(10, { milo: { x: STAR.x, y: PARTY_START.y, z: STAR.z } }, () => party().stage === "second");
    expect(progress().chapter.photo).toBe(true);
    expect(seen.filter((event) => event.type === "click").map((event) => event.n)).toEqual([1, 2]);
    celebrate(20, {}, () => party().stage === "end");
    // The card with the picture stays until it is closed. The key that closes it does not pause the game as well.
    celebrate(120, { hands: false });
    expect(party().stage).toBe("end");
    expect(mayPause(game())).toBe(false);
    expect(isInputBlocked(game())).toBe(true);
    expect(game().celebrations).toEqual([]);
    runtime.teleport = null;
    game().closeAlbum();
    // He leaps back with all the others, and only then may he go.
    expect(party().stage).toBe("leaps");
    expect(mayPause(game())).toBe(true);
    expect(isInputBlocked(game())).toBe(true);
    expect(runtime.teleport).toBeNull();
    celebrate(4, {}, () => party().stage === "back");
    expect(isInputBlocked(game())).toBe(false);
    // With his face to the great cloud: so the camera is behind him in the south, and not in the cloud.
    expect(PARTY_START.yaw).toBe(Math.PI);
    expect(runtime.teleport).toMatchObject(PARTY_START);
    celebrate(PARTY.back + 0.2);
    expect(party().stage).toBe("party");
    expect(game().celebrations).toHaveLength(1);
    expect(game().celebrations[0].badges).toEqual(["wonder-family"]);
  });

  it("closing the album does nothing at any other time", () => {
    const before = game().chapter;
    runtime.teleport = null;
    game().closeAlbum();
    expect(game().chapter).toBe(before);
    expect(runtime.teleport).toBeNull();
    flyTo("airfield");
    game().closeAlbum();
    expect(game().chapter).toBeNull();
  });

  it("Amelia flies the big rescue with him once more after the photograph, and the balloon goes to every island", () => {
    begin({ done: takePhotograph(HOME) });
    flyTo("party");
    celebrate(MAY_GO);
    game().setNearbyNpc("amelia");
    game().interact();
    expect(game().dialog?.script.action).toEqual({ type: "fly", to: "sea" });
    for (let i = 0; i < 6 && game().dialog; i++) game().interact();
    expect(game().flight).toBe("sea");
    const chapters = record("chapter");
    arrive();
    expect(chapters).toEqual([{ stage: "sea", again: true }]);
    expect(sea()).toEqual(newSea([], runtime.time));
    flyTo("party");
    expect(chapters[1]).toEqual({ stage: "party", again: true });
    flyTo("forest");
    expect(world()).toBe("forest");
    expect(game().chapter).toBeNull();
  });

  it("nobody's game begins at the party", () => {
    celebrate(MAY_GO);
    for (const { id } of PARTY_WORLD.npcs) {
      game().setNearbyNpc(id);
      game().interact();
      expect(game().dialog, id).not.toBeNull();
      expect(["fly", "photograph", undefined], id).toContain(game().dialog?.script.action?.type);
      useGameStore.setState({ dialog: null });
    }
  });

  it("the photograph can be taken again on another day", () => {
    begin({ done: takePhotograph(HOME) });
    flyTo("party");
    expect(party().taken).toBe(1);
    celebrate(PARTY.itself + 20, { hands: false });
    expect(party().stage).toBe("party");
    askQuinn();
    celebrate(0.1);
    expect(party().stage).toBe("gathering");
  });
});

describe("whenever he stops", () => {
  const solid = () => {
    const here = getWorld(world());
    return Math.abs(runtime.player.y - here.supportHeight(runtime.player.x, runtime.player.z)) < 0.05 && here.supportHeight(runtime.player.x, runtime.player.z) > 0;
  };
  /** Moments of the chapter, each as a child may stop in it. */
  const MOMENTS: Record<string, () => void> = {
    "just after setting out": () => flyTo("sea"),
    "still up in the balloon": () => {
      game().takeOff("sea");
      game().travel("sea");
    },
    "with an island half done": () => {
      flyTo("sea");
      beside("jungle");
      fly(ace, () => sea().islands.jungle.popped.filter((at) => at !== null).length === 2);
    },
    "as a cloud wakes": () => {
      flyTo("sea");
      beside("jungle");
      fly(ace, () => sea().show?.kind === "waking");
    },
    "as everybody is together": () => {
      flyTo("sea");
      beside("jungle");
      fly(ace, () => sea().show?.kind === "joining");
    },
    "with the great cloud opening": () => {
      begin({ done: HOME });
      flyTo("sea");
      useGameStore.setState({ chapter: { stage: "sea", sea: { ...sea(), phase: "opening", since: runtime.time } } });
    },
    "at the party": () => {
      begin({ done: HOME });
      flyTo("party");
      celebrate(3);
    },
    ...Object.fromEntries(
      (["gathering", "first", "missing", "fetched", "smile", "second", "end"] as const).map((stage) => [
        `with the photograph at "${stage}"`,
        () => {
          begin({ done: HOME });
          flyTo("party");
          celebrate(EVERYBODY_HERE);
          useGameStore.setState({ chapter: { stage: "party", party: { ...party(), asked: true } } });
          celebrate(90, { hands: false }, () => party().stage === stage);
          expect(party().stage).toBe(stage);
        },
      ]),
    ),
  };

  /** As the scene leaves him: up in his plane, or somewhere on the great cloud, with the camera beside him. */
  function drawn(): void {
    const { chapter } = game();
    const { x, y, z } = chapter?.stage === "sea" ? chapter.sea.plane : { x: 0, y: 9, z: -18 };
    Object.assign(runtime.player, { x, y: y + 1, z });
    runtime.carry = { x, y, z, yaw: 0 } as typeof runtime.carry;
    runtime.shot = { x, y: y + 4, z: z - 9, lookX: x, lookY: y, lookZ: z };
  }

  for (const [moment, go] of Object.entries(MOMENTS)) {
    it(`${moment}: the menu, the way home, the page closed, everything begun anew`, () => {
      go();
      drawn();
      const won = progress();
      // The menu shows the airfield, which has to be got ready again.
      game().quitToMenu();
      expect(game()).toMatchObject({ phase: "menu", chapter: null, kept: [], flight: null, worldReady: false, dialog: null, panel: null });
      expect([runtime.carry, runtime.shot]).toEqual([null, null]);
      expect(world()).toBe("airfield");
      expect(progress()).toBe(won);
      expect(solid()).toBe(true);
      game().setWorldReady(true);
      game().play();
      expect(isInputBlocked({ ...game(), celebrations: [] })).toBe(false);

      begin();
      go();
      drawn();
      // The balloon, wherever it was going.
      game().land();
      flyTo("airfield");
      expect(game().chapter).toBeNull();
      expect(progress()).toEqual(won);
      expect(solid()).toBe(true);

      begin();
      go();
      drawn();
      expect(sanitizeProgress(JSON.parse(JSON.stringify(progress())))).toEqual(won);

      game().resetProgress();
      expect(game()).toMatchObject({ chapter: null, kept: [], flight: null, worldReady: false, celebrations: [] });
      expect(world()).toBe("forest");
      expect(progress()).toEqual(createProgress());
      expect(solid()).toBe(true);
      // Nothing won before comes up later.
      game().setWorldReady(true);
      flyToMenuAndBack();
      expect(game().celebrations).toEqual([]);
    });
  }
  function flyToMenuAndBack(): void {
    game().quitToMenu();
    game().play();
  }

  it("from the title screen its ticket starts the game at once: the chapter has no title screen", () => {
    for (const [to, done] of [["sea", INVITED], ["party", HOME]] as const) {
      begin({ at: "forest", done });
      game().quitToMenu();
      expect(game().phase).toBe("menu");
      expect(game().takeOff(to)).toBe(true);
      expect(game().phase, to).toBe("playing");
      arrive();
      expect(game()).toMatchObject({ phase: "playing", chapter: { stage: to }, flight: null });
      // To another island he flies behind the menu, as ever.
      game().quitToMenu();
      game().setWorldReady(true);
      expect(game().takeOff("forest")).toBe(true);
      expect(game().phase).toBe("menu");
    }
    // What is closed starts nothing.
    begin({ at: "forest", done: createProgress() });
    game().quitToMenu();
    expect(game().takeOff("sea")).toBe(false);
    expect(game().phase).toBe("menu");
  });

  it("a card that was still waiting when he set out is not over the sea: it comes up when he is back, with its fanfare", () => {
    flyTo("sea");
    beside("jungle");
    fly(ace, () => progress().chapter.home.length === 1);
    game().quitToMenu();
    game().setWorldReady(true);
    const cards = record("celebration");
    // From the menu straight out again, by the ticket on the balloon's card.
    flyTo("sea");
    expect(game().celebrations).toHaveLength(1);
    expect(celebrationUp(game())).toBe(false);
    fly(idle, () => sea().now > 2);
    expect(cards).toEqual([]);
    flyTo("airfield");
    expect(celebrationUp(game())).toBe(true);
    expect(cards).toHaveLength(1);
  });

  it("the menu does not build the world anew when there was no chapter", () => {
    game().quitToMenu();
    expect(game().worldReady).toBe(true);
  });

  it("what was won before the menu is told when he plays on, once", () => {
    flyTo("sea");
    beside("jungle");
    fly(ace, () => progress().chapter.home.length === 1);
    const cards = record("celebration");
    game().quitToMenu();
    expect(cards).toEqual([]);
    game().setWorldReady(true);
    // Not on the title screen either, where he may first fly to another island.
    flyTo("forest");
    expect(game().phase).toBe("menu");
    expect(cards).toEqual([]);
    game().play();
    expect(cards).toHaveLength(1);
    expect(game().celebrations[0].badges).toEqual(["cloud-waker"]);
  });
});

describe("the news that there is a last chapter", () => {
  /** Suki's gliders are all with him, and he goes to her. */
  function gliders(open: boolean): void {
    const { littleOnes } = AIRFIELD.mission;
    begin({ done: createProgress(), open });
    useProgressStore.setState(({ progress: all }) => ({ progress: { ...all, airfield: { ...all.airfield, mission: "active", found: littleOnes.map((little) => little.id) } } }));
    game().setNearbyNpc("suki");
    game().interact();
    for (let i = 0; i < 6 && game().dialog; i++) game().interact();
    expect(progress().airfield.mission).toBe("complete");
  }

  it("comes on a card when the gliders are home, and Suki asks him at once", () => {
    gliders(false);
    expect(game().celebrations.at(-1)?.kind).toBe("chapter-open");
    while (game().celebrations.length > 0) game().dismissCelebration();
    game().interact();
    expect(game().dialog?.script.action).toEqual({ type: "fly", to: "sea" });
    for (let i = 0; i < 6 && game().dialog; i++) game().interact();
    expect(game().flight).toBe("sea");
  });

  it("is no news where a grown-up has opened everything", () => {
    gliders(true);
    expect(game().celebrations.every((card) => card.kind !== "chapter-open")).toBe(true);
  });

  it("nothing of it goes on anywhere else", () => {
    const heard = [record("sea-event"), record("party-event")];
    game().tickSea((runtime.time += 1), NOTHING);
    game().tickParty((runtime.time += 1), AT_PARTY);
    expect(heard).toEqual([[], []]);
    expect(game().chapter).toBeNull();
  });
});

/** Friendship Field in the store: how Milo gets there and away, that everybody follows him there and opens the flowers, what is saved and when, and that nothing goes wrong whenever he stops. */
import { beforeEach, describe, expect, it } from "vitest";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { TOGETHER, type FieldState } from "@/game/chapter/field";
import { FIELD, FIELD_START, FIELD_WORLD, OBSTACLES } from "@/game/chapter/fieldPlaces";
import { FLIERS, WALKERS } from "@/game/chapter/formations";
import { openIn } from "@/game/chapter/flowers";
import { PLAYER } from "@/game/config/player";
import { bringHome, createProgress, finishPicture, followMilo, keepFlowers, takePhotograph, type Progress } from "@/game/logic/progression";
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { invitedProgress } from "@/test/invited";
import { gameEvents, type GameEventMap } from "./events";
import { actionNow, celebrationUp, isInputBlocked, mayPause, notesWait, useGameStore } from "./gameStore";
import { useProgressStore } from "./progressStore";
import { placeAtSpawn, runtime } from "./runtime";
import { DEFAULT_SETTINGS, sanitizeProgress } from "./save";
import { useSettingsStore } from "./settingsStore";

const game = () => useGameStore.getState();
const progress = () => useProgressStore.getState().progress;
const world = () => useProgressStore.getState().world;
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const HOME = GUEST_WORLDS.reduce(bringHome, invitedProgress());
const DONE = takePhotograph(HOME);
const FPS = 30;

function record<K extends keyof GameEventMap>(type: K): GameEventMap[K][] {
  const seen: GameEventMap[K][] = [];
  gameEvents.on(type, (payload) => seen.push(payload));
  return seen;
}
function begin({ at = "airfield", done = DONE, open = false }: { at?: WorldId; done?: Progress; open?: boolean } = {}): void {
  useSettingsStore.setState({ ...DEFAULT_SETTINGS, openWorlds: open });
  useProgressStore.setState({ progress: done, world: at });
  useGameStore.setState(useGameStore.getInitialState(), true);
  game().setWorldReady(true);
  game().play();
}
function arrive(): void {
  expect(game().travel(game().flight!)).toBe(true);
  expect(game().worldReady).toBe(false);
  game().setWorldReady(true);
  game().land();
}
function flyTo(to: WorldId | "sea" | "party" | "field"): void {
  expect(game().takeOff(to), `takes off for ${to}`).toBe(true);
  arrive();
}
const field = (): FieldState => {
  const { chapter } = game();
  if (chapter?.stage !== "field") throw new Error("He is not in the field");
  return chapter.field;
};
const there = () => {
  if (!runtime.field) throw new Error("There is nobody in the field");
  return runtime.field;
};

interface Does {
  /** Which way he runs, 0 along +z; he stands if nothing is said. */
  way?: number;
  hop?: boolean;
  ready?: (world: WorldId) => boolean;
}
/** Goes on for so long as the scene moves the store on each frame, until something is so. Milo runs, unless he is held. */
function play(seconds: number, does: Does | ((spent: number) => Does) = {}, until: () => boolean = () => false): void {
  const { player, view } = runtime;
  for (let i = 0; i < seconds * FPS && !until(); i++) {
    const { way, hop = false, ready = () => true } = typeof does === "function" ? does(i / FPS) : does;
    runtime.time += 1 / FPS;
    if (way !== undefined && !isInputBlocked(game())) {
      const [x, z] = [player.x + (Math.sin(way) * PLAYER.runSpeed) / FPS, player.z + (Math.cos(way) * PLAYER.runSpeed) / FPS];
      if (Math.hypot(x, z) < FIELD.roam) Object.assign(player, { x, z, y: FIELD_WORLD.groundHeight(x, z), yaw: way });
      Object.assign(view, { x: player.x, y: player.y, z: player.z });
    }
    game().tickField(runtime.time, { milo: { ...view, yaw: player.yaw }, hands: way !== undefined || hop, hopped: hop, ready });
  }
}
/** Everybody has come, and has caught up with him. */
const gather = () => play(TOGETHER.arrives.most + 14);
/** A child who runs up and down the field and wants to see all of it. */
function mows(): (spent: number) => Does {
  const lanes = [-62, -48, -34, -20, 0, 20, 34, 48, 62].flatMap((x, i) => {
    const far = Math.sqrt(76 * 76 - x * x) - 6;
    return i % 2 ? [{ x, z: far }, { x, z: -far }] : [{ x, z: -far }, { x, z: far }];
  });
  let next = 0;
  return () => {
    const { x, z } = runtime.player;
    if (next < lanes.length && flat(lanes[next], { x, z }) < 3) next++;
    if (next >= lanes.length) next = 0;
    let [dx, dz] = [lanes[next].x - x, lanes[next].z - z];
    // Round the balloon.
    for (const thing of OBSTACLES) {
      const [bx, bz] = [x - thing.x, z - thing.z];
      const near = Math.hypot(bx, bz) - thing.radius;
      if (near < 2) [dx, dz] = [dx / Math.hypot(dx, dz) + bx / Math.hypot(bx, bz) + bz / Math.hypot(bx, bz), dz / Math.hypot(dx, dz) + bz / Math.hypot(bx, bz) - bx / Math.hypot(bx, bz)];
    }
    return { way: Math.atan2(dx, dz) };
  };
}

beforeEach(() => {
  gameEvents.clear();
  runtime.time = 100;
  begin();
});

describe("getting to Friendship Field", () => {
  it("is not possible before the big photograph, but with a grown-up's switch", () => {
    begin({ done: HOME });
    expect(game().takeOff("field")).toBe(false);
    expect(game().travel("field")).toBe(false);
    expect(game().chapter).toBeNull();
    expect(runtime.field).toBeNull();
    begin({ done: createProgress(), at: "forest", open: true });
    flyTo("field");
    expect(field().stage).toBe("arrival");
  });

  it("he stands in the middle of the wide field, looking the way the camera does, and nobody is there yet", () => {
    const chapters = record("chapter");
    const travelled = record("travel");
    begin({ at: "castle" });
    flyTo("field");
    expect(world()).toBe("airfield");
    expect(chapters).toEqual([{ stage: "field", again: false }]);
    expect(travelled).toEqual([]);
    expect(runtime.player).toMatchObject({ x: FIELD_START.x, z: FIELD_START.z, yaw: FIELD_START.yaw, grounded: true });
    expect(runtime.camera).toMatchObject({ yaw: FIELD_START.yaw, pitch: FIELD_WORLD.cameraPitch });
    expect(there().crowd.figures.filter((one) => one.here)).toHaveLength(0);
    expect(there().meadow.share).toBe(0);
    expect(isInputBlocked(game())).toBe(false);
  });

  it("keeps everybody and all its flowers as Milo is stood at its start once more, when the picture of it comes up", () => {
    flyTo("field");
    const { crowd, meadow } = there();
    placeAtSpawn(FIELD_WORLD);
    expect(there().crowd).toBe(crowd);
    expect(there().meadow).toBe(meadow);
    gather();
    placeAtSpawn(FIELD_WORLD);
    expect(there().crowd.figures.filter((one) => one.here).length).toBeGreaterThan(200);
  });

  it("begins as the veil lifts, however long it was got ready, and goes on until the next veil has closed", () => {
    game().takeOff("field");
    game().travel("field");
    runtime.time += 9;
    play(1);
    expect(field().now).toBe(100);
    game().setWorldReady(true);
    runtime.time += 1;
    game().land();
    expect(field().since).toBe(runtime.time);
    gather();
    const events = record("field-event");
    game().takeOff("forest");
    play(1, { way: 1 });
    // The balloon has him, but round him they still go on.
    expect(field().now).toBeCloseTo(runtime.time, 5);
    expect(events.filter((event) => event.type !== "hello")).toEqual([]);
    game().travel("forest");
    expect(game().chapter).toBeNull();
    expect(runtime.field).toBeNull();
  });

  it("Suki takes him there after the photograph, from the airfield and from the party, and from the field the balloon goes everywhere", () => {
    for (const from of ["airfield", "party"] as const) {
      begin();
      if (from === "party") {
        flyTo("party");
        for (let i = 0; i < 90; i++) game().tickParty((runtime.time += 1 / FPS), { milo: { ...runtime.view }, hands: true, hopped: false, ready: () => true });
      }
      game().setNearbyNpc("suki");
      game().interact();
      expect(game().dialog?.script.action, from).toEqual({ type: "fly", to: "field" });
      for (let i = 0; i < 6 && game().dialog; i++) game().interact();
      expect(game().flight, from).toBe("field");
      arrive();
      expect(field().stage).toBe("arrival");
      gather();
    }
    flyTo("party");
    flyTo("field");
    flyTo("sea");
    flyTo("field");
    flyTo("airfield");
    expect(game().chapter).toBeNull();
    expect(runtime.field).toBeNull();
  });

  it("he is seen to hop into the balloon there as on any island; to come here by it is a flight behind the veil, for the field has an arrival of its own", () => {
    expect(game().takeOff("field")).toBe(true);
    game().travel("field");
    game().bringDown();
    expect(game().aloft).toBeNull();
    game().setWorldReady(true);
    game().arrive();
    expect([game().flight, game().aloft]).toEqual([null, null]);
    gather();
    const { balloon } = FIELD_WORLD;
    const beside = { x: balloon.x - 2, y: balloon.y, z: balloon.z, yaw: 0 };
    Object.assign(runtime.player, beside);
    game().setNearBalloon(true);
    expect(game().takeOff("airfield")).toBe(true);
    expect(game().aloft).toEqual({ way: "up", place: beside, seen: true, hurried: false });
  });

  it("from the title screen its ticket starts the game at once", () => {
    game().quitToMenu();
    expect(game().takeOff("field")).toBe(true);
    expect(game().phase).toBe("playing");
    arrive();
    expect(field().stage).toBe("arrival");
  });
});

describe("in the field", () => {
  beforeEach(() => flyTo("field"));

  it("everybody comes, and then runs with him wherever he goes, as one crowd", () => {
    const events = record("field-event");
    gather();
    expect(events.filter((event) => event.type === "comes")).toHaveLength(19);
    expect(events.filter((event) => event.type === "all-here")).toHaveLength(1);
    const { crowd } = there();
    expect(crowd.figures.filter((one) => one.here)).toHaveLength(WALKERS.length + FLIERS.length);
    for (const way of [2.5, -1, 0.4]) {
      play(7, { way });
      expect(Math.max(...crowd.figures.map((one) => flat(one, runtime.view)))).toBeLessThan(24);
    }
    expect(crowd.figures.every((one) => one.speed > 3)).toBe(true);
  });

  it.each([8, 5, 3, 2])("they keep up with him on a phone that draws only %i pictures a second: he goes further in one of them than the game's clock does", (fps) => {
    gather();
    const { player, view } = runtime;
    // The clock goes on by a tenth of a second in a picture at the most; Milo is moved by the physics, which make up for what has been missed.
    for (let i = 0; i < 9 * fps; i++) {
      runtime.time += Math.min(1 / fps, 0.1);
      const x = player.x + PLAYER.runSpeed / fps;
      Object.assign(player, { x, y: FIELD_WORLD.groundHeight(x, player.z), yaw: Math.PI / 2 });
      Object.assign(view, { x, y: player.y, z: player.z });
      game().tickField(runtime.time, { milo: { ...view, yaw: player.yaw }, hands: true, hopped: false, passed: 1 / fps, ready: () => true });
    }
    expect(player.x).toBeGreaterThan(50);
    const far = there().crowd.figures.map((one) => flat(one, view)).sort((a, b) => a - b);
    expect(far[Math.floor(far.length / 2)]).toBeLessThan(12);
    expect(far.at(-1)).toBeLessThan(24);
    expect(far[0]).toBeGreaterThan(0.7);
  });

  it("they bring paths of flowers with them from all sides, and leave the field to him: it is green until he runs", () => {
    gather();
    const paths = there().meadow.share;
    expect(paths).toBeGreaterThan(0.06);
    expect(paths).toBeLessThan(0.25);
    // Nothing more opens as long as he stands there.
    play(8);
    expect(there().meadow.share).toBeLessThan(paths + 0.01);
    play(12, { way: 2.5 });
    expect(there().meadow.share).toBeGreaterThan(paths + 0.05);
  });

  it("he is told first that flowers open wherever they run, and only then that they are going to be a picture", () => {
    begin({ done: followMilo(DONE) });
    flyTo("field");
    const told: { n: number; at: number; share: number }[] = [];
    gameEvents.on("field-event", (event) => {
      if (event.type === "flowers") told.push({ n: event.n, at: runtime.time, share: there().meadow.share });
    });
    gather();
    play(240, mows(), () => field().painted !== null);
    expect(told.map(({ n }) => n)).toEqual([1, 2]);
    expect(told[1].at - told[0].at).toBeGreaterThan(15);
    expect(told[1].share).toBeLessThan(TOGETHER.enough - 0.1);
  });

  it("flowers open wherever they run, many more than under his own feet", () => {
    /** So much of the field opens as he runs on, far from where they all came together. */
    const opens = (ready: () => boolean): number => {
      begin();
      flyTo("field");
      play(TOGETHER.arrives.most + 14, { ready });
      play(5.5, { way: 2, ready });
      const before = there().meadow.share;
      play(5, { way: 2, ready });
      return there().meadow.share - before;
    };
    const alone = opens(() => false);
    expect(alone).toBeGreaterThan(0);
    expect(opens(() => true)).toBeGreaterThan(4 * alone);
    // They are open after a moment, not at once: once everybody has caught up with him all of them are.
    expect(there().meadow.bloom.some((share) => share > 0 && share < 255)).toBe(true);
    play(12);
    expect(there().meadow.bloom.every((share) => share === 0 || share === 255)).toBe(true);
  });

  it("they answer his calls as he stands there, with the top of a shape where the camera looks", () => {
    gather();
    const events = record("field-event");
    runtime.camera.yaw = 1.2;
    game().callEverybody("shape");
    expect(field().call).toMatchObject({ kind: "shape", shape: "heart", yaw: 1.2 });
    play(3);
    game().callEverybody("hooray");
    play(3);
    game().callEverybody("line");
    play(1);
    game().callEverybody("line");
    game().tapFriend("bruno");
    play(1);
    expect(events.flatMap((event) => (event.type === "calls" ? [event.call] : []))).toEqual(["heart", "hooray", "line", "together"]);
    expect(events).toContainEqual({ type: "hello", who: "bruno" });
    expect(there().crowd.at("bruno")!.hop).toBeGreaterThanOrEqual(0);
  });

  it("but not while he reads, looks at the balloon's card or at a sticker, while the game is paused, or up in the balloon", () => {
    gather();
    const events = record("field-event");
    const press = () => {
      game().callEverybody("hug");
      game().tapFriend("bruno");
      game().lookFromAbove();
      game().sowAgain();
    };
    game().openPanel("worlds");
    press();
    game().closePanel();
    game().pause();
    press();
    const before = field();
    runtime.time += 5;
    play(1);
    expect(field()).toBe(before);
    game().resume();
    game().takeOff("forest");
    press();
    expect(events).toEqual([]);
    expect(field().call).toBeNull();
  });

  it("nobody dozes off while a card is up, and whoever comes back from a pause finds them as they were", () => {
    gather();
    game().openPanel("worlds");
    play(TOGETHER.naps + 5);
    expect(field().dozes).toBeNull();
    game().closePanel();
    play(TOGETHER.naps + 5);
    expect(field().dozes).not.toBeNull();
    expect(there().crowd.figures.some((one) => one.asleep > 0.5)).toBe(true);
  });

  it("the balloon is the only thing the button is for, and nothing while the camera is up", () => {
    gather();
    useGameStore.setState({ nearBalloon: true });
    expect(actionNow(game())).toBe("balloon");
    game().lookFromAbove();
    expect(field().stage).toBe("rises");
    expect(isInputBlocked(game())).toBe(true);
    expect(actionNow(game())).toBeNull();
    expect(mayPause(game())).toBe(true);
    play(TOGETHER.rises + TOGETHER.looks.most + TOGETHER.lands + 1);
    expect(isInputBlocked(game())).toBe(false);
    expect(actionNow(game())).toBe("balloon");
  });
});

describe("what is kept", () => {
  it("a sticker once everybody has run after him, on a card as soon as he stands", () => {
    flyTo("field");
    gather();
    const cards = record("celebration");
    play(12, (t) => ({ way: t < 6 ? 0 : Math.PI }));
    expect(progress().chapter.field.followed).toBe(true);
    // Nobody is stopped in the middle of it.
    expect(celebrationUp(game())).toBe(false);
    expect(notesWait(game())).toBe(false);
    expect(cards).toEqual([]);
    play(2);
    expect(cards).toHaveLength(1);
    expect(celebrationUp(game())).toBe(true);
    expect(game().celebrations.map((card) => card.badges)).toEqual([["follow-me"]]);
    // He reads it, and they wait.
    expect(isInputBlocked(game())).toBe(true);
    game().dismissCelebration();
    expect(isInputBlocked(game())).toBe(false);
    play(12, (t) => ({ way: t < 6 ? 0 : Math.PI }));
    play(3);
    expect(game().celebrations).toHaveLength(0);
  });

  it("the flowers every few seconds, and those of the last moment as he leaves, however he does", () => {
    flyTo("field");
    gather();
    play(8, { way: 2 });
    const kept = openIn(progress().chapter.field.open);
    expect(kept).toBeGreaterThan(0.6 * there().meadow.share);
    for (const leaves of [() => game().quitToMenu(), () => flyTo("airfield"), () => flyTo("party"), () => flyTo("sea")]) {
      begin();
      flyTo("field");
      gather();
      play(3.3, { way: 1 });
      const share = there().meadow.share;
      expect(share).toBeGreaterThan(0.02);
      leaves();
      expect(openIn(progress().chapter.field.open)).toBe(share);
      expect(runtime.field).toBeNull();
      // And there they are again when he comes back, in full flower.
      game().setWorldReady(true);
      if (game().phase === "menu") game().play();
      flyTo("field");
      expect(there().meadow.share).toBe(share);
      expect(there().meadow.bloom.filter((far) => far === 255).length).toBeGreaterThan(50);
    }
  });

  it("they are written down now and then, and not in every picture", () => {
    flyTo("field");
    gather();
    const written = new Set<string>();
    const seen = new Set<number>();
    play(20, () => {
      written.add(progress().chapter.field.open);
      seen.add(there().meadow.share);
      return { way: 2 + runtime.time / 20 };
    });
    expect(seen.size).toBeGreaterThan(100);
    expect(written.size).toBeGreaterThan(2);
    expect(written.size).toBeLessThan(7);
  });

  it("nothing is written down as long as nothing changes", () => {
    flyTo("field");
    gather();
    play(8, { way: 2 });
    play(12);
    const before = progress();
    play(20);
    expect(progress()).toBe(before);
  });

  it("a picture is finished within a few minutes, kept as it opens, and the next one begins with buds when he likes", () => {
    begin({ done: followMilo(DONE) });
    flyTo("field");
    const events = record("field-event");
    const child = mows();
    const start = runtime.time;
    play(360, child, () => field().painted !== null);
    const minutes = (runtime.time - start) / 60;
    expect(minutes).toBeGreaterThan(1);
    expect(minutes).toBeLessThan(4);
    // Kept at once, though the camera is only just going up.
    expect(progress().chapter.field).toEqual({ followed: true, pictures: 1, open: "" });
    expect(field().stage).toBe("rises");
    expect(celebrationUp(game())).toBe(false);
    play(TOGETHER.rises + 2.5);
    // By now every single flower is open.
    expect(there().meadow.share).toBe(1);
    expect(field().stage).toBe("looks");
    play(TOGETHER.looks.most + TOGETHER.lands);
    expect(celebrationUp(game())).toBe(true);
    expect(game().celebrations.map((card) => card.badges)).toEqual([["flower-painter"]]);
    game().dismissCelebration();
    // He may stay in it for as long as he likes, and nothing is written over what is kept.
    play(8, child);
    expect(progress().chapter.field).toEqual({ followed: true, pictures: 1, open: "" });
    expect(there().meadow.share).toBe(1);
    const { meadow } = there();
    game().sowAgain();
    expect(there().meadow).not.toBe(meadow);
    expect(there().meadow.share).toBe(0);
    expect(field().picture).toBe(1);
    play(10, child);
    expect(progress().chapter.field.pictures).toBe(1);
    expect(openIn(progress().chapter.field.open)).toBeGreaterThan(0.02);
    expect(events.filter((event) => ["paints", "picture", "buds"].includes(event.type)).map((event) => event.type)).toEqual(["paints", "picture", "buds"]);
  });

  it("whoever leaves in a finished picture finds the next one with buds, and whoever comes with nearly all of one sees it open", () => {
    begin({ done: finishPicture(followMilo(DONE), 0) });
    flyTo("field");
    expect(field().picture).toBe(1);
    expect(there().meadow.share).toBe(0);
    const { meadow } = there();
    for (let x = -80; x < 80; x += 2) for (let z = -80; z < 65; z += 2) meadow.tread(x, z);
    expect(meadow.share).toBeGreaterThan(TOGETHER.enough);
    const kept = meadow.pack();
    begin({ done: keepFlowers(finishPicture(followMilo(DONE), 0), kept) });
    flyTo("field");
    play(TOGETHER.arrives.most + 1);
    expect(field().painted).not.toBeNull();
    expect(progress().chapter.field.pictures).toBe(2);
    game().quitToMenu();
    expect(progress().chapter.field).toMatchObject({ pictures: 2, open: "" });
  });
});

describe("whenever he stops", () => {
  const MOMENTS: Record<string, () => void> = {
    "still up in the balloon": () => {
      game().takeOff("field");
      game().travel("field");
    },
    "as he comes": () => {
      flyTo("field");
      play(1);
    },
    "with everybody running": () => {
      flyTo("field");
      gather();
      play(3, { way: 1 });
    },
    "in a heart": () => {
      flyTo("field");
      gather();
      game().callEverybody("shape");
      play(2);
    },
    "in a hug": () => {
      flyTo("field");
      gather();
      game().callEverybody("hug");
      play(1);
    },
    "in a line": () => {
      flyTo("field");
      gather();
      game().callEverybody("line");
      play(3, { way: 1 });
    },
    "with everybody asleep": () => {
      flyTo("field");
      gather();
      play(TOGETHER.naps + 5);
    },
    ...Object.fromEntries(
      ([["rises", 1], ["looks", TOGETHER.rises + 1], ["lands", TOGETHER.rises + TOGETHER.looks.most + 1]] as const).map(([stage, seconds]) => [
        `with the camera high up (${stage})`,
        () => {
          flyTo("field");
          gather();
          for (let x = -80; x < 80; x += 2) for (let z = -80; z < 70; z += 2) there().meadow.tread(x, z);
          play(seconds);
          expect(field().stage).toBe(stage);
        },
      ]),
    ),
  };

  for (const [moment, go] of Object.entries(MOMENTS)) {
    it(`${moment}: the menu, the way home, the page closed, everything begun anew`, () => {
      const solid = () => {
        const { x, y, z } = runtime.player;
        const here = getWorld(world());
        return Math.abs(y - here.supportHeight(x, z)) < 0.05 && here.supportHeight(x, z) > 0;
      };
      go();
      const pictures = progress().chapter.field.pictures;
      game().quitToMenu();
      expect(game()).toMatchObject({ phase: "menu", chapter: null, kept: [], flight: null, worldReady: false });
      expect([runtime.shot, runtime.field]).toEqual([null, null]);
      expect(world()).toBe("airfield");
      expect(solid()).toBe(true);
      expect(progress().chapter.field.pictures).toBe(pictures);
      game().setWorldReady(true);
      game().play();
      expect(isInputBlocked({ ...game(), celebrations: [] })).toBe(false);

      begin();
      go();
      game().land();
      flyTo("airfield");
      expect(game().chapter).toBeNull();
      expect(solid()).toBe(true);

      begin();
      go();
      expect(sanitizeProgress(JSON.parse(JSON.stringify(progress())))).toEqual(progress());

      game().resetProgress();
      expect(game()).toMatchObject({ chapter: null, kept: [], flight: null, worldReady: false, celebrations: [] });
      expect(progress()).toEqual(createProgress());
      expect(world()).toBe("forest");
      expect(runtime.field).toBeNull();
      expect(solid()).toBe(true);
      // Nothing of the field is written into the new game.
      game().tickField(runtime.time + 9, { milo: { ...runtime.view, yaw: 0 }, hands: false, hopped: false, ready: () => true });
      game().quitToMenu();
      expect(progress()).toEqual(createProgress());
    });
  }

  it("nothing of it goes on anywhere else", () => {
    const events = record("field-event");
    const before = game();
    game().tickField(runtime.time, { milo: { ...runtime.view, yaw: 0 }, hands: false, hopped: false, ready: () => true });
    game().callEverybody("hug");
    game().tapFriend("bruno");
    game().lookFromAbove();
    game().sowAgain();
    expect(game()).toBe(before);
    expect(events).toEqual([]);
  });
});

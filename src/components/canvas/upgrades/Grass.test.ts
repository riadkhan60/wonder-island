import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NO_UPGRADES, STRENGTHS, type Strengths } from "@/game/config/graphics";
import { runtime } from "@/game/state/runtime";
import type { WorldId } from "@/game/world/types";
import { PictureOnTheChip } from "@/test/chip";
import { LIES_LOW, TRIANGLES, bladeUniforms } from "./blades";
import { Grass } from "./Grass";
import type { Meadow } from "./meadow";
import { REACH } from "./meadow";
import { roomFor } from "./room";

const set = vi.hoisted(() => ({
  strengths: null as unknown as Strengths,
  world: "forest" as WorldId,
  frame: null as null | ((state: { gl: { domElement: EventTarget }; camera: THREE.Camera; scene: THREE.Scene }, delta: number) => void),
  cleanUps: [] as (() => void)[],
  game: { minigame: null as unknown, activity: null as unknown },
  waiting: [] as { all: () => void; stopped: boolean; upkeep: boolean }[],
  stands: 1,
  overs: 0,
  green: true,
  meadows: [] as unknown[],
  asked: 0,
  /** Whether programs take their time, and those that are being made. */
  slow: false,
  programs: [] as { what: unknown; show: () => void; wanted: boolean }[],
}));
const meadows = set.meadows as (Meadow & { gone: boolean; anew: number })[];

vi.mock("react", async (original) => ({
  ...(await original<object>()),
  useEffect: (run: () => (() => void) | void) => {
    const done = run();
    if (done) set.cleanUps.push(done);
  },
}));
vi.mock("../lib/useUpgrades", () => ({ useUpgrades: () => set.strengths }));
vi.mock("../lib/sceneWorld", () => ({
  useSceneWorld: () => ({ id: set.world, config: { size: 40, seaLevel: 0 }, npcs: [] }),
  useWorldLook: () => ({ soil: undefined }),
}));
vi.mock("@/game/state/gameStore", () => ({ useGameStore: { getState: () => set.game } }));
vi.mock("@react-three/fiber", () => ({
  useThree: () => () => undefined,
  useFrame: (run: typeof set.frame) => {
    set.frame = run;
  },
}));
vi.mock("../lib/background", () => ({
  workFor: (work: Iterator<unknown>) => {
    while (!work.next().done);
    return true;
  },
}));
vi.mock("./afterArrival", () => ({
  afterArrival: (turn: () => boolean, done: () => void, { upkeep = false } = {}) => {
    const own = { all: () => void (turn() && done()), stopped: false, upkeep };
    set.waiting.push(own);
    return () => {
      own.stopped = true;
    };
  },
}));
vi.mock("./programs", () => ({
  onceMade: (_gl: unknown, what: unknown, _camera: unknown, _scene: unknown, show: () => void) => {
    const own = { what, show, wanted: true };
    if (set.slow) set.programs.push(own);
    else show();
    return () => {
      own.wanted = false;
    };
  },
}));
vi.mock("./bare", () => ({
  *bareGround() {
    set.overs++;
    return { at: () => false };
  },
  standingHere: () => set.stands,
}));
vi.mock("./turf", async (original) => ({ ...(await original<object>()), groundIn: () => (set.green ? new THREE.BufferGeometry() : null), turfOf: () => ({ look: () => undefined, tall: () => (set.asked++, 0.2) }) }));
vi.mock("./meadow", async (original) => {
  const real = await original<typeof import("./meadow")>();
  return {
    ...real,
    Meadow: class extends real.Meadow {
      gone = false;
      anew = 0;
      constructor(...all: ConstructorParameters<typeof real.Meadow>) {
        super(...all);
        set.meadows.push(this);
      }
      sowAnew(turf: Parameters<Meadow["sowAnew"]>[0]) {
        super.sowAnew(turf);
        this.anew++;
      }
      dispose() {
        super.dispose();
        this.gone = true;
      }
    },
  };
});

const [camera, scene] = [new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 400), new THREE.Scene()];
camera.position.set(0, 6, -8);
camera.lookAt(0, 1, 0);
camera.updateMatrixWorld(true);

/** Puts the grass of an island on the screen, or does not. */
function show(strengths: Strengths, world: WorldId = "forest") {
  Object.assign(set, { strengths, world, frame: null });
  renderToStaticMarkup(createElement(Grass));
  return set.frame;
}
/** What it is drawn on. */
const canvas = new EventTarget();
const picture = (seconds = 0.02) => set.frame!({ gl: { domElement: canvas }, camera, scene }, seconds);
/** Lets the work that waits be done, unless it was stopped. */
const work = () => {
  for (const { all, stopped } of set.waiting.splice(0)) if (!stopped) all();
};
const leave = () => {
  for (const cleanUp of set.cleanUps.splice(0)) cleanUp();
};

beforeEach(() => {
  leave();
  Object.assign(set, { stands: 1, overs: 0, green: true, asked: 0, slow: false, programs: [], game: { minigame: null, activity: null } });
  meadows.length = 0;
  set.waiting.length = 0;
  Object.assign(runtime.view, { x: 0, y: 1, z: 0 });
  bladeUniforms.uStands.value = 1;
});

describe("the grass of an island", () => {
  it("is not there with the upgrade off, nor on Low", () => {
    expect(show(NO_UPGRADES)).toBeNull();
    expect(show(STRENGTHS.low)).toBeNull();
    expect(show({ ...NO_UPGRADES, instancing: 1 })).not.toBeNull();
  });

  it("reaches far on High and less far on Medium, and never takes more than there is room for", () => {
    for (const world of ["forest", "funfair"] as const) {
      for (const strengths of [STRENGTHS.high, STRENGTHS.medium]) {
        show(strengths, world);
        picture();
        work();
      }
    }
    expect(meadows.map(({ reach }) => reach)).toEqual([REACH[2], REACH[1], REACH[2], REACH[1]]);
    const most = meadows.map((meadow) => meadow.most * TRIANGLES);
    for (const [i, world] of (["forest", "forest", "funfair", "funfair"] as const).entries()) expect(most[i], world).toBeLessThanOrEqual(roomFor(world, "grass"));
    expect(most[0]).toBeGreaterThan(20_000);
    expect(most[0]).toBeLessThanOrEqual(21_500);
    expect(most[1]).toBeLessThanOrEqual(6_000);
    expect(most[1]).toBeGreaterThan(5_000);
  });

  it("is something that is being got ready till it is there for the first time", () => {
    show(STRENGTHS.high);
    picture();
    expect(set.waiting.map(({ upkeep }) => upkeep)).toEqual([false]);
  });

  it("is sown between the pictures once what lies on the ground is known, a little in each", () => {
    show(STRENGTHS.high);
    picture();
    picture();
    expect([meadows.length, set.waiting.length]).toEqual([0, 1]);
    work();
    expect(meadows).toHaveLength(1);
    expect(set.asked).toBe(0);
    picture();
    expect(set.asked).toBeGreaterThan(0);
    for (let i = 0; i < 400; i++) picture();
    const all = set.asked;
    picture();
    expect(set.asked).toBe(all);
    expect(meadows[0].count).toBeGreaterThan(20);
    expect(bladeUniforms.uMeadow.value).toBe(meadows[0].picture);
  });

  it("is sown more at a time where pictures are slow, so that it does not come up any later there, but never holds one up for long", () => {
    show(STRENGTHS.high);
    picture();
    work();
    let now = 0;
    const clock = vi.spyOn(performance, "now").mockImplementation(() => (now += 0.25));
    const sownIn = (seconds: number) => {
      const [asked, began] = [set.asked, now];
      picture(seconds);
      return { tufts: set.asked - asked, took: now - began };
    };
    const [quick, slow, stuck] = [sownIn(1 / 60), sownIn(1 / 20), sownIn(2)];
    clock.mockRestore();
    expect(quick.tufts).toBeGreaterThan(0);
    expect(quick.took).toBeLessThan(2.5);
    expect(slow.tufts).toBeGreaterThan(quick.tufts * 2);
    expect(stuck.took).toBeLessThan(6);
  });

  it("is not shown before the graphics card can draw it", () => {
    set.slow = true;
    show(STRENGTHS.high);
    picture();
    work();
    for (let i = 0; i < 20; i++) picture();
    expect(set.programs).toHaveLength(1);
    const mesh = set.programs[0].what as THREE.Mesh;
    expect([meadows[0].count > 0, mesh.visible]).toEqual([true, false]);
    set.programs[0].show();
    picture();
    expect(mesh.visible).toBe(true);
    // Sown anew it is drawn with what is there already.
    set.stands = 2;
    for (let i = 0; i < 100; i++) picture();
    work();
    picture();
    expect([set.overs, set.programs.length, mesh.visible]).toEqual([2, 1, true]);
  });

  it("is looked over again when something was built or taken away, and only then", () => {
    show(STRENGTHS.high);
    picture();
    work();
    for (let i = 0; i < 300; i++) picture();
    expect([set.overs, meadows[0].anew]).toEqual([1, 0]);
    set.stands = 2;
    for (let i = 0; i < 100; i++) picture();
    expect(set.waiting).toHaveLength(1);
    // The grass is there by then: a device that is slow with this is slow, and not only getting ready.
    expect(set.waiting[0].upkeep).toBe(true);
    work();
    expect([set.overs, meadows.length, meadows[0].anew]).toEqual([2, 1, 1]);
    for (let i = 0; i < 300; i++) picture();
    expect(set.waiting).toHaveLength(0);
  });

  it("is left as it is while a game is played, whatever that puts up", () => {
    show(STRENGTHS.high);
    picture();
    work();
    set.game = { minigame: null, activity: {} };
    for (let i = 0; i < 300; i++) {
      set.stands = i;
      picture();
    }
    expect(set.waiting).toHaveLength(0);
  });

  it("lies down over a second or so when a game begins, and stands up again after it", () => {
    show(STRENGTHS.high);
    picture();
    work();
    picture();
    expect(bladeUniforms.uStands.value).toBe(1);
    for (const game of [{ minigame: {}, activity: null }, { minigame: null, activity: {} }]) {
      set.game = game;
      let before = bladeUniforms.uStands.value;
      for (let i = 0; i < 100; i++) {
        picture();
        expect(Math.abs(bladeUniforms.uStands.value - before)).toBeLessThan(0.06);
        before = bladeUniforms.uStands.value;
        if (i === 10) expect(before).toBeGreaterThan(LIES_LOW + 0.1);
      }
      expect(before).toBeCloseTo(LIES_LOW, 2);
      set.game = { minigame: null, activity: null };
      for (let i = 0; i < 100; i++) picture();
      expect(bladeUniforms.uStands.value).toBeCloseTo(1, 2);
    }
  });

  it("is all there again after a phone has taken the graphics away while he walked, and not only what was sown meanwhile", () => {
    show(STRENGTHS.high);
    picture();
    work();
    const chip = new PictureOnTheChip(meadows[0].picture);
    const sown = meadows[0].picture.image.data as unknown as Uint32Array;
    /** How many numbers the chip has otherwise than they are. */
    const wrong = () => sown.reduce((sum, value, i) => sum + (chip.numbers[i] === value ? 0 : 1), 0);
    for (let i = 0; i < 400; i++) picture();
    chip.draw();
    expect(sown.some((value) => value > 0)).toBe(true);
    expect(wrong()).toBe(0);
    // He walks on, and nothing is drawn of that.
    for (let i = 0; i < 20; i++) {
      runtime.view.x += 0.3;
      picture();
    }
    chip.lose(canvas);
    runtime.view.x += 3;
    picture();
    chip.draw();
    expect(wrong()).toBe(0);
    // Once it has left nobody listens any more.
    const { version } = meadows[0].picture;
    leave();
    canvas.dispatchEvent(new Event("webglcontextrestored"));
    expect(meadows[0].picture.version).toBe(version);
  });

  it("is not made where no ground is green", () => {
    set.green = false;
    show(STRENGTHS.high, "moon");
    picture();
    work();
    for (let i = 0; i < 200; i++) picture();
    expect([meadows.length, set.waiting.length]).toEqual([0, 0]);
  });

  it("gives back all it took when the island is left or the upgrade is turned off, and work that is not done is not done any more", () => {
    show(STRENGTHS.high);
    picture();
    work();
    picture();
    leave();
    expect(meadows[0].gone).toBe(true);
    expect(bladeUniforms.uMeadow.value).toBeNull();
    show(STRENGTHS.high);
    picture();
    leave();
    work();
    expect(meadows).toHaveLength(1);
  });

  it("looks at the picture after the camera has been moved for it, on every island", () => {
    const source = readFileSync("src/components/canvas/Scene.tsx", "utf8");
    expect(source).toMatch(/<CameraRig \/>\s*<Leaves \/>\s*<Grass \/>/);
    expect(source.indexOf("<Grass />")).toBe(source.lastIndexOf("<Grass />"));
  });
});

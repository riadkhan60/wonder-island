import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NO_UPGRADES, STRENGTHS, type Strengths } from "@/game/config/graphics";
import type { WorldId } from "@/game/world/types";
import { allStanding, standsHere } from "../lib/standing";
import { leafUniforms } from "./leafCards";
import { Leaves } from "./Leaves";
import { roomFor } from "./room";

interface Made {
  meshes: readonly THREE.Mesh[];
  strength: number;
  room: number;
  looks: number;
  gone: boolean;
}

const set = vi.hoisted(() => ({
  strengths: null as unknown as Strengths,
  world: "forest" as WorldId,
  frame: null as null | ((state: { camera: THREE.Camera }, delta: number) => void),
  made: [] as unknown[],
  /** The work that waits for its turn. */
  waiting: [] as { all: () => void; stopped: boolean }[],
  /** Whether programs take their time, and those that are being made. */
  slow: false,
  programs: [] as { what: unknown; show: () => void; wanted: boolean }[],
  cleanUps: [] as (() => void)[],
}));
const made = set.made as Made[];

vi.mock("react", async (original) => ({
  ...(await original<object>()),
  useEffect: (run: () => (() => void) | void) => {
    const done = run();
    if (done) set.cleanUps.push(done);
  },
}));
vi.mock("../lib/useUpgrades", () => ({ useUpgrades: () => set.strengths }));
vi.mock("../lib/sceneWorld", () => ({ useSceneWorld: () => ({ id: set.world }) }));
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
  afterArrival: (turn: () => boolean, done: () => void) => {
    const own = { all: () => void (turn() && done()), stopped: false };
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
vi.mock("./leafPicture", async (original) => {
  const blank = function* () {
    return [{ data: new Uint8Array(4), width: 1, height: 1 }];
  };
  return { ...(await original<object>()), leafCards: blank, leafCoat: blank };
});
vi.mock("./wood", () => ({
  *grownWood(meshes: readonly THREE.Mesh[], strength: number, room: number) {
    const own = { meshes, strength, room, looks: 0, gone: false };
    set.made.push(own);
    return { meshes: [new THREE.Mesh()], look: () => void own.looks++, dispose: () => void (own.gone = true) };
  },
}));

/** Puts the leaves of an island on the screen, or does not. */
function show(strengths: Strengths, world: WorldId = "forest") {
  Object.assign(set, { strengths, world, frame: null });
  renderToStaticMarkup(createElement(Leaves));
  return set.frame;
}
const camera = new THREE.PerspectiveCamera();
const picture = (seconds = 0.02) => set.frame!({ camera }, seconds);
/** Lets the work that waits be done, unless it was stopped. */
const work = () => {
  for (const { all, stopped } of set.waiting.splice(0)) if (!stopped) all();
};

const leave = () => {
  for (const cleanUp of set.cleanUps.splice(0)) cleanUp();
};

beforeEach(() => {
  leave();
  made.length = 0;
  set.waiting.length = 0;
  set.programs.length = 0;
  set.slow = false;
  leafUniforms.uGrown.value = 0;
});

describe("the leaves of an island", () => {
  it("are not there with the upgrade off, nor on Low", () => {
    expect(show(NO_UPGRADES)).toBeNull();
    expect(show(STRENGTHS.low)).toBeNull();
    expect(show({ ...NO_UPGRADES, alphaFoliage: 1 })).not.toBeNull();
  });

  it("are as many as the island has room for on High, and never more than 6,000 on Medium", () => {
    for (const world of ["forest", "castle", "funfair"] as const) {
      show(STRENGTHS.high, world);
      picture();
      show(STRENGTHS.medium, world);
      picture();
    }
    work();
    expect(made.map(({ strength }) => strength)).toEqual([2, 1, 2, 1, 2, 1]);
    expect(made.map(({ room }) => room)).toEqual([roomFor("forest", "leaves"), 6000, roomFor("castle", "leaves"), 6000, roomFor("funfair", "leaves"), 6000]);
    expect(made.every(({ meshes }) => meshes.length === allStanding().length)).toBe(true);
  });

  it("are made between the pictures and come out over a second or so once they are there", () => {
    show(STRENGTHS.high);
    picture();
    picture();
    expect(made).toHaveLength(0);
    expect(set.waiting).toHaveLength(1);
    expect(leafUniforms.uGrown.value).toBe(0);
    work();
    expect(made).toHaveLength(1);
    let pictures = 0;
    for (let before = 0; leafUniforms.uGrown.value < 1; pictures++) {
      picture();
      expect(leafUniforms.uGrown.value - before).toBeLessThan(0.05);
      before = leafUniforms.uGrown.value;
    }
    expect(pictures * 0.02).toBeGreaterThan(0.8);
    expect(pictures * 0.02).toBeLessThan(2);
    expect(made[0].looks).toBe(pictures);
  });

  it("are made anew when a tree has come or gone, and until then the old ones stay", () => {
    show(STRENGTHS.high);
    picture();
    work();
    picture();
    const gone = standsHere(new THREE.Mesh());
    picture();
    // Another one comes before the work has begun: it is begun anew.
    const goneToo = standsHere(new THREE.Mesh());
    picture();
    expect(set.waiting.map(({ stopped }) => stopped)).toEqual([true, false]);
    expect([made.length, made[0].gone, made[0].looks]).toEqual([1, false, 3]);
    work();
    expect([made.length, made[0].gone]).toEqual([2, true]);
    picture();
    expect([made[0].looks, made[1].looks]).toEqual([3, 1]);
    gone();
    goneToo();
  });

  it("do not come out before the graphics card can draw them, and made anew they take the place of the old ones at once", () => {
    set.slow = true;
    show(STRENGTHS.high);
    picture();
    work();
    for (let i = 0; i < 5; i++) picture();
    expect([made.length, made[0].looks, leafUniforms.uGrown.value]).toEqual([1, 0, 0]);
    expect(set.programs).toHaveLength(1);
    set.programs[0].show();
    picture();
    expect(made[0].looks).toBe(1);
    expect(leafUniforms.uGrown.value).toBeGreaterThan(0);
    const gone = standsHere(new THREE.Mesh());
    picture();
    expect(made[0].gone).toBe(false);
    work();
    expect([made[0].gone, made[1].gone, set.programs.length]).toEqual([true, false, 1]);
    gone();
  });

  it("are given back when the island is left while the graphics card still gets ready for them", () => {
    set.slow = true;
    show(STRENGTHS.high);
    picture();
    work();
    leave();
    expect([made[0].gone, set.programs[0].wanted]).toEqual([true, false]);
  });

  it("look at the picture after the camera has been moved for it, on every island", () => {
    const scene = readFileSync("src/components/canvas/Scene.tsx", "utf8");
    expect(scene).toMatch(/<CameraRig \/>\s*<Leaves \/>/);
    expect(scene.indexOf("<Leaves />")).toBe(scene.lastIndexOf("<Leaves />"));
  });

  it("are counted by the copies that are drawn just now, not by those there is room for", () => {
    const scene = readFileSync("src/components/canvas/Scene.tsx", "utf8");
    expect(scene).toContain("if (many.isInstancedBufferGeometry) return many.instanceCount;");
    expect(scene.match(/copiesOf\(mesh\)/g)!.length).toBeGreaterThan(1);
  });
});

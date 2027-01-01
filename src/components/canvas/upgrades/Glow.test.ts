import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useGameStore } from "@/game/state/gameStore";
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { hasWorked } from "../lib/background";
import { ball, madeOf, part } from "../lib/geometry";
import { propMaterial } from "../lib/materials";
import { Glow } from "./Glow";
import { HALO, LampHalos } from "./lampHalos";
import { steps } from "./Picture";
import { SpilledLight } from "./spilledLight";

const set = vi.hoisted(() => ({
  strength: 0,
  scene: null as THREE.Scene | null,
  /** The halos that were made last. */
  halos: null as unknown,
  effects: [] as (() => void | (() => void))[],
  frames: [] as ((state: unknown, delta: number) => void)[],
  /** Called once the graphics card can draw the halos; and whether that takes its time. */
  show: null as null | (() => void),
  slow: false,
}));
vi.mock("./programs", () => ({
  onceMade: (_gl: unknown, _what: unknown, _camera: unknown, _scene: unknown, show: () => void) => {
    set.show = show;
    if (!set.slow) show();
    return () => void (set.show = null);
  },
}));
vi.mock("../lib/useUpgrades", () => ({ useUpgrades: () => ({ emissiveBloom: set.strength }) }));
vi.mock("@react-three/fiber", () => ({
  useFrame: (run: (state: unknown, delta: number) => void) => void set.frames.push(run),
  useThree: (pick: (state: { scene: THREE.Scene | null }) => unknown) => pick({ scene: set.scene }),
}));
vi.mock("react", async (original) => {
  const keep = (run: () => void | (() => void)) => void set.effects.push(run);
  return { ...(await original<object>()), useLayoutEffect: keep, useEffect: keep };
});

vi.mock("./lampHalos", async (original) => {
  const real = await original<typeof import("./lampHalos")>();
  class Kept extends real.LampHalos {
    constructor(...given: ConstructorParameters<typeof real.LampHalos>) {
      super(...given);
      set.halos = this;
    }
  }
  return { ...real, LampHalos: Kept };
});

/** Hangs it up as the scene would, and gives back how to take it down. */
function hang(strength: 0 | 1 | 2, place: WorldId | null = "town") {
  [set.strength, set.scene, set.effects, set.frames, set.show] = [strength, new THREE.Scene(), [], [], null];
  const drawn = renderToStaticMarkup(createElement(Glow, { place }));
  const undo = set.effects.map((run) => run());
  return { drawn, down: () => undo.forEach((each) => each?.()) };
}

beforeEach(() => {
  vi.useFakeTimers();
  useGameStore.setState({ worldReady: true });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  expect(steps.draw, "the picture is drawn the plain way again once the glow is gone").toBe(null);
});

describe("the glow", () => {
  it("does nothing at all while it is off", () => {
    const { drawn } = hang(0);
    expect(drawn).toBe("");
    expect([set.effects.length, set.frames.length, steps.draw]).toEqual([0, 0, null]);
  });

  it("draws the picture its own way on High, for just as long as it is on, and gives back what it had for it", () => {
    const back = vi.spyOn(SpilledLight.prototype, "dispose");
    const { drawn, down } = hang(2);
    expect([drawn, set.frames.length]).toEqual(["", 0]);
    expect(steps.draw).toBeTypeOf("function");
    expect(back).not.toHaveBeenCalled();
    down();
    expect(back).toHaveBeenCalledOnce();
  });

  it("hangs halos on Medium and leaves the drawing of the picture alone, and looks round for new lamps for as long as it is on", () => {
    vi.stubGlobal("scheduler", undefined);
    const [search, back] = [vi.spyOn(LampHalos.prototype, "search"), vi.spyOn(LampHalos.prototype, "dispose")];
    const { drawn, down } = hang(1);
    expect(drawn).toMatch(/^<primitive/);
    expect(steps.draw).toBe(null);
    vi.advanceTimersByTime(5000);
    expect(search.mock.calls.length).toBeGreaterThanOrEqual(4);
    expect(search.mock.calls.length).toBeLessThanOrEqual(6);
    // A device that is slow with that will be slow for ever, and is to have an easier picture: nothing is being got ready any more.
    expect(hasWorked(4000)).toBe(false);
    down();
    expect(back).toHaveBeenCalledOnce();
    const before = search.mock.calls.length;
    vi.advanceTimersByTime(5000);
    expect(search.mock.calls.length).toBe(before);
    vi.unstubAllGlobals();
  });

  it("looks for lamps once the graphics card can draw their halos, so that no picture has to wait for that", () => {
    vi.stubGlobal("scheduler", undefined);
    const search = vi.spyOn(LampHalos.prototype, "search");
    set.slow = true;
    useGameStore.setState({ worldReady: false });
    const first = hang(1);
    vi.advanceTimersByTime(3000);
    expect(set.show, "nothing of it is made before there is an island").toBeNull();
    useGameStore.setState({ worldReady: true });
    vi.advanceTimersByTime(3000);
    expect(search).not.toHaveBeenCalled();
    set.show!();
    vi.advanceTimersByTime(10);
    expect(search).toHaveBeenCalledTimes(1);
    first.down();

    const gone = hang(1);
    vi.advanceTimersByTime(10);
    gone.down();
    expect(set.show).toBeNull();
    set.slow = false;
    vi.unstubAllGlobals();
  });

  it("has brighter halos on the moon, where it is night", () => {
    vi.stubGlobal("scheduler", undefined);
    const brightest = (place: WorldId | null) => {
      const seen: LampHalos[] = [];
      vi.spyOn(LampHalos.prototype, "search").mockImplementation(function* (this: LampHalos) {
        seen.push(this);
      });
      const { down } = hang(1, place);
      vi.advanceTimersByTime(10);
      vi.restoreAllMocks();
      const scene = new THREE.Scene();
      scene.add(new THREE.Mesh(madeOf(part(ball(0.2, 2), "#ffe9a0"), "lamp"), propMaterial));
      for (const step of seen[0].search(scene)) void step;
      const red = seen[0].mesh.geometry.attributes.tone.getX(0);
      down();
      return red;
    };
    expect(brightest("town")).toBeCloseTo(HALO.lamp, 2);
    expect(brightest(null)).toBeCloseTo(HALO.lamp, 2);
    const moon = brightest("moon");
    expect(moon).toBeGreaterThan(1.7 * HALO.lamp);
    // No light is brighter than white.
    expect(moon).toBeLessThanOrEqual(1);
    vi.unstubAllGlobals();
  });

  it("spills more light on the moon as well, and as much as ever anywhere else", () => {
    const back = vi.spyOn(SpilledLight.prototype, "dispose");
    for (const place of ["moon", "town", null] as const) hang(2, place).down();
    const [moon, town, chapter] = back.mock.contexts.map((light) => (light as SpilledLight).brighter);
    expect(moon).toBeGreaterThan(1.5);
    expect([town, chapter]).toEqual([1, 1]);
  });

  it("tells the halos of an island how high its ground is, and those of the last chapter nothing", () => {
    vi.stubGlobal("scheduler", undefined);
    const heightOf = (place: WorldId | null) => {
      const { down } = hang(1, place);
      set.scene!.add(new THREE.Mesh(madeOf(part(ball(0.2, 2), "#ffe9a0", { p: [4, 30, 6] }), "lamp"), propMaterial));
      vi.advanceTimersByTime(2500);
      const { build } = (set.halos as LampHalos).mesh.geometry.attributes;
      down();
      return build.getY(0);
    };
    expect(heightOf("snow")).toBeCloseTo(30 - getWorld("snow").groundHeight(4, 6), 3);
    expect(heightOf(null)).toBeGreaterThan(100);
    vi.unstubAllGlobals();
  });

  it("is hung up once, for the islands and the last chapter alike", () => {
    const scene = readFileSync("src/components/canvas/Scene.tsx", "utf8");
    expect(scene.match(/<Glow /g)).toHaveLength(1);
    expect(scene).toContain("<Glow place={stage === null ? worldId : null} />");
  });
});

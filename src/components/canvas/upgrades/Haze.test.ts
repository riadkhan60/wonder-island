import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useGameStore, type GameState } from "@/game/state/gameStore";
import { FIELD_LOOK } from "../chapter/fieldLook";
import { PARTY_LOOK, SEA_LOOK } from "../chapter/looks";
import { hazeOf } from "../lib/haze";
import { WORLD_VIEWS } from "../worlds";
import { AIRS, airOf, type AirPlace } from "./airs";
import { Haze, looksFar } from "./Haze";
import { airUniforms } from "./hazeShader";

const set = vi.hoisted(() => ({
  strength: 0,
  effects: [] as (() => void | (() => void))[],
  frames: [] as ((state: unknown, delta: number) => void)[],
}));
vi.mock("../lib/useUpgrades", () => ({ useUpgrades: () => ({ volumetricFog: set.strength }) }));
vi.mock("@react-three/fiber", () => ({ useFrame: (run: (state: unknown, delta: number) => void) => void set.frames.push(run) }));
vi.mock("react", async (original) => ({ ...(await original<object>()), useLayoutEffect: (run: () => void | (() => void)) => void set.effects.push(run) }));

const three = THREE.ShaderChunk.fog_fragment;
const GAME = useGameStore.getState();

/** Hangs the haze up as the scene would, and gives back how to go on a frame and how to take it down. */
function hang(place: AirPlace, strength: 0 | 1 | 2, look = WORLD_VIEWS[place as keyof typeof WORLD_VIEWS]?.look) {
  set.strength = strength;
  set.effects = [];
  set.frames = [];
  const drawn = renderToStaticMarkup(createElement(Haze, { place, look }));
  const undo = set.effects.map((run) => run());
  return { drawn, go: (delta: number) => set.frames.forEach((run) => run({}, delta)), down: () => undo.forEach((each) => each?.()) };
}

const { foot, race } = airOf(AIRS.forest!, WORLD_VIEWS.forest.look);
const reach = () => ({ begins: airUniforms.uAir.value.x, ahead: airUniforms.uAirCool.value.w, most: airUniforms.uAir.value.y });
const inGame = (state: Partial<GameState>) => useGameStore.setState({ activity: null, drive: null, shimmer: null, chapter: null, ...state } as Partial<GameState>);

afterEach(() => {
  useGameStore.setState(GAME, true);
  expect(THREE.ShaderChunk.fog_fragment, "three's own text is back once the haze is gone").toBe(three);
});

describe("what hangs in the air", () => {
  it("is the plain old haze while the upgrade is off, and on the moon always", () => {
    for (const [place, strength] of [["forest", 0], ["moon", 0], ["moon", 1], ["moon", 2]] as const) {
      const { drawn, down } = hang(place, strength);
      const { sky, fogRange } = WORLD_VIEWS[place].look;
      expect(drawn).toBe(`<fog attach="fog" args="${hazeOf(sky.horizon)},${fogRange[0]},${fogRange[1]}"></fog>`);
      expect([set.effects.length, set.frames.length]).toEqual([0, 0]);
      expect(THREE.ShaderChunk.fog_fragment).toBe(three);
      down();
    }
  });

  it("is the other of three's two fogs while it is on, in the same color, with its text in the shaders for just as long", () => {
    for (const strength of [1, 2] as const) {
      const { drawn, down } = hang("harbour", strength);
      expect(drawn).toMatch(/^<fogExp2 attach="fog"/);
      expect(drawn).toContain(hazeOf(WORLD_VIEWS.harbour.look.sky.horizon));
      expect(THREE.ShaderChunk.fog_fragment).toContain("uAir");
      expect(airUniforms.uAirFar.value).toMatchObject({ x: 85, y: 340, w: strength === 2 ? AIRS.harbour!.wisps : 0 });
      down();
    }
  });

  it("is hung up on every island and in all of the last chapter, and nobody hangs up a haze by hand", () => {
    const source = (file: string) => readFileSync(`src/components/canvas/${file}`, "utf8");
    for (const [file, line] of [
      ["Scene.tsx", "<Haze place={place} look={look} />"],
      ["chapter/SeaScene.tsx", '<Haze place="sea" look={SEA_LOOK} />'],
      ["chapter/PartyScene.tsx", '<Haze place="party" look={PARTY_LOOK} />'],
      ["chapter/FieldScene.tsx", '<Haze place="field" look={FIELD_LOOK} />'],
    ] as const) {
      expect(source(file), file).toContain(line);
      expect(source(file), file).not.toMatch(/<fog(Exp2)? /);
    }
  });
});

describe("how far the haze has drawn back", () => {
  it("is as for somebody on foot, and stays so while nothing happens", () => {
    inGame({});
    const { go, down } = hang("forest", 1);
    expect(reach()).toEqual(foot);
    for (let i = 0; i < 60; i++) go(1 / 60);
    expect(reach()).toEqual(foot);
    down();
  });

  it("goes over softly to that of a race as one begins, and back when it is done", () => {
    inGame({});
    const { go, down } = hang("forest", 2);
    for (const [state, end] of [[{ activity: {} }, race], [{}, foot]] as const) {
      inGame(state as Partial<GameState>);
      let [before, seconds] = [reach().begins, 0];
      for (; reach().begins !== end.begins && seconds < 10; seconds += 1 / 60) {
        go(1 / 60);
        // From one frame to the next it moves by a good deal less than a metre: nobody sees it go.
        expect(Math.abs(reach().begins - before)).toBeLessThan(0.7);
        before = reach().begins;
      }
      expect(reach()).toEqual(end);
      expect(seconds).toBeGreaterThan(1);
      expect(seconds).toBeLessThan(6);
    }
    down();
  });

  it("is there from the start for a child that comes in the middle of a race, and a long frame does it no harm", () => {
    inGame({ activity: {} as GameState["activity"] });
    const { go, down } = hang("forest", 1);
    expect(reach()).toEqual(race);
    inGame({});
    go(30);
    expect(reach()).toEqual(foot);
    down();
  });

  it("goes by whether one looks far ahead: in a game played out in the world, at the wheel, in the air, over the sea and on the wide field", () => {
    const states: [Partial<GameState>, boolean][] = [
      [{}, false],
      [{ activity: {} as GameState["activity"] }, true],
      [{ drive: { mode: "parked" } as GameState["drive"] }, false],
      [{ drive: { mode: "driving" } as GameState["drive"] }, true],
      [{ shimmer: { mode: "parked" } as GameState["shimmer"] }, false],
      [{ shimmer: { mode: "coming" } as GameState["shimmer"] }, false],
      [{ shimmer: { mode: "flying" } as GameState["shimmer"] }, true],
      [{ chapter: { stage: "party" } as GameState["chapter"] }, false],
      [{ chapter: { stage: "sea" } as GameState["chapter"] }, true],
      [{ chapter: { stage: "field" } as GameState["chapter"] }, true],
    ];
    for (const [state, far] of states) {
      inGame(state);
      expect(looksFar(useGameStore.getState()), JSON.stringify(state)).toBe(far);
    }
  });

  it("only reads what goes on in the game", () => {
    const source = readFileSync("src/components/canvas/upgrades/Haze.tsx", "utf8");
    expect(source).not.toMatch(/setState|\.set\(/);
  });
});

describe("the looks of the last chapter", () => {
  it("have an air of their own as well", () => {
    for (const [place, look] of [["sea", SEA_LOOK], ["party", PARTY_LOOK], ["field", FIELD_LOOK]] as const) {
      const { drawn, down } = hang(place, 2, look);
      expect(drawn).toContain("fogExp2");
      expect(airUniforms.uAirFar.value).toMatchObject({ x: look.fogRange[0], y: look.fogRange[1] });
      down();
    }
  });
});

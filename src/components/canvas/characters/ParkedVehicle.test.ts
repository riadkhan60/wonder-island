/** The parked vehicle in the scene, with a stand-in for the physics: how often it is looked whether Milo comes down on it. */
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PLAYER } from "@/game/config/player";
import { IDLE } from "@/game/logic/kart";
import { useGameStore } from "@/game/state/gameStore";
import { useProgressStore } from "@/game/state/progressStore";
import { runtime } from "@/game/state/runtime";
import { ParkedVehicle } from "./ParkedVehicle";

const scene = vi.hoisted(() => ({ frames: [] as (() => void)[], steps: [] as (() => void)[] }));
vi.mock("@react-three/fiber", () => ({ useFrame: (each: () => void) => void scene.frames.push(each) }));
vi.mock("@react-three/rapier", () => ({
  useAfterPhysicsStep: (each: () => void) => void scene.steps.push(each),
  RigidBody: ({ children, ref }: { children?: ReactNode; ref?: { current: unknown } }) => {
    if (ref) ref.current = { setEnabled: () => {}, setTranslation: () => {}, setRotation: () => {} };
    return children;
  },
  CuboidCollider: () => null,
}));
vi.mock("../lib/sceneWorld", () => ({ useSceneWorld: () => ({ id: "canyon" }) }));

const STEP = 1 / 60;
const game = () => useGameStore.getState();
/** The kart waits in its bay, and Milo stands beside it, `out` metres from its middle. */
function besideTheKart(out: number) {
  useProgressStore.getState().travel("canyon");
  useGameStore.setState({ phase: "playing", worldReady: true, celebrations: [], dialog: null, activity: null, chapter: null, drive: null });
  runtime.time = 100;
  runtime.carry = null;
  game().tickDrive(runtime.time, IDLE, { x: 0, z: 0 });
  const { kart } = game().drive!;
  const [sin, cos] = [Math.sin(kart.yaw + Math.PI / 2), Math.cos(kart.yaw + Math.PI / 2)];
  const put = (away: number, up: number, fall: number, grounded: boolean) =>
    Object.assign(runtime.player, { x: kart.x + sin * away, y: kart.y + up, z: kart.z + cos * away, verticalSpeed: -fall, grounded, chute: false });
  put(out, 0, 0, true);
  game().tickDrive(runtime.time, IDLE, runtime.player);
  expect(game().nearKart).toBe(true);
  return put;
}

/** One picture is drawn after so many steps of the physics: Milo runs and hops across the kart in them, and lands on its other side. */
function hopAcross(put: ReturnType<typeof besideTheKart>, stepsInAPicture: number) {
  const draw = () => scene.frames.forEach((each) => each());
  draw();
  // He has stood there for a moment before he runs.
  scene.steps.forEach((each) => each());
  const flight = (2 * PLAYER.jumpSpeed) / PLAYER.gravity;
  let step = 0;
  for (let t = STEP; t < flight; t += STEP) {
    put(1 - PLAYER.runSpeed * t, PLAYER.jumpSpeed * t - (PLAYER.gravity / 2) * t * t, PLAYER.gravity * t - PLAYER.jumpSpeed, false);
    scene.steps.forEach((each) => each());
    if (++step % stepsInAPicture === 0) draw();
    if (game().drive!.mode === "driving") return true;
  }
  return false;
}

describe("a hop at a parked kart", () => {
  beforeEach(() => {
    scene.frames.length = 0;
    scene.steps.length = 0;
  });
  afterEach(() => {
    useProgressStore.getState().reset();
    useGameStore.setState({ phase: "menu", drive: null, nearKart: false, dialog: null });
    runtime.carry = null;
  });

  it("gets Milo in however slowly the pictures come: he does not sail across it between two of them", () => {
    for (const stepsInAPicture of [1, 2, 4, 12, 24, 40]) {
      scene.frames.length = scene.steps.length = 0;
      const put = besideTheKart(1);
      renderToStaticMarkup(createElement(ParkedVehicle));
      expect(hopAcross(put, stepsInAPicture), `${stepsInAPicture} steps in a picture`).toBe(true);
    }
  });

  /** The kart is drawn, and Milo is where `put` says for a few steps of the physics: whether he is in it then. */
  const stays = (put: () => void, steps = 30) => {
    put();
    runtime.time += 0.5;
    game().tickDrive(runtime.time, IDLE, runtime.player);
    scene.frames.forEach((each) => each());
    for (let step = 0; step < steps; step++) {
      put();
      scene.steps.forEach((each) => each());
    }
    return game().drive!.mode;
  };

  it("does not get him in while he stands beside it, or walks across above it on something of his own", () => {
    const put = besideTheKart(1);
    renderToStaticMarkup(createElement(ParkedVehicle));
    expect(stays(() => put(1, 0, 0, true))).toBe("parked");
    expect(stays(() => put(0, 0.7, 0, true))).toBe("parked");
    // From up there he can still jump down into it.
    expect(stays(() => put(0, 0.7, 4, false))).toBe("driving");
  });

  it("does not take him back in as he gets out, before he has been clear of it", () => {
    const put = besideTheKart(1);
    renderToStaticMarkup(createElement(ParkedVehicle));
    game().hopKart();
    expect(stays(() => put(0, 0.7, 0, false), 1)).toBe("driving");
    game().hopKart();
    runtime.carry = null;
    // He is still over it, and on his way down beside it.
    expect(stays(() => put(0.2, 0.7, 4, false))).toBe("parked");
    expect(stays(() => put(1.2, 0, 0, true))).toBe("parked");
    // The next hop at it is meant.
    expect(stays(() => put(0.2, 0.7, 4, false))).toBe("driving");
  });

  it("waits until a friend who is talking to him has finished", () => {
    const put = besideTheKart(1);
    renderToStaticMarkup(createElement(ParkedVehicle));
    expect(stays(() => put(1, 0, 0, true))).toBe("parked");
    useGameStore.setState({ dialog: { script: { speaker: "Juno", lines: ["Hello!"] }, index: 0 } as never });
    expect(stays(() => put(0.2, 0.7, 4, false))).toBe("parked");
    useGameStore.setState({ dialog: null });
    expect(stays(() => put(0.2, 0.7, 4, false))).toBe("driving");
  });
});

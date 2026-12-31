/**
 * A scene for tests that mount what the game draws: components are put in it
 * as in the game, with their effects, but nothing is drawn.
 */
import { createRoot, extend } from "@react-three/fiber";
import { act, type ReactNode } from "react";
import * as THREE from "three";
import { vi } from "vitest";

/** As much of a page's canvas and of a renderer as is asked for when a scene is set up. */
const canvas = () => ({ width: 10, height: 10, clientWidth: 10, clientHeight: 10, style: {}, addEventListener: () => {}, removeEventListener: () => {} });
const renderer = () => ({ shadowMap: {}, info: { render: {}, memory: {} }, setSize: () => {}, setPixelRatio: () => {}, render: () => {}, dispose: () => {}, forceContextLoss: () => {}, renderLists: { dispose: () => {} } });

export interface Stage {
  /** The first mesh in the scene. */
  mesh: () => THREE.Mesh;
  show: (element: ReactNode) => Promise<void>;
  /** Lets so many seconds go by and has all be done that is done for a picture. */
  picture: (seconds?: number) => Promise<void>;
  /** How often another picture has been asked for, which a scene that is resting is not drawn without. */
  asked: () => number;
  /** Waits for something that is made in the background. */
  until: (ready: () => boolean) => Promise<void>;
  /** Waits as long as something small that is made in the background may take. */
  settle: () => Promise<void>;
  leave: () => Promise<void>;
}

/** Mounts something, and gives back the scene it is in. */
export async function stage(element: ReactNode): Promise<Stage> {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  extend(THREE as never);
  const root = createRoot(canvas() as unknown as HTMLCanvasElement);
  await root.configure({ gl: renderer() as never, frameloop: "never", size: { width: 10, height: 10, top: 0, left: 0 } });
  let scene: THREE.Scene | null = null;
  let state: ReturnType<ReturnType<typeof root.render>["getState"]> | null = null;
  let asked = 0;
  let clock = 0;
  const show = (what: ReactNode) =>
    act(async () => {
      const store = root.render(what);
      if (!state) store.setState({ invalidate: () => void asked++ });
      state = store.getState();
      scene = state.scene;
    });
  const wait = (milliseconds: number) => act(() => new Promise<void>((done) => setTimeout(done, milliseconds)));
  await show(element);
  return {
    mesh: () => {
      const meshes: THREE.Mesh[] = [];
      scene!.traverse((object) => {
        if ((object as THREE.Mesh).isMesh) meshes.push(object as THREE.Mesh);
      });
      return meshes[0];
    },
    show,
    picture: (seconds = 1 / 60) => act(async () => state!.advance((clock += seconds))),
    asked: () => asked,
    until: (ready) =>
      vi.waitFor(
        async () => {
          await wait(5);
          if (!ready()) throw new Error("not yet");
        },
        { timeout: 20_000, interval: 5 },
      ),
    settle: () => wait(120),
    leave: () => act(async () => root.unmount()),
  };
}

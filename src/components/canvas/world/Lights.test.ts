import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NO_UPGRADES, STRENGTHS, type Strengths } from "@/game/config/graphics";
import { QUALITY_PRESETS, type QualityPreset } from "@/game/config/quality";
import { runtime } from "@/game/state/runtime";
import { SUN_DIRECTION } from "./Sky";
import { shadowDot, SUN_SHADOW } from "./sunShadow";

/** What the component keeps and does, as there is nobody here to draw it: its refs in their order, what it does once, and what it does for each picture. */
const kept = vi.hoisted(() => ({ refs: [] as { current: unknown }[], effects: [] as (() => void | (() => void))[], frame: null as null | ((state: unknown) => void), quality: null as unknown, strengths: null as unknown, camera: null as unknown }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useRef: (current: unknown) => {
    const ref = { current };
    kept.refs.push(ref);
    return ref;
  },
  useEffect: (run: () => void) => void kept.effects.push(run),
}));
vi.mock("@react-three/fiber", () => ({ useFrame: (run: (state: unknown) => void) => void (kept.frame = run), useThree: (pick: (state: unknown) => unknown) => pick({ camera: kept.camera }) }));
vi.mock("../lib/useQuality", () => ({ useQuality: () => kept.quality }));
vi.mock("../lib/useUpgrades", () => ({ useUpgrades: () => kept.strengths }));
vi.mock("../lib/sceneWorld", () => ({ useWorldLook: () => ({ light: { sun: "#fff", sunStrength: 3, skyBounce: "#fff", groundBounce: "#fff", bounceStrength: 1 } }) }));

const { Lights } = await import("./Lights");

/** The lights with a sun of their own, on some setting. */
function shining(quality: QualityPreset, strengths: Strengths) {
  const camera = new THREE.PerspectiveCamera();
  camera.lookAt(1, 0, 0);
  Object.assign(kept, { refs: [], effects: [], frame: null, quality, strengths, camera });
  renderToStaticMarkup(createElement(Lights));
  const sun = new THREE.DirectionalLight();
  kept.refs[0].current = sun;
  const goes = kept.effects.map((run) => run()).filter((undo) => undo !== undefined);
  const drawn: { map: unknown; first: THREE.Vector2 }[] = [];
  const gl = { getRenderTarget: () => null, setRenderTarget: () => {}, render: ({ children }: THREE.Scene) => {
    const { uMap, uFirst } = (children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>).material.uniforms;
    drawn.push({ map: uMap.value, first: uFirst.value.clone() });
  } };
  return { sun, drawn, goes, step: () => kept.frame!({ gl }) };
}

const place = { ...runtime.view };
afterEach(() => void Object.assign(runtime.view, place));

describe("the sun", () => {
  it("moves with Milo in whole dots of its picture, and always looks at the ground a little before him from as far away", () => {
    const { sun, step } = shining(QUALITY_PRESETS.high, NO_UPGRADES);
    const dot = shadowDot(QUALITY_PRESETS.high.shadowMapSize);
    const right = new THREE.Vector3(0, 1, 0).cross(SUN_DIRECTION).normalize();
    const up = SUN_DIRECTION.clone().cross(right);
    for (const [x, y, z] of [[0, 0, 0], [0.013, 0.4, -3.21], [7.77, 2.1, 55.5]]) {
      Object.assign(runtime.view, { x, y, z });
      step();
      for (const axis of [right, up]) {
        const dots = sun.target.position.dot(axis) / dot;
        expect(Math.abs(dots - Math.round(dots))).toBeLessThan(1e-6);
      }
      expect(sun.target.position.distanceTo(new THREE.Vector3(x + 12, y, z))).toBeLessThan(dot);
      expect(sun.position.clone().sub(sun.target.position).distanceTo(SUN_DIRECTION.clone().multiplyScalar(SUN_SHADOW.distance))).toBeLessThan(1e-6);
    }
  });

  it("has a small picture made of what stands high on High alone, from its own of the picture before, and gives it back", () => {
    const map = { texture: new THREE.Texture(), width: QUALITY_PRESETS.high.shadowMapSize } as unknown as THREE.WebGLRenderTarget;
    for (const [quality, strengths, times] of [[QUALITY_PRESETS.high, STRENGTHS.high, 1], [QUALITY_PRESETS.medium, STRENGTHS.medium, 0], [QUALITY_PRESETS.high, NO_UPGRADES, 0]] as const) {
      const { sun, drawn, goes, step } = shining(quality, strengths);
      step();
      sun.shadow.map = map;
      Object.assign(runtime.view, { x: 3, y: 0, z: 4 });
      step();
      expect(drawn).toHaveLength(times);
      expect(goes).toHaveLength(times);
      if (times) expect(drawn[0].map).toBe(map.texture);
      sun.shadow.map = null;
      goes.forEach((go) => go());
      step();
      expect(drawn).toHaveLength(times);
      Object.assign(runtime.view, place);
    }
  });
});

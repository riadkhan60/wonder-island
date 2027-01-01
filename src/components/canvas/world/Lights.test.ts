import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NO_UPGRADES, STRENGTHS, type Strengths } from "@/game/config/graphics";
import { QUALITY_PRESETS, type QualityPreset } from "@/game/config/quality";
import { runtime } from "@/game/state/runtime";
import { SUN_DIRECTION } from "./Sky";
import { SHADOW_DEPTH, shadowDot, SUN_SHADOW } from "./sunShadow";

/** What the component keeps and does, as there is nobody here to draw it: its refs in their order, what it does once, and what it does for each picture. */
const kept = vi.hoisted(() => ({ refs: [] as { current: unknown }[], effects: [] as (() => void | (() => void))[], watched: [] as unknown[], frame: null as null | ((state: unknown) => void), quality: null as unknown, strengths: null as unknown, camera: null as unknown }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useRef: (current: unknown) => {
    const ref = { current };
    kept.refs.push(ref);
    return ref;
  },
  useEffect: (run: () => void, watched: unknown) => void (kept.effects.push(run), kept.watched.push(watched)),
}));
vi.mock("@react-three/fiber", () => ({ useFrame: (run: (state: unknown) => void) => void (kept.frame = run), useThree: (pick: (state: unknown) => unknown) => pick({ camera: kept.camera }) }));
vi.mock("../lib/useQuality", () => ({ useQuality: () => kept.quality }));
vi.mock("../lib/useUpgrades", () => ({ useUpgrades: () => kept.strengths }));
vi.mock("../lib/sceneWorld", () => ({ useWorldLook: () => ({ light: { sun: "#fff", sunStrength: 3, skyBounce: "#fff", groundBounce: "#fff", bounceStrength: 1 } }) }));

const { Lights } = await import("./Lights");

/** The lights with a sun of their own, on some setting. */
function shining(quality: QualityPreset, strengths: Strengths, sun = new THREE.DirectionalLight()) {
  const camera = new THREE.PerspectiveCamera();
  camera.lookAt(1, 0, 0);
  Object.assign(kept, { refs: [], effects: [], watched: [], frame: null, quality, strengths, camera });
  renderToStaticMarkup(createElement(Lights));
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

  it("has a picture of its own for the new soft edges, which every phone can read smoothly, and without them the one three makes, as ever", () => {
    // Three's is 24 bits deep. An iPhone keeps that as 32, and most of them answer there only with yes or no: an edge of shade would be a stair of a few flat tones.
    for (const [quality, strengths] of [[QUALITY_PRESETS.medium, STRENGTHS.medium], [QUALITY_PRESETS.high, STRENGTHS.medium], [QUALITY_PRESETS.high, STRENGTHS.high]] as const) {
      const { map } = shining(quality, strengths).sun.shadow;
      const depth = map!.depthTexture!;
      expect([map!.width, map!.height, depth.width, depth.height]).toEqual(Array(4).fill(quality.shadowMapSize));
      expect(depth.type).toBe(THREE.UnsignedShortType);
      expect([depth.format, depth.compareFunction, depth.minFilter, depth.magFilter]).toEqual([THREE.DepthFormat, THREE.LessEqualCompare, THREE.LinearFilter, THREE.LinearFilter]);
      // So deep a step is between two of its answers, in metres: far less than a spot is moved towards the sun before it asks.
      expect(SHADOW_DEPTH / 2 ** 16).toBeLessThan((-SUN_SHADOW.bias * SHADOW_DEPTH) / 10);
    }
    for (const quality of [QUALITY_PRESETS.medium, QUALITY_PRESETS.high]) expect(shining(quality, { ...STRENGTHS.high, softShadows: 0 }).sun.shadow.map).toBeNull();
  });

  it("gives its picture back when it needs another one", () => {
    const sun = new THREE.DirectionalLight();
    const gone: unknown[] = [];
    let seen: unknown;
    for (const [quality, strengths] of [[QUALITY_PRESETS.medium, STRENGTHS.medium], [QUALITY_PRESETS.high, STRENGTHS.high], [QUALITY_PRESETS.high, NO_UPGRADES], [QUALITY_PRESETS.high, STRENGTHS.high]] as const) {
      const before = sun.shadow.map;
      shining(quality, strengths, sun);
      expect(gone).toEqual(before ? [before] : []);
      // It is looked at again only where something has changed.
      expect(kept.watched[0]).not.toEqual(seen);
      seen = kept.watched[0];
      gone.length = 0;
      sun.shadow.map?.addEventListener("dispose", ({ target }) => void gone.push(target));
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

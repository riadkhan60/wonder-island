/** The big photograph as Quinn's camera takes it: everybody on it, right up to its edges, whatever the screen it was taken on. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { PHOTO_PLACES, STAR, photoShot } from "@/game/chapter/photo";
import { sizeOf } from "@/game/chapter/sizes";
import { sharedUniforms } from "../lib/materials";
import { PAPER, photoCamera, takeGroupPhoto } from "./quinnsPhoto";

/** Something like a renderer, that only notes down what it is asked to do. */
function newRenderer(width: number, height: number, ratio: number) {
  const notes: { view: number[]; cut: number[]; sun: number[] | null; camera: THREE.PerspectiveCamera; window: number }[] = [];
  const [view, cut] = [new THREE.Vector4(0, 0, width / ratio, height / ratio), new THREE.Vector4()];
  const gl = {
    domElement: { width, height } as HTMLCanvasElement,
    getPixelRatio: () => ratio,
    getViewport: (out: THREE.Vector4) => out.copy(view),
    setViewport: (x: THREE.Vector4 | number, y = 0, w = 0, h = 0) => void (typeof x === "number" ? view.set(x, y, w, h) : view.copy(x)),
    getScissor: (out: THREE.Vector4) => out.copy(cut),
    setScissor: (x: THREE.Vector4 | number, y = 0, w = 0, h = 0) => void (typeof x === "number" ? cut.set(x, y, w, h) : cut.copy(x)),
    getScissorTest: () => false,
    setScissorTest: () => {},
    render: (scene: THREE.Object3D, camera: THREE.Camera) =>
      void notes.push({
        view: view.toArray(),
        cut: cut.toArray(),
        sun: scene.getObjectByProperty("isDirectionalLight", true)?.position.toArray() ?? null,
        camera: camera as THREE.PerspectiveCamera,
        window: sharedUniforms.uFocusRadius.value,
      }),
  };
  return { gl, notes };
}
function newPaper() {
  const copies: unknown[][] = [];
  const canvas = { width: 0, height: 0, getContext: () => ({ canvas, drawImage: (...what: unknown[]) => void copies.push(what) }) };
  return { copies, canvas: canvas as unknown as HTMLCanvasElement };
}

describe("the big photograph", () => {
  it("has everybody on it from top to toe, and the star, and fills the paper with them", () => {
    const camera = photoCamera();
    // It stands where a picture of the paper's shape is taken from, and not one of the screen's.
    const { x: sx, y: sy, z: sz } = photoShot(PAPER.shape);
    expect(camera.position.toArray()).toEqual([sx, sy, sz]);
    expect(photoShot(PAPER.shape)).not.toEqual(photoShot(360 / 640));
    const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).project(camera);
    let [left, right, top] = [1, -1, -1];
    for (const { who, x, y, z, flies } of PHOTO_PLACES) {
      const { wide, tall } = sizeOf(who);
      for (const point of [at(x - wide, y, z), at(x + wide, y + tall * (flies ? 0.5 : 1), z)]) {
        expect(Math.abs(point.x), who.id).toBeLessThan(0.98);
        expect(Math.abs(point.y), who.id).toBeLessThan(0.98);
        left = Math.min(left, point.x);
        right = Math.max(right, point.x);
        top = Math.max(top, point.y);
      }
    }
    const star = at(STAR.x, 1.6, STAR.z + 1.3);
    expect(star.y).toBeGreaterThan(-0.99);
    expect(star.y).toBeLessThan(-0.5);
    expect(right - left).toBeGreaterThan(1.5);
    expect(top).toBeGreaterThan(0.45);
  });

  it("is taken in a corner of the screen as sharp as that allows, and with nothing melted away", () => {
    sharedUniforms.uFocusRadius.value = 77;
    for (const [width, height, ratio, wide] of [[1280, 720, 1, 1024], [2532, 1170, 2, 1024], [360, 640, 1, 360], [780, 1688, 2, 780], [640, 360, 1, 540]] as const) {
      const { gl, notes } = newRenderer(width, height, ratio);
      const { canvas, copies } = newPaper();
      const scene = new THREE.Scene();
      const sun = new THREE.DirectionalLight();
      sun.position.set(37, 62, 33);
      scene.add(sun, sun.target);
      expect(takeGroupPhoto(gl, scene, () => canvas)).toBe(canvas);
      expect(notes).toHaveLength(1);
      const [{ view, cut, camera, window, sun: shone }] = notes;
      // Nothing outside the paper is drawn over, and the sun stays where it is: its shadows lie round everybody already.
      expect(cut).toEqual(view);
      expect(shone).toEqual([37, 62, 33]);
      const high = Math.round(wide / PAPER.shape);
      expect([Math.floor(view[2] * ratio + 1e-6), Math.floor(view[3] * ratio + 1e-6)], `${width}x${height}`).toEqual([wide, high]);
      expect([canvas.width, canvas.height]).toEqual([wide, high]);
      expect(copies).toEqual([[gl.domElement, 0, height - high, wide, high, 0, 0, wide, high]]);
      expect(camera.aspect).toBeCloseTo(PAPER.shape, 6);
      expect(window).toBe(0);
    }
    expect(sharedUniforms.uFocusRadius.value).toBe(77);
    sharedUniforms.uFocusRadius.value = 0;
  });

  it("is not there if there is no paper to be had", () => {
    const { gl, notes } = newRenderer(1280, 720, 1);
    expect(takeGroupPhoto(gl, new THREE.Scene(), () => ({ width: 0, height: 0, getContext: () => null }) as unknown as HTMLCanvasElement)).toBeNull();
    expect(notes).toHaveLength(0);
  });
});

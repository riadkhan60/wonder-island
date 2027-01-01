import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { PHOTO_THINGS, photoField, startPhotoFlight } from "@/game/logic/photoFlight";
import { AIRFIELD_SKY } from "@/game/logic/airfieldSite";
import { getWorld } from "@/game/world/worlds";
import { HOVERS } from "../../lib/hovers";
import { sharedUniforms } from "../../lib/materials";
import { islandUniforms } from "../../upgrades/mirrored/uniforms";
import { SUN_DIRECTION } from "../../world/Sky";
import { overhead, PHOTOGRAPH, takePhotograph, toTake } from "./darkroom";

/** Where a point comes to be on a photograph, from the left and from the top, as shares of its side; and how far under the camera it is. */
function printed(thing: (typeof PHOTO_THINGS)[number], x: number, y: number, z: number) {
  const camera = overhead(thing, new THREE.OrthographicCamera());
  const point = new THREE.Vector3(x, y, z).project(camera);
  return { left: (point.x + 1) / 2, top: (1 - point.y) / 2, deep: point.z };
}

describe("the camera straight over something", () => {
  it("has just the square that it fits in on the picture, north at the top and east at the right", () => {
    for (const thing of PHOTO_THINGS) {
      const { x, z, half } = thing;
      expect(printed(thing, x, 1.6, z).left).toBeCloseTo(0.5, 6);
      expect(printed(thing, x, 1.6, z).top).toBeCloseTo(0.5, 6);
      for (const [east, south] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const at = printed(thing, x + east * half, 1.6, z + south * half);
        expect(at.left, thing.id).toBeCloseTo(east < 0 ? 0 : 1, 6);
        expect(at.top, thing.id).toBeCloseTo(south < 0 ? 0 : 1, 6);
      }
      // How high something is makes no difference to where it is.
      expect(printed(thing, x + half / 2, 12, z).left).toBeCloseTo(0.75, 6);
    }
  });

  it("hangs over all that is on the picture, but under Buttercup, and sees down to the bottom of the water", () => {
    const world = getWorld("airfield");
    for (const thing of PHOTO_THINGS) {
      const { x, z, half } = thing;
      for (let dx = -half; dx <= half; dx += 1) {
        for (let dz = -half; dz <= half; dz += 1) {
          expect(printed(thing, x + dx, AIRFIELD_SKY.top(x + dx, z + dz), z + dz).deep, thing.id).toBeGreaterThan(-1);
          expect(printed(thing, x + dx, Math.max(-2, world.groundHeight(x + dx, z + dz)), z + dz).deep, thing.id).toBeLessThan(1);
        }
      }
    }
    for (const round of [1, 2, 3]) expect(PHOTOGRAPH.high).toBeLessThan(photoField(round).height);
  });
});

/** Something like a renderer, that only notes down what it is asked to do. */
function newRenderer(width: number, height: number, ratio: number, look: () => void = () => {}) {
  const notes: { view: number[]; cut: number[]; cuts: boolean; scene: THREE.Object3D; camera: THREE.Camera }[] = [];
  const [view, cut] = [new THREE.Vector4(0, 0, width / ratio, height / ratio), new THREE.Vector4(3, 4, 50, 60)];
  let cuts = false;
  const gl = {
    domElement: { width, height } as HTMLCanvasElement,
    getPixelRatio: () => ratio,
    getViewport: (out: THREE.Vector4) => out.copy(view),
    setViewport: (x: THREE.Vector4 | number, y = 0, w = 0, h = 0) => void (typeof x === "number" ? view.set(x, y, w, h) : view.copy(x)),
    getScissor: (out: THREE.Vector4) => out.copy(cut),
    setScissor: (x: THREE.Vector4 | number, y = 0, w = 0, h = 0) => void (typeof x === "number" ? cut.set(x, y, w, h) : cut.copy(x)),
    getScissorTest: () => cuts,
    setScissorTest: (on: boolean) => void (cuts = on),
    render: (scene: THREE.Object3D, camera: THREE.Camera) => {
      notes.push({ view: view.toArray(), cut: cut.toArray(), cuts, scene, camera });
      look();
    },
  };
  return { gl, notes, now: () => ({ view: view.toArray(), cut: cut.toArray(), cuts }) };
}

/** Something like a sheet of paper, that only notes down what is copied onto it. */
function newPaper(side = PHOTOGRAPH.pixels) {
  const copies: unknown[][] = [];
  return { copies, paper: { canvas: { width: side, height: side }, drawImage: (...what: unknown[]) => void copies.push(what) } as unknown as CanvasRenderingContext2D };
}

function newScene() {
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight();
  sun.position.set(5, 80, 6);
  sun.target.position.set(1, 2, 3);
  scene.add(sun, sun.target);
  return { scene, sun };
}

const [thing] = PHOTO_THINGS;

describe("a photograph", () => {
  it("is taken in a corner of the screen, before the picture of this frame is drawn over it, and copied from there pixel by pixel", () => {
    for (const [width, height, ratio, side] of [[1280, 720, 1, 256], [1800, 960, 1.5, 256], [828, 1792, 2, 256], [400, 200, 1, 200]] as const) {
      const { gl, notes } = newRenderer(width, height, ratio);
      const { copies, paper } = newPaper();
      const { scene } = newScene();
      takePhotograph(gl, scene, thing, paper);
      expect(notes).toHaveLength(1);
      const [{ view, cut, cuts, scene: drawn, camera }] = notes;
      expect(drawn).toBe(scene);
      expect((camera as THREE.OrthographicCamera).isOrthographicCamera).toBe(true);
      expect(camera.position.x).toBe(thing.x);
      expect(cuts).toBe(true);
      // The renderer counts from the bottom left, in points; the paper from the top left, in pixels.
      expect(cut).toEqual(view);
      expect(view.slice(0, 2)).toEqual([0, 0]);
      for (const long of view.slice(2)) expect(Math.floor(long * ratio + 1e-6)).toBe(side);
      expect(copies).toEqual([[gl.domElement, 0, height - side, side, side, 0, 0, 256, 256]]);
    }
  });

  it("is lit by the sun as any other place, with nothing made to melt away, and leaves everything as it was, even if it goes wrong", () => {
    for (const breaks of [false, true]) {
      const { scene, sun } = newScene();
      let [window, lit, aims] = [NaN, new THREE.Vector3(), new THREE.Vector3()];
      const { gl, now } = newRenderer(1280, 720, 1, () => {
        window = sharedUniforms.uFocusRadius.value;
        lit = sun.position.clone();
        aims = new THREE.Vector3().setFromMatrixPosition(sun.target.matrixWorld);
        if (breaks) throw new Error("no more film");
      });
      const before = now();
      const kept = sharedUniforms.uFocusRadius.value;
      sharedUniforms.uFocusRadius.value = 123;
      const take = () => takePhotograph(gl, scene, thing, newPaper().paper);
      if (breaks) expect(take).toThrow("no more film");
      else take();
      expect(window).toBe(0);
      expect(sharedUniforms.uFocusRadius.value).toBe(123);
      sharedUniforms.uFocusRadius.value = kept;
      // The sun shines on that place just then, from where it always is.
      expect(aims.x).toBeCloseTo(thing.x, 6);
      expect(aims.z).toBeCloseTo(thing.z, 6);
      expect(lit.sub(aims).normalize().distanceTo(SUN_DIRECTION)).toBeLessThan(1e-6);
      expect(sun.position.toArray()).toEqual([5, 80, 6]);
      expect(sun.target.position.toArray()).toEqual([1, 2, 3]);
      expect(new THREE.Vector3().setFromMatrixPosition(sun.target.matrixWorld).toArray()).toEqual([1, 2, 3]);
      expect(now()).toEqual(before);
    }
  });
});

// The water reads the island upside down from a picture made for the eye of the child, where another camera finds other places: half the sea would be green and half blue.
describe("the sea on a photograph", () => {
  it("has no mirrored island in it, which is there again afterwards, even if it goes wrong", () => {
    const kept = islandUniforms.uIslandShows.value;
    for (const [shows, breaks] of [[1, false], [0.4, true], [0, false]] as const) {
      const { scene } = newScene();
      let seen = NaN;
      const { gl } = newRenderer(1280, 720, 1, () => {
        seen = islandUniforms.uIslandShows.value;
        if (breaks) throw new Error("no more film");
      });
      islandUniforms.uIslandShows.value = shows;
      const take = () => takePhotograph(gl, scene, thing, newPaper().paper);
      if (breaks) expect(take).toThrow("no more film");
      else take();
      expect(seen).toBe(0);
      expect(islandUniforms.uIslandShows.value).toBe(shows);
    }
    islandUniforms.uIslandShows.value = kept;
  });
});

describe("what only hovers there", () => {
  it("is not on a photograph: stars and gems, which may be gone by the time the child gets there, and sparkles; and is there again afterwards if it was before", () => {
    const { scene } = newScene();
    const [star, gone, tree] = [new THREE.Mesh(), new THREE.Mesh(), new THREE.Mesh()];
    star.userData = gone.userData = HOVERS;
    gone.visible = false;
    scene.add(new THREE.Group().add(star, gone), tree);
    let during: boolean[] = [];
    const { gl } = newRenderer(1280, 720, 1, () => (during = [star.visible, gone.visible, tree.visible]));
    takePhotograph(gl, scene, thing, newPaper().paper);
    expect(during).toEqual([false, false, true]);
    expect([star.visible, gone.visible, tree.visible]).toEqual([true, false, true]);
  });

  it("is told by the pieces that draw it", () => {
    for (const [file, meshes] of [["collectibles/Stars", 3], ["collectibles/Treasures", 2], ["effects/Particles", 1]] as const) {
      const source = readFileSync(`src/components/canvas/${file}.tsx`, "utf8");
      expect(source.match(/<instancedMesh /g), file).toHaveLength(meshes);
      expect(source.match(/<instancedMesh [^>]*userData=\{HOVERS\}/g), file).toHaveLength(meshes);
    }
  });
});

describe("what is photographed for a round", () => {
  it("is what is asked for, in that order, and then all else that Milo can take a picture of there, each of them once", () => {
    for (const round of [1, 2, 3]) {
      for (let seed = 0; seed < 20; seed++) {
        const state = startPhotoFlight(round, seed, 0);
        const all = toTake(state);
        expect(new Set(all).size).toBe(all.length);
        const asked = [...new Set(state.photos.map((p) => p.thing))];
        expect(all.slice(0, asked.length)).toEqual(asked);
        const field = photoField(round);
        const there = PHOTO_THINGS.filter((t) => Math.abs(t.x - field.x) < field.halfX && Math.abs(t.z - field.z) < field.halfZ).map((t) => t.id);
        expect([...all].sort()).toEqual([...there].sort());
        // The one that is to be found now comes before any other.
        const later = { ...state, right: 2 };
        expect(toTake(later)[0]).toBe(state.photos[2].thing);
        expect([...toTake(later)].sort()).toEqual([...all].sort());
      }
    }
  });
});

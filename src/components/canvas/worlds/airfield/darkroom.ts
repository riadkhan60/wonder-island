/**
 * The photographs of Photo Flight. They are real ones: the game takes them of
 * the island as it is just then, from straight above, with a camera of its own
 * that has no perspective, so that what is on them is what the child will see.
 *
 * Each is drawn in a corner of the screen, just before the picture of that
 * frame is drawn over it, and copied from there: in this way it has the very
 * colours, light and smooth edges of everything else.
 */
import * as THREE from "three";
import { PHOTO_THINGS, photoField, type PhotoFlightState, type PhotoThing, type PhotoThingId } from "@/game/logic/photoFlight";
import type { Point2 } from "@/game/world/types";
import type { HOVERS } from "../../lib/hovers";
import { sharedUniforms } from "../../lib/materials";
import { islandUniforms } from "../../upgrades/mirrored/uniforms";
import { SUN_DIRECTION } from "../../world/Sky";

export const PHOTOGRAPH = {
  /** So many pixels it is wide and high. */
  pixels: 256,
  /** The camera hangs so high, which is over everything that stands there and under Buttercup, and sees down to the bottom of the water. */
  high: 24.5,
  low: -3,
} as const;

/** So far off the sun stands, as it does for the whole scene. */
const SUN = 80;

/** Hangs the camera over something: north is up, and the square it fits in is the whole picture. */
export function overhead({ x, z, half }: PhotoThing, camera: THREE.OrthographicCamera): THREE.OrthographicCamera {
  camera.left = camera.bottom = -half;
  camera.right = camera.top = half;
  camera.near = 0;
  camera.far = PHOTOGRAPH.high - PHOTOGRAPH.low;
  camera.position.set(x, PHOTOGRAPH.high, z);
  camera.up.set(0, 0, -1);
  camera.lookAt(x, 0, z);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return camera;
}

/** All of the renderer that is needed for it. */
export type Renderer = Pick<THREE.WebGLRenderer, "domElement" | "getPixelRatio" | "getScissorTest" | "setScissorTest" | "render"> & {
  getViewport: (out: THREE.Vector4) => THREE.Vector4;
  setViewport: (x: THREE.Vector4 | number, y?: number, width?: number, height?: number) => void;
  getScissor: (out: THREE.Vector4) => THREE.Vector4;
  setScissor: (x: THREE.Vector4 | number, y?: number, width?: number, height?: number) => void;
};

const camera = new THREE.OrthographicCamera();
const [view, cut] = [new THREE.Vector4(), new THREE.Vector4()];
const [stood, aimed] = [new THREE.Vector3(), new THREE.Vector3()];

/**
 * Draws the scene as `seen` by a camera, so many pixels `wide` and `high`, in
 * a corner of the screen and copies it onto the whole of `paper`. If it is
 * said what it is a picture of, the sun's shadows fall there. Whatever is
 * changed for it is as before when it is done.
 */
export function develop(gl: Renderer, scene: THREE.Scene, seen: THREE.Camera, wide: number, high: number, paper: CanvasRenderingContext2D, thing?: Point2): void {
  const { height } = gl.domElement;
  // The renderer counts in points. A whisker more makes sure that it comes to whole pixels.
  const [across, up] = [wide, high].map((side) => (side + 1e-3) / gl.getPixelRatio());
  gl.getViewport(view);
  gl.getScissor(cut);
  const cuts = gl.getScissorTest();
  const window = sharedUniforms.uFocusRadius.value;
  const mirrored = islandUniforms.uIslandShows.value;
  const hovering: THREE.Object3D[] = [];
  scene.traverseVisible((object) => {
    if ((object.userData as Partial<typeof HOVERS>).hovers) hovering.push(object);
  });
  const sun = scene.getObjectByProperty("isDirectionalLight", true) as THREE.DirectionalLight | undefined;
  if (sun && thing) {
    // The sun's shadows reach only so far round Milo: for the photograph they fall there.
    stood.copy(sun.position);
    aimed.copy(sun.target.position);
    sun.target.position.set(thing.x, 0, thing.z);
    sun.target.updateMatrixWorld();
    sun.position.copy(sun.target.position).addScaledVector(SUN_DIRECTION, SUN);
  }
  try {
    for (const object of hovering) object.visible = false;
    // Nothing melts away here so that Milo can be seen.
    sharedUniforms.uFocusRadius.value = 0;
    // And what the sea mirrors belongs to where the child looks from.
    islandUniforms.uIslandShows.value = 0;
    gl.setViewport(0, 0, across, up);
    gl.setScissor(0, 0, across, up);
    gl.setScissorTest(true);
    gl.render(scene, seen);
    paper.drawImage(gl.domElement, 0, height - high, wide, high, 0, 0, paper.canvas.width, paper.canvas.height);
  } finally {
    for (const object of hovering) object.visible = true;
    sharedUniforms.uFocusRadius.value = window;
    islandUniforms.uIslandShows.value = mirrored;
    gl.setViewport(view);
    gl.setScissor(cut);
    gl.setScissorTest(cuts);
    if (sun && thing) {
      sun.position.copy(stood);
      sun.target.position.copy(aimed);
      sun.target.updateMatrixWorld();
    }
  }
}

/** Takes a photograph of something from straight above and puts it on `paper`. */
export function takePhotograph(gl: Renderer, scene: THREE.Scene, thing: PhotoThing, paper: CanvasRenderingContext2D): void {
  const side = Math.min(PHOTOGRAPH.pixels, gl.domElement.width, gl.domElement.height);
  develop(gl, scene, overhead(thing, camera), side, side, paper, thing);
}

/** What is to be photographed for a round: what is asked for first, and then all else that Milo can take a picture of from that piece of sky. */
export function toTake(state: PhotoFlightState): PhotoThingId[] {
  const field = photoField(state.round);
  const there = PHOTO_THINGS.filter((t) => Math.abs(t.x - field.x) < field.halfX && Math.abs(t.z - field.z) < field.halfZ);
  const asked = [...state.photos.slice(state.right), ...state.photos].map(({ thing }) => thing);
  return [...new Set([...asked, ...there.map(({ id }) => id)])];
}

/**
 * The big photograph itself: a real one of the party as it is just then, by a
 * camera that stands where Quinn's does and has everybody on its paper from
 * edge to edge, whatever shape the screen is. No React in here.
 */
import * as THREE from "three";
import { photoShot } from "@/game/chapter/photo";
import { viewAngle } from "@/game/config/player";
import { develop, type Renderer } from "../worlds/airfield/darkroom";

/** How much wider than high the paper is, as photographs are, and how many pixels wide at the most. */
export const PAPER = { shape: 1.5, wide: 1024 } as const;

/** Quinn's camera, set up for the paper. */
export function photoCamera(): THREE.PerspectiveCamera {
  const { x, y, z, lookX, lookY, lookZ } = photoShot(PAPER.shape);
  const camera = new THREE.PerspectiveCamera(viewAngle(PAPER.shape), PAPER.shape, 1, 900);
  camera.position.set(x, y, z);
  camera.lookAt(lookX, lookY, lookZ);
  camera.updateMatrixWorld();
  return camera;
}

/** Takes the picture, as sharp as the screen allows, on a new sheet of paper; null if there is none to be had. */
export function takeGroupPhoto(gl: Renderer, scene: THREE.Scene, newSheet: () => HTMLCanvasElement = () => document.createElement("canvas")): HTMLCanvasElement | null {
  const { width, height } = gl.domElement;
  const wide = Math.min(PAPER.wide, width, Math.floor(height * PAPER.shape));
  const sheet = newSheet();
  sheet.width = wide;
  sheet.height = Math.round(wide / PAPER.shape);
  const paper = sheet.getContext("2d");
  if (!paper) return null;
  develop(gl, scene, photoCamera(), sheet.width, sheet.height, paper);
  return sheet;
}

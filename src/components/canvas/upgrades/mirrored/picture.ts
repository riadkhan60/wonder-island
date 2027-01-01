/** The picture of the island in the water: what it is drawn on, from where it is taken, and how it is drawn before each picture of the game without leaving a trace. */
import * as THREE from "three";
import { onceMade } from "../programs";
import { FADES } from "./upsideDown";

/** It is so much smaller than the screen, and never wider than so many dots: the ripples blur it anyway. */
const SIZE = { share: 0.5, most: 1280 } as const;
/** It begins so many metres from the eye. Nothing nearer than this lies behind the water. */
const NEAR = 0.6;

const screen = new THREE.Vector2();
const color = new THREE.Color();

export class Picture {
  /** With ever smaller copies of itself: the water reads what is soft from those. */
  readonly target = new THREE.WebGLRenderTarget(2, 2, {
    depthTexture: new THREE.DepthTexture(2, 2),
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    colorSpace: THREE.SRGBColorSpace,
  });
  /** The very camera of the game, only that it sees no further than there is something to be seen in the water. */
  readonly eye = new THREE.PerspectiveCamera();
  /** The nearest and the furthest it sees, for telling from the depths of the picture how far off things are. */
  readonly lens = new THREE.Vector2(NEAR, FADES.to);
  /** Whether the graphics card has what it is drawn with: nobody has asked yet, it is being made, or it is there. */
  private programs: "unasked" | "coming" | "there" = "unasked";

  constructor() {
    this.target.texture.name = "island in the water";
    this.eye.matrixAutoUpdate = this.eye.matrixWorldAutoUpdate = false;
  }

  /** Makes the picture as large as the screen asks for, and looks from where the camera of the game does. */
  aim(gl: THREE.WebGLRenderer, camera: THREE.Camera): void {
    gl.getDrawingBufferSize(screen);
    const share = Math.min(SIZE.share, SIZE.most / screen.x);
    const [wide, high] = [Math.max(1, Math.round(screen.x * share)), Math.max(1, Math.round(screen.y * share))];
    if (this.target.width !== wide || this.target.height !== high) {
      this.target.setSize(wide, high);
      // three lets go of the depths as well, but tells them their new size only when the island is next drawn. Water that asks for them before that would have them made in the old one for good, and nothing could be drawn on such a picture.
      Object.assign(this.target.depthTexture!.image, { width: wide, height: high });
    }

    camera.updateMatrixWorld();
    const { eye } = this;
    eye.matrixWorld.copy(camera.matrixWorld);
    eye.matrixWorldInverse.copy(camera.matrixWorldInverse);
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.projectionMatrix.elements[10] = (NEAR + FADES.to) / (NEAR - FADES.to);
    eye.projectionMatrix.elements[14] = (2 * NEAR * FADES.to) / (NEAR - FADES.to);
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  }

  /** Whether a scene can be drawn on it without the game having to wait for its programs. They begin to be made when this is asked for the first time. */
  isMade(gl: THREE.WebGLRenderer, scene: THREE.Scene): boolean {
    if (this.programs === "unasked") {
      this.programs = "coming";
      // A program is made for the sheet it is to draw on.
      const target = gl.getRenderTarget();
      gl.setRenderTarget(this.target);
      onceMade(gl, scene, this.eye, scene, () => {
        this.programs = "there";
      });
      gl.setRenderTarget(target);
    }
    return this.programs === "there";
  }

  /** Draws a scene on it, over nothing at all. */
  draw(gl: THREE.WebGLRenderer, scene: THREE.Scene): void {
    const [target, alpha, xr, clears] = [gl.getRenderTarget(), gl.getClearAlpha(), gl.xr.enabled, gl.autoClear];
    gl.getClearColor(color);
    try {
      gl.xr.enabled = false;
      gl.autoClear = true;
      gl.setRenderTarget(this.target);
      gl.setClearColor(0x000000, 0);
      gl.render(scene, this.eye);
    } finally {
      gl.autoClear = clears;
      gl.xr.enabled = xr;
      gl.setRenderTarget(target);
      gl.setClearColor(color, alpha);
    }
  }

  dispose(): void {
    this.target.depthTexture?.dispose();
    this.target.dispose();
  }
}

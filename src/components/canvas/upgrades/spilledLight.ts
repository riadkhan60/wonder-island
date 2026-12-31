/**
 * Draws the picture with the light of what shines in it spilled over it. The
 * picture goes onto a sheet of its own first, just as it would have gone onto
 * the screen. Then the light is taken from it, into a small picture (see
 * `glowShader.ts`), is spread there, and is laid over the picture on its way
 * to the screen: three calls more, of which only the last goes over every dot.
 */
import * as THREE from "three";
import { BRIGHT, glowUniforms, LAST, SHEET, SPREAD } from "./glowShader";
import type { Step } from "./Picture";

/** So many rows of dots the small pictures have, however sharp the screen is: so the light reaches as far on every one. */
export const ROWS = 192;

/** A small picture. */
function small(options: THREE.RenderTargetOptions): THREE.WebGLRenderTarget {
  return new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, ...options });
}

const pass = (name: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({ name, vertexShader: SHEET, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });

export class SpilledLight {
  /**
   * The picture as it goes to the screen. Eight bits for each colour are what
   * the screen has too, and edges are as smooth as there. three draws onto a
   * sheet as onto the screen only if it takes it for one of a headset.
   */
  private readonly picture = Object.assign(
    new THREE.WebGLRenderTarget(1, 1, { samples: 4, resolveDepthBuffer: false, internalFormat: "RGBA8", colorSpace: THREE.SRGBColorSpace }),
    { isXRRenderTarget: true },
  );
  /** The light in it, with smaller and smaller copies... */
  private readonly bright = small({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  /** ...and spread. */
  private readonly spread = small({});

  private readonly taking = pass("glow taken", BRIGHT, { tPicture: { value: this.picture.texture }, uQuarter: { value: new THREE.Vector2() } });
  private readonly spreading: THREE.ShaderMaterial;
  private readonly laying = pass("glow laid over", LAST, { tPicture: { value: this.picture.texture }, tSpread: { value: this.spread.texture } });

  /** One triangle with the whole picture in it: two would meet in the middle of it. */
  private readonly sheet = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), this.taking);
  private readonly camera = new THREE.Camera();
  private readonly size = new THREE.Vector2();

  /** `brighter` says how many times as much light there is as by day. */
  constructor(readonly brighter = 1) {
    this.spreading = pass("glow spread", SPREAD, { tBright: { value: this.bright.texture }, uBrighter: { value: brighter } });
    this.sheet.frustumCulled = false;
  }

  /** Makes everything as large as the screen asks for. */
  private fit({ width, height }: THREE.Vector2): void {
    if (this.picture.width === width && this.picture.height === height) return;
    this.picture.setSize(width, height);
    const columns = Math.max(1, Math.round((ROWS * width) / height));
    this.bright.setSize(columns, ROWS);
    this.spread.setSize(columns, ROWS);
    this.taking.uniforms.uQuarter.value.set(0.25 / columns, 0.25 / ROWS);
  }

  private step(gl: THREE.WebGLRenderer, material: THREE.ShaderMaterial, onto: THREE.WebGLRenderTarget | null): void {
    this.sheet.material = material;
    gl.setRenderTarget(onto);
    gl.render(this.sheet, this.camera);
  }

  /** Draws the picture itself, in place of the plain way (see `Picture.tsx`). */
  readonly draw: Step = (gl, scene, camera) => {
    const onto = gl.getRenderTarget();
    this.fit(gl.getDrawingBufferSize(this.size));
    gl.setRenderTarget(this.picture);
    glowUniforms.uShines.value = 1;
    try {
      gl.render(scene, camera);
    } finally {
      glowUniforms.uShines.value = 0;
      gl.setRenderTarget(onto);
    }
    this.step(gl, this.taking, this.bright);
    this.step(gl, this.spreading, this.spread);
    this.step(gl, this.laying, onto);
  };

  dispose(): void {
    for (const thing of [this.picture, this.bright, this.spread, this.taking, this.spreading, this.laying, this.sheet.geometry]) thing.dispose();
  }
}

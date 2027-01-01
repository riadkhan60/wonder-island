/** The picture of the island in the water: taken from where one looks, half as large as the screen, and without a trace of it in the game's own picture. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { Picture } from "./picture";
import { FADES } from "./upsideDown";

/** As much of a renderer as the picture needs, on a screen of so many dots. */
function renderer(wide: number, high: number, render: (scene: THREE.Scene, eye: THREE.Camera) => void = () => undefined) {
  const elsewhere = new THREE.WebGLRenderTarget(8, 8);
  const now = { target: elsewhere as THREE.WebGLRenderTarget | null, color: new THREE.Color("#123456"), alpha: 0.7, autoClear: true };
  const during: { target: THREE.WebGLRenderTarget | null; color: string; alpha: number; xr: boolean; autoClear: boolean }[] = [];
  const gl = {
    extensions: { has: () => true },
    xr: { enabled: true },
    get autoClear() { return now.autoClear; },
    set autoClear(clears: boolean) { now.autoClear = clears; },
    getDrawingBufferSize: (size: THREE.Vector2) => size.set(wide, high),
    getRenderTarget: () => now.target,
    setRenderTarget: (target: THREE.WebGLRenderTarget | null) => void (now.target = target),
    getClearColor: (color: THREE.Color) => color.copy(now.color),
    getClearAlpha: () => now.alpha,
    setClearColor: (color: THREE.ColorRepresentation, alpha: number) => void (now.color.set(color), (now.alpha = alpha)),
    render: (scene: THREE.Scene, eye: THREE.Camera) => {
      during.push({ target: now.target, color: now.color.getHexString(), alpha: now.alpha, xr: gl.xr.enabled, autoClear: now.autoClear });
      render(scene, eye);
    },
  };
  return { gl: gl as unknown as THREE.WebGLRenderer, now, during, elsewhere };
}

function camera(aspect = 16 / 9) {
  const made = new THREE.PerspectiveCamera(50, aspect, 0.3, 900);
  made.position.set(4, 7, 12);
  made.lookAt(-3, 1, -20);
  return made;
}

describe("the picture in the water", () => {
  it("is half as wide and high as the screen, and never wider than 1280 dots", () => {
    const picture = new Picture();
    const size = (wide: number, high: number) => {
      const { gl } = renderer(wide, high);
      picture.aim(gl, camera());
      return [picture.target.width, picture.target.height];
    };
    expect(size(1280, 720)).toEqual([640, 360]);
    expect(size(3840, 2160)).toEqual([1280, 720]);
    // Another window, or a phone turned round, in the middle of the game.
    expect(size(390, 844)).toEqual([195, 422]);
  });

  it("has smaller copies of itself made each time it is drawn, for the water reads what is soft from those", () => {
    const { texture } = new Picture().target;
    expect(texture.generateMipmaps).toBe(true);
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter);
    expect(texture.magFilter).toBe(THREE.LinearFilter);
  });

  it("is taken from where the camera is, and shows everything in the same place of the screen", () => {
    const picture = new Picture();
    const real = camera();
    picture.aim(renderer(1280, 720).gl, real);
    for (const [x, y, z] of [[-3, -2, -20], [6, 0, -30], [0, -8, -60]]) {
      const [seen, there] = [real, picture.eye].map((eye) => new THREE.Vector3(x, y, z).project(eye));
      expect(there.x).toBeCloseTo(seen.x, 6);
      expect(there.y).toBeCloseTo(seen.y, 6);
    }
  });

  it("reaches no further than there is anything to be seen in the water, and says so for telling distances from its depths", () => {
    const picture = new Picture();
    picture.aim(renderer(1280, 720).gl, camera());
    const { x: near, y: far } = picture.lens;
    expect(far).toBe(FADES.to);
    const depth = (away: number) => new THREE.Vector4(0, 0, -away, 1).applyMatrix4(picture.eye.projectionMatrix);
    expect(depth(near).z / depth(near).w).toBeCloseTo(-1, 6);
    expect(depth(far).z / depth(far).w).toBeCloseTo(1, 6);
  });

  it("begins as clear as air, on its own sheet, and leaves the renderer as it was", () => {
    const picture = new Picture();
    const { gl, now, during, elsewhere } = renderer(1280, 720);
    now.autoClear = false;
    picture.aim(gl, camera());
    picture.draw(gl, new THREE.Scene());
    expect(during).toEqual([{ target: picture.target, color: "000000", alpha: 0, xr: false, autoClear: true }]);
    expect(now.target).toBe(elsewhere);
    expect([now.color.getHexString(), now.alpha, gl.xr.enabled, now.autoClear]).toEqual(["123456", 0.7, true, false]);
  });

  it("has depths as large as itself from the moment its size changes, as the water may ask for them before the next time it is drawn", () => {
    // three gives a texture its room when somebody asks for it first, and never gives it any other: depths of another size than the picture, and nothing can be drawn on it any more.
    const picture = new Picture();
    for (const [wide, high] of [[1280, 720], [844, 390], [390, 844], [2560, 1440]] as const) {
      picture.aim(renderer(wide, high).gl, camera());
      const { target } = picture;
      expect([target.depthTexture!.image.width, target.depthTexture!.image.height]).toEqual([target.width, target.height]);
    }
  });

  it("has what it is drawn with made beforehand, for its own sheet, and tells when that is there", async () => {
    const picture = new Picture();
    const { gl, now, elsewhere } = renderer(1280, 720);
    const [asked, onto]: unknown[][] = [[], []];
    let keep = () => {};
    gl.compileAsync = ((...given: unknown[]) => {
      asked.push(...given);
      onto.push(now.target);
      return new Promise<void>((resolve) => (keep = resolve));
    }) as never;
    const scene = new THREE.Scene();
    for (let i = 0; i < 3; i++) expect(picture.isMade(gl, scene)).toBe(false);
    expect(onto).toHaveLength(1);
    expect(onto[0]).toBe(picture.target);
    expect(now.target).toBe(elsewhere);
    expect(asked).toHaveLength(3);
    [scene, picture.eye, scene].forEach((wanted, i) => expect(asked[i]).toBe(wanted));
    keep();
    await Promise.resolve();
    expect(picture.isMade(gl, scene)).toBe(true);
    expect(onto).toHaveLength(1);
  });

  it("leaves it as it was also when something goes wrong", () => {
    const picture = new Picture();
    const { gl, now, elsewhere } = renderer(1280, 720, () => {
      throw new Error("no more memory");
    });
    picture.aim(gl, camera());
    expect(() => picture.draw(gl, new THREE.Scene())).toThrow("no more memory");
    expect([now.target === elsewhere, now.color.getHexString(), now.alpha, gl.xr.enabled]).toEqual([true, "123456", 0.7, true]);
  });

  it("gives everything back that it holds", () => {
    const picture = new Picture();
    const given: string[] = [];
    picture.target.addEventListener("dispose", () => given.push("sheet"));
    picture.target.depthTexture!.addEventListener("dispose", () => given.push("depths"));
    picture.dispose();
    expect(given.sort()).toEqual(["depths", "sheet"]);
  });
});

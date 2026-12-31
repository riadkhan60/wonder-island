import { readFileSync } from "node:fs";
import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { glowUniforms } from "./glowShader";
import { ROWS, SpilledLight } from "./spilledLight";

const [scene, camera] = [new THREE.Scene(), new THREE.PerspectiveCamera()];

/** A renderer that writes down what it draws, onto what, and whether things say meanwhile how much they shine. */
function renderer(width = 1280, height = 720) {
  const did: { what: THREE.Object3D; by: THREE.Camera; onto: THREE.WebGLRenderTarget | null; material: THREE.ShaderMaterial | null; shines: number }[] = [];
  const screen = { width, height, onto: null as THREE.WebGLRenderTarget | null, fails: false };
  const gl = {
    getRenderTarget: () => screen.onto,
    setRenderTarget: (onto: THREE.WebGLRenderTarget | null) => void (screen.onto = onto),
    getDrawingBufferSize: (out: THREE.Vector2) => out.set(screen.width, screen.height),
    render: (what: THREE.Object3D, by: THREE.Camera) => {
      if (screen.fails) throw new Error("no picture");
      did.push({ what, by, onto: screen.onto, material: what instanceof THREE.Mesh ? (what.material as THREE.ShaderMaterial) : null, shines: glowUniforms.uShines.value });
    },
  };
  return { gl: gl as unknown as THREE.WebGLRenderer, did, screen };
}

/** How often something is given back. */
function given(...things: { addEventListener: (type: "dispose", then: () => void) => void }[]): () => number {
  let times = 0;
  for (const thing of things) thing.addEventListener("dispose", () => times++);
  return () => times;
}

const made: SpilledLight[] = [];
const spilled = (brighter?: number) => {
  const light = new SpilledLight(brighter);
  made.push(light);
  return light;
};
afterEach(() => {
  while (made.length) made.pop()!.dispose();
});

describe("a picture with the light spilled over it", () => {
  it("is drawn as it is on the screen, only onto a sheet of its own: as large, with edges as smooth, and in the screen's own colors", () => {
    const { gl, did } = renderer();
    spilled().draw(gl, scene, camera);
    const [picture] = did;
    expect([picture.what, picture.by]).toEqual([scene, camera]);
    const sheet = picture.onto!;
    expect([sheet.width, sheet.height, sheet.samples]).toEqual([1280, 720, 4]);
    expect([sheet.depthBuffer, sheet.stencilBuffer, sheet.resolveDepthBuffer]).toEqual([true, false, false]);
    // Eight bits a color, as the screen has, and written the way the screen wants them.
    expect([sheet.texture.type, sheet.texture.internalFormat, sheet.texture.colorSpace]).toEqual([THREE.UnsignedByteType, "RGBA8", THREE.SRGBColorSpace]);
    expect(sheet.texture.generateMipmaps).toBe(false);
  });

  it("goes by what three has for a headset, whose pictures go to the eyes as others go to the screen: the tone curve and the colors are done in every shader as ever", () => {
    const { gl, did } = renderer();
    spilled().draw(gl, scene, camera);
    expect((did[0].onto as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget).toBe(true);
    const of = (name: string) => readFileSync(`node_modules/three/src/renderers/${name}`, "utf8").replace(/\s+/g, " ");
    const [programs, webgl, unlit] = [of("webgl/WebGLPrograms.js"), of("WebGLRenderer.js"), of("shaders/UniformsUtils.js")];
    expect(programs).toContain("if ( currentRenderTarget === null || currentRenderTarget.isXRRenderTarget === true ) { toneMapping = renderer.toneMapping;");
    expect(programs).toContain("outputColorSpace: ( currentRenderTarget === null ) ? renderer.outputColorSpace : ( currentRenderTarget.isXRRenderTarget === true ? currentRenderTarget.texture.colorSpace");
    expect(webgl).toContain("if ( _currentRenderTarget === null || _currentRenderTarget.isXRRenderTarget === true ) { toneMapping = _this.toneMapping;");
    expect(unlit).toContain("if ( currentRenderTarget.isXRRenderTarget === true ) { return currentRenderTarget.texture.colorSpace;");
  });

  it("takes three steps more and no others, the last of them onto the screen and those before it over small pictures", () => {
    const { gl, did } = renderer();
    spilled().draw(gl, scene, camera);
    expect(did).toHaveLength(4);
    const [picture, taken, spread, last] = did;
    expect(last.onto).toBe(null);
    for (const { onto } of [taken, spread]) expect(onto!.width * onto!.height).toBeLessThan((1280 * 720) / 10);
    // Each step looks at what the one before it has drawn.
    expect(taken.material!.uniforms.tPicture.value).toBe(picture.onto!.texture);
    expect(spread.material!.uniforms.tBright.value).toBe(taken.onto!.texture);
    expect([last.material!.uniforms.tPicture.value, last.material!.uniforms.tSpread.value]).toEqual([picture.onto!.texture, spread.onto!.texture]);
    expect(new Set([picture, taken, spread].map(({ onto }) => onto)).size).toBe(3);
    // The light has smaller and smaller copies of itself, from which it is spread.
    expect([taken.onto!.texture.generateMipmaps, taken.onto!.texture.minFilter]).toEqual([true, THREE.LinearMipmapLinearFilter]);
  });

  it("has things say how much they shine only while the picture itself is drawn", () => {
    const { gl, did, screen } = renderer();
    const light = spilled();
    light.draw(gl, scene, camera);
    expect(did.map(({ shines }) => shines)).toEqual([1, 0, 0, 0]);
    expect(glowUniforms.uShines.value).toBe(0);
    screen.fails = true;
    expect(() => light.draw(gl, scene, camera)).toThrow("no picture");
    expect([glowUniforms.uShines.value, screen.onto]).toEqual([0, null]);
  });

  it("has as much light as by day, or as many times as much as is asked for", () => {
    for (const [asked, told] of [[undefined, 1], [1.9, 1.9]]) {
      const { gl, did } = renderer();
      spilled(asked).draw(gl, scene, camera);
      expect(did[2].material!.uniforms.uBrighter.value).toBe(told);
    }
  });

  it("goes to where the picture was to go", () => {
    const { gl, did, screen } = renderer();
    const elsewhere = (screen.onto = new THREE.WebGLRenderTarget(1280, 720));
    spilled().draw(gl, scene, camera);
    expect(did[3].onto).toBe(elsewhere);
    expect(screen.onto).toBe(elsewhere);
  });

  it("is always as large as the screen, however that is turned or stretched, and nothing is made anew while it stays as it is", () => {
    const { gl, did, screen } = renderer();
    const light = spilled();
    light.draw(gl, scene, camera);
    const anew = given(did[0].onto!, did[1].onto!, did[2].onto!);
    for (let n = 0; n < 5; n++) light.draw(gl, scene, camera);
    expect(anew()).toBe(0);
    [screen.width, screen.height] = [780, 1688];
    did.length = 0;
    light.draw(gl, scene, camera);
    expect([did[0].onto!.width, did[0].onto!.height]).toEqual([780, 1688]);
    expect(did[1].onto!.width / did[1].onto!.height).toBeCloseTo(780 / 1688, 2);
    expect(anew()).toBe(3);
  });

  it("spreads its light as far over a sharp screen as over a plain one", () => {
    for (const [width, height] of [[640, 360], [1280, 720], [2560, 1440], [390, 844]]) {
      const { gl, did } = renderer(width, height);
      spilled().draw(gl, scene, camera);
      expect(did[1].onto!.height).toBe(ROWS);
      // The sixteen looks for each of its dots lie side by side over the whole of it.
      const { x, y } = did[1].material!.uniforms.uQuarter.value as THREE.Vector2;
      expect([x * did[1].onto!.width, y * did[1].onto!.height]).toEqual([expect.closeTo(0.25), expect.closeTo(0.25)]);
    }
  });

  it("writes over whatever is there, near or far", () => {
    const { gl, did } = renderer();
    spilled().draw(gl, scene, camera);
    for (const { material, what } of did.slice(1)) {
      expect([material!.depthTest, material!.depthWrite, material!.blending, what.frustumCulled]).toEqual([false, false, THREE.NoBlending, false]);
    }
    // One triangle with the whole picture in it.
    const { position } = (did[1].what as THREE.Mesh).geometry.attributes;
    expect(Array.from({ length: position.count }, (_, i) => [position.getX(i), position.getY(i)])).toEqual([[-1, -1], [3, -1], [-1, 3]]);
  });

  it("gives back all it has when it goes", () => {
    const { gl, did } = renderer();
    const light = new SpilledLight();
    light.draw(gl, scene, camera);
    const back = given(did[0].onto!, did[1].onto!, did[2].onto!, ...did.slice(1).map(({ material }) => material!), (did[1].what as THREE.Mesh).geometry);
    light.dispose();
    expect(back()).toBe(7);
  });
});

import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { QUALITY_PRESETS } from "@/game/config/quality";
import { SHADOW_DEPTH } from "../world/sunShadow";
import { placeOfTops, ShadeTops, TOPS, topsUniforms, WINDOW } from "./shadeTops";
import { SHADE } from "./softShadows";

const { block, reach } = TOPS;
const DOTS = QUALITY_PRESETS.high.shadowMapSize;

/** Where the sun's picture lies in the world: the numbers of the dot in its middle, and how far along the direction of the sun that is. */
const at = (right: number, up: number, deep = 0) => ({ right, up, deep });

/** The dots of the sun's picture that one dot of the small one looks at, as the shader says: counted from the first whole block. */
function looksAt(x: number, y: number): [number, number][] {
  const found: [number, number][] = [];
  for (let row = 0; row < WINDOW.across; row++) for (let column = 0; column < WINDOW.across; column++) {
    found.push([x * block - reach + column * WINDOW.every + (row % WINDOW.every), y * block - reach + row * WINDOW.every]);
  }
  return found;
}

describe("the small picture of what stands high", () => {
  it("covers all of the sun's picture, with a dot for each block of it", () => {
    expect(TOPS.side * block).toBe(DOTS);
  });

  it("knows of everything that the widest edge can come from: each of its dots looks as far beyond its block as the edge is wide", () => {
    const seen = looksAt(3, 5);
    const [xs, ys] = [seen.map(([x]) => x), seen.map(([, y]) => y)];
    // Between the dots of two blocks both are read, and a spot is never more than half a block from one that has it in sight.
    expect(Math.min(...xs)).toBeLessThanOrEqual(3 * block - reach);
    expect(Math.min(...ys)).toBeLessThanOrEqual(5 * block - reach);
    expect(Math.max(...xs)).toBeGreaterThanOrEqual(4 * block + reach - WINDOW.every);
    expect(Math.max(...ys)).toBeGreaterThanOrEqual(5 * block + block + reach - WINDOW.every);
    expect(reach + block / 2).toBeGreaterThan(SHADE.widest);
  });

  it("misses nothing: neither a leaf four dots wide nor a pole that is only one, wherever it is", () => {
    const seen = new Set(looksAt(0, 0).map(([x, y]) => `${x} ${y}`));
    const some = (wide: number, high: number, x: number, y: number) => Array.from({ length: wide * high }, (_, i) => `${x + (i % wide)} ${y + Math.floor(i / wide)}`).some((dot) => seen.has(dot));
    for (let x = 0; x <= block - 4; x++) for (let y = 0; y <= block - 4; y++) expect(some(4, 4, x, y), `a leaf at ${x}, ${y}`).toBe(true);
    for (let x = 0; x < block; x++) {
      expect(some(1, block, x, 0), `a pole at ${x}`).toBe(true);
      expect(some(block, 4, 0, Math.min(x, block - 4)), `a beam at ${x}`).toBe(true);
    }
  });

  it("is read off as the shader is told", () => {
    const { fragmentShader } = new ShadeTops().material;
    expect(fragmentShader).toContain(`ivec2( gl_FragCoord.xy ) * ${block} + ivec2( uFirst )`);
    expect(fragmentShader.split(`< ${WINDOW.across};`)).toHaveLength(3);
    expect(fragmentShader).toContain(`first + ivec2( x * ${WINDOW.every} + y % ${WINDOW.every}, y * ${WINDOW.every} )`);
    // The highest of them counts, and where there is nothing at all the picture is white.
    expect(fragmentShader).toContain("if ( here < 0.998 ) top = max( top, here );");
    // Nothing that the sun sees is that near to its eye.
    expect(0.002 * SHADOW_DEPTH).toBeLessThan(1);
  });

  it("reads how near to the sun a thing is from the colors that three writes beside the depth", () => {
    // The words are from the way three draws whatever throws a shadow. Written otherwise, the edges would be soft in the wrong places.
    expect(THREE.ShaderLib.depth.fragmentShader).toMatch(/#if DEPTH_PACKING == 3200\s+gl_FragColor = vec4\( vec3\( 1\.0 - fragCoordZ \), opacity \);/);
    expect(new THREE.MeshDepthMaterial().depthPacking).toBe(3200);
  });
});

describe("where the small picture lies on the sun's", () => {
  /** Which of its blocks, and how far into it, a spot lies in that has this place on the sun's picture (0 to 1), in the coming picture. */
  const spotOf = (place: { first: { x: number }; over: { x: number; z: number } }, u: number) => (u * place.over.z + place.over.x) * TOPS.side;
  const blockOf = (right: number, was: ReturnType<typeof at>, now: ReturnType<typeof at>) => {
    const place = placeOfTops(was, now, DOTS);
    return spotOf(place, (right - (now.right - DOTS / 2)) / DOTS);
  };

  it("keeps its blocks on the ground, however far Milo walks: or the edges would swell and shrink under his feet", () => {
    for (const right of [0, 1, 7, 15, 16, 17, -1, -5, -16, 1234, -4321]) {
      const { first } = placeOfTops(at(right, 0), at(right, 0), DOTS);
      // The first dot of its first block, on the ground.
      expect(Math.abs((right - DOTS / 2 + first.x + reach) % block)).toBe(0);
      expect(first.x + reach).toBeLessThanOrEqual(0);
      expect(first.x + reach).toBeGreaterThan(-block);
    }
  });

  it("finds a spot in the block that was drawn for it, though the picture has moved on by some dots since", () => {
    const spot = 300;
    const still = blockOf(spot, at(40, 0), at(40, 0));
    // The dots of a block lie between its two borders, and its middle is where nothing of its neighbors is mixed in.
    expect(still * block + placeOfTops(at(40, 0), at(40, 0), DOTS).first.x + reach + 40 - DOTS / 2).toBeCloseTo(spot, 6);
    expect(blockOf(spot, at(40, 0), at(43, 0))).toBeCloseTo(still, 6);
    expect(blockOf(spot, at(40, 0), at(29, 0))).toBeCloseTo(still, 6);
  });

  it("does the same up and down as it does from side to side", () => {
    const place = placeOfTops(at(5, 5), at(8, 8), DOTS);
    expect(place.first.y).toBe(place.first.x);
    expect(place.over.y).toBe(place.over.x);
    const other = placeOfTops(at(5, 9), at(8, 9), DOTS);
    expect(other.first.y).not.toBe(other.first.x);
    expect(other.over.x).toBe(place.over.x);
  });

  it("knows by how much the depth of everything has changed while Milo went up or down a hill", () => {
    expect(placeOfTops(at(0, 0, 3), at(0, 0, 3), DOTS).over.w).toBe(0);
    // The eye of the sun has gone back by a meter, so that all lies a meter deeper than in the picture before.
    expect(placeOfTops(at(0, 0, 3), at(0, 0, 4), DOTS).over.w * SHADOW_DEPTH).toBeCloseTo(1, 6);
  });
});

/** A renderer that writes down what it draws onto. */
function renderer() {
  const drawn: { onto: unknown; from: unknown; first: number[] }[] = [];
  let onto: unknown = "the screen";
  const gl = {
    getRenderTarget: () => onto,
    setRenderTarget: (next: unknown) => void (onto = next),
    render: (scene: THREE.Scene) => {
      const { uniforms } = (scene.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>).material;
      drawn.push({ onto, from: uniforms.uMap.value, first: uniforms.uFirst.value.toArray() });
    },
  };
  return { gl: gl as unknown as THREE.WebGLRenderer, drawn, onto: () => onto };
}

describe("drawing it", () => {
  const map = { texture: new THREE.Texture(), width: DOTS } as unknown as THREE.WebGLRenderTarget;

  it("is done once for each picture, from the sun's picture of the one before, and leaves the renderer as it was", () => {
    const { gl, drawn, onto } = renderer();
    const tops = new ShadeTops();
    tops.follow(gl, map, 100, 200, 1);
    tops.follow(gl, map, 101, 200, 1);
    tops.follow(gl, map, 107, 200, 1);
    expect(drawn).toHaveLength(2);
    expect(onto()).toBe("the screen");
    expect(drawn[1].from).toBe(map.texture);
    expect(topsUniforms.uTops.value).toBe((drawn[1].onto as THREE.WebGLRenderTarget).texture);
    // The blocks are those of the picture that is read, not of the one that comes.
    expect(drawn[1].first).toEqual(placeOfTops(at(101, 200), at(107, 200), DOTS).first.toArray());
    expect(topsUniforms.uTopsAt.value.x).toBeCloseTo(placeOfTops(at(101, 200), at(107, 200), DOTS).over.x, 9);
    tops.dispose();
  });

  it("waits until there is a picture of the sun, and until it knows where that was taken from", () => {
    const { gl, drawn } = renderer();
    const tops = new ShadeTops();
    tops.follow(gl, null, 1, 2, 3);
    expect(drawn).toHaveLength(0);
    expect(topsUniforms.uTops.value).toBeNull();
    // It was made in between, from there.
    tops.follow(gl, map, 5, 2, 3);
    expect(drawn).toHaveLength(1);
    expect(drawn[0].first).toEqual(placeOfTops(at(1, 2), at(5, 2), DOTS).first.toArray());
    // A new size of it: the old one is gone.
    tops.follow(gl, null, 1, 2, 3);
    expect(topsUniforms.uTops.value).toBeNull();
    tops.dispose();
    // Switched on in the middle of a game, when there is one already.
    const later = new ShadeTops();
    later.follow(gl, map, 1, 2, 3);
    expect(drawn).toHaveLength(1);
    expect(topsUniforms.uTops.value).toBeNull();
    later.follow(gl, map, 1, 2, 3);
    expect(drawn).toHaveLength(2);
    later.dispose();
  });

  it("gives back all it has when it is no longer wanted, and the shaders find nothing", () => {
    const { gl, drawn } = renderer();
    const tops = new ShadeTops();
    tops.follow(gl, map, 1, 2, 3);
    tops.follow(gl, map, 1, 2, 3);
    const gone: string[] = [];
    (drawn[0].onto as THREE.WebGLRenderTarget).addEventListener("dispose", () => void gone.push("picture"));
    tops.material.addEventListener("dispose", () => void gone.push("material"));
    tops.geometry.addEventListener("dispose", () => void gone.push("geometry"));
    tops.dispose();
    expect(gone.sort()).toEqual(["geometry", "material", "picture"]);
    expect(topsUniforms.uTops.value).toBeNull();
  });
});

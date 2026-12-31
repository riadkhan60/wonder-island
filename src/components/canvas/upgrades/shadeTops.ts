/**
 * How high the things stand whose shade falls on a spot. The picture of the
 * shadows only answers whether a spot is in the sun, and to find out how far
 * above it the thing is that keeps the sun off one would have to ask again and
 * again, for every pixel. Instead a small picture is made of the large one,
 * once for each picture of the game: for every block of its dots it keeps the
 * highest thing in and around the block. The shader looks there once.
 *
 * It is made from the sun's picture of the picture before, as that of this one
 * is not there yet. The land has not moved in between, so that all that has to
 * be made good is by how much the sun's eye has: a whole number of dots.
 */
import * as THREE from "three";
import { QUALITY_PRESETS } from "@/game/config/quality";
import { SHADOW_DEPTH } from "../world/sunShadow";

/** So many dots of the sun's picture make a block each way, so many more are looked at on every side of it, and so many blocks there are each way. */
export const TOPS = { block: 16, reach: 10, side: QUALITY_PRESETS.high.shadowMapSize / 16 } as const;

/** Of those dots every so-many-th is looked at, each row of them moved on by one, so that no thin pole stands between them unseen. */
const EVERY = 4;
export const WINDOW = { every: EVERY, across: (TOPS.block + 2 * TOPS.reach) / EVERY } as const;

/** What the shaders read: the small picture, and how the sun's picture lies on it (see `placeOfTops`). The first color says how near to the sun the highest thing is, from 0 to 1, and the second whether there is any. */
export const topsUniforms: { uTops: { value: THREE.Texture | null }; uTopsAt: { value: THREE.Vector4 } } = {
  uTops: { value: null },
  uTopsAt: { value: new THREE.Vector4(0, 0, 1, 0) },
};

/** Where the sun's picture is taken from: the numbers of the dot in its middle, counted to the right and up over the whole world, and how many metres towards the sun that is. */
export interface TakenFrom {
  right: number;
  up: number;
  deep: number;
}

export interface PlaceOfTops {
  /** The first dot of the sun's picture that is looked at. */
  first: THREE.Vector2;
  /** A place on the coming picture of the sun, from 0 to 1, made smaller by z and moved by x and y, is the place on the small one. By w everything there lies deeper than in the one that was read. */
  over: THREE.Vector4;
}

/** By how many dots the first block begins before the first dot of a picture. The blocks lie still on the ground. */
const before = (middle: number, dots: number) => {
  const over = (middle - dots / 2) % TOPS.block;
  return over < 0 ? over + TOPS.block : over;
};

/** How the small picture is read off the last picture of the sun, which was taken from `was`, and how the coming one, taken from `now`, finds its way on it. */
export function placeOfTops(was: TakenFrom, now: TakenFrom, dots: number, into: PlaceOfTops = { first: new THREE.Vector2(), over: new THREE.Vector4() }): PlaceOfTops {
  const [right, up] = [before(was.right, dots), before(was.up, dots)];
  const across = TOPS.side * TOPS.block;
  into.first.set(-right - TOPS.reach, -up - TOPS.reach);
  into.over.set((now.right - was.right + right) / across, (now.up - was.up + up) / across, dots / across, (now.deep - was.deep) / SHADOW_DEPTH);
  return into;
}

/** One triangle that covers all of a picture. */
const wholePicture = () => new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

/** Makes the small picture, and keeps it. */
export class ShadeTops {
  readonly geometry = wholePicture();
  readonly material = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: null }, uFirst: { value: new THREE.Vector2() } },
    vertexShader: "void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }",
    fragmentShader: /* glsl */ `
uniform highp sampler2D uMap;
uniform vec2 uFirst;
void main() {
	ivec2 first = ivec2( gl_FragCoord.xy ) * ${TOPS.block} + ivec2( uFirst );
	ivec2 last = textureSize( uMap, 0 ) - 1;
	float top = 0.0;
	for ( int y = 0; y < ${WINDOW.across}; y ++ ) for ( int x = 0; x < ${WINDOW.across}; x ++ ) {
		ivec2 at = first + ivec2( x * ${EVERY} + y % ${EVERY}, y * ${EVERY} );
		// White is where nothing is.
		float here = texelFetch( uMap, clamp( at, ivec2( 0 ), last ), 0 ).r;
		if ( here < 0.998 ) top = max( top, here );
	}
	gl_FragColor = vec4( top, step( 0.001, top ), 0.0, 1.0 );
}`,
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  private readonly target = new THREE.WebGLRenderTarget(TOPS.side, TOPS.side, { depthBuffer: false });
  private readonly scene = new THREE.Scene();
  private readonly eye = new THREE.Camera();
  private readonly was: TakenFrom = { right: 0, up: 0, deep: 0 };
  private readonly now: TakenFrom = { right: 0, up: 0, deep: 0 };
  private readonly place: PlaceOfTops = { first: this.material.uniforms.uFirst.value as THREE.Vector2, over: topsUniforms.uTopsAt.value };
  private known = false;

  constructor() {
    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  /** To be called once for each picture, before it is drawn: `map` is the sun's picture of the one before, and the numbers say where the coming one is taken from (see `TakenFrom`). */
  follow(gl: THREE.WebGLRenderer, map: THREE.RenderTarget | null, right: number, up: number, deep: number): void {
    const { was, now, target } = this;
    was.right = now.right;
    was.up = now.up;
    was.deep = now.deep;
    now.right = right;
    now.up = up;
    now.deep = deep;
    const drawn = map !== null && this.known;
    this.known = true;
    topsUniforms.uTops.value = drawn ? target.texture : null;
    if (!drawn) return;
    placeOfTops(was, now, map.width, this.place);
    this.material.uniforms.uMap.value = map.texture;
    const kept = gl.getRenderTarget();
    gl.setRenderTarget(target);
    gl.render(this.scene, this.eye);
    gl.setRenderTarget(kept);
  }

  dispose(): void {
    topsUniforms.uTops.value = null;
    this.target.dispose();
    this.material.dispose();
    this.geometry.dispose();
  }
}

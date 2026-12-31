/**
 * Shared materials. Almost everything in the world is drawn with one of three
 * tiny shader programs, which keeps loading fast and memory low on phones:
 *
 *  - `solidMaterial`   for the ground and the characters
 *  - `propMaterial`    for single models that could block the view (house, bridges, ...)
 *  - `sceneryMaterial` for instanced scenery (trees, flowers, grass, ...),
 *                      with a per-instance tint and a gentle breeze
 *
 * Props and scenery are "see-through": whatever gets between the camera and
 * Milo, or right in front of the lens, melts away in a soft dither so a small
 * child never loses sight of the bunny behind a tree.
 */
import * as THREE from "three";
import { clamp } from "@/game/core/math";
import { GLASS, STAR } from "./palette";

/**
 * How near the lens things melt, in metres before it: gone where the first of
 * these is, and whole from the second on. They lie close together, so that a
 * tree beside the camera has a soft rim where it is cut and is not one big
 * cloud of dots, and nearer than anything that a game is played with. In a
 * picture that is made for a game, where the camera looks at a stall or a
 * table and not at Milo, all that is there belongs to it, and only what the
 * lens would all but touch is left out.
 */
export const LENS = { free: [2.6, 3.4], made: [0.6, 1] } as const;

/** So deep down that nothing grows there. */
export const NOWHERE = -1e4;

/**
 * How plants part for Milo. Whatever can sway and is within `reach` of him, in
 * metres, is pushed away from him and pressed down, most of all right where he
 * stands (from `full` on), and only as high up as he is himself. How far it
 * goes is `gives` times as much as it sways in the breeze, and never further
 * than `most`; down it goes by `down` times as much as aside, so that he can
 * be seen in a bush. Of a plant that stands further off than `far` nothing at
 * all is worked out but that.
 */
export const PARTS = { reach: 1.3, full: 0.4, high: [1.6, 2.3], gives: 6, most: 0.4, down: 1.3, trembles: 0.05, far: 4 } as const;

const real = (value: number) => value.toFixed(3);

/** How strongly Milo is felt by a corner of a plant that is `apart` from him along the ground and `high` above his feet, from 0 to 1. */
export const feltBy = (apart: string, high: string): string =>
  `( 1.0 - smoothstep( ${real(PARTS.full)}, ${real(PARTS.reach)}, ${apart} ) ) * smoothstep( -0.4, 0.0, ${high} ) * ( 1.0 - smoothstep( ${real(PARTS.high[0])}, ${real(PARTS.high[1])}, ${high} ) )`;

/** How far a corner that sways by `sway` gives way at the most, in metres. */
export const givesWay = (sway: string): string => `min( ${sway} * ${real(PARTS.gives)}, ${real(PARTS.most)} )`;

/** How many things can be swelling at the same time (see `logic/bumping.ts`). */
export const TOUCHED = 2;
/** Beyond a thing's own reach its swelling dies away within so many metres, so that what stands beside it is not torn. */
const SKIRT = 0.35;

/** How much of a thing's swelling a corner takes part in that is `apart` from its middle along the ground, from 0 to 1. */
export const partOf = (apart: string, reach: string): string => `( 1.0 - smoothstep( ${reach}, ${reach} + ${real(SKIRT)}, ${apart} ) )`;

/** Uniforms shared by every animated material; updated once per frame. */
export const sharedUniforms = {
  uTime: { value: 0 },
  /** Strength of the breeze: 1 normally, 0 on the lowest graphics setting. */
  uSway: { value: 1 },
  /**
   * What the camera is watching: x, y are its place on screen in drawing-buffer
   * pixels and z is its distance in front of the camera.
   */
  uFocus: { value: new THREE.Vector3(0, 0, 1e6) },
  /** Radius, in pixels, of the window kept clear around the focus. 0 switches it off. */
  uFocusRadius: { value: 0 },
  /** Height of the ground under the focus. Anything lower never hides it, so it stays solid. */
  uFocusFloor: { value: 0 },
  /** How near the lens things are gone, and from where on they are whole (see `LENS`). */
  uLens: { value: new THREE.Vector2(...LENS.free) },
  /** Where Milo is, for the plants round him: x, the height of his feet and z, and how much they tremble as he moves, from 0 to 1. Far below everything while he is nowhere. */
  uMilo: { value: new THREE.Vector4(0, NOWHERE, 0, 0) },
  /** What Milo has just bumped into: the middle of its foot, and how far it reaches from there. */
  uTouched: { value: Array.from({ length: TOUCHED }, () => new THREE.Vector4(0, NOWHERE, 0, 0)) },
  /** By how much of its size each of them is bigger just now; nothing for most of the time. */
  uSwells: { value: new Float32Array(TOUCHED) },
};

/**
 * The share of the window, from its middle outwards, in which scenery is all
 * but gone. From there to the window's edge it comes back by and by.
 */
export const SEE_THROUGH_CORE = 0.5;

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

/** How much is drawn of what stands so far before the lens, for a shader in which `depth` says how far, and `uLens` where things are gone and where they are whole. */
export const nearLens = (depth: string): string => `smoothstep( uLens.x, uLens.y, ${depth} )`;

/**
 * How much wider the window is right at the lens than at Milo. A crown halfway
 * between the two looks twice as big as one beside him, and a window of one
 * width was a small hole in it: he was in the hole, and the star he was after
 * was not.
 */
const WIDER = 1;

/** How much of the window round the focus lies over a fragment, from 0 to 1, for a shader in which `depth` says how far before the lens it is. */
export const seeThroughWindow = (depth: string, apart = "distance( gl_FragCoord.xy, uFocus.xy )", radius = "uFocusRadius", focus = "uFocus.z"): string =>
  `( 1.0 - smoothstep( ${SEE_THROUGH_CORE.toFixed(3)}, 1.0, ${apart} / ( ${radius} * ( 1.0 + ${WIDER.toFixed(2)} * max( 1.0 - ${depth} / ${focus}, 0.0 ) ) ) ) )`;

/**
 * Dithers away fragments that are in front of the lens or hiding the focus.
 * And whatever Milo has just bumped into swells a little and is itself again:
 * that is done here, by its place, because most things are part of one big
 * piece with all the others of their island and cannot move by themselves.
 */
export function addSeeThrough(shader: Shader): void {
  shader.uniforms.uFocus = sharedUniforms.uFocus;
  shader.uniforms.uFocusRadius = sharedUniforms.uFocusRadius;
  shader.uniforms.uFocusFloor = sharedUniforms.uFocusFloor;
  shader.uniforms.uLens = sharedUniforms.uLens;
  shader.uniforms.uTouched = sharedUniforms.uTouched;
  shader.uniforms.uSwells = sharedUniforms.uSwells;
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      uniform vec4 uTouched[ ${TOUCHED} ];
      uniform float uSwells[ ${TOUCHED} ];
      varying float vSeeHeight;`,
    )
    .replace(
      "#include <project_vertex>",
      /* glsl */ `#include <project_vertex>
      {
        vec4 seeWorld = vec4( transformed, 1.0 );
        #ifdef USE_BATCHING
          seeWorld = batchingMatrix * seeWorld;
        #endif
        #ifdef USE_INSTANCING
          seeWorld = instanceMatrix * seeWorld;
        #endif
        seeWorld = modelMatrix * seeWorld;
        vSeeHeight = seeWorld.y;
        for ( int i = 0; i < ${TOUCHED}; i ++ ) {
          if ( uSwells[ i ] > 0.0 ) {
            vec3 from = seeWorld.xyz - uTouched[ i ].xyz;
            mvPosition.xyz += mat3( viewMatrix ) * from * uSwells[ i ] * ${partOf("length( from.xz )", "uTouched[ i ].w")};
            gl_Position = projectionMatrix * mvPosition;
          }
        }
      }`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      uniform vec3 uFocus;
      uniform float uFocusRadius;
      uniform float uFocusFloor;
      uniform vec2 uLens;
      varying float vSeeHeight;`,
    )
    .replace(
      "#include <clipping_planes_fragment>",
      /* glsl */ `#include <clipping_planes_fragment>
      {
        float depth = vViewPosition.z;
        // Anything right in front of the lens melts away...
        float visible = ${nearLens("depth")};
        // ...and so does anything standing between the camera and its subject.
        float between = 1.0 - smoothstep( uFocus.z - 2.8, uFocus.z - 1.3, depth );
        if ( uFocusRadius > 0.0 ) {
          float window = ${seeThroughWindow("depth")};
          // Paths, mats and bridge decks lie under the subject's feet and never hide it.
          float above = smoothstep( uFocusFloor + 0.2, uFocusFloor + 0.7, vSeeHeight );
          visible = min( visible, 1.0 - between * window * above * 0.94 );
        }
        float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
        if ( visible <= grain ) discard;
      }`,
    );
}

export const solidMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
solidMaterial.name = "solid";

/**
 * What roads and paint on the ground are drawn with: the ground's own
 * material, pulled a hair nearer the eye than the ground it lies on, so that
 * from far off, where the two are too close together to tell apart, it is
 * always the road that shows.
 */
export const roadMaterial = solidMaterial.clone();
roadMaterial.name = "road";
roadMaterial.polygonOffset = true;
roadMaterial.polygonOffsetFactor = -1;
roadMaterial.polygonOffsetUnits = -1;

/**
 * What many thin coats of paint in one piece are drawn with. They lie only
 * millimetres over one another, too little for the depth of the picture to
 * tell apart from up in the air. So they leave no depth behind: the coat that
 * is laid last covers the ones before it, and whatever stands in front still
 * hides them all. A mesh of it takes `COATS_ORDER` as its `renderOrder`, to
 * be drawn after the ground.
 */
export const coatsMaterial = roadMaterial.clone();
coatsMaterial.name = "coats";
coatsMaterial.depthWrite = false;
export const COATS_ORDER = 1;

const propProgram = () => "prop-see-through-swells-3";

/** A material for something single that could block the view and has a look of its own, such as a cloud. It takes the same shader program as every other prop. */
export function newProp(name: string, look: THREE.MeshLambertMaterialParameters = {}): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, ...look });
  material.name = name;
  material.onBeforeCompile = addSeeThrough;
  material.customProgramCacheKey = propProgram;
  return material;
}

export const propMaterial = newProp("prop");

export const sceneryMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
sceneryMaterial.name = "scenery";
sceneryMaterial.onBeforeCompile = (shader) => {
  addSeeThrough(shader);
  shader.uniforms.uTime = sharedUniforms.uTime;
  shader.uniforms.uSway = sharedUniforms.uSway;
  shader.uniforms.uMilo = sharedUniforms.uMilo;
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      // x: how much the instance colour tints this vertex, y: how far it sways; less than nothing where only the wind moves it.
      attribute vec2 traits;
      uniform vec4 uMilo;
      uniform float uTime;
      uniform float uSway;`,
    )
    .replace(
      "#include <color_vertex>",
      /* glsl */ `
      #if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
        vColor = vec4( 1.0 );
      #endif
      #ifdef USE_COLOR
        vColor.rgb *= color;
      #endif
      #ifdef USE_INSTANCING_COLOR
        vColor.rgb *= mix( vec3( 1.0 ), instanceColor.rgb, traits.x );
      #endif`,
    )
    .replace(
      "#include <begin_vertex>",
      /* glsl */ `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float breeze = uTime * 1.7 + instanceMatrix[ 3 ].x * 0.37 + instanceMatrix[ 3 ].z * 0.29;
        transformed.x += sin( breeze ) * traits.y * uSway;
        transformed.z += cos( breeze * 0.83 ) * traits.y * uSway * 0.7;
        // Plants part for Milo.
        if ( traits.y > 0.0 && distance( instanceMatrix[ 3 ].xz, uMilo.xz ) < ${real(PARTS.far)} ) {
          vec3 at = ( instanceMatrix * vec4( transformed, 1.0 ) ).xyz;
          vec2 away = at.xz - uMilo.xz;
          float apart = length( away );
          float high = at.y - uMilo.y;
          float give = ${givesWay("traits.y")} * ${feltBy("apart", "high")};
          vec3 push = vec3( away.x / max( apart, 0.05 ), -${real(PARTS.down)}, away.y / max( apart, 0.05 ) ) * give;
          push.xz += vec2( sin( uTime * 17.0 + at.y * 5.0 + at.x * 3.0 ), cos( uTime * 14.0 + at.y * 4.0 + at.z * 3.0 ) ) * give * uMilo.w * ${real(PARTS.trembles / PARTS.most)};
          // The same way as the plant itself sees it, which is turned and is bigger or smaller.
          mat3 own = mat3( instanceMatrix );
          transformed += vec3( dot( own[ 0 ], push ) / dot( own[ 0 ], own[ 0 ] ), dot( own[ 1 ], push ) / dot( own[ 1 ], own[ 1 ] ), dot( own[ 2 ], push ) / dot( own[ 2 ], own[ 2 ] ) );
        }
      #endif`,
    );
};
sceneryMaterial.customProgramCacheKey = () => "scenery-tint-sway-parts-see-through-swells-4";

/** Unlit and always bright: signs above friends' heads and mini-game highlights. */
export const signMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
signMaterial.name = "sign";

/** The note over a little one who calls is there to show the way to it, so it shows through whatever that one hides behind. */
export const noteMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false, depthWrite: false, transparent: true });
noteMaterial.name = "note";

/** Stars glow a little even in the shade. */
export const starMaterial = new THREE.MeshLambertMaterial({
  color: STAR.body,
  emissive: STAR.edge,
  emissiveIntensity: 0.55,
});
starMaterial.name = "star";

let glowTexture: THREE.Texture | null = null;

/** A soft round gradient, drawn once on a small canvas. Used for halos and blob shadows. */
export function getGlowTexture(): THREE.Texture {
  if (glowTexture) return glowTexture;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.35, "rgba(255,255,255,0.55)");
  gradient.addColorStop(0.7, "rgba(255,255,255,0.14)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  glowTexture = new THREE.CanvasTexture(canvas);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

/**
 * A white picture, as big as `size` pixels square, as solid at each point as
 * `shade` says there, from 0 (clear) to 1 (solid): `shade` is given the point
 * as (u, v), each from -1 at one edge of the picture to 1 at the other, u
 * across it and v up it. Tinted by the colour of the material it is on, it
 * makes a soft shadow of a shape of its own.
 */
export function shadeTexture(shade: (u: number, v: number) => number, size = 64): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(size, size);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const i = (row * size + column) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
      image.data[i + 3] = Math.round(clamp(shade(((column + 0.5) / size) * 2 - 1, 1 - ((row + 0.5) / size) * 2), 0, 1) * 255);
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** What is drawn with soft edges on a flat square: a shadow on the ground, or what is left to see of a propeller that goes round quickly. */
export function softMaterial(name: string, shade: (u: number, v: number) => number, look: THREE.MeshBasicMaterialParameters): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ map: shadeTexture(shade, 128), transparent: true, depthWrite: false, ...look });
  material.name = name;
  return material;
}

let haloMaterial: THREE.MeshBasicMaterial | null = null;

/** Additive glow for stars and sparkles. */
export function getHaloMaterial(): THREE.MeshBasicMaterial {
  if (!haloMaterial) {
    haloMaterial = new THREE.MeshBasicMaterial({
      map: getGlowTexture(),
      color: STAR.glow,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    haloMaterial.name = "halo";
  }
  return haloMaterial;
}

let blobShadowMaterial: THREE.MeshBasicMaterial | null = null;

/** How far above the ground a blob shadow lies: over anything painted on the ground, such as a road. */
export const BLOB_SHADOW_LIFT = 0.04;

/** How strongly a blob shadow's colour lies over the ground at its darkest, in its middle. */
export const BLOB_SHADOW_OPACITY = 0.38;

/**
 * How big a blob shadow is, as a share of its size on the ground, under
 * something `height` metres up: smaller the higher it goes, down to a little
 * over half its size four metres up, and no smaller.
 */
export function blobSize(height: number): number {
  return 1 - clamp(height / 4, 0, 1) * 0.45;
}

/** A soft dark spot under characters; the only shadow on the lowest graphics setting. */
export function getBlobShadowMaterial(): THREE.MeshBasicMaterial {
  if (!blobShadowMaterial) {
    blobShadowMaterial = new THREE.MeshBasicMaterial({
      map: getGlowTexture(),
      color: "#24503a",
      transparent: true,
      opacity: BLOB_SHADOW_OPACITY,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    blobShadowMaterial.name = "blob-shadow";
  }
  return blobShadowMaterial;
}

/** What a bubble is painted in: where it faces the eye, its outline, the band inside that, and the light on it. */
export interface BubbleColours {
  tint: string;
  edge: string;
  rim: string;
  shine: string;
}

/**
 * Clear glass, drawn like a bubble in a picture book: all but invisible where
 * it faces the eye, and from its edge inwards a thin outline, a band of white
 * light, a curved streak of light along the top left and a small round window
 * of light, wherever the camera is. `solid` is how much of its tint is to be
 * seen in its middle. It is drawn after everything solid and never hides what
 * is behind it, and any number of bubbles can be drawn at once.
 */
export function bubbleMaterial(colours: BubbleColours, solid = 0.05): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTint: { value: new THREE.Color(colours.tint) },
        uEdge: { value: new THREE.Color(colours.edge) },
        uRim: { value: new THREE.Color(colours.rim) },
        uShine: { value: new THREE.Color(colours.shine) },
        uSolid: { value: solid },
      },
    ]),
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vNormal;
      varying vec3 vToEye;
      void main() {
        vec4 placed = vec4( position, 1.0 );
        vec3 looks = normal;
        #ifdef USE_INSTANCING
          placed = instanceMatrix * placed;
          // A bubble is as wide as it is high: turning its normals is enough.
          looks = mat3( instanceMatrix ) * looks;
        #endif
        vec4 mvPosition = modelViewMatrix * placed;
        vNormal = normalize( normalMatrix * looks );
        vToEye = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTint;
      uniform vec3 uEdge;
      uniform vec3 uRim;
      uniform vec3 uShine;
      uniform float uSolid;
      #include <common>
      #include <fog_pars_fragment>
      varying vec3 vNormal;
      varying vec3 vToEye;
      void main() {
        vec3 normal = normalize( vNormal );
        // 1 where the glass faces the eye, 0 at its edge.
        float facing = clamp( dot( normal, normalize( vToEye ) ), 0.0, 1.0 );
        float edge = 1.0 - smoothstep( 0.22, 0.32, facing );
        float band = 1.0 - smoothstep( 0.32, 0.62, facing );
        float streak = smoothstep( 0.8, 0.88, dot( normal, normalize( vec3( -0.6, 0.72, 0.36 ) ) ) ) * ( 1.0 - smoothstep( 0.55, 0.72, facing ) );
        float spot = smoothstep( 0.962, 0.978, dot( normal, normalize( vec3( -0.36, 0.42, 0.83 ) ) ) );
        float shine = max( streak, spot );
        vec3 colour = mix( mix( mix( uTint, uRim, band ), uEdge, edge ), uShine, shine );
        float alpha = max( max( uSolid, 0.5 * band ), max( 0.85 * edge, 0.9 * shine ) );
        gl_FragColor = vec4( colour, alpha );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    fog: true,
  });
}

let glassMaterial: THREE.ShaderMaterial | null = null;

/** What Milo's bubble helmet is made of. */
export function getGlassMaterial(): THREE.ShaderMaterial {
  if (!glassMaterial) {
    glassMaterial = bubbleMaterial(GLASS);
    glassMaterial.name = "glass";
  }
  return glassMaterial;
}

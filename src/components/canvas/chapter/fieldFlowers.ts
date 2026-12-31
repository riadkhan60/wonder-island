/**
 * The flowers of Friendship Field as they are drawn. There are far too many
 * for each of them to be a thing of its own, so the ground itself is painted
 * with them, pixel by pixel: near the camera every one is a little blossom
 * with petals and a heart, and farther off, where they would be too small to
 * be told apart, they run together into the colours of the picture they
 * make. Among them stand some that are real, in a carpet that goes along with
 * the camera: a flower that leaves it behind comes back into it in front.
 *
 * Where nothing is open yet there are buds, each with a hint of its colour.
 */
import * as THREE from "three";
import type { QualityTier } from "@/game/config/quality";
import { TAU, smoothstep } from "@/game/core/math";
import { createRng } from "@/game/core/rng";
import { COAST_WAVES, GROUND } from "@/game/chapter/fieldGround";
import { FIELD, FIELD_WORLD, OBSTACLES } from "@/game/chapter/fieldPlaces";
import { pictureOf } from "@/game/chapter/flowerPictures";
import type { Point2 } from "@/game/world/types";
import { sharedUniforms } from "../lib/materials";
import { BEACH, SAND } from "./fieldPalette";
import { RAINBOW, fieldUniforms } from "./flowerSheets";

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

/** A number and a colour, written the way a shader wants them. */
const real = (value: number) => (Number.isInteger(value) ? value.toFixed(1) : String(value));
const colour = (hex: string) => {
  const { r, g, b } = new THREE.Color(hex);
  return `vec3( ${[r, g, b].map((part) => part.toFixed(4)).join(", ")} )`;
};

/** What the leaves round a bud are, and the stems of those that stand; and the hearts of the flowers: golden, or orange in a flower that is yellow itself. */
const [LEAF, STEM, HEART, HEART_OF_YELLOW] = ["#57ab4f", "#4f9f4b", "#ffc531", "#e2701f"].map(colour);
/** From high above, the eyes in a picture are all but black. Nobody has ever seen a flower like that: near by it is a deep violet. */
const DEEP = "#7d55ae";
const VIOLET = colour(DEEP);
/** How bright a colour is, from 0 to 1; and between which two of them that violet goes over into the colour itself. */
const BRIGHT = { red: 0.2126, green: 0.7152, blue: 0.0722, from: 0.03, to: 0.13 } as const;
const [SAND_DRY, SAND_WET] = [SAND.dry, SAND.wet].map(colour);

/** The flowers at any place of the field: what colour they have, and how far they are open; below nothing where none grow. */
const FLOWERS_AT = /* glsl */ `
  uniform sampler2D uBloom;
  uniform sampler2D uPicture;
  uniform float uRainbow;

  vec4 flowersAt( vec2 at ) {
    float far = length( at );
    vec2 sheet = at / ${real(2 * FIELD.flowers)} + 0.5;
    if ( far < ${real(FIELD.flowers + 0.3)} ) return vec4( texture( uPicture, sheet ).rgb, texture( uBloom, sheet ).r );
    if ( uRainbow <= 0.0 || far < ${real(RAINBOW.from)} || far > ${real(RAINBOW.to)} ) return vec4( 0.0, 0.0, 0.0, -1.0 );
    // The rainbow opens from the far side of the field both ways round it.
    float round = abs( atan( at.x, -at.y ) ) * ${(1 / Math.PI).toFixed(6)};
    float band = ( far - ${real(RAINBOW.from)} ) * ${real(RAINBOW.colours.length / (RAINBOW.to - RAINBOW.from))};
    vec3 color = ${RAINBOW.colours.map((hex, i) => (i < RAINBOW.colours.length - 1 ? `band < ${real(i + 1)} ? ${colour(hex)} : ` : colour(hex))).join("")};
    float open = 1.0 - smoothstep( uRainbow * 1.12 - 0.12, uRainbow * 1.12, round );
    return vec4( color, open > 0.0 ? open : -1.0 );
  }

  /** What a flower of a colour of the picture looks like to somebody who stands beside it. */
  vec3 petalOf( vec3 color ) {
    return mix( ${VIOLET}, color, 0.2 + 0.8 * smoothstep( ${BRIGHT.from}, ${BRIGHT.to}, dot( color, vec3( ${BRIGHT.red}, ${BRIGHT.green}, ${BRIGHT.blue} ) ) ) );
  }

  vec3 heartOf( vec3 petal ) {
    return petal.b < 0.4 * petal.g && petal.g > 0.35 * petal.r ? ${HEART_OF_YELLOW} : ${HEART};
  }
`;

/** The same for whatever has the colour of the flowers at a place without being one: which it is while the how-manieth picture grows. */
export function petalsAt(nth: number, { x, z }: Point2): string {
  const painted = new THREE.Color(pictureOf(nth).at(x / FIELD.flowers, -z / FIELD.flowers));
  const bright = BRIGHT.red * painted.r + BRIGHT.green * painted.g + BRIGHT.blue * painted.b;
  return `#${new THREE.Color(DEEP).lerp(painted, 0.2 + 0.8 * smoothstep(BRIGHT.from, BRIGHT.to, bright)).getHexString()}`;
}

function shareFlowers(shader: Shader): void {
  Object.assign(shader.uniforms, fieldUniforms, { uTime: sharedUniforms.uTime, uSway: sharedUniforms.uSway });
}

// ---------------------------------------------------------------------------
// The ground
// ---------------------------------------------------------------------------

/**
 * Two layers of blossoms over each other, each in squares of its own that are
 * turned against the other's, so that no pattern is to be seen: so many
 * squares to a metre, how big a blossom is, and which way they lie.
 */
const LAYERS = [
  { many: 2, big: 0.2, turn: 0.35, salt: 0 },
  { many: 2.3, big: 0.178, turn: 1.27, salt: 57 },
] as const;
/** How many metres of ground there are to a pixel where single blossoms begin to run together, and where nothing is left of them. */
const FAR = { from: 0.045, to: 0.15 } as const;

/** Farther off they are drawn as tufts, in two layers too: so many metres apart, and which way they lie. */
const TUFTS = [
  { apart: 0.83, turn: 0.54, salt: 91 },
  { apart: 0.66, turn: 1.43, salt: 23 },
] as const;
/** Each tuft has the colour of a spot up to so many metres off: by a wave that a whole patch follows, and by chance. */
const DRIFT = { near: 0.9, wide: 0.5 } as const;

export const groundMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
groundMaterial.name = "field-ground";
groundMaterial.customProgramCacheKey = () => "field-ground-5";
groundMaterial.onBeforeCompile = (shader) => {
  shareFlowers(shader);
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      varying vec3 vFieldAt;`,
    )
    .replace(
      "#include <begin_vertex>",
      /* glsl */ `#include <begin_vertex>
      vFieldAt = transformed;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      varying vec3 vFieldAt;
      uniform float uTime;
      uniform float uSway;
      ${FLOWERS_AT}

      vec3 chanceOf( vec2 id ) {
        return fract( sin( vec3( dot( id, vec2( 27.17, 61.73 ) ), dot( id, vec2( 49.51, 33.31 ) ), dot( id, vec2( 71.93, 18.47 ) ) ) ) * 4375.85 );
      }

      /**
       * One layer of tufts, laid over a colour. Each asks for its flowers at a spot of its own a little way off, so that
       * neither the squares they open in nor those of the picture show a straight edge.
       */
      vec3 tufts( vec3 under, vec2 at, float wide, vec2 along, float many, float salt, float wind ) {
        vec2 square = vec2( dot( at, along ), dot( at, vec2( -along.y, along.x ) ) ) * many;
        vec3 chance = chanceOf( floor( square ) + salt );
        vec2 drift = ${real(DRIFT.near)} * ( chance.xy - 0.5 ) + ${real(DRIFT.wide)} * vec2( sin( at.y * 1.3 + 1.7 * sin( at.x * 0.7 ) ), sin( at.x * 1.1 + 1.9 * sin( at.y * 0.8 ) ) );
        vec4 flowers = flowersAt( at + drift );
        float full = 1.0 - smoothstep( 0.24, 0.42, length( fract( square ) - 0.5 - 0.34 * ( chance.yz - 0.5 ) ) );
        // Where a whole tuft is smaller than a pixel, all of them run together.
        full = mix( 0.16 + 0.8 * full, 0.6, smoothstep( 0.2, 0.55, wide ) );
        return mix( under, flowers.rgb * ( 0.98 + 0.12 * ( chance.x - 0.5 ) + 0.025 * wind ), max( 0.0, flowers.a ) * full );
      }

      /** One layer of blossoms and buds, laid over a colour. A pixel is so many metres wide. */
      vec3 blossoms( vec3 under, vec2 at, float wide, vec2 along, float many, float big, float salt ) {
        vec2 across = vec2( -along.y, along.x );
        vec2 square = vec2( dot( at, along ), dot( at, across ) ) * many;
        vec2 id = floor( square );
        vec3 chance = chanceOf( id + salt );
        vec2 off = ( square - id - 0.5 - ( chance.xy - 0.5 ) * 0.3 ) / many;
        vec4 flowers = flowersAt( at - along * off.x - across * off.y );
        if ( flowers.a < 0.0 ) return under;
        // Each has a time of its own to open.
        float open = smoothstep( chance.z * 0.62, chance.z * 0.62 + 0.36, flowers.a );
        float out_ = length( off );
        float soft = max( wide * 0.6, 0.007 );
        // Five petals: the cosine of five times the angle, without asking for the angle.
        vec2 turned = vec2( cos( chance.x * 6.283 ), sin( chance.x * 6.283 ) );
        float c = dot( off, turned ) / max( out_, 0.001 );
        float five = c * ( 5.0 + c * c * ( 16.0 * c * c - 20.0 ) );
        // As a bud it lies between three leaves, like clover.
        float three = c * ( 4.0 * c * c - 3.0 );
        float size = mix( 0.095 * ( 0.72 + 0.28 * three ), big * ( 0.8 + 0.2 * five ) * ( 0.86 + 0.28 * chance.y ), open );
        // A breath of shade under it, away from the sun.
        float shade = 1.0 - smoothstep( size * 0.7, size * 1.3 + 0.02, length( off - vec2( 0.022, 0.03 ) ) );
        vec3 color = under * ( 1.0 - shade * 0.24 * open );
        vec3 own = petalOf( flowers.rgb );
        vec3 bud = mix( ${LEAF}, own, 0.8 * ( 1.0 - smoothstep( 0.03 - soft, 0.03 + soft, out_ ) ) );
        vec3 petal = mix( bud, own * ( 0.8 + 0.26 * min( 1.0, out_ / big ) ), open );
        petal = mix( petal, heartOf( own ), open * ( 1.0 - smoothstep( big * 0.27 - soft, big * 0.27 + soft, out_ ) ) );
        return mix( color, petal, 1.0 - smoothstep( size - soft, size + soft, out_ ) );
      }`,
    )
    .replace(
      "#include <color_fragment>",
      /* glsl */ `#include <color_fragment>
      {
        vec2 at = vFieldAt.xz;
        vec4 flowers = flowersAt( at );
        float open = max( 0.0, flowers.a );
        float wide = max( length( dFdx( at ) ), length( dFdy( at ) ) );
        // Not quite even anywhere, as nothing is that grows: in dabs as big as a cushion, lighter ones and darker ones.
        vec2 square = at * 1.07 + 0.31 * at.yx;
        vec3 chance = chanceOf( floor( square ) );
        float dab = ( 2.0 * chance.z - 1.0 ) * ( 1.0 - smoothstep( 0.2, 0.52, length( fract( square ) - 0.5 - 0.3 * ( chance.xy - 0.5 ) ) ) ) * ( 1.0 - smoothstep( 0.3, 0.6, wide ) );
        // And the wind strokes all of it in wide soft waves.
        float wind = sin( at.x * 0.13 - at.y * 0.09 - uTime * uSway * 0.9 + 1.9 * sin( at.y * 0.06 + 0.2 * uTime * uSway ) );
        vec3 grass = diffuseColor.rgb * ( 1.0 + 0.05 * dab + 0.03 * wind );
        // The beach has an edge of its own, much finer than the squares of the ground.
        float far = length( at );
        if ( far > ${real(BEACH * GROUND.islandRadius - 4)} ) {
          float way = atan( at.y, at.x );
          float coast = ${real(GROUND.islandRadius)}${COAST_WAVES.map(([high, often, from]) => ` + ${real(high)} * sin( ${real(often)} * way + ${real(from)} )`).join("")};
          vec3 sand = mix( ${SAND_DRY}, ${SAND_WET}, smoothstep( 0.16, -0.02, vFieldAt.y ) ) * ( 1.0 + 0.03 * dab );
          grass = mix( grass, sand, smoothstep( ${real(BEACH - 0.004)}, ${real(BEACH + 0.004)}, far / coast + 0.004 * sin( way * 61.0 ) + 0.002 * sin( way * 143.0 ) ) * smoothstep( -0.62, -0.5, vFieldAt.y ) );
        }
        // Afar the flowers stand in tufts, with green between them, in two layers as well: one alone lies there like a net.
        vec3 afar = grass;
${TUFTS.map(({ apart, turn, salt }) => `        afar = tufts( afar, at, wide, vec2( ${Math.cos(turn).toFixed(5)}, ${Math.sin(turn).toFixed(5)} ), ${real(1 / apart)}, ${real(salt)}, wind );`).join("\n")}
        float apart_ = 1.0 - smoothstep( ${real(FAR.from)}, ${real(FAR.to)}, wide );
        if ( apart_ > 0.0 ) {
          // Between the blossoms there are leaves.
          vec3 near = mix( grass * ( 1.0 - 0.16 * open ), petalOf( flowers.rgb ), open * 0.1 );
${LAYERS.map(({ many, big, turn, salt }) => `          near = blossoms( near, at, wide, vec2( ${Math.cos(turn).toFixed(5)}, ${Math.sin(turn).toFixed(5)} ), ${real(many)}, ${real(big)}, ${real(salt)} );`).join("\n")}
          afar = mix( afar, near, apart_ );
        }
        diffuseColor.rgb = afar;
      }`,
    );
};

// ---------------------------------------------------------------------------
// The flowers that stand
// ---------------------------------------------------------------------------

/** How tall a flower's stem is when it is open and as a bud, how far its petals reach, and how many there are. */
const FLOWER = { tall: 0.33, bud: 0.15, reach: 0.24, petals: 5 } as const;
/** What a corner belongs to: to what is green, to a petal, or to the heart. */
const [GREEN, PETAL, MIDDLE] = [0, 1, 2];

/**
 * One flower in white and grey, open; `closed` says where each of its corners
 * is as long as it is a bud, and `tone` what it belongs to. It is lit from
 * above whichever way a petal points, as the ground is that it grows from.
 */
export function buildStandingFlower(): THREE.BufferGeometry {
  const [open, closed, tones, greys, normals]: number[][] = [[], [], [], [], []];
  const indices: number[] = [];
  /** One corner: where it is when the flower is open and when it is not (how far out, how high up, which way), and how light it is. */
  const corner = (tone: number, grey: number, way: number, [out, up]: readonly [number, number], [outClosed, upClosed]: readonly [number, number], wayClosed = way): number => {
    open.push(out * Math.sin(way), up, out * Math.cos(way));
    closed.push(outClosed * Math.sin(wayClosed), upClosed, outClosed * Math.cos(wayClosed));
    tones.push(tone);
    greys.push(grey, grey, grey);
    const tilt = tone === PETAL ? 0.3 : 0;
    const long = Math.hypot(tilt, 1);
    normals.push((tilt * Math.sin(way)) / long, 1 / long, (tilt * Math.cos(way)) / long);
    return tones.length - 1;
  };
  const { tall, bud, reach, petals } = FLOWER;
  // The stem: two blades across each other, with their feet in the ground.
  for (const way of [0.4, 0.4 + Math.PI / 2]) {
    const foot = [way, way + Math.PI].map((side) => corner(GREEN, 0.72, side, [0.016, -0.08], [0.016, -0.08]));
    indices.push(...foot, corner(GREEN, 1, way, [0, tall], [0, bud + 0.02]));
  }
  // The petals: each a kite that lies back when the flower is open and stands up round its heart when it is not.
  for (let i = 0; i < petals; i++) {
    const way = (i / petals) * TAU;
    const [root, right, tip, left] = [
      corner(PETAL, 0.78, way, [0.028, tall], [0.012, bud]),
      corner(PETAL, 1, way + 0.44, [reach * 0.74, tall + 0.03], [0.058, bud + 0.05], way + 0.5),
      corner(PETAL, 1.06, way, [reach, tall + 0.012], [0.006, bud + 0.13]),
      corner(PETAL, 1, way - 0.44, [reach * 0.74, tall + 0.03], [0.058, bud + 0.05], way - 0.5),
    ];
    indices.push(root, left, tip, root, tip, right);
  }
  // The heart.
  const top = corner(MIDDLE, 1.1, 0, [0, tall + 0.05], [0, bud + 0.04]);
  const rim = [0, 1, 2, 3].map((i) => corner(MIDDLE, 0.92, (i / 4) * TAU, [0.056, tall + 0.014], [0.01, bud + 0.02]));
  rim.forEach((one, i) => indices.push(top, one, rim[(i + 1) % rim.length]));

  const geometry = new THREE.BufferGeometry();
  const set = (name: string, values: number[], size: number) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  set("position", open, 3);
  set("closed", closed, 3);
  set("normal", normals, 3);
  set("color", greys, 3);
  set("tone", tones, 1);
  geometry.setIndex(indices);
  return geometry;
}

/**
 * The carpet is a square so many metres wide, and its middle lies so many
 * metres in front of Milo. From this share of the way to its edge on the
 * flowers in it get smaller, until there are none; and so they do from so many
 * metres from the camera to so many, for farther off only their stems would
 * be seen on the painted ones.
 */
export const CARPET = { wide: 44, ahead: 6, thins: 0.8, far: [25, 38] } as const;

/** How many flowers stand in the carpet. */
export const flowersInCarpet = (tier: QualityTier): number => ({ low: 520, medium: 1150, high: 1800 })[tier];

/** So many flowers strewn over a carpet: where in it each belongs, and by chance how it is turned, how big it is and how early it opens. */
export function buildCarpet(many: number): THREE.InstancedBufferGeometry {
  const flower = buildStandingFlower();
  const carpet = new THREE.InstancedBufferGeometry();
  carpet.setIndex(flower.index);
  for (const [name, attribute] of Object.entries(flower.attributes)) carpet.setAttribute(name, attribute);
  const rng = createRng(33);
  const [home, own] = [new Float32Array(many * 2), new Float32Array(many * 3)];
  for (let i = 0; i < many; i++) {
    // One after the other they fill the square evenly, however many there are; and none stands exactly where it would.
    for (const [axis, step] of [0.7548776662, 0.569840291].entries()) home[i * 2 + axis] = ((((0.5 + (i + 1) * step + (rng() - 0.5) * 0.012) % 1) + 1) % 1) * CARPET.wide;
    own.set([rng(), rng(), rng()], i * 3);
  }
  carpet.setAttribute("home", new THREE.InstancedBufferAttribute(home, 2));
  carpet.setAttribute("own", new THREE.InstancedBufferAttribute(own, 3));
  carpet.instanceCount = many;
  return carpet;
}

/** Where the middle of the carpet lies while the camera looks this way: ahead, for there is more to be seen than behind. */
export function middleOfCarpet(milo: Point2, yaw: number, out: THREE.Vector2): THREE.Vector2 {
  return out.set(milo.x + CARPET.ahead * Math.sin(yaw), milo.z + CARPET.ahead * Math.cos(yaw));
}

/** How high the ground is, for the graphics card to look up: a pixel for each corner of its squares. */
export function groundTexture(): THREE.DataTexture {
  const { segments, heights } = FIELD_WORLD.heightGrid();
  const texture = new THREE.DataTexture(Uint16Array.from(heights, (height) => THREE.DataUtils.toHalfFloat(height)), segments + 1, segments + 1, THREE.RedFormat, THREE.HalfFloatType);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

/** What only the carpet is given: where its middle is and where Milo is, and how high the ground is. */
export const carpetUniforms = {
  uMiddle: { value: new THREE.Vector2() },
  uMilo: { value: new THREE.Vector2() },
  uHeights: { value: null as THREE.Texture | null },
};

const { size, segments } = FIELD_WORLD.config;
const cell = size / segments;

export const carpetMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
carpetMaterial.name = "field-carpet";
carpetMaterial.customProgramCacheKey = () => "field-carpet-3";
carpetMaterial.onBeforeCompile = (shader) => {
  shareFlowers(shader);
  Object.assign(shader.uniforms, carpetUniforms);
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      attribute vec2 home;
      attribute vec3 own;
      attribute vec3 closed;
      attribute float tone;
      uniform vec2 uMiddle;
      uniform vec2 uMilo;
      uniform sampler2D uHeights;
      uniform float uTime;
      uniform float uSway;
      ${FLOWERS_AT}`,
    )
    .replace(
      "#include <color_vertex>",
      /* glsl */ `
      // Of all the places where this flower would stand if there were carpets everywhere, the one in the carpet round the middle.
      vec2 stands = home + ${real(CARPET.wide)} * floor( ( uMiddle - home ) / ${real(CARPET.wide)} + 0.5 );
      vec4 flowers = flowersAt( stands );
      float open = smoothstep( own.z * 0.6, own.z * 0.6 + 0.4, flowers.a );
      vec2 rim = abs( stands - uMiddle ) / ${real(CARPET.wide / 2)};
      float grown = flowers.a < 0.0 ? 0.0 : ( 0.78 + 0.5 * own.y ) * ( 1.0 - smoothstep( ${real(CARPET.thins)}, 1.0, max( rim.x, rim.y ) ) );
      grown *= 1.0 - smoothstep( ${CARPET.far.map(real).join(", ")}, distance( cameraPosition, vec3( stands.x, 2.0, stands.y ) ) );
      // None comes up through what stands on the field, and round Milo they bow down.
${OBSTACLES.map(({ x, z, radius }) => `      grown *= smoothstep( ${real(radius * 0.9)}, ${real(radius * 0.9 + 0.3)}, distance( stands, vec2( ${real(x)}, ${real(z)} ) ) );`).join("\n")}
      float bows = 1.0 - 0.6 * ( 1.0 - smoothstep( 0.35, 1.0, distance( stands, uMilo ) ) );
      vec3 petal = mix( ${LEAF}, petalOf( flowers.rgb ), 0.7 + 0.3 * open );
      vColor = vec4( color * ( tone < 0.5 ? ${STEM} : tone < 1.5 ? petal : mix( petal, heartOf( petal ), open ) ), 1.0 );
      vec2 turn_ = vec2( cos( own.x * 6.283 ), sin( own.x * 6.283 ) );
      mat2 turning = mat2( turn_.x, -turn_.y, turn_.y, turn_.x );`,
    )
    .replace(
      "#include <beginnormal_vertex>",
      /* glsl */ `
      vec3 objectNormal = normal;
      objectNormal.xz = turning * objectNormal.xz;`,
    )
    .replace(
      "#include <begin_vertex>",
      /* glsl */ `
      vec3 transformed = mix( closed, position, open ) * grown;
      transformed.xz = turning * transformed.xz;
      transformed.y *= bows;
      // They nod in the breeze, one after the other as it goes over the field.
      float breeze = uTime * 1.7 + stands.x * 0.37 + stands.y * 0.29;
      transformed.xz += vec2( sin( breeze ), 0.7 * cos( breeze * 0.83 ) ) * max( 0.0, transformed.y ) * 0.16 * uSway;
      transformed += vec3( stands.x, texture( uHeights, ( stands + ${real(size / 2 + cell / 2)} ) / ${real(size + cell)} ).r, stands.y );`,
    );
  // Lit from above on both of its sides: whoever sees a petal from below is not to see it in the dark.
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <normal_fragment_begin>",
    /* glsl */ `
      vec3 normal = normalize( vNormal );
      vec3 nonPerturbedNormal = normal;`,
  );
};

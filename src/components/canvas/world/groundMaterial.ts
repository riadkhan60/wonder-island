/**
 * What the ground of the islands is drawn with: a plain matt material that
 * works out, pixel by pixel, where the top of the ground is worn away (see
 * worlds/layers.ts), and lays the grain over both layers (see groundGrain.ts).
 */
import * as THREE from "three";
import { lerp } from "@/game/core/math";
import type { Soil } from "../worlds/types";
import { PATH_HALF } from "../worlds/layers";
import { GRAIN_SIZE, grainPixels } from "./groundGrain";

/** How many metres of ground one copy of the grain covers: near by, and spread wide for big soft patches. They share no measure, so no pattern shows. */
const COVERS = { near: 4.6, wide: 27 };

/** How ragged an edge is: so many metres the clouds, the near clouds and the blades move it to and fro. */
const RAGGED = { wide: 0.8, near: 0.6, blades: 0.1 };
/** How many metres into the grass the shade reaches that lies along an edge. */
const SHADE = 0.34;
/** The edge of a footpath is trodden, and so much calmer: only this share of it is ragged. */
const TRODDEN = 0.3;
/** How wide the border of a footpath is, in metres. It lies on the path itself, along both of its edges. */
export const BORDER = 0.22;
/** Further than so many metres from an edge nothing of it is to be seen: neither its raggedness nor its shade. */
export const EDGE_REACH = (RAGGED.wide + RAGGED.near + RAGGED.blades) / 2 + SHADE;

/**
 * How far a corner's distance to a path, mixed from corner to corner, falls
 * short at most where the path ends in a round (metres). The way to the path
 * is right there, but means nothing halfway between two paths, where it turns
 * about from one corner to the next: so it counts only within this much.
 */
const ROUNDER = 0.3;

/** How many metres a point is inside of a footpath, as the ground's shader works it out: from the way across the path, as far as that may be trusted (`alone`), and from how far inside its corners are. */
export const insideTrail = (acrossX: number, acrossZ: number, inside: number, alone: number): number =>
  lerp(inside, Math.min(PATH_HALF - Math.hypot(acrossX, acrossZ), inside + ROUNDER), alone);

let grain: THREE.DataTexture | null = null;

/** The grain as the graphics card takes it. All islands share it; it is small, and stays. */
export function grainTexture(): THREE.DataTexture {
  if (grain) return grain;
  grain = new THREE.DataTexture(grainPixels(), GRAIN_SIZE, GRAIN_SIZE, THREE.RGBAFormat);
  grain.name = "grain";
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  return grain;
}

/** Has the grain read so many times over where it is seen at a slant, as nearly all of the ground is (see `grainReads` in config/quality.ts). */
export function readGrain(times: number): void {
  const texture = grainTexture();
  if (texture.anisotropy === times) return;
  texture.anisotropy = times;
  texture.needsUpdate = true;
}

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

const real = (value: number) => value.toFixed(5);

/** Adds the two layers and the grain to a material of the ground, which then takes `color` with the share of grass as a fourth part, and `under`. */
export function addLayers(shader: Shader, soil: THREE.IUniform<THREE.Vector3>, border: THREE.IUniform<THREE.Vector4>): void {
  shader.uniforms.uGrain = { value: grainTexture() };
  shader.uniforms.uSoil = soil;
  shader.uniforms.uBorder = border;
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      attribute vec4 under;
      attribute vec4 trail;
      varying vec4 vUnder;
      varying vec4 vTrail;
      varying vec2 vLies;`,
    )
    .replace(
      "#include <begin_vertex>",
      /* glsl */ `#include <begin_vertex>
      vUnder = under;
      vTrail = trail;
      vLies = transformed.xz;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      uniform sampler2D uGrain;
      // How strongly bare soil shows ripples and pebbles, and what is worn away its pebbles.
      uniform vec3 uSoil;
      // The colour of the border along the footpaths, and how wide it is.
      uniform vec4 uBorder;
      varying vec4 vUnder;
      varying vec4 vTrail;
      varying vec2 vLies;`,
    )
    .replace(
      "#include <color_fragment>",
      /* glsl */ `
      {
        vec4 near = texture2D( uGrain, vLies * ${real(1 / COVERS.near)} ) - 0.5;
        float wide = texture2D( uGrain, vLies.yx * ${real(1 / COVERS.wide)} + 0.37 ).b - 0.5;
        // How far inside the edge of what is worn away, the edge being ragged.
        float footpath = smoothstep( -0.5, 0.0, vTrail.z - vUnder.a );
        float ragged = wide * ${real(RAGGED.wide)} + near.b * ${real(RAGGED.near)} + near.r * ${real(RAGGED.blades)};
        float trodden = mix( vTrail.z, min( ${real(PATH_HALF)} - length( vTrail.xy ), vTrail.z + ${real(ROUNDER)} ), vTrail.w );
        float edge = mix( vUnder.a + ragged, trodden + ragged * ${real(TRODDEN)}, footpath );
        float soft = max( fwidth( edge ), 0.03 );
        float worn = smoothstep( -1.0, 1.0, edge / soft );
        float soil = dot( near.ag, uSoil.xy );
        vec3 top = vColor.rgb * ( 1.0 + mix( soil, near.r * 0.26, vColor.a ) + wide * 0.14 );
        // The top stands a finger's breadth higher, and throws a little shade where it ends.
        top *= 1.0 - 0.2 * vColor.a * smoothstep( ${real(-SHADE)}, 0.0, edge );
        float bordered = footpath * step( 0.001, uBorder.w ) * ( 1.0 - smoothstep( -1.0, 1.0, ( edge - uBorder.w ) / soft ) );
        vec3 low = mix( vUnder.rgb, uBorder.rgb, bordered ) * ( 1.0 + near.g * uSoil.z + near.b * 0.1 );
        low *= 1.0 - 0.1 * ( 1.0 - smoothstep( 0.0, 0.22, edge ) );
        diffuseColor.rgb *= mix( top, low, worn );
      }`,
    );
}

const groundProgram = () => "ground-3";

/** The colour of a border and how wide it is: nothing where an island has none. */
export function borderOf(color?: string): THREE.Vector4 {
  const { r, g, b } = new THREE.Color(color ?? "#000000");
  return new THREE.Vector4(r, g, b, color === undefined ? 0 : BORDER);
}

/** A material for the ground of an island with a soil like this, and a border like this along its footpaths. All of them share one program. */
export function newGround({ ripples = 0, pebbles = 0, worn = 0.24 }: Soil = {}, pathBorder?: string): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const soil = { value: new THREE.Vector3(ripples, pebbles, worn) };
  const border = { value: borderOf(pathBorder) };
  material.name = "ground";
  material.onBeforeCompile = (shader) => addLayers(shader, soil, border);
  material.customProgramCacheKey = groundProgram;
  return material;
}

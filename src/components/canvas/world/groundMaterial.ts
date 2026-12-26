/**
 * What the ground of the islands is drawn with: a plain matt material that
 * works out, pixel by pixel, where the top of the ground is worn away (see
 * worlds/layers.ts), and lays the grain over both layers (see groundGrain.ts).
 */
import * as THREE from "three";
import type { Soil } from "../worlds/types";
import { GRAIN_SIZE, grainPixels } from "./groundGrain";

/** How many metres of ground one copy of the grain covers: near by, and spread wide for big soft patches. They share no measure, so no pattern shows. */
const COVERS = { near: 4.6, wide: 27 };

/** How ragged an edge is: so many metres the clouds, the near clouds and the blades move it to and fro. */
const RAGGED = { wide: 0.8, near: 0.6, blades: 0.1 };
/** How many metres into the grass the shade reaches that lies along an edge. */
const SHADE = 0.34;
/** Further than so many metres from an edge nothing of it is to be seen: neither its raggedness nor its shade. */
export const EDGE_REACH = (RAGGED.wide + RAGGED.near + RAGGED.blades) / 2 + SHADE;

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
  // The ground is nearly always seen at a slant.
  grain.anisotropy = 4;
  grain.needsUpdate = true;
  return grain;
}

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

const real = (value: number) => value.toFixed(5);

/** Adds the two layers and the grain to a material of the ground, which then takes `color` with the share of grass as a fourth part, and `under`. */
export function addLayers(shader: Shader, soil: THREE.IUniform<THREE.Vector3>): void {
  shader.uniforms.uGrain = { value: grainTexture() };
  shader.uniforms.uSoil = soil;
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      attribute vec4 under;
      varying vec4 vUnder;
      varying vec2 vLies;`,
    )
    .replace(
      "#include <begin_vertex>",
      /* glsl */ `#include <begin_vertex>
      vUnder = under;
      vLies = transformed.xz;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      uniform sampler2D uGrain;
      // How strongly bare soil shows ripples and pebbles, and what is worn away its pebbles.
      uniform vec3 uSoil;
      varying vec4 vUnder;
      varying vec2 vLies;`,
    )
    .replace(
      "#include <color_fragment>",
      /* glsl */ `
      {
        vec4 near = texture2D( uGrain, vLies * ${real(1 / COVERS.near)} ) - 0.5;
        float wide = texture2D( uGrain, vLies.yx * ${real(1 / COVERS.wide)} + 0.37 ).b - 0.5;
        // How far inside the edge of what is worn away, the edge being ragged.
        float edge = vUnder.a + wide * ${real(RAGGED.wide)} + near.b * ${real(RAGGED.near)} + near.r * ${real(RAGGED.blades)};
        float worn = smoothstep( -1.0, 1.0, edge / max( fwidth( edge ), 0.03 ) );
        float soil = dot( near.ag, uSoil.xy );
        vec3 top = vColor.rgb * ( 1.0 + mix( soil, near.r * 0.26, vColor.a ) + wide * 0.14 );
        // The top stands a finger's breadth higher, and throws a little shade where it ends.
        top *= 1.0 - 0.2 * vColor.a * smoothstep( ${real(-SHADE)}, 0.0, edge );
        vec3 low = vUnder.rgb * ( 1.0 + near.g * uSoil.z + near.b * 0.1 );
        low *= 1.0 - 0.1 * ( 1.0 - smoothstep( 0.0, 0.22, edge ) );
        diffuseColor.rgb *= mix( top, low, worn );
      }`,
    );
}

const groundProgram = () => "ground-1";

/** A material for the ground of an island with a soil like this. All of them share one program. */
export function newGround({ ripples = 0, pebbles = 0, worn = 0.24 }: Soil = {}): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const soil = { value: new THREE.Vector3(ripples, pebbles, worn) };
  material.name = "ground";
  material.onBeforeCompile = (shader) => addLayers(shader, soil);
  material.customProgramCacheKey = groundProgram;
  return material;
}

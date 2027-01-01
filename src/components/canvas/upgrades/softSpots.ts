/**
 * The soft spots at everybody's feet: a small, gentle shade right under each
 * of them. It keeps them on the ground where the sun's own shadow falls to one
 * side, and while Milo is in the air it shows where he comes down. All of them
 * are one draw. Each is a little cloth with a middle and eight corners, which
 * lies on whatever is under it: along a slope, level on a deck, and no further
 * than the deck goes. It is not painted over that, but takes light from it, as
 * the sun's shade does: sand stays sand, and snow turns blue. No React in here.
 */
import * as THREE from "three";
import { lerp, smoothstep } from "@/game/core/math";
import { SUN } from "@/game/world/light";
import { BLOB_SHADOW_LIFT, blobSize } from "../lib/materials";
import { sendPart } from "../lib/sendPart";
import type { WorldLook } from "../worlds/types";
import { after } from "./marks";

/** How big a spot is, from its middle, in metres: darkest over half a width and half a length, and fading out over so much more. It may lie some way ahead of the middle of whoever throws it. */
export interface SpotSize {
  readonly halfWidth: number;
  readonly halfLength: number;
  readonly fade: number;
  readonly ahead?: number;
}

type At = Readonly<{ x: number; y: number; z: number }>;

/** Says into `out`, and gives it back, how high the floor is under somebody at a place, and whether it is one that lies level and has an end, such as a deck. */
export type FloorAt = (at: At, out: { y: number; level: boolean }) => { y: number; level: boolean };

/** How dark a spot is in its middle, as a share of the sun's own shade: gentle under who stands there, with their shadow beside it, and clearer once they are so far up in the air, in metres. */
export const DARK = { stands: 0.5, aloft: 0.85, up: 0.6 } as const;

/** At most so many are drawn: more than are ever on an island at once. */
export const MOST = 64;
/** A floor that is so much lower a little further on, in metres, has ended before that. */
const DROP = 0.15;
/** How often the way to where a floor ends is halved to find it. */
const HALVED = 4;
/** Whoever has moved less than this, in metres and radians, lies under the same spot. */
const STILL = { moved: 0.001, turned: 0.004 } as const;

/** The corners round the middle, across and along, in the order that has the cloth look up. */
const ROUND = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]] as const;
const CORNERS = ROUND.length + 1;

/** What the sun's shade leaves of the light on level ground: what the sky gives, of what the sky and the sun give together. */
export function shadeOn(light: WorldLook["light"]): THREE.Color {
  const sky = new THREE.Color(light.skyBounce).multiplyScalar(light.bounceStrength);
  const sun = new THREE.Color(light.sun).multiplyScalar(light.sunStrength * SUN.y);
  return new THREE.Color(sky.r / (sky.r + sun.r), sky.g / (sky.g + sun.g), sky.b / (sky.b + sun.b));
}

/** What a spot was laid under: asked again only once something of it is different. */
interface Laid {
  floorAt: FloorAt | null;
  size: SpotSize | null;
  x: number;
  y: number;
  z: number;
  yaw: number;
  grown: number;
}

/**
 * A spot fades with the ground that it lies on, and takes nothing of the
 * haze's own light away: so the haze is worked out as for anything else, but
 * only to know how much is still seen through it. The new one lies before the
 * old one, which hides the end of the sea (see `hazeShader.ts`).
 */
const IN_THE_HAZE = /* glsl */ `
#ifdef USE_FOG
vec3 shade = gl_FragColor.rgb;
#include <fog_fragment>
gl_FragColor.rgb = shade;
#ifdef FOG_EXP2
float seen = ( 1.0 - groundHaze ) * ( 1.0 - fogFactor );
#else
float seen = 1.0 - fogFactor;
#endif
gl_FragColor.a *= seen;
#endif`;

const asked = { x: 0, y: 0, z: 0 };
const found = { y: 0, level: false };

export class SoftSpots {
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  readonly material: THREE.MeshBasicMaterial;
  private readonly position: THREE.BufferAttribute;
  /** How far past the dark middle each corner is, across and along, in lengths of the fade; and how dark its spot is. */
  private readonly soft: THREE.BufferAttribute;
  private readonly laid: readonly Laid[];
  private count = 0;
  /** The first and the last spot that was laid anew for this picture. */
  private first = Infinity;
  private last = -1;

  constructor(
    shade: THREE.ColorRepresentation,
    private readonly most = MOST,
  ) {
    this.laid = Array.from({ length: most }, () => ({ floorAt: null, size: null, x: 0, y: 0, z: 0, yaw: 0, grown: 0 }));
    const geometry = new THREE.BufferGeometry();
    this.position = new THREE.BufferAttribute(new Float32Array(most * CORNERS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.soft = new THREE.BufferAttribute(new Float32Array(most * CORNERS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("position", this.position);
    geometry.setAttribute("soft", this.soft);
    geometry.setIndex(this.laid.flatMap((_, i) => ROUND.flatMap((_, k) => [0, k + 1, ((k + 1) % ROUND.length) + 1].map((corner) => i * CORNERS + corner))));

    this.material = new THREE.MeshBasicMaterial({
      color: shade,
      blending: THREE.MultiplyBlending,
      premultipliedAlpha: true,
      toneMapped: false,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.material.name = "soft-spots";
    this.material.customProgramCacheKey = () => "soft-spots";
    this.material.onBeforeCompile = (shader) => {
      after(shader, "vertexShader", "#include <common>", "attribute vec3 soft;\nvarying vec3 vSoft;");
      after(shader, "vertexShader", "#include <begin_vertex>", "vSoft = soft;");
      after(shader, "fragmentShader", "#include <common>", "varying vec3 vSoft;");
      after(
        shader,
        "fragmentShader",
        "#include <color_fragment>",
        /* glsl */ `
float softly = vSoft.z * ( 1.0 - smoothstep( 0.0, 1.0, length( vec2( max( vSoft.x, 0.0 ), max( vSoft.y, 0.0 ) ) ) ) );
diffuseColor.a *= softly;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace("#include <fog_fragment>", () => IN_THE_HAZE);
    };

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = "soft spots under everybody";
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
    this.group.add(this.mesh);
  }

  /** Starts a picture, with nobody there yet. Whoever is laid in the same order as before and has not moved costs nothing. */
  begin(): void {
    this.count = 0;
    this.first = Infinity;
    this.last = -1;
  }

  /** Lays the spot of somebody at a place, turned as they are, and as big a share of its size as they have `grown` to yet. */
  lay(floorAt: FloorAt, { x, y, z }: At, yaw: number, size: SpotSize, grown = 1): void {
    if (this.count === this.most) return;
    const i = this.count++;
    const was = this.laid[i];
    const same =
      was.floorAt === floorAt &&
      was.size === size &&
      was.grown === grown &&
      Math.abs(was.x - x) + Math.abs(was.y - y) + Math.abs(was.z - z) < STILL.moved &&
      Math.abs(was.yaw - yaw) < STILL.turned;
    if (same) return;
    was.floorAt = floorAt;
    was.size = size;
    was.x = x;
    was.y = y;
    was.z = z;
    was.yaw = yaw;
    was.grown = grown;
    this.first = Math.min(this.first, i);
    this.last = i;
    this.spread(i * CORNERS, was as Laid & { floorAt: FloorAt; size: SpotSize });
  }

  /** Spreads the cloth out on the floor, its first corner in the middle. */
  private spread(first: number, { floorAt, size, x, y, z, yaw, grown }: Laid & { floorAt: FloorAt; size: SpotSize }): void {
    const { halfWidth, halfLength, fade, ahead = 0 } = size;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const middleX = x + sin * ahead;
    const middleZ = z + cos * ahead;
    asked.x = middleX;
    asked.y = y;
    asked.z = middleZ;
    const { y: floor, level } = floorAt(asked, found);
    const over = Math.max(0, y - floor);
    const dark = lerp(DARK.stands, DARK.aloft, smoothstep(0, DARK.up, over));
    const smaller = blobSize(over) * grown;
    const wide = (halfWidth + fade) * smaller;
    const long = (halfLength + fade) * smaller;
    this.position.setXYZ(first, middleX, floor + BLOB_SHADOW_LIFT, middleZ);
    this.soft.setXYZ(first, -halfWidth / fade, -halfLength / fade, dark);

    for (let k = 0; k < ROUND.length; k++) {
      const across = ROUND[k][0];
      const along = ROUND[k][1];
      const outX = across * wide * cos + along * long * sin;
      const outZ = along * long * cos - across * wide * sin;
      asked.x = middleX + outX;
      asked.z = middleZ + outZ;
      let high = floorAt(asked, found).y;
      let share = 1;
      if (level) {
        if (high < floor - DROP) {
          // The deck ends before that: up to its edge, and no further.
          let off = 1;
          share = 0;
          for (let turn = 0; turn < HALVED; turn++) {
            const half = (share + off) / 2;
            asked.x = middleX + outX * half;
            asked.z = middleZ + outZ * half;
            if (floorAt(asked, found).y < floor - DROP) off = half;
            else share = half;
          }
        }
        high = floor;
      }
      this.position.setXYZ(first + k + 1, middleX + outX * share, high + BLOB_SHADOW_LIFT, middleZ + outZ * share);
      this.soft.setXYZ(first + k + 1, (Math.abs(across) * share * (halfWidth + fade) - halfWidth) / fade, (Math.abs(along) * share * (halfLength + fade) - halfLength) / fade, dark);
    }
  }

  /** Ends the picture: whoever was laid since it began is shown. */
  end(): void {
    this.mesh.visible = this.count > 0;
    this.mesh.geometry.setDrawRange(0, this.count * ROUND.length * 3);
    if (this.last < 0) return;
    const start = this.first * CORNERS * 3;
    const numbers = (this.last + 1) * CORNERS * 3 - start;
    sendPart(this.position, start, numbers);
    sendPart(this.soft, start, numbers);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

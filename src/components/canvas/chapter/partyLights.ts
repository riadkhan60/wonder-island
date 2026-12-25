/**
 * The lights of the party that move: the paper lanterns that hang under the
 * families' clouds and come down and go up with them, the soft light round
 * them and round all that hang on the strings, and the soft lights that open
 * in the sky over the great cloud. Three calls to draw all of it, and none of
 * it lights anything else. No React in here.
 */
import * as THREE from "three";
import { GUEST_WORLDS, type GuestWorld } from "@/game/chapter/cast";
import { SOFT, howBright, howOpen, type SoftLight, type SoftShape } from "@/game/chapter/softLights";
import { TAU, clamp } from "@/game/core/math";
import type { Point3 } from "@/game/world/types";
import { cylinder, heartShape, merge, paint, part, starShape, turned, type Vec3 } from "../lib/geometry";
import { newGlow, newLights } from "../worlds/funfair/glow";
import { breath } from "../worlds/funfair/lanterns";
import { LAMP, ROPE, type LampTone } from "../worlds/funfair/palette";
import { boatOf } from "./clouds";
import type { DrawnCloud } from "./cloudMeshes";
import { STRING_HALOS } from "./partyThings";

// ---------------------------------------------------------------------------
// The lanterns under the clouds
// ---------------------------------------------------------------------------

export interface CloudLamp extends Point3 {
  tone: LampTone;
}

const TONES: readonly LampTone[] = ["gold", "rose", "aqua", "peach", "lilac", "leaf"];
export const LAMPS_EACH = TONES.length;
/** Which puffs of the rim they hang from, counted from the face round to the right, and how far out on them. */
const RIM = [2, 4, 6, 8, 10, 12] as const;
const OUT = 0.88;

/** Where the strings come out of a cloud, by the middle of its deck. */
export const cloudLamps = (world: GuestWorld): readonly CloudLamp[] => LAMPS[world];

const LAMPS = Object.fromEntries(
  GUEST_WORLDS.map((world) => {
    const puffs = boatOf(world);
    const lamps = RIM.map((n, i): CloudLamp => {
      const { x, y, z, sx, sy, sz } = puffs[n];
      const [ox, oz] = [x / Math.hypot(x, z), z / Math.hypot(x, z)];
      return { x: x + ox * sx * OUT, y: y - sy * Math.sqrt(1 - OUT * OUT), z: z + oz * sz * OUT, tone: TONES[i] };
    });
    return [world, lamps];
  }),
) as unknown as Readonly<Record<GuestWorld, readonly CloudLamp[]>>;

/** How high the paper of such a lantern is, and how far below the cloud its middle hangs. */
const PAPER = { high: 0.78, down: 0.66 } as const;

/** A round paper lantern on a short string that begins at the origin. How much of the lantern's own colour a point takes is in its traits: little by the light in the middle, all of it at both ends. */
export function buildCloudLamp(): THREE.BufferGeometry {
  const { high, down } = PAPER;
  const top = -down + high / 2;
  const paper = paint(turned([[0.16, -down - high / 2], [0.4, -down - high * 0.3], [0.5, -down], [0.4, -down + high * 0.3], [0.16, top]], 7), "#ffffff");
  const { position, traits } = paper.attributes;
  for (let i = 0; i < position.count; i++) traits.setX(i, 0.3 + 0.7 * clamp(Math.abs(position.getY(i) + down) / (high / 2), 0, 1));
  return merge([
    paper,
    part(cylinder(0.02, 0.2, 0.12, 7, true), "#8a5a3c", { p: [0, top + 0.06, 0] }),
    part(cylinder(0.022, 0.022, -top + 0.12, 3, true), ROPE, { p: [0, (top + 0.12) / 2, 0] }),
  ]);
}

/** Always bright, melting away before Milo as all lanterns do, and tinted by its traits. */
function lampMaterial(): THREE.MeshBasicMaterial {
  const material = newGlow("cloud-lantern");
  const melts = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    melts.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\n      attribute vec2 traits;").replace(
      "#include <color_vertex>",
      /* glsl */ `
      vColor = vec4( color, 1.0 );
      #ifdef USE_INSTANCING_COLOR
        vColor.rgb *= mix( vec3( 1.0 ), instanceColor.rgb, traits.x );
      #endif`,
    );
  };
  material.customProgramCacheKey = () => "cloud-lantern-see-through";
  return material;
}

/** Soft round lights, each as wide as it says. */
function haloMaterial(glow: THREE.Texture): THREE.PointsMaterial {
  const material = newLights(1, HALO.bright, glow);
  const melts = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    melts.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\n      attribute float wide;").replace("gl_PointSize = size;", "gl_PointSize = size * wide;");
  };
  material.customProgramCacheKey = () => "party-halo-see-through";
  return material;
}

/** How strong the soft light round a lantern is, and how wide under a cloud. */
const HALO = { bright: 0.5, wide: 2.6 } as const;

// ---------------------------------------------------------------------------
// The soft lights in the sky
// ---------------------------------------------------------------------------

export const SOFT_DOTS = 54;
/** So many of them, the first ones, make the outline, and the others a smaller one inside it. */
export const OUTLINE = 34;

/** Points evenly along an outline, and along the same outline made smaller. */
function along(outline: readonly THREE.Vector2[], smaller: number): Vec3[] {
  const lengths = outline.map((point, i) => point.distanceTo(outline[(i + 1) % outline.length]));
  const whole = lengths.reduce((sum, length) => sum + length, 0);
  const at = (share: number): THREE.Vector2 => {
    let left = share * whole;
    let i = 0;
    while (left > lengths[i]) left -= lengths[i++];
    return outline[i].clone().lerp(outline[(i + 1) % outline.length], left / lengths[i]);
  };
  const row = (count: number, scale: number) => Array.from({ length: count }, (_, i): Vec3 => [at(i / count).x * scale, at(i / count).y * scale, 0]);
  return [...row(OUTLINE, 1), ...row(SOFT_DOTS - OUTLINE, smaller)];
}

/** A shape in a circle a metre in radius round the origin. */
function fitted(shape: THREE.Shape): THREE.Vector2[] {
  const points = shape.extractPoints(24).shape;
  const first = points[0];
  if (points.length > 1 && first.distanceTo(points[points.length - 1]) < 1e-6) points.pop();
  const [low, high] = [Math.min(...points.map((p) => p.y)), Math.max(...points.map((p) => p.y))];
  for (const point of points) point.y -= (low + high) / 2;
  const far = Math.max(...points.map((p) => p.length()));
  return points.map((point) => point.divideScalar(far));
}

const curve = (radius: (turn: number) => number): THREE.Vector2[] => Array.from({ length: 180 }, (_, i) => new THREE.Vector2(Math.sin((i / 180) * TAU), Math.cos((i / 180) * TAU)).multiplyScalar(radius((i / 180) * TAU)));

/** Points spread evenly over a ball. */
const over = (count: number, radius: number): Vec3[] =>
  Array.from({ length: count }, (_, i): Vec3 => {
    const y = 1 - (2 * (i + 0.5)) / count;
    const flat = Math.sqrt(1 - y * y) * radius;
    return [Math.cos(i * 2.39996) * flat, y * radius, Math.sin(i * 2.39996) * flat];
  });

const DOTS: Readonly<Record<SoftShape, readonly Vec3[]>> = {
  ball: [...over(OUTLINE, 1), ...over(SOFT_DOTS - OUTLINE, 0.55)],
  heart: along(fitted(heartShape(1)), 0.55),
  flower: along(curve((turn) => 0.68 + 0.32 * Math.cos(turn * 5)), 0.45),
  star: along(fitted(starShape(1, 0.44)), 0.5),
  ring: along(curve(() => 1), 0.62),
};

/** Where the dots of such a light are once it is open, from its middle, for a light a metre in radius that is looked at from the south. */
export const dotsOf = (shape: SoftShape): readonly Vec3[] => DOTS[shape];

/** The colour of the outline and of the smaller one inside it. */
export const SOFT_COLOURS: readonly (readonly [outer: string, inner: string])[] = [
  ["#ff4f8b", "#ffe3ec"],
  ["#ffb21f", "#fff6d2"],
  ["#12b5c6", "#d9fbff"],
  ["#8a4bf0", "#efe2ff"],
  ["#4fb83a", "#e9ffd0"],
  ["#ff7430", "#ffe9d6"],
];
/** How wide a dot is, and how far a light sinks while it is to be seen. */
const DOT = { wide: 1.5, sinks: 1.2 } as const;

/** A dot is a round spot with a soft edge, white in its middle and with its colour round about. */
function dotMaterial(glow: THREE.Texture): THREE.PointsMaterial {
  const material = newLights(DOT.wide, 1, glow);
  material.name = "soft-light";
  material.blending = THREE.NormalBlending;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      /* glsl */ `#include <color_fragment>
      float off = distance( gl_PointCoord, vec2( 0.5 ) );
      diffuseColor.rgb = mix( vec3( 1.0 ), diffuseColor.rgb, smoothstep( 0.05, 0.2, off ) );
      diffuseColor.a = vColor.a * smoothstep( 0.5, 0.24, off );`,
    );
  };
  material.customProgramCacheKey = () => "soft-light";
  return material;
}

// ---------------------------------------------------------------------------
// All of them drawn
// ---------------------------------------------------------------------------

export interface PartyLit {
  clouds: readonly DrawnCloud[];
  lights: readonly SoftLight[];
  now: number;
  /** With less motion the lanterns do not breathe, and the lights in the sky only grow bright and faint. */
  still: boolean;
}

const matrix = new THREE.Matrix4();
const at = new THREE.Vector3();
const tint = new THREE.Color();
const ink = new THREE.Color();

const changing = (count: number, size: number): THREE.BufferAttribute => new THREE.BufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage);

export class PartyLights {
  readonly group = new THREE.Group();
  private readonly lamps = new THREE.InstancedMesh(buildCloudLamp(), lampMaterial(), GUEST_WORLDS.length * LAMPS_EACH);
  private readonly halos: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly dots: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;

  /** `glow` is a soft round spot, white and clear at its edge (see lib/materials). It is not this one's own, and is left alone at the end. */
  constructor(glow: THREE.Texture) {
    const { lamps } = this;
    const halos = (this.halos = new THREE.Points(new THREE.BufferGeometry(), haloMaterial(glow)));
    const dots = (this.dots = new THREE.Points(new THREE.BufferGeometry(), dotMaterial(glow)));
    lamps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    lamps.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(lamps.count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const all = STRING_HALOS.length + lamps.count;
    halos.geometry.setAttribute("position", changing(all, 3));
    halos.geometry.setAttribute("color", changing(all, 3));
    halos.geometry.setAttribute("wide", changing(all, 1));
    STRING_HALOS.forEach(({ x, y, z, tone, wide }, i) => this.shine(i, x, y, z, tone, wide));
    dots.geometry.setAttribute("position", changing(SOFT.most * SOFT_DOTS, 3));
    dots.geometry.setAttribute("color", changing(SOFT.most * SOFT_DOTS, 4));
    dots.visible = false;
    dots.renderOrder = halos.renderOrder = 3;
    for (const drawn of [lamps, halos, dots]) drawn.frustumCulled = false;
    this.group.add(lamps, halos, dots);
  }

  /** The soft light round one lantern. */
  private shine(i: number, x: number, y: number, z: number, tone: LampTone, wide: number): void {
    const { position, color, wide: size } = this.halos.geometry.attributes;
    position.setXYZ(i, x, y, z);
    tint.set(LAMP[tone][1]);
    color.setXYZ(i, tint.r, tint.g, tint.b);
    size.setX(i, wide);
  }

  draw({ clouds, lights, now, still }: PartyLit): void {
    this.hang(clouds);
    const breathing = breath(now, still);
    (this.lamps.material as THREE.MeshBasicMaterial).color.setScalar(breathing);
    this.halos.material.opacity = HALO.bright * breathing;
    this.open(lights, now, still);
  }

  private hang(clouds: readonly DrawnCloud[]): void {
    const { lamps, halos } = this;
    let count = 0;
    for (const { world, x, y, z, yaw } of clouds) {
      const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
      for (const lamp of cloudLamps(world)) {
        at.set(x + lamp.x * cos + lamp.z * sin, y + lamp.y, z - lamp.x * sin + lamp.z * cos);
        lamps.setMatrixAt(count, matrix.makeRotationY(yaw).setPosition(at));
        lamps.setColorAt(count, tint.set(LAMP[lamp.tone][1]));
        this.shine(STRING_HALOS.length + count, at.x, at.y - PAPER.down, at.z, lamp.tone, HALO.wide);
        count++;
      }
    }
    lamps.count = count;
    lamps.instanceMatrix.needsUpdate = true;
    lamps.instanceColor!.needsUpdate = true;
    halos.geometry.setDrawRange(0, STRING_HALOS.length + count);
    for (const name of ["position", "color", "wide"]) halos.geometry.attributes[name].needsUpdate = true;
  }

  private open(lights: readonly SoftLight[], now: number, still: boolean): void {
    const { geometry } = this.dots;
    const { position, color } = geometry.attributes;
    let i = 0;
    for (const light of lights.slice(-SOFT.most)) {
      const t = now - light.at;
      const [wide, bright] = [SOFT.wide * howOpen(t, still), howBright(t)];
      const sunk = still ? 0 : DOT.sinks * clamp(t / SOFT.lasts, 0, 1) ** 2;
      const [outer, inner] = SOFT_COLOURS[light.tone];
      dotsOf(light.shape).forEach(([x, y, z], n) => {
        position.setXYZ(i, light.x + x * wide, light.y + y * wide - sunk, light.z + z * wide);
        ink.set(n < OUTLINE ? outer : inner);
        color.setXYZW(i, ink.r, ink.g, ink.b, bright);
        i++;
      });
    }
    this.dots.visible = i > 0;
    geometry.setDrawRange(0, i);
    position.needsUpdate = color.needsUpdate = i > 0;
  }

  dispose(): void {
    for (const drawn of [this.lamps, this.halos, this.dots]) {
      drawn.geometry.dispose();
      (drawn.material as THREE.Material).dispose();
    }
    this.lamps.dispose();
  }
}

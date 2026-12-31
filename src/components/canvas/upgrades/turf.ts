/**
 * What grass grows in: the ground of an island, read at any place just as its
 * own shader draws it (see `groundMaterial.ts`), so that a blade can begin in
 * the very color of the ground it comes out of; and how high grass stands
 * there, if any does.
 */
import type * as THREE from "three";
import { clamp, lerp, smoothstep } from "@/game/core/math";
import type { World, WorldId } from "@/game/world/types";
import { kindOf } from "../lib/look";
import { COVERS, RAGGED, SHADE, TRODDEN, grainTexture, insideTrail } from "../world/groundMaterial";
import type { Soil } from "../worlds/types";
import type { Bare } from "./bare";

/** What the ground looks like at one place. */
export interface Place {
  /** How high it lies. */
  y: number;
  /** Its colour there, as the light finds it. */
  r: number;
  g: number;
  b: number;
  /** The way it faces: this and what is left of 1 upwards. */
  nx: number;
  nz: number;
  /** How much of it is grass, from 0 to 1. */
  grassy: number;
  /** How far inside a path or a beach, in metres: less than nothing beside it. */
  edge: number;
  /** The broad soft patches in its paint, from -0.5 to 0.5. */
  patch: number;
}
export const newPlace = (): Place => ({ y: 0, r: 0, g: 0, b: 0, nx: 0, nz: 0, grassy: 0, edge: 0, patch: 0 });

/** A number from 0 to 1, always the same for one place and one question about it. */
export function chance(x: number, z: number, question: number): number {
  let mixed = Math.imul((Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ Math.imul(question, 83492791)) | 0, 0x5bd1e995);
  mixed ^= mixed >>> 15;
  mixed = Math.imul(mixed, 0x2c1b3c6d);
  mixed ^= mixed >>> 12;
  return (Math.imul(mixed, 0x297a2d39) >>> 0) / 4294967296;
}

/** How far inside of what is worn away a place is, the edge being as ragged as it is drawn: `trail` is what the ground knows of the nearest path. */
export function edgeAt(inside: number, [acrossX, acrossZ, onTrail, alone]: readonly number[], blades: number, clouds: number, wide: number): number {
  const ragged = wide * RAGGED.wide + clouds * RAGGED.near + blades * RAGGED.blades;
  const footpath = smoothstep(-0.5, 0, onTrail - inside);
  return lerp(inside + ragged, insideTrail(acrossX, acrossZ, onTrail, alone) + ragged * TRODDEN, footpath);
}

/** How much lighter or darker than its paint the top of the ground is, by the grain that lies there. */
export const inPaint = (grassy: number, soil: number, blades: number, wide: number): number => 1 + lerp(soil, blades * 0.26, grassy) + wide * 0.14;
/** The same by the shade along the edge of a path. */
export const shadeAt = (grassy: number, edge: number): number => 1 - 0.2 * grassy * smoothstep(-SHADE, 0, edge);

/** How high grass stands, in metres: beside paths and friends, so that nobody small is lost in it, and out in the wild. No two tufts are of a height, and it stands higher in some places than in others. */
const TALL = { tame: 0.18, wild: 0.23, varies: 0.1, waves: 0.2 } as const;
/** It is tame so many metres beside a path or a friend, and wild from so many on. */
const TAME = { path: [0.8, 2.8], friend: [2.5, 7] } as const;
/** Right at the edge of a path it is trodden: so much lower, for so many metres. */
const TRODDEN_GRASS = { share: 0.72, reach: 0.6 } as const;
/** It keeps so far from the edge of a path, in metres, and so far above the water. */
const KEEPS = { edge: 0.07, shore: 0.15 } as const;
/** From where half of the ground is grass on some of it stands up, and all of it where the ground is so much more grass. */
const GRASSY = { some: 0.5, more: 0.35 } as const;
/** On dry islands only so much of it grows. */
const THIN: Partial<Record<WorldId, number>> = { savanna: 0.5, canyon: 0.45 };

/** Which question about a place is which. */
const ASKED = { grassy: 11, thin: 12, tall: 13 } as const;

export interface Turf {
  /** Reads what the ground looks like at a place. */
  look(x: number, z: number, place: Place): void;
  /** How high a tuft stands at a place, or 0 where none grows. If one does, `place` is what the ground looks like there. */
  tall(x: number, z: number, place: Place): number;
}

/** The ground of the island that is shown, as it is drawn; nothing where none of it is green, or where it is of another make. */
export function groundIn(scene: THREE.Object3D): THREE.BufferGeometry | null {
  let found: THREE.BufferGeometry | null = null;
  scene.traverse((thing) => {
    const { isMesh, material, geometry } = thing as THREE.Mesh;
    if (found || !isMesh || Array.isArray(material) || kindOf(material) !== "ground") return;
    const { color, under, trail } = geometry.attributes;
    if (!under || !trail || !color || color.itemSize !== 4) return;
    for (let i = 0; i < color.count; i++) {
      if (color.getW(i) < GRASSY.some) continue;
      found = geometry;
      return;
    }
  });
  return found;
}

/** The turf of an island, by the ground that is drawn of it. */
export function turfOf(world: World, ground: THREE.BufferGeometry, { ripples = 0, pebbles = 0 }: Soil = {}, bare: Bare): Turf {
  const { position, normal, color, under, trail } = ground.attributes;
  const [corners, normals, colors, unders, trails] = [position, normal, color, under, trail].map(({ array }) => array);
  const n = Math.round(Math.sqrt(position.count));
  const [half, cell] = [-corners[0], corners[3] - corners[0]];
  const { data: grain, width: grains } = grainTexture().image as { data: Uint8Array; width: number };
  const { config, npcs } = world;
  const thin = THIN[world.id] ?? 1;
  const across = [0, 0, 0, 0];

  /** One part of the grain at a place, as a texture is read: 0 in the middle, from -0.5 to 0.5. */
  const grainAt = (u: number, v: number, part: number): number => {
    const [x, y] = [u * grains - 0.5, v * grains - 0.5];
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const [dx, dy] = [x - x0, y - y0];
    const at = (ix: number, iy: number) => grain[(((iy % grains) + grains) % grains) * grains * 4 + (((ix % grains) + grains) % grains) * 4 + part];
    return lerp(lerp(at(x0, y0), at(x0 + 1, y0), dx), lerp(at(x0, y0 + 1), at(x0 + 1, y0 + 1), dx), dy) / 255 - 0.5;
  };

  const look = (x: number, z: number, place: Place): void => {
    const [gx, gz] = [clamp((x + half) / cell, 0, n - 1.001), clamp((z + half) / cell, 0, n - 1.001)];
    const [ix, iz] = [Math.floor(gx), Math.floor(gz)];
    const [u, v] = [gx - ix, gz - iz];
    // The three corners of the triangle the place lies in: every square of the ground is cut from its first corner to its last.
    const [a, c] = [iz * n + ix, (iz + 1) * n + ix + 1];
    const b = v >= u ? c - 1 : a + 1;
    const [atA, atB, atC] = [1 - Math.max(u, v), Math.abs(v - u), Math.min(u, v)];
    const part = (all: ArrayLike<number>, wide: number, k: number) => all[a * wide + k] * atA + all[b * wide + k] * atB + all[c * wide + k] * atC;
    place.y = part(corners, 3, 1);
    place.nx = part(normals, 3, 0);
    place.nz = part(normals, 3, 2);
    place.grassy = part(colors, 4, 3);
    for (let k = 0; k < 4; k++) across[k] = part(trails, 4, k);
    const [blades, clouds] = [grainAt(x / COVERS.near, z / COVERS.near, 0), grainAt(x / COVERS.near, z / COVERS.near, 2)];
    const wide = grainAt(z / COVERS.wide + 0.37, x / COVERS.wide + 0.37, 2);
    place.patch = wide;
    place.edge = edgeAt(part(unders, 4, 3), across, blades, clouds, wide);
    // Bare soil shows little of itself between the blades, and only where it does it is read.
    const soil = place.grassy > 0.98 ? 0 : grainAt(x / COVERS.near, z / COVERS.near, 3) * ripples + grainAt(x / COVERS.near, z / COVERS.near, 1) * pebbles;
    const light = inPaint(place.grassy, soil, blades, wide) * shadeAt(place.grassy, place.edge);
    place.r = part(colors, 4, 0) * light;
    place.g = part(colors, 4, 1) * light;
    place.b = part(colors, 4, 2) * light;
  };

  const tall = (x: number, z: number, place: Place): number => {
    const [ix, iz] = [Math.round(x * 100), Math.round(z * 100)];
    if (thin < 1 && chance(ix, iz, ASKED.thin) > thin) return 0;
    look(x, z, place);
    if (place.y < config.seaLevel + KEEPS.shore || place.edge > -KEEPS.edge || place.grassy < GRASSY.some + GRASSY.more * chance(ix, iz, ASKED.grassy)) return 0;
    if (bare.at(x, z)) return 0;
    let friend = Infinity;
    for (const npc of npcs) friend = Math.min(friend, Math.hypot(npc.x - x, npc.z - z));
    const wild = smoothstep(TAME.path[0], TAME.path[1], -place.edge) * smoothstep(TAME.friend[0], TAME.friend[1], friend);
    const varied = 1 + (chance(ix, iz, ASKED.tall) * 2 - 1) * TALL.varies + clamp(place.patch, -0.5, 0.5) * TALL.waves;
    return lerp(TALL.tame, TALL.wild, wild) * varied * lerp(TRODDEN_GRASS.share, 1, smoothstep(KEEPS.edge, TRODDEN_GRASS.reach, -place.edge));
  };
  return { look, tall };
}

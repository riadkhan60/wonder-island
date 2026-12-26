/** How Puffin Harbour looks: its sky, light, water and the paint on its ground. */
import * as THREE from "three";
import { clamp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { WORLD } from "@/game/world/harbour/config";
import { BUILDINGS, HOME } from "@/game/world/harbour/layout";
import { BUSH_SIZE, getScenery, TREE_SIZE } from "@/game/world/harbour/scenery";
import { ROAD_HALF } from "@/game/world/harbour/sites";
import { coastRadius, pathDistance, shoreDistance } from "@/game/world/harbour/terrain";
import { inLayers, wear } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { GROUND, LIGHT, ROAD, SKY, WATER } from "./palette";

const colour = Object.fromEntries(Object.entries(GROUND).map(([name, hex]) => [name, new THREE.Color(hex)])) as Record<keyof typeof GROUND, THREE.Color>;
const road = new THREE.Color(ROAD.joint);
const stone = new THREE.Color();
const bed = new THREE.Color();

/*
 * The ground is painted at points more than a metre apart, so each colour runs
 * into the next over a few metres: any quicker, and its edge has teeth like a
 * saw.
 */

/** The stone quays run along the south shore: this far back from the water, and as far along as this from the middle. */
const QUAY = { back: 9.5, half: 46, north: 14 } as const;

/** How much of the ground at a point is quay: all of it by the water in the south, none of it in the grass. */
export function quayShare(x: number, z: number): number {
  const shore = shoreDistance(x, z);
  return smoothstep(QUAY.back + 2.2, QUAY.back - 1.6, shore) * smoothstep(QUAY.north, QUAY.north + 5, z) * smoothstep(QUAY.half + 5, QUAY.half, Math.abs(x));
}

/** How much of the ground at a point is the dark bed of the road, so that no grass shows through the joints between its setts. */
export function roadShare(x: number, z: number): number {
  return smoothstep(ROAD_HALF + 1.1, ROAD_HALF - 1.3, pathDistance(x, z));
}

/** How far out towards the open sea a point is: none of the way on the land round the bay, all of it on the outer shore. */
const outwards = (x: number, z: number) => smoothstep(0.84, 0.92, Math.hypot(x, z) / coastRadius(Math.atan2(z, x)));

/**
 * The bank as it is painted, from so far back from the shore to so far out:
 * from grass into shingle, from shingle into wet shingle, and from that into
 * the bed.
 */
const SHORE = { shingle: [3.9, 0.3], wet: [1, -1.4], bed: [-0.8, -3.6] } as const;

/** How much of the ground at a point is shingle: all of it by the water, and none a few steps back from the bank. */
export function shingleShare(x: number, z: number, h: number): number {
  const bank = smoothstep(SHORE.shingle[0], SHORE.shingle[1], shoreDistance(x, z));
  return outwards(x, z) > 0 ? Math.max(bank, smoothstep(1.25, 0.8, h)) : bank;
}

const paintGround = inLayers((color, { x, z, height: h, shade }, layers) => {
  const shore = shoreDistance(x, z);
  const patch = fbm2D(x * 0.07 + 5, z * 0.07 - 13, WORLD.seed + 9, 2);
  color.copy(colour.grass).lerp(colour.grassDeep, clamp(smoothstep(8, 26, shore) + (patch - 0.5) * 0.7, 0, 1));
  // Paler, sun-dried grass in drifts.
  const drift = fbm2D(x * 0.13 - 21, z * 0.13 + 4, WORLD.seed + 27, 2);
  color.lerp(colour.dry, smoothstep(0.56, 0.7, drift) * 0.55 * smoothstep(3, 5, shore));
  color.lerp(colour.grassShade, Math.min(1, shade * 1.8));
  layers.grass = 1;

  // The quays, in big worn slabs of two shades.
  const quay = quayShare(x, z);
  if (quay > 0) {
    stone.copy(colour.quay).lerp(colour.quayDark, smoothstep(0.42, 0.62, fbm2D(x * 0.2 + 3, z * 0.2, WORLD.seed + 31, 2)));
    stone.lerp(colour.grassShade, Math.min(0.35, shade));
    wear(layers, stone, (quay - 0.5) * 3.8);
  }
  wear(layers, road, (roadShare(x, z) * smoothstep(1.1, 1.4, h) - 0.5) * 2.4);

  // Down at the water: shingle, then wet shingle, then the bed.
  const outside = outwards(x, z);
  wear(layers, colour.shingle, (shingleShare(x, z, h) - 0.5) * 2.4);
  layers.under.lerp(colour.wetShingle, Math.max(smoothstep(SHORE.wet[0], SHORE.wet[1], shore), outside > 0 ? smoothstep(0.25, -0.05, h) : 0));
  bed.copy(colour.bayBed).lerp(colour.seaBed, outside);
  layers.under.lerp(bed, Math.max(smoothstep(SHORE.bed[0], SHORE.bed[1], shore), outside > 0 ? smoothstep(-0.3, -1.2, h) : 0));
});

function shadeSpots(): ShadeSpot[] {
  const { trees, bushes, rocks, cargo } = getScenery();
  return [
    ...trees.map((t) => ({ x: t.x, z: t.z, radius: TREE_SIZE[t.kind].reach * t.scale * 1.2 })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, radius: BUSH_SIZE.reach * b.scale * 1.2 })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, radius: r.scale * 1.7 })),
    ...cargo.map((c) => ({ x: c.x, z: c.z, radius: 1.1 })),
    ...[...BUILDINGS, HOME].map((b) => ({ x: b.x, z: b.z, radius: b.radius * 1.45 })),
  ];
}

export const HARBOUR_LOOK: WorldLook = {
  sky: SKY,
  fogRange: [85, 340],
  light: { sun: LIGHT.sun, sunStrength: 2.4, skyBounce: LIGHT.skyBounce, groundBounce: LIGHT.groundBounce, bounceStrength: 1.9 },
  water: WATER,
  cloud: "#ffffff",
  blobShadow: "#31544f",
  shadeSpots,
  paintGround,
};

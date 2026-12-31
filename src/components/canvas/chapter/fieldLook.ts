/**
 * How Friendship Field looks: a bright morning like the one on the airfield,
 * over one wide green plain. The ground itself is grass and nothing else; the
 * flowers that open on it are laid over it by its material (see
 * `fieldFlowers.ts`).
 */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { GROUND, fieldCoast } from "@/game/chapter/fieldGround";
import { FIELD_TREES, OBSTACLES } from "@/game/chapter/fieldPlaces";
import { TREE_SIZE } from "@/game/world/airfield/scenery";
import { AIRFIELD_LOOK } from "../worlds/airfield/look";
import type { GroundSample, ShadeSpot, WorldLook } from "../worlds/types";
import { groundMaterial } from "./fieldFlowers";
import { BEACH, GRASS, SAND, SHADE } from "./fieldPalette";

const [light, deep, shaded, shore, wetShore, seaBed] = [GRASS.light, GRASS.deep, SHADE, SAND.dry, SAND.wet, SAND.bed].map((hex) => new THREE.Color(hex));

function paintGround(color: THREE.Color, { x, z, height, shade }: GroundSample): void {
  // Wide soft patches, as the wind strokes long grass.
  color.copy(light).lerp(deep, smoothstep(0.34, 0.66, fbm2D(x * 0.03 + 3, z * 0.03 - 5, GROUND.seed + 9, 2)));
  color.lerp(shaded, Math.min(1, shade * 1.7));
  // The beach, and the sea bed beyond it. Its edge is drawn finer than this by the ground's own material (see `fieldFlowers.ts`).
  const out = Math.hypot(x, z) / fieldCoast(Math.atan2(z, x));
  color.lerp(shore, smoothstep(BEACH, BEACH + 0.02, out));
  color.lerp(wetShore, smoothstep(0.05, -0.25, height));
  color.lerp(seaBed, smoothstep(-0.65, -1.6, height));
}

function shadeSpots(): ShadeSpot[] {
  return [
    ...FIELD_TREES.map(({ x, z, kind, size }) => ({ x, z, radius: TREE_SIZE[kind].reach * size * 1.25 })),
    ...OBSTACLES.map(({ x, z, radius }) => ({ x, z, radius: radius * 1.5 })),
  ];
}

export const FIELD_LOOK: WorldLook = {
  ...AIRFIELD_LOOK,
  // The camera goes up until all of the field is in the picture, and nothing of it may be lost in the haze.
  fogRange: [300, 760],
  water: { ...AIRFIELD_LOOK.water, wide: true, skyOnly: true },
  shadeSpots,
  paintGround,
  groundMaterial,
};

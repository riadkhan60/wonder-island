/** How Rainbow Forest looks: its sky, light, water and the paint on its ground. */
import * as THREE from "three";
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { WORLD } from "@/game/world/forest/config";
import { getScenery } from "@/game/world/forest/scenery";
import { coastRadius, pathDistance } from "@/game/world/forest/terrain";
import type { GroundSample, WorldLook } from "../types";
import { GROUND, LIGHT, SKY, WATER } from "./palette";

const grass = new THREE.Color(GROUND.grass);
const grassDeep = new THREE.Color(GROUND.grassDeep);
const grassSunny = new THREE.Color(GROUND.grassSunny);
const path = new THREE.Color(GROUND.path);
const sand = new THREE.Color(GROUND.sand);
const wetSand = new THREE.Color(GROUND.wetSand);
const riverBed = new THREE.Color(GROUND.riverBed);
const seaBed = new THREE.Color(GROUND.seaBed);
const shade = new THREE.Color(GROUND.shade);

function paintGround(color: THREE.Color, { x, z, height: h, steepness, shade: shadeAmount }: GroundSample): void {
  // Meadow: patches of deeper and sunnier green.
  const patch = fbm2D(x * 0.07 + 11, z * 0.07 + 3, WORLD.seed + 9, 2);
  const sunny = fbm2D(x * 0.035 - 20, z * 0.035 + 40, WORLD.seed + 21, 2);
  color.copy(grass).lerp(grassDeep, smoothstep(0.38, 0.68, patch));
  color.lerp(grassSunny, smoothstep(0.52, 0.78, sunny) * 0.75);

  // Steeper ground is a touch darker, which gives the hills their shape.
  color.lerp(grassDeep, smoothstep(0.03, 0.2, steepness) * 0.55);

  // Tree shade.
  color.lerp(shade, shadeAmount);

  // Sandy footpaths on dry land.
  const pathMask = smoothstep(1.9, 0.8, pathDistance(x, z)) * smoothstep(0.35, 0.8, h);
  color.lerp(path, pathMask * 0.92);

  // Beaches are wide at the sea and narrow along the river.
  const coast = Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
  const sandTop = lerp(0.5, 1.0, smoothstep(0.72, 0.88, coast));
  color.lerp(sand, smoothstep(sandTop, sandTop - 0.4, h));
  color.lerp(wetSand, smoothstep(0.14, -0.08, h));
  color.lerp(riverBed, smoothstep(-0.15, -0.55, h) * 0.6);
  color.lerp(seaBed, smoothstep(-0.7, -2.6, h));
}

export const FOREST_LOOK: WorldLook = {
  sky: SKY,
  fogRange: [60, 260],
  light: {
    sun: LIGHT.sun,
    sunStrength: 2.4,
    skyBounce: LIGHT.skyBounce,
    groundBounce: LIGHT.groundBounce,
    bounceStrength: 2.0,
  },
  water: WATER,
  cloud: "#ffffff",
  blobShadow: "#24503a",
  // Soft shade under every tree: free at runtime, and it grounds the forest.
  shadeSpots: () => getScenery().trees.map((tree) => ({ x: tree.x, z: tree.z, radius: 1.9 * tree.scale })),
  paintGround,
};

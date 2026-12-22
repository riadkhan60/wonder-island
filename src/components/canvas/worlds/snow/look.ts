/** How Snowflake Hills looks: its sky, light, water and the paint on its ground. */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { WORLD } from "@/game/world/snow/config";
import { getScenery } from "@/game/world/snow/scenery";
import { lakeEdgeDistance, pathDistance } from "@/game/world/snow/terrain";
import type { GroundSample, WorldLook } from "../types";
import { GROUND, LIGHT, SKY, WATER } from "./palette";

const snow = new THREE.Color(GROUND.snow);
const snowCool = new THREE.Color(GROUND.snowCool);
const snowWarm = new THREE.Color(GROUND.snowWarm);
const trail = new THREE.Color(GROUND.trail);
const shade = new THREE.Color(GROUND.shade);
const ice = new THREE.Color(GROUND.ice);
const iceLight = new THREE.Color(GROUND.iceLight);
const iceRim = new THREE.Color(GROUND.iceRim);
const shore = new THREE.Color(GROUND.shore);
const wetShore = new THREE.Color(GROUND.wetShore);
const seaBed = new THREE.Color(GROUND.seaBed);
const lake = new THREE.Color();

function paintGround(color: THREE.Color, { x, z, height: h, steepness, shade: shadeAmount }: GroundSample): void {
  // Snowfields: drifts of cooler and warmer white.
  const drift = fbm2D(x * 0.07 + 5, z * 0.07 - 9, WORLD.seed + 9, 2);
  const glow = fbm2D(x * 0.035 + 30, z * 0.035 + 12, WORLD.seed + 21, 2);
  color.copy(snow).lerp(snowCool, smoothstep(0.4, 0.7, drift) * 0.6);
  color.lerp(snowWarm, smoothstep(0.52, 0.78, glow) * 0.7);

  // Slopes catch less of the sky, which gives the hills their shape.
  color.lerp(snowCool, smoothstep(0.03, 0.2, steepness) * 0.7);

  // Blue shade under the trees.
  color.lerp(shade, shadeAmount);

  // Trails of trodden snow.
  const trailMask = smoothstep(1.8, 0.75, pathDistance(x, z)) * smoothstep(0.35, 0.8, h);
  color.lerp(trail, trailMask * 0.9);

  // The sea shore: wind-polished ice, then the sea bed.
  color.lerp(shore, smoothstep(0.75, 0.25, h));
  color.lerp(wetShore, smoothstep(0.12, -0.1, h));
  color.lerp(seaBed, smoothstep(-0.4, -2.6, h));

  // The frozen lake: streaky blue ice with a darker rim where it meets the bank.
  const edge = lakeEdgeDistance(x, z);
  if (edge < 1.5) {
    const streak = fbm2D(x * 0.3 + 3, z * 0.11 - 7, WORLD.seed + 33, 2);
    lake.copy(ice).lerp(iceLight, smoothstep(0.42, 0.68, streak));
    lake.lerp(iceRim, smoothstep(-1.6, 0.1, edge) * 0.75);
    color.lerp(lake, smoothstep(0.9, -0.3, edge));
  }
}

export const SNOW_LOOK: WorldLook = {
  sky: SKY,
  fogRange: [55, 240],
  light: {
    sun: LIGHT.sun,
    sunStrength: 2.05,
    skyBounce: LIGHT.skyBounce,
    groundBounce: LIGHT.groundBounce,
    bounceStrength: 1.7,
  },
  water: WATER,
  cloud: "#fff6fa",
  blobShadow: "#3f5d8c",
  // Soft blue shade under every tree.
  shadeSpots: () => getScenery().trees.map((tree) => ({ x: tree.x, z: tree.z, radius: 1.8 * tree.scale })),
  paintGround,
};

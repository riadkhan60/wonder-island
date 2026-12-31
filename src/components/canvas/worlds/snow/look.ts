/** How Snowflake Hills looks: its sky, light, water and the paint on its ground. */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { waysTo } from "@/game/world/curves";
import { WORLD } from "@/game/world/snow/config";
import { PATHS } from "@/game/world/snow/sites";
import { NPCS } from "@/game/world/snow/layout";
import { getScenery } from "@/game/world/snow/scenery";
import { lakeEdgeDistance } from "@/game/world/snow/terrain";
import { inLayers, low, tread, wear, wearBordered } from "../layers";
import type { WorldLook } from "../types";
import { GROUND, LIGHT, SKY, WATER } from "./palette";

const snow = new THREE.Color(GROUND.snow);
const snowCool = new THREE.Color(GROUND.snowCool);
const snowWarm = new THREE.Color(GROUND.snowWarm);
const trail = new THREE.Color(GROUND.trail);
const shade = new THREE.Color(GROUND.shade);
const ice = new THREE.Color(GROUND.ice);
const iceLight = new THREE.Color(GROUND.iceLight);
const iceRim = new THREE.Color(GROUND.iceRim);
const rim = new THREE.Color(GROUND.pathBorder);
const shore = new THREE.Color(GROUND.shore);
const wetShore = new THREE.Color(GROUND.wetShore);
const seaBed = new THREE.Color(GROUND.seaBed);
const lake = new THREE.Color();

/** The paths, and a little way from them to everybody who stands beside one. */
const WAYS = [...PATHS, ...waysTo(PATHS, NPCS)];

const paintGround = inLayers((color, { x, z, height: h, steepness, shade: shadeAmount }, layers) => {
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
  tread(layers, trail, WAYS, x, z);

  // The sea shore: wind-polished ice, then the sea bed.
  wear(layers, shore, low(0.5, h));
  layers.under.lerp(wetShore, smoothstep(0.12, -0.1, h));
  layers.under.lerp(seaBed, smoothstep(-0.4, -2.6, h));

  // The frozen lake: streaky blue ice, deeper towards its edge, and snow pushed up round it in a clean white rim.
  const edge = lakeEdgeDistance(x, z);
  if (edge < 3) {
    const streak = fbm2D(x * 0.3 + 3, z * 0.11 - 7, WORLD.seed + 33, 2);
    lake.copy(ice).lerp(iceLight, smoothstep(0.5, 0.62, streak));
    lake.lerp(iceRim, smoothstep(-2.6, -0.4, edge));
    color.lerp(rim, smoothstep(1.9, 0.9, edge));
    wearBordered(layers, lake, 0.3 - edge);
  }
});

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
  pathBorder: GROUND.pathBorder,
  soil: { ripples: 0.07, worn: 0.07 },
};

/** How Maple Meadow looks: its sky, light, water and the paint on its ground. */
import * as THREE from "three";
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { waysTo } from "@/game/world/curves";
import { WORLD } from "@/game/world/meadow/config";
import { PATHS } from "@/game/world/meadow/sites";
import { NPCS } from "@/game/world/meadow/layout";
import { getScenery } from "@/game/world/meadow/scenery";
import { coastRadius } from "@/game/world/meadow/terrain";
import { inLayers, low, tread, wear } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { APPLE_CROWN, MAPLE_CROWN } from "./models";
import { GROUND, LIGHT, SKY, WATER } from "./palette";

const grass = new THREE.Color(GROUND.grass);
const grassDeep = new THREE.Color(GROUND.grassDeep);
const grassGold = new THREE.Color(GROUND.grassGold);
const litter = new THREE.Color(GROUND.litter);
const trail = new THREE.Color(GROUND.trail);
const bank = new THREE.Color(GROUND.bank);
const sand = new THREE.Color(GROUND.sand);
const wetSand = new THREE.Color(GROUND.wetSand);
const brookBed = new THREE.Color(GROUND.brookBed);
const seaBed = new THREE.Color(GROUND.seaBed);
const shore = new THREE.Color();

/** The paths, and a little way from them to everybody who stands beside one. */
const WAYS = [...PATHS, ...waysTo(PATHS, NPCS)];

const paintGround = inLayers((color, { x, z, height: h, steepness, shade }, layers) => {
  // Meadow: patches of deeper green, and patches the late sun has turned to gold.
  const patch = fbm2D(x * 0.07 + 11, z * 0.07 + 3, WORLD.seed + 9, 2);
  const sunny = fbm2D(x * 0.035 - 20, z * 0.035 + 40, WORLD.seed + 21, 2);
  color.copy(grass).lerp(grassDeep, smoothstep(0.38, 0.68, patch));
  color.lerp(grassGold, smoothstep(0.48, 0.74, sunny) * 0.85);

  // Steeper ground is a touch darker, which gives the hills their shape.
  color.lerp(grassDeep, smoothstep(0.03, 0.2, steepness) * 0.5);

  // Under every tree lies a carpet of the leaves it has dropped.
  color.lerp(litter, Math.min(1, shade * 2.6));
  layers.grass = 1;

  // Trails of trodden earth.
  tread(layers, trail, WAYS, x, z);

  // The banks of the brook and the pond are pebbly; down at the sea they turn to sand, and widen.
  const coast = Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
  const seaside = smoothstep(0.72, 0.88, coast);
  const bankTop = lerp(0.5, 1.0, seaside);
  shore.copy(bank).lerp(sand, seaside);
  wear(layers, shore, low(bankTop - 0.2, h));
  layers.under.lerp(wetSand, smoothstep(0.14, -0.08, h));
  layers.under.lerp(brookBed, smoothstep(-0.15, -0.55, h) * 0.6);
  layers.under.lerp(seaBed, smoothstep(-0.7, -2.6, h));
});

/** Shade, and so fallen leaves, under every maple and apple tree. */
function shadeSpots(): ShadeSpot[] {
  const { maples, appleTrees } = getScenery();
  return [
    ...maples.map((maple) => ({ x: maple.x, z: maple.z, radius: MAPLE_CROWN[maple.kind] * maple.scale * 1.15 })),
    ...appleTrees.map((tree) => ({ x: tree.x, z: tree.z, radius: APPLE_CROWN * tree.scale * 1.1 })),
  ];
}

export const MEADOW_LOOK: WorldLook = {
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
  cloud: "#fff6e6",
  blobShadow: "#6b5a2a",
  shadeSpots,
  paintGround,
  pathBorder: GROUND.pathBorder,
};

/** How Dino Valley looks: its sky, light, water and the paint on its ground. */
import * as THREE from "three";
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { waysTo } from "@/game/world/curves";
import { WORLD } from "@/game/world/valley/config";
import { NPCS } from "@/game/world/valley/layout";
import { getScenery } from "@/game/world/valley/scenery";
import { MOUNTAIN, PATHS } from "@/game/world/valley/sites";
import { coastRadius, mountainDistance } from "@/game/world/valley/terrain";
import { inLayers, low, tread, wear } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { TREE_CROWN } from "./models";
import { GROUND, LIGHT, SKY, WATER } from "./palette";

const grass = new THREE.Color(GROUND.grass);
const grassDeep = new THREE.Color(GROUND.grassDeep);
const grassSun = new THREE.Color(GROUND.grassSun);
const moss = new THREE.Color(GROUND.moss);
const trail = new THREE.Color(GROUND.trail);
const bank = new THREE.Color(GROUND.bank);
const sand = new THREE.Color(GROUND.sand);
const wetSand = new THREE.Color(GROUND.wetSand);
const riverBed = new THREE.Color(GROUND.riverBed);
const seaBed = new THREE.Color(GROUND.seaBed);
const rock = new THREE.Color(GROUND.rock);
const rockDeep = new THREE.Color(GROUND.rockDeep);
const rim = new THREE.Color(GROUND.rim);
const spring = new THREE.Color(GROUND.spring);
const shore = new THREE.Color();

/** The valley floor is about this high; Bubble Mountain turns to bare rock some way above it. */
const ROCK_FROM = 4.4;
const ROCK_FULL = 6.3;

/** The paths, and a little way from them to everybody who stands beside one. */
const WAYS = [...PATHS, ...waysTo(PATHS, NPCS)];

const paintGround = inLayers((color, { x, z, height: h, steepness, shade }, layers) => {
  // Lush grass, with deeper green patches and patches the sun has made bright.
  const patch = fbm2D(x * 0.06 + 5, z * 0.06 + 17, WORLD.seed + 9, 2);
  const sunny = fbm2D(x * 0.03 - 31, z * 0.03 + 12, WORLD.seed + 21, 2);
  color.copy(grass).lerp(grassDeep, smoothstep(0.4, 0.7, patch));
  color.lerp(grassSun, smoothstep(0.5, 0.76, sunny) * 0.8);

  // Steeper ground is a touch darker, which gives the hills their shape.
  color.lerp(grassDeep, smoothstep(0.03, 0.2, steepness) * 0.45);

  // Moss grows in the shade under every tree.
  color.lerp(moss, Math.min(1, shade * 2.4));
  layers.grass = 1;

  // Bubble Mountain is warm bare rock higher up, in ragged bands like an old layer cake.
  const fromMountain = mountainDistance(x, z);
  if (fromMountain < MOUNTAIN.radius) {
    const ragged = (fbm2D(x * 0.11 + 3, z * 0.11 - 8, WORLD.seed + 33, 2) - 0.5) * 1.5;
    const bare = smoothstep(ROCK_FROM, ROCK_FULL, h + ragged);
    const band = 0.5 + 0.5 * Math.sin(h * 3.1 + ragged * 2);
    shore.copy(rock).lerp(rockDeep, band * 0.55 + smoothstep(0.08, 0.3, steepness) * 0.3);
    color.lerp(shore, bare);
    layers.grass = 1 - bare;
    // The rim of the bowl on top is pale, and its floor is the mint green of the warm spring.
    const { crater } = MOUNTAIN;
    color.lerp(rim, smoothstep(MOUNTAIN.topRadius + 2.2, MOUNTAIN.topRadius, fromMountain) * 0.8);
    color.lerp(spring, smoothstep(crater.radius - 0.6, crater.floorRadius + 0.4, fromMountain));
  }

  // Sandy trails.
  tread(layers, trail, WAYS, x, z);

  // The banks of the river and the lake are pebbly; down at the sea they turn to sand, and widen.
  const coast = Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
  const seaside = smoothstep(0.72, 0.88, coast);
  const bankTop = lerp(0.5, 1.05, seaside);
  shore.copy(bank).lerp(sand, seaside);
  wear(layers, shore, low(bankTop - 0.2, h));
  layers.under.lerp(wetSand, smoothstep(0.14, -0.08, h));
  layers.under.lerp(riverBed, smoothstep(-0.15, -0.5, h) * 0.6);
  layers.under.lerp(seaBed, smoothstep(-0.7, -2.6, h));
});

/** Shade, and so moss, under every tree. */
function shadeSpots(): ShadeSpot[] {
  const { trees, groveTrees } = getScenery();
  return [...trees, ...groveTrees].map((tree) => ({ x: tree.x, z: tree.z, radius: TREE_CROWN[tree.kind] * tree.scale * 1.1 }));
}

export const VALLEY_LOOK: WorldLook = {
  sky: SKY,
  // The island is twice as wide as the others, so the haze starts further away.
  fogRange: [75, 320],
  light: {
    sun: LIGHT.sun,
    sunStrength: 2.5,
    skyBounce: LIGHT.skyBounce,
    groundBounce: LIGHT.groundBounce,
    bounceStrength: 2.0,
  },
  water: WATER,
  cloud: "#ffffff",
  blobShadow: "#2c5a3a",
  shadeSpots,
  paintGround,
  pathBorder: GROUND.pathBorder,
  soil: { pebbles: 0.16 },
};

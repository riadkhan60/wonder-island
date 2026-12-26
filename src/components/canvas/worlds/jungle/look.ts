/** How Jungle Falls looks: its sky, light, water and the paint on its ground. */
import * as THREE from "three";
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { WORLD } from "@/game/world/jungle/config";
import { FALLS, KAPOK } from "@/game/world/jungle/layout";
import { getScenery } from "@/game/world/jungle/scenery";
import { PLATEAU, POOL, RIVER, SKY_POOL } from "@/game/world/jungle/sites";
import {
  coastRadius,
  pathDistance,
  plateauDistance,
  plateauRise,
  poolDistance,
  poolReach,
  riverDistance,
  skyPoolDistance,
} from "@/game/world/jungle/terrain";
import { PATH_HALF, inLayers, low, wear } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { bareRock, TREE_CROWN } from "./models";
import { GROUND, LIGHT, SKY, WATER } from "./palette";

const grass = new THREE.Color(GROUND.grass);
const grassDeep = new THREE.Color(GROUND.grassDeep);
const grassSun = new THREE.Color(GROUND.grassSun);
const moss = new THREE.Color(GROUND.moss);
const shadeGrass = new THREE.Color(GROUND.shade);
const trail = new THREE.Color(GROUND.trail);
const trailPale = new THREE.Color(GROUND.trailPale);
const bank = new THREE.Color(GROUND.bank);
const sand = new THREE.Color(GROUND.sand);
const wetSand = new THREE.Color(GROUND.wetSand);
const riverBed = new THREE.Color(GROUND.riverBed);
const seaBed = new THREE.Color(GROUND.seaBed);
const rockDeep = new THREE.Color(GROUND.rockDeep);
const rockMoss = new THREE.Color(GROUND.rockMoss);
const wetRock = new THREE.Color(GROUND.wetRock);
const mixed = new THREE.Color();
const path = new THREE.Color();

/** How far the banks of the river reach from its middle line. */
const RIVER_REACH = RIVER.halfWidth + RIVER.bank;

const paintGround = inLayers((color, { x, z, height: h, steepness, shade }, layers) => {
  // Lush green from shore to shore, with deeper patches and patches where the sun gets through.
  const patch = fbm2D(x * 0.06 + 11, z * 0.06 - 4, WORLD.seed + 9, 2);
  const sunny = fbm2D(x * 0.035 - 23, z * 0.035 + 9, WORLD.seed + 21, 2);
  color.copy(grass).lerp(grassDeep, smoothstep(0.4, 0.68, patch));
  color.lerp(grassSun, smoothstep(0.55, 0.8, sunny) * 0.7);

  // Soft moss near the river and the plunge pool.
  const fromWater = Math.min(riverDistance(x, z) - RIVER_REACH, poolDistance(x, z) - poolReach(x, z));
  color.lerp(moss, smoothstep(7, 0, fromWater) * 0.6);

  // Steeper ground is a touch darker, which gives the hills their shape.
  color.lerp(grassDeep, smoothstep(0.03, 0.2, steepness) * 0.45);

  // Under the trees the ground is in deep green shade.
  color.lerp(shadeGrass, Math.min(1, shade * 2.6));

  // The steep face under the waterfall is bare rock. The rock is a mesh of its own, in crisp ledges
  // (see buildCliffFace); the ground under it is dark, and round its ragged edges it is mossy.
  const rise = plateauRise(x, z);
  const bare = bareRock(x, z);
  color.lerp(rockMoss, smoothstep(0.12, 0.42, bare) * 0.8);
  color.lerp(rockDeep, smoothstep(0.42, 0.55, bare));
  layers.grass = 1 - smoothstep(0.3, 0.55, bare);

  // Splashed by the falling water, the rock at the foot of the falls is dark and wet.
  const underFalls = Math.abs(x - FALLS.x) < FALLS.width ? smoothstep(FALLS.width, FALLS.width * 0.4, Math.abs(x - FALLS.x)) : 0;
  const nearFoot = smoothstep(POOL.radius + POOL.fallsBank + 3.5, POOL.radius, poolDistance(x, z)) * smoothstep(POOL.z - 2, POOL.z - POOL.radius, z);
  color.lerp(wetRock, underFalls * nearFoot * 0.75);

  // Trails of trodden earth; up on the plateau they are worn pale.
  path.copy(trail).lerp(trailPale, smoothstep(0.6, 0.95, rise));
  wear(layers, path, PATH_HALF - pathDistance(x, z));

  // The pool on the plateau has a bed of green pebbles.
  wear(layers, riverBed, SKY_POOL.radius - skyPoolDistance(x, z));
  // The flat top of the plateau, out in the sun, is a little paler.
  color.lerp(grassSun, smoothstep(PLATEAU.topRadius, PLATEAU.topRadius - 5, plateauDistance(x, z)) * (1 - bare) * 0.25);

  // Muddy banks down by the river; down at the sea they turn to beach, and widen.
  const coast = Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
  const seaside = smoothstep(0.72, 0.88, coast);
  const bankTop = lerp(0.45, 1.05, seaside);
  mixed.copy(bank).lerp(sand, seaside);
  mixed.lerp(rockDeep, bare);
  wear(layers, mixed, low(bankTop - 0.2, h));
  layers.under.lerp(wetSand, smoothstep(0.14, -0.08, h));
  layers.under.lerp(riverBed, smoothstep(-0.12, -0.45, h) * 0.65);
  layers.under.lerp(seaBed, smoothstep(-0.7, -2.6, h));
});

/** Deep shade under every tree, under the ring of palms and under the great kapok. */
function shadeSpots(): ShadeSpot[] {
  const { trees, ringPalms } = getScenery();
  return [
    ...[...trees, ...ringPalms].map((tree) => ({ x: tree.x, z: tree.z, radius: TREE_CROWN[tree.kind] * tree.scale * 1.1 })),
    { x: KAPOK.x, z: KAPOK.z, radius: KAPOK.reach * 1.05 },
  ];
}

export const JUNGLE_LOOK: WorldLook = {
  sky: SKY,
  // A big island: the warm, damp haze starts far away.
  fogRange: [78, 330],
  light: {
    sun: LIGHT.sun,
    sunStrength: 2.4,
    skyBounce: LIGHT.skyBounce,
    groundBounce: LIGHT.groundBounce,
    bounceStrength: 1.9,
  },
  water: WATER,
  cloud: "#ffffff",
  blobShadow: "#2f5a2a",
  shadeSpots,
  paintGround,
  soil: { pebbles: 0.16 },
};

/** How Sunny Savanna looks: its sky, light, water and the paint on its ground. */
import * as THREE from "three";
import { lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { waysTo } from "@/game/world/curves";
import { WORLD } from "@/game/world/savanna/config";
import { BAOBAB, NPCS, TERMITE_TOWERS } from "@/game/world/savanna/layout";
import { getScenery } from "@/game/world/savanna/scenery";
import { LAKE, PATHS, RIVER, TABLE_ROCK } from "@/game/world/savanna/sites";
import { coastRadius, lakeDistance, riverDistance, rockDistance, rockRise } from "@/game/world/savanna/terrain";
import { inLayers, low, tread, wear } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { TREE_CROWN } from "./models";
import { GROUND, LIGHT, SKY, WATER } from "./palette";

const grass = new THREE.Color(GROUND.grass);
const grassDeep = new THREE.Color(GROUND.grassDeep);
const grassSun = new THREE.Color(GROUND.grassSun);
const grassGreen = new THREE.Color(GROUND.grassGreen);
const shadeGrass = new THREE.Color(GROUND.shade);
const trail = new THREE.Color(GROUND.trail);
const bank = new THREE.Color(GROUND.bank);
const sand = new THREE.Color(GROUND.sand);
const wetSand = new THREE.Color(GROUND.wetSand);
const riverBed = new THREE.Color(GROUND.riverBed);
const seaBed = new THREE.Color(GROUND.seaBed);
const rock = new THREE.Color(GROUND.rock);
const rockDeep = new THREE.Color(GROUND.rockDeep);
const rockTop = new THREE.Color(GROUND.rockTop);
const ledge = new THREE.Color(GROUND.ledge);
const mixed = new THREE.Color();
const path = new THREE.Color();

/** How far the banks of the river and the watering hole reach from their middles. */
const RIVER_REACH = RIVER.halfWidth + RIVER.bank;
const LAKE_REACH = LAKE.radius + LAKE.bank;

/** The middle of the termite towers, where the ground is red clay. */
const TOWERS = {
  x: TERMITE_TOWERS.reduce((sum, tower) => sum + tower.x, 0) / TERMITE_TOWERS.length,
  z: TERMITE_TOWERS.reduce((sum, tower) => sum + tower.z, 0) / TERMITE_TOWERS.length,
};

/** The paths, and a little way from them to everybody who stands beside one. */
const WAYS = [...PATHS, ...waysTo(PATHS, NPCS)];

const paintGround = inLayers((color, { x, z, height: h, steepness, shade }, layers) => {
  // Golden grass, with deeper patches and patches the sun has bleached pale.
  const patch = fbm2D(x * 0.05 + 5, z * 0.05 + 17, WORLD.seed + 9, 2);
  const sunny = fbm2D(x * 0.03 - 31, z * 0.03 + 12, WORLD.seed + 21, 2);
  color.copy(grass).lerp(grassDeep, smoothstep(0.42, 0.7, patch));
  color.lerp(grassSun, smoothstep(0.52, 0.78, sunny) * 0.85);

  // Near the river and the watering hole the grass is still green.
  const fromWater = Math.min(riverDistance(x, z) - RIVER_REACH, lakeDistance(x, z) - LAKE_REACH);
  color.lerp(grassGreen, smoothstep(9, 0, fromWater) * 0.75);

  // Steeper ground is a touch darker, which gives the hills their shape.
  color.lerp(grassDeep, smoothstep(0.03, 0.2, steepness) * 0.4);

  // In the shade of a tree the grass stays greener.
  color.lerp(shadeGrass, Math.min(1, shade * 2.4));

  // Red clay round the termite towers.
  color.lerp(trail, smoothstep(5.5, 2.5, Math.hypot(x - TOWERS.x, z - TOWERS.z)) * 0.55);

  // Table Rock is bare red rock higher up, in bands like a layer cake, with a pale ledge and a pale flat top.
  const fromRock = rockDistance(x, z);
  let bare = 0;
  if (fromRock < TABLE_ROCK.radius) {
    const ragged = (fbm2D(x * 0.12 + 3, z * 0.12 - 8, WORLD.seed + 33, 2) - 0.5) * 0.25;
    bare = smoothstep(0.2, 0.4, rockRise(x, z) + ragged);
    const band = 0.5 + 0.5 * Math.sin(h * 2.6 + ragged * 6);
    mixed.copy(rock).lerp(rockDeep, band * 0.5 + smoothstep(0.08, 0.3, steepness) * 0.3);
    const onLedge = smoothstep(TABLE_ROCK.ledge.width / 2 + 0.9, TABLE_ROCK.ledge.width / 2, Math.abs(fromRock - TABLE_ROCK.ledge.radius));
    mixed.lerp(ledge, onLedge * 0.85);
    mixed.lerp(rockTop, smoothstep(TABLE_ROCK.topRadius + 1.5, TABLE_ROCK.topRadius - 0.5, fromRock));
    color.lerp(mixed, bare);
  }
  layers.grass = 1 - bare;

  // Trails of trodden red earth; up on the rock they are worn pale.
  path.copy(trail).lerp(rockTop, bare * 0.7);
  tread(layers, path, WAYS, x, z);

  // The banks of the river and the watering hole are sandy; down at the sea they turn to beach, and widen.
  const coast = Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
  const seaside = smoothstep(0.72, 0.88, coast);
  const bankTop = lerp(0.5, 1.05, seaside);
  mixed.copy(bank).lerp(sand, seaside);
  wear(layers, mixed, low(bankTop - 0.2, h));
  layers.under.lerp(wetSand, smoothstep(0.14, -0.08, h));
  layers.under.lerp(riverBed, smoothstep(-0.15, -0.5, h) * 0.6);
  layers.under.lerp(seaBed, smoothstep(-0.7, -2.6, h));
});

/** Shade, and so greener grass, under every tree and under the big old baobab. */
function shadeSpots(): ShadeSpot[] {
  const { trees, groveTrees } = getScenery();
  return [
    ...[...trees, ...groveTrees].map((tree) => ({ x: tree.x, z: tree.z, radius: TREE_CROWN[tree.kind] * tree.scale * 1.1 })),
    { x: BAOBAB.x, z: BAOBAB.z, radius: BAOBAB.reach * 1.05 },
  ];
}

export const SAVANNA_LOOK: WorldLook = {
  sky: SKY,
  // The biggest island of all, so the haze starts further away still.
  fogRange: [80, 340],
  light: {
    sun: LIGHT.sun,
    sunStrength: 2.5,
    skyBounce: LIGHT.skyBounce,
    groundBounce: LIGHT.groundBounce,
    bounceStrength: 1.9,
  },
  water: WATER,
  cloud: "#ffffff",
  blobShadow: "#6a5426",
  shadeSpots,
  paintGround,
  pathBorder: GROUND.pathBorder,
  soil: { pebbles: 0.16 },
};

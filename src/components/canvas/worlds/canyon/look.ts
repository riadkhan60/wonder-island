/** How Turbo Canyon looks: its sky, light, water and the paint on its ground. */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { waysTo } from "@/game/world/curves";
import { roadDistance } from "@/game/world/canyon/circuit";
import { WORLD } from "@/game/world/canyon/config";
import { GARAGE_HOUSE, GIANT_CACTUS, HOME, HOUSES, MESAS, NPCS, POST } from "@/game/world/canyon/layout";
import { CACTUS_SIZE, CRAG_SIZE, PALM_SIZE, getScenery } from "@/game/world/canyon/scenery";
import { CIRCUIT, OASIS, PATHS, PAVED } from "@/game/world/canyon/sites";
import { BASE_HEIGHT } from "@/game/world/canyon/terrain";
import { inLayers, low, tread } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { GROUND, LIGHT, SKY, WATER } from "./palette";

const sand = new THREE.Color(GROUND.sand);
const sandLight = new THREE.Color(GROUND.sandLight);
const sandDeep = new THREE.Color(GROUND.sandDeep);
const sandShade = new THREE.Color(GROUND.sandShade);
const trail = new THREE.Color(GROUND.trail);
const rock = new THREE.Color(GROUND.rock);
const rockDark = new THREE.Color(GROUND.rockDark);
const tarmac = new THREE.Color(GROUND.tarmac);
const oasis = new THREE.Color(GROUND.oasis);
const poolBed = new THREE.Color(GROUND.poolBed);
const shore = new THREE.Color(GROUND.shore);
const wetShore = new THREE.Color(GROUND.wetShore);
const seaBed = new THREE.Color(GROUND.seaBed);

const stone = new THREE.Color();

/**
 * The ground under the road and the paved grounds is painted as dark as they
 * are, so that nothing light can flicker through them from far away. The dark
 * is full `DARK_FROM` inside their edge and gone `DARK_TO` inside it: between
 * two points of the ground's grid it fades, and it must have faded before
 * the edge.
 */
const DARK_FROM = 1.7;
const DARK_TO = 0.7;

/** How high one layer of the banks' rock is, light and dark together. */
const LAYER = 1.6;

/** How far inside the nearest paved ground a point is: less than nothing outside them all. */
function insidePaved(x: number, z: number): number {
  let best = -Infinity;
  for (const r of PAVED) best = Math.max(best, Math.min(x - r.west, r.east - x, z - r.north, r.south - z));
  return best;
}

/** The paths, and a little way from them to everybody who stands beside one. */
const WAYS = [...PATHS, ...waysTo(PATHS, NPCS)];

const paintGround = inLayers((color, { x, z, height: h, steepness, shade }, layers) => {
  // Sand: bleached lighter in patches, and deeper where it lies thick.
  const thick = fbm2D(x * 0.06 - 9, z * 0.06 + 23, WORLD.seed + 9, 2);
  const bleached = fbm2D(x * 0.035 + 17, z * 0.035 - 4, WORLD.seed + 21, 2);
  color.copy(sand).lerp(sandDeep, smoothstep(0.5, 0.66, thick) * 0.95);
  color.lerp(sandLight, smoothstep(0.5, 0.66, bleached) * 0.95);

  // The canyon's banks are red rock in layers: up their steep sides and along
  // their tops. The dunes are too low and too gentle to be anything but sand.
  const up = h - BASE_HEIGHT;
  const rocky = Math.max(smoothstep(0.09, 0.13, steepness), smoothstep(2.3, 2.9, up));
  if (rocky > 0) {
    const layer = Math.sin((up / LAYER) * Math.PI * 2 + fbm2D(x * 0.08, z * 0.08, WORLD.seed + 41, 2) * 3);
    stone.copy(rock).lerp(rockDark, smoothstep(-0.25, 0.25, layer));
    color.lerp(stone, rocky);
  }

  // Trails of pale packed sand.
  tread(layers, trail, WAYS, x, z, -low(0.6, h));

  // Soft shade under the cacti, the palms and the rocks, and round the houses.
  color.lerp(sandShade, Math.min(1, shade * 1.6));

  // Dark under the road and the paved grounds.
  const fromRoad = roadDistance(x, z, CIRCUIT.halfWidth + 2);
  const dark = Math.max(smoothstep(CIRCUIT.halfWidth - DARK_TO, CIRCUIT.halfWidth - DARK_FROM, fromRoad), smoothstep(DARK_TO, DARK_FROM, insidePaved(x, z)));
  color.lerp(tarmac, dark);
  layers.under.lerp(tarmac, dark);

  // Down at the sea: a pale beach, then the sea bed.
  color.lerp(shore, smoothstep(1, 0.6, h));
  color.lerp(wetShore, smoothstep(0.15, -0.1, h));
  color.lerp(seaBed, smoothstep(-0.3, -1.6, h));

  // The oasis: grass right down to the water, and a turquoise bed under it.
  const fromOasis = Math.hypot(x - OASIS.x, z - OASIS.z);
  if (fromOasis < OASIS.radius + OASIS.shore + 1.5) {
    const green = smoothstep(OASIS.radius + OASIS.shore + 1.5, OASIS.radius + 1.5, fromOasis);
    color.lerp(oasis, green * 0.95);
    color.lerp(poolBed, smoothstep(0.3, -0.25, h));
    layers.grass = green * smoothstep(0, 0.4, h);
  }
});

/** Soft shade under everything that grows or stands on the sand: narrow round a cactus, wide under a palm, and widest round a mesa. */
function shadeSpots(): ShadeSpot[] {
  const { cacti, palms, rocks, crags } = getScenery();
  return [
    ...cacti.map((cactus) => ({ x: cactus.x, z: cactus.z, radius: CACTUS_SIZE[cactus.kind].reach * cactus.scale * 1.3 })),
    ...palms.map((palm) => ({ x: palm.x, z: palm.z, radius: PALM_SIZE.reach * palm.scale * 1.25 })),
    ...rocks.filter((boulder) => boulder.solid).map((boulder) => ({ x: boulder.x, z: boulder.z, radius: boulder.scale * 1.9 })),
    ...crags.map((crag) => ({ x: crag.x, z: crag.z, radius: CRAG_SIZE.reach * crag.scale * 1.5 })),
    ...[...HOUSES, POST, GARAGE_HOUSE, HOME].map((house) => ({ x: house.x, z: house.z, radius: house.radius * 1.6 })),
    ...MESAS.map((mesa) => ({ x: mesa.x, z: mesa.z, radius: mesa.radius * 1.35 })),
    { x: GIANT_CACTUS.x, z: GIANT_CACTUS.z, radius: 2.6 },
  ];
}

export const CANYON_LOOK: WorldLook = {
  sky: SKY,
  // Desert air is clear, and a kart needs to be seen coming from far off: the haze only gathers out over the sea.
  fogRange: [90, 360],
  light: {
    sun: LIGHT.sun,
    sunStrength: 2.5,
    skyBounce: LIGHT.skyBounce,
    groundBounce: LIGHT.groundBounce,
    bounceStrength: 1.7,
  },
  water: WATER,
  cloud: "#fff8ee",
  // Deep and cool, so that a soft shadow darkens the dark road as well as the bright sand.
  blobShadow: "#2e2236",
  shadeSpots,
  paintGround,
  pathBorder: GROUND.pathBorder,
  soil: { ripples: 0.1, pebbles: 0.05 },
  plainGround: true,
};

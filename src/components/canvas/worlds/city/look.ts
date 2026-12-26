/** How Cogwheel City looks: its sky, light, water and the paint on its ground. */
import * as THREE from "three";
import { clamp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { roadNearest } from "@/game/world/city/circuit";
import { WORLD } from "@/game/world/city/config";
import { GARDEN_TUBS, HOME, HOUSES, STANDING } from "@/game/world/city/layout";
import { BUSH_SIZE, getScenery, PARTS_SIZE, TREE_SIZE } from "@/game/world/city/scenery";
import { CIRCUIT, HILL } from "@/game/world/city/sites";
import { canalDistance, coastRadius } from "@/game/world/city/terrain";
import { inLayers, wear } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { GROUND, LIGHT, PAVING, RACE, SKY, WATER } from "./palette";
import { COURTS, pavedDistance } from "@/game/world/city/paving";

const colour = Object.fromEntries(Object.entries(GROUND).map(([name, hex]) => [name, new THREE.Color(hex)])) as Record<keyof typeof GROUND, THREE.Color>;
const joint = new THREE.Color(PAVING.joint);
const court = new THREE.Color(PAVING.court[0]);
const verge = new THREE.Color(RACE.verge);
const bed = new THREE.Color();

/*
 * The ground is painted at points more than a metre apart, so each colour runs
 * into the next over a couple of metres: any quicker, and its edge has teeth
 * like a saw. Where an edge should be crisp, the stones and the road have it.
 */

/** How much of the ground at a point is the dark floor under the light's court. */
function courtShare(x: number, z: number): number {
  const { light } = COURTS;
  return smoothstep(0, -1.6, Math.max(Math.abs(x - light.x) - light.halfX, Math.abs(z - light.z) - light.halfZ));
}

const paintGround = inLayers((color, { x, z, height: h, shade }, layers) => {
  const road = roadNearest(x, z);
  // Grass, in soft drifts of two greens, brighter up on the hill.
  const drift = fbm2D(x * 0.055 + 4, z * 0.055 - 7, WORLD.seed + 9, 2);
  color.copy(colour.grass).lerp(colour.grassDeep, clamp(smoothstep(0.36, 0.66, drift), 0, 1));
  color.lerp(colour.hill, 0.75 * smoothstep(HILL.radius, HILL.radius * 0.4, Math.hypot(x - HILL.x, z - HILL.z)));
  color.lerp(colour.grassShade, Math.min(1, shade * 1.7));
  layers.grass = 1;

  // Pale grit along the race road, and what lies under the honeycomb and shows in its joints.
  wear(layers, verge, CIRCUIT.halfWidth + 0.95 - road.distance);
  wear(layers, joint, 0.5 - pavedDistance(x, z));
  layers.under.lerp(court, courtShare(x, z));

  // The canal: stone banks, wet at the water's edge, and its bed.
  const canal = canalDistance(x, z);
  const outwards = Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
  const seaside = smoothstep(0.9, 0.96, outwards);
  wear(layers, colour.bank, 3.2 - canal);
  layers.under.lerp(colour.wetBank, smoothstep(0.9, -0.1, canal));
  // The shore: sand, wet sand, and the bed of the sea.
  wear(layers, colour.shore, Math.min((outwards - 0.9475) * WORLD.islandRadius, canal - 0.5));
  layers.under.lerp(colour.wetShore, seaside * smoothstep(0.2, -0.15, h));
  bed.copy(colour.canalBed).lerp(colour.seaBed, seaside);
  layers.under.lerp(bed, Math.max(smoothstep(-0.2, -1.5, canal), smoothstep(-0.25, -1.2, h)));
});

function shadeSpots(): ShadeSpot[] {
  const { trees, bushes, parts } = getScenery();
  return [
    ...trees.map((t) => ({ x: t.x, z: t.z, radius: TREE_SIZE[t.kind].reach * t.scale * 1.25 })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, radius: BUSH_SIZE.reach * b.scale * 1.25 })),
    ...parts.map((p) => ({ x: p.x, z: p.z, radius: PARTS_SIZE[p.kind] * p.scale * 1.6 })),
    ...STANDING.filter((thing) => thing.radius >= 1.4 && !HOUSES.some((house) => house.id === thing.id)).map((thing) => ({ x: thing.x, z: thing.z, radius: thing.radius * 1.4 })),
    ...GARDEN_TUBS.map((tub) => ({ x: tub.x, z: tub.z, radius: tub.radius * 1.6 })),
    ...HOUSES.map((house) => ({ x: house.x, z: house.z, radius: house.radius * 1.5 })),
    { x: HOME.x, z: HOME.z, radius: HOME.radius * 1.4 },
  ];
}

export const CITY_LOOK: WorldLook = {
  sky: SKY,
  fogRange: [95, 360],
  light: { sun: LIGHT.sun, sunStrength: 2.4, skyBounce: LIGHT.skyBounce, groundBounce: LIGHT.groundBounce, bounceStrength: 1.9 },
  water: WATER,
  cloud: "#fffaf2",
  blobShadow: "#3a4a52",
  shadeSpots,
  paintGround,
  plainGround: true,
};

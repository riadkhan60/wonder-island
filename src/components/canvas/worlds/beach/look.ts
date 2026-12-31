/** How Seashell Bay looks: its sky, light, water and the paint on its sand. */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { waysTo } from "@/game/world/curves";
import { WORLD } from "@/game/world/beach/config";
import { NPCS, PARASOLS, ROCK_POOLS } from "@/game/world/beach/layout";
import { getScenery, type PalmKind } from "@/game/world/beach/scenery";
import { HILLS, PATHS } from "@/game/world/beach/sites";
import { inLayers, low, tread } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { PALM_LEAN } from "./models";
import { GROUND, LIGHT, SKY, WATER } from "./palette";

const sand = new THREE.Color(GROUND.sand);
const sandLight = new THREE.Color(GROUND.sandLight);
const sandWarm = new THREE.Color(GROUND.sandWarm);
const trail = new THREE.Color(GROUND.trail);
const shade = new THREE.Color(GROUND.shade);
const grass = new THREE.Color(GROUND.grass);
const grassDeep = new THREE.Color(GROUND.grassDeep);
const dampSand = new THREE.Color(GROUND.dampSand);
const wetSand = new THREE.Color(GROUND.wetSand);
const lagoonBed = new THREE.Color(GROUND.lagoonBed);
const seaBed = new THREE.Color(GROUND.seaBed);
const meadow = new THREE.Color();

const lighthouseHill = HILLS[0];

/** The paths, and a little way from them to everybody who stands beside one. */
const WAYS = [...PATHS, ...waysTo(PATHS, NPCS)];

const paintGround = inLayers((color, { x, z, height: h, steepness, shade: shadeAmount }, layers) => {
  // Sand: warmer hollows and sun-bleached patches.
  const patch = fbm2D(x * 0.07 + 11, z * 0.07 + 3, WORLD.seed + 9, 2);
  const bleach = fbm2D(x * 0.035 - 20, z * 0.035 + 40, WORLD.seed + 21, 2);
  color.copy(sand).lerp(sandWarm, smoothstep(0.42, 0.72, patch) * 0.55);
  color.lerp(sandLight, smoothstep(0.5, 0.76, bleach) * 0.75);

  // Slopes are a touch warmer, which gives the dunes their shape.
  color.lerp(sandWarm, smoothstep(0.03, 0.2, steepness) * 0.65);

  // Grass grows on the lighthouse hill, and nowhere else: the big dune stays sand.
  const fromHill = Math.hypot(x - lighthouseHill.x, z - lighthouseHill.z) + (patch - 0.5) * 3.5;
  const grassMask = smoothstep(lighthouseHill.radius * 0.8, lighthouseHill.radius * 0.5, fromHill);
  if (grassMask > 0) {
    meadow.copy(grass).lerp(grassDeep, smoothstep(0.4, 0.7, bleach));
    color.lerp(meadow, grassMask);
    layers.grass = grassMask;
  }

  // Shade under the palms and the parasols.
  color.lerp(shade, shadeAmount);

  // Trails of crushed pink shells, down to where the waves come.
  tread(layers, trail, WAYS, x, z, -low(0.5, h));

  // The sand around a rock pool is damp.
  for (const pool of ROCK_POOLS) {
    const fromPool = Math.hypot(x - pool.x, z - pool.z);
    if (fromPool < pool.radius + 1.2) color.lerp(dampSand, smoothstep(pool.radius + 1.2, pool.radius + 0.3, fromPool) * 0.85);
  }

  // The water's edge: damp sand, wet sand, then the pale bed of the lagoon and the deeper sea.
  color.lerp(dampSand, smoothstep(0.62, 0.22, h));
  color.lerp(wetSand, smoothstep(0.16, -0.06, h));
  color.lerp(lagoonBed, smoothstep(-0.12, -0.42, h) * 0.9);
  color.lerp(seaBed, smoothstep(-0.7, -2.6, h));
});

/** How far the crown of a palm hangs over from its foot, and how wide its shade is. */
const CROWNS: Record<PalmKind, { lean: number; radius: number }> = {
  tall: { lean: PALM_LEAN.tall, radius: 1.7 },
  bent: { lean: PALM_LEAN.bent, radius: 1.6 },
  fan: { lean: 0, radius: 1.2 },
};

function shadeSpots(): ShadeSpot[] {
  const spots: ShadeSpot[] = getScenery().palms.map((palm) => {
    const crown = CROWNS[palm.kind];
    // A palm leans towards its own +x, so that is where its shade falls.
    return {
      x: palm.x + Math.cos(palm.yaw) * crown.lean * palm.scale,
      z: palm.z - Math.sin(palm.yaw) * crown.lean * palm.scale,
      radius: crown.radius * palm.scale,
    };
  });
  for (const parasol of PARASOLS) spots.push({ x: parasol.x, z: parasol.z, radius: 2.1 });
  return spots;
}

export const BEACH_LOOK: WorldLook = {
  sky: SKY,
  fogRange: [60, 260],
  light: {
    sun: LIGHT.sun,
    sunStrength: 2.5,
    skyBounce: LIGHT.skyBounce,
    groundBounce: LIGHT.groundBounce,
    bounceStrength: 2.0,
  },
  water: WATER,
  cloud: "#ffffff",
  blobShadow: "#7a5530",
  shadeSpots,
  paintGround,
  pathBorder: GROUND.pathBorder,
  soil: { ripples: 0.13 },
};

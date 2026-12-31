/** How Breezy Peaks looks: its sky, light, water and the paint on its ground. */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { waysTo } from "@/game/world/curves";
import { WORLD } from "@/game/world/peaks/config";
import { GROTTO, HOME, NPCS } from "@/game/world/peaks/layout";
import { runCover } from "@/game/world/peaks/run";
import { BAMBOO_SIZE, getScenery, TREE_SIZE } from "@/game/world/peaks/scenery";
import { LAKE, MEADOW, PATHS, STATIONS } from "@/game/world/peaks/sites";
import { lakeDistance, snowCover } from "@/game/world/peaks/terrain";
import { inLayers, low, tread, wear } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { GROUND, LIGHT, SKY, WATER } from "./palette";

const grass = new THREE.Color(GROUND.grass);
const grassLight = new THREE.Color(GROUND.grassLight);
const grassDeep = new THREE.Color(GROUND.grassDeep);
const meadow = new THREE.Color(GROUND.meadow);
const grassShade = new THREE.Color(GROUND.grassShade);
const earth = new THREE.Color(GROUND.earth);
const rock = new THREE.Color(GROUND.rock);
const rockDark = new THREE.Color(GROUND.rockDark);
const snow = new THREE.Color(GROUND.snow);
const snowCool = new THREE.Color(GROUND.snowCool);
const snowWarm = new THREE.Color(GROUND.snowWarm);
const snowShade = new THREE.Color(GROUND.snowShade);
const trodden = new THREE.Color(GROUND.trodden);
const run = new THREE.Color(GROUND.run);
const grotto = new THREE.Color(GROUND.grotto);
const shore = new THREE.Color(GROUND.shore);
const wetShore = new THREE.Color(GROUND.wetShore);
const lakeBed = new THREE.Color(GROUND.lakeBed);
const seaBed = new THREE.Color(GROUND.seaBed);

const stone = new THREE.Color();
const white = new THREE.Color();
const shadeColour = new THREE.Color();
const trail = new THREE.Color();

/** 1 well inside the fence of the lambs' meadow, easing to 0 just outside it. */
function insideMeadow(x: number, z: number): number {
  const out = Math.max(Math.abs(x - MEADOW.x) - MEADOW.halfWidth, Math.abs(z - MEADOW.z) - MEADOW.halfDepth);
  return smoothstep(0.6, -0.6, out);
}

/** The paths, and a little way from them to everybody who stands beside one and to the cable car. */
const WAYS = [...PATHS, ...waysTo(PATHS, [...NPCS, STATIONS.cable])];

const paintGround = inLayers((color, { x, z, height: h, steepness, shade }, layers) => {
  // Meadow grass: lighter patches in the sun, deeper ones where it grows thick.
  const thick = fbm2D(x * 0.06 + 3, z * 0.06 - 11, WORLD.seed + 9, 2);
  const sunny = fbm2D(x * 0.03 + 21, z * 0.03 + 8, WORLD.seed + 21, 2);
  color.copy(grass).lerp(grassDeep, smoothstep(0.5, 0.68, thick) * 0.9);
  color.lerp(grassLight, smoothstep(0.5, 0.68, sunny) * 0.9);

  // Inside the fence of the lambs' meadow the grass is short and light.
  color.lerp(meadow, insideMeadow(x, z));

  // Bare rock shows through in patches where the mountain is steep.
  const crag = fbm2D(x * 0.09 - 7, z * 0.09 + 13, WORLD.seed + 41, 2);
  const rocky = smoothstep(0.08, 0.13, steepness) * smoothstep(0.4, 0.52, crag) * smoothstep(2.5, 5, h);
  stone.copy(rock).lerp(rockDark, smoothstep(0.55, 0.72, crag));
  color.lerp(stone, rocky);

  // Snow on the upper mountain and all the way down the sled run, drifting
  // cooler here and warmer there; slopes catch less of the sky. The run's own
  // snow is packed, a shade bluer, so a child can see where to race.
  const cover = snowCover(x, z, h);
  if (cover > 0) {
    const drift = fbm2D(x * 0.07 + 5, z * 0.07 - 9, WORLD.seed + 19, 2);
    white.copy(snow).lerp(snowCool, smoothstep(0.5, 0.7, drift) * 0.9);
    white.lerp(snowWarm, smoothstep(0.45, 0.3, drift) * 0.9);
    white.lerp(snowCool, smoothstep(0.08, 0.17, steepness) * 0.5);
    white.lerp(run, runCover(x, z));
    color.lerp(white, cover);
  }

  layers.grass = (1 - rocky) * (1 - cover);

  // Soft shade under the trees: a deeper green on the grass, blue on the snow.
  shadeColour.copy(grassShade).lerp(snowShade, cover);
  color.lerp(shadeColour, Math.min(1, shade * 1.6));

  // Trails of trodden earth, and of trodden snow where they climb into the snow.
  // They stop at the sled run, whose snow lies over them.
  trail.copy(earth).lerp(trodden, smoothstep(0.3, 0.7, cover));
  tread(layers, trail, WAYS, x, z, 2 - 4 * runCover(x, z));

  // Glittering lilac sand on the floor of the crystal grotto.
  const fromGrotto = Math.hypot(x - GROTTO.x, z - GROTTO.z);
  wear(layers, grotto, GROTTO.radius - 0.85 - fromGrotto);

  // Down at the sea: a pebbly shore, then the sea bed.
  wear(layers, shore, low(0.525, h));
  layers.under.lerp(wetShore, smoothstep(0.15, -0.1, h));
  layers.under.lerp(seaBed, smoothstep(-0.3, -1.6, h));

  // The lake: a pebbly shore round it, and a turquoise bed under its clear water.
  const fromLake = lakeDistance(x, z);
  wear(layers, shore, LAKE.radius + 1.8 - fromLake);
  if (fromLake < LAKE.radius + LAKE.shore + 1) layers.under.lerp(lakeBed, smoothstep(0.25, -0.3, h));
});

/** Soft shade under the trees, the bamboo and the boulders, and round the chalet. */
function shadeSpots(): ShadeSpot[] {
  const { trees, bamboo, rocks } = getScenery();
  return [
    ...trees.map((tree) => ({ x: tree.x, z: tree.z, radius: TREE_SIZE[tree.kind].reach * tree.scale * 1.5 })),
    ...bamboo.map((clump) => ({ x: clump.x, z: clump.z, radius: BAMBOO_SIZE.reach * clump.scale * 1.6 })),
    ...rocks.filter((boulder) => boulder.solid).map((boulder) => ({ x: boulder.x, z: boulder.z, radius: boulder.scale * 1.9 })),
    { x: HOME.x, z: HOME.z, radius: HOME.radius * 1.6 },
  ];
}

export const PEAKS_LOOK: WorldLook = {
  sky: SKY,
  // Mountain air is clear: the haze only gathers far out over the sea.
  fogRange: [80, 330],
  light: {
    sun: LIGHT.sun,
    sunStrength: 2.3,
    skyBounce: LIGHT.skyBounce,
    groundBounce: LIGHT.groundBounce,
    bounceStrength: 1.8,
  },
  water: WATER,
  cloud: "#ffffff",
  blobShadow: "#4a6670",
  shadeSpots,
  paintGround,
  pathBorder: GROUND.pathBorder,
  soil: { ripples: 0.05, pebbles: 0.1 },
};

/** How Dewdrop Garden looks: its sky, light, water and the paint on its ground. */
import * as THREE from "three";
import { clamp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { waysTo } from "@/game/world/curves";
import { WORLD } from "@/game/world/garden/config";
import { APPLE, HOME, LEAF_HOUSE, NPCS, POT_HOUSES, WATERING_CAN } from "@/game/world/garden/layout";
import { FLOWER_SIZE, getScenery } from "@/game/world/garden/scenery";
import { CAKE_TABLE, DRUM, HILL, ISLET, PAINTING, PATCH, PATHS, PATH_HALF_WIDTH } from "@/game/world/garden/sites";
import { coastRadius } from "@/game/world/garden/terrain";
import { inLayers, low, tread, wear } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { GROUND, LIGHT, SKY, WATER } from "./palette";

const grass = new THREE.Color(GROUND.grass);
const grassDeep = new THREE.Color(GROUND.grassDeep);
const grassShade = new THREE.Color(GROUND.grassShade);
const moss = new THREE.Color(GROUND.moss);
const path = new THREE.Color(GROUND.path);
const soil = new THREE.Color(GROUND.soil);
const soilLight = new THREE.Color(GROUND.soilLight);
const bank = new THREE.Color(GROUND.bank);
const pondBed = new THREE.Color(GROUND.pondBed);
const shore = new THREE.Color(GROUND.shore);
const wetShore = new THREE.Color(GROUND.wetShore);
const seaBed = new THREE.Color(GROUND.seaBed);
const earth = new THREE.Color();
const edge = new THREE.Color();
const bed = new THREE.Color();

/** The grounds of the games that are trodden bare: the painting's, the cake table's and the drum's. */
const TRODDEN = [PAINTING, CAKE_TABLE, DRUM] as const;

/** How far a point is outside the vegetable patch: nothing inside it. */
function insidePatch(x: number, z: number): number {
  const { west, east, north, south } = PATCH.ground;
  const deep = Math.min(x - west, east - x, z - north, south - z);
  return deep > 0 ? deep : -Math.hypot(Math.max(west - x, 0, x - east), Math.max(north - z, 0, z - south));
}

/** The paths, and a little way from them to everybody who stands beside one. */
const WAYS = [...PATHS, ...waysTo(PATHS, NPCS)];

const paintGround = inLayers((color, { x, z, height: h, shade }, layers) => {
  // Grass, in soft patches of two greens.
  const patch = fbm2D(x * 0.06 + 2, z * 0.06 - 9, WORLD.seed + 9, 2);
  color.copy(grass).lerp(grassDeep, clamp(smoothstep(0.36, 0.66, patch), 0, 1));

  // Bright moss on the hill and on the islet.
  color.lerp(moss, 0.85 * smoothstep(HILL.radius * 0.95, HILL.radius * 0.5, Math.hypot(x - HILL.x, z - HILL.z)));
  color.lerp(moss, 0.85 * smoothstep(ISLET.outer, ISLET.outer * 0.6, Math.hypot(x - ISLET.x, z - ISLET.z)));

  // Soft shade under the flowers and round everything that stands.
  color.lerp(grassShade, Math.min(1, shade * 1.6));
  layers.grass = 1;

  // Trodden earth, pale, where the friends play their games.
  let trodden = 0;
  for (const g of TRODDEN) trodden = Math.max(trodden, smoothstep(g.radius, g.radius * 0.7, Math.hypot(x - g.x, z - g.z)));
  color.lerp(soilLight, trodden * 0.5);

  // The sandy bed of the paving stones.
  tread(layers, path, WAYS, x, z, Infinity, PATH_HALF_WIDTH);

  // The dug earth of the vegetable patch.
  const dug = fbm2D(x * 0.3 - 3, z * 0.3 + 7, WORLD.seed + 31, 2);
  earth.copy(soil).lerp(soilLight, smoothstep(0.4, 0.65, dug) * 0.5);
  wear(layers, earth, insidePatch(x, z) + 0.6);

  // Down at the water: a muddy edge to the pond and the stream, a beach by the sea.
  const seaside = smoothstep(0.7, 0.85, Math.hypot(x, z) / coastRadius(Math.atan2(z, x)));
  edge.copy(bank).lerp(shore, seaside);
  wear(layers, edge, low(0.8, h));
  layers.under.lerp(wetShore, smoothstep(0.15, -0.1, h) * seaside);
  bed.copy(pondBed).lerp(seaBed, seaside);
  layers.under.lerp(bed, smoothstep(-0.3, -1.2, h));
});

function shadeSpots(): ShadeSpot[] {
  const { flowers, grass: clumps, rocks } = getScenery();
  return [
    ...flowers.map((f) => ({ x: f.x, z: f.z, radius: FLOWER_SIZE[f.kind].reach * f.scale * 1.05 })),
    ...clumps.map((g) => ({ x: g.x, z: g.z, radius: 1.3 * g.scale })),
    ...rocks.filter((rock) => rock.solid).map((rock) => ({ x: rock.x, z: rock.z, radius: rock.scale * 1.7 })),
    ...[HOME, LEAF_HOUSE, ...POT_HOUSES, WATERING_CAN, APPLE].map((thing) => ({ x: thing.x, z: thing.z, radius: thing.radius * 1.4 })),
  ];
}

export const GARDEN_LOOK: WorldLook = {
  sky: SKY,
  fogRange: [80, 330],
  light: { sun: LIGHT.sun, sunStrength: 2.35, skyBounce: LIGHT.skyBounce, groundBounce: LIGHT.groundBounce, bounceStrength: 1.9 },
  water: WATER,
  cloud: "#fff8f0",
  blobShadow: "#2c4a3a",
  shadeSpots,
  paintGround,
  pathBorder: GROUND.pathBorder,
};

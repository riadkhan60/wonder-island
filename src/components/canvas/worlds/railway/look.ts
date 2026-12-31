/** How Whistle Junction looks: its sky, light, water and the paint on its ground. */
import * as THREE from "three";
import { clamp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { waysTo } from "@/game/world/curves";
import { WORLD } from "@/game/world/railway/config";
import { HOME, NPCS } from "@/game/world/railway/layout";
import { BUSH_SIZE, TREE_SIZE, getScenery } from "@/game/world/railway/scenery";
import { CLOCK_TOWER, ENGINE_SHED, FERN_BED, GOODS_YARD, HEATHER_HILL, NUMBER_LINE, PATHS, PLATFORM, SIGNAL_BOX, STATION, TURNTABLE, WATER_TOWER, type LevelRect } from "@/game/world/railway/sites";
import { coastRadius, outsideRect } from "@/game/world/railway/terrain";
import { trackDistance } from "@/game/world/railway/tracks";
import { inLayers, low, tread, wear } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { GROUND, LIGHT, SKY, WATER } from "./palette";

const paints = Object.fromEntries(Object.entries(GROUND).map(([name, hex]) => [name, new THREE.Color(hex)])) as Record<keyof typeof GROUND, THREE.Color>;

const mix = new THREE.Color();
const edge = new THREE.Color();
const bed = new THREE.Color();

/** The grass is mown and light up to `LINE_NEAR` from a track, and at its deepest and greenest from `LINE_FAR`. */
const LINE_NEAR = 5;
const LINE_FAR = 16;

/** Where the ground is trodden to cinders: the goods yard, and a ring round the turntable. */
const CINDER_RING = TURNTABLE.radius + 1.6;

/** How far inside a ground a point is; less than nothing outside of it. */
function insideRect(rect: LevelRect, x: number, z: number): number {
  const deep = Math.min(x - rect.west, rect.east - x, z - rect.north, rect.south - z);
  return deep > 0 ? deep : -outsideRect(rect, x, z);
}

/** How far inside the cinders a point is: they are scattered a stride beyond the edge of the yard, and of the ring. */
function insideCinders(x: number, z: number): number {
  return 1 + Math.max(insideRect(GOODS_YARD.ground, x, z), CINDER_RING - Math.hypot(x - TURNTABLE.x, z - TURNTABLE.z));
}

/** The paths, and a little way from them to everybody who stands beside one. */
const WAYS = [...PATHS, ...waysTo(PATHS, NPCS)];

const paintGround = inLayers((color, { x, z, height: h, shade }, layers) => {
  // Grass: mown and light along the line, deeper and greener out in the
  // meadows, in soft patches either way.
  const patch = fbm2D(x * 0.07 + 5, z * 0.07 - 13, WORLD.seed + 9, 2);
  const toLine = trackDistance(x, z, LINE_FAR + 2);
  color.copy(paints.grass).lerp(paints.grassDeep, clamp(smoothstep(LINE_NEAR, LINE_FAR, toLine) + (patch - 0.5) * 0.6, 0, 1));

  // Heather all over the hill in the south-west, and a little in patches in the meadows.
  const hill = HEATHER_HILL;
  const onHill = smoothstep(hill.radius * 1.02, hill.radius * 0.72, Math.hypot(x - hill.x, z - hill.z) + (patch - 0.5) * 7);
  if (onHill > 0) color.lerp(mix.copy(paints.heather).lerp(paints.heatherDeep, smoothstep(0.4, 0.62, fbm2D(x * 0.28, z * 0.28, WORLD.seed + 21, 2))), onHill * 0.9);

  // Soft shade under the trees, the bushes and the boulders, and round the buildings.
  color.lerp(paints.grassShade, Math.min(1, shade * 1.8));
  layers.grass = 1;

  // Footpaths of beaten earth.
  tread(layers, paints.path, WAYS, x, z);

  // The bed of ferns lies in dark, leafy earth.
  wear(layers, paints.fern, FERN_BED.radius + 0.4 - Math.hypot(x - FERN_BED.x, z - FERN_BED.z));

  // Cinders on the yard and round the turntable, darker where the wheels go.
  mix.copy(paints.cinders).lerp(paints.cindersDark, smoothstep(0.45, 0.6, fbm2D(x * 0.2 - 3, z * 0.2 + 7, WORLD.seed + 31, 2)));
  wear(layers, mix, insideCinders(x, z));

  // Fine gravel beside the number line, and pale stone under the platform.
  wear(layers, paints.gravel, insideRect(NUMBER_LINE.ground, x, z) + 0.6);
  wear(layers, paints.paving, insideRect(PLATFORM, x, z) + 0.5);

  // Down at the water: a muddy edge to the pond and the stream, a beach by
  // the sea, and the bed under the water, blue-green in the pond and deep
  // blue out at sea.
  const seaside = smoothstep(0.7, 0.85, Math.hypot(x, z) / coastRadius(Math.atan2(z, x)));
  edge.copy(paints.bank).lerp(paints.shore, seaside);
  wear(layers, edge, low(0.8, h));
  layers.under.lerp(paints.wetShore, smoothstep(0.15, -0.1, h) * seaside);
  bed.copy(paints.pondBed).lerp(paints.seaBed, seaside);
  layers.under.lerp(bed, smoothstep(-0.3, -1.2, h));
});

/** The buildings that throw a soft shade round their feet. */
export const SHADY = [STATION, CLOCK_TOWER, ENGINE_SHED, SIGNAL_BOX, WATER_TOWER, HOME] as const;

/** Soft shade under everything that grows or stands on the grass: under a tree's crown, round a bush or a boulder, and round every building. */
function shadeSpots(): ShadeSpot[] {
  const { trees, bushes, rocks } = getScenery();
  return [
    ...trees.map((tree) => ({ x: tree.x, z: tree.z, radius: TREE_SIZE[tree.kind].reach * tree.scale * 1.2 })),
    ...bushes.map((bush) => ({ x: bush.x, z: bush.z, radius: BUSH_SIZE.reach * bush.scale * 1.2 })),
    ...rocks.filter((rock) => rock.solid).map((rock) => ({ x: rock.x, z: rock.z, radius: rock.scale * 1.7 })),
    ...SHADY.map((building) => ({ x: building.x, z: building.z, radius: building.radius * 1.5 })),
  ];
}

export const RAILWAY_LOOK: WorldLook = {
  sky: SKY,
  fogRange: [85, 350],
  light: { sun: LIGHT.sun, sunStrength: 2.4, skyBounce: LIGHT.skyBounce, groundBounce: LIGHT.groundBounce, bounceStrength: 1.9 },
  water: WATER,
  cloud: "#ffffff",
  // Deep and cool, so that a soft shadow darkens the pale platform as well as the grass.
  blobShadow: "#2c4838",
  shadeSpots,
  paintGround,
  pathBorder: GROUND.pathBorder,
};

/** How Whistle Junction looks: its sky, light, water and the paint on its ground. */
import * as THREE from "three";
import { clamp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { WORLD } from "@/game/world/railway/config";
import { HOME } from "@/game/world/railway/layout";
import { BUSH_SIZE, TREE_SIZE, getScenery } from "@/game/world/railway/scenery";
import { CLOCK_TOWER, ENGINE_SHED, FERN_BED, GOODS_YARD, HEATHER_HILL, NUMBER_LINE, PLATFORM, SIGNAL_BOX, STATION, TURNTABLE, WATER_TOWER } from "@/game/world/railway/sites";
import { coastRadius, outsideRect, pathDistance } from "@/game/world/railway/terrain";
import { BALLAST, trackDistance } from "@/game/world/railway/tracks";
import type { GroundSample, ShadeSpot, WorldLook } from "../types";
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

/** How far a point is from the cinders: nothing on them. */
function fromCinders(x: number, z: number): number {
  return Math.max(0, Math.min(outsideRect(GOODS_YARD.ground, x, z), Math.hypot(x - TURNTABLE.x, z - TURNTABLE.z) - CINDER_RING));
}

function paintGround(color: THREE.Color, { x, z, height: h, shade }: GroundSample): void {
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

  // Footpaths of beaten earth.
  color.lerp(paints.path, smoothstep(1.6, 0.8, pathDistance(x, z)));

  // The bed of ferns lies in dark, leafy earth.
  color.lerp(paints.fern, smoothstep(FERN_BED.radius + 0.9, FERN_BED.radius - 0.1, Math.hypot(x - FERN_BED.x, z - FERN_BED.z)));

  // Cinders on the yard and round the turntable, darker where the wheels go.
  const cinders = smoothstep(1.1, 0.3, fromCinders(x, z));
  if (cinders > 0) color.lerp(mix.copy(paints.cinders).lerp(paints.cindersDark, smoothstep(0.45, 0.6, fbm2D(x * 0.2 - 3, z * 0.2 + 7, WORLD.seed + 31, 2))), cinders);

  // Fine gravel beside the number line, and pale stone under the platform.
  color.lerp(paints.gravel, smoothstep(1, 0.2, outsideRect(NUMBER_LINE.ground, x, z)));
  color.lerp(paints.paving, smoothstep(0.9, 0.1, outsideRect(PLATFORM, x, z)));

  // Stones under the ballast of every track, gone before its edge, so that none of it spreads onto the grass.
  color.lerp(paints.ballast, smoothstep(BALLAST - 0.1, BALLAST - 0.9, toLine));

  // Down at the water: a muddy edge to the pond and the stream, a beach by
  // the sea, and the bed under the water, blue-green in the pond and deep
  // blue out at sea.
  const seaside = smoothstep(0.7, 0.85, Math.hypot(x, z) / coastRadius(Math.atan2(z, x)));
  edge.copy(paints.bank).lerp(paints.shore, seaside);
  color.lerp(edge, smoothstep(1, 0.6, h));
  color.lerp(paints.wetShore, smoothstep(0.15, -0.1, h) * seaside);
  bed.copy(paints.pondBed).lerp(paints.seaBed, seaside);
  color.lerp(bed, smoothstep(-0.3, -1.2, h));
}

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
};

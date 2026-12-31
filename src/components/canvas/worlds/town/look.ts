/** How Builder's Town looks: its sky, light, water and the paint on its ground. */
import * as THREE from "three";
import { clamp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { pathsDistance } from "@/game/world/curves";
import { waysTo } from "@/game/world/curves";
import { WORLD } from "@/game/world/town/config";
import { DIGGER_SHED, HOME, HOUSES, LODGE, NPCS } from "@/game/world/town/layout";
import { BUSH_SIZE, TREE_SIZE, getScenery } from "@/game/world/town/scenery";
import {
  CRANE_PLOT,
  DIGGER_BAY_GROUND,
  NEW_ROAD_GROUND,
  PATHS,
  PIPE_YARD,
  QUARRY,
  RAMP_RUN,
  SCALE_YARD,
  SQUARE,
  STREET,
  STREETS,
  type LevelRect,
} from "@/game/world/town/sites";
import { coastRadius } from "@/game/world/town/terrain";
import { inLayers, low, tread, wear } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { GROUND, LIGHT, SKY, WATER } from "./palette";

/** The grounds paved pale like the streets: the town square, and the bay in front of the digger's shed. */
export const PALE_GROUNDS: readonly LevelRect[] = [SQUARE, DIGGER_BAY_GROUND];

/**
 * The grounds of packed earth: the quarry, and every yard where a game is
 * played, the pipe yard's trench in the square among them. Where a street
 * runs into one, its earth is what shows, so the street stops at its edge.
 */
export const DIRT_GROUNDS: readonly LevelRect[] = [QUARRY.ground, CRANE_PLOT.ground, SCALE_YARD.ground, RAMP_RUN.ground, NEW_ROAD_GROUND, PIPE_YARD.ground];

const grass = new THREE.Color(GROUND.grass);
const grassDeep = new THREE.Color(GROUND.grassDeep);
const grassShade = new THREE.Color(GROUND.grassShade);
const paving = new THREE.Color(GROUND.paving);
const dirt = new THREE.Color(GROUND.dirt);
const dirtDark = new THREE.Color(GROUND.dirtDark);
const path = new THREE.Color(GROUND.path);
const sand = new THREE.Color(GROUND.sand);
const bank = new THREE.Color(GROUND.bank);
const pondBed = new THREE.Color(GROUND.pondBed);
const shore = new THREE.Color(GROUND.shore);
const wetShore = new THREE.Color(GROUND.wetShore);
const seaBed = new THREE.Color(GROUND.seaBed);

const earth = new THREE.Color();
const edge = new THREE.Color();
const bed = new THREE.Color();

/**
 * The ground under the streets, the square and the digger's bay is painted
 * as pale as their paving, so that nothing can flicker through it from far
 * away. The pale is full `UNDER_FROM` inside their edge and gone `UNDER_TO`
 * inside it: between two points of the ground's grid it fades, and it must
 * have faded before the edge, so that none of it spreads onto the grass.
 */
const UNDER_FROM = 1.7;
const UNDER_TO = 0.7;

/** Nothing is laid over the earth of a yard, so it reaches its edge, and so far beyond it. */
const EARTH_REACH = 0.8;

/** The slabs of the square lie on the ground round the pipe yard, so its earth may run on under them: what shows inside its yellow frame is earth right into the corners. */
const UNDER_SLABS = 1;

/** The grass is light and fresh up to `WORK_NEAR` from the building work, and at its deepest and greenest from `WORK_FAR`. */
const WORK_NEAR = 8;
const WORK_FAR = 28;

/** How far inside the nearest of these grounds a point is: less than nothing outside them all. */
function insideRects(rects: readonly LevelRect[], x: number, z: number): number {
  let best = -Infinity;
  for (const r of rects) best = Math.max(best, Math.min(x - r.west, r.east - x, z - r.north, r.south - z));
  return best;
}

/** How far a point is from the nearest of these grounds: nothing inside one. */
function fromRects(rects: readonly LevelRect[], x: number, z: number): number {
  let best = Infinity;
  for (const r of rects) best = Math.min(best, Math.hypot(Math.max(r.west - x, 0, x - r.east), Math.max(r.north - z, 0, z - r.south)));
  return best;
}

/** How far a point is from the building work: from the edge of the nearest street, paved ground or yard. */
function fromWork(x: number, z: number): number {
  return Math.max(0, Math.min(pathsDistance(STREETS, x, z) - STREET.halfWidth, fromRects(PALE_GROUNDS, x, z), fromRects(DIRT_GROUNDS, x, z)));
}

/** The paths, and a little way from them to everybody who stands beside one. */
const WAYS = [...PATHS, ...waysTo(PATHS, NPCS)];

const paintGround = inLayers((color, { x, z, height: h, shade }, layers) => {
  // Grass: light and fresh by the building work, deeper and greener out in
  // the meadows away from it, in soft patches either way.
  const patch = fbm2D(x * 0.07 + 5, z * 0.07 - 13, WORLD.seed + 9, 2);
  color.copy(grass).lerp(grassDeep, clamp(smoothstep(WORK_NEAR, WORK_FAR, fromWork(x, z)) + (patch - 0.5) * 0.6, 0, 1));

  // Soft shade under the trees, the bushes and the boulders, and round the houses.
  color.lerp(grassShade, Math.min(1, shade * 1.8));
  layers.grass = 1;

  // The sand hill heaped up behind the quarry.
  const hill = QUARRY.hill;
  wear(layers, sand, hill.radius * 0.75 - Math.hypot(x - hill.x, z - hill.z));

  // Footpaths of beaten earth.
  tread(layers, path, WAYS, x, z);

  // Pale under the streets, the square and the digger's bay.
  const pale = Math.max(
    smoothstep(UNDER_TO, UNDER_FROM, STREET.halfWidth - pathsDistance(STREETS, x, z)),
    smoothstep(UNDER_TO, UNDER_FROM, insideRects(PALE_GROUNDS, x, z)),
  );
  color.lerp(paving, pale);
  layers.under.lerp(paving, pale);

  // Packed earth on the quarry and the yards, darker in patches where the
  // wheels have pressed it. Inside a yard it is all earth, even where a
  // street runs in; it reaches a little beyond its edge, but never onto a street.
  const intoYard = insideRects(DIRT_GROUNDS, x, z);
  const pressed = fbm2D(x * 0.15 - 3, z * 0.15 + 7, WORLD.seed + 31, 2);
  earth.copy(dirt).lerp(dirtDark, smoothstep(0.45, 0.6, pressed));
  wear(layers, earth, intoYard > 0 ? EARTH_REACH + intoYard : Math.min(EARTH_REACH - fromRects(DIRT_GROUNDS, x, z), 1 - 3 * pale));
  wear(layers, earth, UNDER_SLABS - fromRects([PIPE_YARD.ground], x, z));

  // Down at the water: a muddy edge to the pond and the stream, a beach by
  // the sea, and the bed under the water, blue-green in the pond and deep
  // blue out at sea.
  const seaside = smoothstep(0.7, 0.85, Math.hypot(x, z) / coastRadius(Math.atan2(z, x)));
  edge.copy(bank).lerp(shore, seaside);
  wear(layers, edge, low(0.8, h));
  layers.under.lerp(wetShore, smoothstep(0.15, -0.1, h) * seaside);
  bed.copy(pondBed).lerp(seaBed, seaside);
  layers.under.lerp(bed, smoothstep(-0.3, -1.2, h));
});

/** Soft shade under everything that grows or stands on the grass: under a tree's crown, round a bush or a boulder, and round every building. */
function shadeSpots(): ShadeSpot[] {
  const { trees, bushes, rocks } = getScenery();
  return [
    ...trees.map((tree) => ({ x: tree.x, z: tree.z, radius: TREE_SIZE[tree.kind].reach * tree.scale * 1.2 })),
    ...bushes.map((bush) => ({ x: bush.x, z: bush.z, radius: BUSH_SIZE.reach * bush.scale * 1.2 })),
    ...rocks.filter((rock) => rock.solid).map((rock) => ({ x: rock.x, z: rock.z, radius: rock.scale * 1.7 })),
    ...[...HOUSES, HOME, DIGGER_SHED, LODGE].map((building) => ({ x: building.x, z: building.z, radius: building.radius * 1.5 })),
  ];
}

export const TOWN_LOOK: WorldLook = {
  sky: SKY,
  fogRange: [80, 340],
  light: {
    sun: LIGHT.sun,
    sunStrength: 2.4,
    skyBounce: LIGHT.skyBounce,
    groundBounce: LIGHT.groundBounce,
    bounceStrength: 1.9,
  },
  water: WATER,
  cloud: "#ffffff",
  // Deep and cool, so that a soft shadow darkens the pale paving as well as the grass.
  blobShadow: "#2f4a3c",
  shadeSpots,
  paintGround,
  pathBorder: GROUND.pathBorder,
};

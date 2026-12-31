/** How Storybook Castle looks: its sky, light, water and the paint on its ground. */
import * as THREE from "three";
import { clamp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { WORLD } from "@/game/world/castle/config";
import { AVENUE, AVENUE_REACH, HAYSTACKS, HOME, LANDMARKS, MEADOW_THINGS, SHUTTERS } from "@/game/world/castle/layout";
import { BUSH_SIZE, getScenery, TREE_SIZE } from "@/game/world/castle/scenery";
import { BANK, CASTLE, COURSE_HALF, HALL_SITE, KITCHEN_GARDEN, LIBRARY_SITE, MEADOW } from "@/game/world/castle/sites";
import { brookDistance, coastRadius, courseDistance, insideMoat, moatDistance } from "@/game/world/castle/terrain";
import { inLayers, wear } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { GROUND, LIGHT, SKY, WATER } from "./palette";

const colour = Object.fromEntries(Object.entries(GROUND).map(([name, hex]) => [name, new THREE.Color(hex)])) as Record<keyof typeof GROUND, THREE.Color>;
const other = new THREE.Color();

/*
 * The ground is painted at points more than a metre apart, so each colour runs
 * into the next over a few metres: any quicker, and its edge has teeth like a
 * saw. Whatever needs a crisp edge (the course, the paths, the floors) is a
 * flat skin of its own, laid over this paint (see roads.ts).
 */

/** How much of the ground at a point is the rushy bank of the moat: all of it by the water, none where the land is level. */
export function bankShare(x: number, z: number): number {
  return smoothstep(BANK.level + 0.6, 0.5, moatDistance(x, z));
}

/** Mud shows from this near the edge of the moat on down: half a step of it, and the water begins. */
const MUD = 1;

/** The shore of the park, as shares of the way out to the edge of the island: where the grass begins to turn to sand and where it has, then the same for wet sand, and for the bed of the sea. */
const SHORE = { sand: [0.872, 0.93], wet: [0.932, 0.972], bed: [0.962, 1.03] } as const;

/** How far inside a rectangle a point is, in metres: less than nothing outside it. */
const inside = (x: number, z: number, box: { x: number; z: number; halfX: number; halfZ: number }) => Math.min(box.halfX - Math.abs(x - box.x), box.halfZ - Math.abs(z - box.z));

const paintGround = inLayers((color, { x, z, steepness, shade }, layers) => {
  const patch = fbm2D(x * 0.06 + 7, z * 0.06 - 11, WORLD.seed + 9, 2);
  const within = insideMoat(x, z);
  if (within) {
    // The lawn, in soft broad drifts of two greens.
    color.copy(colour.lawn).lerp(colour.lawnDeep, smoothstep(0.35, 0.68, patch));
    wear(layers, colour.soil, inside(x, z, KITCHEN_GARDEN));
    // Under the floors of the hall and the library no grass grows.
    wear(layers, colour.mud, Math.max(inside(x, z, HALL_SITE), LIBRARY_SITE.radius - Math.hypot(x - LIBRARY_SITE.x, z - LIBRARY_SITE.z)) - 0.5);
  } else {
    color.copy(colour.grass).lerp(colour.grassDeep, clamp(smoothstep(0.38, 0.66, patch) + steepness * 1.6, 0, 1));
    const drift = fbm2D(x * 0.11 - 21, z * 0.11 + 4, WORLD.seed + 27, 2);
    color.lerp(colour.dry, smoothstep(0.54, 0.7, drift) * 0.6);
    // Mown grass runs a little way out from under the course, and covers the riding meadow.
    color.lerp(colour.mown, 0.75 * smoothstep(-1.4, 1.6, inside(x, z, MEADOW)));
    color.lerp(other.copy(colour.mown).lerp(colour.mownDark, 0.5), smoothstep(COURSE_HALF + 2.2, COURSE_HALF - 0.6, courseDistance(x, z)));
  }
  color.lerp(colour.grassShade, Math.min(1, shade * 1.7));
  layers.grass = 1;

  // Down to the moat: green rushes, a hand of mud, then the bed. The brooks have the same banks.
  const moat = moatDistance(x, z);
  const brook = within ? Infinity : brookDistance(x, z);
  color.lerp(colour.bank, Math.max(bankShare(x, z), smoothstep(3.2, 2.2, brook)));
  wear(layers, colour.mud, Math.max(MUD - moat, 1.9 - brook));
  layers.under.lerp(colour.moatBed, smoothstep(-0.6, -3, moat));

  // And down to the sea: sand, wet sand and the sea bed.
  const out = Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
  if (out > SHORE.sand[0]) {
    wear(layers, colour.sand, (out - (SHORE.sand[0] + SHORE.sand[1]) / 2) * WORLD.islandRadius);
    layers.under.lerp(colour.wetSand, smoothstep(SHORE.wet[0], SHORE.wet[1], out));
    layers.under.lerp(colour.seaBed, smoothstep(SHORE.bed[0], SHORE.bed[1], out));
  }
});

/** A soft row of shade along the foot of each of the castle's walls would cost a hundred spots; its corners and towers are enough, for the sun is low and the walls throw shadows of their own. */
const CORNERS = [
  { x: CASTLE.west, z: CASTLE.north },
  { x: CASTLE.west, z: CASTLE.south },
  { x: CASTLE.east, z: CASTLE.south },
];

function shadeSpots(): ShadeSpot[] {
  const { trees, bushes, rocks } = getScenery();
  return [
    ...trees.map((t) => ({ x: t.x, z: t.z, radius: TREE_SIZE[t.kind].reach * t.scale * 1.25 })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, radius: BUSH_SIZE.reach * b.scale * 1.2 })),
    ...rocks.filter((r) => r.solid).map((r) => ({ x: r.x, z: r.z, radius: r.scale * 1.7 })),
    ...LANDMARKS.map((t) => ({ x: t.x, z: t.z, radius: t.radius * 1.4 })),
    ...Object.values(MEADOW_THINGS).map((t) => ({ x: t.x, z: t.z, radius: Math.max(0.8, t.radius * 1.5) })),
    ...AVENUE.map((t) => ({ x: t.x, z: t.z, radius: AVENUE_REACH * 1.9 })),
    ...HAYSTACKS.map((t) => ({ x: t.x, z: t.z, radius: t.capRadius * 1.4 })),
    ...SHUTTERS.map((t) => ({ x: t.x, z: t.z, radius: 1.5 })),
    ...CORNERS.map((t) => ({ ...t, radius: 4 })),
    { x: HOME.x, z: HOME.z, radius: HOME.radius * 1.4 },
  ];
}

export const CASTLE_LOOK: WorldLook = {
  sky: SKY,
  fogRange: [80, 330],
  light: { sun: LIGHT.sun, sunStrength: 2.5, skyBounce: LIGHT.skyBounce, groundBounce: LIGHT.groundBounce, bounceStrength: 1.8 },
  water: WATER,
  cloud: "#fff6e6",
  blobShadow: "#3c5a3a",
  shadeSpots,
  paintGround,
  plainGround: true,
};

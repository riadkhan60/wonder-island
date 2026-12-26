/** How Lantern Fair looks: its evening sky, its light, its water and the paint on its ground. */
import * as THREE from "three";
import { clamp, lerp, smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { WORLD } from "@/game/world/funfair/config";
import { LANDMARKS, STAGE_SHELL } from "@/game/world/funfair/layout";
import { nearestOnRun, runHalf } from "@/game/world/funfair/run";
import { BUSH_SIZE, getScenery, TREE_SIZE } from "@/game/world/funfair/scenery";
import { CAROUSEL_SITE, DISH, GOLF_SITE, HELTER_SITE, HILLS, HOOPS_SITE, JUMPING_CLOTH, MUSIC_SITE, PATH_HALF, STAGE_SITE, WHEEL_SITE } from "@/game/world/funfair/sites";
import { coastRadius, lakeDistance, pathDistance } from "@/game/world/funfair/terrain";
import { inLayers, low, wear } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { GROUND, LIGHT, LINING, SHORT_WAY, SKY, WATER } from "./palette";
import { lanternLight } from "./pools";

const paint = (hex: string) => new THREE.Color(hex);
const grass = paint(GROUND.grass);
const grassDeep = paint(GROUND.grassDeep);
const grassShade = paint(GROUND.grassShade);
const hill = paint(GROUND.hill);
const trodden = paint(GROUND.trodden);
const path = paint(GROUND.path);
const litGrass = paint(GROUND.litGrass);
const litPath = paint(GROUND.litPath);
const lakeBank = paint(GROUND.lakeBank);
const lakeBed = paint(GROUND.lakeBed);
const shore = paint(GROUND.shore);
const wetShore = paint(GROUND.wetShore);
const seaBed = paint(GROUND.seaBed);
const lining = paint(LINING.floor[1]).lerp(paint(LINING.floor[0]), 0.4);
const liningSide = paint(LINING.side[1]);
const mown = paint(SHORT_WAY.mown);
const mownDeep = paint(SHORT_WAY.mownDeep);
const under = new THREE.Color();

/** Where many feet have been: round the big things and where the friends play. */
const TRODDEN = [
  { x: WHEEL_SITE.x, z: WHEEL_SITE.z + 2, radius: 8.5 },
  { ...CAROUSEL_SITE, radius: 8.6 },
  { ...HOOPS_SITE, radius: 7.6 },
  { ...GOLF_SITE, radius: 9 },
  { ...STAGE_SITE, radius: 10 },
  { ...HELTER_SITE, radius: 7 },
  { ...MUSIC_SITE, radius: 6 },
  { ...JUMPING_CLOTH, radius: 4.4 },
] as const;

const paintGround = inLayers((color, { x, z, height: h, shade }, layers) => {
  // Grass in soft patches of two cool greens, warmer on the tops of the hills, where the last of the light is.
  const patch = fbm2D(x * 0.05 + 11, z * 0.05 - 4, WORLD.seed + 9, 2);
  color.copy(grass).lerp(grassDeep, clamp(smoothstep(0.38, 0.66, patch), 0, 1));
  let high = 0;
  for (const each of HILLS) high = Math.max(high, smoothstep(each.radius * 0.8, each.top, Math.hypot(x - each.x, z - each.z)));
  color.lerp(hill, high * 0.55);

  // Trodden short where many feet have been, and all over the dish.
  let feet = smoothstep(DISH.radius + 2.5, DISH.radius - 1, Math.hypot(x - DISH.x, z - DISH.z)) * 0.8;
  for (const ground of TRODDEN) feet = Math.max(feet, smoothstep(ground.radius, ground.radius * 0.6, Math.hypot(x - ground.x, z - ground.z)) * 0.8);
  color.lerp(trodden, feet);

  // Soft shade under the trees and round everything that stands.
  color.lerp(grassShade, Math.min(1, shade * 1.7));
  layers.grass = 1;

  // The lanterns' light lies on the grass in warm pools, and on the sand of the paths.
  const light = lanternLight(x, z);
  color.lerp(litGrass, light * 0.72);
  under.copy(path).lerp(litPath, light);
  // The paths themselves are laid on the ground (see `lining.ts`); what is under them is painted like them, but not past their edges.
  color.lerp(under, smoothstep(PATH_HALF - 0.1, PATH_HALF - 0.9, pathDistance(x, z)));

  // Down at the water: a sandy bank round the lake, a beach by the sea.
  const seaside = smoothstep(0.72, 0.87, Math.hypot(x, z) / coastRadius(Math.atan2(z, x)));
  if (lakeDistance(x, z) < 6 || seaside > 0) {
    under.copy(lakeBank).lerp(shore, seaside);
    wear(layers, under, low(lerp(0.62, 0.92, seaside), h));
    layers.under.lerp(lakeBed, smoothstep(0.05, -0.9, h) * (1 - seaside));
    layers.under.lerp(wetShore, smoothstep(0.15, -0.1, h) * seaside);
    layers.under.lerp(seaBed, smoothstep(-0.3, -1.4, h) * seaside);
  }

  // The run is lined; what is under the lining is painted like it, but not past its edges. Its lip is trodden short.
  const run = nearestOnRun(x, z);
  if (!run) return;
  const half = runHalf(run.way, run.along);
  if (run.way === "short") {
    const inside = smoothstep(half + 1.1, half - 0.3, run.distance);
    under.copy(mown).lerp(mownDeep, Math.floor(run.along / 3) % 2 === 0 ? 0 : 1);
    color.lerp(under, inside * 0.95);
    return;
  }
  color.lerp(trodden, smoothstep(half + 2.6, half + 0.4, run.distance) * 0.5);
  under.copy(lining).lerp(liningSide, smoothstep(half * 0.55, half, run.distance));
  color.lerp(under, smoothstep(half - 0.1, half - 1, run.distance));
  layers.grass = smoothstep(half - 1, half - 0.1, run.distance);
});

function shadeSpots(): ShadeSpot[] {
  const { trees, bushes, rocks } = getScenery();
  return [
    ...trees.map((t) => ({ x: t.x, z: t.z, radius: TREE_SIZE[t.kind].reach * t.scale * 1.25 })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, radius: BUSH_SIZE.reach * b.scale * 1.7 })),
    ...rocks.filter((rock) => rock.solid).map((rock) => ({ x: rock.x, z: rock.z, radius: rock.scale * 1.8 })),
    ...[...LANDMARKS, ...STAGE_SHELL].map((thing) => ({ x: thing.x, z: thing.z, radius: thing.radius * 1.35 })),
  ];
}

export const FUNFAIR_LOOK: WorldLook = {
  sky: SKY,
  fogRange: [85, 330],
  light: { sun: LIGHT.sun, sunStrength: 2.45, skyBounce: LIGHT.skyBounce, groundBounce: LIGHT.groundBounce, bounceStrength: 2.05 },
  water: WATER,
  cloud: "#ffd8cf",
  blobShadow: "#3b3a6b",
  shadeSpots,
  paintGround,
  plainGround: true,
};

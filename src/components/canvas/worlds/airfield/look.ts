/** How Skylark Airfield looks: its sky, its light, its water and the paint on its ground. */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { WORLD } from "@/game/world/airfield/config";
import { LANDMARKS } from "@/game/world/airfield/layout";
import { BUSH_SIZE, getScenery, TREE_SIZE } from "@/game/world/airfield/scenery";
import { HILLS, LAWNS, ROCK } from "@/game/world/airfield/sites";
import { coastRadius, lagoonDistance } from "@/game/world/airfield/terrain";
import { inLayers, wear } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { GROUND, LIGHT, SKY, WATER } from "./palette";

const paint = (hex: string) => new THREE.Color(hex);
const grass = paint(GROUND.grass);
const grassDeep = paint(GROUND.grassDeep);
const grassShade = paint(GROUND.grassShade);
const hill = paint(GROUND.hill);
const mown = paint(GROUND.mown[0]).lerp(paint(GROUND.mown[1]), 0.5);
const lagoonBed = paint(GROUND.lagoonBed);
const lagoonRim = paint(GROUND.lagoonRim);
const shore = paint(GROUND.shore);
const wetShore = paint(GROUND.wetShore);
const seaBed = paint(GROUND.seaBed);
const rock = paint(GROUND.rock);
const rockDeep = paint(GROUND.rockDeep);
const stone = new THREE.Color();

/** One square of the ground. Colours are mixed from corner to corner of it, so whatever has an edge of its own laid over it is painted no nearer to that edge than this. */
const SQUARE = WORLD.size / WORLD.segments;

/** How far inside the lawns a point is: less than nothing outside them. */
function insideLawns(x: number, z: number): number {
  return Math.max(...LAWNS.map((lawn) => Math.min(lawn.halfLength - Math.abs(x - lawn.x), lawn.halfWidth - Math.abs(z - lawn.z))));
}

const paintGround = inLayers((color, { x, z, height: h, steepness, shade }, layers) => {
  // Meadow grass in soft patches of two greens, a drier one up on the hills.
  const patch = fbm2D(x * 0.045 + 5, z * 0.045 - 8, WORLD.seed + 9, 2);
  color.copy(grass).lerp(grassDeep, smoothstep(0.36, 0.64, patch));
  let high = 0;
  for (const each of HILLS) high = Math.max(high, smoothstep(each.radius * 0.8, each.top, Math.hypot(x - each.x, z - each.z)) * (each.height / 5));
  color.lerp(hill, high * 0.7);

  // The lawns, the paths and all that is paved are laid on the ground, with edges of their own (see `paving.ts`). One green under the lawns lets the ground be drawn there in big pieces.
  if (insideLawns(x, z) >= SQUARE) color.copy(mown);

  // Soft shade under the trees and round everything that stands.
  color.lerp(grassShade, Math.min(1, shade * 1.7));
  layers.grass = 1;

  // The lagoon: a rim of pale stone all round it, and a blue bed.
  const lagoon = lagoonDistance(x, z);
  if (lagoon < 4) {
    wear(layers, lagoonRim, 2.05 - lagoon);
    layers.under.lerp(lagoonBed, smoothstep(0.2, -0.9, lagoon));
  }

  // Down at the sea, a beach.
  const out = Math.hypot(x, z) / coastRadius(Math.atan2(z, x));
  const seaside = smoothstep(0.86, 0.93, out) * smoothstep(0, 1.5, lagoon);
  wear(layers, shore, Math.min((2.7 - h) * 2.5, (out - 0.895) * WORLD.islandRadius, lagoon - 0.75));
  layers.under.lerp(wetShore, smoothstep(0.15, -0.1, h) * seaside);
  layers.under.lerp(seaBed, smoothstep(-0.3, -1.4, h) * seaside);

  // The lighthouse's rock comes up out of the sea by itself: stone down its sides, darker where they are steepest and where they are wet, and grass on top.
  const off = Math.hypot(x - ROCK.x, z - ROCK.z);
  if (off < ROCK.radius) {
    stone.copy(rock).lerp(rockDeep, Math.max(smoothstep(0.02, 0.09, steepness), smoothstep(0.5, 0, h)));
    layers.under.lerp(stone, smoothstep(-1.6, -0.6, h));
    layers.inside = off - ROCK.top - 0.3;
    color.lerp(grass, smoothstep(ROCK.top, ROCK.top - 1, off));
  }
});

function shadeSpots(): ShadeSpot[] {
  const { trees, bushes, rocks } = getScenery();
  return [
    ...trees.map((t) => ({ x: t.x, z: t.z, radius: TREE_SIZE[t.kind].reach * t.scale * 1.25 })),
    ...bushes.map((b) => ({ x: b.x, z: b.z, radius: BUSH_SIZE.reach * b.scale * 1.7 })),
    ...rocks.filter((each) => each.solid).map((each) => ({ x: each.x, z: each.z, radius: each.scale * 1.8 })),
    ...LANDMARKS.map((thing) => ({ x: thing.x, z: thing.z, radius: thing.radius * 1.35 })),
  ];
}

export const AIRFIELD_LOOK: WorldLook = {
  sky: SKY,
  // Clear air: from up in the plane the whole island is to be seen, and beyond it a pale blue haze.
  fogRange: [125, 500],
  light: { sun: LIGHT.sun, sunStrength: 2.45, skyBounce: LIGHT.skyBounce, groundBounce: LIGHT.groundBounce, bounceStrength: 2 },
  // Flown over, and seen from high up.
  water: { ...WATER, wide: true },
  cloud: "#ffffff",
  // Beyond the edge of the plane's sky, low over the sea: never in her way, and never between her and the picture.
  cloudRing: { near: 236, far: 320, low: 18, high: 66, small: 12, big: 21 },
  blobShadow: "#24503a",
  shadeSpots,
  paintGround,
  plainGround: true,
};

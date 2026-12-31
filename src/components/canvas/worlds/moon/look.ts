/** How the Stardust Moon looks: its night sky, light, sea of stars and the paint on its dust. */
import * as THREE from "three";
import { smoothstep } from "@/game/core/math";
import { fbm2D } from "@/game/core/noise";
import { waysTo } from "@/game/world/curves";
import { WORLD } from "@/game/world/moon/config";
import { GARDEN, HOME, MOON_ROCKS, NPCS, STONE_RING } from "@/game/world/moon/layout";
import { getScenery, SPIRE_SIZE } from "@/game/world/moon/scenery";
import { BIG_CRATER, CRATERS, CRATER_SKIRT, PATHS } from "@/game/world/moon/sites";
import { craterDistance, gateShare } from "@/game/world/moon/terrain";
import { inLayers, low, tread } from "../layers";
import type { ShadeSpot, WorldLook } from "../types";
import { GROUND, LIGHT, SKY, WATER } from "./palette";

const dust = new THREE.Color(GROUND.dust);
const dustPale = new THREE.Color(GROUND.dustPale);
const dustDeep = new THREE.Color(GROUND.dustDeep);
const slope = new THREE.Color(GROUND.slope);
const floor = new THREE.Color(GROUND.floor);
const crest = new THREE.Color(GROUND.crest);
const trail = new THREE.Color(GROUND.trail);
const shore = new THREE.Color(GROUND.shore);
const wetShore = new THREE.Color(GROUND.wetShore);
const shallows = new THREE.Color(GROUND.shallows);
const seaBed = new THREE.Color(GROUND.seaBed);
const gold = new THREE.Color();

/** The paths, and a little way from them to everybody who stands beside one. */
const WAYS = [...PATHS, ...waysTo(PATHS, NPCS)];

const paintGround = inLayers((color, { x, z, height: h, steepness, shade }, layers) => {
  // Pale dust, with wide paler and deeper patches like the seas on the real moon, and a fine grain.
  const wide = fbm2D(x * 0.03 + 5, z * 0.03 - 12, WORLD.seed + 9, 2);
  const grain = fbm2D(x * 0.19 - 17, z * 0.19 + 5, WORLD.seed + 13, 2);
  color.copy(dust).lerp(dustDeep, smoothstep(0.52, 0.74, wide) * 0.75);
  color.lerp(dustPale, smoothstep(0.48, 0.26, wide) * 0.7);
  color.lerp(dustDeep, smoothstep(0.6, 0.8, grain) * 0.22);

  // Steep ground is darker, which gives the hills and the craters their shape.
  color.lerp(slope, smoothstep(0.02, 0.14, steepness) * 0.7);

  // Soft shade round the foot of whatever stands on the dust.
  color.lerp(slope, Math.min(1, shade * 2.2));

  // The Big Crater:
  const fromCrater = craterDistance(x, z);
  if (fromCrater < BIG_CRATER.footRadius) {
    const { floorRadius, crestRadius } = BIG_CRATER;
    // the inside of its wall is in shade,
    color.lerp(slope, smoothstep(crestRadius - 0.4, crestRadius - 2.6, fromCrater) * smoothstep(floorRadius - 0.5, floorRadius + 1.5, fromCrater) * 0.5);
    // on its floor the dust lies deep and soft,
    color.lerp(floor, smoothstep(floorRadius + 1.8, floorRadius - 0.8, fromCrater) * 0.85);
    // and the top of its wall catches the light, all the way round to the gap.
    const top = smoothstep(crestRadius - 2.4, crestRadius - 0.3, fromCrater) * smoothstep(crestRadius + 3.4, crestRadius + 0.6, fromCrater);
    color.lerp(crest, top * (0.85 - 0.45 * gateShare(x, z)));
  }

  // The little craters: a shaded slope inside, a soft floor, and a pale rim.
  for (const crater of CRATERS) {
    const t = Math.hypot(x - crater.x, z - crater.z) / crater.radius;
    if (t >= CRATER_SKIRT) continue;
    color.lerp(slope, smoothstep(1, 0.8, t) * 0.55);
    color.lerp(floor, smoothstep(0.62, 0.3, t) * 0.9);
    color.lerp(crest, smoothstep(0.78, 0.97, t) * smoothstep(1.32, 1.05, t) * 0.85);
  }

  // Trails of trodden dust, sprinkled with gold, down to where the sea of stars begins.
  const sprinkle = fbm2D(x * 0.45 + 31, z * 0.45 - 7, WORLD.seed + 27, 1);
  gold.copy(color).lerp(trail, 0.72 + 0.28 * sprinkle);
  tread(layers, gold, WAYS, x, z, -low(0.6, h));

  // Down at the sea of stars the dust turns lilac, then violet, then as deep as the sea.
  color.lerp(shore, smoothstep(0.8, 0.35, h));
  color.lerp(wetShore, smoothstep(0.2, -0.05, h));
  color.lerp(shallows, smoothstep(-0.1, -0.5, h) * 0.9);
  color.lerp(seaBed, smoothstep(-0.7, -2.6, h));
});

/** Soft shade round the foot of the spires, the boulders, the big rocks, the standing stones, the giant crystals and the rocket. */
function shadeSpots(): ShadeSpot[] {
  const { spires, rocks } = getScenery();
  return [
    ...spires.map((spire) => ({ x: spire.x, z: spire.z, radius: SPIRE_SIZE[spire.kind].reach * spire.scale * 1.9 })),
    ...rocks.filter((rock) => rock.solid).map((rock) => ({ x: rock.x, z: rock.z, radius: rock.scale * 2.1 })),
    ...MOON_ROCKS.map((rock) => ({ x: rock.x, z: rock.z, radius: rock.radius * 2.4 })),
    { x: STONE_RING.x, z: STONE_RING.z, radius: STONE_RING.radius * 1.5 },
    { x: GARDEN.x, z: GARDEN.z, radius: GARDEN.radius * 1.5 },
    { x: HOME.x, z: HOME.z, radius: HOME.radius * 1.7 },
  ];
}

export const MOON_LOOK: WorldLook = {
  sky: SKY,
  // No air, so no haze: only far away does the moon melt into the glow at the edge of the sky.
  fogRange: [95, 380],
  light: {
    sun: LIGHT.sun,
    sunStrength: 2.3,
    skyBounce: LIGHT.skyBounce,
    groundBounce: LIGHT.groundBounce,
    bounceStrength: 2,
  },
  water: WATER,
  // There are no clouds on the moon.
  cloud: null,
  blobShadow: "#55598f",
  shadeSpots,
  paintGround,
  pathBorder: GROUND.pathBorder,
  soil: { pebbles: 0.2 },
};

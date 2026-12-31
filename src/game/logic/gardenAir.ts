/**
 * The air of Dewdrop Garden, as Shimmer flies it: what lies below her, how
 * far out she may go, and every stem, petal and pot that is in her way.
 */
import { once } from "@/game/core/once";
import {
  BALLOON,
  BRIDGES,
  GAME_THINGS,
  HOME,
  LANDING_LEAVES,
  LANDING_POTS,
  LANDMARKS,
  LILY_PADS,
  NPCS,
  SIGNPOST,
  STAIR_POTS,
  supportHeight,
} from "@/game/world/garden/layout";
import { FLOWER_SIZE, GRASS_SIZE, REED_SIZE, getScenery } from "@/game/world/garden/scenery";
import { PAINTING } from "@/game/world/garden/sites";
import { coastRadius, terrainHeight, terrainSlopeDegrees } from "@/game/world/garden/terrain";
import type { AirRound, AirWorld } from "./dragonflyFlight";

/** Something that stands on the ground, from below its foot to its top. */
const standing = (at: { x: number; y: number; z: number }, radius: number, height: number): AirRound => ({
  x: at.x,
  z: at.z,
  radius,
  bottom: at.y - 3,
  top: at.y + height,
});

/** How tall the things of the games stand: the painting board, the cake table, the dew leaves and the drum. */
const THING_HEIGHT = 2.4;
/** Bert's painting board, from side to side and to its top: it is far wider than its feet, so it is a row of rounds. */
const BOARD = { across: [-2.7, -1.8, -0.9, 0, 0.9, 1.8, 2.7], back: 0.3, radius: 0.6, height: 4.6 } as const;
/** The basket of the balloon, and the balloon over it. */
const BASKET = { radius: 1.4, height: 2 };
const ENVELOPE = { bottom: 3.6, top: 12 };

function gardenRounds(): AirRound[] {
  const { flowers, grass, reeds, rocks } = getScenery();
  return [
    ...flowers.flatMap((f): AirRound[] => {
      const size = FLOWER_SIZE[f.kind];
      const middle = f.y + f.height;
      return [
        standing(f, size.stem * f.scale, f.height),
        { x: f.x, z: f.z, radius: size.reach * f.scale * 0.85, bottom: middle - size.below * f.scale, top: middle + size.above * f.scale },
      ];
    }),
    ...grass.map((g) => standing(g, GRASS_SIZE.foot * g.scale + 0.2, g.height * 0.9)),
    ...reeds.map((r) => standing(r, REED_SIZE.headRadius * r.scale, r.height)),
    ...rocks.filter((r) => r.solid).map((r) => standing(r, r.scale, r.scale * r.squash)),
    ...LANDMARKS.map((thing) => standing(thing, thing.radius, thing.height)),
    ...Object.values(GAME_THINGS).map((thing) => standing({ ...thing, y: terrainHeight(thing.x, thing.z) }, thing.radius, THING_HEIGHT)),
    ...BOARD.across.map((x) => standing({ x: PAINTING.x + x, z: PAINTING.z - BOARD.back, y: terrainHeight(PAINTING.x, PAINTING.z) }, BOARD.radius, BOARD.height)),
    ...[...STAIR_POTS, ...LANDING_POTS].map((pot) => standing(pot, pot.radius, pot.height)),
    ...NPCS.map((friend) => standing(friend, 0.7, 2.2)),
    standing(HOME, HOME.radius, 4.4),
    standing(SIGNPOST, 0.4, 2.6),
    standing(BALLOON, BASKET.radius, BASKET.height),
    { x: BALLOON.x, z: BALLOON.z, radius: BALLOON.radius, bottom: BALLOON.y + ENVELOPE.bottom, top: BALLOON.y + ENVELOPE.top },
  ];
}
const rounds = once(gardenRounds);

/** Steepest ground Milo is set down on, in degrees. */
const LEVEL_ENOUGH = 28;
/** How far inside the edge of a pad, a pot or the bridge he has to be. */
const INSIDE = 0.45;

/** The top of the pad, pot or bridge a point is well inside of, or null. */
function onTop(x: number, z: number): number | null {
  for (const step of [...LILY_PADS, ...STAIR_POTS, ...LANDING_POTS]) {
    if (Math.hypot(step.x - x, step.z - z) <= step.radius - INSIDE) return step.y + step.height;
  }
  for (const bridge of BRIDGES) {
    const along = Math.abs((x - bridge.x) * bridge.dirX + (z - bridge.z) * bridge.dirZ);
    const across = Math.abs((x - bridge.x) * bridge.dirZ - (z - bridge.z) * bridge.dirX);
    if (along <= bridge.length / 2 - INSIDE && across <= bridge.width / 2 - INSIDE) return supportHeight(x, z);
  }
  return null;
}

/** Dry land clear of the sea's edge, where Milo can stand and walk on; or null. */
function onLand(x: number, z: number): number | null {
  const y = terrainHeight(x, z);
  if (y < 0.4 || supportHeight(x, z) !== y) return null;
  if (terrainSlopeDegrees(x, z) > LEVEL_ENOUGH) return null;
  return y;
}

export const GARDEN_AIR: AirWorld = {
  support: (x, z) => Math.max(0, supportHeight(x, z)),
  standing: (x, z) => onTop(x, z) ?? onLand(x, z),
  // A little way out over the sea, so the garden can be seen from there.
  edge: (x, z) => coastRadius(Math.atan2(z, x)) + 12,
  get rounds() {
    return rounds();
  },
  landings: LANDING_LEAVES,
};

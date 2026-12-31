/**
 * Everything hand-placed in Maple Meadow, resolved against the terrain: stars,
 * the bridge, the windmill, animal friends, hiding hoglets, stacks of hay
 * bales, piles of leaves, the pumpkin patch and the scarecrow.
 */
import { ahead } from "../looking";
import { bridgeDeckHeight, hideGem, jobSpot, propHeightAt } from "../props";
import { musicBox, stonesBehind } from "../music";
import type {
  BalloonSpec,
  BouncerSpec,
  BridgeSpec,
  ChimeSpec,
  ClearZone,
  HomeSpec,
  JobSpotSpec,
  LittleOneSpec,
  MusicSpec,
  NpcSpec,
  Point3,
  Species,
  StarSpec,
  StepSpec,
  TreasureSpec,
} from "../types";
import { BRIDGE_CROSSING, BROOK, HILLS, LANDS, POND, SPAWN, STATIONS, type StationId } from "./sites";
import { BROOK_CENTERLINE, terrainHeight } from "./terrain";

// ---------------------------------------------------------------------------
// The bridge
// ---------------------------------------------------------------------------

const BRIDGE_LENGTH = 11.6;
const BRIDGE_WIDTH = 3.2;
const BRIDGE_ARCH = 0.9;

/** A little arched bridge that carries the main trail over the brook. Its +z end is the south one. */
export const BRIDGE: BridgeSpec = (() => {
  let index = 1;
  let best = Infinity;
  for (let i = 1; i < BROOK_CENTERLINE.length - 1; i++) {
    const d = Math.abs(BROOK_CENTERLINE[i].x - BRIDGE_CROSSING.nearX);
    if (d < best) {
      best = d;
      index = i;
    }
  }
  const p = BROOK_CENTERLINE[index];
  const before = BROOK_CENTERLINE[index - 1];
  const after = BROOK_CENTERLINE[index + 1];
  const tx = after.x - before.x;
  const tz = after.z - before.z;
  const length = Math.hypot(tx, tz);
  // Square across the brook, pointing south (+z).
  let dirX = -tz / length;
  let dirZ = tx / length;
  if (dirZ < 0) {
    dirX = -dirX;
    dirZ = -dirZ;
  }
  const half = BRIDGE_LENGTH / 2;
  return {
    id: BRIDGE_CROSSING.id,
    x: p.x,
    z: p.z,
    dirX,
    dirZ,
    yaw: Math.atan2(dirX, dirZ),
    length: BRIDGE_LENGTH,
    width: BRIDGE_WIDTH,
    startHeight: terrainHeight(p.x - dirX * half, p.z - dirZ * half),
    endHeight: terrainHeight(p.x + dirX * half, p.z + dirZ * half),
    arch: BRIDGE_ARCH,
  };
})();

export const BRIDGES: readonly BridgeSpec[] = [BRIDGE];

// ---------------------------------------------------------------------------
// Climbing props
// ---------------------------------------------------------------------------

function hayStack(id: string, x: number, z: number, height: number): StepSpec {
  return { id, x, z, y: terrainHeight(x, z), radius: 0.95, height };
}

/** Three stacks of round hay bales, each a hop higher than the last. */
export const HAY_STEPS: readonly StepSpec[] = [
  hayStack("hay-step-1", -12.4, 17.4, 0.8),
  hayStack("hay-step-2", -10.3, 16.1, 1.6),
  hayStack("hay-step-3", -8.2, 16.9, 2.4),
];

function leafPile(id: string, x: number, z: number): BouncerSpec {
  return { id, x, z, y: terrainHeight(x, z), capRadius: 1.25, capHeight: 1.0, bounceSpeed: 12.5 };
}

/** Big springy piles of raked leaves: jump in and Milo goes flying (gently). */
export const LEAF_PILES: readonly BouncerSpec[] = [
  leafPile("pile-house", 10, 23.5),
  leafPile("pile-west", -31.5, -3),
  leafPile("pile-orchard", 22, -10),
];

/** Height of a hay stack top or the bridge deck at a point, or -Infinity where there is only bare ground. */
export function propHeight(x: number, z: number): number {
  return propHeightAt(HAY_STEPS, BRIDGES, x, z);
}

/** Height of the surface Milo would stand on at a point: the ground, a hay stack or the bridge. */
export function supportHeight(x: number, z: number): number {
  return Math.max(terrainHeight(x, z), propHeight(x, z));
}

// ---------------------------------------------------------------------------
// The windmill, the scarecrow and the apple trees
// ---------------------------------------------------------------------------

const windmillHill = HILLS[0];
const scarecrowKnoll = HILLS[1];

export interface WindmillSpec extends Point3 {
  radius: number;
  /** The sails face this way. */
  yaw: number;
}

/** The windmill stands a little to one side of the hilltop, which leaves the very top to a star. */
export const WINDMILL: WindmillSpec = (() => {
  const x = windmillHill.x + 1.2;
  const z = windmillHill.z - 1.2;
  // The sails look out over the meadow, towards where Milo starts.
  return { x, z, y: terrainHeight(x, z), radius: 1.5, yaw: Math.atan2(SPAWN.x - x, SPAWN.z - z) };
})();

export interface ScarecrowSpec extends Point3 {
  yaw: number;
}

/** A friendly scarecrow with a big smile, on the little hill in the south-east. */
export const SCARECROW: ScarecrowSpec = (() => {
  const x = scarecrowKnoll.x + 1.5;
  const z = scarecrowKnoll.z - 1.3;
  return { x, z, y: terrainHeight(x, z), yaw: Math.atan2(SPAWN.x - x, SPAWN.z - z) };
})();

/**
 * A ring of apple trees planted by hand, in the east. A star hides in the middle of it.
 * The ring is turned so that Pickle can peek out between two of the trees.
 */
export const ORCHARD = { x: 30, z: -7.5, radius: 3.6, trees: 6, turn: 0.045 } as const;

// ---------------------------------------------------------------------------
// The pumpkin patch
// ---------------------------------------------------------------------------

export interface GiantPumpkinSpec extends Point3 {
  id: string;
  radius: number;
  yaw: number;
  /** Which of the pumpkin colours it has. */
  tint: number;
}

function giantPumpkin(id: string, x: number, z: number, radius: number, yaw: number, tint: number): GiantPumpkinSpec {
  return { id, x, z, y: terrainHeight(x, z), radius, yaw, tint };
}

/** Pumpkins as tall as a bunny, east of Rosie's play mat. A star hides among them. */
export const GIANT_PUMPKINS: readonly GiantPumpkinSpec[] = [
  giantPumpkin("pumpkin-north", 24.6, -21.4, 1.2, 0.4, 0),
  giantPumpkin("pumpkin-east", 28.9, -17, 1.05, 1.9, 1),
  giantPumpkin("pumpkin-south", 26.6, -13.6, 1.3, 3.1, 0),
  giantPumpkin("pumpkin-west", 21.8, -17.6, 0.95, 4.4, 2),
  giantPumpkin("pumpkin-far", 30.6, -13.4, 0.9, 5.3, 1),
];

export interface CartSpec extends Point3 {
  yaw: number;
  length: number;
  width: number;
}

/** A wooden cart loaded with pumpkins, by the trail into the patch. Prickle likes to play beside it. */
export const PUMPKIN_CART: CartSpec = {
  x: 20.8,
  z: -14.6,
  y: terrainHeight(20.8, -14.6),
  yaw: 0.6,
  length: 2.8,
  width: 1.5,
};

// ---------------------------------------------------------------------------
// Stars
// ---------------------------------------------------------------------------

function star(id: string, x: number, z: number, hover: number, hint: string): StarSpec {
  return { id, x, z, y: supportHeight(x, z) + hover, hint };
}

const housePile = LEAF_PILES[0];
const topStack = HAY_STEPS[HAY_STEPS.length - 1];

/** The ten stars of Maple Meadow. The first one is right in front of Milo's pumpkin house. */
export const STARS: readonly StarSpec[] = [
  star("meadow-star-house", ...ahead(LANDS, 6.2), 1.2, "Right in front of the pumpkin house."),
  star("meadow-star-bridge", BRIDGE.x, BRIDGE.z, 1.3, "On the little bridge over the brook."),
  star("meadow-star-windmill", windmillHill.x - 1.6, windmillHill.z + 1.4, 1.4, "Up on the hill, beside the windmill."),
  {
    id: "meadow-star-leaves",
    x: housePile.x,
    z: housePile.z,
    y: housePile.y + housePile.capHeight + 3.4,
    hint: "High above the big pile of leaves. Jump in!",
  },
  star("meadow-star-hay", topStack.x, topStack.z, 1.5, "Above the tallest hay bales. Hop up the stacks!"),
  star("meadow-star-pond", -14.5, -29, 1.2, "Between the quiet pond and the sea."),
  star("meadow-star-pumpkins", 25.5, -17.5, 1.2, "In the middle of the giant pumpkins."),
  star("meadow-star-scarecrow", scarecrowKnoll.x - 0.4, scarecrowKnoll.z + 0.4, 1.4, "On the little hill, next to the scarecrow."),
  star("meadow-star-orchard", ORCHARD.x, ORCHARD.z, 1.2, "In the middle of the apple trees."),
  star("meadow-star-west-shore", -34.6, 4.8, 1.2, "By the sea, past Sadie the Squirrel."),
];

// ---------------------------------------------------------------------------
// Hidden gems
// ---------------------------------------------------------------------------

const gem = (id: string, x: number, z: number, hint: string) => hideGem(supportHeight, id, x, z, hint);

/**
 * Five gems, hidden here in a later update. They have no keep-clear zone (a
 * new one would move every tree that grows after it), so each lies where the
 * scenery already leaves room, and bonusGems.test.ts checks that it still does.
 */
export const GEMS: readonly TreasureSpec[] = [
  gem("meadow-gem-house", -10.6, 31.9, "Behind the pumpkin house."),
  gem("meadow-gem-windmill", -22.2, -16.9, "Behind the windmill, up on the hill."),
  gem("meadow-gem-leaves", -32.7, -5.2, "Beside the pile of leaves by the sea, below the windmill."),
  gem("meadow-gem-pond", 3.3, -22.6, "By the quiet pond, on Rosie's side."),
  gem("meadow-gem-hay", -12.6, 14.4, "Behind the hay bales."),
];

// ---------------------------------------------------------------------------
// The helping job
// ---------------------------------------------------------------------------

const spot = (id: string, x: number, z: number, hint: string) => jobSpot(terrainHeight, id, x, z, hint);

/**
 * Six patches of dug earth, each with a pumpkin seed. Milo plants them, and a
 * pumpkin grows. Added after the gems, with no keep-clear zone of their own
 * for the same reason, so jobs.test.ts checks each place against the scenery.
 */
export const SEED_PATCHES: readonly JobSpotSpec[] = [
  spot("meadow-patch-hay", -5, 21, "In front of the hay bales."),
  spot("meadow-patch-sadie", -28, 8, "Near Sadie the Squirrel."),
  spot("meadow-patch-windmill", -14, -21, "Between the windmill and the quiet pond."),
  spot("meadow-patch-rosie", 14, -31, "Behind Rosie the Raccoon."),
  spot("meadow-patch-orchard", 31, -1, "Between the apple trees and the brook."),
  spot("meadow-patch-cart", 17, -11, "Next to the pumpkin cart."),
];

// ---------------------------------------------------------------------------
// The music box
// ---------------------------------------------------------------------------

/**
 * A music box in the middle of the meadow, with five singing stones on an arc behind it: it
 * plays a tune, and Milo copies it on the stones. Added in a later update, so
 * whatever grew in the way is taken out of the scenery afterwards, and
 * music.test.ts checks the corner.
 */
export const MUSIC_BOX: MusicSpec = musicBox(terrainHeight, 3, 6, (3 * Math.PI) / 2, "In the middle of the meadow.");

/** The singing stones, lowest note on the left as Milo faces the box. */
export const CHIMES: readonly ChimeSpec[] = stonesBehind(MUSIC_BOX, 5, "meadow-chime-", terrainHeight);

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------

type MeadowNpcId = Exclude<StationId, "home">;

function npc(id: MeadowNpcId, name: string, species: Species, offsetZ: number, yaw: number, stageOffsetZ?: number): NpcSpec {
  const station = STATIONS[id];
  const x = station.x;
  const z = station.z + offsetZ;
  const spec: NpcSpec = { id, name, species, x, z, y: terrainHeight(x, z), yaw };
  if (stageOffsetZ !== undefined) {
    const sz = station.z + stageOffsetZ;
    spec.stage = { x: station.x, z: sz, y: terrainHeight(station.x, sz) };
  }
  return spec;
}

/** The three animal friends. Sadie and Rosie each stand behind their play mat. */
export const NPCS: readonly NpcSpec[] = [
  npc("hattie", "Hattie the Hedgehog", "hedgehog", 0, 0.5),
  npc("sadie", "Sadie the Squirrel", "squirrel", -1.9, 0, 1.6),
  npc("rosie", "Rosie the Raccoon", "raccoon", -1.9, 0, 1.6),
];

function hoglet(id: string, name: string, x: number, z: number): LittleOneSpec {
  return { id, name, x, z, y: terrainHeight(x, z) };
}

/** Hattie's three hoglets, who rolled off to play in the leaves. */
export const HOGLETS: readonly LittleOneSpec[] = [
  hoglet("prickle", "Prickle", 18.6, -13.4),
  hoglet("tickle", "Tickle", -14.8, 20.2),
  hoglet("pickle", "Pickle", 33.6, -5.2),
];

// ---------------------------------------------------------------------------
// Home, signpost, balloon
// ---------------------------------------------------------------------------

export const HOME: HomeSpec = {
  x: -6.5,
  z: 30,
  y: terrainHeight(-6.5, 30),
  /** The door faces the spawn point. */
  yaw: Math.atan2(SPAWN.x - -6.5, SPAWN.z - 30),
  radius: 2.5,
};

export const SIGNPOST: Point3 = { x: 2.6, z: 23.6, y: terrainHeight(2.6, 23.6) };

/** The balloon lands beside the trail, a little way ahead of the pumpkin house. */
export const BALLOON: BalloonSpec = { x: 5.8, z: 17.5, y: terrainHeight(5.8, 17.5), radius: 3.4 };

// ---------------------------------------------------------------------------
// Keep-clear zones for procedural scenery
// ---------------------------------------------------------------------------

/** Circles where trees and rocks must not stand, so nothing important is hidden or blocked. */
export function buildClearZones(): ClearZone[] {
  const zones: ClearZone[] = [
    { x: SPAWN.x, z: SPAWN.z, radius: 6.5 },
    { x: HOME.x, z: HOME.z, radius: 4.8 },
    { x: SIGNPOST.x, z: SIGNPOST.z, radius: 1.8 },
    { x: BALLOON.x, z: BALLOON.z, radius: 5.2 },
    { x: WINDMILL.x, z: WINDMILL.z, radius: WINDMILL.radius + 2.4 },
    { x: SCARECROW.x, z: SCARECROW.z, radius: 2.2 },
    { x: POND.x, z: POND.z, radius: POND.radius + POND.bank + 1 },
    { x: PUMPKIN_CART.x, z: PUMPKIN_CART.z, radius: PUMPKIN_CART.length / 2 + 1.2 },
    // Only the apple trees stand here, so the ring reads as a ring.
    { x: ORCHARD.x, z: ORCHARD.z, radius: ORCHARD.radius + 2.6 },
  ];
  // The camera starts behind Milo, looking over his shoulder: nothing tall may stand in its way.
  for (const back of [6, 10.5]) {
    zones.push({ x: SPAWN.x - Math.sin(SPAWN.yaw) * back, z: SPAWN.z - Math.cos(SPAWN.yaw) * back, radius: 5.2 });
  }
  for (const n of NPCS) {
    const station = STATIONS[n.id as MeadowNpcId];
    zones.push({ x: station.x, z: station.z, radius: station.inner + 1.5 });
  }
  for (const s of STARS) zones.push({ x: s.x, z: s.z, radius: 2.4 });
  for (const h of HOGLETS) zones.push({ x: h.x, z: h.z, radius: 2.6 });
  // Open ground around everything Milo jumps on, so a child can see the way up.
  for (const b of LEAF_PILES) zones.push({ x: b.x, z: b.z, radius: 4.6 });
  for (const s of HAY_STEPS) zones.push({ x: s.x, z: s.z, radius: 4.6 });
  for (const p of GIANT_PUMPKINS) zones.push({ x: p.x, z: p.z, radius: p.radius + 1.4 });
  for (const hill of HILLS) zones.push({ x: hill.x, z: hill.z, radius: 4 });
  // Keep the approaches at both ends of the bridge open.
  for (const end of [-1, 1]) {
    const s = (BRIDGE.length / 2 + 2) * end;
    zones.push({ x: BRIDGE.x + BRIDGE.dirX * s, z: BRIDGE.z + BRIDGE.dirZ * s, radius: 4 });
  }
  return zones;
}

export { bridgeDeckHeight, BROOK };

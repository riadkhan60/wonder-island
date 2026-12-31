/**
 * Who has a soft spot at their feet in this picture, and how big it is:
 * Milo, the friends, the little ones, and whatever is driven or ridden on an
 * island. Whoever has a soft shadow of their own at every setting is left
 * out: nobody has two. No React in here.
 */
import type * as THREE from "three";
import { shadowFloor } from "@/game/logic/aloft";
import { CANYON_ROADS } from "@/game/logic/canyonDriving";
import { CITY_AIR } from "@/game/logic/cityDriving";
import { MAT_RADIUS } from "@/game/logic/minigames";
import { SLED } from "@/game/logic/sledRace";
import { TOWN_ROADS } from "@/game/logic/townSite";
import { shimmerNow, useGameStore } from "@/game/state/gameStore";
import { carried, runtime } from "@/game/state/runtime";
import { supportHeight as castleFloor } from "@/game/world/castle/layout";
import { ROAD_HALF } from "@/game/world/harbour/sites";
import { pathDistance as harbourRoad } from "@/game/world/harbour/terrain";
import type { LittleKind, Species, World, WorldId } from "@/game/world/types";
import { friendView } from "../characters/friendView";
import { getFriendModel, getLittleOneGeometry, restingArm } from "../characters/friendParts";
import { isAway } from "../characters/isAway";
import { MAT_TOP } from "../world/playMat";
import { KART_SHADOW, WHEELS_MIDDLE } from "../worlds/canyon/drive";
import { drivingView } from "../worlds/canyon/drivingView";
import { castleView } from "../worlds/castle/castleView";
import { PONY_SHADOW } from "../worlds/castle/riding";
import { cityView } from "../worlds/city/cityView";
import { gardenView } from "../worlds/garden/gardenView";
import { ROAD_LIFT } from "../worlds/harbour/roads";
import { actionView } from "../worlds/peaks/actionView";
import { laidHigh } from "../worlds/railway/rails";
import { DIGGER_SHADOW } from "../worlds/town/digger";
import { townView } from "../worlds/town/townView";
import type { FloorAt, SoftSpots, SpotSize } from "./softSpots";

type Laying = Pick<SoftSpots, "lay">;

/** A spot whose edge comes this near to something that lies on the ground lies on it already, in metres: or a part of it would be hidden at its edge. */
const BESIDE = 0.25;

/** What an island has lying on its ground that Milo walks over as if it were not there: how high it is at a place, and so far round it. */
const LAID: Partial<Record<WorldId, (x: number, z: number, room: number) => number>> = {
  railway: laidHigh,
  harbour: (x, z, room) => (harbourRoad(x, z) < ROAD_HALF + room ? ROAD_LIFT : 0),
};

/** The ground, the decks, the steps and the clouds of an island, what is laid over its ground, and the rugs that games are played on. */
export function floorOf(world: World): FloorAt {
  const rugs = world.npcs.flatMap(({ stage }) => (stage ? [stage] : []));
  const laid = LAID[world.id];
  return (at, out) => {
    const { x, z } = at;
    shadowFloor(world, at, out);
    if (laid) {
      const high = laid(x, z, BESIDE);
      if (high > 0) out.y = Math.max(out.y, world.groundHeight(x, z) + high);
    }
    for (const rug of rugs) if (Math.hypot(x - rug.x, z - rug.z) < MAT_RADIUS + BESIDE) out.y = Math.max(out.y, rug.y + MAT_TOP);
    return out;
  };
}

/** The ground that something is driven over: there are no decks but those it knows of. */
const overGround =
  (height: (x: number, z: number, y: number) => number): FloorAt =>
  ({ x, y, z }, out) => {
    out.y = height(x, z, y);
    out.level = false;
    return out;
  };

// ---------------------------------------------------------------------------
// Milo
// ---------------------------------------------------------------------------

/** Both his feet and a little round them. */
const MILO: SpotSize = { halfWidth: 0.05, halfLength: 0.07, fade: 0.46 };

/** Milo has one on his own feet, also where a game has him stand; not while he sits, rides or climbs. */
export function layMilo(spots: Laying, floorAt: FloorAt): void {
  const carry = carried();
  if (carry && carry.pose !== "stand") return;
  spots.lay(floorAt, runtime.view, runtime.player.yaw, MILO);
}

// ---------------------------------------------------------------------------
// Friends and little ones
// ---------------------------------------------------------------------------

/** What somebody stands on: how big a spot it makes, how far over their feet the lowest of them is, and whether it turns with them. */
interface Standing {
  size: SpotSize;
  low: number;
  turns: boolean;
}

/** What of a model is within so much of its lowest point, in metres, is what it stands on. */
const NEAR = 0.2;
/** So big a share of the narrower half of that belongs to the soft edge, so that a spot is round and not a slab; and the edge reaches so far out of it, in metres. */
const ROUND = 0.75;
const SOFT = 0.22;

/** How somebody stands who is put together of these shapes. A wide tail makes no more of a spot than the room that somebody takes up. */
function standing(shapes: readonly THREE.BufferGeometry[], most = Infinity, turns = true): Standing {
  let low = Infinity;
  for (const shape of shapes) {
    const position = shape.getAttribute("position");
    for (let i = 0; i < position.count; i++) low = Math.min(low, position.getY(i));
  }
  let [wide, front, back] = [0, -Infinity, Infinity];
  for (const shape of shapes) {
    const position = shape.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) > low + NEAR) continue;
      wide = Math.max(wide, Math.abs(position.getX(i)));
      front = Math.max(front, position.getZ(i));
      back = Math.min(back, position.getZ(i));
    }
  }
  const halfWidth = Math.min(wide, most);
  const halfLength = Math.min((front - back) / 2, 1.5 * most);
  const edge = Math.min(halfWidth, halfLength) * ROUND;
  const size = { halfWidth: halfWidth - edge, halfLength: halfLength - edge, fade: edge + SOFT, ahead: (front + back) / 2 };
  return { size, low, turns };
}

const friends = new Map<Species, Standing>();
/** A friend stands on their feet, front ones too, or on what they always stand on. */
function friendStanding(species: Species): Standing {
  let how = friends.get(species);
  if (!how) {
    const model = getFriendModel(species);
    const { armLeft, armRight } = model.rig;
    if (model.base) how = standing([model.base], model.radius, false);
    else {
      how = standing([model.body, restingArm(model, -1).translate(...armLeft), restingArm(model, 1).translate(...armRight)], model.radius);
      how.low += model.lift;
    }
    friends.set(species, how);
  }
  return how;
}

const littleOnes = new Map<LittleKind, Standing>();
function littleStanding(kind: LittleKind): Standing {
  let how = littleOnes.get(kind);
  if (!how) littleOnes.set(kind, (how = standing([getLittleOneGeometry(kind)])));
  return how;
}

const feet = { x: 0, y: 0, z: 0 };
const under = { y: 0, level: false };

// ---------------------------------------------------------------------------
// What is driven and ridden
// ---------------------------------------------------------------------------

const KART: SpotSize = { ...KART_SHADOW, ahead: WHEELS_MIDDLE };
const RACER: SpotSize = { halfWidth: 0.4, halfLength: 0.4, fade: 0.6 };
const SLED_SPOT: SpotSize = { halfWidth: SLED.halfWidth * 0.8, halfLength: SLED.halfLength * 0.8, fade: 0.3 };
const LAMB: SpotSize = { halfWidth: 0.1, halfLength: 0.16, fade: 0.32 };
const SKYE: SpotSize = { halfWidth: 0.3, halfLength: 0.4, fade: 0.7 };
const SHIMMER: SpotSize = { halfWidth: 0.15, halfLength: 0.6, fade: 0.5, ahead: -0.4 };

const canyonRoads = overGround(CANYON_ROADS.support);
const townRoads = overGround(TOWN_ROADS.support);
const cityStreets = overGround(CITY_AIR.floor);
const castlePark = overGround(castleFloor);

/** On each island that has any. Skylark Airfield's planes and Lantern Fair's balls have soft shadows of their own, a boat swims, and an engine stands on its rails. */
const RIDES: Partial<Record<WorldId, (spots: Laying, floorAt: FloorAt) => void>> = {
  // Those of the karts that the sun throws no shadow of have a soft one already.
  canyon(spots) {
    for (const { place, size, shadow } of drivingView.karts) if (shadow && size > 0) spots.lay(canyonRoads, place, place.yaw, KART, size);
  },
  town(spots) {
    const { shown, place } = townView.digger;
    if (shown) spots.lay(townRoads, place, place.yaw, DIGGER_SHADOW);
  },
  city(spots) {
    for (const { hover, place } of cityView.racers) spots.lay(cityStreets, hover, place.yaw, RACER);
  },
  castle(spots) {
    const { shown, domino, riders } = castleView;
    if (shown && domino.seen) spots.lay(castlePark, domino.at, domino.at.yaw, PONY_SHADOW);
    if (riders) for (const { at, seen } of riders.values()) if (seen) spots.lay(castlePark, at, at.yaw, PONY_SHADOW);
  },
  peaks(spots, floorAt) {
    const { skye, sleds, lambs } = actionView;
    if (skye) spots.lay(floorAt, skye, skye.yaw, SKYE);
    if (sleds) for (const { place } of sleds) spots.lay(floorAt, place, place.yaw, SLED_SPOT);
    for (const { x, z, yaw } of lambs) {
      feet.x = x;
      feet.y = 0;
      feet.z = z;
      feet.y = floorAt(feet, under).y;
      spots.lay(floorAt, feet, yaw, LAMB);
    }
  },
  garden(spots, floorAt) {
    if (shimmerNow(useGameStore.getState())) spots.lay(floorAt, gardenView.place, gardenView.place.yaw, SHIMMER);
  },
};

/** Everybody on an island, Milo first: whoever comes and goes behind him, his is always the same one. */
export function layEverybody(spots: Laying, world: World, floorAt: FloorAt): void {
  layMilo(spots, floorAt);
  for (const { id, species, x, y, z, yaw } of world.npcs) {
    if (isAway(id)) continue;
    const { size, low, turns } = friendStanding(species);
    const drawn = friendView.get(id);
    feet.x = x;
    feet.y = y + low + (drawn?.up ?? 0);
    feet.z = z;
    spots.lay(floorAt, feet, turns ? (drawn?.yaw ?? yaw) : 0, size);
  }
  const { size } = littleStanding(world.mission.kind);
  for (const little of runtime.littleOnes) if (!little.hidden) spots.lay(floorAt, little, little.yaw ?? 0, size);
  RIDES[world.id]?.(spots, floorAt);
}

/**
 * The buildings of Cogwheel City, each in its place, gathered into a handful
 * of pieces by which part of the city they stand in: a piece that is out of
 * sight is not drawn at all, and one that is in sight costs one draw call.
 */
import {
  GARDEN_TUBS,
  GEAR_WORKS,
  GLASS_GARDEN,
  HANGAR,
  HOME,
  HOUSES,
  LAMPS,
  LETTER_HOUSE,
  SAUCER,
  POSTS,
  SORTING_HOUSE,
  TOWER,
  WHEELHOUSE,
  WIND_ENGINE,
  WORKSHOP,
} from "@/game/world/city/layout";
import { getScenery } from "@/game/world/city/scenery";
import { terrainHeight } from "@/game/world/city/terrain";
import type { Point2 } from "@/game/world/types";
import { at, merge } from "../../lib/geometry";
import { castersFirst } from "../../lib/shadows";
import { SUN_DIRECTION } from "../../world/Sky";
import { buildGearWorks, buildHangar, buildHouse, buildLetterHouse, buildSortingHouse, buildTower, buildWheelhouse, buildWorkshop } from "./buildings";
import { buildParts } from "./growth";
import { buildGardenFrame, buildHome, buildSaucer, buildTub } from "./homes";
import type { Geo } from "./kit";
import { sorterSpot } from "./play";
import { buildSorter } from "./sortPieces";
import { buildBanner, buildCoping, buildEngine, buildFlags, buildFlowers, buildGearBoard, buildGearStands, buildLamp, buildPost, buildSparkBoard, LAMP_HIGH, MASTS } from "./street";
import { buildDriveBelt, buildPavements, buildWheelStands, buildWindEngine } from "./works";

/** A model put where it belongs, turned the way it faces. */
const standing = (piece: Geo, place: { x: number; y: number; z: number; yaw: number }) => at(piece, { p: [place.x, place.y, place.z], r: [0, place.yaw, 0] });

export type District = "south" | "garden" | "west" | "middle" | "east" | "yard" | "north";
export const DISTRICTS: readonly District[] = ["south", "garden", "west", "middle", "east", "yard", "north"];

/** Which part of the city a small thing stands in. */
export function districtOf({ x, z }: Point2): District {
  if (z > 36) return x < -20 ? "garden" : "south";
  if (z < -10) return x < -8 ? "yard" : "north";
  return x < -19 ? "west" : x > 11.8 ? "east" : "middle";
}

/** One part of the city. Nothing in it ever moves, so only its shady side is drawn for the shadows. */
export function buildDistrict(district: District): Geo {
  const here = (thing: Point2) => districtOf(thing) === district;
  const pieces: Geo[] = [
    ...HOUSES.flatMap((house, i) => (here(house) ? [standing(buildHouse(i, house.height, house.roof), house)] : [])),
    ...LAMPS.filter(here).map((lamp) => standing(buildLamp(MASTS.includes(lamp) ? LAMP_HIGH.mast : LAMP_HIGH.street), lamp)),
    ...POSTS.flatMap((post, i) => (here(post) ? [buildPost(i)] : [])),
    ...getScenery().parts.filter(here).map((thing) => at(buildParts(thing.kind, thing.tint), { p: [thing.x, thing.y, thing.z], r: [0, thing.yaw, 0], s: thing.scale })),
  ];
  switch (district) {
    case "south":
      pieces.push(standing(buildHome(), HOME), standing(buildSaucer(), { ...SAUCER, y: terrainHeight(SAUCER.x, SAUCER.z), yaw: 0 }), standing(buildHangar(), HANGAR), buildBanner(), buildFlags());
      break;
    case "garden":
      pieces.push(standing(buildGardenFrame(), GLASS_GARDEN), ...GARDEN_TUBS.map((tub, i) => standing(buildTub(i, tub.radius), tub)));
      break;
    case "west":
      pieces.push(standing(buildGearWorks(), GEAR_WORKS), buildGearBoard(), standing(buildWheelhouse(), WHEELHOUSE), buildFlowers(), buildGearStands(), buildCoping(), buildWheelStands());
      break;
    case "middle":
      pieces.push(standing(buildLetterHouse(), LETTER_HOUSE), buildSparkBoard(), buildEngine(), buildDriveBelt(), buildPavements());
      break;
    case "east":
      pieces.push(standing(buildSortingHouse(), SORTING_HOUSE), standing(buildSorter(), { ...sorterSpot(0, 0, 0), yaw: 0 }), standing(buildWindEngine(), WIND_ENGINE));
      break;
    case "yard":
      pieces.push(standing(buildWorkshop(), WORKSHOP));
      break;
    case "north":
      pieces.push(standing(buildTower(), TOWER));
      break;
  }
  return castersFirst(merge(pieces), SUN_DIRECTION);
}

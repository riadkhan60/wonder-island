/**
 * Every building of Skylark Airfield where it stands on the map: one model
 * each, so that whatever is out of the picture is not drawn. The three tents
 * stand together and are one; the spiral hedge, the frame of the Big Fan, the
 * pole of the windsock and what the cargo plane rests on are here as well.
 */
import { BIG_FAN, CARGO_PLANE, HOME, LIGHTHOUSE, MAST, NEST_TREE, TERMINAL, TOWER, WINDMILL, WINDSOCK } from "@/game/world/airfield/layout";
import { HANGARS } from "@/game/world/airfield/sites";
import { terrainHeight } from "@/game/world/airfield/terrain";
import { buildCabin, buildLighthouse, buildNestTree, buildTerminal, buildTower, buildWindmill } from "./buildings";
import { buildTrestle } from "./cargo";
import { buildHangar } from "./hangar";
import { type Geo, stood } from "./kit";
import { buildMast } from "./mast";
import { buildSpiral } from "./spiral";
import { buildTents } from "./tents";
import { buildFanFrame, buildPole } from "./wind";

/** Where a hangar's floor is. */
export const hangarPlace = ({ x, z }: { x: number; z: number }) => ({ x, y: terrainHeight(x, z), z });

export const PLACES: Readonly<Record<string, () => Geo>> = {
  tower: () => stood(buildTower(), TOWER),
  terminal: () => stood(buildTerminal(), TERMINAL),
  windmill: () => stood(buildWindmill(), WINDMILL),
  lighthouse: () => stood(buildLighthouse(), LIGHTHOUSE),
  pine: () => stood(buildNestTree(), NEST_TREE),
  home: () => stood(buildCabin(), HOME),
  "hangar-west": () => stood(buildHangar(0), hangarPlace(HANGARS[0])),
  "hangar-east": () => stood(buildHangar(1), hangarPlace(HANGARS[1])),
  tents: buildTents,
  spiral: buildSpiral,
  fan: () => stood(buildFanFrame(), BIG_FAN),
  windsock: () => stood(buildPole(), WINDSOCK),
  mast: () => stood(buildMast(), MAST),
  // She herself tips while she is loaded, and is drawn by herself.
  trestle: () => stood(buildTrestle(), CARGO_PLANE),
};

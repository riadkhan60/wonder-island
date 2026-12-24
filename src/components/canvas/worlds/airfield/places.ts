/**
 * Every building of Skylark Airfield where it stands on the map: one model
 * each, so that whatever is out of the picture is not drawn.
 */
import { HOME, LIGHTHOUSE, NEST_TREE, TERMINAL, TOWER, WINDMILL } from "@/game/world/airfield/layout";
import { HANGARS } from "@/game/world/airfield/sites";
import { terrainHeight } from "@/game/world/airfield/terrain";
import { buildCabin, buildLighthouse, buildNestTree, buildTerminal, buildTower, buildWindmill } from "./buildings";
import { buildHangar } from "./hangar";
import { type Geo, stood } from "./kit";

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
};

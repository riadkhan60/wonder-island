/** What stops Milo in Dewdrop Garden: stems, clumps, reeds and landmarks, each as wide as it is drawn. */
import { APPLE, GAME_THINGS, HOME, LEAF_HOUSE, POT_HOUSES, WATERING_CAN } from "@/game/world/garden/layout";
import { FLOWER_SIZE, getScenery, GRASS_SIZE, REED_SIZE } from "@/game/world/garden/scenery";
import { CABBAGE, CABBAGES } from "@/game/world/garden/sites";
import { terrainHeight } from "@/game/world/garden/terrain";
import { beside, block, drum, rooted, type Solid } from "../../lib/solids";
import { CAN_BODY } from "./landmarks";

/** How high the things of the games stand: the painting's board, the cake table, the stalk of the dew leaves, and the drum. */
export const THING_HEIGHT = { board: 4.2, table: 1, dew: 1.1, drum: 0.95 } as const;

/** The stems of the flowers up to their heads, the feet of the grass clumps, and the reeds. */
export function buildScenerySolids(): Solid[] {
  const { flowers, grass, reeds } = getScenery();
  return [
    ...flowers.map((f, i) => rooted(`flower-${i}`, f, FLOWER_SIZE[f.kind].stem * f.scale, f.height, terrainHeight)),
    ...grass.map((g, i) => rooted(`grass-${i}`, g, GRASS_SIZE.foot * g.scale, g.height * 0.55, terrainHeight)),
    ...reeds.map((r, i) => rooted(`reed-${i}`, r, REED_SIZE.stem * r.scale, r.height, terrainHeight)),
  ];
}

export function buildSolids(): Solid[] {
  const canMiddle = beside(WATERING_CAN, 0, -CAN_BODY.back);
  const onGround = (thing: { x: number; z: number; radius: number }) => ({ x: thing.x, y: terrainHeight(thing.x, thing.z), z: thing.z });
  return [
    drum("teapot", HOME, 2.55, 3.4),
    drum("teapot-lid", HOME, 1.3, 4.1),
    // The leaf house narrows towards its ridge: a broad low block with a slimmer one on top.
    block("leaf-house", LEAF_HOUSE, 0, -0.3, 2.45, 2.35, 2.2),
    block("leaf-house-roof", LEAF_HOUSE, 0, -0.3, 1.5, 2.2, 4),
    ...POT_HOUSES.flatMap((pot, i) => [drum(`pot-house-${i + 1}`, pot, 2.7, 0.9), drum(`pot-house-${i + 1}-wall`, pot, 2.3, 4.2)]),
    drum("watering-can", canMiddle, CAN_BODY.radius, CAN_BODY.height),
    drum("watering-can-spout", beside(WATERING_CAN, 0, 1.55), 0.75, 2.4),
    drum("apple", APPLE, 2.75, 4.2),
    block("painting-board", { ...onGround(GAME_THINGS.board), yaw: 0 }, 0, -0.3, 2.9, 0.25, THING_HEIGHT.board),
    drum("cake-table", onGround(GAME_THINGS.table), GAME_THINGS.table.radius, THING_HEIGHT.table),
    drum("dew-stalk", onGround(GAME_THINGS.dew), 0.45, THING_HEIGHT.dew),
    ...CABBAGES.map((spot, i) => drum(`cabbage-${i}`, onGround({ ...spot, radius: CABBAGE.heart }), CABBAGE.heart, CABBAGE.height * 0.9)),
    drum("leaf-drum", onGround(GAME_THINGS.drum), GAME_THINGS.drum.radius, THING_HEIGHT.drum),
  ];
}

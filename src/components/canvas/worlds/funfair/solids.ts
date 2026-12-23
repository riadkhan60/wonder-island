/** What stops Milo at Lantern Fair: everything that stands, each as wide as it is drawn, and the trunks of the trees. */
import { CAROUSEL, COASTER_LEGS, HANGING_HOUSE, HELTER, HOME, HOOP_STALL, LANTERN_POLES, LANTERN_TREE, STAGE_SHELL, STALLS, WAGONS, WHEEL, WINDMILL } from "@/game/world/funfair/layout";
import { SLIDE } from "@/game/world/funfair/rides";
import { getScenery, TREE_SIZE } from "@/game/world/funfair/scenery";
import { COASTER_SITE, GOLF_SITE, RAIL } from "@/game/world/funfair/sites";
import { terrainHeight } from "@/game/world/funfair/terrain";
import { beside, block, drum, rooted, type Solid } from "../../lib/solids";
import { COASTER_BOARDS, COUNTER, GREEN_WALL, TENT, WHEEL_LEVER } from "./landmarks";

const on = (x: number, z: number) => ({ x, y: terrainHeight(x, z), z });

export function buildSolids(): Solid[] {
  const green = { ...on(GOLF_SITE.x, GOLF_SITE.z), yaw: 0 };
  const wall = 5.25 + GREEN_WALL.thick / 2;
  const boards = COASTER_BOARDS.count * COASTER_BOARDS.wide;
  const coaster = { ...on(COASTER_BOARDS.from + boards / 2, COASTER_SITE.z), yaw: 0 };
  const lever = beside(WHEEL, WHEEL_LEVER.x, WHEEL_LEVER.z);
  return [
    drum("helter", HELTER, 3.0, 3),
    // The end of its slide, up to a step from where Milo comes down.
    block("helter-slide", HELTER, -SLIDE.reach, 1.7, 0.66, 1.8, 0.7),
    drum("carousel", CAROUSEL, 4.75, 5),
    ...STAGE_SHELL.map((panel, i) => block(`shell-${i}`, panel, 0, -0.12, 1.12, 0.24, 4.4)),
    drum("hoop-tent", HOOP_STALL, COUNTER.radius + COUNTER.deep / 2, 3.2),
    drum("windmill", WINDMILL, WINDMILL.radius, 3.3),
    // The walls of the green are low enough to step over.
    ...([[0, wall, 5.5, 0.14], [0, -wall, 5.5, 0.14], [wall, 0, 0.14, 5.5], [-wall, 0, 0.14, 5.5]] as const).map(([x, z, wide, deep], i) => block(`green-wall-${i}`, green, x, z, wide, deep, GREEN_WALL.height)),
    // The wheel's platform and all the way under the wheel to its feet, so that no cabin ever comes down on anybody; and Wallace's lever.
    block("wheel-platform", WHEEL, 0, 0.15, 2.35, 2.3, 3),
    ...[-1, 1].map((side) => block(`wheel-feet-${side}`, WHEEL, side * 3.2, 0, 0.95, 2.1, 3)),
    drum("wheel-lever", { ...lever, y: WHEEL.y }, 0.42, 1),
    // Under the house hangs its roof, so nobody walks through beneath it; the feet of its arch stand at either side.
    block("hanging-house", HANGING_HOUSE, 0, 0, 1.3, 1.5, 5),
    ...[-1, 1].map((side) => block(`hanging-house-feet-${side}`, HANGING_HOUSE, side * 2.7, 0, 0.32, 1.7, 3)),
    ...[-1, 1].map((side) => drum(`rail-${side}`, on(RAIL.x + side * (RAIL.gap * 2 + 0.62), RAIL.z), 0.16, 2.2)),
    block("coaster-boards", coaster, 0, 0, boards / 2, 0.9, COASTER_SITE.deck + 0.2 - coaster.y),
    drum("coaster-steps", on(COASTER_BOARDS.from - 0.8, COASTER_SITE.z), 0.95, 1.1),
    ...COASTER_LEGS.filter((leg) => leg.x > COASTER_BOARDS.from + boards).map((leg, i) => block(`coaster-leg-${i}`, { ...leg, yaw: 0 }, 0, 0, 0.2, 1.15, leg.height)),
    drum("tent", HOME, TENT.radius + 0.1, 3.4),
    ...WAGONS.flatMap((wagon, i) => [block(`wagon-${i}`, wagon, 0, 0, 1.9, 1.08, 3), block(`wagon-${i}-steps`, wagon, 0.95, 1.3, 0.4, 0.4, 0.7)]),
    ...STALLS.map((s) => block(`stall-${s.id}`, s, 0, 0.12, 1.25, 0.88, 3)),
    drum("lantern-tree", LANTERN_TREE, 0.95, 4),
    ...LANTERN_POLES.map((pole, i) => drum(`pole-${i}`, pole, 0.16, pole.height)),
  ];
}

/** The trunks of the trees, for Milo to walk round. */
export const buildTrunks = (): Solid[] => getScenery().trees.map((tree, i) => rooted(`tree-${i}`, tree, TREE_SIZE[tree.kind].trunk * tree.scale, TREE_SIZE[tree.kind].height * tree.scale, terrainHeight));

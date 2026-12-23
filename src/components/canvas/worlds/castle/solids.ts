/**
 * What stops Milo among the buildings, the hedges and the scenery of
 * Storybook Castle: plain drums and blocks, worked out here, away from the
 * drawing, so that tests can walk round every one of them. The stacks of
 * books, the stepping stones, the haystack and the two bridges bring their
 * own (see Props). Hedges, fences and logs are low enough to hop over.
 */
import {
  ARCH,
  ARCHES,
  ARMOUR,
  AVENUE,
  AVENUE_REACH,
  BANNER_TOWER,
  BUBBLE_POOL,
  BUBBLE_STOPS,
  DEN,
  GATEHOUSE,
  HALL_TABLES,
  HALL_WALLS,
  HOME,
  HURDLES,
  LIBRARY_LAP,
  MAZE_HEDGE,
  MAZE_HEDGES,
  MEADOW_THINGS,
  ORDER_POLES,
  PUMPKINS,
  STABLES,
  TOWERS,
  WALLS,
  WELL,
} from "@/game/world/castle/layout";
import { TREE_SIZE, getScenery } from "@/game/world/castle/scenery";
import { CASTLE, HALL_SITE, LIBRARY_SITE } from "@/game/world/castle/sites";
import { terrainHeight } from "@/game/world/castle/terrain";
import type { FenceRun, Point2 } from "@/game/world/types";
import { bedded, block, drum, rooted, type Solid } from "../../lib/solids";
import { SIZES } from "./castleModels";
import { runLength, runYaw } from "./landmarks";
import { BOOK_HOUSE, FLAG_POLE, STABLES_SIZE } from "./parkModels";

const ground = (at: Point2) => ({ x: at.x, y: terrainHeight(at.x, at.z), z: at.z });

/** A run of wall or hedge as blocks, no longer than eight metres each, so that they follow the ground. */
function run(of: string, line: FenceRun, thick: number, high: number): Solid[] {
  const long = runLength(line);
  const pieces = Math.ceil(long / 8);
  return Array.from({ length: pieces }, (_, i) => {
    const t = (i + 0.5) / pieces;
    const at = ground({ x: line.ax + (line.bx - line.ax) * t, z: line.az + (line.bz - line.az) * t });
    return bedded(of, { ...at, yaw: runYaw(line) }, long / pieces / 2, thick / 2, high, terrainHeight);
  });
}

/** The library's wall as drums side by side, as deep as the wall and the shelves on it. */
function libraryWall(): Solid[] {
  const [from, turn] = [Math.PI - LIBRARY_LAP, Math.PI + 2 * LIBRARY_LAP];
  const middle = LIBRARY_SITE.radius - 0.15;
  const count = Math.ceil((turn * middle) / 0.8);
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = from + (turn * i) / count;
    return drum("library", ground({ x: LIBRARY_SITE.x + Math.cos(angle) * middle, z: LIBRARY_SITE.z + Math.sin(angle) * middle }), 0.64, SIZES.library.wall);
  });
}

/** Everything that stops Milo among the castle's buildings and hedges. */
export function buildSolids(): Solid[] {
  const { shed, barrel, hay, treeWest, treeEast, archNorth, archSouth } = MEADOW_THINGS;
  const { hall, armour, well } = SIZES;
  const back = { x: HALL_SITE.x, z: CASTLE.north };
  // The stones round the pool; he may wade in among the suds.
  const rim = BUBBLE_POOL.radius - 0.26;
  return [
    ...TOWERS.map((tower, i) => drum(tower.id, tower, tower.radius + 0.12, SIZES.towers[i])),
    drum("banner-tower", BANNER_TOWER, BANNER_TOWER.radius + 0.1, SIZES.banner),
    ...GATEHOUSE.map((tower) => drum(tower.id, tower, tower.radius + 0.1, SIZES.gate.wall)),
    ...WALLS.flatMap((wall) => run("wall", wall, CASTLE.thick, CASTLE.high)),
    block("hall", { ...ground(back), yaw: 0 }, 0, 0, HALL_SITE.halfX, CASTLE.thick / 2, hall.wall),
    ...HALL_WALLS.flatMap((wall) => run("hall", wall, CASTLE.thick + 0.3, hall.wall)),
    ...HALL_TABLES.map((t) => block("hall-table", { ...ground(t), yaw: 0 }, 0, 0, t.halfX, t.halfZ, hall.table)),
    ...libraryWall(),
    drum("well", WELL, well.radius + 0.1, 2.4),
    ...ARMOUR.map((suit) => drum(suit.id, suit, suit.radius, armour)),
    ...PUMPKINS.map((p) => drum("pumpkin", ground(p), p.radius, p.radius * 1.3)),
    block("stables", STABLES, 0, 0, STABLES_SIZE.half + 0.1, STABLES_SIZE.deep + 0.15, STABLES_SIZE.wall + 0.8),
    drum("den", DEN, DEN.radius - 0.1, 3.4),
    ...Array.from({ length: 15 }, (_, i) => {
      const angle = (i / 15) * Math.PI * 2;
      return drum("bubble-pool", ground({ x: BUBBLE_POOL.x + Math.sin(angle) * rim, z: BUBBLE_POOL.z + Math.cos(angle) * rim }), 0.5, 0.46);
    }),
    block("milo's-book", HOME, 0, 0, BOOK_HOUSE.half - 0.05, BOOK_HOUSE.deep, BOOK_HOUSE.ridge),
    ...MAZE_HEDGES.flatMap((hedge) => run("maze", stretched(hedge, MAZE_HEDGE.thick / 2), MAZE_HEDGE.thick, MAZE_HEDGE.high)),
    ...AVENUE.map((bush) => drum("avenue", ground(bush), AVENUE_REACH - 0.06, 2.6)),
    ...HURDLES.filter((h) => h.kind !== "brook").map((h) => bedded(h.id, { ...ground(h), yaw: h.yaw }, h.half + 0.1, h.deep / 2, h.high, terrainHeight)),
    ...ARCHES.flatMap((arch) => arch.posts.map((post) => drum(arch.id, ground(post), ARCH.post, 5))),
    ...BUBBLE_STOPS.map((stop) => drum(`hoop-${stop.id}`, stop, 0.4, 3.2)),
    block("shed", shed, 0, 0, 1.28, 1.28, 2.6),
    drum("barrel", barrel, barrel.radius - 0.02, 1.1),
    drum("hay", hay, hay.radius - 0.12, 1.15),
    ...[treeWest, treeEast].map((tree) => drum(tree.id, tree, tree.radius, 3)),
    ...[archNorth, archSouth].map((post) => drum(post.id, post, 0.2, 3)),
    ...ORDER_POLES.map((pole) => drum("flag-pole", pole, 0.12, FLAG_POLE.high)),
  ];
}

/** A run made a little longer at both ends, so that two that meet at a corner close it. */
function stretched(line: FenceRun, by: number): FenceRun {
  const long = runLength(line);
  const [dx, dz] = [((line.bx - line.ax) / long) * by, ((line.bz - line.az) / long) * by];
  return { ax: line.ax - dx, az: line.az - dz, bx: line.bx + dx, bz: line.bz + dz };
}

/** A post in every tree. The bushes are soft, to brush through. */
export function buildScenerySolids(): Solid[] {
  return getScenery().trees.map((tree, i) => rooted(`tree-${i}`, tree, TREE_SIZE[tree.kind].trunk * tree.scale, TREE_SIZE[tree.kind].height * tree.scale, terrainHeight));
}

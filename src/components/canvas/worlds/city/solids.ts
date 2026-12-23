/**
 * What stops Milo among the buildings of Cogwheel City: plain drums and
 * blocks, worked out here, away from the drawing, so that tests can walk
 * round every one of them. The reels, the big flat gear, the tower's drum,
 * the coil and the bridges bring their own (see Props).
 */
import { BEAMS } from "@/game/logic/beamCourt";
import {
  ENGINE,
  FLOWER_BOX,
  GARDEN_LEGS,
  GARDEN_TUBS,
  GEAR_WORKS,
  HANGAR,
  HOME,
  HOUSES,
  HELPERS,
  LAMPS,
  LETTER_HOUSE,
  POSTS,
  SORTING_HOUSE,
  TOWER,
  WHEELHOUSE,
  WIND_ENGINE,
  WORKSHOP,
} from "@/game/world/city/layout";
import { getScenery, PARTS_SIZE, TREE_SIZE } from "@/game/world/city/scenery";
import { BEAM_COURT, CANAL, COURT_REST, GEAR_BOARD, ROBOT_REST, SORT_BELT, SPARK_BOARD, SWITCH_SITE, WHEEL_SITE } from "@/game/world/city/sites";
import { BASE_HEIGHT, terrainHeight } from "@/game/world/city/terrain";
import { TUBE } from "@/game/world/city/tube";
import { beside, block, drum, rooted, type Solid } from "../../lib/solids";
import { BLOOM, TABLE } from "./beamPieces";
import { SIZES } from "./buildings";
import { PARTS_TOP } from "./growth";
import { GLASS, POT } from "./homes";
import { SORTER, sorterSpot, tileSpot } from "./play";
import { CRATE } from "./robots";
import { DRUM, FLOWERS, LAMP_HIGH, MASTS } from "./street";
import { WHEEL_STAND } from "./works";

/** How many straight pieces the rail round the tower's balcony is made of, all the way round. */
const RAIL_PIECES = 26;

/** The rail round the balcony, open where the letter tube comes in. */
export function buildRail(): Solid[] {
  const { radius, balcony, rail, gap } = SIZES.tower;
  const floor = TOWER.y + balcony;
  const reach = radius - 0.12;
  const half = (Math.PI - gap) / RAIL_PIECES;
  return Array.from({ length: RAIL_PIECES }, (_, i) => {
    // From the edge of the opening, in the east, all the way round to its other edge.
    const angle = gap + half * (2 * i + 1);
    const place = { x: TOWER.x + Math.cos(angle) * reach, y: floor, z: TOWER.z + Math.sin(angle) * reach, yaw: Math.PI / 2 - angle };
    return { shape: "block", of: "tower-rail", x: place.x, y: floor + rail / 2, z: place.z, halfWide: Math.tan(half) * reach + 0.02, halfDeep: 0.07, half: rail / 2, yaw: place.yaw } as const;
  });
}

/** Everything that stops Milo among the city's buildings. */
export function buildSolids(): Solid[] {
  const { works, sorting, workshop, tower, letters, hangar, wheelhouse, house } = SIZES;
  const upright = (site: { x: number; z: number }) => ({ x: site.x, y: BASE_HEIGHT, z: site.z, yaw: 0 });
  /** A room that reaches from `back` to `front`. */
  const room = (of: string, place: typeof GEAR_WORKS, size: { half: number; back: number; front: number }, height: number, spare = 0) =>
    block(of, place, 0, (size.front + size.back) / 2, size.half + spare, (size.front - size.back) / 2 + spare, height);
  const inside = hangar.half - hangar.skin / 2;
  const inCourt = ({ x, z }: { x: number; z: number }) => upright({ x: BEAM_COURT.x + x, z: BEAM_COURT.z + z });
  return [
    room("gear-works", GEAR_WORKS, works, works.wall + works.rise * 0.8, 0.08),
    // The fat pipe up its back wall.
    drum("gear-works", beside(GEAR_WORKS, 3.4, works.back - 0.42), 0.36, 4),
    block("gear-board", upright(GEAR_BOARD), 0, -0.1, GEAR_BOARD.width / 2 + 0.28, 0.17, GEAR_BOARD.foot + GEAR_BOARD.height),
    room("sorting-house", SORTING_HOUSE, sorting, sorting.wall + 1, 0.08),
    // The belt before it, the two boxes behind that, the board of the sign and the lever's box. They stop him higher than they are: nobody is to stand among what is being sorted.
    ...[
      { from: -0.5, to: SORT_BELT.from - SORT_BELT.gate + 0.5, near: -SORTER.belt.half, far: SORTER.belt.half, high: 1.45 },
      { from: -SORTER.box.out - SORTER.box.half, to: SORTER.box.out + SORTER.box.half, near: SORTER.box.front, far: SORTER.box.end, high: 1.6 },
      { from: -SORTER.sign.out - SORTER.sign.half - 0.08, to: -SORTER.sign.out + SORTER.sign.half + 0.08, near: SORTER.sign.back, far: SORTER.sign.back + 0.15, high: SORTER.sign.up + SORTER.sign.high },
      { from: -SORTER.lever.out - 0.62, to: -SORTER.lever.out + 0.62, near: -0.34, far: 0.34, high: 1.45 },
    ].map(({ from, to, near, far, high }) => block("sorter", upright(sorterSpot((from + to) / 2, 0, (near + far) / 2)), 0, 0, (to - from) / 2, (far - near) / 2, high)),
    room("workshop", WORKSHOP, workshop, workshop.rise * 0.8, 0.04),
    // The wide drum of the tower is a step with the balcony on top of it; here is only what stands on that.
    { ...drum("tower-crown", { x: TOWER.x, y: TOWER.y + tower.balcony, z: TOWER.z }, tower.crown + 0.12, 5, 0) },
    ...buildRail(),
    drum("letter-house", LETTER_HOUSE, letters.radius + 0.1, letters.top),
    block("letter-house", LETTER_HOUSE, 0, letters.radius + 0.1, TUBE.radius + 0.2, 0.3, TUBE.lip + TUBE.radius * 2),
    // The hangar is open at the front: its two sides, its back, and the bench along that.
    ...[-1, 1].map((side) => block("hangar", HANGAR, side * inside, (hangar.front + hangar.back) / 2, 0.14, (hangar.front - hangar.back) / 2 + 0.1, hangar.foot + 1.4)),
    block("hangar", HANGAR, 0, hangar.back + 0.08, hangar.half, 0.14, hangar.foot + hangar.rise),
    block("hangar", HANGAR, 0, hangar.back + 0.16 + hangar.bench / 2, hangar.half - 0.4, hangar.bench / 2, 1.04),
    // One leaf of its door at either side, and the spare hover pads inside.
    ...[-1, 1].flatMap((side) => [block("hangar", HANGAR, side * (hangar.half - 0.35), hangar.front + 0.1, 0.4, 0.1, 3.3), block("hangar", HANGAR, side * 3.75, -0.6, 0.2, 0.68, 1.3)]),
    block("wheelhouse", WHEELHOUSE, 0, 0, wheelhouse.half + 0.1, wheelhouse.half + 0.1, wheelhouse.wall + 0.8),
    block("flower-box", FLOWER_BOX, 0, 0, FLOWERS.half + 0.05, FLOWERS.deep + 0.05, 0.95),
    block("engine", ENGINE, 0, 0, 0.95, 1.1, DRUM.up + DRUM.radius),
    // The water wheel: where it is low enough to be walked into, and the canal under it.
    block("water-wheel", { ...upright(WHEEL_SITE), y: CANAL.bed }, 0, 0, 3.6, WHEEL_STAND + 0.14, WHEEL_SITE.y + 2.5 - CANAL.bed),
    drum("wind-engine", WIND_ENGINE, 1.3, 1.8),
    ...HOUSES.map((spec) => block(spec.id, spec, 0, 0, house.half, house.half, spec.height)),
    ...GARDEN_LEGS.map((leg) => drum(leg.id, leg, 0.3, GLASS.ring)),
    ...GARDEN_TUBS.map((tub) => drum(tub.id, tub, tub.radius, 0.8)),
    ...LAMPS.map((lamp) => drum(lamp.id, lamp, 0.22, MASTS.includes(lamp) ? LAMP_HIGH.mast : LAMP_HIGH.street)),
    ...POSTS.map((post) => drum(post.id, post, 0.4, 9)),
    ...HELPERS.map((helper) => drum(helper.id, helper, helper.radius, 1.05)),
    drum("copper-pot", HOME, POT.foot + 0.3, POT.high + 1),
    // The round of stone before its door.
    block("copper-pot", HOME, 0, POT.foot - 0.1, 0.9, 0.4, 2),
    // Tock, Tick and their crates, as they stand in the yard while nobody plays.
    ...(["tock", "tick"] as const).map((id) => drum(id, tileSpot(ROBOT_REST[id].col, ROBOT_REST[id].row), 0.62, 1.5)),
    ...ROBOT_REST.crates.map(({ col, row }) => block("crate", upright(tileSpot(col, row)), 0, 0, CRATE.half, CRATE.half, CRATE.high)),
    // What stands in the light's court while nobody plays there.
    drum("lantern", inCourt(COURT_REST.lantern), 0.5, 1.1),
    ...COURT_REST.mirrors.flatMap((mirror) => [drum("turntable", inCourt(mirror), TABLE.reach, TABLE.high + 0.04), block("mirror", { ...inCourt(mirror), yaw: Math.PI / 2 - mirror.angle }, 0, 0, BEAMS.mirror / 2, 0.12, 1.2)]),
    ...COURT_REST.flowers.flatMap((flower) => [drum("tub", inCourt(flower), BEAMS.flower - 0.06, 0.36), drum("flower", inCourt(flower), 0.55, BLOOM.high + 0.32)]),
    ...COURT_REST.hedges.map((hedge) => drum("hedge", inCourt(hedge), hedge.radius, 1.28)),
    block("spark-board", upright(SPARK_BOARD), 0, -0.1, SPARK_BOARD.width / 2 + 0.28, 0.17, SPARK_BOARD.foot + SPARK_BOARD.height),
    block("spark-board", upright(SWITCH_SITE), 0, -0.1, SWITCH_SITE.width / 2 + 0.28, 0.17, SPARK_BOARD.foot + SPARK_BOARD.height),
  ];
}

/** The stems of the trees, and the spare cogs, springs and barrels. */
export function buildScenerySolids(): Solid[] {
  const { trees, parts } = getScenery();
  return [
    ...trees.map((tree, i) => rooted(`tree-${i}`, tree, TREE_SIZE[tree.kind].trunk * tree.scale, TREE_SIZE[tree.kind].height * tree.scale, terrainHeight)),
    ...parts.map((thing, i) => rooted(`${thing.kind}-${i}`, thing, PARTS_SIZE[thing.kind] * (thing.kind === "cogs" ? 0.8 : 1) * thing.scale, PARTS_TOP[thing.kind] * thing.scale, terrainHeight)),
  ];
}

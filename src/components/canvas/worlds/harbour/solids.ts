/**
 * What stops Milo among the buildings and the scenery of Puffin Harbour:
 * plain drums and blocks, worked out here, away from the drawing, so that
 * tests can walk round every one of them. The crate steps, the big life-ring
 * and the decks bring their own (see Props).
 */
import { BOATYARD, BURROW, CARGO_CRANE, CHART_ROOM, CLOCK_TOWER, COTTAGES, HOME, MARKET, OFFICE, SHOP } from "@/game/world/harbour/layout";
import { CARGO_SIZE, getScenery, TREE_SIZE } from "@/game/world/harbour/scenery";
import { terrainHeight } from "@/game/world/harbour/terrain";
import { beside, block, drum, rooted, type Solid } from "../../lib/solids";
import { CATCH_TABLE, TALLY_BOARD } from "./gamePieces";
import { BEACON, SIZES } from "./landmarks";
import { CARGO_TOP } from "./models";
import { TABLE_AT, TALLY_AT } from "./quayKit";

/** How far up the mound of the burrow Milo may climb: a stack of drums, each a step up from the last. */
const MOUND_STEPS = 6;

/** Everything that stops Milo among the harbour's buildings. */
export function buildSolids(): Solid[] {
  const { clock, shop, market, office, boatyard, chart, burrow, crane, cottage, home, beacon } = SIZES;
  return [
    block("clock-tower", CLOCK_TOWER, 0, 0, clock.half, clock.half, clock.height),
    block("shop", SHOP, 0, 0, shop.half, shop.deep, shop.wall + 0.8),
    block("shop", SHOP, 0, shop.counter.out, shop.counter.half, shop.counter.halfDeep, shop.counter.top),
    // The market is open: only its posts and the table along its back are in the way.
    ...[-1, -1 / 3, 1 / 3, 1].flatMap((x) => [-1, 1].map((z) => drum("market", beside(MARKET, x * market.half, z * market.deep), market.post, market.eaves))),
    block("market", MARKET, 0, -market.deep + 0.45, market.half - 0.2, 0.48, 1.05),
    block("office", OFFICE, 0, 0, office.half, office.deep, office.wall + 0.6),
    // The boatyard's three walls, and the boat being built in the middle of it.
    ...[-1, 1].map((side) => block("boatyard", BOATYARD, side * boatyard.half, 0, 0.15, boatyard.deep, boatyard.wall)),
    block("boatyard", BOATYARD, 0, -boatyard.deep, boatyard.half, 0.15, boatyard.wall),
    block("boatyard", BOATYARD, 0, 0, 0.95, 2.1, 1.45),
    drum("chart-room", CHART_ROOM, chart.radius, chart.wall),
    ...Array.from({ length: MOUND_STEPS }, (_, i) => {
      const up = (i + 1) / MOUND_STEPS;
      return drum("burrow", BURROW, burrow.radius * Math.sqrt(1 - (up * 0.97) ** 2) + 0.02, burrow.height * up * 0.97 - 0.1);
    }),
    drum("quay-crane", CARGO_CRANE, crane.radius + 0.15, crane.height),
    ...COTTAGES.map((c) => block(c.id, c, 0, 0, cottage.half, cottage.deep, cottage.wall + 0.6)),
    block("milo's-boat-house", HOME, -0.2, 0, home.long - 0.35, home.half - 0.15, home.height),
    block("milo's-boat-house", HOME, 0, home.half * 0.94 - 0.3, 0.65, 0.5, 2),
    // Flora's board and the little table beside it.
    block("tally-board", TALLY_AT, 0, 0, TALLY_BOARD.half + 0.2, 0.12, TALLY_BOARD.high),
    block("catch-table", TABLE_AT, 0, 0, CATCH_TABLE.half, CATCH_TABLE.half * 0.85, CATCH_TABLE.top),
    drum("beacon", BEACON, beacon.radius + 0.15, beacon.height),
  ];
}

/** A post in every tree, and something round for every barrel, crate and coil of rope. The bushes are soft, to brush through. */
export function buildScenerySolids(): Solid[] {
  const { trees, cargo } = getScenery();
  return [
    ...trees.map((t, i) => rooted(`tree-${i}`, t, TREE_SIZE[t.kind].trunk * t.scale, TREE_SIZE[t.kind].height * t.scale, terrainHeight)),
    ...cargo.map((c, i) => rooted(`${c.kind}-${i}`, c, (c.kind === "crate" ? 0.62 : CARGO_SIZE[c.kind]) * c.scale, CARGO_TOP[c.kind] * c.scale, terrainHeight)),
  ];
}

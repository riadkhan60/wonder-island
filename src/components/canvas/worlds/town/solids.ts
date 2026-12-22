/**
 * What stops Milo among the landmarks of Builder's Town: plain drums and
 * blocks, one or a few for each thing that stands on the map, each inside the
 * round of ground the map keeps clear for it. They are worked out here, away
 * from the drawing, so that tests can walk round every one of them. The digger
 * is not stopped by these: its own rules know the same rounds (see townSite).
 * The truck and the sand pile of the quarry are among them, though the game
 * draws them (see DigPieces): they stand there whether it is on or not.
 * So are the pipes that lie in Wilf's yard between games (see PipePieces):
 * low enough to be walked over, a step up onto each.
 * The brick steps, the cushion and the bridges bring their own (see Props).
 * The scattered trees and the builders' things get a solid each here too; the
 * boulders are domes of their own (see the town's index).
 */
import { openings, type Side4 } from "@/game/logic/pipeTunnels";
import { TOWN_REST } from "@/game/logic/townSite";
import { CRANE, DIGGER_SHED, FOUNTAIN, HOME, HOUSES, LODGE, RAMP, ROAD_BOLLARDS, ROAD_FENCES, SAND_PILE, SCALE, TRUCK, YARD_PIPES } from "@/game/world/town/layout";
import { WORLD } from "@/game/world/town/config";
import { getScenery, TREE_SIZE } from "@/game/world/town/scenery";
import { PIPE_YARD, RAMP_RUN } from "@/game/world/town/sites";
import { terrainHeight } from "@/game/world/town/terrain";
import { bedded as beddedOn, beside, block, drum, FOOT, rooted as rootedOn, type Place, type Solid } from "../../lib/solids";
import { BOLLARD_SIZE, CABIN_SIZE, DAM_PLACE, DAM_SIZE, FENCE_SIZE, FOUNTAIN_SIZE, HOUSE_SIZE, LODGE_SIZE, SHED_SIZE } from "./landmarks";
import { BRICK_STACK_SIZE, CONE_SIZE, PALLET_HEIGHT, PALLET_SIZE, PIPE_STACK_SIZE } from "./models";
import { CRATE, heapHeight, OUTLET, PIPE_TILE, TAP, TRUCK_SIZE } from "./pieces";
import { tileSpot } from "./playKit";
import { CRANE_SIZE, RAMP_FRAME, SCALE_FRAME } from "./works";

export { FOOT, type Solid };

/** The half-built houses: the walls, built up to the height of the front all round, and the scaffolding up one side, to the top of its poles. */
function houses(): Solid[] {
  const { half, front, scaffold } = HOUSE_SIZE;
  const deck = (scaffold.outer - scaffold.inner) / 2;
  return HOUSES.flatMap((house) => [
    block(house.id, house, 0, 0, half, half, front),
    block(house.id, house, scaffold.inner + deck, 0, deck, scaffold.half, scaffold.top),
  ]);
}

/** Milo's hut, up to its ridge, and the step in front of its door; and the digger's shed, its doorway too, up to its walls' tops. */
function buildings(): Solid[] {
  const { halfLength, halfWidth, top, step } = CABIN_SIZE;
  return [
    block("hut", HOME, 0, 0, halfLength, halfWidth, top),
    block("hut", HOME, step.across, step.out, step.halfWide, step.halfDeep, step.height),
    block("digger-shed", DIGGER_SHED, 0, 0, SHED_SIZE.halfWidth, SHED_SIZE.halfDepth, SHED_SIZE.wall),
  ];
}

/** How many blocks go round the fountain's wall. */
const FOUNTAIN_BLOCKS = 12;

/**
 * Bea's lodge, up to the top of its mud; and the fountain: a ring of blocks
 * all round its wall, up to its coping, the floor under its water that Milo
 * wades on, and the column in its middle, as wide as its bowl and up to the
 * bowl's lip.
 */
function rounds(): Solid[] {
  const { rim, wall, coping, floor, bowl, lip } = FOUNTAIN_SIZE;
  const middle = rim - wall / 2;
  // Each block reaches far enough either way to meet the next all along the wall's middle.
  const halfWide = middle * Math.tan(Math.PI / FOUNTAIN_BLOCKS) + 0.01;
  return [
    drum("lodge", LODGE, LODGE_SIZE.solid, LODGE_SIZE.height),
    ...Array.from({ length: FOUNTAIN_BLOCKS }, (_, k) => block("fountain", { ...FOUNTAIN, yaw: FOUNTAIN.yaw + (k / FOUNTAIN_BLOCKS) * Math.PI * 2 }, 0, middle, halfWide, wall / 2, coping)),
    drum("fountain", FOUNTAIN, rim - wall, floor),
    drum("fountain", FOUNTAIN, bowl, lip),
  ];
}

/**
 * Bea's dam right across the stream: as long as it is, up to its top, its foot
 * down in the stream's bed, and as thick as its mud halfway between the water
 * and its top, so that Milo wading beside it keeps his knees out of its mud
 * and, up on it, never stands far out past its crest.
 */
function dam(): Solid[] {
  const { half, top, base, crest, spread } = DAM_SIZE;
  const middle = (WORLD.seaLevel + top) / 2;
  const thick = crest + ((spread - crest) * (top - middle)) / (top - base);
  return [beddedOn("dam", DAM_PLACE, half, thick, top - DAM_PLACE.y, terrainHeight)];
}

/** The still parts of the games' machines: the crane's mast, the weighbridge from pan to pan, and the two posts of the barrel ramp. */
function machines(): Solid[] {
  return [
    block("crane", CRANE, 0, 0, CRANE_SIZE.pad, CRANE_SIZE.pad, CRANE.height),
    block("weighbridge", SCALE, 0, 0, SCALE_FRAME.beamHalf + SCALE_FRAME.pan - 0.15, SCALE_FRAME.pan + 0.05, SCALE_FRAME.pivot + SCALE_FRAME.cap),
    ...[-1, 1].map((side) => drum("ramp", beside(RAMP, side * RAMP_FRAME.across, -RAMP_RUN.foot / 2), RAMP_FRAME.post, RAMP_FRAME.posts)),
  ];
}

/** Which way each side of a pipe tile is on the map: north, east, south, west. */
const SIDE_OUT: Record<Side4, readonly [x: number, z: number]> = { 0: [0, -1], 1: [1, 0], 2: [0, 1], 3: [-1, 0] };

/** How much of a pipe's width is solid: its crown, so that Milo stands on the pipe and never in the air beside it. */
const PIPE_CROWN = 0.8;

/** How far over its standpipe the tap's wheel and spindle reach. */
const TAP_HEAD = 0.12;

/**
 * The pipes that lie in Wilf's yard between games: the slabs are one floor,
 * every pipe is a ridge on it from the middle of its tile to the edge, low
 * enough for Milo to step up onto in his stride, and so is the outlet's
 * short pipe; the tap is a post to walk round. A game deals its own pipes,
 * turned its own way, over these: nobody walks there while it is played.
 */
function pipes(): Solid[] {
  const { board } = TOWN_REST.piping;
  const { half, high, pipe, reach } = PIPE_TILE;
  const crown = high + pipe;
  const narrow = pipe * PIPE_CROWN;
  const spot = { x: 0, z: 0 };
  const gap = reach - half;
  const made: Solid[] = [block("pipes", YARD_PIPES, 0, 0, (board.across * PIPE_YARD.cell) / 2 - gap, (board.down * PIPE_YARD.cell) / 2 - gap, high)];
  board.tiles.forEach((tile, cell) => {
    tileSpot(board, cell, spot);
    for (const side of openings(tile)) {
      const [dx, dz] = SIDE_OUT[side];
      const [across, out] = [spot.x - YARD_PIPES.x + (dx * reach) / 2, spot.z - YARD_PIPES.z + (dz * reach) / 2];
      made.push(block("pipes", YARD_PIPES, across, out, dx === 0 ? narrow : reach / 2, dz === 0 ? narrow : reach / 2, crown));
    }
  });
  tileSpot(board, board.to.cell, spot);
  const run = (OUTLET.bend + pipe) / 2;
  made.push(block("pipes", YARD_PIPES, spot.x + PIPE_YARD.cell / 2 + run - YARD_PIPES.x, spot.z - YARD_PIPES.z, run, narrow, crown));
  tileSpot(board, board.from.cell, spot);
  made.push(drum("pipes", { x: spot.x - PIPE_YARD.cell / 2 + TAP.stand, y: YARD_PIPES.y, z: spot.z }, TAP.wheel, TAP.high + TAP_HEAD));
  return made;
}

/**
 * The sand pile as steps to walk up: how far out the lowest is, how far in
 * each next one is, and how far under the smooth shape of the heap each
 * one's top lies, so that Milo's feet are in the sand and never over it.
 */
const HEAP_STEPS = { from: 2.2, tread: 0.2, sunk: 0.05 } as const;

/**
 * The quarry's truck and its sand pile. The truck is two blocks: its bed with
 * the boxes on it, up to their rims, and its cab, up to its roof; Milo can
 * hop up onto either. The pile is a stack of low drums, each a short step up
 * from the last, that follow the heap's slope to its top, so he walks up it.
 */
function quarry(): Solid[] {
  const { half, back, front, bed, cab, roof } = TRUCK_SIZE;
  const steps: Solid[] = [];
  for (let out = HEAP_STEPS.from; out > HEAP_STEPS.tread / 2; out -= HEAP_STEPS.tread) steps.push(drum("sand-pile", SAND_PILE, out, heapHeight(out) - HEAP_STEPS.sunk));
  return [
    block("truck", TRUCK, 0, (back + cab) / 2, half, (cab - back) / 2, bed + CRATE.high),
    block("truck", TRUCK, 0, (cab + front) / 2, half, (front - cab) / 2, roof),
    ...steps,
  ];
}

/** How far a fence's solid reaches out past its end posts, and either side of its line. */
const FENCE_END = 0.07;
const FENCE_SIDE = 0.12;

/** The new road: a long block down each fence, from end post to end post, and a post at every bollard. */
function road(): Solid[] {
  return [
    ...ROAD_FENCES.map((run, i) => {
      const length = Math.hypot(run.bx - run.ax, run.bz - run.az);
      const x = (run.ax + run.bx) / 2;
      const z = (run.az + run.bz) / 2;
      const middle: Place = { x, y: terrainHeight(x, z), z, yaw: Math.atan2(run.bx - run.ax, run.bz - run.az) };
      return block(`fence-${i}`, middle, 0, 0, FENCE_SIDE, length / 2 + FENCE_END, FENCE_SIZE.height);
    }),
    ...ROAD_BOLLARDS.map((bollard, i) => drum(`bollard-${i}`, { ...bollard, y: terrainHeight(bollard.x, bollard.z) }, bollard.radius, BOLLARD_SIZE.height)),
  ];
}

/** Everything that stops Milo among the town's landmarks. */
export function buildSolids(): Solid[] {
  return [...houses(), ...buildings(), ...rounds(), ...dam(), ...machines(), ...pipes(), ...quarry(), ...road()];
}

/** A post on the town's sloping ground: its foot goes down past the lowest ground anywhere round it. */
const rooted = (of: string, at: { x: number; y: number; z: number }, radius: number, height: number) => rootedOn(of, at, radius, height, terrainHeight);

/** A block lying on the town's sloping ground, turned the way its thing lies: its foot goes down past the lowest ground under it. */
const bedded = (of: string, thing: Place, halfWide: number, halfDeep: number, height: number) => beddedOn(of, thing, halfWide, halfDeep, height, terrainHeight);

/**
 * A post in every tree, as thick as its trunk and as tall as it is drawn, one
 * in every cone, and a block for every stack of pallets, bricks or pipes, as
 * big as it is drawn and turned the way it lies. The bushes are soft, to
 * brush through.
 */
export function buildScenerySolids(): Solid[] {
  const { trees, cones, pallets, bricks, pipes } = getScenery();
  return [
    ...trees.map((tree, i) => rooted(`tree-${i}`, tree, TREE_SIZE[tree.kind].trunk * tree.scale, TREE_SIZE[tree.kind].height * tree.scale)),
    ...cones.map((cone, i) => rooted(`cone-${i}`, cone, CONE_SIZE.half * cone.scale, CONE_SIZE.height * cone.scale)),
    ...pallets.map((pallet, i) => bedded(`pallet-${i}`, pallet, PALLET_SIZE.long * pallet.scale, PALLET_SIZE.wide * pallet.scale, pallet.layers * PALLET_HEIGHT * pallet.scale)),
    ...bricks.map((stack, i) => bedded(`bricks-${i}`, stack, BRICK_STACK_SIZE.half * stack.scale, BRICK_STACK_SIZE.half * stack.scale, BRICK_STACK_SIZE.high * stack.scale)),
    ...pipes.map((stack, i) => bedded(`pipes-${i}`, stack, PIPE_STACK_SIZE.long * stack.scale, PIPE_STACK_SIZE.wide * stack.scale, PIPE_STACK_SIZE.high * stack.scale)),
  ];
}

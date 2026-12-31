import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BRIDGING } from "@/game/logic/bridgeBuilder";
import { STACKING, type BlockColour, type BlockShape } from "@/game/logic/craneStack";
import { DIGGING } from "@/game/logic/diggerDig";
import { KART } from "@/game/logic/kart";
import { openings, type PipeKind, type Side4 } from "@/game/logic/pipeTunnels";
import { rollDistance, ROLLING } from "@/game/logic/rampRoll";
import { TOWN_DIG } from "@/game/logic/townSite";
import { WEIGHING } from "@/game/logic/weighbridge";
import { CRANE, RAMP, ROAD_FENCES, SAND_PILE, TRUCK } from "@/game/world/town/layout";
import { CRANE_PLOT, NEW_ROAD, PIPE_YARD, RAMP_RUN } from "@/game/world/town/sites";
import { bounds, corners, facesOf, frontAt, out, paintedBetween, paintedIn, reach, reads, ready, rightOf, triangles, undersideAt, UP } from "@/test/models";
import { topAt } from "../../lib/geometry";
import { armPose, buildDigger, CAB, DIGGER_SHOT, DIGGER_TIP, placeArm, SCOOP, SIDE_ON } from "./digger";
import { FOUNTAIN_SIZE, SHED_SIZE } from "./landmarks";
import { BLOCKS, BRICKS, DITCHES, LORRY, MACHINE, PIPEWORK, PLAN, PLANKS, ROD, ROLL, SANDS, SIGNS, WEIGH } from "./palette";
import {
  BARREL,
  BLOCK_SIZE,
  buildBarrel,
  buildBlock,
  buildBucketSand,
  buildCable,
  buildCart,
  buildDitch,
  buildHook,
  buildJib,
  buildNotchGauge,
  buildOutlet,
  buildPanBlocks,
  buildPanBricks,
  buildPanTruck,
  buildPipeCursor,
  buildPipeTile,
  buildPipeWater,
  buildPlanBoard,
  buildPlanPicture,
  buildPlank,
  buildRampBoard,
  buildRollMarks,
  buildRuler,
  buildSack,
  buildSandPile,
  buildScaleBeam,
  buildScalePan,
  buildSpray,
  buildStopMark,
  buildTap,
  buildTrolley,
  buildTruck,
  buildTruckBoard,
  buildTruckBricks,
  buildTruckLoad,
  CART,
  CRATE,
  DITCH,
  FLAT,
  GAUGE,
  GAUGE_NUMBER,
  heapHeight,
  HOOK,
  JIB,
  PAN_TRUCK,
  PIECE_BUDGET,
  PIPE_TILE,
  PLAN_BOARD,
  PLANK,
  PLANK_NUMBER,
  planSpot,
  panSpot,
  RAMP_BOARD,
  rampTilt,
  ROLL_MARKS,
  ROLL_NUMBER,
  RULER,
  SAND_HEAP,
  stackHeight,
  STOP_MARK,
  TROLLEY,
  TRUCK_BOARD,
  TRUCK_NUMBER,
  TRUCK_SIZE,
  truckBoxSpot,
  truckBrickSpot,
  WEIGHTS,
} from "./pieces";
import { PAINT_LIFT, ROAD_LIFT } from "./roads";
import { CRANE_CAB, RAMP_FRAME, SCALE_FRAME, TRENCH } from "./works";

/** The right hand of someone who reads a face that looks out along +z, and of someone who reads one that looks out along -z. */
const READING_PLUS_Z = rightOf(new THREE.Vector3(0, 0, 1));
const READING_MINUS_Z = rightOf(new THREE.Vector3(0, 0, -1));

const SHAPES: readonly BlockShape[] = ["cube", "brick", "drum", "arch", "roof"];
const COLOURS: readonly BlockColour[] = ["red", "yellow", "blue", "green", "orange"];
const KINDS: readonly PipeKind[] = ["straight", "corner", "tee", "blank"];
/** Every number of boxes a truck can come with. */
const BOXES = [...new Set(DIGGING.rounds.flatMap((round) => ("fill" in round ? [round.fill] : Array.from({ length: round.need[1] - round.need[0] + 1 }, (_, i) => round.need[0] + i))))];

/** Whether a number's ink lies inside its board with at least `margin` all round. */
function fits(board: THREE.Box3, ink: THREE.Box3, margin: number): boolean {
  return ink.min.x >= board.min.x + margin && ink.max.x <= board.max.x - margin && ink.min.y >= board.min.y + margin && ink.max.y <= board.max.y - margin;
}

/** The corners of a model moved and turned as its mesh is in the scene. */
function placed(geometry: THREE.BufferGeometry, place: { p?: [number, number, number]; r?: [number, number, number] }): THREE.BufferGeometry {
  const moved = geometry.clone();
  const [rx, ry, rz] = place.r ?? [0, 0, 0];
  moved.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  const [x, y, z] = place.p ?? [0, 0, 0];
  return moved.translate(x, y, z);
}

/** The top of several models over a point, whichever is highest there. Null where there is nothing of any. */
function topOf(models: readonly THREE.BufferGeometry[], x: number, z: number): number | null {
  let top: number | null = null;
  for (const model of models) {
    const here = topAt(model, x, z);
    if (here !== null && (top === null || here > top)) top = here;
  }
  return top;
}

// ---------------------------------------------------------------------------
// Digger Dig
// ---------------------------------------------------------------------------

const digger = buildDigger();

/** The digger's arm and bucket in a pose, where they are on the digger: ahead of its middle along +z. */
function reaching(bucket: "scooping" | "tipping", busy: number): THREE.BufferGeometry[] {
  const armAt = new THREE.Matrix4();
  const bucketAt = new THREE.Matrix4();
  placeArm(armPose(bucket, busy), armAt, bucketAt);
  return [digger.arm.clone().applyMatrix4(armAt), digger.bucket.clone().applyMatrix4(bucketAt)];
}

/** How finely the arm's swing is looked at: in steps ahead of the digger, across its arm, and through the time it takes. */
const SWEEP = { step: 0.02, across: [-0.18, -0.12, -0.06, 0, 0.06, 0.12, 0.18], poses: 32, far: 2.4 };

/**
 * The lowest the digger's arm and bucket come while they tip, by how far
 * ahead of the digger's middle: nothing lower than this is ever touched.
 * Beyond the farthest they reach there is no limit.
 */
function tippingFloor(): { under: (ahead: number) => number; far: number } {
  const lows = new Map<number, number>();
  let far = 0;
  for (let i = 0; i <= SWEEP.poses; i++) {
    for (const piece of reaching("tipping", (DIGGING.tipTime * i) / SWEEP.poses)) {
      far = Math.max(far, bounds(corners(piece)).max.z);
      // Upside down, the underside of a piece is its top.
      const flipped = piece.clone().scale(1, -1, 1);
      for (let k = Math.floor(KART.radius / SWEEP.step) - 1; k * SWEEP.step <= SWEEP.far; k++) {
        for (const across of SWEEP.across) {
          const top = topAt(flipped, across, k * SWEEP.step);
          if (top !== null) lows.set(k, Math.min(lows.get(k) ?? Infinity, -top));
        }
      }
    }
  }
  const under = (ahead: number) => {
    const k = Math.round(ahead / SWEEP.step);
    return Math.min(lows.get(k - 1) ?? Infinity, lows.get(k) ?? Infinity, lows.get(k + 1) ?? Infinity);
  };
  return { under, far };
}

describe("the sand pile", () => {
  const pile = buildSandPile();

  it("says how high its smooth shape is at any distance from its middle, and nothing beyond its foot", () => {
    for (const [out, high] of SAND_HEAP) expect(heapHeight(out), `${out} out`).toBeCloseTo(high, 9);
    // Between two points of the shape, a straight slope.
    for (let i = 1; i < SAND_HEAP.length; i++) {
      const [far, low] = SAND_HEAP[i - 1];
      const [near, high] = SAND_HEAP[i];
      expect(heapHeight((far + near) / 2), `between ${near} and ${far} out`).toBeCloseTo((low + high) / 2, 9);
      expect(heapHeight(near + (far - near) / 4), `a quarter of the way from ${near} to ${far} out`).toBeCloseTo(high + (low - high) / 4, 9);
    }
    expect(heapHeight(SAND_HEAP[0][0] + 0.01)).toBe(0);
    expect(heapHeight(10)).toBe(0);
  });

  it("is one heap of pale sand on the ground, paler at its top, inside its round", () => {
    ready(pile);
    expect(paintedBetween(pile, SANDS.shade, SANDS.light)).toHaveLength(corners(pile).length);
    expect(reach(corners(pile))).toBeLessThanOrEqual(SAND_PILE.radius);
    expect(reach(corners(pile))).toBeGreaterThan(SAND_PILE.radius - 0.1);
    const box = bounds(corners(pile));
    // Its foot is under the ground all round, so no gap shows, and it stands about as high as the digger's seat.
    expect(box.min.y).toBeLessThan(-0.05);
    expect(box.max.y).toBeGreaterThan(1);
    expect(box.max.y).toBeLessThan(1.6);
    expect(topAt(pile, 0, 0)).toBeCloseTo(box.max.y, 1);
    const top = corners(pile).filter((p) => p.y > box.max.y - 0.01);
    const foot = corners(pile).filter((p) => p.y < box.min.y + 0.01);
    expect(paintedIn(pile, SANDS.light).some((p) => top.some((q) => q.equals(p)))).toBe(true);
    expect(paintedIn(pile, SANDS.shade).some((p) => foot.some((q) => q.equals(p)))).toBe(true);
  });

  it("is a heap and not a cone: lumpy, and never steeper than sand lies", () => {
    const heights = Array.from({ length: 12 }, (_, i) => topAt(pile, Math.sin((i * Math.PI) / 6) * 1.2, Math.cos((i * Math.PI) / 6) * 1.2)!);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.04);
    for (let i = 0; i < 12; i++) {
      const [sin, cos] = [Math.sin((i * Math.PI) / 6), Math.cos((i * Math.PI) / 6)];
      for (let r = 0.2; r < 2.2; r += 0.2) {
        const here = topAt(pile, sin * r, cos * r)!;
        const beyond = topAt(pile, sin * (r + 0.2), cos * (r + 0.2))!;
        // It falls away from its middle all the way out, at no more than about forty degrees.
        expect(here - beyond, `${i} ${r.toFixed(1)}`).toBeGreaterThan(-0.03);
        expect(here - beyond, `${i} ${r.toFixed(1)}`).toBeLessThan(0.2 * 0.9);
      }
    }
  });

  it("has sand under the bucket wherever the digger may scoop from", () => {
    // Where the bucket comes lowest as it scoops, ahead of the digger's middle.
    let lowest = Infinity;
    let ahead = 0;
    for (let i = 0; i <= SWEEP.poses; i++) {
      for (const p of corners(reaching("scooping", (DIGGING.scoopTime * i) / SWEEP.poses)[1])) {
        if (p.y < lowest) [lowest, ahead] = [p.y, p.z];
      }
    }
    expect(lowest).toBeLessThan(0);
    // The digger scoops from anywhere between touching the pile's round and the farthest its arm reaches.
    const nearest = SAND_PILE.radius + KART.radius;
    expect(TOWN_DIG.pile.reach).toBeGreaterThan(nearest);
    for (let from = nearest; from <= TOWN_DIG.pile.reach + 1e-9; from += 0.1) {
      for (let i = 0; i < 24; i++) {
        const angle = (i * Math.PI) / 12;
        const r = from - ahead;
        expect(topAt(pile, Math.sin(angle) * r, Math.cos(angle) * r), `${from.toFixed(1)} ${i}`).toBeGreaterThan(0.04);
      }
    }
  });
});

describe("the truck", () => {
  it("builds a truck's boxes in rows of five", () => {
    for (const boxes of BOXES) {
      const truck = buildTruck(boxes);
      const timber = paintedIn(truck, LORRY.crate, LORRY.rim);
      const spots = Array.from({ length: boxes }, (_, i) => truckBoxSpot(boxes, i));
      let counted = 0;
      spots.forEach(([x, y, z], i) => {
        const mine = timber.filter((p) => Math.abs(p.x - x) < CRATE.wide / 2 + 1e-4 && Math.abs(p.z - z) < CRATE.long / 2 + 1e-4);
        counted += mine.length;
        const box = bounds(mine);
        // Each box stands on the bed with its middle on its spot, as wide, as long and as high as a box is.
        expect(y, `${boxes} ${i}`).toBeCloseTo(TRUCK_SIZE.bed, 6);
        expect(box.min.x, `${boxes} ${i}`).toBeCloseTo(x - CRATE.wide / 2, 5);
        expect(box.max.x, `${boxes} ${i}`).toBeCloseTo(x + CRATE.wide / 2, 5);
        expect(box.min.z, `${boxes} ${i}`).toBeCloseTo(z - CRATE.long / 2, 5);
        expect(box.max.z, `${boxes} ${i}`).toBeCloseTo(z + CRATE.long / 2, 5);
        expect(box.min.y, `${boxes} ${i}`).toBeCloseTo(TRUCK_SIZE.bed, 5);
        expect(box.max.y, `${boxes} ${i}`).toBeCloseTo(TRUCK_SIZE.bed + CRATE.high, 5);
      });
      // There is no box but those.
      expect(counted, String(boxes)).toBe(timber.length);
      // Five to a row, from the cab back; a second row begins beside the first, box for box.
      spots.forEach(([x, , z], i) => {
        const [firstX, , firstZ] = spots[i < 5 ? 0 : 5];
        expect(x, `${boxes} ${i}`).toBeCloseTo(firstX, 6);
        expect(z, `${boxes} ${i}`).toBeCloseTo(firstZ - (i % 5) * CRATE.pitch, 6);
        if (i >= 5) expect(z, `${boxes} ${i}`).toBeCloseTo(spots[i - 5][2], 6);
      });
      if (boxes <= 5) expect(spots[0][0]).toBe(0);
      else expect(spots[5][0] - spots[0][0]).toBeCloseTo(CRATE.rows, 6);
      // Two rows lie either side of the truck's middle line, and no box touches the next.
      if (boxes > 5) expect(spots[0][0] + spots[5][0]).toBeCloseTo(0, 6);
      expect(CRATE.pitch).toBeGreaterThan(CRATE.long + 0.04);
      expect(CRATE.rows).toBeGreaterThan(CRATE.wide + 0.04);
    }
  });

  it("makes each box open on top, to be looked into and filled", () => {
    const truck = buildTruck(6);
    for (let i = 0; i < 6; i++) {
      const [x, y, z] = truckBoxSpot(6, i);
      // Down in the middle of a box is its floor; round it, its walls stand to its rim.
      expect(topAt(truck, x, z)).toBeCloseTo(y + CRATE.wall, 5);
      expect(topAt(truck, x + CRATE.wide / 2 - CRATE.wall / 2, z)).toBeCloseTo(y + CRATE.high, 5);
      expect(topAt(truck, x, z - CRATE.long / 2 + CRATE.wall / 2)).toBeCloseTo(y + CRATE.high, 5);
    }
    const rims = facesOf(truck).filter((face) => face.is(LORRY.rim));
    expect(rims.length).toBeGreaterThan(0);
    for (const face of rims) expect(face.looks.y).toBeGreaterThan(0.99);
    // The walls are seen from outside and from inside.
    const [x, , z] = truckBoxSpot(6, 0);
    const walls = facesOf(truck).filter((face) => face.is(LORRY.crate) && Math.abs(face.looks.x) > 0.99 && Math.abs(face.middle.z - z) < CRATE.long / 2);
    expect(walls.some((face) => Math.sign(face.looks.x) === Math.sign(face.middle.x - x))).toBe(true);
    expect(walls.some((face) => Math.sign(face.looks.x) === -Math.sign(face.middle.x - x))).toBe(true);
  });

  it("is a blue flatbed standing on its wheels inside its round, its cab to the front", () => {
    for (const boxes of BOXES) {
      const truck = buildTruck(boxes);
      ready(truck);
      const all = corners(truck);
      const box = bounds(all);
      expect(reach(all)).toBeLessThanOrEqual(TRUCK.radius - 0.1);
      expect(box.min.y).toBeCloseTo(0, 3);
      expect(box.min.z).toBeCloseTo(TRUCK_SIZE.back, 5);
      expect(box.max.z).toBeCloseTo(TRUCK_SIZE.front, 5);
      expect(box.max.x).toBeCloseTo(TRUCK_SIZE.half, 5);
      expect(box.min.x).toBeCloseTo(-TRUCK_SIZE.half, 5);
      // Four dark tyres at least, touching the ground either side.
      const tyres = paintedIn(truck, LORRY.tyre);
      for (const side of [-1, 1]) {
        const mine = tyres.filter((p) => p.x * side > 0);
        expect(bounds(mine).min.y).toBeCloseTo(0, 3);
        expect(bounds(mine).max.z - bounds(mine).min.z).toBeGreaterThan(1.8);
      }
      // The cab is the highest of it, at the front, with glass to see out of; the bed behind it is flat and grey.
      const glass = paintedIn(truck, LORRY.glass);
      expect(glass.length).toBeGreaterThan(0);
      expect(bounds(glass).min.z).toBeGreaterThan(TRUCK_SIZE.cab);
      expect(box.max.y).toBeCloseTo(TRUCK_SIZE.roof, 5);
      for (const p of all.filter((q) => q.y > TRUCK_SIZE.bed + CRATE.high + 0.001)) expect(p.z).toBeGreaterThan(TRUCK_SIZE.cab);
      const bed = bounds(paintedIn(truck, LORRY.bed));
      expect(bed.max.y).toBeCloseTo(TRUCK_SIZE.bed, 5);
      expect(bed.max.z).toBeLessThanOrEqual(TRUCK_SIZE.cab);
      expect(bed.min.z).toBeCloseTo(TRUCK_SIZE.back, 5);
      // Every box stands on the bed, behind the cab.
      for (let i = 0; i < boxes; i++) {
        const [x, , z] = truckBoxSpot(boxes, i);
        expect(Math.abs(x) + CRATE.wide / 2).toBeLessThan(bed.max.x);
        expect(z + CRATE.long / 2).toBeLessThan(bed.max.z);
        expect(z - CRATE.long / 2).toBeGreaterThan(bed.min.z);
      }
      // Blue is most of what is not boxes or wheels.
      expect(paintedIn(truck, LORRY.body, LORRY.shade).length).toBeGreaterThan(30);
      expect(paintedIn(truck, LORRY.lamp).length).toBeGreaterThan(0);
      expect(bounds(paintedIn(truck, LORRY.lamp)).min.z).toBeGreaterThan(TRUCK_SIZE.front - 0.1);
    }
  });

  it("heaps sand in the boxes that are full, and in no others", () => {
    for (const boxes of BOXES) {
      for (let load = 1; load <= boxes; load++) {
        const sand = buildTruckLoad(boxes, load);
        ready(sand);
        expect(paintedBetween(sand, SANDS.shade, SANDS.light)).toHaveLength(corners(sand).length);
        let counted = 0;
        for (let i = 0; i < boxes; i++) {
          const [x, y, z] = truckBoxSpot(boxes, i);
          const inside = corners(sand).filter((p) => Math.abs(p.x - x) < CRATE.wide / 2 - CRATE.wall + 1e-4 && Math.abs(p.z - z) < CRATE.long / 2 - CRATE.wall + 1e-4);
          counted += inside.length;
          if (i >= load) {
            expect(inside, `${boxes} ${load} ${i}`).toHaveLength(0);
            continue;
          }
          // Heaped a little over the rim in the middle, and down inside the box at its sides.
          const top = topAt(sand, x, z)!;
          expect(top, `${boxes} ${load} ${i}`).toBeGreaterThan(y + CRATE.high + 0.03);
          expect(top, `${boxes} ${load} ${i}`).toBeLessThan(y + CRATE.high + 0.12);
          expect(bounds(inside).min.y, `${boxes} ${load} ${i}`).toBeLessThan(y + CRATE.high - 0.02);
          expect(bounds(inside).min.y, `${boxes} ${load} ${i}`).toBeGreaterThan(y + CRATE.wall);
        }
        // Every grain is inside a box.
        expect(counted, `${boxes} ${load}`).toBe(corners(sand).length);
      }
    }
  });

  it("stays clear of the digger's arm and bucket as they tip, from any side and as near as the digger can come", () => {
    const floor = tippingFloor();
    // The digger's middle comes no nearer than its own round against the truck's.
    const nearest = TRUCK.radius + KART.radius;
    expect(TOWN_DIG.truck.reach).toBeGreaterThan(nearest);
    const full = [buildTruck(10), buildTruckLoad(10, 10)];
    // Nothing of a full truck is as high as the bucket ever comes over it...
    for (const model of full) expect(bounds(corners(model)).max.y).toBeLessThan(DIGGER_TIP.clear - 0.03);
    // ...nor in the way of the arm, which reaches in lower nearer the digger.
    const tops: [number, number, number][] = [];
    for (let x = -TRUCK_SIZE.half; x <= TRUCK_SIZE.half + 1e-9; x += 0.05) {
      for (let z = TRUCK_SIZE.back; z <= TRUCK_SIZE.front + 1e-9; z += 0.05) {
        const top = topOf(full, x, z);
        if (top !== null) tops.push([x, z, top]);
      }
    }
    expect(tops.length).toBeGreaterThan(1500);
    let closest = Infinity;
    for (const from of [nearest, (nearest + TOWN_DIG.truck.reach) / 2, TOWN_DIG.truck.reach]) {
      for (let i = 0; i < 72; i++) {
        const [sin, cos] = [Math.sin((i * Math.PI) / 36), Math.cos((i * Math.PI) / 36)];
        for (const [x, z, top] of tops) {
          // The digger stands `from` away that way, its arm swung round to point at the truck's middle.
          if (Math.abs(x * cos - z * sin) > 0.2) continue;
          closest = Math.min(closest, floor.under(from - (x * sin + z * cos)) - top);
        }
      }
    }
    expect(closest).toBeGreaterThan(0.03);
    expect(closest).toBeLessThan(0.6);
  });

  it("carries its number on a board above the load, read from both sides, where the bucket never swings", () => {
    const floor = tippingFloor();
    for (const text of ["1", "6", "10"]) {
      const board = buildTruckBoard(text);
      ready(board);
      const panel = bounds(paintedIn(board, SIGNS.board));
      const ink = paintedIn(board, SIGNS.ink);
      expect(reads(ink.filter((p) => p.z > 0), READING_PLUS_Z, UP, text, TRUCK_NUMBER), text).toBe(true);
      expect(reads(ink.filter((p) => p.z < 0), READING_MINUS_Z, UP, text, TRUCK_NUMBER), text).toBe(true);
      expect(fits(panel, bounds(ink), 0.03), text).toBe(true);
      expect(bounds(ink).max.z - panel.max.z, text).toBeGreaterThan(0.002);
      expect(panel.min.z - bounds(ink).min.z, text).toBeGreaterThan(0.002);
      expect(paintedIn(board, SIGNS.rim).length).toBeGreaterThan(0);
      // Its mast stands on the bed, and the board's rim is clear of the heaped sand.
      const mast = bounds(paintedIn(board, SIGNS.mast));
      expect(mast.min.y).toBeCloseTo(0, 5);
      expect(bounds(paintedIn(board, SIGNS.rim)).min.y + TRUCK_SIZE.bed).toBeGreaterThan(TRUCK_SIZE.bed + CRATE.high + 0.12 + 0.05);
      expect(panel.max.y - panel.min.y).toBeCloseTo(TRUCK_BOARD.height, 5);
      expect(panel.max.x - panel.min.x).toBeCloseTo(TRUCK_BOARD.width, 5);
      // Turned any way round its mast, it is nearer the truck's middle than the bucket ever comes.
      const turning = Math.hypot(TRUCK_BOARD.x, TRUCK_BOARD.z) + reach(corners(board));
      expect(turning + 0.1).toBeLessThan(TRUCK.radius + KART.radius - floor.far);
    }
    expect(TRUCK_NUMBER.size).toBeGreaterThanOrEqual(0.45);
    // The mast goes down between the boxes, whichever truck it is, touching none.
    for (const boxes of BOXES) {
      for (let i = 0; i < boxes; i++) {
        const [x, , z] = truckBoxSpot(boxes, i);
        const apart = Math.max(Math.abs(TRUCK_BOARD.x - x) - CRATE.wide / 2, Math.abs(TRUCK_BOARD.z - z) - CRATE.long / 2);
        expect(apart, `${boxes} ${i}`).toBeGreaterThan(TRUCK_BOARD.mast + 0.004);
      }
    }
  });

  it("shows the sand in the digger's bucket, filling its mouth between its plates", () => {
    const sand = buildBucketSand();
    ready(sand);
    expect(paintedBetween(sand, SANDS.shade, SANDS.light)).toHaveLength(corners(sand).length);
    // Drawn as the bucket is, from its side: along from its pin, the way its mouth opens, and across.
    const drawn = corners(sand.clone().applyMatrix4(SIDE_ON.clone().invert()));
    const [cu, cv] = SCOOP.centre;
    const lip = (angle: number) => new THREE.Vector2(cu + Math.cos(angle) * SCOOP.inner, cv + Math.sin(angle) * SCOOP.inner);
    const [from, to] = [lip(SCOOP.from), lip(SCOOP.to)];
    const along = to.clone().sub(from).normalize();
    const outward = new THREE.Vector2(-along.y, along.x).multiplyScalar(Math.sign(new THREE.Vector2(-along.y, along.x).dot(from.clone().sub(new THREE.Vector2(cu, cv)))));
    const inner = SCOOP.half - (3 * SCOOP.side) / 4;
    let bulge = 0;
    for (const p of drawn) {
      const here = new THREE.Vector2(p.x, p.y);
      const beyond = here.clone().sub(from).dot(outward);
      bulge = Math.max(bulge, beyond);
      // Inside the bucket's back, or heaped out of its mouth between its two edges; and between its side plates.
      if (beyond <= 0) expect(here.distanceTo(new THREE.Vector2(cu, cv))).toBeLessThan(SCOOP.inner);
      else {
        expect(here.clone().sub(from).dot(along)).toBeGreaterThan(-0.001);
        expect(here.clone().sub(to).dot(along)).toBeLessThan(0.001);
      }
      expect(Math.abs(p.z)).toBeLessThan(inner);
    }
    expect(bulge).toBeGreaterThan(0.1);
    expect(bulge).toBeLessThan(0.2);
    // It covers the mouth: nearly from edge to edge, and nearly from plate to plate.
    const reachAlong = drawn.map((p) => new THREE.Vector2(p.x, p.y).sub(from).dot(along));
    expect(Math.max(...reachAlong) - Math.min(...reachAlong)).toBeGreaterThan(from.distanceTo(to) * 0.85);
    expect(bounds(drawn).max.z - bounds(drawn).min.z).toBeGreaterThan(2 * inner * 0.85);
  });

  it("carries a full bucket up over the cab's roof, wide and heaped, where its sand shows from behind the digger", () => {
    const digger = buildDigger();
    const armAt = new THREE.Matrix4();
    const bucketAt = new THREE.Matrix4();
    placeArm(armPose("full", 0), armAt, bucketAt);
    const sand = corners(buildBucketSand().applyMatrix4(bucketAt));
    const bucket = corners(digger.bucket.clone().applyMatrix4(bucketAt));
    // The front edge of the roof's top, which the camera behind and above the digger looks over.
    const roof = corners(digger.body).filter((corner) => corner.y > CAB.roof + 0.001 && corner.z > CAB.posts.front - 0.1);
    const edge = { y: Math.max(...roof.map((corner) => corner.y)), z: Math.max(...roof.map((corner) => corner.z)) };
    const camera = { y: DIGGER_SHOT.up, z: -DIGGER_SHOT.back };
    /** How far a point ahead of the roof's edge is above the line of sight that just clears that edge. */
    const over = (point: THREE.Vector3) => point.y - (camera.y + ((edge.y - camera.y) * (point.z - camera.z)) / (edge.z - camera.z));
    // All of the sand shows, clear of the roof, and most of the bucket under it.
    for (const corner of sand) {
      expect(corner.z).toBeGreaterThan(edge.z);
      expect(over(corner)).toBeGreaterThan(0.1);
    }
    const shown = bucket.filter((corner) => corner.z > edge.z && over(corner) > 0).length;
    expect(shown / bucket.length).toBeGreaterThan(0.6);
    // To be made out from a digger's length away on a small screen, the bucket is half a metre wide and the sand
    // stands well up out of its mouth.
    expect(2 * SCOOP.half).toBeGreaterThanOrEqual(0.5);
    expect(Math.max(...sand.map((corner) => corner.y)) - Math.max(...bucket.map((corner) => corner.y))).toBeGreaterThan(0.08);
    // Folded up, full or empty, it still goes under the lintel of its shed's doorway.
    for (const state of ["full", "empty"] as const) {
      placeArm(armPose(state, 0), armAt, bucketAt);
      const top = Math.max(...corners(digger.bucket.clone().applyMatrix4(bucketAt)).map((corner) => corner.y));
      expect(top, state).toBeLessThan(SHED_SIZE.door.height);
    }
  });
});

// ---------------------------------------------------------------------------
// Crane Stack
// ---------------------------------------------------------------------------

/** The most stops the hook ever has: a spot in the yard for every block of a picture and every spare, and a stop for every tower. */
const MOST_STOPS = Math.max(...STACKING.rounds.map((round) => round.heights.reduce((sum, height) => sum + height, 0) + round.spare + round.heights.length));
/** How far from the crane's mast each stop of the hook is, along the ground. */
const STOPS_OUT = Array.from({ length: MOST_STOPS }, (_, k) => Math.hypot(CRANE_PLOT.line.x + k * CRANE_PLOT.line.step - CRANE_PLOT.mast.x, CRANE_PLOT.line.z - CRANE_PLOT.mast.z));

describe("the crane's jib, trolley, cable and hook", () => {
  const jib = buildJib();

  it("reaches out along +z from the cab over every stop of the hook, with a clear rail under it for the trolley", () => {
    ready(jib);
    expect(MOST_STOPS).toBe(12);
    expect(Math.min(...STOPS_OUT)).toBeGreaterThan(JIB.near + 0.3);
    expect(Math.max(...STOPS_OUT)).toBeLessThan(JIB.far - 0.3);
    const box = bounds(corners(jib));
    expect(box.max.z).toBeCloseTo(JIB.tip, 1);
    expect(JIB.tip).toBeGreaterThan(JIB.far);
    // Two chords run the whole way, one either side, and nothing hangs below them where the trolley runs.
    for (let z = JIB.near; z <= JIB.far; z += 0.25) {
      for (const side of [-1, 1]) expect(undersideAt(jib, side * JIB.half, z), z.toFixed(2)).toBeCloseTo(JIB.rail - JIB.chord, 2);
    }
    for (const p of corners(jib).filter((q) => q.z > JIB.near - 0.2 && q.z < JIB.far + 0.2)) expect(p.y).toBeGreaterThan(JIB.rail - JIB.chord - 0.01);
    // It is a lattice the sky shows through, as the mast is: open between its chords, and taller than it is wide.
    const middle = (JIB.near + JIB.far) / 2;
    const open = [0.11, 0.31, 0.51, 0.71, 0.91].filter((on) => (undersideAt(jib, 0, middle + on) ?? 0) > JIB.rail + JIB.deep - 0.1);
    expect(open.length).toBeGreaterThanOrEqual(3);
    expect(JIB.deep).toBeGreaterThan(2 * JIB.half - 0.1);
    expect(paintedIn(jib, MACHINE.steel).length).toBeGreaterThan(corners(jib).length / 4);
    expect(paintedIn(jib, MACHINE.steel, MACHINE.shade, MACHINE.weight)).toHaveLength(corners(jib).length);
  });

  it("hangs from the point over the cab, and passes the cab's box without touching it", () => {
    // Ties run up to the point the cab's struts meet at.
    const apex = new THREE.Vector3(0, CRANE_CAB.apex, 0);
    expect(corners(jib).some((p) => p.distanceTo(apex) < 0.08)).toBe(true);
    const tied = corners(jib).filter((p) => p.y > JIB.rail + JIB.deep + 0.2);
    expect(bounds(tied).max.y).toBeLessThanOrEqual(CRANE_CAB.apex + 0.05);
    // The highest of it is that point, which the cab already has: the jib adds no height to the crane.
    expect(bounds(corners(jib)).max.y).toBeLessThanOrEqual(CRANE_CAB.apex + 0.05);
    const cab = CRANE_CAB.box;
    const inCab = (p: THREE.Vector3) =>
      Math.abs(p.x - cab.x) < cab.wide / 2 + 0.03 && p.y < CRANE_CAB.ring + cab.high + 0.03 && Math.abs(p.z - cab.z) < cab.deep / 2 + 0.03;
    expect(corners(jib).filter(inCab)).toHaveLength(0);
    // It stands on the turning ring, not in it.
    expect(bounds(corners(jib)).min.y).toBeGreaterThanOrEqual(CRANE_CAB.ring - 0.001);
  });

  it("carries a dark counterweight out behind the mast, far shorter than the jib", () => {
    const weight = paintedIn(jib, MACHINE.weight);
    expect(weight.length).toBeGreaterThan(0);
    expect(bounds(weight).max.z).toBeLessThan(-JIB.back / 2);
    expect(bounds(corners(jib)).min.z).toBeCloseTo(-JIB.back, 1);
    expect(JIB.back).toBeLessThan(JIB.tip / 3);
    expect(JIB.back).toBeGreaterThan(3);
  });

  it("hangs the trolley under the rail, the cable under the trolley and the hook on the cable", () => {
    const trolley = buildTrolley();
    ready(trolley);
    const car = bounds(corners(trolley));
    // The trolley's origin is on the line of the rail: it grips both chords and hangs down to where the cable begins.
    expect(car.max.x).toBeGreaterThan(JIB.half);
    expect(car.min.x).toBeLessThan(-JIB.half);
    expect(car.max.x).toBeLessThan(JIB.half + 0.2);
    expect(car.min.y).toBeCloseTo(-TROLLEY.drop, 5);
    expect(car.max.y).toBeLessThanOrEqual(JIB.chord + 0.001);
    expect(car.max.z - car.min.z).toBeLessThan(1);
    // A metre of cable, hanging straight down from its origin, to be stretched as long as it is let out.
    const cable = buildCable();
    ready(cable);
    const rope = bounds(corners(cable));
    expect(rope.max.y).toBeCloseTo(0, 6);
    expect(rope.min.y).toBeCloseTo(-1, 6);
    expect(reach(corners(cable))).toBeLessThan(0.04);
    // The hook hangs from the cable's end, and what it lifts hangs `drop` under that.
    const hook = buildHook();
    ready(hook);
    const hung = bounds(corners(hook));
    expect(hung.max.y).toBeCloseTo(0, 5);
    expect(hung.min.y).toBeCloseTo(-HOOK.drop, 5);
    // Big enough to be seen from across the yard, and no wider than the block it lifts.
    expect(reach(corners(hook))).toBeGreaterThan(0.4);
    expect(reach(corners(hook))).toBeLessThan(BLOCK_SIZE.wide / 2);
    expect(paintedIn(hook, MACHINE.weight).length).toBeGreaterThan(0);
    // With the hook wound right up, a block swings clear over the tallest tower there can be.
    const tallest = Math.max(...STACKING.rounds.flatMap((round) => round.heights)) * Math.max(...SHAPES.map((shape) => BLOCK_SIZE.high[shape]));
    const carried = CRANE.height + JIB.rail - TROLLEY.drop - HOOK.drop - Math.max(...SHAPES.map((shape) => BLOCK_SIZE.high[shape]));
    expect(carried - tallest).toBeGreaterThan(1);
  });
});

describe("the building blocks", () => {
  it("builds each block shape with its base on the ground and its top level to stack on", () => {
    for (const shape of SHAPES) {
      const block = buildBlock(shape, "red");
      const box = bounds(corners(block));
      const high = BLOCK_SIZE.high[shape];
      expect(box.min.y, shape).toBeCloseTo(0, 6);
      expect(box.max.y, shape).toBeCloseTo(high, 6);
      expect(box.max.x, shape).toBeCloseTo(BLOCK_SIZE.wide / 2, 6);
      expect(box.min.x, shape).toBeCloseTo(-BLOCK_SIZE.wide / 2, 6);
      expect(box.max.z, shape).toBeCloseTo(BLOCK_SIZE.deep / 2, 6);
      expect(box.min.z, shape).toBeCloseTo(-BLOCK_SIZE.deep / 2, 6);
      // It stands on its base, right out to both sides: under its doorway an arch has none.
      for (const x of [-0.45, 0.45]) for (const z of [-0.3, 0, 0.3]) expect(undersideAt(block, x * (shape === "drum" ? 0.7 : 1), z), shape).toBeCloseTo(0, 6);
      if (shape === "roof") continue;
      // Its top is flat and level, the whole way across, for the next block to stand on.
      for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) for (const z of [-0.4, 0, 0.4]) expect(topAt(block, x * (shape === "drum" ? 0.7 : 1), z * (shape === "drum" ? 0.7 : 1)), `${shape} ${x} ${z}`).toBeCloseTo(high, 6);
    }
    // A roof has a ridge, level from front to back, and falls away either side of it: nothing stands on a roof.
    const roof = buildBlock("roof", "red");
    for (const z of [-0.5, 0, 0.5]) expect(topAt(roof, 0, z)).toBeCloseTo(BLOCK_SIZE.high.roof, 6);
    expect(topAt(roof, 0.3, 0)!).toBeCloseTo(BLOCK_SIZE.high.roof / 2, 2);
    expect(topAt(roof, -0.3, 0)!).toBeCloseTo(BLOCK_SIZE.high.roof / 2, 2);
  });

  it("gives each shape its own outline, seen from the front and from above", () => {
    const [cube, brick, drum, arch, roof] = SHAPES.map((shape) => buildBlock(shape, "blue"));
    const half = BLOCK_SIZE.deep / 2;
    // A cube is as high as it is wide, and a brick half as high.
    expect(BLOCK_SIZE.high.cube).toBe(BLOCK_SIZE.wide);
    expect(BLOCK_SIZE.high.brick).toBeCloseTo(BLOCK_SIZE.high.cube / 2, 6);
    expect(frontAt(cube, 0.5, 1.1)).toBeCloseTo(half, 1);
    expect(frontAt(brick, 0.5, 0.7)).toBeNull();
    // A drum is round from above.
    expect(topAt(drum, 0.5, 0.5)).toBeNull();
    expect(topAt(cube, 0.5, 0.5)).not.toBeNull();
    expect(frontAt(drum, 0, 0.6)).toBeCloseTo(half, 2);
    expect(frontAt(drum, 0.5, 0.6)!).toBeLessThan(half - 0.2);
    // An arch has a doorway right through it from front to back, with a round top, and stone over it.
    expect(frontAt(arch, 0, 0.3)).toBeNull();
    expect(frontAt(arch, 0, BLOCK_SIZE.door.high - 0.03)).toBeNull();
    expect(frontAt(arch, BLOCK_SIZE.door.wide / 2 - 0.03, 0.2)).toBeNull();
    expect(frontAt(arch, BLOCK_SIZE.door.wide / 2 - 0.03, BLOCK_SIZE.door.high - 0.03)).toBeCloseTo(half, 6);
    expect(frontAt(arch, 0, BLOCK_SIZE.door.high + 0.05)).toBeCloseTo(half, 6);
    expect(frontAt(arch, BLOCK_SIZE.door.wide / 2 + 0.05, 0.2)).toBeCloseTo(half, 6);
    expect(undersideAt(arch, 0, 0)).toBeCloseTo(BLOCK_SIZE.door.high, 2);
    // A roof is a gable: pointed at the top, the whole width at its foot.
    expect(frontAt(roof, 0, BLOCK_SIZE.high.roof - 0.05)).toBeCloseTo(half, 6);
    expect(frontAt(roof, 0.5, BLOCK_SIZE.high.roof - 0.05)).toBeNull();
    expect(frontAt(roof, 0.5, 0.05)).toBeCloseTo(half, 6);
  });

  it("paints every block in its own colour and that colour's deeper tone, and no other", () => {
    for (const shape of SHAPES) {
      for (const colour of COLOURS) {
        const block = buildBlock(shape, colour);
        ready(block);
        const main = paintedIn(block, BLOCKS[colour].main);
        const shade = paintedIn(block, BLOCKS[colour].shade);
        expect(main.length + shade.length, `${shape} ${colour}`).toBe(corners(block).length);
        expect(shade.length, `${shape} ${colour}`).toBeGreaterThan(0);
        // Its main colour is most of what shows: all of its top, and most of its front.
        const faces = facesOf(block);
        const area = (wanted: string) =>
          faces.filter((face) => face.is(wanted)).reduce((sum, face) => sum + new THREE.Vector3().subVectors(face.corners[1], face.corners[0]).cross(new THREE.Vector3().subVectors(face.corners[2], face.corners[0])).length() / 2, 0);
        expect(area(BLOCKS[colour].main), `${shape} ${colour}`).toBeGreaterThan(2 * area(BLOCKS[colour].shade));
      }
    }
  });

  it("is small enough to stand a stop apart from the next, and adds up into towers", () => {
    expect(BLOCK_SIZE.wide).toBeLessThanOrEqual(CRANE_PLOT.line.step - 0.2);
    expect(BLOCK_SIZE.wide).toBeGreaterThanOrEqual(1);
    expect(stackHeight([])).toBe(0);
    expect(stackHeight(["cube"])).toBeCloseTo(BLOCK_SIZE.high.cube, 6);
    expect(stackHeight(["arch", "brick", "drum"])).toBeCloseTo(BLOCK_SIZE.high.arch + BLOCK_SIZE.high.brick + BLOCK_SIZE.high.drum, 6);
    expect(stackHeight(["brick", "brick"])).toBeCloseTo(BLOCK_SIZE.high.cube, 6);
  });
});

describe("the plan board and the marks on the ground", () => {
  const board = buildPlanBoard();

  it("is a pale sheet in a timber frame, standing on legs and facing +z, with a shelf along its foot", () => {
    ready(board);
    const sheet = bounds(paintedIn(board, PLAN.sheet));
    expect(sheet.max.x - sheet.min.x).toBeCloseTo(PLAN_BOARD.wide, 5);
    expect(sheet.min.y).toBeCloseTo(PLAN_BOARD.foot, 5);
    expect(sheet.max.y).toBeCloseTo(PLAN_BOARD.foot + PLAN_BOARD.high, 5);
    expect(sheet.max.z).toBeCloseTo(PLAN_BOARD.thick / 2, 5);
    // The frame goes all round it, and its legs come down to the ground.
    const frame = bounds(paintedIn(board, PLAN.frame));
    expect(frame.min.x).toBeLessThan(sheet.min.x - 0.05);
    expect(frame.max.x).toBeGreaterThan(sheet.max.x + 0.05);
    expect(frame.max.y).toBeGreaterThan(sheet.max.y + 0.05);
    expect(frame.min.y).toBeCloseTo(0, 5);
    // The shelf sticks out in front of the sheet, its top level with the sheet's foot.
    const shelf = bounds(paintedIn(board, PLAN.shelf));
    expect(shelf.max.y).toBeCloseTo(PLAN_BOARD.foot, 5);
    expect(shelf.max.z).toBeCloseTo(PLAN_BOARD.thick / 2 + PLAN_BOARD.shelf, 5);
    expect(shelf.max.x - shelf.min.x).toBeGreaterThanOrEqual(PLAN_BOARD.wide);
    for (const x of [-1.5, 0, 1.5]) expect(topAt(board, x, PLAN_BOARD.thick / 2 + PLAN_BOARD.shelf / 2)).toBeCloseTo(PLAN_BOARD.foot, 5);
    // Nothing is in front of the sheet above the shelf: the picture goes there.
    expect(frontAt(board, 0, PLAN_BOARD.foot + PLAN_BOARD.high / 2)).toBeCloseTo(PLAN_BOARD.thick / 2, 5);
  });

  it("stands each little block of the picture on the shelf, tower by tower from the left, in front of the sheet", () => {
    const [sx, sy, sz] = PLAN_BOARD.scale;
    // Small enough to be a picture, big enough to tell a cube from a brick across the plot.
    expect(sx).toBe(sy);
    expect(sx).toBeGreaterThanOrEqual(0.5);
    expect(PLAN_BOARD.pitch).toBeGreaterThan(BLOCK_SIZE.wide * sx + 0.15);
    for (const round of STACKING.rounds) {
      const towers = round.heights.length;
      round.heights.forEach((height, tower) => {
        const tallest: BlockShape[] = Array.from({ length: height }, () => "cube");
        for (let level = 0; level < height; level++) {
          const [x, y, z] = planSpot(towers, tower, tallest.slice(0, level));
          // Centred on the board as a row, each tower a pitch from the next.
          expect(x).toBeCloseTo((tower - (towers - 1) / 2) * PLAN_BOARD.pitch, 6);
          // On the shelf, and on the little blocks under it.
          expect(y).toBeCloseTo(PLAN_BOARD.foot + sy * stackHeight(tallest.slice(0, level)), 6);
          // Inside the sheet, with room all round.
          expect(Math.abs(x) + (BLOCK_SIZE.wide * sx) / 2).toBeLessThan(PLAN_BOARD.wide / 2 - 0.2);
          expect(y + sy * BLOCK_SIZE.high.cube).toBeLessThan(PLAN_BOARD.foot + PLAN_BOARD.high - 0.15);
          // In front of the sheet and not over the shelf's edge.
          expect(z - (BLOCK_SIZE.deep * sz) / 2).toBeGreaterThan(PLAN_BOARD.thick / 2);
          expect(z + (BLOCK_SIZE.deep * sz) / 2).toBeLessThan(PLAN_BOARD.thick / 2 + PLAN_BOARD.shelf);
        }
      });
    }
    // A brick under a block lifts it half as far as a cube does.
    expect(planSpot(1, 0, ["brick"])[1] - PLAN_BOARD.foot).toBeCloseTo((planSpot(1, 0, ["cube"])[1] - PLAN_BOARD.foot) / 2, 6);
  });

  it("builds the picture's little blocks in one piece, each on its own spot and in its own colours", () => {
    const [sx, sy, sz] = PLAN_BOARD.scale;
    /** The colours a shape is painted in, at the corners that are kept. */
    const paintsOf = (geometry: THREE.BufferGeometry, keep: (corner: THREE.Vector3) => boolean) => {
      const colours = geometry.attributes.color;
      const found = new Set<string>();
      corners(geometry).forEach((corner, i) => {
        if (keep(corner)) found.add(new THREE.Color(colours.getX(i), colours.getY(i), colours.getZ(i)).getHexString());
      });
      return found;
    };
    const plan: { shape: BlockShape; colour: BlockColour }[][] = [
      [
        { shape: "brick", colour: "red" },
        { shape: "cube", colour: "blue" },
      ],
      [
        { shape: "drum", colour: "green" },
        { shape: "arch", colour: "yellow" },
        { shape: "roof", colour: "orange" },
      ],
    ];
    const picture = buildPlanPicture(plan);
    ready(picture);
    // Every block of the picture is in it, whole.
    expect(triangles(picture)).toBe(plan.flat().reduce((sum, block) => sum + triangles(buildBlock(block.shape, block.colour)), 0));
    plan.forEach((tower, t) => {
      tower.forEach((block, level) => {
        const [x, y, z] = planSpot(plan.length, t, tower.slice(0, level).map((each) => each.shape));
        const high = BLOCK_SIZE.high[block.shape] * sy;
        // Its own slice of the picture: across its tower, and from its foot to its top.
        const own = corners(picture).filter((corner) => Math.abs(corner.x - x) < PLAN_BOARD.pitch / 2 && corner.y > y + 1e-4 && corner.y < y + high - 1e-4);
        expect(own.length, `tower ${t} level ${level}`).toBeGreaterThan(0);
        const box = bounds(corners(picture).filter((corner) => Math.abs(corner.x - x) < PLAN_BOARD.pitch / 2 && corner.y >= y - 1e-6 && corner.y <= y + high + 1e-6));
        // As wide and as deep as a block at the picture's size, standing on its spot.
        expect(box.max.x - box.min.x).toBeCloseTo(BLOCK_SIZE.wide * sx, 4);
        expect((box.max.x + box.min.x) / 2).toBeCloseTo(x, 4);
        expect(box.max.z - box.min.z).toBeCloseTo(BLOCK_SIZE.deep * sz, 4);
        expect((box.max.z + box.min.z) / 2).toBeCloseTo(z, 4);
        // In the block's own colours, as the big one is.
        const big = paintsOf(buildBlock(block.shape, block.colour), () => true);
        const little = paintsOf(picture, (corner) => Math.abs(corner.x - x) < PLAN_BOARD.pitch / 2 && corner.y > y + 1e-4 && corner.y < y + high - 1e-4);
        expect(little.size, `tower ${t} level ${level}`).toBeGreaterThan(0);
        for (const colour of little) expect(big.has(colour), `${colour} on a ${block.colour} ${block.shape}`).toBe(true);
      });
    });
    const whole = bounds(corners(picture));
    expect(whole.min.y).toBeCloseTo(PLAN_BOARD.foot, 5);
    expect(whole.max.y).toBeCloseTo(PLAN_BOARD.foot + sy * stackHeight(plan[1].map((block) => block.shape)), 5);
    // An empty picture is nothing at all, and still a shape to hand to a mesh.
    expect(buildPlanPicture([]).attributes.position).toBeUndefined();
  });

  it("marks each stop on the ground: a pale square where a block waits, a concrete square edged in yellow where a tower goes up", () => {
    const yard = buildStopMark("yard");
    const pad = buildStopMark("pad");
    for (const mark of [yard, pad]) {
      ready(mark);
      const box = bounds(corners(mark));
      // Flat on the ground, just over its paint, a little bigger than a block and smaller than a stop.
      expect(box.min.y).toBeCloseTo(FLAT, 6);
      expect(box.max.y).toBeCloseTo(FLAT, 6);
      expect(FLAT).toBeGreaterThanOrEqual(ROAD_LIFT + PAINT_LIFT + 0.01);
      expect(FLAT).toBeLessThan(0.06);
      expect(box.max.x).toBeCloseTo(STOP_MARK.half, 6);
      expect(box.min.z).toBeCloseTo(-STOP_MARK.half, 6);
      expect(2 * STOP_MARK.half).toBeGreaterThan(BLOCK_SIZE.wide + 0.1);
      expect(2 * STOP_MARK.half).toBeLessThan(CRANE_PLOT.line.step - 0.05);
      for (const face of facesOf(mark)) expect(face.looks.y).toBeGreaterThan(0.99);
    }
    expect(paintedIn(yard, PLAN.yard)).toHaveLength(corners(yard).length);
    // The pad's yellow edge goes all round its concrete.
    const edge = bounds(paintedIn(pad, PLAN.edge));
    const middle = bounds(paintedIn(pad, PLAN.pad));
    expect(edge.max.x).toBeCloseTo(STOP_MARK.half, 6);
    expect(edge.min.x).toBeCloseTo(-STOP_MARK.half, 6);
    expect(middle.max.x).toBeCloseTo(STOP_MARK.half - STOP_MARK.edge, 6);
    expect(middle.min.z).toBeCloseTo(-STOP_MARK.half + STOP_MARK.edge, 6);
    expect(topAt(pad, 0, 0)).toBeCloseTo(FLAT, 6);
    expect(topAt(pad, STOP_MARK.half - STOP_MARK.edge / 2, 0)).toBeCloseTo(FLAT, 6);
  });
});

// ---------------------------------------------------------------------------
// Bridge Builder
// ---------------------------------------------------------------------------

/** Every width a ditch can be, and every length a plank can be: a ditch's whole width, or what is left of it, or one more or less. */
const WIDTHS = Array.from({ length: 8 }, (_, i) => i + 2);
const LENGTHS = Array.from({ length: 11 }, (_, i) => i + 1);
/** Flat on the ground: read by someone coming up the road along +z, whose right hand is towards -x. */
const READING_UP_THE_ROAD = { right: new THREE.Vector3(-1, 0, 0), up: new THREE.Vector3(0, 0, 1) };

describe("the ditches and their planks", () => {
  it("draws a ditch exactly as wide as asked from its near edge, water down its middle, right across the road", () => {
    expect(Math.min(...BRIDGING.rounds.map((round) => round.widths[0]))).toBe(WIDTHS[0]);
    expect(Math.max(...BRIDGING.rounds.map((round) => round.widths[1]))).toBe(WIDTHS[WIDTHS.length - 1]);
    const fence = Math.abs(ROAD_FENCES[0].ax - NEW_ROAD.x);
    for (const width of WIDTHS) {
      const ditch = buildDitch(width);
      ready(ditch);
      const wet = bounds(paintedIn(ditch, DITCHES.mud, DITCHES.deep, DITCHES.water));
      expect(wet.min.z, String(width)).toBeCloseTo(0, 6);
      expect(wet.max.z, String(width)).toBeCloseTo(width, 6);
      // From fence to fence, and a little short of each: no way round it.
      expect(wet.max.x).toBeCloseTo(DITCH.half, 6);
      expect(wet.min.x).toBeCloseTo(-DITCH.half, 6);
      expect(DITCH.half).toBeGreaterThan(NEW_ROAD.halfWidth + 0.3);
      expect(DITCH.half).toBeLessThan(fence);
      // Drawn flat, just over the ground's paint: the digger rolls across at the height of the road.
      for (const p of corners(ditch)) expect(p.y).toBeCloseTo(FLAT, 6);
      for (const face of facesOf(ditch)) expect(face.looks.y).toBeGreaterThan(0.99);
      // Water down the middle, mud either side of it, darkest at the edges.
      const water = bounds(paintedIn(ditch, DITCHES.water));
      expect((water.min.z + water.max.z) / 2, String(width)).toBeCloseTo(width / 2, 6);
      expect(water.max.z - water.min.z, String(width)).toBeGreaterThan(width * 0.4);
      expect(water.min.z).toBeGreaterThan(0.3);
      expect(bounds(paintedIn(ditch, DITCHES.deep)).min.z).toBeCloseTo(0, 6);
      expect(bounds(paintedIn(ditch, DITCHES.deep)).max.z).toBeCloseTo(width, 6);
      // A board of pale timber along each edge, outside the ditch.
      const boards = paintedIn(ditch, DITCHES.edge);
      expect(bounds(boards).min.z).toBeCloseTo(-DITCH.board, 6);
      expect(bounds(boards).max.z).toBeCloseTo(width + DITCH.board, 6);
      for (const p of boards) expect(p.z <= 1e-6 || p.z >= width - 1e-6).toBe(true);
      // Nothing is drawn twice over the same ground.
      for (const z of [-DITCH.board / 2, 0.05, width / 2, width - 0.05, width + DITCH.board / 2]) expect(topAt(ditch, 1, z), `${width} ${z}`).toBeCloseTo(FLAT, 6);
    }
  });

  it("builds a plank exactly as long as asked, with one notch per step", () => {
    for (const length of LENGTHS) {
      for (const numbered of [true, false]) {
        const plank = buildPlank(length, numbered);
        ready(plank);
        const box = bounds(corners(plank));
        expect(box.min.z, String(length)).toBeCloseTo(0, 6);
        expect(box.max.z, String(length)).toBeCloseTo(length, 6);
        // One dark notch cut into each side for every step of its length, in the middle of that step.
        const notches = facesOf(plank).filter((face) => face.is(PLANKS.notch));
        expect(notches, String(length)).toHaveLength(2 * length);
        for (const side of [-1, 1]) {
          const mine = notches.filter((face) => face.middle.x * side > 0);
          expect(mine, String(length)).toHaveLength(length);
          for (let step = 0; step < length; step++) {
            const notch = mine.filter((face) => face.middle.z > step && face.middle.z < step + 1);
            expect(notch, `${length} ${step}`).toHaveLength(1);
            const zs = notch[0].corners.map((p) => p.z);
            const xs = notch[0].corners.map((p) => p.x * side);
            // To five places: a model's corners are kept as single-precision numbers, which are no finer than that ten steps out.
            expect((Math.min(...zs) + Math.max(...zs)) / 2, `${length} ${step}`).toBeCloseTo(step + 0.5, 5);
            expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(PLANK.notch.wide, 5);
            // It opens on the plank's edge and points in.
            expect(Math.max(...xs)).toBeCloseTo(PLANK.half, 6);
            expect(Math.min(...xs)).toBeCloseTo(PLANK.half - PLANK.notch.deep, 6);
            expect(xs.filter((x) => x > PLANK.half - 1e-6)).toHaveLength(2);
            expect(notch[0].looks.y).toBeGreaterThan(0.99);
          }
        }
      }
    }
  });

  it("is a deck right across the road, a board to every step in two timbers by turns, low enough to drive over", () => {
    const plank = buildPlank(5, false);
    const box = bounds(corners(plank));
    expect(box.max.x).toBeCloseTo(PLANK.half, 6);
    expect(box.min.x).toBeCloseTo(-PLANK.half, 6);
    // Wider than the road, so the digger cannot miss it, and inside the ditch it bridges.
    expect(PLANK.half).toBeGreaterThan(NEW_ROAD.halfWidth);
    expect(PLANK.half).toBeLessThan(DITCH.half);
    // Its sides come down to the ground, and its top is over the ditch's water but under the digger's tracks by less than a hand.
    expect(box.min.y).toBeCloseTo(0, 6);
    expect(PLANK.top).toBeGreaterThan(FLAT + 0.01);
    expect(PLANK.top).toBeLessThan(0.1);
    for (let step = 0; step < 5; step++) {
      const timber = step % 2 === 0 ? PLANKS.light : PLANKS.dark;
      const tops = facesOf(plank).filter((face) => face.looks.y > 0.99 && face.middle.z > step && face.middle.z < step + 1 && !face.is(PLANKS.notch));
      expect(tops.length, String(step)).toBeGreaterThan(0);
      for (const face of tops) {
        expect(face.is(timber), String(step)).toBe(true);
        expect(face.middle.y).toBeCloseTo(PLANK.top, 6);
      }
      expect(topAt(plank, 0, step + 0.5)).toBeCloseTo(PLANK.top, 6);
      // Darker down its sides and ends.
      expect(paintedIn(plank, PLANKS.side).length).toBeGreaterThan(0);
    }
    // The notches lie on the deck, a hair over it.
    for (const face of facesOf(plank).filter((f) => f.is(PLANKS.notch))) {
      expect(face.middle.y - PLANK.top).toBeGreaterThan(0.002);
      expect(face.middle.y - PLANK.top).toBeLessThan(0.01);
    }
  });

  it("writes a plank's length on its first step, to be read coming up the road, and only when asked to", () => {
    for (const length of LENGTHS) {
      const plank = buildPlank(length, true);
      const ink = paintedIn(plank, PLANKS.ink);
      const { right, up } = READING_UP_THE_ROAD;
      expect(reads(ink, right, up, String(length), PLANK_NUMBER), String(length)).toBe(true);
      const box = bounds(ink);
      expect(box.min.z, String(length)).toBeGreaterThan(0.04);
      expect(box.max.z, String(length)).toBeLessThan(0.96);
      expect((box.min.x + box.max.x) / 2, String(length)).toBeCloseTo(0, 6);
      expect(box.min.y - PLANK.top).toBeGreaterThan(0.002);
      expect(box.max.y - PLANK.top).toBeLessThan(0.01);
      for (const face of facesOf(plank).filter((f) => f.is(PLANKS.ink))) expect(face.looks.y).toBeGreaterThan(0.99);
      expect(paintedIn(buildPlank(length, false), PLANKS.ink), String(length)).toHaveLength(0);
    }
    expect(PLANK_NUMBER.size).toBeGreaterThanOrEqual(0.6);
  });

  it("builds the measuring rod a band to every step, red and white by turns", () => {
    for (const steps of [1, ...WIDTHS]) {
      const rod = buildRuler(steps);
      ready(rod);
      const box = bounds(corners(rod));
      expect(box.min.z, String(steps)).toBeCloseTo(0, 6);
      expect(box.max.z, String(steps)).toBeCloseTo(steps, 6);
      expect(box.max.x).toBeCloseTo(RULER.half, 6);
      expect(box.min.x).toBeCloseTo(-RULER.half, 6);
      expect(box.min.y).toBeCloseTo(0, 6);
      expect(box.max.y).toBeCloseTo(RULER.top, 6);
      // It shows over a plank laid beside it.
      expect(RULER.top).toBeGreaterThan(PLANK.top + 0.01);
      for (let step = 0; step < steps; step++) {
        const tops = facesOf(rod).filter((face) => face.looks.y > 0.99 && face.middle.z > step && face.middle.z < step + 1);
        expect(tops.length, `${steps} ${step}`).toBeGreaterThan(0);
        for (const face of tops) expect(face.is(step % 2 === 0 ? ROD.red : ROD.white), `${steps} ${step}`).toBe(true);
        expect(topAt(rod, 0, step + 0.5)).toBeCloseTo(RULER.top, 6);
      }
      expect(paintedIn(rod, ROD.red, ROD.white)).toHaveLength(corners(rod).length);
    }
  });
});

// ---------------------------------------------------------------------------
// Weighbridge
// ---------------------------------------------------------------------------

/** Which tone of brick a brick of a load is painted in, counted along `BRICKS`: the tone of the first of its faces whose middle is `inside` it; -1 if it has none of them. */
function toneAt(load: THREE.BufferGeometry, inside: (middle: THREE.Vector3) => boolean): number {
  const face = facesOf(load).find((each) => inside(each.middle));
  return face ? BRICKS.findIndex((hex) => face.is(hex)) : -1;
}

describe("the weighbridge's beam, pans and loads", () => {
  /** A load on a pan: nothing of it is outside the plate's round, under its top, or up at the pin. */
  function sitsOnThePlate(load: THREE.BufferGeometry, name: string) {
    ready(load);
    const box = bounds(corners(load));
    expect(box.min.y, name).toBeCloseTo(-SCALE_FRAME.hang, 5);
    expect(box.max.y, name).toBeLessThan(-0.2);
    expect(reach(corners(load)), name).toBeLessThan(SCALE_FRAME.pan - 0.02);
    // Clear of the hangers, which come down in front of the load and behind it.
    expect(box.max.z, name).toBeLessThan(0.21);
    expect(box.min.z, name).toBeGreaterThan(-0.21);
  }

  it("swings a yellow beam on the frame's axle, either side of its housing, with a pin at each end for a pan", () => {
    const beam = buildScaleBeam();
    ready(beam);
    const box = bounds(corners(beam));
    // The pivot is its origin, and it is as long as the frame says, a pan's pin at each end.
    expect(box.max.x).toBeGreaterThanOrEqual(SCALE_FRAME.beamHalf);
    expect(box.max.x).toBeLessThan(SCALE_FRAME.beamHalf + 0.1);
    expect(box.min.x).toBeCloseTo(-box.max.x, 6);
    expect(Math.abs(box.max.y + box.min.y)).toBeLessThan(0.02);
    expect(box.max.y).toBeLessThan(0.12);
    // Its rails pass the housing without touching it, on the axle that sticks out either side.
    const housingWide = SCALE_FRAME.pillar - 0.05;
    for (const p of corners(beam).filter((q) => Math.abs(q.x) < housingWide + 0.02)) {
      expect(Math.abs(p.z)).toBeGreaterThan(SCALE_FRAME.housing + 0.01);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(SCALE_FRAME.axle + 0.001);
    }
    for (const side of [-1, 1]) expect(topAt(beam, 1, side * (SCALE_FRAME.housing + SCALE_FRAME.axle) / 2)).not.toBeNull();
    expect(topAt(beam, 1, 0)).toBeNull();
    // A dark pin right across each end.
    const pins = paintedIn(beam, MACHINE.weight);
    for (const side of [-1, 1]) {
      const pin = bounds(pins.filter((p) => p.x * side > 0));
      expect((pin.min.x + pin.max.x) / 2).toBeCloseTo(side * SCALE_FRAME.beamHalf, 5);
      expect((pin.min.y + pin.max.y) / 2).toBeCloseTo(0, 5);
      expect(pin.max.z).toBeGreaterThanOrEqual(SCALE_FRAME.axle - 0.02);
    }
    expect(paintedIn(beam, MACHINE.steel).length).toBeGreaterThan(pins.length / 2);
  });

  it("hangs a round steel plate under each pin, level, on a hanger in front and one behind", () => {
    const pan = buildScalePan();
    ready(pan);
    const plate = paintedIn(pan, WEIGH.pan);
    // The plate's top is `hang` under the pin, which is the pan's origin, and as far round as the frame says.
    expect(bounds(plate).max.y).toBeCloseTo(-SCALE_FRAME.hang, 6);
    expect(reach(plate)).toBeCloseTo(SCALE_FRAME.pan, 5);
    for (const [x, z] of [[0, 0], [0.3, 0], [-0.3, 0.1], [0.15, -0.3]]) expect(topAt(pan, x, z)).toBeCloseTo(-SCALE_FRAME.hang, 6);
    // The hangers run from the pin's ends down to the plate's rim, front and back, leaving the middle clear from side to side.
    const hangers = paintedIn(pan, WEIGH.hanger);
    expect(bounds(hangers).max.y).toBeGreaterThan(-0.03);
    expect(bounds(hangers).max.y).toBeLessThanOrEqual(0.04);
    expect(bounds(hangers).min.y).toBeLessThan(-SCALE_FRAME.hang + 0.02);
    for (const p of hangers) {
      expect(Math.abs(p.x)).toBeLessThan(0.05);
      expect(Math.abs(p.z)).toBeGreaterThan(0.22);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(SCALE_FRAME.pan);
    }
    expect(hangers.some((p) => p.z > 0)).toBe(true);
    expect(hangers.some((p) => p.z < 0)).toBe(true);
    // Hanging level, a pan clears the ground with the beam tipped as far as it goes.
    const lowest = SCALE_FRAME.pivot - SCALE_FRAME.beamHalf * Math.sin((12 * Math.PI) / 180) + bounds(corners(pan)).min.y;
    expect(lowest).toBeGreaterThan(SCALE_FRAME.pad + 0.05);
  });

  it("lays out Mabel's bricks in a row to count, one for each brick of the load's weight", () => {
    const [low, high] = WEIGHING.rounds[0].weight!;
    expect(WEIGHING.rounds[0].show).toBe("bricks");
    for (let count = low; count <= high; count++) {
      const bricks = buildPanBricks(count);
      sitsOnThePlate(bricks, `bricks ${count}`);
      expect(paintedIn(bricks, ...BRICKS)).toHaveLength(corners(bricks).length);
      for (let i = 0; i < count; i++) {
        const [x, y, z] = panSpot(count, i);
        // In a row from side to side, its middle over the middle of the plate, each brick on the plate.
        expect(x).toBeCloseTo((i - (count - 1) / 2) * WEIGHTS.pitch, 6);
        expect(y).toBeCloseTo(-SCALE_FRAME.hang, 6);
        expect(z).toBe(0);
        expect(topAt(bricks, x, z), `${count} ${i}`).toBeCloseTo(y + WEIGHTS.brick.high, 6);
        const mine = bounds(corners(bricks).filter((p) => Math.abs(p.x - x) < WEIGHTS.pitch / 2));
        expect(mine.max.x - mine.min.x).toBeCloseTo(WEIGHTS.brick.wide, 6);
        expect(mine.max.z - mine.min.z).toBeCloseTo(WEIGHTS.brick.deep, 6);
      }
      // With a gap between each and the next, and each a different tone of brick from the one beside it, so they can be counted.
      expect(WEIGHTS.pitch - WEIGHTS.brick.wide).toBeGreaterThanOrEqual(0.02);
      expect(topAt(bricks, panSpot(count, 0)[0] - WEIGHTS.pitch / 2, 0)).toBeNull();
      const tones = Array.from({ length: count }, (_, i) => toneAt(bricks, (middle) => Math.abs(middle.x - panSpot(count, i)[0]) < WEIGHTS.pitch / 2));
      for (let i = 0; i < count; i++) {
        expect(tones[i], `${count} ${i}`).toBeGreaterThanOrEqual(0);
        if (i > 0) expect(tones[i], `${count} ${i}`).not.toBe(tones[i - 1]);
      }
    }
  });

  it("shows big blocks twice the height of a brick, each with a line round its middle, and a sack for a load not told", () => {
    const [low, high] = WEIGHING.rounds[2].blocks!;
    expect(WEIGHING.rounds[2].show).toBe("blocks");
    for (let count = low; count <= high; count++) {
      const blocks = buildPanBlocks(count);
      sitsOnThePlate(blocks, `blocks ${count}`);
      for (let i = 0; i < count; i++) {
        const [x, y, z] = panSpot(count, i);
        expect(topAt(blocks, x, z), `${count} ${i}`).toBeCloseTo(y + WEIGHTS.block.high, 6);
      }
      // Dark iron, with a paler line at the height of one brick: two bricks' worth.
      expect(paintedIn(blocks, WEIGH.block).length).toBeGreaterThan(0);
      const line = bounds(paintedIn(blocks, WEIGH.line));
      expect((line.min.y + line.max.y) / 2).toBeCloseTo(-SCALE_FRAME.hang + WEIGHTS.brick.high, 2);
      expect(paintedIn(blocks, WEIGH.block, WEIGH.line)).toHaveLength(corners(blocks).length);
    }
    expect(WEIGHTS.block.high).toBeCloseTo(2 * WEIGHTS.brick.high, 6);
    expect(WEIGHTS.block.wide).toBe(WEIGHTS.brick.wide);
    expect(WEIGHTS.block.deep).toBe(WEIGHTS.brick.deep);
    expect(WEIGHING.rounds[1].show).toBe("sack");
    const sack = buildSack();
    sitsOnThePlate(sack, "sack");
    expect(paintedIn(sack, WEIGH.sack).length).toBeGreaterThan(paintedIn(sack, WEIGH.tie).length);
    expect(paintedIn(sack, WEIGH.tie).length).toBeGreaterThan(0);
    // Round and full below, tied in at its neck.
    const box = bounds(corners(sack));
    expect(box.max.y - box.min.y).toBeGreaterThan(0.3);
    const belly = corners(sack).filter((p) => p.y < box.min.y + 0.2);
    const neck = corners(sack).filter((p) => p.y > box.max.y - 0.1);
    expect(reach(belly)).toBeGreaterThan(2 * reach(neck) - 0.05);
    expect(reach(belly)).toBeLessThan(0.21);
  });

  it("stands a little blue truck on the other plate, and loads it brick by brick up to the most it holds", () => {
    const truck = buildPanTruck();
    sitsOnThePlate(truck, "truck");
    expect(paintedIn(truck, LORRY.body, LORRY.shade).length).toBeGreaterThan(0);
    expect(paintedIn(truck, LORRY.tyre).length).toBeGreaterThan(0);
    expect(bounds(paintedIn(truck, LORRY.tyre)).min.y).toBeCloseTo(-SCALE_FRAME.hang, 5);
    // Its bed is flat and open, behind its cab.
    const cab = bounds(corners(truck)).max.y;
    expect(cab).toBeGreaterThan(-SCALE_FRAME.hang + PAN_TRUCK.bed + 0.1);
    expect(PAN_TRUCK.columns * PAN_TRUCK.layers).toBe(WEIGHING.most);
    for (let count = 1; count <= WEIGHING.most; count++) {
      const bricks = buildTruckBricks(count);
      ready(bricks);
      expect(paintedIn(bricks, ...BRICKS)).toHaveLength(corners(bricks).length);
      const box = bounds(corners(bricks));
      expect(box.min.y, String(count)).toBeCloseTo(-SCALE_FRAME.hang + PAN_TRUCK.bed, 5);
      expect(box.max.y, String(count)).toBeLessThan(-0.2);
      expect(reach(corners(bricks)), String(count)).toBeLessThan(SCALE_FRAME.pan - 0.02);
      expect(box.max.z).toBeLessThan(0.21);
      for (let i = 0; i < WEIGHING.most; i++) {
        const [x, y, z] = truckBrickSpot(i);
        const layer = Math.floor(i / PAN_TRUCK.columns);
        // Layer by layer, each layer a row along the bed.
        expect(y).toBeCloseTo(-SCALE_FRAME.hang + PAN_TRUCK.bed + layer * WEIGHTS.brick.high, 6);
        expect(x).toBeCloseTo(truckBrickSpot(i % PAN_TRUCK.columns)[0], 6);
        expect(z).toBe(0);
        // On the bed and clear of the cab.
        expect(topAt(truck, x, z), String(i)).toBeCloseTo(-SCALE_FRAME.hang + PAN_TRUCK.bed, 5);
        const there = corners(bricks).filter((p) => Math.abs(p.x - x) < PAN_TRUCK.pitch / 2 && p.y > y - 1e-4 && p.y < y + WEIGHTS.brick.high + 1e-4);
        // A brick that is not there leaves nothing above the top of the brick under it.
        if (i >= count) expect(there.filter((p) => p.y > y + 1e-4), `${count} ${i}`).toHaveLength(0);
        else {
          const mine = bounds(there);
          expect(mine.min.y, `${count} ${i}`).toBeCloseTo(y, 6);
          expect(mine.max.y, `${count} ${i}`).toBeCloseTo(y + WEIGHTS.brick.high, 6);
          expect(mine.max.x - mine.min.x, `${count} ${i}`).toBeCloseTo(WEIGHTS.brick.wide, 6);
        }
      }
      // Each brick a different tone from the one beside it and the one under it, so they can be counted in the truck too.
      const tones = Array.from({ length: count }, (_, i) => {
        const [x, y] = truckBrickSpot(i);
        // One of its sides: a face whose middle is well inside its height, which no brick over or under it has.
        return toneAt(bricks, (middle) => Math.abs(middle.x - x) < PAN_TRUCK.pitch / 2 && Math.abs(middle.y - (y + WEIGHTS.brick.high / 2)) < WEIGHTS.brick.high / 4);
      });
      for (let i = 0; i < count; i++) {
        expect(tones[i], `${count} ${i}`).toBeGreaterThanOrEqual(0);
        if (i % PAN_TRUCK.columns > 0) expect(tones[i], `${count} ${i}`).not.toBe(tones[i - 1]);
        if (i >= PAN_TRUCK.columns) expect(tones[i], `${count} ${i}`).not.toBe(tones[i - PAN_TRUCK.columns]);
      }
    }
    // The same bricks as Mabel's, so one side can be counted against the other.
    expect(PAN_TRUCK.pitch).toBeGreaterThan(WEIGHTS.brick.wide);
  });
});

// ---------------------------------------------------------------------------
// Ramp Roll
// ---------------------------------------------------------------------------

/** How far along the frame's own +z the posts stand, and the ramp's foot lies: the frame is built round the middle of the ramp. */
const POSTS_AT = -RAMP_RUN.foot / 2;
const FOOT_AT = RAMP_RUN.foot / 2;
const NOTCHES = Array.from({ length: RAMP_FRAME.notches.length }, (_, i) => i + 1);

/** The ramp's board as it lies in the frame with its top end resting at a notch: hinged at its foot, tilted up towards the posts. */
function boardAt(notch: number): THREE.BufferGeometry {
  return placed(buildRampBoard(), { r: [rampTilt(notch), 0, 0], p: [0, 0, FOOT_AT] });
}

/** Where the barrel's middle is, in the frame, waiting at the top of the board set at a notch. */
function barrelWaiting(notch: number): { y: number; z: number } {
  const tilt = rampTilt(notch);
  // Up the slope from the foot, and out from the board's top by its own radius.
  const up = RAMP_BOARD.thick + BARREL.radius;
  return { y: ROLLING.ramp * Math.sin(tilt) + up * Math.cos(tilt), z: FOOT_AT - ROLLING.ramp * Math.cos(tilt) + up * Math.sin(tilt) };
}

describe("the barrel ramp's pieces", () => {
  it("is a timber board hinged at its foot, between the posts and wide enough to rest on their pegs", () => {
    const board = buildRampBoard();
    ready(board);
    const box = bounds(corners(board));
    // Lying flat it reaches back along -z from the hinge, its underside on the ground.
    expect(box.max.z).toBeCloseTo(0, 6);
    expect(box.min.z).toBeCloseTo(-RAMP_BOARD.length, 6);
    expect(box.min.y).toBeCloseTo(0, 6);
    expect(box.max.x).toBeCloseTo(RAMP_BOARD.half, 6);
    expect(box.min.x).toBeCloseTo(-RAMP_BOARD.half, 6);
    expect(topAt(board, 0, -1)).toBeCloseTo(RAMP_BOARD.thick, 6);
    // Its edges overlap the pegs' tips, and pass inside the posts.
    expect(RAMP_BOARD.half).toBeGreaterThan(RAMP_FRAME.across - RAMP_FRAME.reach + 0.04);
    expect(RAMP_BOARD.half).toBeLessThan(RAMP_FRAME.across - RAMP_FRAME.post - 0.03);
    expect(paintedIn(board, ROLL.board).length).toBeGreaterThan(0);
    // A darker lip down each side keeps the barrel on it, lower than the barrel's middle.
    const lips = paintedIn(board, ROLL.lip);
    expect(bounds(lips).max.y).toBeGreaterThan(RAMP_BOARD.thick + 0.02);
    expect(bounds(lips).max.y).toBeLessThan(RAMP_BOARD.thick + BARREL.radius / 2);
    for (const p of lips.filter((q) => q.y > RAMP_BOARD.thick + 0.001)) expect(Math.abs(p.x)).toBeGreaterThan(BARREL.half + 0.02);
  });

  it("rests its top end on the pegs of the notch it is set at, higher for every notch", () => {
    expect(NOTCHES).toHaveLength(Math.max(...ROLLING.rounds.map((round) => round.notches)));
    let before = 0;
    for (const notch of NOTCHES) {
      const tilt = rampTilt(notch);
      expect(tilt, String(notch)).toBeGreaterThan(before + 0.05);
      before = tilt;
      const board = boardAt(notch);
      const peg = RAMP_FRAME.notches[notch - 1];
      // Over the pegs, the board's underside lies on the top of them.
      for (const side of [-1, 1]) expect(undersideAt(board, side * (RAMP_BOARD.half - 0.02), POSTS_AT), String(notch)).toBeCloseTo(peg + RAMP_FRAME.peg / Math.cos(tilt), 2);
      // Its foot stays on the ground at the foot of the ramp, and its top end sticks out past the pegs.
      const box = bounds(corners(board));
      expect(box.min.y, String(notch)).toBeGreaterThan(-0.001);
      expect(undersideAt(board, 0, FOOT_AT - 0.01), String(notch)).toBeLessThan(0.02);
      expect(POSTS_AT - box.min.z, String(notch)).toBeGreaterThan(0.05);
      // All of it stays over the ramp's own round of ground, and under the bar across the posts.
      expect(reach(corners(board)), String(notch)).toBeLessThan(RAMP.radius);
      expect(box.max.y, String(notch)).toBeLessThan(RAMP_FRAME.posts - RAMP_FRAME.bar.under - RAMP_FRAME.bar.thick);
    }
    // The steepest it goes is still a slope a barrel rolls down, not a drop.
    expect(before).toBeLessThan(0.6);
  });

  it("is a blue barrel lying on its side, with banded ends that show it turning", () => {
    const barrel = buildBarrel();
    ready(barrel);
    const box = bounds(corners(barrel));
    // Its axle runs across the ramp through its origin.
    expect(box.max.x).toBeCloseTo(BARREL.half, 6);
    expect(box.min.x).toBeCloseTo(-BARREL.half, 6);
    for (const p of corners(barrel)) expect(Math.hypot(p.y, p.z)).toBeLessThanOrEqual(BARREL.radius + 1e-6);
    expect(Math.max(...corners(barrel).map((p) => Math.hypot(p.y, p.z)))).toBeCloseTo(BARREL.radius, 6);
    expect(paintedIn(barrel, ROLL.drum).length).toBeGreaterThan(0);
    expect(paintedIn(barrel, ROLL.band).length).toBeGreaterThan(0);
    // Each end is in quarters, light and dark by turns, so its roll can be seen.
    for (const side of [-1, 1]) {
      const end = facesOf(barrel).filter((face) => face.looks.x * side > 0.99);
      expect(end.length).toBeGreaterThanOrEqual(8);
      const quarters = [0, 1, 2, 3].map((quarter) => {
        const mine = end.filter((face) => Math.floor(((Math.atan2(face.middle.z, face.middle.y) + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 2)) === quarter);
        expect(mine.length).toBeGreaterThan(0);
        const light = mine.every((face) => face.is(ROLL.capLight));
        expect(light || mine.every((face) => face.is(ROLL.capDark))).toBe(true);
        return light;
      });
      expect(quarters).toEqual([quarters[0], !quarters[0], quarters[0], !quarters[0]]);
    }
  });

  it("lets the barrel wait at the top of the ramp and roll down it, clear of the pegs, the posts and the bar", () => {
    // Narrow enough to pass between the tips of the pegs.
    expect(BARREL.half).toBeLessThan(RAMP_FRAME.across - RAMP_FRAME.reach - 0.02);
    expect(BARREL.half).toBeLessThan(RAMP_BOARD.half - 0.05);
    const bar = { y: RAMP_FRAME.posts - RAMP_FRAME.bar.under, z: POSTS_AT };
    for (const notch of NOTCHES) {
      const waiting = barrelWaiting(notch);
      // The rules start it `ramp` up the slope: that is on the board, and under the bar with room to spare.
      expect(ROLLING.ramp).toBeLessThan(RAMP_BOARD.length - 0.05);
      const clear = Math.hypot(waiting.y - bar.y, waiting.z - bar.z) - BARREL.radius - RAMP_FRAME.bar.thick;
      expect(clear, String(notch)).toBeGreaterThan(0.05);
      // It sits on the board there: the board's top under its middle is a radius below it, measured square to the slope.
      const board = boardAt(notch);
      const under = topAt(board, 0, waiting.z)!;
      expect((waiting.y - under) * Math.cos(rampTilt(notch)), String(notch)).toBeCloseTo(BARREL.radius, 2);
    }
    // Big enough to see from the cart's end of the run, small enough to be a toy.
    expect(BARREL.radius).toBeGreaterThanOrEqual(0.22);
    expect(BARREL.radius).toBeLessThanOrEqual(0.35);
  });

  it("is a yellow cart the barrel rolls into from either end, between the kerbs", () => {
    const cart = buildCart();
    ready(cart);
    const box = bounds(corners(cart));
    expect(box.min.y).toBeCloseTo(0, 5);
    // Inside the kerbs, wheels and all.
    expect(box.max.x).toBeLessThan(RAMP_FRAME.kerb - 0.04 - 0.05);
    expect(box.min.x).toBeCloseTo(-box.max.x, 6);
    expect(box.max.z).toBeCloseTo(CART.long / 2, 6);
    expect(box.min.z).toBeCloseTo(-CART.long / 2, 6);
    // The barrel fits between its sides and stands on its low floor...
    expect(CART.inner).toBeGreaterThan(BARREL.half + 0.04);
    for (const z of [-0.4, 0, 0.4]) for (const x of [-BARREL.half, 0, BARREL.half]) expect(topAt(cart, x, z), `${x} ${z}`).toBeCloseTo(CART.floor, 6);
    expect(CART.floor).toBeLessThan(0.06);
    // ...and both ends are open down to the floor, so it rolls in, or on through.
    for (const end of [-1, 1]) {
      const wall = corners(cart).filter((p) => Math.abs(p.x) < BARREL.half && p.z * end > CART.long / 2 - 0.05);
      expect(bounds(wall).max.y).toBeLessThanOrEqual(CART.floor + 1e-6);
    }
    // Its sides stand up either side, lower than the barrel so the barrel shows over them.
    for (const side of [-1, 1]) expect(topAt(cart, side * (CART.inner + CART.wall / 2), 0)).toBeCloseTo(CART.floor + CART.side, 6);
    expect(CART.floor + CART.side).toBeLessThan(CART.floor + 2 * BARREL.radius - 0.2);
    expect(CART.long).toBeGreaterThan(2 * BARREL.radius + 0.3);
    // Yellow, on four dark wheels that touch the ground outside its sides.
    expect(paintedIn(cart, ROLL.cart, ROLL.cartShade).length).toBeGreaterThan(corners(cart).length / 3);
    const wheels = paintedIn(cart, ROLL.wheel);
    expect(bounds(wheels).min.y).toBeCloseTo(0, 5);
    for (const p of wheels) expect(Math.abs(p.x)).toBeGreaterThan(CART.inner + CART.wall - 1e-6);
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        // Each wheel whole and round, its tyre and its face as one: on the ground, and as high as it is long.
        const wheel = bounds(wheels.filter((p) => p.x * x > 0 && p.z * z > 0));
        expect(wheel.min.y, `${x} ${z}`).toBeCloseTo(0, 5);
        expect(wheel.max.y, `${x} ${z}`).toBeCloseTo(2 * CART.wheel, 5);
        expect(wheel.max.z - wheel.min.z, `${x} ${z}`).toBeCloseTo(2 * CART.wheel, 5);
        expect(Math.min(Math.abs(wheel.min.z), Math.abs(wheel.max.z)), `${x} ${z}`).toBeGreaterThan(0.1);
      }
    }
  });

  it("paints a line across the run where the barrel stops from each notch, and the notch's number beside it", () => {
    for (const round of ROLLING.rounds) {
      const marks = buildRollMarks(round.notches);
      ready(marks);
      for (const p of corners(marks)) expect(p.y).toBeCloseTo(FLAT, 6);
      for (const face of facesOf(marks)) expect(face.looks.y).toBeGreaterThan(0.99);
      expect(paintedIn(marks, ROLL.mark)).toHaveLength(corners(marks).length);
      // The lines lie between the kerbs, the numbers outside the kerb on the side Milo stands.
      const lines = corners(marks).filter((p) => Math.abs(p.x) <= ROLL_MARKS.half + 1e-6);
      const numbers = corners(marks).filter((p) => Math.abs(p.x) > ROLL_MARKS.half + 1e-6);
      expect(ROLL_MARKS.half).toBeLessThan(RAMP_FRAME.kerb - 0.04);
      for (const p of numbers) expect(p.x).toBeLessThan(-RAMP_FRAME.kerb - 0.04 - 0.1);
      for (let notch = 1; notch <= round.notches; notch++) {
        const at = rollDistance(notch);
        const line = bounds(lines.filter((p) => Math.abs(p.z - at) < 1));
        // To five places: sixteen metres out, a model's single-precision corners are no finer than that.
        expect((line.min.z + line.max.z) / 2, String(notch)).toBeCloseTo(at, 5);
        expect(line.max.z - line.min.z).toBeCloseTo(ROLL_MARKS.wide, 5);
        expect(line.max.x).toBeCloseTo(ROLL_MARKS.half, 6);
        expect(line.min.x).toBeCloseTo(-ROLL_MARKS.half, 6);
        // Read from the south side of the run, looking across it: right hand down the run, the top of the number towards the run.
        const ink = numbers.filter((p) => Math.abs(p.z - at) < 1);
        expect(reads(ink, new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), String(notch), ROLL_NUMBER), String(notch)).toBe(true);
        expect((bounds(ink).min.z + bounds(ink).max.z) / 2, String(notch)).toBeCloseTo(at, 1);
        expect((bounds(ink).min.x + bounds(ink).max.x) / 2, String(notch)).toBeCloseTo(-ROLL_MARKS.number, 6);
      }
      // No mark for a notch the round does not have.
      expect(bounds(corners(marks)).max.z).toBeLessThan(rollDistance(round.notches) + 1);
    }
    // The frame's own right is north, so the side Milo stands on is its -x: he is south of the run.
    expect(Math.sin(RAMP_RUN.yaw)).toBeCloseTo(1, 6);
    expect(ROLL_NUMBER.size).toBeGreaterThanOrEqual(0.5);
    // The numbers stay on the run's own ground.
    expect(ROLL_MARKS.number + ROLL_NUMBER.size).toBeLessThan(RAMP_RUN.ground.south - RAMP_RUN.z - 0.3);
  });

  it("turns each number on the run to be read from the spot it is looked at from", () => {
    const most = ROLLING.rounds[1].notches;
    const square = buildRollMarks(most);
    // Spots in the run's own frame, measured from the foot of the ramp: beside the ramp, far down the run, and nearly over a number.
    const spots: (readonly [number, number])[] = [
      [-6.5, -1.5],
      [-9, 5],
      [-3, 14],
      [-1.6, 7.2],
    ];
    for (const reader of spots) {
      const marks = buildRollMarks(most, reader);
      ready(marks);
      const numbers = corners(marks).filter((p) => Math.abs(p.x) > ROLL_MARKS.half + 1e-6);
      for (let notch = 1; notch <= most; notch++) {
        const label = `${notch} from ${reader}`;
        const at = rollDistance(notch);
        const ink = numbers.filter((p) => Math.abs(p.z - at) < 1);
        // The top of the number is away from the reader, and the reader's right hand is the number's right.
        const up = new THREE.Vector3(-ROLL_MARKS.number - reader[0], 0, at - reader[1]).normalize();
        const right = new THREE.Vector3(-up.z, 0, up.x);
        expect(reads(ink, right, up, String(notch), ROLL_NUMBER), label).toBe(true);
        // Each number stays where it was, beside its own line, outside the kerb and on the run's own ground.
        expect((bounds(ink).min.z + bounds(ink).max.z) / 2, label).toBeCloseTo(at, 1);
        expect((bounds(ink).min.x + bounds(ink).max.x) / 2, label).toBeCloseTo(-ROLL_MARKS.number, 6);
        expect(bounds(ink).max.x, label).toBeLessThan(-RAMP_FRAME.kerb - 0.04 - 0.1);
        expect(bounds(ink).min.x, label).toBeGreaterThan(-(RAMP_RUN.ground.south - RAMP_RUN.z - 0.3));
      }
      // The lines do not turn with the numbers.
      const lines = (model: THREE.BufferGeometry) => corners(model).filter((p) => Math.abs(p.x) <= ROLL_MARKS.half + 1e-6);
      expect(lines(marks)).toEqual(lines(square));
      for (const p of corners(marks)) expect(p.y).toBeCloseTo(FLAT, 6);
      expect(triangles(marks)).toBe(triangles(square));
    }
    // Read from a long way off to the south, they lie as they do when no reader is named: square across the run.
    const far = corners(buildRollMarks(most, [-1e7, rollDistance(3)]));
    const plain = corners(square);
    expect(far).toHaveLength(plain.length);
    far.forEach((p, k) => expect(p.distanceTo(plain[k]), String(k)).toBeLessThan(1e-4));
  });

  it("numbers the notches on a gauge up the post nearest Milo, each number beside its pegs", () => {
    const gauge = buildNotchGauge();
    ready(gauge);
    const panel = bounds(paintedIn(gauge, ROLL.gauge));
    // On the outside of the south post, which is the frame's -x, facing out.
    expect(panel.max.x).toBeLessThanOrEqual(-RAMP_FRAME.across - RAMP_FRAME.post + 0.001);
    expect(panel.min.x).toBeGreaterThan(-RAMP_FRAME.across - RAMP_FRAME.post - 0.1);
    expect((panel.min.z + panel.max.z) / 2).toBeCloseTo(POSTS_AT, 6);
    expect(panel.max.z - panel.min.z).toBeCloseTo(GAUGE.wide, 6);
    const ink = paintedIn(gauge, ROLL.ink);
    for (const face of facesOf(gauge).filter((f) => f.is(ROLL.ink))) expect(face.looks.x).toBeLessThan(-0.99);
    expect(bounds(ink).max.x).toBeLessThan(panel.min.x - 0.002);
    expect(bounds(ink).max.x).toBeGreaterThan(panel.min.x - 0.02);
    NOTCHES.forEach((notch, i) => {
      const height = RAMP_FRAME.notches[i];
      const mine = ink.filter((p) => Math.abs(p.y - height) < 0.1);
      // Read by someone looking at the post from the south: their right hand is down the run.
      expect(reads(mine, new THREE.Vector3(0, 0, 1), UP, String(notch), GAUGE_NUMBER), String(notch)).toBe(true);
      expect((bounds(mine).min.y + bounds(mine).max.y) / 2, String(notch)).toBeCloseTo(height, 2);
      expect(bounds(mine).min.z).toBeGreaterThan(panel.min.z + 0.02);
      expect(bounds(mine).max.z).toBeLessThan(panel.max.z - 0.02);
    });
    // Every number is on the panel, and no number runs into the next.
    expect(bounds(ink).min.y).toBeGreaterThan(panel.min.y + 0.02);
    expect(bounds(ink).max.y).toBeLessThan(panel.max.y - 0.02);
    expect(GAUGE_NUMBER.size + 2 * GAUGE_NUMBER.weight).toBeLessThan(RAMP_FRAME.notches[1] - RAMP_FRAME.notches[0] - 0.01);
  });

  it("numbers only as many notches as a round has, on the same board", () => {
    const whole = buildNotchGauge();
    const short = buildNotchGauge(3);
    ready(whole);
    ready(short);
    // The board is the same one: it is the numbers that a shorter round leaves off.
    const full = bounds(paintedIn(whole, ROLL.gauge));
    const panel = bounds(paintedIn(short, ROLL.gauge));
    expect(panel.min.distanceTo(full.min)).toBeLessThan(1e-9);
    expect(panel.max.distanceTo(full.max)).toBeLessThan(1e-9);
    const ink = paintedIn(short, ROLL.ink);
    NOTCHES.forEach((notch, i) => {
      const mine = ink.filter((p) => Math.abs(p.y - RAMP_FRAME.notches[i]) < 0.1);
      if (notch <= 3) expect(reads(mine, new THREE.Vector3(0, 0, 1), UP, String(notch), GAUGE_NUMBER), String(notch)).toBe(true);
      // Nothing is painted beside a peg the ramp cannot be set on in this round.
      else expect(mine, String(notch)).toHaveLength(0);
    });
    // Every number left is one of the whole gauge's own.
    expect(ink.length).toBeGreaterThan(0);
    expect(ink.length).toBeLessThan(paintedIn(whole, ROLL.ink).length);
  });
});

// ---------------------------------------------------------------------------
// Pipe Tunnels
// ---------------------------------------------------------------------------

/** The way out of a tile through each of its sides: north, east, south, west. */
const OUT: readonly THREE.Vector3[] = [new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0)];
const TURNS = [0, 1, 2, 3] as const;

/** A tile's piece turned as its mesh is, a quarter turn clockwise seen from above for each turn. */
const turnedTile = (piece: THREE.BufferGeometry, turn: number) => placed(piece, { r: [0, (-turn * Math.PI) / 2, 0] });

describe("the pipe yard's pieces", () => {
  it("builds the four pipe tiles with openings exactly where `openings()` says", () => {
    for (const kind of KINDS) {
      for (const turn of TURNS) {
        const pipes = paintedIn(turnedTile(buildPipeTile(kind, "plain"), turn), PIPEWORK.pipe, PIPEWORK.collar);
        const open = openings({ kind, turn });
        ([0, 1, 2, 3] as Side4[]).forEach((side) => {
          const far = pipes.length === 0 ? 0 : Math.max(...pipes.map((p) => p.dot(OUT[side])));
          // A pipe runs to the very edge of its tile on each open side, to meet the next tile's, and nowhere near it on a closed one.
          if (open.includes(side)) expect(far, `${kind} ${turn} ${side}`).toBeCloseTo(PIPE_TILE.reach, 6);
          else expect(far, `${kind} ${turn} ${side}`).toBeLessThan(PIPE_TILE.reach / 2);
        });
        // Each arm runs straight out along the middle of its side.
        for (const side of open) {
          const end = pipes.filter((p) => p.dot(OUT[side]) > PIPE_TILE.reach - 0.01);
          const across = new THREE.Vector3().crossVectors(UP, OUT[side]);
          expect(Math.max(...end.map((p) => Math.abs(p.dot(across)))), `${kind} ${turn} ${side}`).toBeLessThanOrEqual(PIPE_TILE.collar + 1e-6);
          expect(Math.max(...end.map((p) => p.dot(across))) + Math.min(...end.map((p) => p.dot(across))), `${kind} ${turn} ${side}`).toBeCloseTo(0, 6);
        }
      }
    }
    expect(PIPE_TILE.reach).toBe(PIPE_YARD.cell / 2);
    // A blank tile has no pipe at all.
    expect(paintedIn(buildPipeTile("blank", "plain"), PIPEWORK.pipe, PIPEWORK.collar, PIPEWORK.window)).toHaveLength(0);
  });

  it("lays each tile's pipes half sunk in a concrete slab that stays inside its own square", () => {
    for (const kind of KINDS) {
      const tile = buildPipeTile(kind, "plain");
      ready(tile);
      const slab = bounds(paintedIn(tile, PIPEWORK.slab));
      expect(slab.max.x).toBeCloseTo(PIPE_TILE.half, 6);
      expect(slab.min.z).toBeCloseTo(-PIPE_TILE.half, 6);
      expect(slab.min.y).toBeCloseTo(0, 6);
      expect(slab.max.y).toBeCloseTo(PIPE_TILE.high, 6);
      // A gap shows between one slab and the next.
      expect(PIPE_TILE.half).toBeLessThan(PIPE_TILE.reach - 0.02);
      expect(PIPE_TILE.half).toBeGreaterThan(PIPE_TILE.reach - 0.08);
      expect(paintedIn(tile, PIPEWORK.lit)).toHaveLength(0);
      if (kind === "blank") continue;
      // Orange pipes thick enough to see from the yard's edge, their crowns well over the slab, nothing of them under it.
      const pipes = bounds(paintedIn(tile, PIPEWORK.pipe));
      expect(pipes.max.y).toBeCloseTo(PIPE_TILE.high + PIPE_TILE.pipe, 6);
      expect(bounds(corners(tile)).min.y).toBeCloseTo(0, 6);
      expect(bounds(paintedIn(tile, PIPEWORK.pipe, PIPEWORK.collar)).min.y).toBeGreaterThanOrEqual(PIPE_TILE.high - 1e-6);
      expect(PIPE_TILE.pipe).toBeGreaterThanOrEqual(0.15);
      // A darker collar near the end of every arm, standing a little proud of the pipe.
      const collars = paintedIn(tile, PIPEWORK.collar);
      expect(bounds(collars).max.y).toBeGreaterThan(PIPE_TILE.high + PIPE_TILE.pipe + 0.01);
      // Where a pipe turns or branches its arms meet in a round joint, wider than the pipes and as high as their crowns; a pipe that runs straight through has none.
      const joint = collars.filter((p) => Math.hypot(p.x, p.z) < PIPE_TILE.half / 2);
      if (kind === "straight") expect(joint).toHaveLength(0);
      else {
        expect(Math.max(...joint.map((p) => Math.hypot(p.x, p.z)))).toBeCloseTo(PIPE_TILE.hub, 5);
        expect(bounds(joint).max.y).toBeCloseTo(PIPE_TILE.high + PIPE_TILE.pipe, 5);
        expect(bounds(joint).min.y).toBeCloseTo(PIPE_TILE.high, 5);
      }
      expect(PIPE_TILE.hub).toBeGreaterThan(PIPE_TILE.pipe + 0.03);
      expect(PIPE_TILE.hub).toBeLessThan(PIPE_TILE.half / 2 - 0.05);
    }
  });

  it("opens a dark window along the crown of every arm, and fills it with water where the water has come", () => {
    for (const kind of KINDS.filter((each) => each !== "blank")) {
      for (const turn of TURNS) {
        const tile = turnedTile(buildPipeTile(kind, "plain"), turn);
        const windows = paintedIn(tile, PIPEWORK.window);
        const water = turnedTile(buildPipeWater(kind as Exclude<PipeKind, "blank">), turn);
        ready(water);
        expect(paintedIn(water, PIPEWORK.water)).toHaveLength(corners(water).length);
        const open = openings({ kind, turn });
        ([0, 1, 2, 3] as Side4[]).forEach((side) => {
          const reachOut = (points: THREE.Vector3[]) => Math.max(...points.map((p) => p.dot(OUT[side])));
          // Window and water run out along each open arm as far as its collar, and not along a closed side.
          if (open.includes(side)) {
            expect(reachOut(windows), `${kind} ${turn} ${side}`).toBeCloseTo(PIPE_TILE.glass, 6);
            expect(reachOut(corners(water)), `${kind} ${turn} ${side}`).toBeCloseTo(PIPE_TILE.glass, 6);
          } else {
            expect(reachOut(windows), `${kind} ${turn} ${side}`).toBeLessThan(PIPE_TILE.hub + 0.01);
            expect(reachOut(corners(water)), `${kind} ${turn} ${side}`).toBeLessThan(PIPE_TILE.hub + 0.01);
          }
        });
        // The windows lie along the top of the pipes, and the water a hair over the windows, wherever a window is.
        for (const p of windows) expect(p.y).toBeGreaterThanOrEqual(PIPE_TILE.high + PIPE_TILE.pipe - 1e-6);
        const over = bounds(corners(water)).min.y - bounds(windows).max.y;
        expect(over).toBeGreaterThan(0.002);
        expect(over).toBeLessThan(0.02);
        for (const face of facesOf(water)) expect(face.looks.y).toBeGreaterThan(0.99);
        for (const p of windows) expect(topAt(water, p.x * 0.98, p.z * 0.98), `${kind} ${turn}`).not.toBeNull();
      }
    }
    // The window is narrow enough to leave the pipe orange either side of it.
    expect(PIPE_TILE.window).toBeLessThan(PIPE_TILE.pipe / 2);
    expect(PIPE_TILE.window).toBeGreaterThanOrEqual(0.05);
  });

  it("lights the slab of the tile to turn in gold, and frames the tile the keys are on in white", () => {
    for (const kind of KINDS) {
      const lit = buildPipeTile(kind, "glow");
      ready(lit);
      expect(paintedIn(lit, PIPEWORK.slab)).toHaveLength(0);
      const slab = bounds(paintedIn(lit, PIPEWORK.lit));
      expect(slab.max.x).toBeCloseTo(PIPE_TILE.half, 6);
      // Its pipes are the same.
      expect(paintedIn(lit, PIPEWORK.pipe)).toHaveLength(paintedIn(buildPipeTile(kind, "plain"), PIPEWORK.pipe).length);
    }
    const cursor = buildPipeCursor();
    ready(cursor);
    expect(paintedIn(cursor, PIPEWORK.cursor)).toHaveLength(corners(cursor).length);
    const box = bounds(corners(cursor));
    // A frame round the tile, in the gap between it and the next, standing over the slabs; nothing of it over the tile itself.
    expect(box.max.x).toBeCloseTo(PIPE_TILE.reach, 6);
    expect(box.min.z).toBeCloseTo(-PIPE_TILE.reach, 6);
    expect(box.min.y).toBeCloseTo(0, 6);
    expect(box.max.y).toBeGreaterThan(PIPE_TILE.high + 0.02);
    expect(box.max.y).toBeLessThan(PIPE_TILE.high + PIPE_TILE.pipe);
    for (const p of corners(cursor)) expect(Math.max(Math.abs(p.x), Math.abs(p.z))).toBeGreaterThanOrEqual(PIPE_TILE.half - 0.02);
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(topAt(cursor, x * (PIPE_TILE.reach - 0.02), z * (PIPE_TILE.reach - 0.02))).toBeCloseTo(box.max.y, 6);
    expect(topAt(cursor, 0, 0)).toBeNull();
  });

  it("stands a tap with a red wheel at the yard's way in, and a pipe going to ground at its way out, inside the trench", () => {
    // The widest yard leaves this much between its outer tiles and the boards round the trench.
    const margin = (PIPE_YARD.ground.east - PIPE_YARD.ground.west) / 2 - (4 * PIPE_YARD.cell) / 2 - TRENCH.board / 2;
    expect(margin).toBeGreaterThan(0.3);
    const tap = buildTap();
    ready(tap);
    const tapBox = bounds(corners(tap));
    // Its origin is the middle of the west edge of the tile the water comes in at: it reaches west from there, and meets that tile's pipe.
    expect(tapBox.max.x).toBeCloseTo(0, 6);
    expect(tapBox.min.x).toBeGreaterThan(-margin);
    expect(tapBox.min.y).toBeCloseTo(0, 5);
    const stub = paintedIn(tap, PIPEWORK.pipe);
    expect(bounds(stub).max.x).toBeCloseTo(0, 6);
    expect(bounds(stub).max.y).toBeCloseTo(PIPE_TILE.high + PIPE_TILE.pipe, 5);
    expect(Math.abs(bounds(stub).max.z + bounds(stub).min.z)).toBeLessThan(1e-6);
    // A steel-blue standpipe with a red wheel on top, standing over the trench's boards.
    expect(paintedIn(tap, PIPEWORK.tap).length).toBeGreaterThan(0);
    const wheel = bounds(paintedIn(tap, PIPEWORK.wheel));
    expect(wheel.min.y).toBeGreaterThan(bounds(paintedIn(tap, PIPEWORK.tap)).max.y - 0.1);
    expect(wheel.max.y).toBeGreaterThan(TRENCH.height + 0.4);
    expect(wheel.max.x - wheel.min.x).toBeGreaterThan(0.25);
    const outlet = buildOutlet();
    ready(outlet);
    const outBox = bounds(corners(outlet));
    // The outlet's origin is the middle of the east edge of the tile the water leaves by: it reaches east and turns down into the ground.
    expect(outBox.min.x).toBeCloseTo(0, 6);
    expect(outBox.max.x).toBeLessThan(margin);
    expect(outBox.min.y).toBeCloseTo(0, 5);
    expect(bounds(paintedIn(outlet, PIPEWORK.pipe)).min.x).toBeCloseTo(0, 6);
    expect(bounds(paintedIn(outlet, PIPEWORK.pipe)).max.y).toBeCloseTo(PIPE_TILE.high + PIPE_TILE.pipe, 5);
    expect(paintedIn(outlet, PIPEWORK.collar).length).toBeGreaterThan(0);
    expect(outBox.max.y).toBeLessThan(0.5);
  });

  it("sprays the fountain from its spout, up and over its bowl and down into its water", () => {
    const spray = buildSpray();
    ready(spray);
    expect(paintedBetween(spray, PIPEWORK.sprayFoot, PIPEWORK.spray)).toHaveLength(corners(spray).length);
    const all = corners(spray);
    const box = bounds(all);
    // From the spout's top, up higher than Milo is tall, and down to the water in the basin.
    expect(box.max.y).toBeGreaterThan(FOUNTAIN_SIZE.top + 0.7);
    expect(box.max.y).toBeLessThan(FOUNTAIN_SIZE.top + 1.5);
    expect(box.min.y).toBeCloseTo(FOUNTAIN_SIZE.water, 2);
    expect(Math.min(...all.filter((p) => out(p) < 0.12).map((p) => p.y))).toBeCloseTo(FOUNTAIN_SIZE.top, 1);
    // It falls outside the bowl and inside the wall.
    expect(reach(all)).toBeLessThan(FOUNTAIN_SIZE.rim - FOUNTAIN_SIZE.wall - 0.2);
    for (const p of all.filter((q) => q.y < FOUNTAIN_SIZE.top - 0.01)) expect(out(p)).toBeGreaterThan(FOUNTAIN_SIZE.bowl + 0.1);
    const landing = all.filter((p) => p.y < FOUNTAIN_SIZE.water + 0.05);
    expect(Math.min(...landing.map(out))).toBeGreaterThan(FOUNTAIN_SIZE.bowl + 0.3);
    // It sprays all the way round: a jet comes down in every eighth of a turn.
    const eighth = (p: THREE.Vector3) => Math.floor(((Math.atan2(p.x, p.z) + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 4));
    for (let turn = 0; turn < 8; turn++) expect(landing.some((p) => eighth(p) === turn), String(turn)).toBe(true);
    // Each jet is a strand of water with an outside, not a skin seen from one side: its highest face looks up and its farthest looks out, and it has faces looking in as well.
    const strands = facesOf(spray);
    const highest = strands.reduce((best, face) => (face.middle.y > best.middle.y ? face : best));
    expect(highest.looks.y).toBeGreaterThan(0);
    const outwards = (face: (typeof strands)[number]) => face.looks.x * face.middle.x + face.looks.z * face.middle.z;
    const farthest = strands.reduce((best, face) => (out(face.middle) > out(best.middle) ? face : best));
    expect(outwards(farthest)).toBeGreaterThan(0);
    const falling = strands.filter((face) => out(face.middle) > 0.3);
    expect(falling.filter((face) => outwards(face) > 0).length).toBeGreaterThan(falling.length / 4);
    expect(falling.filter((face) => outwards(face) < 0).length).toBeGreaterThan(falling.length / 4);
  });
});

// ---------------------------------------------------------------------------
// What they cost to draw
// ---------------------------------------------------------------------------

describe("the cost of the pieces", () => {
  /** Every piece there is, in every form it comes in, under the name of its budget. */
  const built: Record<keyof typeof PIECE_BUDGET, THREE.BufferGeometry[]> = {
    sandPile: [buildSandPile()],
    truck: BOXES.map((boxes) => buildTruck(boxes)),
    truckLoad: BOXES.map((boxes) => buildTruckLoad(boxes, boxes)),
    truckBoard: Array.from({ length: 10 }, (_, i) => buildTruckBoard(String(i + 1))),
    bucketSand: [buildBucketSand()],
    jib: [buildJib()],
    trolley: [buildTrolley()],
    cable: [buildCable()],
    hook: [buildHook()],
    block: SHAPES.map((shape) => buildBlock(shape, "green")),
    planBoard: [buildPlanBoard()],
    stopMark: [buildStopMark("yard"), buildStopMark("pad")],
    ditch: WIDTHS.map((width) => buildDitch(width)),
    plank: LENGTHS.flatMap((length) => [buildPlank(length, true), buildPlank(length, false)]),
    ruler: WIDTHS.map((width) => buildRuler(width)),
    scaleBeam: [buildScaleBeam()],
    scalePan: [buildScalePan()],
    panLoad: [buildPanBricks(5), buildPanBlocks(4), buildSack()],
    panTruck: [buildPanTruck()],
    truckBricks: [buildTruckBricks(WEIGHING.most)],
    rampBoard: [buildRampBoard()],
    barrel: [buildBarrel()],
    cart: [buildCart()],
    rollMarks: ROLLING.rounds.map((round) => buildRollMarks(round.notches)),
    notchGauge: [buildNotchGauge()],
    pipeTile: KINDS.flatMap((kind) => [buildPipeTile(kind, "plain"), buildPipeTile(kind, "glow")]),
    pipeWater: (["straight", "corner", "tee"] as const).map((kind) => buildPipeWater(kind)),
    pipeCursor: [buildPipeCursor()],
    tap: [buildTap()],
    outlet: [buildOutlet()],
    spray: [buildSpray()],
  };
  const names = Object.keys(PIECE_BUDGET) as (keyof typeof PIECE_BUDGET)[];
  const most = (name: keyof typeof PIECE_BUDGET) => Math.max(...built[name].map(triangles));

  it("keeps every piece under its triangle budget", () => {
    for (const name of names) {
      expect(built[name].length, name).toBeGreaterThan(0);
      for (const piece of built[name]) expect(triangles(piece), name).toBeLessThanOrEqual(PIECE_BUDGET[name]);
      // A budget says what the piece costs: no more than a quarter over the most it is, so a piece that grows is caught.
      expect(PIECE_BUDGET[name], name).toBeLessThanOrEqual(Math.ceil(most(name) * 1.25) + 4);
    }
  });

  it("draws each game's pieces, all out at once, in a few thousand triangles", () => {
    const blocksOut = Math.max(...STACKING.rounds.map((round) => round.heights.reduce((sum, height) => sum + height, 0) + round.spare));
    const picture = Math.max(...STACKING.rounds.map((round) => round.heights.reduce((sum, height) => sum + height, 0)));
    const cost = {
      dig: most("sandPile") + most("truck") + most("truckLoad") + most("truckBoard") + most("bucketSand"),
      crane: most("jib") + most("trolley") + most("cable") + most("hook") + (blocksOut + picture) * most("block") + most("planBoard") + MOST_STOPS * most("stopMark"),
      bridge: NEW_ROAD.ditches.length * (most("ditch") + Math.max(...BRIDGING.rounds.map((round) => round.planks)) * most("plank")) + most("ruler"),
      weigh: most("scaleBeam") + 2 * most("scalePan") + most("panLoad") + most("panTruck") + most("truckBricks"),
      roll: most("rampBoard") + most("barrel") + most("cart") + most("rollMarks") + most("notchGauge"),
      pipes: 16 * (most("pipeTile") + most("pipeWater")) + most("pipeCursor") + most("tap") + most("outlet") + most("spray"),
    };
    for (const [game, triangleCount] of Object.entries(cost)) expect(triangleCount, game).toBeLessThan(6000);
    expect(Object.values(cost).reduce((sum, each) => sum + each, 0)).toBeLessThan(20000);
  });
});

import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CANYON_JUMP, CANYON_PARK, CANYON_ROADS, GATE_MAST_RADIUS, GATE_MAST_ROUNDS } from "@/game/logic/canyonDriving";
import { parkedKart } from "@/game/logic/kart";
import { SKITTLES } from "@/game/logic/kartSkittles";
import { GATES } from "@/game/logic/sumGates";
import { GATE_OFFSETS, GATE_ROWS, roadSpot } from "@/game/world/canyon/circuit";
import { BAY_SIGNS } from "@/game/world/canyon/layout";
import { JUMP_STRIP, SKITTLE_LANE } from "@/game/world/canyon/sites";
import { ahead, bounds, corners, facesOf, out, paintedIn, reach, reads, ready, rightOf, runs, standingAt, triangles, UP } from "@/test/models";
import { topAt } from "../../lib/geometry";
import { newShot } from "../peaks/shots";
import { chaseShot } from "./drive";
import { BAY_BOARD } from "./furniture";
import { buildKart } from "./karts";
import type { SignSize } from "./landmarks";
import { GAME_PIECES, KART_TRIM, ROAD, TRACK } from "./palette";
import { PAINT_TOP, PARK_PAINT } from "./roads";
import {
  BAY_FLOOR,
  BAY_FLOOR_NUMBER,
  BAY_FLOOR_RISE,
  BAY_NUMBER,
  bayFloorSpot,
  buildBayFloorNumber,
  buildBayNumber,
  buildGateBoard,
  buildGateFrame,
  buildGatePost,
  buildPadBoard,
  buildParcel,
  buildSkittle,
  GATE_BOARD,
  GATE_FRAME,
  GATE_MASTS,
  GATE_NUMBER,
  GATE_POSTS,
  gateMiddle,
  gateRowPlace,
  LOOK_PAINT,
  PAD_BOARD,
  PAD_NUMBER,
  padBoardSpot,
  PARCEL,
  PARCEL_ON_KART,
  PIECE_LOOKS,
  SKITTLE,
} from "./pieces";

const NUMBERS = Array.from({ length: 111 }, (_, n) => String(n));
/** The right hand of someone who reads a face that looks out along +z, and of someone who reads one that looks out along -z. */
const READING_PLUS_Z = rightOf(new THREE.Vector3(0, 0, 1));
const READING_MINUS_Z = rightOf(new THREE.Vector3(0, 0, -1));

/** Whether a number's ink lies inside its board with at least `margin` all round. */
function fits(board: THREE.Box3, ink: THREE.Box3, margin: number): boolean {
  return ink.min.x >= board.min.x + margin && ink.max.x <= board.max.x - margin && ink.min.y >= board.min.y + margin && ink.max.y <= board.max.y - margin;
}

describe("the looks of a number", () => {
  it("is dark on a pale board, faded grey once tried, and dark on gold when it glows", () => {
    expect(PIECE_LOOKS).toEqual(["plain", "tried", "glow"]);
    expect(LOOK_PAINT.plain).toEqual({ board: GAME_PIECES.board, ink: GAME_PIECES.ink });
    expect(LOOK_PAINT.tried).toEqual({ board: GAME_PIECES.triedBoard, ink: GAME_PIECES.triedInk });
    expect(LOOK_PAINT.glow).toEqual({ board: GAME_PIECES.litBoard, ink: GAME_PIECES.ink });
  });

  it("writes every number a game can ask for big enough to read from a kart", () => {
    const signs: [string, SignSize, number][] = [
      ["gate", GATE_NUMBER, 0.6],
      ["bay", BAY_NUMBER, 0.5],
      ["pad", PAD_NUMBER, 0.5],
    ];
    for (const [name, sign, least] of signs) {
      expect(sign.size, name).toBeGreaterThanOrEqual(least);
      expect(sign.weight / sign.size, name).toBeGreaterThan(0.09);
      expect(sign.weight / sign.size, name).toBeLessThan(0.14);
    }
  });
});

describe("a row of number gates", () => {
  const frame = buildGateFrame();
  const post = buildGatePost();
  const frameCorners = corners(frame);
  const beamBottom = GATE_FRAME.beam - GATE_FRAME.beamHigh / 2;
  const boardBottom = GATE_BOARD.middle - GATE_BOARD.height / 2;
  const boardTop = GATE_BOARD.middle + GATE_BOARD.height / 2;

  it("is painted and lit", () => {
    ready(frame);
    ready(post);
    for (const look of PIECE_LOOKS) ready(buildGateBoard("7", look));
  });

  it("stands each gate where the game counts it: its middle where a kart is that goes through the middle of the gate", () => {
    GATE_ROWS.forEach((along, row) => {
      const place = gateRowPlace(row);
      const middle = roadSpot(along, 0);
      expect(place.x).toBeCloseTo(middle.x, 9);
      expect(place.z).toBeCloseTo(middle.z, 9);
      expect(place.yaw).toBeCloseTo(middle.yaw, 9);
      expect(place.y).toBeCloseTo(CANYON_ROADS.support(middle.x, middle.z), 9);
      GATE_OFFSETS.forEach((offset, gate) => {
        const spot = roadSpot(along, offset);
        const local = new THREE.Vector3(spot.x - place.x, 0, spot.z - place.z).applyAxisAngle(UP, -place.yaw);
        expect(gateMiddle(gate)).toBeCloseTo(local.x, 6);
        expect(local.z).toBeCloseTo(0, 6);
      });
    });
  });

  it("puts a post or a mast on every edge of every gate and nowhere else, so the room between two of them is one gate", () => {
    const edges = [...new Set(GATE_OFFSETS.flatMap((_, gate) => [gateMiddle(gate) - GATES.reach, gateMiddle(gate) + GATES.reach]).map((x) => x.toFixed(6)))].map(Number).sort((a, b) => a - b);
    expect([...GATE_MASTS].sort((a, b) => a - b)).toEqual([edges[0], edges[edges.length - 1]]);
    expect([...GATE_POSTS.at].sort((a, b) => a - b)).toEqual(edges.slice(1, -1));
    // The masts stand in the sand and hold up the beam.
    for (const x of GATE_MASTS) {
      const mast = frameCorners.filter((p) => Math.abs(p.x - x) <= GATE_FRAME.mast + 1e-6 && p.y < beamBottom);
      expect(bounds(mast).min.y).toBeLessThan(-0.25);
      expect(paintedIn(frame, GAME_PIECES.gate, GAME_PIECES.gateBand).filter((p) => Math.abs(p.x - x) <= GATE_FRAME.mast + 1e-6 && p.y > 0 && p.y < beamBottom).length).toBeGreaterThan(20);
    }
    // Under the beam and between the masts there is nothing of the frame but what holds the boards.
    const inside = frameCorners.filter((p) => Math.abs(p.x) < Math.max(...GATE_MASTS) - GATE_FRAME.mast - 0.01);
    expect(bounds(inside).min.y).toBeGreaterThanOrEqual(boardTop - 0.01);
    // A hinge on the underside of the beam for each post to hang from.
    for (const x of GATE_POSTS.at) {
      expect(paintedIn(frame, TRACK.metalDark).filter((p) => Math.abs(p.x - x) < 0.2 && p.y <= beamBottom + 1e-6).length).toBeGreaterThan(0);
    }
  });

  it("hangs each post from its hinge under the beam, soft and banded, with its foot clear of the road so it can swing", () => {
    const all = corners(post);
    const box = bounds(all);
    expect(GATE_POSTS.top).toBeCloseTo(beamBottom, 9);
    expect(box.max.y).toBeLessThanOrEqual(1e-6);
    expect(box.max.y).toBeGreaterThan(-0.05);
    expect(box.min.y).toBeCloseTo(GATE_POSTS.foot - GATE_POSTS.top, 5);
    expect(GATE_POSTS.foot).toBeGreaterThan(0.1);
    expect(GATE_POSTS.foot).toBeLessThan(0.35);
    expect(reach(all)).toBeLessThanOrEqual(GATE_POSTS.radius + 1e-6);
    expect(reach(all)).toBeGreaterThan(0.15);
    const bands = facesOf(post)
      .filter((face) => face.is(GAME_PIECES.gate) || face.is(GAME_PIECES.gateBand))
      .sort((a, b) => a.middle.y - b.middle.y);
    expect(runs(bands.map((face) => face.is(GAME_PIECES.gate)))).toBeGreaterThanOrEqual(5);
    // The posts leave a kart room to go through the middle of a gate without touching either.
    expect(2 * GATES.reach - 2 * GATE_POSTS.radius).toBeGreaterThan(2.4);
  });

  it("hangs each gate's board over the middle of the gate from two straps, inside the gate and clear of the posts", () => {
    GATE_OFFSETS.forEach((_, gate) => {
      const middle = gateMiddle(gate);
      const straps = facesOf(frame).filter((face) => face.is(TRACK.metalDark) && Math.abs(face.middle.x - middle) < GATE_BOARD.width / 2 && face.middle.y > boardTop && face.middle.y < beamBottom);
      expect(straps.length).toBeGreaterThan(0);
      expect(Math.min(...straps.map((face) => face.middle.x))).toBeLessThan(middle - 0.2);
      expect(Math.max(...straps.map((face) => face.middle.x))).toBeGreaterThan(middle + 0.2);
    });
    expect(GATE_BOARD.width / 2 + GATE_BOARD.rim + GATE_POSTS.radius).toBeLessThan(GATES.reach);
    expect(boardTop).toBeLessThan(beamBottom);
  });

  it("keeps its boards and its beam well over the chase camera, wherever a kart goes through a row", () => {
    let under = 0;
    GATE_ROWS.forEach((along, row) => {
      const place = gateRowPlace(row);
      for (const offset of [-4.3, -3.2, -1.6, 0, 1.6, 3.2, 4.3]) {
        for (let past = 0; past <= 9; past += 0.25) {
          const kart = parkedKart(roadSpot(along + past, offset), CANYON_ROADS);
          const shot = chaseShot(kart, kart.yaw, CANYON_ROADS, newShot());
          const local = new THREE.Vector3(shot.x - place.x, 0, shot.z - place.z).applyAxisAngle(UP, -place.yaw);
          if (Math.abs(local.z) > 0.6) continue;
          under++;
          expect(shot.y - place.y, `row ${row}, ${offset} to the right`).toBeLessThan(boardBottom - 0.6);
        }
      }
    });
    expect(under).toBeGreaterThan(GATE_ROWS.length * 7);
  });

  it("stands its masts on the ground at both edges of the road, with nothing solid in the row's way", () => {
    GATE_ROWS.forEach((_, row) => {
      const place = gateRowPlace(row);
      const inWorld = standingAt(place);
      for (const x of GATE_MASTS) {
        const foot = inWorld(new THREE.Vector3(x, 0, 0));
        const ground = CANYON_ROADS.ground(foot.x, foot.z) - place.y;
        expect(ground, `row ${row}`).toBeGreaterThan(-0.3);
        expect(ground, `row ${row}`).toBeLessThan(0.5);
      }
      const ends = GATE_MASTS.map((x) => inWorld(new THREE.Vector3(x, 0, 0)));
      for (const round of CANYON_ROADS.obstacles) {
        const along = new THREE.Vector2(ends[1].x - ends[0].x, ends[1].z - ends[0].z);
        const t = Math.min(1, Math.max(0, new THREE.Vector2(round.x - ends[0].x, round.z - ends[0].z).dot(along) / along.lengthSq()));
        const gap = Math.hypot(round.x - (ends[0].x + along.x * t), round.z - (ends[0].z + along.y * t));
        expect(gap, `row ${row}`).toBeGreaterThan(round.reach + GATE_FRAME.mast + 0.3);
      }
    });
  });

  it("draws its masts just where Sum Gates has them solid to a kart, and just as thick", () => {
    expect(GATE_FRAME.mast).toBe(GATE_MAST_RADIUS);
    GATE_ROWS.forEach((_, row) => {
      const inWorld = standingAt(gateRowPlace(row));
      for (const x of GATE_MASTS) {
        const foot = inWorld(new THREE.Vector3(x, 0, 0));
        expect(GATE_MAST_ROUNDS.some((round) => Math.hypot(round.x - foot.x, round.z - foot.z) < 1e-6), `row ${row}, mast at ${x}`).toBe(true);
      }
    });
  });

  it("is violet banded with cream, so it stands out from the road, the sand and the sky", () => {
    expect(paintedIn(frame, GAME_PIECES.gate).length).toBeGreaterThan(0);
    expect(paintedIn(frame, GAME_PIECES.gateBand).length).toBeGreaterThan(0);
    for (const x of GATE_MASTS) {
      const bands = facesOf(frame)
        .filter((face) => Math.abs(face.middle.x - x) < GATE_FRAME.mast && face.middle.y > 0 && face.middle.y < beamBottom && (face.is(GAME_PIECES.gate) || face.is(GAME_PIECES.gateBand)))
        .sort((a, b) => a.middle.y - b.middle.y);
      expect(runs(bands.map((face) => face.is(GAME_PIECES.gate)))).toBeGreaterThanOrEqual(5);
    }
  });

  it.each(PIECE_LOOKS)("shows a number on a board in its look: %s", (look) => {
    const board = buildGateBoard("42", look);
    expect(paintedIn(board, LOOK_PAINT[look].board).length).toBeGreaterThan(0);
    expect(paintedIn(board, LOOK_PAINT[look].ink).length).toBeGreaterThan(0);
    expect(paintedIn(board, GAME_PIECES.boardRim).length).toBeGreaterThan(0);
    const others = PIECE_LOOKS.filter((other) => LOOK_PAINT[other].board !== LOOK_PAINT[look].board);
    for (const other of others) expect(paintedIn(board, LOOK_PAINT[other].board)).toHaveLength(0);
  });

  it("writes its number on both faces of its board, the right way round whichever way a kart comes through", () => {
    for (const text of ["7", "18", "100"]) {
      const board = buildGateBoard(text, "plain");
      const ink = paintedIn(board, GAME_PIECES.ink);
      // A kart comes up to the gate from -z, driving along +z, and sees the face that looks back at it.
      expect(reads(ink.filter((p) => p.z < 0), READING_MINUS_Z, UP, text, GATE_NUMBER), text).toBe(true);
      expect(reads(ink.filter((p) => p.z > 0), READING_PLUS_Z, UP, text, GATE_NUMBER), text).toBe(true);
      for (const face of facesOf(board).filter((f) => f.is(GAME_PIECES.ink))) expect(Math.abs(face.looks.z)).toBeGreaterThan(0.99);
      for (const face of facesOf(board).filter((f) => f.is(GAME_PIECES.ink))) expect(Math.sign(face.looks.z)).toBe(Math.sign(face.middle.z));
    }
  });

  it("fits every number from 0 to 110 on its board with room all round, standing just proud of it", () => {
    for (const text of NUMBERS) {
      const board = buildGateBoard(text, "plain");
      const panel = bounds(paintedIn(board, GAME_PIECES.board));
      const ink = bounds(paintedIn(board, GAME_PIECES.ink));
      expect(fits(panel, ink, 0.1), text).toBe(true);
      expect(ink.max.z - panel.max.z, text).toBeGreaterThan(0.002);
      expect(ink.max.z - panel.max.z, text).toBeLessThan(0.02);
      expect(panel.min.z - ink.min.z, text).toBeGreaterThan(0.002);
    }
    const seven = buildGateBoard("7", "plain");
    const panel = bounds(paintedIn(seven, GAME_PIECES.board));
    expect(panel.max.x - panel.min.x).toBeCloseTo(GATE_BOARD.width, 5);
    // The panel stands proud of its rim on both faces, so the two never flicker against each other.
    const rim = bounds(paintedIn(seven, GAME_PIECES.boardRim));
    expect(panel.max.z - rim.max.z).toBeGreaterThan(0.004);
    expect(rim.min.z - panel.min.z).toBeGreaterThan(0.004);
    expect(rim.max.x - panel.max.x).toBeCloseTo(GATE_BOARD.rim, 5);
    expect(rim.max.y - panel.max.y).toBeCloseTo(GATE_BOARD.rim, 5);
    expect(panel.max.y - panel.min.y).toBeCloseTo(GATE_BOARD.height, 5);
    expect((panel.max.y + panel.min.y) / 2).toBeCloseTo(0, 5);
  });

  it("costs few triangles: the frame, a post, and a board with the costliest number", () => {
    expect(triangles(frame)).toBeLessThan(700);
    expect(triangles(post)).toBeLessThan(260);
    expect(Math.max(...NUMBERS.map((text) => triangles(buildGateBoard(text, "plain"))))).toBeLessThan(1100);
  });
});

describe("a skittle", () => {
  const skittle = buildSkittle();
  const all = corners(skittle);
  const box = bounds(all);
  const widthAt = (y: number) => Math.max(...all.filter((p) => Math.abs(p.y - y) < 0.03).map(out));
  const frontBumper = bounds(paintedIn(buildKart("milo"), KART_TRIM.cream).filter((p) => p.z > 0.6));

  it("is painted and lit", () => ready(skittle));

  it("stands on a flat round foot on the ground, about as tall as Milo sitting in his kart", () => {
    expect(box.min.y).toBeCloseTo(0, 6);
    expect(reach(all.filter((p) => p.y < 1e-6))).toBeGreaterThan(0.12);
    expect(box.max.y).toBeCloseTo(SKITTLE.height, 5);
    expect(SKITTLE.height).toBeGreaterThan(0.9);
    expect(SKITTLE.height).toBeLessThan(1.25);
  });

  it("is widest at the height of a kart's bumper, as wide as the bumper comes before it falls", () => {
    const widest = all.reduce((best, p) => (out(p) > out(best) ? p : best));
    expect(widest.y).toBeGreaterThan(frontBumper.min.y);
    expect(widest.y).toBeLessThan(frontBumper.max.y + 0.15);
    expect(Math.abs(out(widest) - SKITTLES.touch)).toBeLessThan(0.04);
  });

  it("narrows to a neck under a round head", () => {
    const neck = widthAt(SKITTLE.neckAt);
    expect(neck).toBeLessThan(widthAt(SKITTLE.headAt) - 0.03);
    expect(neck).toBeLessThan(reach(all) / 2);
    expect(SKITTLE.neckAt).toBeLessThan(SKITTLE.headAt);
    expect(SKITTLE.headAt).toBeLessThan(SKITTLE.height);
  });

  it("is white, with two red bands round its neck", () => {
    const red = paintedIn(skittle, GAME_PIECES.skittleBand);
    expect(red.length).toBeGreaterThan(0);
    expect(bounds(red).min.y).toBeGreaterThan(SKITTLE.neckAt - 0.2);
    expect(bounds(red).max.y).toBeLessThan(SKITTLE.headAt);
    expect(paintedIn(skittle, GAME_PIECES.skittle).length + red.length).toBe(all.length);
    const side = facesOf(skittle)
      .filter((face) => Math.abs(face.looks.y) < 0.95)
      .sort((a, b) => a.middle.y - b.middle.y);
    expect(runs(side.map((face) => face.is(GAME_PIECES.skittleBand)))).toBe(5);
  });

  it("stands apart from the skittles beside it in a row", () => {
    expect(2 * reach(all)).toBeLessThan(SKITTLE_LANE.gap - 0.5);
  });

  it("costs fewer than 300 triangles", () => {
    expect(triangles(skittle)).toBeLessThan(300);
  });
});

describe("a parcel on Milo's kart", () => {
  const parcel = buildParcel();
  const kart = buildKart("milo");
  const [px, py, pz] = PARCEL_ON_KART;
  const onKart = (p: THREE.Vector3) => p.clone().add(new THREE.Vector3(px, py, pz));
  const all = corners(parcel);
  const box = bounds(all);
  const paper = bounds(paintedIn(parcel, GAME_PIECES.paper, GAME_PIECES.paperDark));

  it("is painted and lit", () => ready(parcel));

  it("is a box of brown paper about the size of a shoebox, its foot at its origin", () => {
    expect(paper.max.x - paper.min.x).toBeCloseTo(PARCEL.width, 5);
    expect(paper.max.y - paper.min.y).toBeCloseTo(PARCEL.height, 5);
    expect(paper.max.z - paper.min.z).toBeCloseTo(PARCEL.depth, 5);
    expect(paper.min.y).toBeCloseTo(0, 6);
    expect(paper.max.x + paper.min.x).toBeCloseTo(0, 6);
    expect(paper.max.z + paper.min.z).toBeCloseTo(0, 6);
    for (const size of [PARCEL.width, PARCEL.height, PARCEL.depth]) {
      expect(size).toBeGreaterThan(0.14);
      expect(size).toBeLessThan(0.32);
    }
  });

  it("sits on the engine behind the seat, its foot on the top of the engine", () => {
    expect(box.min.y).toBeGreaterThan(-0.002);
    expect(topAt(kart, px, pz)).toBeCloseTo(py, 3);
  });

  it("goes into no part of the kart: not the seat's back, the engine, the exhaust, the whip or the bumper", () => {
    const space = bounds(all.map(onKart)).expandByScalar(-0.002);
    const touching = facesOf(kart).filter((face) => space.intersectsTriangle(new THREE.Triangle(...face.corners)));
    expect(touching).toHaveLength(0);
  });

  it("rides inside the kart's own length and width", () => {
    const tub = bounds(corners(kart).filter((p) => p.y < 0.4));
    const carried = bounds(all.map(onKart));
    expect(carried.min.z).toBeGreaterThan(tub.min.z);
    expect(carried.min.x).toBeGreaterThan(-0.3);
    expect(carried.max.x).toBeLessThan(0.3);
  });

  it("is tied with red string both ways round, crossing on its top under a bow", () => {
    const string = paintedIn(parcel, GAME_PIECES.string);
    const top = string.filter((p) => p.y > paper.max.y);
    expect(top.length).toBeGreaterThan(0);
    // Each way the string runs over the top from one edge to the other.
    expect(bounds(top).max.x - bounds(top).min.x).toBeGreaterThan(PARCEL.width);
    expect(bounds(top).max.z - bounds(top).min.z).toBeGreaterThan(PARCEL.depth);
    // A bow of two loops stands up out of the crossing, one loop to each side, small beside the parcel.
    const bow = bounds(string.filter((p) => p.y > paper.max.y + 0.02));
    expect(bow.max.y).toBeGreaterThan(paper.max.y + 0.04);
    expect(bow.min.x).toBeLessThan(-0.06);
    expect(bow.max.x).toBeGreaterThan(0.06);
    expect(bow.max.x - bow.min.x).toBeLessThan(0.8 * PARCEL.width);
    expect(bounds(string).min.y).toBeLessThan(0.01);
  });

  it("is a shade darker at its two ends than over its top and sides, so its shape reads", () => {
    const ends = facesOf(parcel).filter((face) => Math.abs(face.looks.x) > 0.99 && Math.abs(Math.abs(face.middle.x) - PARCEL.width / 2) < 1e-4);
    expect(new Set(ends.map((face) => Math.sign(face.middle.x)))).toEqual(new Set([-1, 1]));
    for (const face of ends) expect(face.is(GAME_PIECES.paperDark)).toBe(true);
    const rest = facesOf(parcel).filter((face) => face.is(GAME_PIECES.paper));
    expect(rest.length).toBeGreaterThan(0);
    for (const face of rest) expect(Math.abs(face.looks.x)).toBeLessThan(0.01);
  });

  it("has a label on its back, which the camera behind the kart sees: a stamp and lines, and no letter of any house", () => {
    const label = paintedIn(parcel, TRACK.white);
    expect(label.length).toBeGreaterThan(0);
    for (const p of label) expect(p.z).toBeLessThan(paper.min.z);
    expect(paper.min.z - bounds(label).max.z).toBeLessThan(0.01);
    const stamp = paintedIn(parcel, TRACK.boardRim);
    expect(stamp.length).toBeGreaterThan(0);
    for (const p of stamp) expect(p.z).toBeLessThan(bounds(label).min.z);
    const lines = facesOf(parcel).filter((face) => face.is(GAME_PIECES.ink));
    expect(lines.length).toBeGreaterThan(0);
    // Only a few straight lines: nothing so busy as a letter.
    expect(lines.length).toBeLessThanOrEqual(6);
    for (const face of facesOf(parcel).filter((f) => f.is(TRACK.white) || f.is(TRACK.boardRim) || f.is(GAME_PIECES.ink))) expect(face.looks.z).toBeLessThan(-0.99);
  });

  it("costs fewer than 400 triangles", () => {
    expect(triangles(parcel)).toBeLessThan(400);
  });
});

describe("the number on a bay's sign", () => {
  it.each(PIECE_LOOKS)("covers the face of the sign's board in its look: %s", (look) => {
    const plate = buildBayNumber("52", look);
    ready(plate);
    const face = bounds(paintedIn(plate, LOOK_PAINT[look].board));
    expect(face.max.x - face.min.x).toBeCloseTo(BAY_BOARD.width, 5);
    expect(face.max.y - face.min.y).toBeCloseTo(BAY_BOARD.height, 5);
    expect((face.max.y + face.min.y) / 2).toBeCloseTo(BAY_BOARD.middle, 5);
    expect(face.max.x + face.min.x).toBeCloseTo(0, 5);
    // Over the face of the board and never behind it, and only just in front.
    expect(bounds(corners(plate)).min.z).toBeGreaterThanOrEqual(BAY_BOARD.face - 1e-6);
    expect(bounds(corners(plate)).max.z).toBeLessThan(BAY_BOARD.face + 0.03);
    expect(paintedIn(plate, LOOK_PAINT[look].ink).length).toBeGreaterThan(0);
  });

  it("reads the right way round from the bay in front of it", () => {
    const plate = buildBayNumber("52", "plain");
    for (const spot of BAY_SIGNS) {
      const ink = paintedIn(plate, GAME_PIECES.ink).map(standingAt(spot));
      expect(reads(ink, rightOf(ahead(spot.yaw)), UP, "52", BAY_NUMBER)).toBe(true);
    }
  });

  it("fits every number from 0 to 110 on the board with room all round", () => {
    for (const text of NUMBERS) {
      const plate = buildBayNumber(text, "plain");
      expect(fits(bounds(paintedIn(plate, GAME_PIECES.board)), bounds(paintedIn(plate, GAME_PIECES.ink)), 0.08), text).toBe(true);
    }
  });

  it("costs fewer than 600 triangles with the costliest number", () => {
    expect(Math.max(...NUMBERS.map((text) => triangles(buildBayNumber(text, "plain"))))).toBeLessThan(600);
  });
});

describe("the number painted on the floor of each bay", () => {
  it.each(PIECE_LOOKS)("is a patch of paint in the look of the number on the bay's sign, with the number on it: %s", (look) => {
    const floor = buildBayFloorNumber("52", look);
    ready(floor);
    const patch = bounds(paintedIn(floor, LOOK_PAINT[look].board));
    expect(patch.max.x - patch.min.x).toBeCloseTo(BAY_FLOOR.width, 5);
    expect(patch.max.z - patch.min.z).toBeCloseTo(BAY_FLOOR.length, 5);
    expect(patch.max.x + patch.min.x).toBeCloseTo(0, 5);
    expect(patch.max.z + patch.min.z).toBeCloseTo(0, 5);
    expect(paintedIn(floor, LOOK_PAINT[look].ink).length).toBeGreaterThan(0);
  });

  it("lies flat, a coat of paint facing the sky with the number just over the patch", () => {
    const floor = buildBayFloorNumber("108", "plain");
    const all = bounds(corners(floor));
    expect(all.min.y).toBeGreaterThanOrEqual(-1e-6);
    expect(all.max.y).toBeLessThan(0.01);
    for (const face of facesOf(floor)) expect(face.looks.y).toBeGreaterThan(0.99);
    expect(bounds(paintedIn(floor, GAME_PIECES.ink)).min.y).toBeGreaterThan(bounds(paintedIn(floor, GAME_PIECES.board)).max.y);
  });

  it("has room for every number from 0 to 110 on its patch, with some to spare all round", () => {
    for (const text of NUMBERS) {
      const floor = buildBayFloorNumber(text, "plain");
      const patch = bounds(paintedIn(floor, GAME_PIECES.board));
      const ink = bounds(paintedIn(floor, GAME_PIECES.ink));
      const spare = Math.min(ink.min.x - patch.min.x, patch.max.x - ink.max.x, ink.min.z - patch.min.z, patch.max.z - ink.max.z);
      expect(spare, text).toBeGreaterThan(0.12);
    }
  });

  it("is big enough to read from high over the apron: taller than a kart is wide, and as wide as two thirds of the bay", () => {
    const ink = bounds(paintedIn(buildBayFloorNumber("8", "plain"), GAME_PIECES.ink));
    expect(ink.max.z - ink.min.z).toBeGreaterThan(1.3);
    expect(BAY_FLOOR.width).toBeGreaterThan((CANYON_PARK.bays[0].halfWidth * 2 * 2) / 3);
  });

  it("lies in the middle of each bay over the car park's paint, inside the lines of the bay, with room before and behind it", () => {
    CANYON_PARK.bays.forEach((bay, i) => {
      const spot = bayFloorSpot(i);
      expect(spot.x).toBeCloseTo(bay.x, 9);
      expect(spot.z).toBeCloseTo(bay.z, 9);
      expect(spot.y).toBeGreaterThanOrEqual(PAINT_TOP);
      expect(spot.y).toBeLessThan(PAINT_TOP + 0.01);
      for (const corner of paintedIn(buildBayFloorNumber("100", "plain"), GAME_PIECES.board).map(standingAt(spot))) {
        // In the bay's own terms: how far in from its middle, and how far to one side.
        const dx = corner.x - bay.x;
        const dz = corner.z - bay.z;
        const along = dx * Math.sin(bay.yaw) + dz * Math.cos(bay.yaw);
        const across = dx * Math.cos(bay.yaw) - dz * Math.sin(bay.yaw);
        expect(Math.abs(across)).toBeLessThan(bay.halfWidth - PARK_PAINT.line / 2 - 0.1);
        expect(Math.abs(along)).toBeLessThan(bay.halfDepth - 1);
      }
    });
  });

  it("lies the same height over the ground a kart stands on in every bay, so a camera can find it from the ground alone", () => {
    CANYON_PARK.bays.forEach(({ x, z }, i) => expect(bayFloorSpot(i).y).toBeCloseTo(CANYON_PARK.world.support(x, z) + BAY_FLOOR_RISE, 9));
    expect(BAY_FLOOR_RISE).toBeGreaterThan(0);
    expect(BAY_FLOOR_RISE).toBeLessThan(0.05);
  });

  it("reads the right way round to a driver coming into the bay, its top further in", () => {
    const floor = buildBayFloorNumber("52", "plain");
    CANYON_PARK.bays.forEach((bay, i) => {
      const ink = paintedIn(floor, GAME_PIECES.ink).map(standingAt(bayFloorSpot(i)));
      const inward = ahead(bay.yaw);
      expect(reads(ink, rightOf(inward.clone().negate()), inward, "52", BAY_FLOOR_NUMBER)).toBe(true);
    });
  });

  it("costs fewer than 600 triangles with the costliest number", () => {
    expect(Math.max(...NUMBERS.map((text) => triangles(buildBayFloorNumber(text, "plain"))))).toBeLessThan(600);
  });
});

describe("the board behind each landing pad", () => {
  const pads = CANYON_JUMP.pads.map((_, pad) => pad);
  const north = JUMP_STRIP.z - JUMP_STRIP.halfWidth;

  it("is painted and lit", () => {
    for (const look of PIECE_LOOKS) ready(buildPadBoard("10", 0, look));
  });

  it("stands behind the middle of its pad, just off the strip, facing across it", () => {
    for (const pad of pads) {
      const spot = padBoardSpot(pad);
      expect(spot.x).toBeCloseTo(CANYON_JUMP.pads[pad], 9);
      expect(spot.z).toBeLessThan(north - 0.3);
      expect(spot.z).toBeGreaterThan(north - 1.5);
      expect(ahead(spot.yaw).z).toBeGreaterThan(0.999);
      expect(spot.y).toBeCloseTo(CANYON_ROADS.ground(spot.x, spot.z), 9);
    }
  });

  it("is narrower than its pad, so the boards stand apart", () => {
    const board = bounds(corners(buildPadBoard("100", 0, "plain")));
    expect(board.max.x - board.min.x).toBeLessThan(JUMP_STRIP.padLength - 0.4);
  });

  it("holds its board on a post that stands in the sand, over the wheels of a kart that lands short of it", () => {
    const board = buildPadBoard("6", 3, "plain");
    const panel = bounds(paintedIn(board, GAME_PIECES.board));
    const rim = bounds(paintedIn(board, ROAD.pads[3]));
    expect(panel.max.z - rim.max.z).toBeGreaterThan(0.004);
    expect(rim.max.x - panel.max.x).toBeCloseTo(PAD_BOARD.rim, 5);
    expect(panel.min.y - rim.min.y).toBeCloseTo(PAD_BOARD.rim, 5);
    expect((panel.max.y + panel.min.y) / 2).toBeCloseTo(PAD_BOARD.middle, 5);
    expect(panel.min.y).toBeGreaterThan(0.7);
    expect(panel.max.y).toBeLessThan(2.4);
    expect(bounds(corners(board)).min.y).toBeLessThan(-0.25);
  });

  it.each(PIECE_LOOKS)("is rimmed in its own pad's colour and no other, in any look: %s", (look) => {
    for (const pad of pads) {
      const board = buildPadBoard(String(pad + 1), pad, look);
      expect(paintedIn(board, ROAD.pads[pad]).length, `pad ${pad}`).toBeGreaterThan(0);
      for (const other of ROAD.pads.filter((colour) => colour !== ROAD.pads[pad])) expect(paintedIn(board, other)).toHaveLength(0);
      expect(paintedIn(board, LOOK_PAINT[look].board).length).toBeGreaterThan(0);
      expect(paintedIn(board, LOOK_PAINT[look].ink).length).toBeGreaterThan(0);
    }
  });

  it("reads the right way round from across the strip", () => {
    for (const pad of pads) {
      const spot = padBoardSpot(pad);
      const ink = paintedIn(buildPadBoard("20", pad, "plain"), GAME_PIECES.ink).map(standingAt(spot));
      expect(reads(ink, rightOf(ahead(spot.yaw)), UP, "20", PAD_NUMBER)).toBe(true);
    }
  });

  it("fits every number from 0 to 110 on its board with room all round", () => {
    for (const text of NUMBERS) {
      const board = buildPadBoard(text, 0, "plain");
      expect(fits(bounds(paintedIn(board, GAME_PIECES.board)), bounds(paintedIn(board, GAME_PIECES.ink)), 0.08), text).toBe(true);
    }
  });

  it("stands clear of everything solid", () => {
    for (const pad of pads) {
      const spot = padBoardSpot(pad);
      for (const round of CANYON_ROADS.obstacles) expect(Math.hypot(round.x - spot.x, round.z - spot.z), `pad ${pad}`).toBeGreaterThan(round.reach + PAD_BOARD.width / 2);
    }
  });

  it("costs fewer than 700 triangles with the costliest number", () => {
    expect(Math.max(...NUMBERS.map((text) => triangles(buildPadBoard(text, 0, "plain"))))).toBeLessThan(700);
  });
});

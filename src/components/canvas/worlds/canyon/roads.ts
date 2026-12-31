/**
 * The roads of Turbo Canyon as flat paint: the circuit with its lines, kerbs
 * and dashes, the pit lane, and the paved grounds of the three games played
 * off the circuit. All of it lies level, a finger's width above the desert
 * floor, and is drawn as one piece. No React in here: only shapes.
 */
import * as THREE from "three";
import { CIRCUIT_TRACK, GRID, LAP_LENGTH, LAP_MARKS, roadSpot } from "@/game/world/canyon/circuit";
import { bayX } from "@/game/world/canyon/layout";
import { CAR_PARK, CIRCUIT, JUMP_STRIP, KART_BAY, PAVED, PIT_LANE, SKITTLE_LANE, jumpLineX, jumpPadX } from "@/game/world/canyon/sites";
import { BASE_HEIGHT } from "@/game/world/canyon/terrain";
import { bendAt, wrapAlong } from "@/game/world/track";
import { flatGlyph } from "../../minigames/glyphs";
import { ROAD } from "./palette";

/** How far above the level ground the tarmac lies, and how far above the tarmac the marks painted over it. */
export const ROAD_LIFT = 0.02;
export const PAINT_LIFT = 0.01;

const TARMAC_TOP = BASE_HEIGHT + ROAD_LIFT;
/** How high the marks painted on the roads lie. */
export const PAINT_TOP = TARMAC_TOP + PAINT_LIFT;
const HALF = CIRCUIT.halfWidth;

type Point = readonly [x: number, z: number];

/** A brush for flat paint: every shape it lays is level, faces the sky and is one colour. */
class Brush {
  private readonly positions: number[] = [];
  private readonly colours: number[] = [];
  private readonly colour = new THREE.Color();

  /** A triangle at a height, its corners in any order. */
  triangle(a: Point, b: Point, c: Point, y: number, colour: string): void {
    // Seen from above, the corners have to go round the way that shows the top.
    const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
    const [second, third] = up ? [b, c] : [c, b];
    this.positions.push(a[0], y, a[1], second[0], y, second[1], third[0], y, third[1]);
    this.colour.set(colour);
    for (let corner = 0; corner < 3; corner++) this.colours.push(this.colour.r, this.colour.g, this.colour.b);
  }

  /** A four-cornered patch, its corners given going round it. */
  quad(a: Point, b: Point, c: Point, d: Point, y: number, colour: string): void {
    this.triangle(a, b, c, y, colour);
    this.triangle(a, c, d, y, colour);
  }

  /** A patch with its sides along the compass. */
  rect(west: number, east: number, north: number, south: number, y: number, colour: string): void {
    this.quad([west, north], [east, north], [east, south], [west, south], y, colour);
  }

  /** A letter or a number centred on a spot, its top to the north. `size` is its height and `weight` half the width of a stroke. */
  write(text: string, size: number, weight: number, x: number, z: number, y: number, colour: string): void {
    const glyph = flatGlyph(text, size, weight);
    const corners = glyph.attributes.position;
    const corner = (i: number): Point => [corners.getX(i) + x, corners.getZ(i) + z];
    for (let i = 0; i < corners.count; i += 3) this.triangle(corner(i), corner(i + 1), corner(i + 2), y, colour);
    glyph.dispose();
  }

  build(): THREE.BufferGeometry {
    const count = this.positions.length / 3;
    const normals = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) normals[i * 3 + 1] = 1;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colours, 3));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

// ---------------------------------------------------------------------------
// The circuit
// ---------------------------------------------------------------------------

/** About how long a block of a kerb is. */
const BLOCK_LENGTH = 1.5;
/** How many blocks go round the lap: a whole number of fours, a dash down the middle being two blocks long and the gap after it two more. */
const BLOCKS = 4 * Math.round(LAP_LENGTH / (4 * BLOCK_LENGTH));

/** The marks painted on the circuit, in metres. */
export const ROAD_MARKS = {
  /** How wide the white line along each edge of a straight is, and the kerb along each edge of a bend. */
  line: 0.45,
  kerb: 0.9,
  /** How long a block of a kerb is. */
  block: LAP_LENGTH / BLOCKS,
  /** How wide a dash down the middle is. */
  dash: 0.4,
  /** The side of a square of the start line. */
  chequer: 1,
  /** How wide the stripe across the road is at each of the other places a lap is counted. */
  stripe: 0.7,
  /** A place on the starting grid: how far ahead of its middle the bar across its front is, how far to either side of its middle the bar reaches, how far back from the bar the arm at either end runs, and how far behind the last places the dashes down the middle begin. */
  gridAhead: 1.4,
  gridHalf: 0.42,
  gridArm: 0.9,
  gridBehind: 1.6,
} as const;

/**
 * The arrows that show the way round, one in each lane: how far round the lap
 * each one's point is (about every thirty metres, placed to keep well clear of
 * the start line, the grid behind it, the stripes a lap is counted by, and the
 * run-up to each row of number gates, where an arrow might seem to point a
 * child to one of the gates), how far from the middle of the road the middle
 * of each lane is, how far back and out each arm sweeps from the point, and
 * how thick an arm is along the road.
 */
export const CIRCUIT_ARROWS = {
  along: [16, 51, 79, 114, 149, 174, 209, 240, 275, 302, 337, 372],
  lane: 2.15,
  back: 1.8,
  out: 1.2,
  thick: 0.7,
} as const;

/** A road that turns at least this sharply, as one over the radius of the bend, has kerbs. */
const KERB_BEND = 0.02;
/** How wide the lines of a place on the grid are. */
const GRID_LINE = 0.18;
/** How many places at the front of the grid have lines in full white: two rows of five. */
const GRID_BRIGHT = 10;

/** Which block of the lap a distance round it falls in. */
const blockAt = (along: number) => Math.floor(wrapAlong(CIRCUIT_TRACK, along) / ROAD_MARKS.block);

/** Whether a block is part of a bend. */
const bends = (block: number) => Math.abs(bendAt(CIRCUIT_TRACK, (block + 0.5) * ROAD_MARKS.block)) > KERB_BEND;

/** Whether the road has kerbs at a distance round the lap: it does round every bend, a whole block at a time. */
export function kerbed(along: number): boolean {
  return bends(blockAt(along));
}

/** A patch of the circuit between two distances round the lap and two distances across it. */
function roadPatch(brush: Brush, from: number, to: number, left: number, right: number, y: number, colour: string): void {
  const corner = (along: number, side: number): Point => {
    const spot = roadSpot(along, side);
    return [spot.x, spot.z];
  };
  brush.quad(corner(from, left), corner(to, left), corner(to, right), corner(from, right), y, colour);
}

/** An arrow painted on the circuit, its point a distance round the lap and a distance across the road, pointing the way the karts race. */
function roadArrow(brush: Brush, tip: number, middle: number): void {
  const { back, out, thick } = CIRCUIT_ARROWS;
  const corner = (along: number, side: number): Point => {
    const spot = roadSpot(along, side);
    return [spot.x, spot.z];
  };
  for (const arm of [-1, 1]) {
    const end = middle + arm * out;
    brush.quad(corner(tip, middle), corner(tip - back, end), corner(tip - back - thick, end), corner(tip - thick, middle), PAINT_TOP, ROAD.line);
  }
}

function paintCircuit(brush: Brush): void {
  const { line, kerb, block, dash, chequer, stripe, gridAhead, gridHalf, gridArm, gridBehind } = ROAD_MARKS;
  // The road in bands from its left edge to its right. Every block is cut into
  // the same bands, so that no corner of one lies part way along the side of another.
  const across = [-HALF, -HALF + line, -HALF + kerb, -dash / 2, dash / 2, HALF - kerb, HALF - line, HALF];
  const rows: Point[][] = [];
  for (let k = 0; k < BLOCKS; k++) {
    rows.push(
      across.map((side) => {
        const spot = roadSpot(k * block, side);
        return [spot.x, spot.z];
      }),
    );
  }
  // The dashes down the middle stop short of the starting grid, where karts stand down the middle as well.
  const gridBack = LAP_LENGTH + GRID[GRID.length - 1].along - gridBehind;
  for (let k = 0; k < BLOCKS; k++) {
    const near = rows[k];
    // The last block ends exactly where the first began.
    const far = rows[(k + 1) % BLOCKS];
    const bend = bends(k);
    // Two blocks of dash and two of gap; and no half dash in front of the grid.
    const dash = k % 4 < 2 && (k - (k % 4) + 2) * block < gridBack;
    const kerbColour = k % 2 === 0 ? ROAD.kerbRed : ROAD.kerbWhite;
    const colours = [
      bend ? kerbColour : ROAD.line,
      bend ? kerbColour : ROAD.tarmac,
      ROAD.tarmac,
      dash ? ROAD.dash : ROAD.tarmac,
      ROAD.tarmac,
      bend ? kerbColour : ROAD.tarmac,
      bend ? kerbColour : ROAD.line,
    ];
    colours.forEach((colour, band) => brush.quad(near[band], far[band], far[band + 1], near[band + 1], TARMAC_TOP, colour));
  }

  // The start line: two rows of squares right across the road.
  const squares = Math.round((HALF * 2) / chequer);
  for (let row = 0; row < 2; row++) {
    for (let column = 0; column < squares; column++) {
      const left = -HALF + column * chequer;
      roadPatch(brush, (row - 1) * chequer, row * chequer, left, left + chequer, PAINT_TOP, (row + column) % 2 === 0 ? ROAD.dark : ROAD.line);
    }
  }

  // A stripe at each of the other places a lap is counted, from kerb to kerb.
  for (const mark of LAP_MARKS.slice(1)) roadPatch(brush, mark - stripe / 2, mark + stripe / 2, -HALF + kerb, HALF - kerb, PAINT_TOP, ROAD.line);

  // An arrow in each lane every so often, all the way round, to show the way.
  for (const tip of CIRCUIT_ARROWS.along) for (const side of [-1, 1]) roadArrow(brush, tip, side * CIRCUIT_ARROWS.lane);

  // The places of the starting grid: a bar across the front of each, and a short arm back from either end, open behind for the kart.
  for (const [i, slot] of GRID.entries()) {
    // The front rows show where to line up; a hundred more in full white would be the brightest thing for a long way.
    const white = i < GRID_BRIGHT ? ROAD.line : ROAD.grid;
    const front = slot.along + gridAhead;
    roadPatch(brush, front - GRID_LINE / 2, front + GRID_LINE / 2, slot.side - gridHalf - GRID_LINE / 2, slot.side + gridHalf + GRID_LINE / 2, PAINT_TOP, white);
    for (const side of [-1, 1]) {
      const middle = slot.side + side * gridHalf;
      roadPatch(brush, front - gridArm, front - GRID_LINE / 2, middle - GRID_LINE / 2, middle + GRID_LINE / 2, PAINT_TOP, white);
    }
  }
}

// ---------------------------------------------------------------------------
// The pit lane
// ---------------------------------------------------------------------------

/** The bay painted where Milo's kart waits: how far it reaches ahead of and behind the kart's middle, and to either side, and how wide its lines are. */
export const KART_BOX = { halfLength: 1.6, halfWidth: 1.2, line: 0.16 } as const;

function paintPitLane(brush: Brush): void {
  brush.rect(PIT_LANE.west, PIT_LANE.east, PIT_LANE.north, PIT_LANE.south, TARMAC_TOP, ROAD.pit);
  // The kart points east: a line behind it and one down each side, and the front left open to drive out of.
  const { halfLength, halfWidth, line } = KART_BOX;
  const back = KART_BAY.x - halfLength;
  brush.rect(back - line / 2, back + line / 2, KART_BAY.z - halfWidth - line / 2, KART_BAY.z + halfWidth + line / 2, PAINT_TOP, ROAD.bay);
  for (const side of [-1, 1]) {
    const middle = KART_BAY.z + side * halfWidth;
    brush.rect(back + line / 2, KART_BAY.x + halfLength, middle - line / 2, middle + line / 2, PAINT_TOP, ROAD.bay);
  }
}

// ---------------------------------------------------------------------------
// The jump strip
// ---------------------------------------------------------------------------

/**
 * The marks of the jump strip: how wide the line along each of its sides is
 * and the lines across it to start from, and where the number of each start
 * line is written, how tall, and how heavy its strokes. The numbers are on
 * the south side of the strip, where the game is watched from, clear of a
 * kart on its middle line.
 */
export const JUMP_PAINT = { edge: 0.2, line: 0.24, numeralZ: JUMP_STRIP.z + 1.9, numeralSize: 1.2, numeralWeight: 0.09 } as const;
/** How far short of its number a start line stops. */
const NUMERAL_ROOM = 0.12;

/** Where every start line of the jump strip is painted across it: from the line along its north side to just short of its number, and how high its paint lies. */
export function startLineSpan(): { north: number; south: number; top: number } {
  const { edge, numeralZ, numeralSize, numeralWeight } = JUMP_PAINT;
  return { north: JUMP_STRIP.z - JUMP_STRIP.halfWidth + edge, south: numeralZ - numeralSize / 2 - numeralWeight - NUMERAL_ROOM, top: PAINT_TOP };
}

function paintJumpStrip(brush: Brush): void {
  const { edge, line, numeralZ, numeralSize, numeralWeight } = JUMP_PAINT;
  const north = JUMP_STRIP.z - JUMP_STRIP.halfWidth;
  const south = JUMP_STRIP.z + JUMP_STRIP.halfWidth;
  const span = startLineSpan();
  brush.rect(JUMP_STRIP.west, JUMP_STRIP.east, north, south, TARMAC_TOP, ROAD.tarmac);
  brush.rect(JUMP_STRIP.west, JUMP_STRIP.east, north, north + edge, PAINT_TOP, ROAD.line);
  brush.rect(JUMP_STRIP.west, JUMP_STRIP.east, south - edge, south, PAINT_TOP, ROAD.line);
  for (let n = 1; n <= JUMP_STRIP.count; n++) {
    const x = jumpLineX(n);
    brush.rect(x - line / 2, x + line / 2, span.north, span.south, span.top, ROAD.line);
    brush.write(String(n), numeralSize, numeralWeight, x, numeralZ, PAINT_TOP, ROAD.line);
    const pad = jumpPadX(n);
    brush.rect(pad - JUMP_STRIP.padLength / 2, pad + JUMP_STRIP.padLength / 2, north + edge, south - edge, PAINT_TOP, ROAD.pads[n - 1]);
  }
}

// ---------------------------------------------------------------------------
// The car park
// ---------------------------------------------------------------------------

/** The marks of the car park: how wide the lines of its bays are, and the big P on its apron, to the left of a driver coming up to the bays. */
export const PARK_PAINT = { line: 0.2, sign: { x: CAR_PARK.x - 7.5, z: 2, size: 2.4, weight: 0.2 } } as const;

function paintCarPark(brush: Brush): void {
  const { line, sign } = PARK_PAINT;
  brush.rect(CAR_PARK.x - CAR_PARK.halfWidth, CAR_PARK.x + CAR_PARK.halfWidth, CAR_PARK.back, CAR_PARK.south, TARMAC_TOP, ROAD.tarmac);
  // One line along the back of the row, and one from it to the open front between every two bays and at each end.
  brush.rect(bayX(-0.5) - line / 2, bayX(CAR_PARK.bays - 0.5) + line / 2, CAR_PARK.back, CAR_PARK.back + line, PAINT_TOP, ROAD.bay);
  for (let k = 0; k <= CAR_PARK.bays; k++) {
    const x = bayX(k - 0.5);
    brush.rect(x - line / 2, x + line / 2, CAR_PARK.back + line, CAR_PARK.front, PAINT_TOP, ROAD.bay);
  }
  brush.write("P", sign.size, sign.weight, sign.x, sign.z, PAINT_TOP, ROAD.bay);
}

// ---------------------------------------------------------------------------
// The skittle lane
// ---------------------------------------------------------------------------

/**
 * The marks of the skittle lane: how wide the line along each of its sides
 * is, how far ahead of the waiting kart the line across the lane is and how
 * wide, and where the points of the three arrows down its middle are.
 */
export const LANE_PAINT = { edge: 0.2, lineAhead: 1.5, line: 0.24, arrows: [-3, 1, 5] } as const;
/** An arrow: how far back and out each of its two arms sweeps from its point, and how thick an arm is along the lane. */
const ARROW = { back: 1.3, out: 1.1, thick: 0.55 } as const;

function paintSkittleLane(brush: Brush): void {
  const { edge, lineAhead, line, arrows } = LANE_PAINT;
  const lane = PAVED[2];
  brush.rect(lane.west, lane.east, lane.north, lane.south, TARMAC_TOP, ROAD.tarmac);
  brush.rect(lane.west, lane.east, lane.north, lane.north + edge, PAINT_TOP, ROAD.line);
  brush.rect(lane.west, lane.east, lane.south - edge, lane.south, PAINT_TOP, ROAD.line);
  const start = SKITTLE_LANE.west + lineAhead;
  brush.rect(start - line / 2, start + line / 2, lane.north + edge, lane.south - edge, PAINT_TOP, ROAD.line);
  for (const tip of arrows) {
    for (const side of [-1, 1]) {
      const out = SKITTLE_LANE.z + side * ARROW.out;
      brush.quad([tip, SKITTLE_LANE.z], [tip - ARROW.back, out], [tip - ARROW.back - ARROW.thick, out], [tip - ARROW.thick, SKITTLE_LANE.z], PAINT_TOP, ROAD.line);
    }
  }
}

// ---------------------------------------------------------------------------
// All of it
// ---------------------------------------------------------------------------

function built(...paint: ((brush: Brush) => void)[]): THREE.BufferGeometry {
  const brush = new Brush();
  for (const lay of paint) lay(brush);
  return brush.build();
}

export const buildCircuit = () => built(paintCircuit);
export const buildPitLane = () => built(paintPitLane);
export const buildJumpStrip = () => built(paintJumpStrip);
export const buildCarPark = () => built(paintCarPark);
export const buildSkittleLane = () => built(paintSkittleLane);

/** Every road and paved ground of the canyon in one piece. */
export const buildRoads = () => built(paintCircuit, paintPitLane, paintJumpStrip, paintCarPark, paintSkittleLane);

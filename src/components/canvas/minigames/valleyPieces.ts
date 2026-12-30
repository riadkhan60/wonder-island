/**
 * The toys of the four games of Dino Valley: the halves of Stella's
 * eggshells, Rory's wooden dinosaurs and the boards their shadows fall on,
 * Benny's nibbled branches, and Annie's palettes and paint pots. Every piece
 * rests on y = 0, and what a child reads on it faces up.
 */
import * as THREE from "three";
import { DINO_KINDS, eggLook, type DinoKind, type EggPattern, type MixKind, type PaintKind } from "@/game/logic/minigames";
import { at, ball, cylinder, disc, extrude, merge, paint, paintGradient, part, rod, softBox, torus, type Vec3 } from "../lib/geometry";
import { GAME_DINOS, GAME_EGGS, GAME_MIXES, GAME_PAINTS, GAME_TOYS, MILO } from "../lib/palette";
import { dabMark, potPicture } from "./colourMarks";
import { DINO_OUTLINES, blobCorners, dinoBox, type Point } from "./dinoOutlines";
import { cached, shade } from "./pieceKit";

/** A flat shape through corners that are given in the plane of the mat: x to the right, y away from the child. */
function shapeOf(corners: readonly Point[]): THREE.Shape {
  return new THREE.Shape(corners.map(([x, y]) => new THREE.Vector2(x, y)));
}

/** A chunky piece cut out of a board: the shape lies flat, with its foot on y = 0. */
function slab(corners: readonly Point[], thickness: number, bevel: number): THREE.BufferGeometry {
  const solid = at(extrude(shapeOf(corners), thickness - bevel * 2, bevel, 4), { r: [-Math.PI / 2, 0, 0] });
  return solid.translate(0, thickness / 2, 0);
}

/** A shape painted flat on a board, at height `y`. Not coloured yet. */
function inlay(corners: readonly Point[], y: number): THREE.BufferGeometry {
  const geometry = new THREE.ShapeGeometry(shapeOf(corners));
  geometry.deleteAttribute("uv");
  return at(geometry, { r: [-Math.PI / 2, 0, 0], p: [0, y, 0] });
}

// ---------------------------------------------------------------------------
// Egg halves
// ---------------------------------------------------------------------------

/** An egg lying on the mat with its point away from the child. Measured from its middle. */
const EGG = {
  halfWidth: 0.5,
  halfHeight: 0.65,
  /** How much narrower the top is than the bottom. */
  point: 0.2,
  /** Where the crack runs, how deep its teeth are, and how many of them point up. */
  crack: 0.03,
  tooth: 0.075,
  teeth: 4,
  thickness: 0.17,
  bevel: 0.035,
};
export const EGG_TILE_HEIGHT = 0.14;
/** The dark hollow is this much bigger than the egg all round. */
const HOLLOW_GROWTH = 1.1;
/** The hollow ends this far below the crack, hidden under the bottom half. */
const HOLLOW_FOOT = EGG.crack - 0.06;

/** A corner of the outline of the egg, `turn` radians round from its right-hand side. */
function eggCorner(turn: number, grow = 1): Point {
  return [EGG.halfWidth * Math.cos(turn) * (1 - EGG.point * Math.sin(turn)) * grow, EGG.halfHeight * Math.sin(turn) * grow];
}

/** Half the width of the egg, `y` above its middle. */
function eggHalfWidth(y: number): number {
  const s = Math.max(-1, Math.min(1, y / EGG.halfHeight));
  return EGG.halfWidth * Math.sqrt(1 - s * s) * (1 - EGG.point * s);
}

/** The crack, from the left of the egg to the right: a row of teeth. */
function crackLine(): Point[] {
  const reach = eggHalfWidth(EGG.crack);
  const steps = EGG.teeth * 2;
  return Array.from({ length: steps + 1 }, (_, i): Point => {
    const y = i === 0 || i === steps ? EGG.crack : i % 2 === 1 ? EGG.crack + EGG.tooth : EGG.crack - EGG.tooth;
    return [-reach + (2 * reach * i) / steps, y];
  });
}

/** The outline of one half: along the crack, then round the shell. */
function halfOutline(half: "top" | "bottom"): Point[] {
  const start = Math.asin(EGG.crack / EGG.halfHeight);
  const end = half === "top" ? Math.PI - start : -Math.PI - start;
  const steps = half === "top" ? 14 : 20;
  const shell: Point[] = [];
  // The two ends of the crack are corners of the shell already.
  for (let i = 1; i < steps; i++) shell.push(eggCorner(start + ((end - start) * i) / steps));
  return [...crackLine(), ...shell];
}

/** The hollow the top half goes into: the top of the egg, a little bigger, with a straight foot. */
function hollowOutline(): Point[] {
  const start = Math.asin(HOLLOW_FOOT / (EGG.halfHeight * HOLLOW_GROWTH));
  const steps = 16;
  return Array.from({ length: steps + 1 }, (_, i) => eggCorner(start + ((Math.PI - 2 * start) * i) / steps, HOLLOW_GROWTH));
}

/** Where the pattern is painted on each half, in the plane of the egg. */
const MARKS: Record<EggPattern, Record<"top" | "bottom", readonly (readonly Point[])[]>> = {
  // Round spots: each array is one spot.
  spots: {
    top: [[[0, 0.45]], [[-0.2, 0.235]], [[0.2, 0.235]]],
    bottom: [[[-0.22, -0.19]], [[0.22, -0.19]], [[0, -0.42]]],
  },
  // Stripes from side to side: each array is one stripe, from end to end.
  stripes: {
    top: [0.215, 0.42].map((y): Point[] => [
      [-(eggHalfWidth(y) - 0.085), y],
      [eggHalfWidth(y) - 0.085, y],
    ]),
    bottom: [-0.19, -0.41].map((y): Point[] => [
      [-(eggHalfWidth(y) - 0.085), y],
      [eggHalfWidth(y) - 0.085, y],
    ]),
  },
  // One zigzag line across each half.
  zigzags: {
    top: [zigzag(0.3, 0.28, 0.075, 6)],
    bottom: [zigzag(-0.31, 0.36, 0.075, 8)],
  },
};

function zigzag(y: number, reach: number, depth: number, steps: number): Point[] {
  return Array.from({ length: steps + 1 }, (_, i): Point => [-reach + (2 * reach * i) / steps, y + (i % 2 === 0 ? -depth : depth)]);
}

/** The pattern of one half as raised paint. `shiftY` moves it along with a half that was moved. */
function eggMarks(pattern: EggPattern, half: "top" | "bottom", color: string, top: number, shiftY: number): THREE.BufferGeometry[] {
  const flat = (geometry: THREE.BufferGeometry) => part(geometry, color, { p: [0, top, 0], s: [1, 0.3, 1] });
  const onMat = ([x, y]: Point): Vec3 => [x, 0, -(y + shiftY)];
  const parts: THREE.BufferGeometry[] = [];
  for (const mark of MARKS[pattern][half]) {
    if (pattern === "spots") {
      const [x, , z] = onMat(mark[0]);
      parts.push(flat(ball(0.088, 1).translate(x, 0, z)));
      continue;
    }
    const weight = pattern === "stripes" ? 0.045 : 0.036;
    mark.forEach((corner, i) => {
      const [x, , z] = onMat(corner);
      parts.push(flat(ball(weight, 0).translate(x, 0, z)));
      if (i > 0) parts.push(flat(rod(onMat(mark[i - 1]), onMat(corner), weight, 6)));
    });
  }
  return parts;
}

/** How far the middle of the top half lies from the middle of the egg. */
const EGG_TOP_SHIFT = (EGG.halfHeight + EGG.bevel + (EGG.crack - EGG.tooth - EGG.bevel)) / 2;

/** One half of an eggshell, in the plane of the egg, moved `shiftY` towards the child. */
function eggHalf(kind: string, half: "top" | "bottom", shiftY: number): THREE.BufferGeometry[] {
  const { color, pattern } = eggLook(kind);
  const look = GAME_EGGS[color];
  const outline = halfOutline(half).map(([x, y]): Point => [x, y + shiftY]);
  return [
    paintGradient(slab(outline, EGG.thickness, EGG.bevel), look.shade, look.shell),
    ...eggMarks(pattern, half, look.mark, EGG.thickness, shiftY),
  ];
}

/** The top half of an eggshell, to pick up. It lies centred, so it turns about its middle. */
export function eggTopGeometry(kind: string): THREE.BufferGeometry {
  return cached(`egg-top-${kind}`, () => merge(eggHalf(kind, "top", -EGG_TOP_SHIFT)));
}

/**
 * A tile of straw with the bottom half of an eggshell on it, and a hollow
 * above it where the top half is missing. Every tile looks the same but for
 * the colour and the pattern of its shell.
 */
export function eggBottomGeometry(kind: string): THREE.BufferGeometry {
  return cached(`egg-bottom-${kind}`, () => {
    const toys = GAME_TOYS;
    return merge([
      paintGradient(
        at(softBox(1.56, EGG_TILE_HEIGHT, 1.56, 0.07, 2), { p: [0, EGG_TILE_HEIGHT / 2, 0] }),
        toys.eggTileEdge,
        toys.eggTile,
      ),
      paint(inlay(hollowOutline(), EGG_TILE_HEIGHT + 0.004), toys.eggHollow),
      ...eggHalf(kind, "bottom", 0).map((piece) => piece.translate(0, EGG_TILE_HEIGHT, 0)),
    ]);
  });
}

/** Where the top half comes to rest on its tile: on the hollow, its teeth between those of the bottom half. */
export const EGG_TOP_REST = { y: EGG_TILE_HEIGHT + 0.006, z: -EGG_TOP_SHIFT };

// ---------------------------------------------------------------------------
// Dinosaurs and their shadows
// ---------------------------------------------------------------------------

const DINO = { thickness: 0.2, bevel: 0.03 };
export const SHADOW_BOARD_HEIGHT = 0.16;
/** A shadow is this much bigger than its dinosaur all round, so the piece lies inside it. */
const SHADOW_MARGIN = 0.03;

function isDino(kind: string): kind is DinoKind {
  return (DINO_KINDS as readonly string[]).includes(kind);
}

/** Moves a dinosaur's corners so that the middle of the piece lies on the origin. */
function centred(kind: DinoKind, corners: readonly Point[], flip: 1 | -1): Point[] {
  const box = dinoBox(kind, DINO.bevel);
  const midX = ((box.minX + box.maxX) / 2) * flip;
  const midY = (box.minY + box.maxY) / 2;
  return corners.map(([x, y]): Point => [x - midX, y - midY]);
}

/**
 * A wooden dinosaur lying on its side, nose to the right. It looks the same
 * from underneath, eye and all, so it can be turned over to face the other way.
 */
export function dinoPieceGeometry(kind: string): THREE.BufferGeometry {
  return cached(`dino-${kind}`, () => {
    const dino = isDino(kind) ? kind : DINO_KINDS[0];
    const color = GAME_DINOS[dino];
    const outline = DINO_OUTLINES[dino];
    const [eye] = centred(dino, [outline.eye], 1);
    const eyeAt = (y: number) => part(ball(0.036, 1), MILO.eye, { p: [eye[0], y, -eye[1]], s: [1, 0.3, 1] });
    return merge([
      ...outline.blobs.map((blob) => paint(slab(centred(dino, blobCorners(blob), 1), DINO.thickness, DINO.bevel), color)),
      eyeAt(DINO.thickness),
      eyeAt(0),
    ]);
  });
}

/** A board of pale stone with the shadow of a dinosaur on it. `turned`: the shadow faces left. */
export function dinoShadowGeometry(kind: string, turned: boolean): THREE.BufferGeometry {
  return cached(`shadow-${kind}-${turned ? "turned" : "straight"}`, () => {
    const dino = isDino(kind) ? kind : DINO_KINDS[0];
    const toys = GAME_TOYS;
    const flip = turned ? -1 : 1;
    const grow = DINO.bevel + SHADOW_MARGIN;
    return merge([
      paintGradient(
        at(softBox(1.56, SHADOW_BOARD_HEIGHT, 1.56, 0.07, 2), { p: [0, SHADOW_BOARD_HEIGHT / 2, 0] }),
        toys.shadowBoardEdge,
        toys.shadowBoard,
      ),
      ...DINO_OUTLINES[dino].blobs.map((blob) =>
        paint(inlay(centred(dino, blobCorners(blob, grow, flip), flip), SHADOW_BOARD_HEIGHT + 0.004), toys.shadow),
      ),
    ]);
  });
}

/** How thick a dinosaur piece is: it is lifted by this much when it lies on its other side. */
export const DINO_THICKNESS = DINO.thickness;

// ---------------------------------------------------------------------------
// Nibbled branches
// ---------------------------------------------------------------------------

const BRANCH = {
  /** From the thick end to the tip. */
  halfLength: 0.82,
  /** From one leaf to the next. */
  step: 0.28,
  /** The middle of the twig above the mat: it rests on its thick end. */
  height: 0.06,
  /** Leaves and stalks lie lower, flat on the mat. */
  leafHeight: 0.02,
};

/** The outline of a leaf: its stalk end on the origin, its tip 0.36 away along +y. */
function leafOutline(): Point[] {
  const length = 0.36;
  const half = 0.115;
  const steps = 7;
  const side = (sign: number) =>
    Array.from({ length: steps - 1 }, (_, i): Point => {
      const t = (i + 1) / steps;
      // Widest a third of the way up, and pointed at the tip.
      return [sign * half * Math.sin(Math.PI * Math.pow(t, 0.75)), length * t];
    });
  return [[0, 0], ...side(1), [0, length], ...side(-1).reverse()];
}

/**
 * A twig with places for up to five leaves. `had` of them grew there; Benny
 * ate the last `eaten`, counting from the tip, and left their bare stalks.
 */
export function branchGeometry(had: string, eaten: string): THREE.BufferGeometry {
  return cached(`branch-${had}-${eaten}`, () => {
    const toys = GAME_TOYS;
    const count = Math.max(1, Math.min(5, Number(had) || 1));
    const gone = Math.max(0, Math.min(count, Number(eaten) || 0));
    const y = BRANCH.height;
    const parts: THREE.BufferGeometry[] = [
      // The twig itself: thick at the left end, thin at the tip, with a knot where it was broken off.
      paintGradient(
        at(cylinder(0.035, 0.06, BRANCH.halfLength * 2 - 0.1, 8), { p: [0, y, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 1] }),
        toys.branchDark,
        toys.branch,
      ),
      part(ball(0.068, 1), toys.branchDark, { p: [-BRANCH.halfLength + 0.068, y, 0], s: [1, 0.85, 1] }),
      part(ball(0.036, 1), toys.branch, { p: [BRANCH.halfLength - 0.036, y, 0] }),
    ];
    for (let place = 0; place < count; place++) {
      const x = (place - (count - 1) / 2) * BRANCH.step;
      // Leaves grow on one side and then the other, all leaning towards the tip.
      const side = place % 2 === 0 ? -1 : 1;
      const lean = 0.5;
      const turn = side === -1 ? -lean : Math.PI + lean;
      const away: Vec3 = [Math.sin(lean), 0, side * Math.cos(lean)];
      const reach = (distance: number, height = BRANCH.leafHeight + 0.02): Vec3 => [x + away[0] * distance, height, away[2] * distance];
      if (place >= count - gone) {
        // Eaten: only the bare stalk is left, with a pale end where the leaf was nibbled off.
        parts.push(
          part(rod(reach(0.03), reach(0.16), 0.027, 5), toys.branchStub),
          part(ball(0.042, 0), toys.branchStub, { p: reach(0.17) }),
        );
        continue;
      }
      parts.push(
        part(rod(reach(0.03), reach(0.12), 0.02, 5), toys.branchLeafVein),
        paint(at(slab(leafOutline(), 0.05, 0.015), { p: reach(0.09, BRANCH.leafHeight), r: [0, turn, 0] }), toys.branchLeaf),
        part(rod(reach(0.12), reach(0.38), 0.011, 4), toys.branchLeafVein, { p: [0, 0.032, 0] }),
      );
    }
    return merge(parts);
  });
}

// ---------------------------------------------------------------------------
// Palettes and paint pots
// ---------------------------------------------------------------------------

const PALETTE = { halfWidth: 0.56, halfDepth: 0.4, thickness: 0.09, blobX: 0.27, blobRadius: 0.17 };

function isPaint(kind: string): kind is PaintKind {
  return kind in GAME_PAINTS;
}

function ovalOutline(rx: number, ry: number, corners = 24): Point[] {
  return Array.from({ length: corners }, (_, i): Point => {
    const angle = (i / corners) * Math.PI * 2;
    return [Math.cos(angle) * rx, Math.sin(angle) * ry];
  });
}

/** A wooden palette with a dab of paint on the left and another on the right, and a plus between them. */
export function paletteGeometry(first: string, second: string): THREE.BufferGeometry {
  return cached(`palette-${first}-${second}`, () => {
    const toys = GAME_TOYS;
    const top = PALETTE.thickness;
    const dab = (kind: string, side: number): THREE.BufferGeometry[] => {
      const color = GAME_PAINTS[isPaint(kind) ? kind : "red"];
      return [
        // A darker rim, so even white paint shows on the pale wood.
        part(ball(PALETTE.blobRadius + 0.03, 1), shade(color, -0.24), { p: [side * PALETTE.blobX, top, -0.03], s: [1, 0.16, 1] }),
        part(ball(PALETTE.blobRadius, 2), color, { p: [side * PALETTE.blobX, top + 0.012, -0.03], s: [1, 0.4, 1] }),
        ...dabMark(kind, color, side * PALETTE.blobX, -0.03, PALETTE.blobRadius, top + 0.012 + PALETTE.blobRadius * 0.4),
      ];
    };
    return merge([
      paintGradient(slab(ovalOutline(PALETTE.halfWidth - 0.025, PALETTE.halfDepth - 0.025), top, 0.025), toys.paletteEdge, toys.palette),
      // The hole for a thumb, at the front.
      part(cylinder(0.075, 0.075, 0.012, 14), toys.paletteHole, { p: [0, top + 0.002, 0.26] }),
      ...dab(first, -1),
      ...dab(second, 1),
      part(softBox(0.13, 0.03, 0.04, 0.012, 1), toys.numeral, { p: [0, top + 0.012, -0.03] }),
      part(softBox(0.04, 0.03, 0.13, 0.012, 1), toys.numeral, { p: [0, top + 0.012, -0.03] }),
    ]);
  });
}

const POT = { radius: 0.56, foot: 0.47, height: 0.5, paint: 0.44 };

function isMix(kind: string): kind is MixKind {
  return kind in GAME_MIXES;
}

/** A pot full of paint, with a little of it running down the front. Every pot looks the same but for its paint and the picture on it. */
export function paintPotGeometry(kind: string): THREE.BufferGeometry {
  return cached(`pot-${kind}`, () => {
    const toys = GAME_TOYS;
    const mix = isMix(kind) ? kind : "orange";
    const color = GAME_MIXES[mix];
    const drip = (x: number, length: number) => {
      const turn = Math.atan2(x, Math.sqrt(POT.radius * POT.radius - x * x));
      return part(ball(0.075, 1), color, {
        p: [Math.sin(turn) * (POT.radius - 0.012), POT.height - length * 0.5, Math.cos(turn) * (POT.radius - 0.012)],
        r: [0, turn, 0],
        s: [1, length / 0.11, 0.42],
      });
    };
    return merge([
      paintGradient(at(cylinder(POT.radius, POT.foot, POT.height, 20, true), { p: [0, POT.height / 2, 0] }), toys.potShade, toys.pot),
      part(torus(POT.radius, 0.04, 20, 5), toys.potRim, { p: [0, POT.height, 0], r: [Math.PI / 2, 0, 0] }),
      part(torus((POT.radius + POT.foot) / 2 + 0.012, 0.022, 20, 4), toys.potRim, { p: [0, POT.height * 0.42, 0], r: [Math.PI / 2, 0, 0] }),
      // The paint, right up to the brim.
      part(disc(POT.radius - 0.03, 20), color, { p: [0, POT.paint, 0] }),
      ...potPicture(mix, POT.paint),
      drip(-0.16, 0.2),
      drip(0.1, 0.13),
    ]);
  });
}

/** How high the paint stands in a pot. */
export const POT_PAINT_LEVEL = POT.paint;
/** Where a palette comes to rest: on the paint, small enough to leave the colour showing all round. */
export const PALETTE_REST = { y: POT.paint + 0.012, scale: 0.6 };

/**
 * The five dinosaurs of Rory's shadow game, seen from the side: each one a
 * handful of round blobs, limbs and pointed plates that overlap into a single
 * outline. Nose to the right, feet on y = 0, measured in mat units. The same
 * blobs make the wooden piece and, a little bigger and flat, its shadow.
 */
import type { DinoKind } from "@/game/logic/minigames";

export type Point = readonly [number, number];

/** A round or oval blob: body, head, the knob of a tail. `turn` tips it over, in radians. */
interface Oval {
  oval: readonly [cx: number, cy: number, rx: number, ry: number];
  turn?: number;
}
/** A limb from one joint to the next, as thick as `r0` at the start and `r1` at the end: necks, tails, legs. */
interface Limb {
  limb: readonly [x0: number, y0: number, r0: number, x1: number, y1: number, r1: number];
}
/** A pointed thing with straight sides: a plate, a horn, a spike. */
interface Spike {
  spike: readonly Point[];
}
export type Blob = Oval | Limb | Spike;

export interface DinoOutline {
  blobs: readonly Blob[];
  /** Where the eye is. */
  eye: Point;
}

/** The top of a body oval at `x`: where plates and bumps stand. */
function onBack(cx: number, cy: number, rx: number, ry: number, x: number): number {
  return cy + ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2));
}

/** A plate standing on the back at `x`: a triangle with its point up, its foot sunk a little into the back. */
function plate(x: number, y: number, width: number, height: number, lean = 0): Spike {
  return {
    spike: [
      [x - width / 2, y - 0.05],
      [x + width / 2, y - 0.05],
      [x + lean, y + height],
    ],
  };
}

/** A horn or a spike: from the middle of its foot to its tip. */
function horn(fromX: number, fromY: number, toX: number, toY: number, width: number): Spike {
  const length = Math.hypot(toX - fromX, toY - fromY);
  const nx = (-(toY - fromY) / length) * (width / 2);
  const ny = ((toX - fromX) / length) * (width / 2);
  return {
    spike: [
      [fromX + nx, fromY + ny],
      [fromX - nx, fromY - ny],
      [toX, toY],
    ],
  };
}

const BRONTO_BODY = [-0.1, 0.36, 0.34, 0.21] as const;
const STEGO_BODY = [-0.03, 0.33, 0.37, 0.2] as const;
const TRIKE_BODY = [-0.13, 0.33, 0.33, 0.2] as const;
const ANKY_BODY = [-0.04, 0.25, 0.39, 0.15] as const;

export const DINO_OUTLINES: Record<DinoKind, DinoOutline> = {
  // A very long neck, a long tail and a small head held high.
  brontosaurus: {
    blobs: [
      { oval: BRONTO_BODY },
      { limb: [0.14, 0.42, 0.13, 0.44, 0.86, 0.07] },
      { oval: [0.52, 0.9, 0.13, 0.08], turn: 0.15 },
      { limb: [-0.36, 0.35, 0.12, -0.66, 0.14, 0.025] },
      { limb: [0.08, 0.3, 0.085, 0.08, 0.08, 0.08] },
      { limb: [-0.28, 0.3, 0.085, -0.28, 0.08, 0.08] },
    ],
    eye: [0.55, 0.92],
  },
  // A row of plates along an arched back, a small head held low, and spikes on the tail.
  stegosaurus: {
    blobs: [
      { oval: STEGO_BODY },
      { limb: [0.26, 0.29, 0.11, 0.5, 0.2, 0.065] },
      { oval: [0.55, 0.19, 0.1, 0.07] },
      { limb: [-0.32, 0.31, 0.11, -0.62, 0.2, 0.03] },
      plate(-0.3, onBack(...STEGO_BODY, -0.3), 0.19, 0.12, -0.03),
      plate(-0.155, onBack(...STEGO_BODY, -0.155), 0.2, 0.18, -0.015),
      plate(-0.01, onBack(...STEGO_BODY, -0.01), 0.2, 0.21),
      plate(0.135, onBack(...STEGO_BODY, 0.135), 0.2, 0.18, 0.015),
      plate(0.27, onBack(...STEGO_BODY, 0.27), 0.19, 0.12, 0.03),
      horn(-0.54, 0.22, -0.6, 0.36, 0.06),
      horn(-0.6, 0.2, -0.67, 0.31, 0.055),
      { limb: [0.17, 0.25, 0.085, 0.17, 0.08, 0.08] },
      { limb: [-0.24, 0.25, 0.09, -0.24, 0.08, 0.08] },
    ],
    eye: [0.58, 0.21],
  },
  // Up on two strong legs, with a big head and two tiny arms.
  trex: {
    blobs: [
      { oval: [-0.06, 0.5, 0.25, 0.27], turn: -0.35 },
      { limb: [0.08, 0.66, 0.15, 0.24, 0.82, 0.14] },
      { oval: [0.36, 0.84, 0.24, 0.16], turn: -0.05 },
      { oval: [0.42, 0.74, 0.17, 0.085], turn: -0.08 },
      { limb: [-0.2, 0.44, 0.15, -0.66, 0.34, 0.025] },
      { oval: [-0.04, 0.3, 0.13, 0.18], turn: 0.25 },
      { limb: [-0.01, 0.2, 0.075, 0.02, 0.07, 0.065] },
      { limb: [0.0, 0.055, 0.055, 0.17, 0.055, 0.05] },
      { limb: [0.16, 0.56, 0.04, 0.28, 0.5, 0.03] },
      { limb: [0.28, 0.5, 0.03, 0.31, 0.44, 0.022] },
    ],
    eye: [0.42, 0.9],
  },
  // A big frill behind the head, two long horns over the eyes and a little one on the nose.
  triceratops: {
    blobs: [
      { oval: TRIKE_BODY },
      { limb: [-0.4, 0.31, 0.1, -0.66, 0.2, 0.025] },
      { oval: [0.22, 0.52, 0.12, 0.22], turn: 0.5 },
      { oval: [0.36, 0.34, 0.17, 0.13], turn: -0.2 },
      horn(0.5, 0.3, 0.56, 0.24, 0.13),
      horn(0.38, 0.43, 0.6, 0.6, 0.1),
      horn(0.3, 0.46, 0.45, 0.69, 0.09),
      horn(0.49, 0.37, 0.57, 0.47, 0.085),
      { limb: [0.1, 0.25, 0.09, 0.1, 0.08, 0.08] },
      { limb: [-0.32, 0.25, 0.09, -0.32, 0.08, 0.08] },
    ],
    eye: [0.4, 0.38],
  },
  // Low and wide, with a knobbly back and a round club on the end of the tail.
  ankylosaurus: {
    blobs: [
      { oval: ANKY_BODY },
      { oval: [0.46, 0.2, 0.14, 0.1] },
      horn(0.4, 0.27, 0.36, 0.37, 0.06),
      ...[-0.3, -0.17, -0.04, 0.09, 0.22].map(
        (x): Oval => ({ oval: [x, onBack(...ANKY_BODY, x) + 0.005, 0.07, 0.055] }),
      ),
      { limb: [-0.38, 0.24, 0.075, -0.56, 0.2, 0.04] },
      { oval: [-0.6, 0.2, 0.095, 0.08] },
      { limb: [0.2, 0.17, 0.08, 0.2, 0.075, 0.075] },
      { limb: [-0.27, 0.17, 0.08, -0.27, 0.075, 0.075] },
    ],
    eye: [0.5, 0.22],
  },
};

const OVAL_CORNERS = 16;
const CAP_CORNERS = 5;

/**
 * The corners of one blob, anticlockwise, made `grow` bigger all round and
 * mirrored when `flip` is -1.
 */
export function blobCorners(blob: Blob, grow = 0, flip: 1 | -1 = 1): Point[] {
  let corners: Point[];
  if ("oval" in blob) {
    const [cx, cy, rx, ry] = blob.oval;
    const turn = blob.turn ?? 0;
    corners = Array.from({ length: OVAL_CORNERS }, (_, i): Point => {
      const angle = (i / OVAL_CORNERS) * Math.PI * 2;
      const x = Math.cos(angle) * (rx + grow);
      const y = Math.sin(angle) * (ry + grow);
      return [cx + x * Math.cos(turn) - y * Math.sin(turn), cy + x * Math.sin(turn) + y * Math.cos(turn)];
    });
  } else if ("limb" in blob) {
    const [x0, y0, r0, x1, y1, r1] = blob.limb;
    const along = Math.atan2(y1 - y0, x1 - x0);
    const length = Math.hypot(x1 - x0, y1 - y0);
    // Where the straight sides leave the round ends.
    const open = Math.acos(Math.max(-1, Math.min(1, (r0 - r1) / length)));
    corners = [];
    for (let i = 0; i <= CAP_CORNERS; i++) {
      const angle = along + open + ((Math.PI * 2 - open * 2) * i) / CAP_CORNERS;
      corners.push([x0 + Math.cos(angle) * (r0 + grow), y0 + Math.sin(angle) * (r0 + grow)]);
    }
    for (let i = 0; i <= CAP_CORNERS; i++) {
      const angle = along - open + (open * 2 * i) / CAP_CORNERS;
      corners.push([x1 + Math.cos(angle) * (r1 + grow), y1 + Math.sin(angle) * (r1 + grow)]);
    }
  } else {
    const points = blob.spike;
    const cx = points.reduce((sum, point) => sum + point[0], 0) / points.length;
    const cy = points.reduce((sum, point) => sum + point[1], 0) / points.length;
    corners = points.map(([x, y]): Point => {
      const away = Math.hypot(x - cx, y - cy) || 1;
      // A point is pushed out further than a flat side would be, so the whole spike grows evenly.
      return [x + ((x - cx) / away) * grow * 1.5, y + ((y - cy) / away) * grow * 1.5];
    });
    // Anticlockwise, like the round blobs.
    let area = 0;
    for (let i = 0; i < corners.length; i++) {
      const [ax, ay] = corners[i];
      const [bx, by] = corners[(i + 1) % corners.length];
      area += ax * by - bx * ay;
    }
    if (area < 0) corners.reverse();
  }
  if (flip === 1) return corners;
  return corners.map(([x, y]): Point => [-x, y]).reverse();
}

/** The box round a whole dinosaur, grown blobs and all. */
export function dinoBox(kind: DinoKind, grow = 0): { minX: number; maxX: number; minY: number; maxY: number } {
  const all = DINO_OUTLINES[kind].blobs.flatMap((blob) => blobCorners(blob, grow));
  const xs = all.map((corner) => corner[0]);
  const ys = all.map((corner) => corner[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

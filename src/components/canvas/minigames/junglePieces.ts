/**
 * The toys of the four games of Jungle Falls: Cleo's cards of opposites and
 * the picture tiles that pair with them, Toby's weather cards and the things
 * a child takes out in each weather, Fern's rows of growing things and the
 * pictures missing from them, and Sasha's clocks and the hour tokens that
 * name them. Every piece rests on y = 0. A picture lying flat has its top
 * pointing away from the child, to -z, the way the camera sees it.
 */
import * as THREE from "three";
import {
  CLOCK_HOURS,
  SEQUENCE_PLACES,
  WEATHER_KINDS,
  sequenceGap,
  sequencePlaceX,
  stageShape,
  type OppositeSide,
  type StageKind,
  type WeatherKind,
  type WeatherThing,
} from "@/game/logic/minigames";
import {
  at,
  ball,
  capsule,
  cone,
  cylinder,
  disc,
  dome,
  extrude,
  heartShape,
  merge,
  paint,
  paintGradient,
  part,
  rod,
  softBox,
  starShape,
  torus,
  tube,
  turned,
  type TubeJoint,
  type Vec3,
} from "../lib/geometry";
import { GAME_JUNGLE, GAME_TOYS, MILO } from "../lib/palette";
import { flatGlyph } from "./glyphs";
import { ROW_HEIGHT, cached, openPlace, shade } from "./pieceKit";
import { thingGeometry } from "./things";

const J = GAME_JUNGLE;
const EYE = MILO.eye;

/** A point of a flat picture: u to the right, v up the picture, which is away from the child once it lies flat. */
type Point = readonly [number, number];

/** Where a point (u, v) of a flat picture lies, at height y. */
const onPicture = (u: number, v: number, y: number): Vec3 => [u, y, -v];

function shapeOf(outline: readonly Point[]): THREE.Shape {
  return new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u, v)));
}

/** Points round an oval about (u, v), from one angle to another, anticlockwise from the right; all the way round if they are left out. */
function oval(u: number, v: number, ru: number, rv: number, corners: number, from = 0, to = Math.PI * 2): Point[] {
  const closed = Math.abs(to - from - Math.PI * 2) < 1e-9;
  return Array.from({ length: closed ? corners : corners + 1 }, (_, i): Point => {
    const angle = from + ((to - from) * i) / corners;
    return [u + Math.cos(angle) * ru, v + Math.sin(angle) * rv];
  });
}

/** A rectangle of a picture with rounded corners, from (u0, v0) to (u1, v1). */
function roundedRect(u0: number, v0: number, u1: number, v1: number, round: number): THREE.Shape {
  const r = Math.min(round, (u1 - u0) / 2, (v1 - v0) / 2);
  const shape = new THREE.Shape();
  shape.moveTo(u0 + r, v0);
  shape.lineTo(u1 - r, v0);
  shape.quadraticCurveTo(u1, v0, u1, v0 + r);
  shape.lineTo(u1, v1 - r);
  shape.quadraticCurveTo(u1, v1, u1 - r, v1);
  shape.lineTo(u0 + r, v1);
  shape.quadraticCurveTo(u0, v1, u0, v1 - r);
  shape.lineTo(u0, v0 + r);
  shape.quadraticCurveTo(u0, v0, u0 + r, v0);
  return shape;
}

/**
 * A flat cut-out lying face up with its foot at height y: an outline of a
 * picture, `thickness` thick, its edges rounded off by `bevel`. Painted.
 */
function cutOut(
  outline: THREE.Shape | readonly Point[],
  thickness: number,
  y: number,
  color: string,
  bevel = 0,
  curveSegments = 6,
): THREE.BufferGeometry {
  const shape = outline instanceof THREE.Shape ? outline : shapeOf(outline);
  return paint(
    at(extrude(shape, thickness, bevel, curveSegments), { r: [-Math.PI / 2, 0, 0], p: [0, y + bevel + thickness / 2, 0] }),
    color,
  );
}

/** Moves a part of a flat picture to (u, v) of the picture. */
const placed = (piece: THREE.BufferGeometry, u: number, v: number) => at(piece, { p: [u, 0, -v] });

/** A soft round blob lying on a picture: a ball squashed to `radii` (across, up, along the picture) at (u, v), height y, turned anticlockwise by `turn`. */
function blob(u: number, v: number, y: number, radii: Vec3, color: string, detail = 1, turn = 0): THREE.BufferGeometry {
  return part(ball(1, detail), color, { p: onPicture(u, v, y), s: radii, r: [0, turn, 0] });
}

/** A round stroke lying flat along part of a circle about (u, v) of a picture, from one angle to another (anticlockwise from the right). */
function flatArc(
  u: number,
  v: number,
  radius: number,
  from: number,
  to: number,
  thick: number,
  y: number,
  color: string,
  roundEnds = true,
  segments = 14,
  sides = 4,
): THREE.BufferGeometry[] {
  const parts = [part(torus(radius, thick, segments, sides, to - from), color, { p: onPicture(u, v, y), r: [-Math.PI / 2, 0, from], s: [1, 1, 0.55] })];
  if (roundEnds) {
    for (const angle of [from, to]) {
      parts.push(part(ball(thick, 1), color, { p: onPicture(u + Math.cos(angle) * radius, v + Math.sin(angle) * radius, y), s: [1, 0.55, 1] }));
    }
  }
  return parts;
}

/** A round stroke through points of a flat picture at height y, pressed flat like a line of paint: steam, a spiral, a string. */
function flatStroke(points: readonly Point[], thick: number, y: number, color: string, sides = 6, steps = 2): THREE.BufferGeometry {
  const joints = points.map(([u, v]): TubeJoint => ({ p: [u, 0, -v], r: thick }));
  return paint(at(tube(joints, sides, steps), { s: [1, 0.6, 1], p: [0, y, 0] }), color);
}

/** A round button: flat on top, with a soft rounded edge. A face, a sun, a shell. Not painted yet. */
function button(radius: number, height: number, sides = 24): THREE.BufferGeometry {
  return turned(
    [
      [0, 0],
      [radius, 0],
      [radius, height * 0.45],
      [radius * 0.97, height * 0.8],
      [radius * 0.9, height],
      [0, height],
    ],
    sides,
  );
}

/** Centres a thing over the origin and rests it on the mat. */
function settled(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

const own = <T extends object>(table: T, key: string): key is Extract<keyof T, string> => Object.hasOwn(table, key);

// ---------------------------------------------------------------------------
// Cleo's opposites
// ---------------------------------------------------------------------------

/** Where on a card its own picture is drawn, and where the spot is that the other side of the pair settles on. */
export const CARD_PLACES = { picture: -0.39, spot: 0.39 } as const;
const CARD = { width: 1.58, height: 0.08, depth: 0.92 };
/** The cream panel a picture is drawn on, on a card and on a loose tile alike. */
const PANEL = { size: 0.62, height: 0.02 };
/** The deeper green tile of a loose picture: just as big as the spot on a card. */
const TILE = { size: 0.7, height: 0.07 };
/** How high the panel of a picture is on a card, and on a loose tile. */
const CARD_PICTURE_Y = CARD.height + PANEL.height / 2;
const TILE_PICTURE_Y = TILE.height + PANEL.height / 2;
/** A picture settles on the spot of its card life-size, just clear of the card. */
export const CARD_REST = { x: CARD_PLACES.spot, y: CARD.height + 0.005 } as const;

const P = J.pictures;

/** The round background of a picture. */
const backdrop = (color: string) => part(cylinder(0.27, 0.27, 0.02, 30), color, { p: [0, 0.01, 0] });

/** A round face, smiling or sad. */
function faceParts(happy: boolean): THREE.BufferGeometry[] {
  const top = 0.05;
  const parts = [paintGradient(button(0.25, top, 28), P.faceShade, P.face)];
  for (const side of [-1, 1]) {
    parts.push(
      blob(side * 0.085, 0.05, top, [0.026, 0.016, 0.036], EYE),
      blob(side * 0.085 + 0.011, 0.066, top + 0.013, [0.009, 0.005, 0.009], P.shine, 0),
      blob(side * 0.16, -0.035, top, [0.042, 0.008, 0.028], P.cheek),
    );
  }
  if (happy) {
    // A smile: the middle of the mouth lower in the picture than its corners.
    parts.push(...flatArc(0, 0.01, 0.12, Math.PI * 1.12, Math.PI * 1.88, 0.018, top + 0.004, P.mouth));
    return parts;
  }
  // A frown: the middle higher than the corners, brows that rise in the middle, and a tear.
  parts.push(...flatArc(0, -0.15, 0.1, Math.PI * 0.12, Math.PI * 0.88, 0.018, top + 0.004, P.mouth));
  for (const side of [-1, 1]) {
    parts.push(part(rod(onPicture(side * 0.135, 0.112, top + 0.006), onPicture(side * 0.05, 0.142, top + 0.006), 0.012, 6), P.brow));
  }
  parts.push(
    blob(-0.115, -0.03, top + 0.006, [0.02, 0.01, 0.026], P.tear),
    part(cone(0.015, 0.03, 8), P.tear, { p: onPicture(-0.115, -0.002, top + 0.006), r: [-Math.PI / 2, 0, 0], s: [1, 1, 0.6] }),
  );
  return parts;
}

/** The glass, wider at its rim than at its foot. */
const GLASS = { rim: 0.15, foot: 0.11, high: 0.2, low: -0.19, wall: 0.026 };
const glassHalf = (v: number) => GLASS.foot + ((v - GLASS.low) / (GLASS.high - GLASS.low)) * (GLASS.rim - GLASS.foot);
/** The inside of the glass, from one height up to another. */
const glassInside = (from: number, to: number): Point[] => [
  [-(glassHalf(from) - GLASS.wall), from],
  [glassHalf(from) - GLASS.wall, from],
  [glassHalf(to) - GLASS.wall, to],
  [-(glassHalf(to) - GLASS.wall), to],
];
const GLASS_TOP = 0.032;

/** A glass of orange juice with a straw in it, or the very same glass empty. */
function glassParts(full: boolean): THREE.BufferGeometry[] {
  const parts = [
    cutOut(
      [
        [-GLASS.foot, GLASS.low],
        [GLASS.foot, GLASS.low],
        [GLASS.rim, GLASS.high],
        [-GLASS.rim, GLASS.high],
      ],
      0.02,
      0,
      P.glass,
      0.006,
    ),
    cutOut(roundedRect(-0.13, -0.245, 0.13, -0.19, 0.02), 0.03, 0, P.glass, 0.006, 3),
  ];
  if (full) {
    parts.push(
      cutOut(glassInside(GLASS.low + GLASS.wall, 0.1), 0.008, GLASS_TOP, P.juice),
      cutOut(glassInside(0.1, 0.135), 0.009, GLASS_TOP, P.juiceTop),
      flatStroke(
        [
          [0.0, -0.08],
          [0.05, 0.12],
          [0.075, 0.22],
          [0.13, 0.26],
        ],
        0.016,
        GLASS_TOP + 0.016,
        P.straw,
      ),
    );
    return parts;
  }
  parts.push(
    cutOut(glassInside(GLASS.low + GLASS.wall, GLASS.high - 0.022), 0.006, GLASS_TOP, P.glassInside),
    flatStroke(
      [
        [-0.075, -0.12],
        [-0.085, 0.02],
        [-0.098, 0.13],
      ],
      0.012,
      GLASS_TOP + 0.01,
      P.shine,
    ),
    flatStroke(
      [
        [-0.045, 0.1],
        [-0.05, 0.15],
      ],
      0.01,
      GLASS_TOP + 0.01,
      P.shine,
    ),
  );
  return parts;
}

/** An arched outline: straight sides from `low` up to `spring`, and a round arch over them. */
function arch<T extends THREE.Path>(path: T, half: number, low: number, spring: number): T {
  path.moveTo(-half, low);
  path.lineTo(half, low);
  path.lineTo(half, spring);
  path.absarc(0, spring, half, 0, Math.PI, false);
  path.lineTo(-half, low);
  return path;
}

/** The doorway and its door: the door is a little bigger, so its edges hide under the frame. */
const DOOR = { half: 0.16, low: -0.235, spring: 0.06 };

/** An arched door in its frame, shut, or opened inwards to show the light inside. */
function doorParts(open: boolean): THREE.BufferGeometry[] {
  const frame = arch(new THREE.Shape(), 0.2, -0.25, 0.06);
  frame.holes.push(arch(new THREE.Path(), 0.14, -0.22, 0.06));
  const parts = [cutOut(frame, 0.04, 0, P.frame, 0.006, 10)];
  const doorway = () => arch(new THREE.Shape(), DOOR.half, DOOR.low, DOOR.spring);
  if (!open) {
    parts.push(cutOut(doorway(), 0.03, 0, P.door, 0, 10));
    for (const u of [-0.05, 0.05]) parts.push(part(rod(onPicture(u, -0.2, 0.031), onPicture(u, 0.16, 0.031), 0.008, 5), P.plank));
    parts.push(blob(0.09, -0.03, 0.035, [0.024, 0.02, 0.024], P.knob));
    return parts;
  }
  parts.push(
    // The light fills the doorway, and spills out over the step.
    cutOut(doorway(), 0.02, 0, P.light, 0, 10),
    cutOut(
      [
        [-0.14, -0.262],
        [0.14, -0.262],
        [0.22, -0.3],
        [-0.22, -0.3],
      ],
      0.006,
      0,
      P.light,
    ),
    // The door has swung in on its hinges at the left: seen edge-on, it is a narrow panel.
    cutOut(
      [
        [-0.16, -0.235],
        [-0.075, -0.18],
        [-0.075, 0.07],
        [-0.16, 0.1],
      ],
      0.012,
      0.02,
      P.door,
    ),
    blob(-0.092, -0.04, 0.033, [0.016, 0.014, 0.02], P.knob),
  );
  return parts;
}

/** A sunny sky with a fluffy cloud. */
function dayParts(): THREE.BufferGeometry[] {
  const parts = [
    backdrop(P.day),
    placed(cutOut(starShape(0.16, 0.105, 8), 0.01, 0.02, P.ray, 0.003, 2), -0.07, 0.07),
    part(button(0.088, 0.03, 22), P.sun, { p: onPicture(-0.07, 0.07, 0.02) }),
  ];
  for (const [u, v, r] of [
    [0.05, -0.12, 0.06],
    [0.12, -0.09, 0.075],
    [0.19, -0.125, 0.055],
    [0.11, -0.155, 0.06],
  ] as const) {
    parts.push(blob(u, v, 0.032, [r, 0.035, r * 0.82], P.cloud));
  }
  return parts;
}

/** A crescent: what is left of a round disc when a second disc, set off to one side by (du, dv), covers the rest. */
function crescent(radius: number, du: number, dv: number, cover: number, corners = 16): THREE.Shape {
  const apart = Math.hypot(du, dv);
  const towards = Math.atan2(dv, du);
  // How far along the line between the two middles the rims cross, and so how much of the outer rim is covered.
  const along = (radius * radius - cover * cover + apart * apart) / (2 * apart);
  const covered = Math.acos(THREE.MathUtils.clamp(along / radius, -1, 1));
  const outer = oval(0, 0, radius, radius, corners, towards + covered, towards + Math.PI * 2 - covered);
  // Back along the rim of the covering disc, round its side nearest the middle.
  const near = towards + Math.PI;
  const angleFrom = ([u, v]: Point) => Math.atan2(v - dv, u - du);
  const wrap = (angle: number) => Math.atan2(Math.sin(angle - near), Math.cos(angle - near));
  const inner = oval(du, dv, cover, cover, corners, near + wrap(angleFrom(outer[outer.length - 1])), near + wrap(angleFrom(outer[0])));
  return shapeOf([...outer, ...inner.slice(1, -1)]);
}

/** The night sky with the moon and stars. */
function nightParts(): THREE.BufferGeometry[] {
  const parts = [backdrop(P.night), placed(cutOut(crescent(0.12, 0.065, 0.045, 0.1), 0.02, 0.02, P.moon, 0.005, 4), -0.05, 0.03)];
  for (const [u, v, size] of [
    [0.13, 0.14, 0.05],
    [0.16, -0.07, 0.038],
    [-0.1, -0.16, 0.044],
    [0.04, -0.19, 0.03],
  ] as const) {
    parts.push(placed(cutOut(starShape(size, size * 0.45, 5), 0.012, 0.02, P.star, 0.004, 2), u, v));
  }
  for (const [u, v] of [
    [-0.16, 0.12],
    [0.05, 0.2],
    [0.2, 0.06],
  ] as const) {
    parts.push(blob(u, v, 0.022, [0.012, 0.008, 0.012], P.star, 0));
  }
  return parts;
}

/** A hot drink: a mug with a heart on it, steaming. */
function hotParts(): THREE.BufferGeometry[] {
  const parts = [
    backdrop(P.warm),
    cutOut(roundedRect(-0.13, -0.18, 0.07, 0.04, 0.04), 0.035, 0.02, P.mug, 0.008, 4),
    cutOut(roundedRect(-0.134, 0.012, 0.074, 0.044, 0.016), 0.04, 0.02, shade(P.mug, -0.15), 0.008, 3),
    ...flatArc(0.07, -0.07, 0.055, -Math.PI / 2, Math.PI / 2, 0.02, 0.045, P.mug, false),
    placed(cutOut(heartShape(0.036), 0.008, 0.071, P.heart, 0.003, 6), -0.03, -0.075),
  ];
  // The steam rises off the top of the mug in three wavy wisps.
  for (const [u, phase] of [
    [-0.09, 0],
    [-0.03, 1.4],
    [0.03, 2.6],
  ] as const) {
    const wisp = Array.from({ length: 5 }, (_, i): Point => [u + Math.sin(phase + i * 1.6) * 0.02, 0.085 + i * 0.04]);
    parts.push(flatStroke(wisp, 0.014, 0.035, P.steam, 5));
  }
  return parts;
}

/** A cold snowman with a carrot nose and a scarf, in the falling snow. */
function coldParts(): THREE.BufferGeometry[] {
  const parts = [
    backdrop(P.icy),
    blob(-0.02, -0.1, 0.03, [0.1, 0.05, 0.1], P.snow),
    blob(-0.02, 0.065, 0.04, [0.072, 0.045, 0.072], P.snow),
    // Twig arms.
    part(rod(onPicture(-0.11, -0.08, 0.05), onPicture(-0.21, -0.01, 0.05), 0.009, 5), P.frame),
    part(rod(onPicture(0.07, -0.08, 0.05), onPicture(0.17, -0.02, 0.05), 0.009, 5), P.frame),
    // Coal eyes, a carrot nose pointing to the right, and coal buttons.
    blob(-0.046, 0.088, 0.08, [0.012, 0.008, 0.012], EYE, 0),
    blob(0.004, 0.088, 0.08, [0.012, 0.008, 0.012], EYE, 0),
    part(cone(0.018, 0.08, 8), P.carrot, { p: onPicture(0.04, 0.06, 0.078), r: [0, 0, -Math.PI / 2], s: [1, 1, 0.8] }),
    blob(-0.02, -0.065, 0.077, [0.013, 0.008, 0.013], EYE, 0),
    blob(-0.02, -0.12, 0.077, [0.013, 0.008, 0.013], EYE, 0),
    // A scarf round the neck, with one end hanging down.
    part(capsule(0.024, 0.11, 8, 2), P.scarf, { p: onPicture(-0.02, -0.005, 0.065), r: [0, 0, Math.PI / 2] }),
    part(rod(onPicture(0.025, -0.01, 0.075), onPicture(0.05, -0.08, 0.08), 0.02, 6), P.scarf),
  ];
  for (const [u, v, size] of [
    [0.15, 0.15, 0.032],
    [-0.17, 0.13, 0.028],
    [0.17, -0.12, 0.026],
    [-0.18, -0.12, 0.022],
  ] as const) {
    parts.push(placed(cutOut(starShape(size, size * 0.4, 6), 0.008, 0.02, P.snow, 0.003, 2), u, v));
  }
  return parts;
}

/** A bunny running fast to the right, with speed lines behind it. */
function fastParts(): THREE.BufferGeometry[] {
  const parts = [
    backdrop(P.meadow),
    blob(0.04, -0.015, 0.05, [0.1, 0.05, 0.065], P.bunny),
    blob(0.15, 0.04, 0.065, [0.06, 0.045, 0.055], P.bunny),
    // The ears are swept back by the wind of running.
    blob(0.1, 0.135, 0.07, [0.022, 0.014, 0.07], P.bunny, 1, 0.55),
    blob(0.126, 0.13, 0.075, [0.022, 0.014, 0.068], P.bunny, 1, 0.4),
    blob(0.1, 0.135, 0.08, [0.011, 0.008, 0.05], P.bunnyInner, 1, 0.55),
    blob(0.126, 0.13, 0.085, [0.011, 0.008, 0.048], P.bunnyInner, 1, 0.4),
    blob(-0.065, 0.005, 0.065, [0.035, 0.03, 0.035], P.tail),
    // Legs stretched out in front and behind.
    blob(0.17, -0.07, 0.028, [0.05, 0.02, 0.022], P.bunny, 1, -0.25),
    blob(-0.085, -0.065, 0.028, [0.06, 0.02, 0.024], P.bunny, 1, 0.3),
    blob(0.175, 0.06, 0.1, [0.012, 0.01, 0.014], EYE, 0),
    blob(0.208, 0.03, 0.085, [0.012, 0.01, 0.01], P.bunnyInner, 0),
  ];
  for (const [v, from] of [
    [0.05, -0.23],
    [-0.01, -0.25],
    [-0.07, -0.22],
  ] as const) {
    parts.push(part(rod(onPicture(from, v, 0.03), onPicture(-0.165, v, 0.03), 0.012, 6), P.speed));
  }
  return parts;
}

/** A snail sliding slowly along with its house on its back. */
function slowParts(): THREE.BufferGeometry[] {
  const shell: Point = [-0.035, 0.02];
  const spiral = Array.from({ length: 13 }, (_, i): Point => {
    const t = i / 12;
    const angle = 0.6 + t * Math.PI * 3.2;
    const r = 0.085 * (1 - t * 0.85);
    return [shell[0] + Math.cos(angle) * r, shell[1] + Math.sin(angle) * r];
  });
  const parts = [
    backdrop(P.meadow),
    blob(0.0, -0.08, 0.03, [0.2, 0.03, 0.05], P.snail),
    blob(0.17, -0.055, 0.05, [0.05, 0.04, 0.045], P.snail),
    part(rod(onPicture(0.18, -0.035, 0.07), onPicture(0.215, 0.07, 0.11), 0.009, 5), P.snail),
    part(rod(onPicture(0.15, -0.035, 0.07), onPicture(0.15, 0.075, 0.11), 0.009, 5), P.snail),
    blob(0.215, 0.075, 0.115, [0.017, 0.017, 0.017], EYE),
    blob(0.15, 0.08, 0.115, [0.017, 0.017, 0.017], EYE),
    part(button(0.12, 0.07, 22), P.shell, { p: onPicture(shell[0], shell[1], 0.03) }),
    flatStroke(spiral, 0.011, 0.102, P.shellLine, 5),
  ];
  return parts;
}

/** What each side of a pair shows, drawn on its panel at y = 0. */
const PICTURES: Record<OppositeSide, () => THREE.BufferGeometry[]> = {
  happy: () => faceParts(true),
  sad: () => faceParts(false),
  full: () => glassParts(true),
  empty: () => glassParts(false),
  open: () => doorParts(true),
  shut: () => doorParts(false),
  day: dayParts,
  night: nightParts,
  hot: hotParts,
  cold: coldParts,
  fast: fastParts,
  slow: slowParts,
};

/** The picture of a side, drawn on a panel whose top is at (x, y). */
function pictureParts(side: string, x: number, y: number): THREE.BufferGeometry[] {
  return PICTURES[own(PICTURES, side) ? side : "happy"]().map((piece) => at(piece, { p: [x, y, 0] }));
}

/** Evenly spaced points round a square with rounded corners: `half` from its middle to each side, corners of radius `round`. */
function aroundRoundedSquare(half: number, round: number, count: number): Point[] {
  const straight = 2 * (half - round);
  const side = straight + (Math.PI / 2) * round;
  return Array.from({ length: count }, (_, i): Point => {
    const along = (i / count) * side * 4;
    const quarter = Math.floor(along / side);
    const t = along - quarter * side;
    // Up the right side, then round the corner at its top; each next quarter is the same, turned.
    let u = half;
    let v = -half + round + t;
    if (t > straight) {
      const angle = (t - straight) / round;
      u = half - round + Math.cos(angle) * round;
      v = half - round + Math.sin(angle) * round;
    }
    const turn = (quarter * Math.PI) / 2;
    return [u * Math.cos(turn) - v * Math.sin(turn), u * Math.sin(turn) + v * Math.cos(turn)];
  });
}

/** A loose picture: one side of a pair, drawn on a cream panel on a deeper green tile. */
export function oppositePictureGeometry(side: string): THREE.BufferGeometry {
  return cached(`jungle-picture-${side}`, () => {
    const C = J.cards;
    return merge([
      part(softBox(TILE.size, TILE.height, TILE.size, 0.03, 2), C.tile, { p: [0, TILE.height / 2, 0] }),
      part(softBox(PANEL.size, PANEL.height, PANEL.size, 0.01, 1), C.panel, { p: [0, TILE.height, 0] }),
      ...pictureParts(side, 0, TILE_PICTURE_Y),
    ]);
  });
}

/**
 * One of Cleo's cards: one side of a pair drawn on its left, and on its right
 * a dotted spot for the picture of the other side. Every card is the same
 * green, so only the pictures say which belong together.
 */
export function oppositeCardGeometry(side: string): THREE.BufferGeometry {
  return cached(`jungle-card-${side}`, () => {
    const C = J.cards;
    const spot = CARD_PLACES.spot;
    const ring = TILE.size / 2 - 0.015;
    return merge([
      part(softBox(CARD.width, CARD.height, CARD.depth, 0.035, 2), C.card, { p: [0, CARD.height / 2, 0] }),
      part(softBox(PANEL.size, PANEL.height, PANEL.size, 0.01, 1), C.panel, { p: [CARD_PLACES.picture, CARD.height, 0] }),
      placed(cutOut(roundedRect(-ring, -ring, ring, ring, 0.08), 0.004, CARD.height - 0.0005, C.spotFill, 0, 4), spot, 0),
      ...aroundRoundedSquare(ring, 0.09, 28).map(([u, v]) => blob(spot + u, v, CARD.height + 0.004, [0.022, 0.011, 0.022], C.spot, 0)),
      ...pictureParts(side, CARD_PLACES.picture, CARD_PICTURE_Y),
    ]);
  });
}

// ---------------------------------------------------------------------------
// Toby's weather
// ---------------------------------------------------------------------------

/** Toby's round mats: how far they reach from their middle, and how high their top is. */
export const WEATHER_MAT = { radius: 0.78, top: 0.05 } as const;
/**
 * A weather card as it is built, standing up with its face at z = 0 and its
 * foot `lift` above the foot of its frame, and how it leans back on the mat.
 */
const WEATHER_CARD = { width: 1.08, height: 0.8, thickness: 0.06, frame: 0.04, frameThickness: 0.03, lift: 0.04, lean: 0.38, back: 0.3 };
const WEATHER_MIDDLE = WEATHER_CARD.lift + WEATHER_CARD.height / 2;
/** How far the back foot of the frame dips once the card leans back: the card is raised by as much. */
const LEAN_DIP = (WEATHER_CARD.thickness + WEATHER_CARD.frameThickness) * Math.sin(WEATHER_CARD.lean) + 0.002;
/** How a thing settles on the mat, in front of its card: alone in the middle, or one of two side by side. */
export const WEATHER_REST = { apart: 0.33, y: WEATHER_MAT.top + 0.005, z: 0.25, scale: 0.45 } as const;

/** Where a thing settles across the mat: `slot` counts the things there before it, `sharing` how many there will be. */
export function weatherRestX(slot: number, sharing: number): number {
  return sharing > 1 ? (slot % 2 === 0 ? -WEATHER_REST.apart : WEATHER_REST.apart) : 0;
}

const W = J.weather;

/** A round bump on the face of a weather card, bulging out towards the child: half a ball squashed to `depth`. */
function bump(x: number, y: number, radius: number, depth: number, color: string, sides = 14, rings = 3): THREE.BufferGeometry {
  return part(dome(radius, sides, rings), color, { p: [x, y, 0.002], r: [Math.PI / 2, 0, 0], s: [1, depth / radius, 1] });
}

/** A fluffy cloud of round lumps on the face of a card, about (x, y). */
function cloudParts(color: string, x: number, y: number, size = 1): THREE.BufferGeometry[] {
  const lumps = [
    [-0.19, -0.03, 0.12],
    [-0.06, 0.05, 0.16],
    [0.1, 0.03, 0.14],
    [0.22, -0.04, 0.1],
    [0.02, -0.06, 0.12],
  ] as const;
  return lumps.map(([dx, dy, r]) => bump(x + dx * size, y + dy * size, r * size, r * size * 0.4, color));
}

/** A smile on the face of a card: a stroke along the lower part of a circle about (x, y), standing out by z. */
const cardSmile = (x: number, y: number, radius: number, z: number) =>
  part(torus(radius, 0.011, 12, 4, Math.PI * 0.7), EYE, { p: [x, y, z], r: [0, 0, Math.PI * 1.15], s: [1, 1, 0.5] });

function sunnyParts(): THREE.BufferGeometry[] {
  const [x, y] = [0, WEATHER_MIDDLE + 0.02];
  const parts = [bump(x, y, 0.17, 0.054, W.sun, 24, 5)];
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + Math.PI / 2;
    parts.push(
      part(cone(0.042, 0.1, 6), W.ray, { p: [x + Math.cos(angle) * 0.245, y + Math.sin(angle) * 0.245, 0.008], r: [0, 0, angle - Math.PI / 2], s: [1, 1, 0.35] }),
    );
  }
  for (const side of [-1, 1]) {
    parts.push(
      part(ball(0.02, 1), EYE, { p: [x + side * 0.055, y + 0.035, 0.047], s: [0.8, 1.15, 0.5] }),
      part(ball(0.032, 1), W.cheek, { p: [x + side * 0.1, y - 0.03, 0.038], s: [1, 0.7, 0.35] }),
    );
  }
  parts.push(cardSmile(x, y + 0.005, 0.065, 0.048));
  return parts;
}

function rainyParts(): THREE.BufferGeometry[] {
  const parts = cloudParts(W.rainCloud, 0, 0.6);
  for (const [x, y] of [
    [-0.28, 0.36],
    [-0.1, 0.3],
    [0.08, 0.37],
    [0.26, 0.3],
    [-0.19, 0.16],
    [0.0, 0.13],
    [0.18, 0.18],
  ] as const) {
    // A raindrop: round below, pointed above.
    parts.push(
      part(ball(1, 1), W.drop, { p: [x, y, 0.012], s: [0.03, 0.042, 0.012] }),
      part(cone(0.021, 0.04, 8), W.drop, { p: [x, y + 0.045, 0.012], s: [1, 1, 0.4] }),
    );
  }
  return parts;
}

function snowyParts(): THREE.BufferGeometry[] {
  const parts = cloudParts(W.cloud, 0, 0.6);
  for (const [x, y] of [
    [-0.27, 0.34],
    [-0.08, 0.26],
    [0.12, 0.36],
    [0.29, 0.27],
    [-0.18, 0.13],
    [0.03, 0.1],
    [0.21, 0.13],
  ] as const) {
    // A snowflake: three strokes crossing, six arms.
    for (let k = 0; k < 3; k++) {
      const angle = (k * Math.PI) / 3 + Math.PI / 2;
      const [dx, dy] = [Math.cos(angle) * 0.05, Math.sin(angle) * 0.05];
      parts.push(part(rod([x - dx, y - dy, 0.012], [x + dx, y + dy, 0.012], 0.008, 6), W.flake));
    }
    parts.push(part(ball(0.016, 0), W.flake, { p: [x, y, 0.014] }));
  }
  return parts;
}

function windyParts(): THREE.BufferGeometry[] {
  const [x, y] = [-0.26, 0.5];
  const parts = cloudParts(W.cloud, x, y, 0.8);
  // The cloud puffs out its cheeks and blows.
  parts.push(
    part(ball(0.017, 1), EYE, { p: [x - 0.075, y + 0.06, 0.05], s: [0.8, 1.15, 0.5] }),
    part(ball(0.017, 1), EYE, { p: [x - 0.015, y + 0.06, 0.052], s: [0.8, 1.15, 0.5] }),
    part(ball(0.035, 1), W.cheek, { p: [x + 0.055, y + 0.0, 0.042], s: [1, 0.85, 0.4] }),
    part(torus(0.02, 0.008, 10, 4), EYE, { p: [x + 0.1, y - 0.03, 0.045], s: [1, 1.2, 0.5] }),
  );
  for (const [height, from, to, curl] of [
    [0.62, -0.08, 0.38, 1],
    [0.47, -0.05, 0.44, -1],
    [0.33, -0.1, 0.32, 1],
  ] as const) {
    const joints: TubeJoint[] = [
      { p: [from, height, 0.02], r: 0.014 },
      { p: [from + (to - from) * 0.35, height + 0.025, 0.02], r: 0.018 },
      { p: [from + (to - from) * 0.7, height - 0.01, 0.02], r: 0.018 },
      { p: [to, height + 0.02 * curl, 0.02], r: 0.016 },
      { p: [to + 0.035, height + 0.07 * curl, 0.02], r: 0.014 },
      { p: [to - 0.005, height + 0.1 * curl, 0.02], r: 0.012 },
      { p: [to - 0.03, height + 0.065 * curl, 0.02], r: 0.01 },
    ];
    parts.push(paint(tube(joints, 6, 2), W.wind));
  }
  for (const [lx, ly, spin] of [
    [0.3, 0.2, 0.6],
    [0.42, 0.62, -0.5],
  ] as const) {
    parts.push(part(ball(1, 1), W.leaf, { p: [lx, ly, 0.014], s: [0.05, 0.024, 0.01], r: [0, 0, spin] }));
  }
  return parts;
}

const WEATHER_PICTURES: Record<WeatherKind, () => THREE.BufferGeometry[]> = {
  sunny: sunnyParts,
  rainy: rainyParts,
  snowy: snowyParts,
  windy: windyParts,
};

const isWeather = (kind: string): kind is WeatherKind => (WEATHER_KINDS as readonly string[]).includes(kind);

/** The colour of a weather's card. */
export function weatherColor(kind: string): string {
  return isWeather(kind) ? W.sky[kind] : "#ffffff";
}

/**
 * One of Toby's weather cards: a card of the weather's own sky colour with
 * the weather drawn on it, leaning back at the back of a round mat so that it
 * faces the camera, with room in front of it for two things.
 */
export function weatherCardGeometry(kind: string): THREE.BufferGeometry {
  const weather: WeatherKind = isWeather(kind) ? kind : "sunny";
  return cached(`jungle-weather-${weather}`, () => {
    const c = WEATHER_CARD;
    const card = [
      part(softBox(c.width + 2 * c.frame, c.height + 2 * c.frame, c.frameThickness, 0.03, 1), W.frame, {
        p: [0, WEATHER_MIDDLE, -c.thickness - c.frameThickness / 2],
      }),
      part(softBox(c.width, c.height, c.thickness, 0.035, 2), W.sky[weather], { p: [0, WEATHER_MIDDLE, -c.thickness / 2] }),
      ...WEATHER_PICTURES[weather](),
    ].map((piece) => at(piece, { r: [-c.lean, 0, 0], p: [0, WEATHER_MAT.top + LEAN_DIP, -c.back] }));
    return merge([
      part(cylinder(WEATHER_MAT.radius, WEATHER_MAT.radius, WEATHER_MAT.top, 36), W.mat, { p: [0, WEATHER_MAT.top / 2, 0] }),
      part(disc(WEATHER_MAT.radius - 0.08, 36), W.matTop, { p: [0, WEATHER_MAT.top + 0.0005, 0] }),
      // A wooden ledge the card stands on, and a leg that props it up from behind.
      part(softBox(0.92, 0.04, 0.05, 0.015, 1), W.stand, { p: [0, WEATHER_MAT.top + 0.02, -c.back + 0.025] }),
      part(rod([0, 0.62, -0.6], [0, WEATHER_MAT.top, -0.72], 0.022, 6), W.stand),
      ...card,
    ]);
  });
}

const T = J.things;

/** Sunglasses with pink frames, put down with their arms folded. */
function sunglasses(): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const x = side * 0.2;
    parts.push(
      part(torus(0.14, 0.03, 26, 6), T.frame, { p: [x, 0.04, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.8] }),
      part(dome(0.14, 20, 3), T.lens, { p: [x, 0.03, 0], s: [1, 0.24, 1] }),
      part(ball(1, 1), T.lensShine, { p: [x - 0.05, 0.062, -0.05], s: [0.045, 0.008, 0.018], r: [0, 0.6, 0] }),
      // A hinge at the outer corner, and the arm folded in behind the lenses.
      part(ball(0.034, 1), T.frame, { p: [side * 0.36, 0.04, -0.03] }),
      part(rod([side * 0.36, 0.016, -0.04], [-side * 0.1, 0.016, -0.1 + side * 0.012], 0.016, 6), T.frame),
    );
  }
  parts.push(...flatArc(0, 0.02, 0.05, Math.PI * 0.11, Math.PI * 0.89, 0.024, 0.045, T.frame, false));
  return parts;
}

/** The side of a rain boot, toe to the right. */
function bootShape(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-0.14, 0.36);
  shape.lineTo(0.05, 0.36);
  shape.lineTo(0.06, 0.03);
  shape.quadraticCurveTo(0.08, -0.04, 0.19, -0.06);
  shape.quadraticCurveTo(0.29, -0.08, 0.29, -0.15);
  shape.lineTo(0.29, -0.19);
  shape.lineTo(-0.14, -0.19);
  shape.lineTo(-0.14, 0.36);
  return shape;
}

/** A pair of yellow rain boots lying on their sides, one a little behind the other. */
function rainBoots(): THREE.BufferGeometry[] {
  const boot = (u: number, v: number): THREE.BufferGeometry[] =>
    [
      cutOut(bootShape(), 0.09, 0, T.boot, 0.025, 4),
      cutOut(roundedRect(-0.165, -0.235, 0.315, -0.175, 0.03), 0.095, 0, T.sole, 0.025, 3),
      cutOut(roundedRect(-0.165, 0.27, 0.075, 0.32, 0.015), 0.095, 0, T.bootBand, 0.026, 3),
    ].map((piece) => at(piece, { s: 0.85, p: [u, 0, -v] }));
  return [...boot(-0.2, -0.08), ...boot(0.2, 0.1)];
}

/** A pair of woolly mittens on a string. */
function mittens(): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const x = side * 0.21;
    parts.push(
      paintGradient(at(ball(1, 2), { p: [x, 0.055, -0.04], s: [0.12, 0.055, 0.17] }), shade(T.wool, -0.12), T.wool),
      // The thumb, on the inside of each hand.
      part(ball(1, 1), T.wool, { p: [x - side * 0.112, 0.045, 0.0], s: [0.042, 0.04, 0.085], r: [0, side * 0.45, 0] }),
      part(capsule(0.05, 0.17, 10, 3), T.cuff, { p: [x, 0.05, 0.135], r: [0, 0, Math.PI / 2], s: [1, 1, 0.9] }),
      placed(cutOut(heartShape(0.036), 0.012, 0.1, T.knit, 0.004, 6), x, 0.05),
    );
  }
  const string = [
    [-0.21, 0.03, 0.2],
    [-0.15, 0.014, 0.3],
    [0, 0.014, 0.345],
    [0.15, 0.014, 0.3],
    [0.21, 0.03, 0.2],
  ] as const;
  parts.push(paint(tube(string.map((p): TubeJoint => ({ p, r: 0.012 })), 6, 3), T.string));
  return parts;
}

/** A wooden sled with red slats and blue runners that curl up at the front, and its rope. */
function sled(): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const x = side * 0.21;
    const runner = [
      [x, 0.02, 0.42],
      [x, 0.02, 0.05],
      [x, 0.02, -0.3],
      [x, 0.05, -0.41],
      [x, 0.13, -0.43],
      [x, 0.17, -0.37],
    ] as const;
    parts.push(paint(tube(runner.map((p): TubeJoint => ({ p, r: 0.022 })), 6, 2), T.runner));
    for (const z of [-0.22, 0.04, 0.3]) parts.push(part(rod([x, 0.03, z], [x * 0.82, 0.12, z], 0.016, 6), T.rail));
  }
  for (const z of [-0.22, 0.3]) parts.push(part(rod([-0.22, 0.12, z], [0.22, 0.12, z], 0.02, 6), T.rail));
  for (const x of [-0.165, -0.055, 0.055, 0.165]) {
    parts.push(part(softBox(0.09, 0.035, 0.66, 0.015, 1), T.seat, { p: [x, 0.155, 0.04] }));
  }
  const rope = [
    [-0.21, 0.16, -0.38],
    [-0.13, 0.03, -0.49],
    [0, 0.015, -0.53],
    [0.13, 0.03, -0.49],
    [0.21, 0.16, -0.38],
  ] as const;
  parts.push(paint(tube(rope.map((p): TubeJoint => ({ p, r: 0.014 })), 5, 3), T.rope));
  return parts;
}

/** A pinwheel lying on the table: its wheel of four bright sails at the far end of its stick. */
function pinwheel(): THREE.BufferGeometry[] {
  const hub = -0.2;
  const reach = 0.25;
  const parts: THREE.BufferGeometry[] = [part(rod([0, 0.022, hub + 0.02], [0, 0.022, 0.44], 0.022, 8), T.stick)];
  T.blades.forEach((color, i) => {
    const angle = (i / T.blades.length) * Math.PI * 2 + 0.3;
    const sail = new THREE.Shape();
    sail.moveTo(0, 0);
    sail.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
    sail.quadraticCurveTo(
      Math.cos(angle + 0.7) * reach * 0.85,
      Math.sin(angle + 0.7) * reach * 0.85,
      Math.cos(angle + 1.3) * reach * 0.55,
      Math.sin(angle + 1.3) * reach * 0.55,
    );
    sail.lineTo(0, 0);
    parts.push(placed(cutOut(sail, 0.012, 0.045 + i * 0.006, color, 0.004, 6), 0, -hub));
  });
  parts.push(part(cylinder(0.03, 0.03, 0.04, 10), T.pin, { p: [0, 0.09, hub] }), part(ball(0.035, 1), T.pin, { p: [0, 0.112, hub] }));
  return parts;
}

/** The things of Toby's game that are not among Sadie's things already. */
const WEATHER_THING_PARTS: Record<Exclude<WeatherThing, "sun-hat" | "umbrella" | "kite">, () => THREE.BufferGeometry[]> = {
  sunglasses,
  "rain-boots": rainBoots,
  mittens,
  sled,
  pinwheel,
};
/** The things Toby borrows from Sadie's letter game, and how big each is beside his own. */
const SADIE_THINGS = {
  "sun-hat": { name: "hat", scale: 1 },
  umbrella: { name: "umbrella", scale: 0.92 },
  kite: { name: "kite", scale: 1 },
} as const;

/** A thing to take out in some weather, ready to be picked up. */
export function weatherThingGeometry(name: string): THREE.BufferGeometry {
  if (own(SADIE_THINGS, name)) {
    const borrowed = SADIE_THINGS[name];
    if (borrowed.scale === 1) return thingGeometry(borrowed.name);
    return cached(`jungle-thing-${name}`, () => settled(at(thingGeometry(borrowed.name).clone(), { s: borrowed.scale })));
  }
  const thing = own(WEATHER_THING_PARTS, name) ? name : "sunglasses";
  return cached(`jungle-thing-${thing}`, () => settled(merge(WEATHER_THING_PARTS[thing]())));
}

// ---------------------------------------------------------------------------
// Fern's growing things
// ---------------------------------------------------------------------------

/** How big a picture of a growing thing is once it stands in a row, against a loose one. */
export const ROW_STAGE_SCALE = 0.6;
/** How far above the board of a row its pictures stand, as Rosie's pumpkins do. */
const ROW_LIFT = 0.008;
/** Where a loose picture settles in the open place of a row: as high as the others, and as small. */
export const STAGE_REST = { y: ROW_HEIGHT + ROW_LIFT, scale: ROW_STAGE_SCALE } as const;
/** The round tile under every picture, and its cream top. */
const STAGE_TILE = { radius: 0.44, height: 0.06, top: 0.4 };
/** Where the ground of a picture starts: on the tile. */
const GROUND = STAGE_TILE.height;

const G = J.growing;

/** A mound of soil for a plant to grow in. */
const SOIL = { radius: 0.26, height: 0.085 };
const SOIL_TOP = GROUND + SOIL.height;
const soil = () => [part(dome(SOIL.radius, 16, 3), G.soil, { p: [0, GROUND, 0], s: [1, SOIL.height / SOIL.radius, 1] })];

/** A round pond for the frogs, with ripples on it. */
const POND_TOP = GROUND + 0.022;
const pond = () => [
  part(cylinder(0.36, 0.36, 0.022, 24), G.water, { p: [0, GROUND + 0.011, 0] }),
  ...flatArc(0, 0, 0.25, 0.3, 1.5, 0.007, POND_TOP + 0.001, G.ripple, false, 10, 3),
  ...flatArc(0, 0, 0.3, 3.4, 4.9, 0.007, POND_TOP + 0.001, G.ripple, false, 10, 3),
];

/** A big green leaf for the butterflies, lying a little turned. */
const LEAF = { thickness: 0.022, turn: -0.35 };
const LEAF_TOP = GROUND + LEAF.thickness;
function leafGround(): THREE.BufferGeometry[] {
  const outline = new THREE.Shape();
  outline.moveTo(0, -0.34);
  outline.quadraticCurveTo(0.44, 0, 0, 0.36);
  outline.quadraticCurveTo(-0.44, 0, 0, -0.34);
  const vein = (from: Vec3, to: Vec3, r: number) => part(rod(from, to, r, 5), G.vein);
  return [
    cutOut(outline, LEAF.thickness, GROUND, G.leaf, 0, 10),
    vein([0, LEAF_TOP, 0.33], [0, LEAF_TOP, -0.3], 0.011),
    ...[0.13, -0.02, -0.16].flatMap((z) => [vein([0, LEAF_TOP, z], [0.13, LEAF_TOP, z - 0.1], 0.007), vein([0, LEAF_TOP, z], [-0.13, LEAF_TOP, z - 0.1], 0.007)]),
  ].map((piece) => at(piece, { r: [0, LEAF.turn, 0] }));
}

/** A stem growing out of the soil, a little bent, up to `height` above it. */
function stem(height: number): THREE.BufferGeometry {
  return paint(
    tube(
      [
        { p: [0, SOIL_TOP - 0.02, 0], r: 0.02 },
        { p: [0.012, SOIL_TOP + height * 0.5, 0.005], r: 0.018 },
        { p: [0, SOIL_TOP + height, 0], r: 0.016 },
      ],
      6,
      2,
    ),
    G.stem,
  );
}

/** A pair of leaves on a stem at height y, tipped up at their outer ends. */
function leafPair(y: number, size: number, color: string): THREE.BufferGeometry[] {
  return [-1, 1].map((side) =>
    part(ball(1, 1), color, { p: [side * size * 0.85, y, 0], s: [size, 0.017, size * 0.58], r: [0, 0, side * 0.42] }),
  );
}

/** A frog, or a froglet `size` times as big that still has its tail, sitting on a lily pad and facing the child. */
function frogParts(size: number, tail: boolean): THREE.BufferGeometry[] {
  const pad = new THREE.Shape();
  pad.moveTo(0, 0);
  pad.absarc(0, 0, 0.25, 0.35, Math.PI * 2 - 0.35, false);
  pad.lineTo(0, 0);
  const frog = [
    paintGradient(at(ball(1, 2), { p: [0, 0.075, -0.01], s: [0.13, 0.08, 0.12] }), G.frogShade, G.frog),
    part(ball(1, 1), G.belly, { p: [0, 0.06, 0.07], s: [0.085, 0.05, 0.055] }),
    part(torus(0.055, 0.008, 12, 3, Math.PI * 0.8), EYE, { p: [0, 0.09, 0.1], r: [-0.35, 0, Math.PI * 1.1], s: [1, 1, 0.6] }),
  ];
  for (const side of [-1, 1]) {
    frog.push(
      part(ball(0.045, 1), G.frog, { p: [side * 0.065, 0.14, 0.035] }),
      part(ball(0.022, 0), EYE, { p: [side * 0.068, 0.163, 0.062] }),
      part(ball(0.007, 0), G.wingSpot, { p: [side * 0.062, 0.182, 0.075] }),
      part(ball(1, 1), G.frogShade, { p: [side * 0.12, 0.04, 0.0], s: [0.055, 0.04, 0.1], r: [0, side * 0.3, 0] }),
      part(ball(1, 0), G.frog, { p: [side * 0.07, 0.015, 0.11], s: [0.03, 0.015, 0.045] }),
    );
  }
  if (tail) {
    frog.push(
      paint(
        tube(
          [
            { p: [0, 0.045, -0.1], r: 0.032 },
            { p: [0.02, 0.03, -0.18], r: 0.02 },
            { p: [-0.01, 0.02, -0.25], r: 0.006 },
          ],
          6,
          2,
        ),
        G.frog,
      ),
    );
  }
  return [
    ...pond(),
    at(cutOut(pad, 0.012, POND_TOP, G.pad, 0, 10), { r: [0, 2.2, 0] }),
    ...frog.map((piece) => at(piece, { s: size, p: [0, POND_TOP + 0.012, 0.02] })),
  ];
}

/** What each stage of each life cycle looks like, on its tile from y = GROUND. */
const STAGE_PARTS: Record<StageKind, () => THREE.BufferGeometry[]> = {
  seed: () => {
    const turn = 0.5;
    const along = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(0.07);
    const top = SOIL_TOP - 0.008 + 0.034;
    return [
      ...soil(),
      part(ball(1, 1), G.seed, { p: [0, SOIL_TOP - 0.008, 0.01], s: [0.065, 0.038, 0.095], r: [0, turn, 0] }),
      part(rod([-along.x, top, 0.01 - along.z], [along.x, top, 0.01 + along.z], 0.007, 5), G.seedLine),
    ];
  },
  sprout: () => [...soil(), stem(0.15), ...leafPair(SOIL_TOP + 0.165, 0.075, G.sprout)],
  bud: () => {
    const parts = [...soil(), stem(0.3), ...leafPair(SOIL_TOP + 0.14, 0.095, G.sprout)];
    parts.push(part(ball(1, 1), G.bud, { p: [0, SOIL_TOP + 0.36, 0], s: [0.055, 0.075, 0.055] }));
    for (let k = 0; k < 3; k++) {
      const angle = (k / 3) * Math.PI * 2 + 0.4;
      parts.push(
        part(ball(1, 1), G.stem, {
          p: [Math.cos(angle) * 0.035, SOIL_TOP + 0.315, Math.sin(angle) * 0.035],
          s: [0.022, 0.045, 0.012],
          r: [Math.sin(angle) * 0.5, 0, -Math.cos(angle) * 0.5],
        }),
      );
    }
    return parts;
  },
  flower: () => {
    const head = [part(ball(0.05, 1), G.heart, { s: [1, 0.55, 1] })];
    for (let k = 0; k < 6; k++) {
      const angle = (k / 6) * Math.PI * 2;
      head.push(
        part(ball(1, 1), G.petal, { p: [Math.sin(angle) * 0.088, -0.005, Math.cos(angle) * 0.088], s: [0.048, 0.018, 0.08], r: [0, angle, 0] }),
      );
    }
    return [
      ...soil(),
      stem(0.38),
      ...leafPair(SOIL_TOP + 0.15, 0.1, G.sprout),
      // The flower is turned a little towards the child, so its face shows.
      ...head.map((piece) => at(piece, { r: [0.55, 0, 0], p: [0, SOIL_TOP + 0.4, 0.03] })),
    ];
  },
  frogspawn: () => {
    const parts = pond();
    for (const [x, z] of [
      [0, 0],
      [0.1, 0.02],
      [-0.09, 0.04],
      [0.04, 0.1],
      [-0.04, -0.09],
      [0.08, -0.08],
      [-0.11, -0.05],
    ] as const) {
      parts.push(
        part(ball(0.055, 1), G.jelly, { p: [x, POND_TOP + 0.02, z] }),
        part(ball(0.017, 0), G.tadpole, { p: [x + 0.008, POND_TOP + 0.07, z - 0.006], s: [1, 0.6, 1] }),
      );
    }
    return parts;
  },
  tadpole: () => [
    ...pond(),
    part(ball(1, 1), G.tadpole, { p: [-0.07, POND_TOP + 0.035, 0], s: [0.09, 0.05, 0.07] }),
    paint(
      at(
        tube(
          [
            { p: [-0.01, 0, 0], r: 0.04 },
            { p: [0.08, 0, 0.035], r: 0.03 },
            { p: [0.16, 0, -0.02], r: 0.02 },
            { p: [0.24, 0, 0.02], r: 0.008 },
          ],
          6,
          2,
        ),
        { s: [1, 0.45, 1], p: [0, POND_TOP + 0.03, 0] },
      ),
      G.tadpole,
    ),
    ...[-1, 1].flatMap((side) => [
      part(ball(0.017, 1), G.wingSpot, { p: [-0.12, POND_TOP + 0.065, side * 0.035] }),
      part(ball(0.01, 0), EYE, { p: [-0.13, POND_TOP + 0.078, side * 0.037] }),
    ]),
  ],
  froglet: () => frogParts(0.72, true),
  frog: () => frogParts(1, false),
  egg: () => [
    ...leafGround(),
    ...[
      [-0.04, -0.03],
      [0.03, -0.05],
      [0.0, 0.025],
      [0.065, 0.02],
      [-0.06, 0.05],
    ].map(([x, z]) => part(ball(0.038, 1), G.egg, { p: [x, LEAF_TOP + 0.042, z], s: [1, 1.25, 1] })),
  ],
  caterpillar: () => {
    const parts = leafGround();
    const body = [
      [-0.2, 0.06],
      [-0.13, 0.02],
      [-0.06, -0.01],
      [0.01, 0.0],
      [0.08, 0.03],
      [0.15, 0.035],
    ] as const;
    body.forEach(([x, z], i) => {
      const r = i === 0 ? 0.04 : 0.052;
      parts.push(
        part(ball(r, 1), G.caterpillar, { p: [x, LEAF_TOP + r - 0.006, z] }),
        part(ball(0.016, 0), G.spot, { p: [x, LEAF_TOP + 2 * r - 0.01, z], s: [1, 0.5, 1] }),
      );
    });
    // The head, looking round at the child.
    const head: Vec3 = [0.225, LEAF_TOP + 0.062, 0.04];
    parts.push(part(ball(0.062, 1), G.caterpillarHead, { p: head }));
    for (const side of [-1, 1]) {
      parts.push(
        part(ball(0.014, 0), EYE, { p: [head[0] + 0.03 + side * 0.012, head[1] + 0.02, head[2] + 0.048] }),
        part(rod([head[0] + side * 0.02, head[1] + 0.05, head[2] - 0.01], [head[0] + side * 0.04, head[1] + 0.11, head[2] - 0.04], 0.006, 4), G.caterpillarHead),
        part(ball(0.014, 0), G.caterpillarHead, { p: [head[0] + side * 0.04, head[1] + 0.11, head[2] - 0.04] }),
      );
    }
    return parts;
  },
  chrysalis: () => [
    ...leafGround(),
    part(rod([-0.24, LEAF_TOP + 0.022, -0.2], [0.24, LEAF_TOP + 0.022, -0.26], 0.022, 6), G.twig),
    part(rod([0.02, LEAF_TOP + 0.03, -0.225], [0.02, LEAF_TOP + 0.05, -0.15], 0.007, 4), G.twig),
    part(ball(1, 1), G.chrysalis, { p: [0.02, LEAF_TOP + 0.055, -0.025], s: [0.065, 0.055, 0.13] }),
    part(cone(0.03, 0.06, 8), G.chrysalis, { p: [0.02, LEAF_TOP + 0.05, 0.12], r: [Math.PI / 2, 0, 0] }),
    ...[
      [-0.025, -0.07],
      [0.065, -0.07],
      [0.02, -0.11],
    ].map(([x, z]) => part(ball(0.012, 0), G.gold, { p: [x, LEAF_TOP + 0.1, z] })),
  ],
  butterfly: () => {
    const y = LEAF_TOP + 0.05;
    const parts = leafGround();
    for (const side of [-1, 1]) {
      parts.push(
        part(ball(1, 1), G.wing, { p: [side * 0.12, y + 0.02, -0.06], s: [0.13, 0.012, 0.1], r: [0, side * 0.35, side * 0.22] }),
        part(ball(1, 1), G.wingLow, { p: [side * 0.09, y + 0.01, 0.07], s: [0.09, 0.012, 0.075], r: [0, -side * 0.4, side * 0.18] }),
        part(ball(0.022, 0), G.wingSpot, { p: [side * 0.17, y + 0.06, -0.075], s: [1, 0.4, 1] }),
        part(ball(0.016, 0), G.wingSpot, { p: [side * 0.11, y + 0.03, 0.085], s: [1, 0.4, 1] }),
        part(rod([side * 0.015, y + 0.04, -0.12], [side * 0.06, y + 0.06, -0.21], 0.006, 4), G.body),
        part(ball(0.014, 0), G.body, { p: [side * 0.062, y + 0.06, -0.215] }),
      );
    }
    parts.push(
      part(capsule(0.024, 0.16, 8, 3), G.body, { p: [0, y + 0.02, 0.005], r: [Math.PI / 2, 0, 0] }),
      part(ball(0.03, 1), G.body, { p: [0, y + 0.03, -0.11] }),
    );
    return parts;
  },
};

const isStage = (kind: string): kind is StageKind => own(STAGE_PARTS, kind);

/** A picture of a stage, standing on its round tile. */
function stageParts(stage: StageKind): THREE.BufferGeometry[] {
  return [
    part(cylinder(STAGE_TILE.radius, STAGE_TILE.radius, STAGE_TILE.height, 24), G.tile, { p: [0, STAGE_TILE.height / 2, 0] }),
    part(disc(STAGE_TILE.top, 24), G.tileTop, { p: [0, STAGE_TILE.height + 0.0005, 0] }),
    ...STAGE_PARTS[stage](),
  ];
}

/** A loose picture of one stage of a life cycle, ready to be picked up. */
export function stageGeometry(kind: string): THREE.BufferGeometry {
  const stage: StageKind = isStage(kind) ? kind : "seed";
  return cached(`jungle-stage-${stage}`, () => merge(stageParts(stage)));
}

/**
 * A board with a life cycle on it, stage after stage from left to right. One
 * place is open, and a dotted ring shows that a picture is still to come
 * there. The pictures in a row are the loose ones, shrunk to fit.
 */
export function growingRowGeometry(shows: readonly string[]): THREE.BufferGeometry {
  return cached(`jungle-row-${shows.join("-")}`, () => {
    const toys = GAME_TOYS;
    const board = stageShape("growing");
    const gap = sequenceGap(shows);
    const parts: THREE.BufferGeometry[] = [
      paintGradient(
        at(softBox(board.targetWidth, ROW_HEIGHT, board.targetDepth, 0.07, 2), { p: [0, ROW_HEIGHT / 2, 0] }),
        toys.boardEdge,
        toys.board,
      ),
    ];
    for (let place = 0; place < SEQUENCE_PLACES; place++) {
      const x = sequencePlaceX(place);
      const stage = shows[place];
      if (place === gap) parts.push(...openPlace(x, ROW_HEIGHT, toys.board));
      else if (stage !== undefined && isStage(stage)) {
        parts.push(...stageParts(stage).map((piece) => at(piece, { p: [x, STAGE_REST.y, 0], s: ROW_STAGE_SCALE })));
      }
    }
    return merge(parts);
  });
}

// ---------------------------------------------------------------------------
// Sasha's clocks
// ---------------------------------------------------------------------------

/** How a clock is laid out: how far its rim reaches, how far from its middle the hours are written, and how high its face is. */
export const CLOCK_DIAL = { radius: 0.8, numerals: 0.58, face: 0.075 } as const;
/** How tall the hours on a clock are, and half the width of their strokes. */
const HOUR_WRITING = { size: 0.19, weight: 0.024 };
/** An hour token settles over the pin of the hands, small enough to leave both hands showing. */
export const CLOCK_REST = { y: CLOCK_DIAL.face + 0.05, scale: 0.42 } as const;

/** How far round from 12 an hour is, clockwise as seen from above: 12 is at the top, away from the child, and 3 on the right. */
export function hourAngle(hour: string): number {
  return ((Number(hour) % 12) * Math.PI) / 6;
}

const isHour = (hour: string) => (CLOCK_HOURS as readonly string[]).includes(hour);

/** A point of a dial: `distance` from its middle in the direction of `angle`, at height y. */
const onDial = (angle: number, distance: number, y: number): Vec3 => [Math.sin(angle) * distance, y, -Math.cos(angle) * distance];

/** The long hand, pointing at 12, and the short hand, before it is turned to its hour. Both turn about the middle of the clock. */
const MINUTE_HAND: readonly Point[] = [
  [-0.022, -0.08],
  [0.022, -0.08],
  [0.016, 0.33],
  [0.045, 0.33],
  [0, 0.42],
  [-0.045, 0.33],
  [-0.016, 0.33],
];
const HOUR_HAND: readonly Point[] = [
  [-0.032, -0.065],
  [0.032, -0.065],
  [0.028, 0.19],
  [0.07, 0.19],
  [0, 0.3],
  [-0.07, 0.19],
  [-0.028, 0.19],
];

/**
 * One of Sasha's clocks, showing an o'clock time: the long hand at 12 and the
 * short hand at the hour. The twelve hours are written round every clock,
 * and only the short hand tells the clocks apart.
 */
export function clockGeometry(hour: string): THREE.BufferGeometry {
  const kind = isHour(hour) ? hour : "12";
  return cached(`jungle-clock-${kind}`, () => {
    const K = J.clocks;
    const face = CLOCK_DIAL.face;
    const parts = [
      paintGradient(at(cylinder(CLOCK_DIAL.radius, CLOCK_DIAL.radius, 0.07, 40), { p: [0, 0.035, 0] }), shade(K.rim, -0.15), K.rim),
      part(torus(0.755, 0.03, 48, 5), K.bezel, { p: [0, 0.07, 0], r: [Math.PI / 2, 0, 0] }),
      part(cylinder(0.73, 0.73, 0.006, 40), K.face, { p: [0, face - 0.003, 0] }),
      ...CLOCK_HOURS.map((n) =>
        part(flatGlyph(n, HOUR_WRITING.size, HOUR_WRITING.weight), GAME_TOYS.numeral, { p: onDial(hourAngle(n), CLOCK_DIAL.numerals, face + 0.001) }),
      ),
      cutOut(MINUTE_HAND, 0.012, face + 0.004, K.minuteHand),
      at(cutOut(HOUR_HAND, 0.014, face + 0.018, K.hourHand), { r: [0, -hourAngle(kind), 0] }),
      part(ball(0.036, 1), K.pin, { p: [0, face + 0.028, 0], s: [1, 0.6, 1] }),
    ];
    return merge(parts);
  });
}

/** A round token with an hour written big on it. */
export function hourTokenGeometry(hour: string): THREE.BufferGeometry {
  const kind = isHour(hour) ? hour : "12";
  return cached(`jungle-hour-${kind}`, () => {
    const K = J.clocks;
    return merge([
      paintGradient(at(cylinder(0.34, 0.34, 0.09, 28), { p: [0, 0.045, 0] }), shade(K.token, -0.15), K.token),
      part(cylinder(0.29, 0.29, 0.006, 28), K.face, { p: [0, 0.09, 0] }),
      part(flatGlyph(kind, 0.38, 0.04), GAME_TOYS.numeral, { p: [0, 0.094, 0] }),
    ]);
  });
}

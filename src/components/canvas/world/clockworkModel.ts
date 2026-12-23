/**
 * The clockwork robots of Cogwheel City: small, round tin toys, each stopped
 * in the middle of what it was doing on a copper cogwheel set in the ground.
 * Run down, a robot hangs its head with its eyes shut and its arms down; wound
 * up with the key in its back, it stands tall, opens its eyes and waves. Its
 * coat takes the colour of its place (see `jobModels`, which the helping jobs
 * of every world are in).
 */
import * as THREE from "three";
import { at, ball, box, cone, cylinder, dome, merge, paint, paintGradient, part, rod, torus, tube, turned, type Vec3 } from "../lib/geometry";

export const CLOCKWORK = {
  /** What stops Milo: how far it reaches, and how high. */
  radius: 0.42,
  solid: 0.9,
  /** Its coat, white where it takes the colour of its place. */
  coat: "#ffffff",
  face: "#fff3dc",
  eye: "#33424f",
  lit: "#fff0a0",
  smile: "#7b5a4a",
  hand: "#e8b65a",
  key: "#d99a35",
  joint: "#8b98a5",
  foot: "#5b6976",
  plate: "#c97b42",
  plateDark: "#9d5b30",
} as const;

const C = CLOCKWORK;
type Piece = THREE.BufferGeometry;

/** Pieces leaned forward (more than nothing) about a level line across them, at a height. */
const leaned = (pieces: Piece[], [, y, z]: Vec3, angle: number) => merge(pieces).translate(0, -y, -z).rotateX(angle).translate(0, y, z);

/*
 * Six of these stand in the city, and a child sees one from a few steps away,
 * so each is made of few, large, plain pieces: what a tin toy is made of too.
 */

/** The head, modelled upright: a tin pot with a pale face, two eyes, a bolt at each side and a little lamp on a stalk. */
function head(awake: boolean): Piece[] {
  const eyes = [-1, 1].flatMap((side) =>
    awake
      ? [
          part(cylinder(0.072, 0.078, 0.03, 10), C.eye, { p: [side * 0.092, 0.88, 0.258], r: [Math.PI / 2, 0, 0] }),
          part(ball(0.027, 0), C.lit, { p: [side * 0.092 + 0.022, 0.905, 0.274], s: [1, 1, 0.5] }),
        ]
      : [part(rod([side * 0.092 - 0.055, 0.872, 0.254], [side * 0.092 + 0.055, 0.872, 0.254], 0.013, 4), C.eye)],
  );
  return [
    paint(turned([[0.13, 0.7], [0.235, 0.74], [0.25, 0.88], [0.2, 1.0], [0, 1.05]], 11), C.coat, 1),
    part(cylinder(1, 1.05, 1, 14), C.face, { p: [0, 0.862, 0.2], r: [Math.PI / 2, 0, 0], s: [0.205, 0.1, 0.112] }),
    ...eyes,
    part(torus(0.05, 0.012, 5, 3, Math.PI), C.smile, awake ? { p: [0, 0.822, 0.254], r: [0, 0, Math.PI] } : { p: [0, 0.81, 0.254], r: [0, 0, Math.PI], s: [0.55, 0.3, 1] }),
    ...[-1, 1].map((side) => part(cone(0.055, 0.06, 7), C.joint, { p: [side * 0.262, 0.87, 0], r: [0, 0, side * -(Math.PI / 2)] })),
    part(rod([0, 1.04, 0], [0, 1.13, 0], 0.014, 3), C.joint),
    part(ball(0.047, 0), awake ? C.lit : C.joint, { p: [0, 1.165, 0] }),
  ];
}

/** An arm from its shoulder to a round mitten; `sway` is how far a waving one moves. */
function arm(points: readonly Vec3[], sway = 0): Piece[] {
  const end = points[points.length - 1];
  const limb = paint(tube(points.map((p) => ({ p, r: 0.042 })), 5, 1), C.joint);
  // Only what is above the shoulder moves, and the hand the most.
  const low = points[0][1];
  if (sway > 0) for (let i = 0; i < limb.attributes.position.count; i++) limb.attributes.traits.setY(i, sway * Math.max(0, Math.min(1, (limb.attributes.position.getY(i) - low) / (end[1] - low))));
  return [limb, part(ball(0.08, sway > 0 ? 1 : 0), C.hand, { p: end }, 0, sway)];
}

/** The key in its back: a stem and two round wings, turned about the stem. */
function key(turn: number): Piece {
  return merge([
    part(cylinder(0.026, 0.026, 0.2, 4), C.key, { p: [0, 0, -0.09], r: [Math.PI / 2, 0, 0] }),
    ...[-1, 1].map((side) => part(torus(0.064, 0.023, 8, 3), C.key, { p: [side * 0.084, 0, -0.2] })),
  ])
    .rotateZ(turn)
    .translate(0, 0.46, -0.27);
}

/** The body, modelled upright: a round tin coat with a dial on the front and the key at the back. */
function body(turn: number): Piece[] {
  return [
    paint(turned([[0.18, 0.2], [0.3, 0.3], [0.3, 0.5], [0.15, 0.67], [0.12, 0.75]], 11), C.coat, 1),
    part(cylinder(0.075, 0.09, 0.04, 10), C.face, { p: [0, 0.47, 0.292], r: [Math.PI / 2 + 0.12, 0, 0] }),
    key(turn),
  ];
}

const legs = () =>
  [-1, 1].flatMap((side) => [
    part(cylinder(0.05, 0.055, 0.14, 5, true), C.joint, { p: [side * 0.13, 0.16, 0] }),
    part(dome(1, 8, 2), C.foot, { p: [side * 0.14, 0.05, 0.035], s: [0.11, 0.085, 0.15] }),
  ]);

export function buildClockwork(): { base: Piece; before: Piece; after: Piece; focus: number } {
  // The cogwheel it stands on, level with the paving but for its rounded edge.
  const teeth = 12;
  const base = merge([
    paintGradient(at(cylinder(0.6, 0.64, 0.1, 24), { p: [0, 0, 0] }), C.plateDark, C.plate),
    ...Array.from({ length: teeth }, (_, i) => {
      const angle = (i * Math.PI * 2) / teeth;
      return part(box(0.15, 0.09, 0.15), C.plate, { p: [Math.sin(angle) * 0.66, -0.004, Math.cos(angle) * 0.66], r: [0, angle, 0] });
    }),
    part(torus(0.44, 0.018, 18, 4), C.plateDark, { p: [0, 0.052, 0], r: [Math.PI / 2, 0, 0] }),
  ]);

  // Run down: bent forward at the hips, its head hanging, both arms straight down.
  const hips: Vec3 = [0, 0.24, 0];
  const before = merge([
    ...legs(),
    leaned([...body(0.12), leaned(head(false), [0, 0.7, 0.03], 0.42)], hips, 0.3),
    ...[-1, 1].flatMap((side) => arm([[side * 0.28, 0.56, 0.12], [side * 0.35, 0.42, 0.17], [side * 0.34, 0.27, 0.19]])),
  ]);

  // Wound up: standing straight, one hand on its hip and the other up beside its head, waving.
  const after = merge([
    ...legs(),
    ...body(Math.PI / 2),
    ...head(true),
    ...arm([[-0.26, 0.58, 0], [-0.41, 0.48, 0.02], [-0.35, 0.34, 0.09]]),
    ...arm([[0.26, 0.58, 0.02], [0.42, 0.66, 0.04], [0.45, 0.9, 0.06]], 0.055),
  ]);
  return { base, before, after, focus: 0.86 };
}

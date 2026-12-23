/**
 * What the Gear Train is played with, on Gordon's board: the gears in their
 * four sizes, the pegs, the handle, the arrows that say which way a gear
 * turns, the bell, and the windmill, the clock house and the roundabout that
 * the first trains set going. A gear's middle is at nothing, and everything
 * on the board looks south (+z), towards the child; the board's face is at
 * z = 0 for all that hangs on it.
 */
import * as THREE from "three";
import { GEARS } from "@/game/logic/gearTrain";
import { BELL_SIGN, HANDLE_SIGN, QUESTION_SIGN, waySign, type Outline } from "@/game/world/city/signs";
import { at, ball, box, cone, cylinder, extrude, merge, part, rod, torus, turned, type Vec3 } from "../../lib/geometry";
import { buildCog, cogReach } from "./cogs";
import { frontOf, towardsUs, withoutBack, type Geo } from "./kit";
import { BADGE_PAINT, BRASS, COPPER, ENAMEL, GEAR_PAINT, SIGN_PAINT, STEEL, WALL, WOOD } from "./palette";

/** The teeth of the gears there are. */
export type GearSize = 8 | 12 | 16 | 32;
export const GEAR_SIZES: readonly GearSize[] = [8, 12, 16, 32];

/** How thick a gear is. */
export const GEAR_THICK = 0.15;
/** How far in front of the board's face things have their middles: a gear on its peg, one that is too big for its place, and what is drawn on a gear. */
export const OFF = { sign: 0.02, ring: 0.05, gear: 0.17, belt: 0.3, crank: 0.27, arrow: 0.44, big: 0.52 } as const;

export function buildBoardCog(teeth: GearSize): Geo {
  const { face, side, mark } = GEAR_PAINT[teeth];
  return towardsUs(buildCog(teeth, GEARS.per, { face, side, hub: BRASS.mid, mark, spokes: teeth === 32 ? 6 : teeth === 16 ? 5 : teeth === 12 ? 4 : 0, thick: GEAR_THICK }));
}

/** A peg in the board, with a pale ring round its foot. */
export function buildPeg(): Geo {
  return merge([part(withoutBack(cylinder(0.17, 0.19, 0.04, 16).rotateX(Math.PI / 2)), GEAR_PAINT[16].side, { p: [0, 0, 0.02] }), part(withoutBack(cylinder(0.075, 0.09, 0.26, 10).rotateX(Math.PI / 2)), BRASS.light, { p: [0, 0, 0.15] })]);
}

/** The rail on which the last peg of the third round slides, from nothing to one along x. */
export const buildBoardRail = (): Geo => part(withoutBack(box(1, 0.11, 0.06)), STEEL.mid, { p: [0.5, 0, 0.03] });

/** The two straps of a belt that passes the turning on, from nothing to one up. */
export const buildStrap = (): Geo => merge([-1, 1].map((side) => part(withoutBack(box(0.035, 1, 0.03)), COPPER.light, { p: [side * 0.07, 0.5, 0] })));

/** The ring round the peg that is picked out: just wider than the gear on it, or than the bare peg. */
export function buildPickRing(teeth: GearSize | 0): Geo {
  const inner = teeth === 0 ? 0.26 : cogReach(teeth, GEARS.per).tip + 0.03;
  const sides = teeth === 32 ? 48 : teeth === 0 ? 20 : 32;
  const flat = (from: number, to: number, z: number, colour: string) => part(new THREE.RingGeometry(from, to, sides).deleteAttribute("uv"), colour, { p: [0, 0, z] });
  return merge([flat(inner, inner + 0.08, 0, SIGN_PAINT.plain)]);
}

/** The handle on the first gear, which goes round with it: an arm from the hub, and a knob towards the child that goes round outside the plate with the arrow. */
export function buildCrank(): Geo {
  const knob = 0.54;
  return merge([
    part(cylinder(0.1, 0.1, 0.12, 10).rotateX(Math.PI / 2), BRASS.light, { p: [0, 0, 0.02] }),
    part(rod([0, 0, 0.06], [knob, 0, 0.09], 0.045, 6), BRASS.mid),
    part(cylinder(0.06, 0.05, 0.2, 8).rotateX(Math.PI / 2), WOOD.light, { p: [knob, 0, 0.17] }),
    part(ball(0.1, 1), ENAMEL.red, { p: [knob, 0, 0.29] }),
  ]);
}

/** The pictures drawn on the board, by their names. */
export type BoardSign = "clockwise" | "against" | "question" | "bell" | "handle";
const PICTURES: Readonly<Record<BoardSign, readonly Outline[]>> = { clockwise: waySign(1), against: waySign(-1), question: QUESTION_SIGN, bell: BELL_SIGN, handle: HANDLE_SIGN };

/** A picture, one from its middle to its edge, flat and facing the child. */
export function buildBoardSign(sign: BoardSign, look: keyof typeof SIGN_PAINT): Geo {
  return merge(PICTURES[sign].map((outline) => part(frontOf(extrude(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), 0.01, 0, 1)), SIGN_PAINT[look])));
}

/** A picture on a round plate of its own, one from its middle to its rim, to be read on a gear of any colour: white on dark, or for what the child has said dark on gold. */
export function buildBadge(sign: BoardSign, look: keyof typeof BADGE_PAINT): Geo {
  const { plate, ink } = BADGE_PAINT[look];
  return merge([
    part(new THREE.CircleGeometry(1, 28).deleteAttribute("uv"), ink),
    part(new THREE.CircleGeometry(0.93, 28).deleteAttribute("uv"), plate, { p: [0, 0, 0.012] }),
    ...PICTURES[sign].map((outline) => part(frontOf(extrude(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x * 0.82, y * 0.82))), 0.01, 0, 1)), ink, { p: [0, 0, 0.02] })),
  ]);
}

/** The bell over the last gear, hanging from its nail at nothing. */
export function buildBell(): Geo {
  return merge([
    part(torus(0.05, 0.018, 10, 5), BRASS.dark, { p: [0, -0.05, 0] }),
    part(turned([[0, -0.09], [0.1, -0.1], [0.15, -0.18], [0.17, -0.3], [0.24, -0.4], [0.25, -0.44], [0.2, -0.44], [0.13, -0.3]], 14), BRASS.light),
    part(ball(0.06, 1), BRASS.dark, { p: [0, -0.46, 0] }),
  ]);
}

/** The pin at the rim of the last gear that touches the bell each time it comes by: its foot at nothing, and its length up. */
export const buildPin = (): Geo => merge([part(box(0.05, 0.16, 0.05), ENAMEL.red, { p: [0, 0.04, 0] }), part(ball(0.055, 1), ENAMEL.red, { p: [0, 0.13, 0] })]);

// ---------------------------------------------------------------------------
// What the first round's trains set going, on top of the board
// ---------------------------------------------------------------------------

/** The shelf that they stand on: how far its top is over the board's upper edge, and where its middle is in front of the board's face. */
export const SHELF = { up: 0.27, off: -0.02 } as const;
/** The shelf, its top at nothing. */
export const buildShelf = (): Geo => merge([part(box(1.04, 0.06, 0.94), WOOD.mid, { p: [0, -0.03, 0] }), ...[-1, 1].map((side) => part(box(0.07, 0.12, 0.6), WOOD.dark, { p: [side * 0.4, -0.12, 0.06] }))]);

/** How high over the frame anything of theirs comes. */
export const PRIZE_ROOM = 1.2;
/** Where the middle of the windmill's sails is, and where the cuckoo's doorway is. */
export const SAILS_AT = { x: 0, y: 0.68, z: 0.25 } as const;
export const DOORWAY = { x: 0, y: 0.42, z: 0.12 } as const;

export function buildMillTower(): Geo {
  return merge([
    part(cylinder(0.17, 0.27, 0.72, 8), WALL.cream, { p: [0, 0.36, 0] }),
    part(cylinder(0.275, 0.29, 0.08, 8), COPPER.mid, { p: [0, 0.04, 0] }),
    part(cone(0.23, 0.26, 8), ENAMEL.teal, { p: [0, 0.85, 0] }),
    part(withoutBack(box(0.13, 0.24, 0.08)), ENAMEL.red, { p: [0, 0.2, 0.22] }),
    part(cylinder(0.035, 0.035, 0.2, 6).rotateX(Math.PI / 2), COPPER.dark, { p: [0, SAILS_AT.y, 0.16] }),
  ]);
}

/** The windmill's four sails, their middle at nothing. */
export function buildMillSails(): Geo {
  return merge([
    ...[0, 1, 2, 3].flatMap((k) => {
      const turn: Vec3 = [0, 0, (k * Math.PI) / 2];
      return [part(at(box(0.05, 0.48, 0.03), { p: [0, 0.25, 0] }), WOOD.dark, { r: turn }), part(at(box(0.15, 0.32, 0.02), { p: [0.085, 0.32, 0.01] }), k % 2 ? ENAMEL.cream : ENAMEL.yellow, { r: turn })];
    }),
    part(ball(0.06, 1), BRASS.light, { p: [0, 0, 0.03] }),
  ]);
}

/** The clock house, with an open doorway high up for its bird. */
export function buildClockHouse(): Geo {
  const roof = (side: number) => part(box(0.56, 0.06, 0.5), ENAMEL.blue, { p: [side * 0.2, 0.86, 0], r: [0, 0, side * -0.72] });
  return merge([
    part(box(0.66, 0.7, 0.36), WALL.butter, { p: [0, 0.35, 0] }),
    part(new THREE.CylinderGeometry(0.38, 0.38, 0.34, 3).deleteAttribute("uv").rotateX(Math.PI / 2).rotateZ(Math.PI), WALL.butter, { p: [0, 0.82, 0], s: [1, 0.72, 1] }),
    roof(-1),
    roof(1),
    part(box(0.76, 0.06, 0.44), COPPER.mid, { p: [0, 0.03, 0] }),
    part(withoutBack(cylinder(0.15, 0.15, 0.05, 14).rotateX(Math.PI / 2)), ENAMEL.cream, { p: [0, 0.72, 0.19] }),
    part(withoutBack(box(0.025, 0.11, 0.02)), STEEL.dark, { p: [0, 0.76, 0.225] }),
    part(withoutBack(box(0.08, 0.025, 0.02)), STEEL.dark, { p: [0.03, 0.72, 0.225] }),
    // The doorway, dark inside, with a door folded back at each side.
    part(withoutBack(box(0.26, 0.3, 0.02)), STEEL.dark, { p: [DOORWAY.x, DOORWAY.y, 0.185] }),
    ...[-1, 1].map((side) => part(box(0.03, 0.3, 0.14), ENAMEL.red, { p: [side * 0.15, DOORWAY.y, 0.24], r: [0, side * 0.5, 0] })),
  ]);
}

/** The cuckoo on its little board: it comes out of the doorway, towards +z, and goes in again. */
export function buildCuckoo(): Geo {
  return merge([
    part(box(0.16, 0.03, 0.26), WOOD.mid, { p: [0, -0.12, -0.02] }),
    part(ball(0.085, 1), ENAMEL.blue, { p: [0, -0.03, 0], s: [1, 1, 1.25] }),
    part(ball(0.065, 1), ENAMEL.blue, { p: [0, 0.07, 0.05] }),
    part(ball(0.045, 0), ENAMEL.cream, { p: [0, -0.03, 0.08] }),
    part(cone(0.028, 0.07, 5), ENAMEL.yellow, { p: [0, 0.065, 0.13], r: [Math.PI / 2, 0, 0] }),
    ...[-1, 1].map((side) => part(ball(0.013, 0), STEEL.dark, { p: [side * 0.035, 0.09, 0.1] })),
  ]);
}

/** The roundabout's foot and its pole. */
export const buildRoundabout = (): Geo => merge([part(cylinder(0.42, 0.46, 0.1, 16), COPPER.mid, { p: [0, 0.05, 0] }), part(cylinder(0.05, 0.05, 0.8, 8), ENAMEL.cream, { p: [0, 0.5, 0] })]);

/** What goes round on it: a striped roof, and four little ducks under it in as many colours. */
export function buildRoundaboutTop(): Geo {
  const coats = [ENAMEL.yellow, ENAMEL.red, ENAMEL.blue, ENAMEL.green];
  return merge([
    part(cylinder(0.4, 0.4, 0.03, 16), ENAMEL.cream, { p: [0, 0.13, 0] }),
    ...Array.from({ length: 8 }, (_, k) => part(new THREE.ConeGeometry(0.5, 0.26, 2, 1, false, (k * Math.PI) / 4, Math.PI / 4).deleteAttribute("uv"), k % 2 ? ENAMEL.cream : ENAMEL.red, { p: [0, 0.91, 0] })),
    ...coats.flatMap((coat, k) => {
      const angle = (k * Math.PI) / 2;
      const [x, z] = [Math.cos(angle) * 0.29, Math.sin(angle) * 0.29];
      return [
        part(cylinder(0.014, 0.014, 0.66, 4, true), BRASS.light, { p: [x, 0.46, z] }),
        part(ball(0.095, 1), coat, { p: [x, 0.36, z], r: [0, -angle, 0], s: [0.85, 0.8, 1.3] }),
        part(ball(0.06, 1), coat, { p: [x - Math.sin(angle) * 0.1, 0.47, z + Math.cos(angle) * 0.1] }),
        part(cone(0.026, 0.06, 4), BRASS.mid, { p: [x - Math.sin(angle) * 0.17, 0.46, z + Math.cos(angle) * 0.17], r: [Math.PI / 2, 0, angle] }),
      ];
    }),
  ]);
}

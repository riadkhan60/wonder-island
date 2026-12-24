/**
 * A singing propeller of Skylark Airfield, for Milo to hop on: three broad
 * blades on a dark round plate that is sunk in the grass. The blades and the
 * ring round them are painted white, to take the colour of its note. When it
 * sings it whirrs, and slows down again.
 */
import * as THREE from "three";
import { cylinder, disc, merge, paint, part, skin, turned, type Vec3 } from "../../lib/geometry";
import { PAINT } from "./palette";

const { cos, PI, sin } = Math;

export const SINGING_PROPELLER = { blades: 3, plate: PAINT.navy, rim: PAINT.metal, hub: PAINT.cream } as const;

/** How wide a blade is to either side, from its foot to its round tip: how far out, and how many radians round the middle at that distance. */
const BLADE: readonly (readonly [far: number, half: number])[] = [[0.12, 0.62], [0.26, 0.66], [0.45, 0.62], [0.62, 0.55], [0.73, 0.42], [0.79, 0.24], [0.815, 0.06]];
const SIDES = 20;
/** The blades lie so high over the plate, the edge that goes first a little higher than the other, and are cut down to the plate all round. */
const [LEADS, TRAILS, PLATE] = [0.05, 0.036, 0.014];

function blade(angle: number): THREE.BufferGeometry {
  const at = (far: number, turn: number, y: number): Vec3 => [sin(angle + turn) * far, y, cos(angle + turn) * far];
  const rows = BLADE.map(([far, half]) => [at(far, half, PLATE), at(far, half, LEADS), at(far, 0, (LEADS + TRAILS) / 2 + 0.004), at(far, -half, TRAILS), at(far, -half, PLATE)]);
  return paint(skin(rows, true), "#ffffff", 1);
}

export function buildSingingPropeller(): THREE.BufferGeometry {
  return merge([
    // The rim, down into the grass; the ring in the colour of the note; and the plate inside it.
    paint(turned([[0.96, -0.3], [1, -0.02], [0.985, 0.02], [0.95, 0.026]], SIDES), SINGING_PROPELLER.rim),
    paint(turned([[0.95, 0.026], [0.86, 0.022]], SIDES), "#ffffff", 1),
    paint(turned([[0.86, 0.022], [0.845, PLATE], [0, PLATE]], SIDES), SINGING_PROPELLER.plate),
    ...Array.from({ length: SINGING_PROPELLER.blades }, (_, i) => blade((i / SINGING_PROPELLER.blades) * PI * 2)),
    part(cylinder(0.12, 0.17, 0.045, 10, true), SINGING_PROPELLER.hub, { p: [0, PLATE + 0.0225, 0] }),
    part(disc(0.12, 10), SINGING_PROPELLER.hub, { p: [0, PLATE + 0.045, 0] }),
  ]);
}

export const WHIRR = {
  /** Radians a second when its note sounds: more than a turn, and never so fast that its blades flicker. */
  full: 7.5,
  /** How fast it slows down: after so many seconds it has lost most of its speed. */
  fades: 0.55,
} as const;

/** How far a propeller turns in `dt` seconds, and how fast it goes after them: the same however the time is cut up. */
export function whirr(speed: number, dt: number): { turned: number; speed: number } {
  // So slow that nobody sees it move.
  if (speed < 0.02) return { turned: 0, speed: 0 };
  const left = Math.exp(-dt / WHIRR.fades);
  return { turned: speed * WHIRR.fades * (1 - left), speed: speed * left };
}

/**
 * Milo's parachute at Skylark Airfield: a round roof of striped cloth over his
 * ears, on strings that come together in two grips, which he holds on to, and
 * are tied to his shoulders. It opens by itself whenever he is let go high up
 * in the air, leans the way he steers, and folds away as soon as he stands on
 * something. The model is made in Milo's own frame, open.
 */
import * as THREE from "three";
import { clamp, expDamp, lerp } from "@/game/core/math";
import { merge, part, rod, skin, type Vec3 } from "../../lib/geometry";
import type { Geo } from "./kit";
import { PARACHUTE_CLOTH } from "./palette";

/** How many panels it has, their colours one after another all the way round, how far it reaches, and how high its rim and its top are over his feet. */
export const PARACHUTE = { panels: 10, colours: PARACHUTE_CLOTH.panels, radius: 1.3, rim: 2.3, top: 3.1 } as const;
const bothSides = ([x, y, z]: Vec3): readonly [Vec3, Vec3] => [
  [-x, y, z],
  [x, y, z],
];
/** Where its strings come together, in his raised paws, the one on his -x side first. */
export const GRIPS = bothSides([0.456, 0.755, 0.069]);
/** Where a strap ties each of them to his shoulder. */
export const HARNESS = bothSides([0.2, 0.74, -0.05]);

/** The roof cut from its rim to its top: how far out, as a share of the radius, and how high, as a share of the way up. */
const CUT = [[1, 0], [0.95, 0.3], [0.78, 0.63], [0.5, 0.87], [0.2, 0.98], [0, 1]] as const;
/** Between two of its seams the cloth bulges: so much further out, and so much higher at the rim. */
const BULGE = { out: 0.06, up: 0.09 } as const;

function seam(turn: number, bulge: number): Vec3[] {
  const { radius, rim, top } = PARACHUTE;
  return CUT.map(([out, up]) => {
    const far = radius * out * (1 + bulge * BULGE.out);
    return [Math.sin(turn) * far, rim + (top - rim) * up + bulge * BULGE.up * (1 - up), Math.cos(turn) * far];
  });
}

export function buildParachute(): Geo {
  const { panels } = PARACHUTE;
  const step = (Math.PI * 2) / panels;
  const cloth = Array.from({ length: panels }, (_, i) => {
    const [first, middle, last] = [seam(i * step, 0), seam((i + 0.5) * step, 1), seam((i + 1) * step, 0)];
    const rows = CUT.map((_, row): Vec3[] => [first[row], middle[row], last[row]]);
    const which = i % PARACHUTE_CLOTH.panels.length;
    return [part(skin(rows, true), PARACHUTE_CLOTH.panels[which]), part(skin(rows), PARACHUTE_CLOTH.inside[which])];
  });
  const strings = Array.from({ length: panels }, (_, i) => {
    const [x, y, z] = seam(i * step, 0)[0];
    // Each goes to the grip on its own side; the ones right before and behind him to both.
    const to = Math.abs(x) < 0.01 ? GRIPS : [GRIPS[x < 0 ? 0 : 1]];
    return to.map((grip) => part(rod(grip, [x, y, z], 0.011, 3), PARACHUTE_CLOTH.string));
  });
  const straps = GRIPS.map((grip, i) => part(rod(HARNESS[i], grip, 0.022, 4), PARACHUTE_CLOTH.string));
  return merge([...cloth.flat(), ...strings.flat(), ...straps]);
}

// ---------------------------------------------------------------------------
// As it opens, hangs and folds
// ---------------------------------------------------------------------------

/** What it needs to know of Milo: where his feet are, which way he looks, how fast he goes along, and whether he hangs under it. */
export interface Hanging {
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  chute: boolean;
}

/** How far open it is, from 0 to 1, and how far it leans to +x and to +z, in radians. */
export interface Umbrella {
  open: number;
  leanX: number;
  leanZ: number;
}
export const newUmbrella = (): Umbrella => ({ open: 0, leanX: 0, leanZ: 0 });

/** How long it takes to open and to fold, how far it leans for a metre a second, and how soon; and how far and how quickly it sways by itself. */
const CLOTH = { opens: 0.3, folds: 0.35, lean: 0.045, soon: 4, sway: 0.045, swayX: 1.7, swayZ: 1.3 } as const;
/** How far it springs past its own size as it opens, and how small it is as a bundle, across and upward. */
const SPRING = 1.4;
const BUNDLE = { across: 0.12, up: 0.4 } as const;

/** Moves it on by `dt` seconds. */
export function openUmbrella(umbrella: Umbrella, { vx, vz, chute }: Pick<Hanging, "vx" | "vz" | "chute">, dt: number): Umbrella {
  umbrella.open = clamp(umbrella.open + (chute ? dt / CLOTH.opens : -dt / CLOTH.folds), 0, 1);
  umbrella.leanX = expDamp(umbrella.leanX, chute ? vx * CLOTH.lean : 0, CLOTH.soon, dt);
  umbrella.leanZ = expDamp(umbrella.leanZ, chute ? vz * CLOTH.lean : 0, CLOTH.soon, dt);
  if (umbrella.open === 0) umbrella.leanX = umbrella.leanZ = 0;
  return umbrella;
}

const turn = new THREE.Quaternion();
const tilt = new THREE.Quaternion();
const axis = new THREE.Vector3();
const hold = new THREE.Vector3();
const size = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const back = new THREE.Matrix4();

/** Where it is drawn, over a Milo who hangs there; for whoever wants less motion, `calm`, it does not sway. */
export function parachuteAt({ open, leanX, leanZ }: Umbrella, { x, y, z, yaw }: Pick<Hanging, "x" | "y" | "z" | "yaw">, now: number, calm: boolean, out: THREE.Matrix4): THREE.Matrix4 {
  const sway = calm ? 0 : CLOTH.sway;
  const [toX, toZ] = [leanX + Math.sin(now * CLOTH.swayX) * sway, leanZ + Math.sin(now * CLOTH.swayZ + 1) * sway];
  const far = Math.hypot(toX, toZ);
  // Its top goes the way it leans, and his shoulders are what it leans about.
  tilt.setFromAxisAngle(far > 1e-6 ? axis.set(toZ / far, 0, -toX / far) : UP, far);
  turn.setFromAxisAngle(UP, yaw).premultiply(tilt);
  const left = open - 1;
  const full = 1 + (SPRING + 1) * left ** 3 + SPRING * left ** 2;
  const [, shoulder, behind] = HARNESS[0];
  hold.set(x + Math.sin(yaw) * behind, y + shoulder, z + Math.cos(yaw) * behind);
  size.set(lerp(BUNDLE.across, 1, full), lerp(BUNDLE.up, 1, full), lerp(BUNDLE.across, 1, full));
  return out.compose(hold, turn, size).multiply(back.makeTranslation(0, -shoulder, -behind));
}

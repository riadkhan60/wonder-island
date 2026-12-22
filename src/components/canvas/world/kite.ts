/**
 * How a kite on the mountain goes up once Milo has tossed it into the breeze.
 * It lifts off low and close to its peg, climbs as its line runs out,
 * swinging a little from side to side, sweeps up a touch too high and
 * settles where it flies for good, out downwind of its peg. Plain sums of
 * time, like a rocket's launch (see launch), so the drawing only has to ask
 * how old a toss is. The kite is drawn flying (see jobModels), and these say
 * how far its line is tipped down, turned aside and drawn in at each moment.
 */
import * as THREE from "three";

/**
 * A flying kite's line: how high up its peg it is tied, how long it is, and
 * how steeply it climbs from there (radians above level), with the breeze
 * blowing along +z. Long and steep enough to fly the kite well over Milo's
 * head, and not so high that his camera loses it (see jobModels' tests).
 */
export const KITE_LINE = { knot: 0.2, length: 5, rise: 0.87 } as const;

export const KITE_RISE = {
  /** Seconds from the toss to flying where it stays. */
  climb: 2.2,
  /** How much of its line is out as it lifts off. */
  start: 0.3,
  /** How much lower its line lies as it lifts off than once it flies (radians). */
  drop: 0.45,
  /** How far it swings to either side as it climbs (radians), and how many times a second. */
  swing: 0.2,
  beat: 0.9,
} as const;

/** How much further than where it settles a kite sweeps up, as a share of its climb: a little. */
const SWOOP = 2;

/** How a kite is drawn at one moment: its line tipped down by `dip`, turned aside by `turn` (radians), and `out` of it run out. */
export interface KitePose {
  dip: number;
  turn: number;
  out: number;
}

/** Where a kite is on its way up, this many seconds after Milo tossed it. A kite tossed on an earlier visit is infinitely old: it flies. */
export function kitePose(age: number): KitePose {
  const k = Math.min(1, Math.max(0, age / KITE_RISE.climb));
  if (k >= 1) return { dip: 0, turn: 0, out: 1 };
  const left = 1 - k;
  // The line runs out quickly at first, then more slowly.
  const out = KITE_RISE.start + (1 - KITE_RISE.start) * (1 - left * left * left);
  // It climbs, sweeps up a little too far, and comes back to where it flies.
  const climbed = 1 - (SWOOP + 1) * left * left * left + SWOOP * left * left;
  const dip = KITE_RISE.drop * (1 - climbed);
  const turn = KITE_RISE.swing * left * left * Math.sin(age * KITE_RISE.beat * Math.PI * 2);
  return { dip, turn, out };
}

const knot = new THREE.Vector3();

/**
 * Puts a flying kite in its place, `age` seconds after it was tossed: out
 * downwind of its peg as far as its line has run out. It is tipped, turned
 * and drawn in round the knot on its peg, not round the foot of the peg, so
 * its line stays tied on all the way up.
 */
export function placeKite(target: THREE.Object3D, spot: { x: number; y: number; z: number }, breeze: number, age: number) {
  const { dip, turn, out } = kitePose(age);
  target.rotation.set(dip, breeze + turn, 0, "YXZ");
  target.scale.setScalar(out);
  knot.set(0, KITE_LINE.knot * out, 0).applyEuler(target.rotation);
  target.position.set(spot.x - knot.x, spot.y + KITE_LINE.knot - knot.y, spot.z - knot.z);
}

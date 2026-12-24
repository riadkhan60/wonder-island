/**
 * How a big pinwheel of Skylark Airfield turns. Until Milo helps, ivy holds
 * it, and now and then the wind tugs at it in vain. Once he has freed it, it
 * starts slowly, gathers speed and goes round for good, a little faster and a
 * little slower as the breeze comes and goes. Plain sums of time, like a race
 * flag's way up its pole (see flag), so the drawing only has to ask how long
 * ago it was freed.
 */
import * as THREE from "three";

export const PINWHEEL = {
  /** How high its hub is, how far in front of the pole's middle, and how far it looks up into the sky (radians), for those who fly over. */
  axle: 2.35,
  out: 0.19,
  tilt: 0.26,
  /** How far its sails reach from the hub, and how low they may come: over Milo's ears. */
  reach: 0.93,
  clear: 1.4,
} as const;

export const PINWHEEL_SPIN = {
  /** Radians a second, once the wind has it: about half a turn. */
  full: 3.1,
  /** The same for whoever asked for less motion. */
  calm: 0.5,
  /** Seconds it takes to gather most of its speed. */
  gather: 1.2,
  /** The breeze takes it so far ahead of its even pace and behind it (seconds), and this fast to and fro. */
  gust: 0.25,
  gusts: 0.6,
  /** How far it turns while the ivy holds it (radians), for how long, and how many seconds lie between two tugs. */
  tug: 0.05,
  tugging: 0.9,
  between: 4.4,
} as const;

/** Where the ivy lets it go to, now: two short pulls, and then a rest. */
function held(time: number, index: number): number {
  const { tug, tugging, between } = PINWHEEL_SPIN;
  const k = ((time + index * 1.7) % (between + index * 0.31)) / tugging;
  return k < 1 ? -tug * Math.sin(k * Math.PI * 2) ** 2 * (1 - 0.4 * k) : 0;
}

/**
 * How far a wheel has turned (radians; below nought is with the clock, for
 * somebody in front of it). `age` is the seconds since Milo freed it: null
 * while the ivy holds it, and Infinity when he did so on an earlier visit.
 */
export function pinwheelAngle(age: number | null, time: number, index: number, calm: boolean): number {
  const tugged = calm ? 0 : held(time, index);
  if (age === null) return tugged;
  const { gather, gust, gusts } = PINWHEEL_SPIN;
  const speed = calm ? PINWHEEL_SPIN.calm : PINWHEEL_SPIN.full;
  const breeze = gust * Math.sin(time * gusts + index * 1.9);
  if (age === Infinity) return -speed * (time + breeze) - index * 0.4;
  const going = 1 - Math.exp(-age / gather);
  return tugged * Math.exp(-age / 0.2) - speed * (age - gather * going + breeze * going * going);
}

/** From the wheel as it stands on its pole to the wheel by itself, its hub at the origin and its axle along +z, and back. */
const lifted = new THREE.Matrix4().makeTranslation(0, PINWHEEL.axle, PINWHEEL.out).multiply(new THREE.Matrix4().makeRotationX(-PINWHEEL.tilt));
const lowered = lifted.clone().invert();
const spin = new THREE.Matrix4();

/** Puts something made round the hub, its axle along +z, up on the pole. */
export const onThePole = (geometry: THREE.BufferGeometry) => geometry.applyMatrix4(lifted);

/**
 * Sets `matrix` to draw a wheel, made standing on its pole, at its place: the
 * pole's foot at `spot`, facing the way `turn` points (towards sin, cos), and
 * turned by `angle` round its axle.
 */
export function pinwheelMatrix(matrix: THREE.Matrix4, spot: { x: number; y: number; z: number }, turn: number, angle: number): THREE.Matrix4 {
  return matrix.makeRotationY(turn).setPosition(spot.x, spot.y, spot.z).multiply(lifted).multiply(spin.makeRotationZ(angle)).multiply(lowered);
}

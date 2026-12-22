/**
 * Milo's bubble helmet, which he wears in worlds under the sea: a round dome
 * of clear glass over his head, and a long bubble of glass round each ear so
 * they can still flop about. Each piece is modelled in the frame of what it
 * covers, the dome in his head's and each sleeve in its ear's, so the glass
 * turns with whatever it holds.
 */
import * as THREE from "three";
import { at, ball, capsule } from "../lib/geometry";

export const HELMET = {
  /** The middle of the dome, in the head's frame (its origin is Milo's neck). */
  centre: [0, 0.28, 0.05] as const,
  radius: 0.46,
  /**
   * A sleeve round each ear, in the ear's frame (its origin is the root of the
   * ear): a capsule whose middle line runs up the ear from `from` to `to`,
   * a little flatter front to back, like the ear itself.
   */
  sleeve: { radius: 0.13, from: 0, to: 0.5, depth: 0.8 },
  /** How far Milo raises his arms while he wears it, at most, so his paws stay outside the glass. */
  armRaise: 1.6,
} as const;

/** The dome: a smooth ball of glass round Milo's head. */
export function buildHelmetDome(): THREE.BufferGeometry {
  return at(ball(HELMET.radius, 5), { p: [...HELMET.centre] });
}

/** One ear's sleeve of glass. */
export function buildEarSleeve(): THREE.BufferGeometry {
  const { radius, from, to, depth } = HELMET.sleeve;
  return at(capsule(radius, to - from, 12, 5), { p: [0, (from + to) / 2, 0], s: [1, 1, depth] });
}

let helmet: { dome: THREE.BufferGeometry; sleeve: THREE.BufferGeometry } | null = null;

/** The helmet's dome and ear sleeve, built once and shared. */
export function getHelmetParts(): { dome: THREE.BufferGeometry; sleeve: THREE.BufferGeometry } {
  helmet ??= { dome: buildHelmetDome(), sleeve: buildEarSleeve() };
  return helmet;
}

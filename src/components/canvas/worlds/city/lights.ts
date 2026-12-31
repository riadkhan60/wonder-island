/**
 * The light that the city's games are drawn with: the glow round a spark and
 * a lamp that is lit, the beam of Iris's lantern, and the sheen of a clear
 * pane. It is added to whatever is behind it and hides nothing. A glow and a
 * beam are brightest in their middle and nothing at all at their edge, and
 * each piece has its colour from what puts it there: the stronger the light,
 * the brighter that colour.
 */
import * as THREE from "three";
import { ADDS_LIGHT } from "../../lib/addsLight";
import type { PieceKind } from "./pieceKit";

type Geo = THREE.BufferGeometry;

/** A flat thing facing +z, by its corners three by three, each as bright as the last of its three numbers says. */
function shaded(corners: readonly (readonly [x: number, y: number, bright: number])[]): Geo {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(corners.flatMap(([x, y]) => [x, y, 0]), 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(corners.flatMap(() => [0, 0, 1]), 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(corners.flatMap(([, , bright]) => [bright, bright, bright]), 3));
  return geometry;
}

/** How bright a glow is so far out from its middle. */
const FADING: readonly (readonly [out: number, bright: number])[] = [[0, 1], [0.18, 0.72], [0.4, 0.34], [0.68, 0.1], [1, 0]];
const SIDES = 18;

/** A round glow, one from its middle to its rim. */
function buildGlow(): Geo {
  const corner = (ring: number, k: number) => {
    const [out, bright] = FADING[ring];
    const angle = (k * Math.PI * 2) / SIDES;
    return [Math.cos(angle) * out, Math.sin(angle) * out, bright] as const;
  };
  return shaded(
    Array.from({ length: SIDES }, (_, k) => k).flatMap((k) => [
      corner(0, 0), corner(1, k), corner(1, k + 1),
      ...FADING.slice(2).flatMap((_, i) => {
        const [a, b, c, d] = [corner(i + 1, k), corner(i + 2, k), corner(i + 2, k + 1), corner(i + 1, k + 1)];
        return [a, b, c, a, c, d];
      }),
    ]),
  );
}

/** Across a beam: how bright it is so far from its middle line. */
const ACROSS: readonly (readonly [side: number, bright: number])[] = [[-1, 0], [-0.62, 0.34], [-0.26, 0.9], [0.26, 0.9], [0.62, 0.34], [1, 0]];

/** A stretch of a beam, from nothing to one along x, and one from its middle to either edge; `end` is how much of the light there is still at its far end. */
function buildBeam(end: number): Geo {
  return shaded(
    ACROSS.slice(1).flatMap(([to, brightTo], i) => {
      const [from, brightFrom] = ACROSS[i];
      const [a, b, c, d] = [[0, from, brightFrom], [1, from, brightFrom * end], [1, to, brightTo * end], [0, to, brightTo]] as const;
      return [a, b, c, a, c, d];
    }),
  );
}

/** The sheen of a pane of clear glass, one wide and one high, and the two bright stripes that lie aslant across it: each by where it is at the foot and how wide it is. */
const SHEEN = { all: 0.2, stripe: 0.75, aslant: 0.34, stripes: [[-0.32, 0.17], [-0.06, 0.07]] } as const;
function buildPane(): Geo {
  const four = (left: number, right: number, aslant: number, bright: number) => {
    const [a, b, c, d] = [[left, -0.5, bright], [right, -0.5, bright], [right + aslant, 0.5, bright], [left + aslant, 0.5, bright]] as const;
    return [a, b, c, a, c, d];
  };
  return shaded([...four(-0.5, 0.5, 0, SHEEN.all), ...SHEEN.stripes.flatMap(([left, wide]) => four(left, left + wide, SHEEN.aslant, SHEEN.stripe))]);
}

/** Every piece of light, and the most there are of it at once. */
export const LIGHT_PIECES = {
  glow: { build: buildGlow, most: 30, tinted: true },
  beam: { build: () => buildBeam(1), most: 40, tinted: true },
  fade: { build: () => buildBeam(0), most: 28, tinted: true },
  pane: { build: buildPane, most: 1, tinted: true },
} as const satisfies Record<string, PieceKind>;
export type LightPiece = keyof typeof LIGHT_PIECES;

/** What they are all made of. */
export function newLightMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ vertexColors: true, ...ADDS_LIGHT, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide });
}

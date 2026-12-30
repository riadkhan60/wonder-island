/**
 * One boy in twelve cannot tell red from green. So every colour of the berries
 * has a mark of its own as well, the same on a berry, on its basket and on a dab
 * of paint: plain red, spots on yellow, a band round blue, stripes on green. Each
 * pot of mixed paint has a picture lying on it of a thing of that colour.
 */
import * as THREE from "three";
import { at, ball, cylinder, insideOut, paint, part, torus, type Vec3 } from "../lib/geometry";
import { GAME_COLORS, GAME_MIXES } from "../lib/palette";
import type { MixKind } from "@/game/logic/minigames";
import { cutOut, shade, type PicturePoint } from "./pieceKit";

export type ColourMark = "plain" | "spots" | "band" | "stripes";

export const BERRY_MARKS: Readonly<Record<string, ColourMark>> = { red: "plain", yellow: "spots", blue: "band", green: "stripes" };

/** Marks tell by light and dark: dark on the light colours, pale on blue. */
export const markColor = (kind: string, color = GAME_COLORS[kind] ?? "#ffffff"): string =>
  shade(color, BERRY_MARKS[kind] === "band" ? 0.72 : -0.56);

const UP = new THREE.Vector3(0, 1, 0);

/** A piece that stands upright, laid on a round thing so that its top points away from the middle. */
function laidOn(geometry: THREE.BufferGeometry, away: THREE.Vector3, distance: number, middle: Vec3): THREE.BufferGeometry {
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, away));
  return geometry.translate(middle[0] + away.x * distance, middle[1] + away.y * distance, middle[2] + away.z * distance);
}

/** The mark of a berry's colour on a round berry. */
export function berryMark(kind: string, radius: number, middle: Vec3): THREE.BufferGeometry[] {
  const color = markColor(kind);
  switch (BERRY_MARKS[kind]) {
    case "spots": {
      // Rings of spots from just under the leaves down to below the middle, each between two of the ring above.
      const rings: [height: number, count: number][] = [[0.55, 5], [0.02, 7], [-0.5, 5]];
      return rings.flatMap(([height, count], ring) =>
        Array.from({ length: count }, (_, i) => {
          const turn = ((i + (ring % 2) / 2) / count) * Math.PI * 2;
          const out = Math.sqrt(1 - height * height);
          const away = new THREE.Vector3(Math.sin(turn) * out, height, Math.cos(turn) * out);
          return paint(laidOn(at(ball(0.085, 1), { s: [1, 0.22, 1] }), away, radius - 0.006, middle), color);
        }),
      );
    }
    case "band":
      // Tipped towards the child, so that it crosses the side the camera looks at.
      return [part(torus(radius - 0.028, 0.062, 28, 5), color, { p: middle, r: [Math.PI / 2 - 0.5, 0, 0] })];
    case "stripes":
      return Array.from({ length: 4 }, (_, i) =>
        part(torus(radius - 0.012, 0.03, 28, 4), color, { p: middle, r: [0, (i * Math.PI) / 4 + Math.PI / 8, 0] }),
      );
    default:
      return [];
  }
}

export interface BasketWall {
  height: number;
  outerTop: number;
  outerFoot: number;
  innerTop: number;
  innerFoot: number;
  /** How far from the middle the rim runs. */
  rim: number;
}

/** The same mark on both sides of a basket's wall, and across its rim, which is what shows best from above. */
export function basketMark(kind: string, wall: BasketWall): THREE.BufferGeometry[] {
  const color = markColor(kind);
  const outer = (height: number) => wall.outerFoot + (wall.outerTop - wall.outerFoot) * (height / wall.height);
  const inner = (height: number) => wall.innerFoot + (wall.innerTop - wall.innerFoot) * (height / wall.height);
  const lean = Math.atan2(wall.outerTop - wall.outerFoot, wall.height);
  /** A piece of the wall's own height, at a turn round the basket and a distance from its middle. */
  const onWall = (geometry: THREE.BufferGeometry, turn: number, out: number, y: number) =>
    paint(at(at(geometry, { r: [lean, 0, 0] }), { p: [Math.sin(turn) * out, y, Math.cos(turn) * out], r: [0, turn, 0] }), color);
  /** On top of the rim. */
  const onRim = (geometry: THREE.BufferGeometry, turn: number) =>
    paint(at(geometry, { p: [Math.sin(turn) * wall.rim, wall.height + 0.07, Math.cos(turn) * wall.rim], r: [0, turn, 0] }), color);
  switch (BERRY_MARKS[kind]) {
    case "spots":
      return [outer, inner].flatMap((out) =>
        [0.2, 0.42].flatMap((y, row) =>
          Array.from({ length: 9 }, (_, i) =>
            onWall(at(ball(0.1, 1), { s: [1, 1, 0.24] }), ((i + row / 2) / 9) * Math.PI * 2, out(y), y),
          ),
        ),
      ).concat(Array.from({ length: 10 }, (_, i) => onRim(at(ball(0.062, 1), { s: [1, 0.4, 1] }), (i / 10) * Math.PI * 2)));
    case "band": {
      const [from, to] = [0.18, 0.46];
      const ring = (out: (height: number) => number, more: number) =>
        at(cylinder(out(to) + more, out(from) + more, to - from, 18, true), { p: [0, (from + to) / 2, 0] });
      return [paint(ring(outer, 0.035), color), paint(insideOut(ring(inner, -0.03)), color)];
    }
    case "stripes":
      return [outer, inner].flatMap((out) =>
        Array.from({ length: 12 }, (_, i) =>
          onWall(at(cylinder(0.045, 0.045, wall.height - 0.12, 5), { s: [1, 1, 0.5] }), (i / 12) * Math.PI * 2, out(wall.height / 2), wall.height / 2 + 0.02),
        ),
      ).concat(Array.from({ length: 12 }, (_, i) => onRim(at(cylinder(0.034, 0.034, 0.08, 5), { r: [Math.PI / 2, 0, 0] }), (i / 12) * Math.PI * 2)));
    default:
      return [];
  }
}

/** The same mark on a dab of paint with its top at `top`, seen from above. */
export function dabMark(kind: string, color: string, x: number, z: number, radius: number, top: number): THREE.BufferGeometry[] {
  const own = markColor(kind, color);
  switch (BERRY_MARKS[kind]) {
    case "spots":
      return [[0, 0], ...[0, 1, 2, 3, 4].map((i) => [Math.sin(i * 1.2566), Math.cos(i * 1.2566)])].map(([u, v]) =>
        part(ball(radius * 0.21, 0), own, { p: [x + u * radius * 0.6, top - Math.hypot(u, v) * radius * 0.09, z + v * radius * 0.6], s: [1, 0.35, 1] }),
      );
    case "band":
      return [part(torus(radius * 0.97, radius * 0.17, 16, 4, Math.PI), own, { p: [x, top - radius * 0.4, z], s: [1, 0.4, 1] })];
    default:
      return [];
  }
}

export const POT_PICTURES: Readonly<Record<MixKind, string>> = { orange: "carrot", green: "leaf", purple: "grapes", pink: "pig", sky: "cloud" };

export const pictureColor = (kind: MixKind): string => (kind === "sky" ? "#ffffff" : shade(GAME_MIXES[kind], -0.5));

const mirrored = (half: readonly PicturePoint[]): PicturePoint[] => [...half, ...half.slice(1, -1).reverse().map(([u, v]): PicturePoint => [-u, v])];

const circle = (u: number, v: number, radius: number, flat = 1): PicturePoint[] =>
  Array.from({ length: 14 }, (_, i): PicturePoint => [u + Math.cos((i / 7) * Math.PI) * radius, v + Math.sin((i / 7) * Math.PI) * radius * flat]);

/** What lies on the paint of a pot, its foot at height y. */
export function potPicture(kind: MixKind, y: number): THREE.BufferGeometry[] {
  const color = pictureColor(kind);
  const pale = shade(GAME_MIXES[kind], 0.55);
  const round = (u: number, v: number, radius: number, own = color, up = 0) =>
    cutOut(circle(u, v, radius), 0.012, y + up, own);
  switch (kind) {
    case "orange":
      return [
        cutOut(mirrored([[0, -0.36], [0.07, -0.16], [0.14, 0.06], [0.11, 0.13], [0, 0.15]]), 0.014, y, color),
        ...[-0.12, 0, 0.12].map((u) => cutOut([[0, 0.13], [u - 0.05, 0.27], [u * 1.3, 0.37], [u + 0.05, 0.27]], 0.014, y, shade(GAME_MIXES.green, -0.45))),
        cutOut([[-0.02, -0.04], [0.09, -0.02], [0.09, 0.015], [-0.02, -0.005]], 0.012, y + 0.012, pale),
        cutOut([[-0.08, -0.13], [0.01, -0.15], [0.01, -0.115], [-0.08, -0.095]], 0.012, y + 0.012, pale),
      ];
    case "green":
      return [
        cutOut(mirrored([[0, 0.36], [0.13, 0.2], [0.18, 0.02], [0.12, -0.14], [0, -0.22]]), 0.014, y, color),
        cutOut([[-0.018, -0.36], [0.018, -0.36], [0.012, 0.24], [-0.012, 0.24]], 0.014, y + 0.012, pale),
        ...[-0.08, 0.06].flatMap((v) => [-1, 1].map((side) => cutOut([[0, v - 0.015], [side * 0.11, v + 0.07], [side * 0.11, v + 0.095], [0, v + 0.02]].map(([u, w]): PicturePoint => [u, w]), 0.014, y + 0.012, pale))),
      ];
    case "purple":
      return [
        ...[[-0.18, 0.1], [0, 0.12], [0.18, 0.1], [-0.09, -0.05], [0.09, -0.05], [0, -0.2]].flatMap(([u, v]) => [round(u, v, 0.093), round(u - 0.025, v + 0.03, 0.026, pale, 0.012)]),
        cutOut([[-0.02, 0.18], [0.02, 0.18], [0.03, 0.34], [-0.01, 0.34]], 0.014, y, color),
      ];
    case "pink":
      return [
        round(0, -0.02, 0.27),
        ...[-1, 1].map((side) => cutOut([[side * 0.07, 0.2], [side * 0.24, 0.1], [side * 0.25, 0.34]], 0.014, y, color)),
        cutOut(circle(0, -0.09, 0.12, 0.75), 0.012, y + 0.012, pale),
        ...[-1, 1].flatMap((side) => [round(side * 0.045, -0.09, 0.022, color, 0.024), round(side * 0.11, 0.07, 0.03, "#3a2a33", 0.012)]),
      ];
    default:
      return [
        ...[[-0.18, -0.06, 0.12], [0.18, -0.06, 0.12], [-0.06, 0.05, 0.15], [0.1, 0.02, 0.13]].map(([u, v, radius]) => round(u, v, radius)),
        cutOut([[-0.18, -0.18], [0.18, -0.18], [0.18, 0], [-0.18, 0]], 0.012, y, color),
      ];
  }
}

/**
 * The birds over four of the later islands: gulls over the harbour, pigeons
 * over the town's square, swallows at the viaduct and two big birds high over
 * the canyon. Each glides round a circle of its own, and says nothing: they
 * are there so that something moves in the air. All fly low enough to pass the
 * strip of sky a child sees over Milo's head, and clear of every tree. That is
 * as high as the camera itself, so a bird that comes near it folds away. How
 * they look, where they fly and where each is at a moment; nothing here knows
 * about React.
 */
import * as THREE from "three";
import { clamp, smoothstep } from "@/game/core/math";
import type { WorldId } from "@/game/world/types";

/** One bird's way: round and round a circle, a little up and down. */
export interface Flight {
  /** The middle of the circle, how far from it and how high over the sea the bird flies. */
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly height: number;
  /** Radians a second; the sign is the way round. */
  readonly speed: number;
  /** Where on the circle it is at first. */
  readonly start: number;
  readonly size: number;
}

export interface Flock {
  readonly name: string;
  /** Head and breast, back, the tips of the wings and the tail. */
  readonly colours: { readonly body: string; readonly back: string; readonly tip: string; readonly tail: string };
  /** Half the span of a bird of size 1, how deep its wing is, and how long its forked tail is. */
  readonly wing: { readonly span: number; readonly deep: number; readonly tail: number };
  /** How fast it beats its wings, in radians a second, and for how much of the time: the rest it glides. */
  readonly beat: { readonly pace: number; readonly share: number };
  /** The nearest birds of the island come first: on Low only the first of them fly. */
  readonly flights: readonly Flight[];
}

export const FLOCKS: Partial<Record<WorldId, Flock>> = {
  // Grey-backed and bigger than life: a white gull is lost against so pale a sky.
  harbour: {
    name: "gulls",
    colours: { body: "#ffffff", back: "#8fa3bb", tip: "#3c4660", tail: "#f4f7fb" },
    wing: { span: 1.35, deep: 0.36, tail: 0.18 },
    beat: { pace: 5.5, share: 0.35 },
    flights: [
      { x: -3, z: 14, radius: 9, height: 6.2, speed: 0.24, start: 0.4, size: 1.6 },
      { x: 17, z: 8, radius: 11, height: 6.6, speed: -0.2, start: 2.4, size: 1.7 },
      { x: -2, z: 13, radius: 11, height: 7.2, speed: 0.21, start: 3.3, size: 1.5 },
      { x: -14, z: -2, radius: 10, height: 6.6, speed: -0.22, start: 5.2, size: 1.7 },
      { x: 4, z: -44, radius: 12, height: 7.4, speed: 0.19, start: 1.4, size: 1.8 },
      { x: 36, z: -30, radius: 10, height: 6.8, speed: 0.21, start: 4.4, size: 1.7 },
    ],
  },
  town: {
    name: "pigeons",
    colours: { body: "#8d95b3", back: "#aab3cc", tip: "#5a6283", tail: "#6d7596" },
    wing: { span: 0.95, deep: 0.44, tail: 0.3 },
    beat: { pace: 9, share: 0.6 },
    // Together, one behind the other, as pigeons go round a square; and two by the landing place.
    flights: [
      { x: 0, z: -7, radius: 8, height: 5.6, speed: 0.42, start: 0, size: 1.4 },
      { x: 1, z: 27, radius: 8, height: 7.1, speed: -0.38, start: 1.2, size: 1.4 },
      { x: 0.5, z: -7.6, radius: 7.4, height: 6.1, speed: 0.42, start: -0.22, size: 1.4 },
      { x: 0, z: -6.4, radius: 8.8, height: 6.4, speed: 0.42, start: -0.4, size: 1.4 },
      { x: 1.4, z: 27.4, radius: 7.4, height: 7.6, speed: -0.38, start: 1.44, size: 1.4 },
      { x: -0.6, z: -7, radius: 8.2, height: 6.9, speed: 0.42, start: -0.62, size: 1.4 },
    ],
  },
  railway: {
    name: "swallows",
    colours: { body: "#f6e7d6", back: "#33498c", tip: "#1f2a55", tail: "#33498c" },
    wing: { span: 0.9, deep: 0.26, tail: 0.55 },
    beat: { pace: 11, share: 0.45 },
    // Round the viaduct and the stream under it, but for one pair by the station.
    flights: [
      { x: 56, z: -21, radius: 8, height: 5.8, speed: 0.6, start: 0, size: 1.6 },
      { x: 2, z: 40, radius: 8, height: 6.2, speed: -0.55, start: 0.8, size: 1.6 },
      { x: 57.5, z: -21, radius: 7.5, height: 6.4, speed: -0.52, start: 2, size: 1.4 },
      { x: 57, z: -22, radius: 7, height: 7, speed: 0.62, start: 3.6, size: 1.6 },
      { x: 1.4, z: 40.6, radius: 8.8, height: 6.8, speed: -0.55, start: 1.12, size: 1.4 },
    ],
  },
  canyon: {
    name: "big birds",
    colours: { body: "#f3dfb8", back: "#8a5a3c", tip: "#4a3340", tail: "#c98d5a" },
    wing: { span: 1.9, deep: 0.56, tail: 0.42 },
    // They hardly beat their wings at all, as big birds do over warm rock.
    beat: { pace: 2.6, share: 0.16 },
    flights: [
      { x: -4, z: 10, radius: 30, height: 10.5, speed: 0.12, start: 4.2, size: 1.9 },
      { x: -6, z: -22, radius: 36, height: 13, speed: -0.1, start: 1.1, size: 2.2 },
    ],
  },
};

/** How many of a flock fly: one less than the graphics setting has butterflies, which is two on the lowest of them, so that no island's air is empty. */
export const flying = (flock: Flock, butterflies: number): number => Math.min(flock.flights.length, butterflies - 1);

/** One wing with half of its bird, lying flat: the wing reaches out along +x, and the bird flies towards +z. */
export function buildHalfBird({ colours, wing: { span, deep, tail } }: Flock): THREE.BufferGeometry {
  const [body, back, tip, end] = [colours.body, colours.back, colours.tip, colours.tail].map((hex) => new THREE.Color(hex));
  const positions: number[] = [];
  const colors: number[] = [];
  const triangle = (points: readonly [number, number, number][], tints: readonly THREE.Color[]) =>
    points.forEach((p, i) => {
      positions.push(...p);
      colors.push(tints[i].r, tints[i].g, tints[i].b);
    });
  const elbow: [number, number, number] = [span * 0.46, span * 0.17, deep * 0.8];
  const inner: [number, number, number] = [span * 0.44, span * 0.15, -deep * 0.3];
  const root: [number, number, number] = [0.06, 0, -deep * 0.7];
  // Mostly it is seen from the side, against the sky just over the sea: so it has a breast hanging under it and an elbow to its wing, or it would be a line.
  triangle([[0, 0.05, 0.52], [0, -0.17, 0.12], [0, 0.03, -0.5]], [body, body, back]);
  // The head, the body and the tail, which is forked where it is long.
  triangle([[0, 0.02, 0.52], [0.1, 0.01, 0.34], [0, 0.04, 0.2]], [body, body, body]);
  triangle([[0, 0.04, 0.3], [0.14, 0, 0.12], [0, 0.02, -0.44]], [body, back, back]);
  triangle([[0, 0.02, -0.36], [0.05, 0, -0.3], [0.05 + tail * 0.22, 0, -0.44 - tail]], [back, end, end]);
  // The inner wing goes a little forward, the outer one back to its dark tip.
  triangle([[0.06, 0, deep * 0.5], elbow, root], [back, back, back]);
  triangle([elbow, inner, root], [back, back, back]);
  triangle([elbow, [span, 0, -deep * 0.3], inner], [back, tip, back]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

export interface BirdNow {
  x: number;
  y: number;
  z: number;
  /** Which way it flies, how far its wings are up, and how far it leans into the turn. */
  heading: number;
  flap: number;
  bank: number;
}

/** Where a bird of a flock is at a time, written into `now`. */
export function birdAt(flock: Flock, index: number, time: number, now: BirdNow): void {
  const { x, z, radius, height, speed, start } = flock.flights[index];
  const { pace, share } = flock.beat;
  const a = start + time * speed;
  const way = Math.sign(speed);
  now.x = x + Math.cos(a) * radius;
  now.z = z + Math.sin(a) * radius;
  now.y = height + Math.sin(a * 2 + index) * 0.6;
  now.heading = Math.atan2(-Math.sin(a) * way, Math.cos(a) * way);
  // A few beats, easing in and out, then a glide with the wings held up a little.
  const beating = Math.min(1, Math.max(0, Math.sin(time * 0.5 + index * 1.7) - (1 - 2 * share)) * 2);
  now.flap = 0.16 + Math.sin(time * pace + index * 1.3) * 0.5 * beating;
  now.bank = -0.2 * way;
}

/** Whether the birds are there at all. A game has the picture to itself: some of its cameras look down through where they fly. */
export const hasTheAir = ({ activity, minigame }: { readonly activity: object | null; readonly minigame: object | null }): boolean => !activity && !minigame;

/** A bird is gone a little behind Milo as the camera sees him, but never nearer to it than `least`, nor farther than `most`; and so much farther off it is whole. */
const FOLDS = { behind: 1, least: 9, most: 21, over: 8 } as const;

/** How much of its size a bird has, from 0 to 1, so far from the camera, with Milo so far from it: nothing ever flies between the two. */
export function unfolded(away: number, milo: number): number {
  const gone = clamp(milo + FOLDS.behind, FOLDS.least, FOLDS.most);
  return smoothstep(gone, gone + FOLDS.over, away);
}

/**
 * The part of the screen a game at one of Cogwheel City's benches has, and
 * the view that fits what is played with into just that part.
 *
 * On a screen that is wider than it is tall the friend's card and their words
 * stand in a column at the left, under the button to leave, and the game has
 * everything to the right of them, from under the plate down to the buttons
 * at the foot: much more than would be left for it under the words. On a
 * phone held upright it has what lies between the words and the buttons. The
 * same measures are in the styles (`city.css`); a rem there is 16 pixels here.
 */
import { viewAngle } from "@/game/config/player";
import type { ShotRuntime } from "@/game/state/runtime";
import type { Point3 } from "@/game/world/types";

/** Where a game is on the screen, each edge as a share of the way from the middle of the screen to the edge of it: right and up are more than nothing. */
export interface Stage {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The measures of the screen, in pixels. */
export const SCREEN = {
  /** Nothing is played closer to the edge than this. */
  edge: 12,
  /** The column of words: at least so wide, so much of the width, at most so wide, and the gap beside it. */
  words: { least: 240, share: 0.36, most: 384, gap: 10 },
  /** As low as a phone held sideways (31rem in the styles). */
  short: 496,
  /** What is kept clear at the top and at the foot of a wide screen, a short one and one that is not. */
  wide: { short: { top: 62, foot: 84 }, tall: { top: 80, foot: 108 } },
  /** And of one held upright: under the friend's words, which start further down where the plate is a big one (from 52rem across), and over one row of buttons or two. */
  upright: { top: 248, underPlate: 300, big: 832, foot: { 1: 104, 2: 168 } },
} as const;

/** The part of the screen a game has. `rows` is how many rows its buttons take on a phone held upright. */
export function stageOf(width: number, height: number, rows: 1 | 2 = 1): Stage {
  const { edge, words, short, wide, upright } = SCREEN;
  const px =
    width >= height
      ? { left: edge + Math.max(words.least, Math.min(words.most, width * words.share)) + words.gap, ...(height > short ? wide.tall : wide.short) }
      : { left: edge, top: width >= upright.big ? upright.underPlate : upright.top, foot: upright.foot[rows] };
  return { left: (px.left / width) * 2 - 1, right: 1 - (edge / width) * 2, top: 1 - (px.top / height) * 2, bottom: (px.foot / height) * 2 - 1 };
}

/** The same part of the screen for a game on another island whose buttons take `foot` pixels at the bottom. */
export function stageOver(width: number, height: number, foot: number): Stage {
  return { ...stageOf(width, height), bottom: (foot / height) * 2 - 1 };
}

/** Which way a camera looks: its heading over the ground, and how far down. */
export interface Look {
  yaw: number;
  pitch: number;
}

/**
 * How far a camera has to turn away from what it looks along for that to run
 * straight up the middle of a stage that lies to one side of the screen: seen
 * from aside, rows would lean, and one would stand in front of the next.
 */
export function turnFor(stage: Stage, aspect: number, pitch: number): number {
  const wide = Math.tan((viewAngle(aspect) * Math.PI) / 360) * aspect;
  return Math.atan(((stage.left + stage.right) / 2) * wide * Math.cos(pitch));
}

/** How far off the nearest thing that is played with is at least, in metres: what stands nearer than 3.4 begins to melt away as soon as the camera goes back to Milo (see `LENS`). */
const NEAREST = 4.2;

/** What only has to be somewhere on the screen may be anywhere but at its very rim. */
const WHOLE: Stage = { left: -0.97, right: 0.97, top: 0.97, bottom: -0.97 };

/**
 * The view that looks the way it is told to, from as near as it can be for
 * all of `played` to lie inside the game's part of the screen, and all of
 * `also` to be on the screen at all.
 *
 * With the way it looks fixed, where the camera is comes to three numbers:
 * how far to its right, how far up its picture and how far along its line of
 * sight. A point lies right of the stage's left edge when it is further to
 * the right of the camera than that edge's share of the view, which grows
 * with its distance; and so for the other three. Every two points together
 * say how far forward the camera may come before one of them leaves by one
 * edge or the other by the edge across from it. It comes as far as the
 * tightest pair allows, and never nearer than `NEAREST`; and it stands in
 * the middle of what room is left the other way.
 */
export function stageShot(played: readonly Point3[], also: readonly Point3[], aspect: number, stage: Stage, look: Look, out: ShotRuntime): ShotRuntime {
  const [level, down] = [Math.cos(look.pitch), Math.sin(look.pitch)];
  const [inX, inZ] = [Math.sin(look.yaw), Math.cos(look.yaw)];
  const tall = Math.tan((viewAngle(aspect) * Math.PI) / 360);
  const wide = tall * aspect;
  const points = [...played, ...also].map((p, i) => {
    const part = i < played.length ? stage : WHOLE;
    return {
      side: -p.x * inZ + p.z * inX,
      rise: p.x * inX * down + p.y * level + p.z * inZ * down,
      ahead: p.x * inX * level - p.y * down + p.z * inZ * level,
      left: part.left * wide,
      right: part.right * wide,
      top: part.top * tall,
      bottom: part.bottom * tall,
    };
  });
  let forward = Math.min(...points.slice(0, played.length).map((p) => p.ahead)) - NEAREST;
  for (const a of points) {
    for (const b of points) {
      forward = Math.min(forward, (b.side - a.side + a.right * a.ahead - b.left * b.ahead) / (a.right - b.left));
      forward = Math.min(forward, (b.rise - a.rise + a.top * a.ahead - b.bottom * b.ahead) / (a.top - b.bottom));
    }
  }
  // From there, how far to either side and up and down it may stand; and how far off the middle of it all is, which it looks at.
  const room = { west: -Infinity, east: Infinity, low: -Infinity, high: Infinity, near: Infinity, far: -Infinity };
  for (const p of points) {
    const before = p.ahead - forward;
    room.west = Math.max(room.west, p.side - p.right * before);
    room.east = Math.min(room.east, p.side - p.left * before);
    room.low = Math.max(room.low, p.rise - p.top * before);
    room.high = Math.min(room.high, p.rise - p.bottom * before);
    room.near = Math.min(room.near, before);
    room.far = Math.max(room.far, before);
  }
  const side = (room.west + room.east) / 2;
  const rise = (room.low + room.high) / 2;
  const off = (room.near + room.far) / 2;
  out.x = -side * inZ + rise * inX * down + forward * inX * level;
  out.y = rise * level - forward * down;
  out.z = side * inX + rise * inZ * down + forward * inZ * level;
  out.lookX = out.x + inX * level * off;
  out.lookY = out.y - down * off;
  out.lookZ = out.z + inZ * level * off;
  return out;
}

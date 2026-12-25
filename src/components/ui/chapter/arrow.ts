/**
 * Where the arrow over the sea stands on the screen, and which way it points.
 *
 * While what she is to fly to is ahead of her the arrow stands over it and
 * points down at it, or up from under it where the plate has the room over
 * it. When it is off to a side the arrow stands at that side of the picture,
 * always in the same place, and points to where she has to turn; and when it
 * is over or under the picture, to where she has to climb or sink. Then it is
 * also known which button does that: it is lit, in the arrow's own colour.
 */
import type { Goal } from "@/game/chapter/rescue";
import { angleDelta } from "@/game/core/math";
import { onScreen } from "@/game/logic/onScreen";
import type { ShotRuntime } from "@/game/state/runtime";
import type { Point3 } from "@/game/world/types";
import { shotHeading, type Arrow } from "../play/actionPad";

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A screen, in points: how big it is, where on it the middle of the arrow may be, and how big half of the arrow is. */
export interface Stage {
  wide: number;
  high: number;
  free: Box;
  half: number;
}

export interface ArrowPlace {
  /** The middle of the arrow. */
  x: number;
  y: number;
  /** The way it points. */
  way: Arrow;
  /** The button that takes her there; null while it is ahead of her and in the picture. */
  press: Arrow | null;
}

/** So far over a snore, or over a little one on its puff, the tip of the arrow is, in meters: clear of them. The point of a cloud is over its top as it is. */
const CLEAR = 2.4;

/** The place that the arrow points to for what there is to fly to. */
export const goalPoint = ({ what, x, y, z }: Goal): Point3 => ({ x, y: what === "snore" || what === "little" ? y + CLEAR : y, z });

/** The screen for the arrow, from what is measured on the page: how big it is, and the room on it in which the whole of the arrow is to stay. */
export function stageOn(screen: Box, room: Box, half: number): Stage {
  const inside = (from: number, to: number): [number, number] => (to - from >= 2 * half ? [from + half, to - half] : [(from + to) / 2, (from + to) / 2]);
  const [left, right] = inside(room.left - screen.left, room.right - screen.left);
  const [top, bottom] = inside(room.top - screen.top, room.bottom - screen.top);
  return { wide: screen.right - screen.left, high: screen.bottom - screen.top, half, free: { left, top, right, bottom } };
}

/** So many points further it has to go before it is somewhere else, so that nothing flickers where it is just in or just out. */
const SLACK = 15;
/** Who has begun to turn to one side goes on that way, unless it is so much more than half a turn. */
const HALF_WAY = Math.PI - 0.45;
/** So near in front of the camera, or behind it, a place on the screen means nothing. */
const NEAREST = 1;

const within = (value: number, least: number, most: number, slack: number) => value >= least - slack && value <= most + slack;
const kept = (value: number, least: number, most: number) => Math.max(least, Math.min(most, value));

/** To which side she has to turn, as the camera sees it. */
function sideOf(goal: Point3, shot: Readonly<ShotRuntime>, was: Arrow | null): "left" | "right" {
  // Right of a heading is where it grows less.
  const turn = angleDelta(shotHeading(shot), Math.atan2(goal.x - shot.x, goal.z - shot.z));
  if ((was === "left" || was === "right") && Math.abs(turn) > HALF_WAY) return was;
  return turn < 0 ? "right" : "left";
}

/** Where the arrow belongs just now. `was` is where it was the moment before. */
export function arrowTo(goal: Point3, shot: Readonly<ShotRuntime>, { wide, high, free, half }: Stage, was: ArrowPlace | null): ArrowPlace {
  const at = onScreen(goal, shot, wide / high);
  const x = ((at.x + 1) / 2) * wide;
  const y = ((1 - at.y) / 2) * high;
  const press = was?.press ?? null;
  const turning = press === "left" || press === "right";
  const slack = was === null ? 0 : turning ? -SLACK : SLACK;
  if (at.far < NEAREST || !within(x, free.left, free.right, slack)) {
    const side = sideOf(goal, shot, press);
    return { x: free[side], y: free.top, way: side, press: side };
  }

  const across = kept(x, free.left, free.right);
  // Out of the picture altogether, she has to climb or sink to it.
  const out = (way: Arrow) => (was === null ? 0 : press === way ? -SLACK : SLACK);
  if (y < -out("up")) return { x: across, y: free.top, way: "up", press: "up" };
  if (y > high + out("down")) return { x: across, y: free.bottom, way: "down", press: "down" };

  // Over it, if there is the room; or else from under it.
  const over = y - half;
  if (over < free.top + (was?.way === "up" ? SLACK : 0)) return { x: across, y: free.top, way: "up", press: null };
  return { x: across, y: Math.min(over, free.bottom), way: "down", press: null };
}

/** How soon it has glided over to a new place, and stands still there. */
const GLIDES = 14;

export interface Gliding extends ArrowPlace {
  /** How far it still is from where it belongs. */
  offX: number;
  offY: number;
}

/** The arrow a moment later on its way to where it belongs: a new place it glides over to, also when that is one because its room is `another` now; and with what it stands over it moves at once. */
export function moved(was: Gliding | null, to: ArrowPlace, dt: number, another = false): Gliding {
  if (was === null) return { ...to, offX: 0, offY: 0 };
  const elsewhere = another || was.way !== to.way || was.press !== to.press;
  const left = Math.exp(-GLIDES * dt);
  const offX = (elsewhere ? was.x - to.x : was.offX) * left;
  const offY = (elsewhere ? was.y - to.y : was.offY) * left;
  return { ...to, x: to.x + offX, y: to.y + offY, offX, offY };
}

/** So long, in seconds, the arrow has to have pointed to a button before that is lit: not at every glance to a side. */
export const SURE = 0.25;

/** The button that would take her there, for how long it has been that one, and the one that is lit. */
export interface Pressing {
  press: Arrow | null;
  since: number;
  glow: Arrow | null;
}

export function lit(was: Pressing | null, press: Arrow | null, dt: number): Pressing {
  const since = was?.press === press ? was.since + dt : 0;
  return { press, since, glow: since >= SURE ? press : null };
}

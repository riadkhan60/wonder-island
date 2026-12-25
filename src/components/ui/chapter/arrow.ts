/**
 * Where the arrow of the last chapter stands on the screen, and which way it
 * points: over the sea for the plane, and at the party for Milo on foot.
 *
 * While what she is to fly to is ahead of her the arrow stands over it and
 * points down at it, or up from under it where the plate has the room over
 * it. When it is off to a side the arrow stands at that side of the picture,
 * always in the same place, and points to where she has to turn; and when it
 * is over or under the picture, to where she has to climb or sink. Then it is
 * also known which button does that: it is lit, in the arrow's own colour.
 * On foot nobody has to turn round first: what lies behind the camera he runs
 * to straight back, and the arrow points down there at the foot of the
 * picture. And who he runs to is small, and is to be seen, and so is he: the
 * arrow never stands in front of them, and where there is no room beside them
 * it is not there at all.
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
  /** The button that takes her there, or the way to run; null while it is ahead and in the picture. */
  press: Arrow | null;
  /** There is no room for it here: what it leads to is in the picture, and is to be seen. */
  hides?: true;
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

/** Where Milo stands who goes there on foot, and how high up what he runs to reaches, from its foot. */
export interface OnFoot {
  at: Readonly<Point3>;
  foot: number;
  top: number;
}
/** How tall he is, up to the tips of his ears, and how far he and whoever he runs to reach to either side, in meters. */
const TALL = 1.85;
const SIDE = 0.6;
/** So far beside him the arrow is that points straight back, in points. */
const BESIDE = 8;
/** So far down in the picture, as a share of it, the arrow to a side is for him: out in the open and over his ears, not up between the count and Pause. */
const ASIDE = 0.27;

/** From so far round behind him, in radians, he runs straight back to it, and so much further to either side of that before he changes his mind. */
const BACK = 2.4;
const UNSURE = 0.14;

/** Which way he has to run for it, as the camera sees it. */
function runTo(goal: Point3, milo: Readonly<Point3>, shot: Readonly<ShotRuntime>, was: Arrow | null): "left" | "right" | "down" {
  const turn = angleDelta(shotHeading(shot), Math.atan2(goal.x - milo.x, goal.z - milo.z));
  if (Math.abs(turn) > BACK + (was === null ? 0 : was === "down" ? -UNSURE : UNSURE)) return "down";
  return turn < 0 ? "right" : "left";
}

/** Where the arrow belongs just now. `was` is where it was the moment before. */
export function arrowTo(goal: Point3, shot: Readonly<ShotRuntime>, { wide, high, free, half }: Stage, was: ArrowPlace | null, onFoot: OnFoot | null = null): ArrowPlace {
  const drawn = (place: Point3) => {
    const at = onScreen(place, shot, wide / high);
    return { x: ((at.x + 1) / 2) * wide, y: ((1 - at.y) / 2) * high, far: at.far };
  };
  const { x, y, far } = drawn(goal);
  /** Whoever stands there and reaches from `low` to `high`, as they are on the screen. */
  const figure = (at: Readonly<Point3>, low: number, high: number) => {
    const [head, feet] = [drawn({ ...at, y: high }), drawn({ ...at, y: low })];
    return { x: head.x, top: head.y, bottom: feet.y, side: (SIDE * (feet.y - head.y)) / (high - low) };
  };
  const inFrontOf = (who: ReturnType<typeof figure>, at: Readonly<ArrowPlace>, spare = 0) =>
    Math.abs(at.x - who.x) < half + who.side + spare && at.y + half + spare > who.top && at.y - half < who.bottom;
  // Once it is gone it takes a little more room for it to come back.
  const spare = was?.hides ? SLACK : 0;

  const press = was?.press ?? null;
  const turning = press === "left" || press === "right";
  const slack = was === null ? 0 : turning ? -SLACK : SLACK;
  // Whoever is right there beside its room is still under it, as long as they are not further off than half of its half.
  const reach = onFoot ? half / 2 : 0;
  if (far < NEAREST || !within(x, free.left - reach, free.right + reach, slack)) {
    if (!onFoot) {
      const side = sideOf(goal, shot, press);
      return { x: free[side], y: free.top, way: side, press: side };
    }
    const { at, foot, top } = onFoot;
    const side = runTo(goal, at, shot, press);
    if (side === "down") {
      const milo = figure(at, at.y, at.y + TALL);
      const back: ArrowPlace = { x: kept(milo.x, free.left, free.right), y: free.bottom, way: side, press: side };
      return inFrontOf(milo, back) ? { ...back, x: kept(milo.x + half + milo.side + BESIDE, free.left, free.right) } : back;
    }
    const aside: ArrowPlace = { x: free[side], y: kept(ASIDE * high, free.top, free.bottom), way: side, press: side };
    // Where its room is narrow they can be right there, and in the picture all the same.
    return far >= NEAREST && inFrontOf(figure(goal, foot, top), aside, spare) ? { ...aside, hides: true } : aside;
  }

  const across = kept(x, free.left, free.right);
  // Out of the picture altogether, she has to climb or sink to it.
  const out = (way: Arrow) => (was === null ? 0 : press === way ? -SLACK : SLACK);
  if (y < -out("up")) return { x: across, y: free.top, way: "up", press: "up" };
  if (y > high + out("down")) return { x: across, y: free.bottom, way: "down", press: "down" };

  // Over it, if there is the room; or else from under it.
  const over = y - half;
  const more = was?.way === "up" ? SLACK : 0;
  if (over >= free.top + more) return { x: across, y: Math.min(over, free.bottom), way: "down", press: null };
  if (!onFoot) return { x: across, y: free.top, way: "up", press: null };
  // As close over them as it has to be; or, if that would be in front of them, from under their feet.
  const { at, foot, top } = onFoot;
  const they = figure(goal, foot, top);
  if (free.top + half + more <= they.top) return { x: across, y: free.top, way: "down", press: null };
  const under = they.bottom + half;
  const beneath: ArrowPlace = { x: across, y: kept(under, free.top, free.bottom), way: "up", press: null };
  const inTheWay = under + spare > free.bottom || inFrontOf(figure(at, at.y, at.y + TALL), beneath, spare);
  return inTheWay ? { ...beneath, hides: true } : beneath;
}

/** How soon it has glided over to a new place, and stands still there. */
const GLIDES = 14;

export interface OnItsWay extends ArrowPlace {
  /** How far it still is from where it belongs. */
  offX: number;
  offY: number;
}

/** The arrow a moment later on its way to where it belongs: a new place it glides over to, also when that is one because its room is `another` now; and with what it stands over it moves at once. */
export function moved(was: OnItsWay | null, to: ArrowPlace, dt: number, another = false): OnItsWay {
  if (was === null) return { ...to, offX: 0, offY: 0 };
  const elsewhere = another || was.way !== to.way || was.press !== to.press;
  const left = Math.exp(-GLIDES * dt);
  const offX = (elsewhere ? was.x - to.x : was.offX) * left;
  const offY = (elsewhere ? was.y - to.y : was.offY) * left;
  return { ...to, x: to.x + offX, y: to.y + offY, offX, offY };
}

/** Where the way leads just now, what the camera shows, and what there is to know of Milo if he goes there on foot. */
export interface Way {
  goal: Point3;
  shot: Readonly<ShotRuntime>;
  onFoot?: OnFoot;
}

export interface Gliding extends OnItsWay {
  /** The screen it was on, with the room there was for it. */
  stage: Stage;
}

/** The arrow a moment later, on its way to where it belongs now. */
export function follow(was: Gliding | null, { goal, shot, onFoot }: Way, stage: Stage, dt: number): Gliding {
  const another = was !== null && was.stage !== stage;
  // In another room it is found anew whether there is the place over what it leads to; the side to turn to stays the side to turn to.
  const place = arrowTo(goal, shot, stage, another && !was.press ? null : was, onFoot);
  // Where nobody saw it, it does not come from there.
  return { ...moved(was?.hides ? null : was, place, dt, another), stage };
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

/**
 * How the clouds of the sea look from one moment to the next: they breathe in
 * their sleep, wobble when a bubble of theirs pops, yawn and stretch at the
 * last of them, and blink once they are awake. And the bubbles themselves,
 * and the great cloud's nightcap. No React in here.
 */
import * as THREE from "three";
import { GUEST_WORLDS, type GuestWorld } from "@/game/chapter/cast";
import { RESCUE, type SeaState } from "@/game/chapter/rescue";
import { risen } from "@/game/chapter/snores";
import { TAU, clamp, smoothstep } from "@/game/core/math";
import { hashString } from "@/game/core/rng";
import { at, ball, merge, paint, paintFaces, tube, type TubeJoint } from "../lib/geometry";
import { GREAT_BLANKET, type Face } from "./clouds";
import { CLOUDS } from "./palette";

export interface CloudLook {
  face: Face;
  /** How much of its own colour it has: 0 asleep, 1 awake. */
  awake: number;
  /** How far it is stretched up and to the sides, 1 at rest. */
  tall: number;
  wide: number;
  /** How far the great cloud has floated up, and how far away to the north, with its face to whoever comes from the south. */
  up: number;
  away: number;
}
export const newLook = (): CloudLook => ({ face: "asleep", awake: 0, tall: 1, wide: 1, up: 0, away: 0 });

/** How deep a breath is, asleep and awake; the great cloud's is not quite so deep for its size. */
const DEEP = { asleep: 0.035, awake: 0.014, great: 0.0245 } as const;
/** How far a cloud wobbles when something pops, how often, and how long. */
const WOBBLE = { far: 0.1, rate: 2.6, time: 1.1 } as const;
/** How far it stretches at a yawn. */
const STRETCH = 0.17;
/** How long an eye is shut, and how long it is open at least and at most. */
const BLINK = { shut: 0.13, every: 3.4 } as const;
/** How long it takes the colour to come. */
const COLOURS = 1.1;

/** So many seconds since something wobbled it: up, down, and still again. */
const wobble = (since: number): number => (since > 0 && since < WOBBLE.time ? WOBBLE.far * Math.sin(since * WOBBLE.rate * TAU) * (1 - since / WOBBLE.time) ** 2 : 0);

/** Every one blinks at times of its own. */
function isBlinking(now: number, seed: number): boolean {
  const beat = Math.floor(now / BLINK.every);
  const from = (hashString(`${seed} ${beat}`) % 1000) / 1000;
  const since = now - beat * BLINK.every - from * (BLINK.every - 2 * BLINK.shut);
  return since >= 0 && since < BLINK.shut;
}

function stretched(out: CloudLook, tall: number): CloudLook {
  out.tall = tall;
  // It is as big as before.
  out.wide = 1 / Math.sqrt(tall);
  return out;
}

/** How an island's cloud looks. */
export function cloudLook({ islands, now }: SeaState, world: GuestWorld, out: CloudLook): CloudLook {
  const { stage, since, popped, up } = islands[world];
  const seed = GUEST_WORLDS.indexOf(world);
  const asleep = stage === "asleep";
  /** How far it is awake for its breath: it goes over from the deep one to the light one. */
  const roused = asleep ? 0 : up === null ? smoothstep(0, RESCUE.wakes, now - since) : 1;
  const deep = DEEP.asleep + (DEEP.awake - DEEP.asleep) * roused;
  let tall = 1 + deep * risen(world, now);
  // The last one makes it yawn instead.
  for (const at of popped) if (at !== null && (asleep || at < since)) tall += wobble(now - at);
  out.up = out.away = 0;
  if (stage === "waking") {
    const yawned = (now - since) / RESCUE.wakes;
    // Up high, and back again as it leaves the ground.
    tall += STRETCH * smoothstep(0, 0.55, yawned) * smoothstep(1.7, 0.95, yawned);
  }
  out.face = asleep ? "asleep" : up === null ? "yawning" : isBlinking(now, seed) ? "blinking" : "awake";
  out.awake = asleep || up === null ? 0 : smoothstep(0, COLOURS, now - up);
  return stretched(out, tall);
}

/** How a cloud looks that is wide awake and has nothing else to do, as they all are at the party. Each breathes and blinks by itself: `seed` says which one it is. */
export function awakeLook<L extends CloudLook>(now: number, seed: number, out: L): L {
  out.up = out.away = 0;
  out.awake = 1;
  out.face = isBlinking(now, seed) ? "blinking" : "awake";
  stretched(out, 1 + DEEP.awake * risen(GUEST_WORLDS[seed % GUEST_WORLDS.length], now));
  return out;
}

/** When the great cloud has yawned and when it leaves the ground, when it is up and how high it is then, and when it has floated away and how far: always before Milo, so that it smiles down at him over the airfield. */
const GREAT = { yawns: RESCUE.great.yawns, leaves: RESCUE.great.leaves, up: 4.3, high: 17, gone: RESCUE.great.opens, away: 58 } as const;

/** At the second Hooray it opens one eye, as is said then, a little after the shout. */
const PEEPS = { at: 2, after: 0.35 } as const;

/** How the great cloud looks. */
export function greatLook({ now, phase, since, cheers }: SeaState, out: CloudLook): CloudLook {
  const t = phase === "opening" ? now - since : phase === "done" ? Infinity : -1;
  let tall = 1 + DEEP.great * risen("airfield", now);
  for (const at of cheers) tall += wobble(now - at) * 0.6;
  if (t >= 0) tall += STRETCH * smoothstep(0, GREAT.yawns * 0.5, t) * smoothstep(GREAT.yawns * 1.8, GREAT.yawns, t);
  out.face = t < 0 ? (cheers.length >= PEEPS.at && now - cheers[PEEPS.at - 1] >= PEEPS.after ? "peeping" : "asleep") : t < GREAT.yawns ? "yawning" : isBlinking(now, 99) ? "blinking" : "awake";
  out.awake = t < 0 ? 0 : smoothstep(GREAT.yawns, GREAT.yawns + COLOURS, t);
  out.up = t < 0 ? 0 : GREAT.high * smoothstep(GREAT.leaves, GREAT.up, t);
  out.away = t < 0 ? 0 : GREAT.away * smoothstep(GREAT.leaves, GREAT.gone, t);
  return stretched(out, tall);
}

// ---------------------------------------------------------------------------
// The bubbles
// ---------------------------------------------------------------------------

/** How big a bubble is, and how high the note in it. */
export const SNORE = { radius: 1.55, note: 1.7 } as const;

/** How a bubble goes: how long it swells, how long its note flies and how high. */
const POPS = { swells: 0.16, by: 0.35, flies: 1.15, high: 4.5 } as const;

export interface SnoreLook {
  /** How big the bubble is, and its note, 1 as they float there and 0 when they are gone; and how far up the note is. */
  bubble: number;
  note: number;
  up: number;
}

/** How the `i`th bubble looks that popped at a time, or has not yet. */
export function snoreLook(popped: number | null, now: number, i: number, out: SnoreLook = { bubble: 1, note: 1, up: 0 }): SnoreLook {
  const calm = 1 + 0.04 * Math.sin((now / 2.3 + i * 0.4) * TAU);
  const since = popped === null ? -1 : now - popped;
  if (since < 0) {
    out.bubble = calm;
    out.note = 1;
    out.up = 0;
    return out;
  }
  out.bubble = since < POPS.swells ? calm + POPS.by * (since / POPS.swells) : 0;
  const t = clamp(since / POPS.flies, 0, 1);
  // Off quickly, and slower and slower.
  out.up = POPS.high * (1 - (1 - t) ** 2.2);
  out.note = (1 + 0.25 * Math.sin(Math.min(1, t * 4) * Math.PI)) * smoothstep(1, 0.6, t);
  return out;
}

// ---------------------------------------------------------------------------
// The nightcap
// ---------------------------------------------------------------------------

/** Where the great cloud's nightcap sits, from the middle of the cloud: on its head, a little to one side. */
export const CAP = { x: -3.2, y: GREAT_BLANKET[0].y + GREAT_BLANKET[0].sy * 0.86, z: GREAT_BLANKET[0].z - 1.6 } as const;

/** Its way from the brim to the tip, which hangs down on one side, and how wide it is there. */
const CAP_LINE: readonly TubeJoint[] = [
  { p: [0, -0.6, 0], r: 3.5 },
  { p: [0, 1.2, 0], r: 3.3 },
  { p: [-0.5, 3.3, 0], r: 2.4 },
  { p: [-1.9, 4.9, 0], r: 1.6 },
  { p: [-3.9, 5.1, 0.2], r: 0.95 },
  { p: [-5.4, 3.9, 0.4], r: 0.5 },
];

/** A striped nightcap with a pompom, standing on its brim. */
export function buildNightcap(): THREE.BufferGeometry {
  const cone = tube(CAP_LINE, 14, 3);
  // Stripes round it, one after the other from the brim to the tip.
  const line = CAP_LINE.map(({ p }) => new THREE.Vector3(...p));
  const along = (point: THREE.Vector3): number => {
    let best = { far: Infinity, way: 0 };
    let gone = 0;
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]];
      const long = a.distanceTo(b);
      const t = clamp(point.clone().sub(a).dot(b.clone().sub(a)) / (long * long), 0, 1);
      const far = point.distanceTo(a.clone().lerp(b, t));
      if (far < best.far) best = { far, way: gone + t * long };
      gone += long;
    }
    return best.way;
  };
  const striped = paintFaces(cone, (middle) => (Math.floor(along(middle) / 1.35) % 2 === 0 ? CLOUDS.cap : CLOUDS.capStripe));
  const tip = CAP_LINE[CAP_LINE.length - 1].p;
  return merge([striped, paint(at(ball(1.05, 2), { p: [tip[0] - 0.4, tip[1] - 0.7, tip[2]] }), CLOUDS.pompom)]);
}

/**
 * How the ponies of Storybook Castle move. A pony is a body, a neck, a head, a
 * tail and four legs of two pieces each, and this says how every one of them
 * is turned at a moment. Nothing is played back: where each hoof should be is
 * worked out from how far through her stride she is, in the order in which a
 * real pony puts her feet down in each gait, and the leg is bent to reach it.
 * So a child can see that a walk is four beats, a trot two, a canter three.
 *
 * Plain numbers, so that it can be checked without drawing anything. A pony
 * faces +z with her hooves on y = 0; turning about x by more than 0 tips her
 * nose down, swings a leg back and lowers her head.
 */
import { angleDelta, clamp, expDamp, lerp, smoothstep } from "@/game/core/math";
import { GAITS, type Gait } from "@/game/logic/pony";
import { placePoint, type Place } from "../peaks/rides";

type Spot = readonly [x: number, y: number, z: number];

/** Where a pony is jointed as she stands, in metres, and how long the pieces are. */
export const PONY_RIG = {
  /** The height about which her body tips. */
  middle: 0.78,
  /** Where the legs on her +x side are joined; those on the other side are as far the other way. */
  fore: [0.15, 0.7, 0.34],
  hind: [0.16, 0.7, -0.42],
  upper: 0.35,
  lower: 0.36,
  /** Where the neck leaves the body and how it stands (as an angle above the level), and the head from the neck's end. */
  neck: [0, 0.9, 0.36],
  neckLong: 0.54,
  neckUp: 1.13,
  headLong: 0.42,
  headDown: 0.42,
  tail: [0, 0.96, -0.62],
  /** The top of the saddle, where whoever rides her sits. */
  seat: [0, 1.1, -0.06],
} as const;

/** The legs in the order they are always given: the fore one on her +x side, the other fore one, and the hind ones likewise. */
export const LEGS = [0, 1, 2, 3] as const;
export type LegIndex = (typeof LEGS)[number];
const isFore = (leg: number) => leg < 2;
export const legSide = (leg: number) => (leg % 2 === 0 ? 1 : -1);

/** Where a leg is joined to the body. */
export function legJoint(leg: number): Spot {
  const [x, y, z] = isFore(leg) ? PONY_RIG.fore : PONY_RIG.hind;
  return [x * legSide(leg), y, z];
}

export interface LegTurn {
  /** How far the upper piece is swung about its joint, and the lower piece about the knee (or the hock), as it is turned already by the upper one. */
  thigh: number;
  shin: number;
}

export interface PonyPose {
  /** How far her body is above where it is as she stands, and how it is tipped about its middle. */
  rise: number;
  pitch: number;
  neck: number;
  head: number;
  /** How far she turns neck and head to a side: 1 is all the way round to her left, the +x side. */
  turn: number;
  /** How far whoever rides her comes up out of the saddle just now. */
  sit: number;
  /** The tail: how far it is lifted out behind, and swung to a side. */
  tailLift: number;
  tailSwing: number;
  legs: [LegTurn, LegTurn, LegTurn, LegTurn];
}

export function newPose(): PonyPose {
  const leg = () => ({ thigh: 0, shin: 0 });
  return { rise: 0, pitch: 0, neck: 0, head: 0, turn: 0, sit: 0, tailLift: 0, tailSwing: 0, legs: [leg(), leg(), leg(), leg()] };
}

export type GaitMix = Record<Gait, number>;

/** What a pose is worked out from. */
export interface PoseHow {
  /** How much of each gait there is in the way she goes: 1 in all. */
  mix: Readonly<GaitMix>;
  /** How many strides she has taken. */
  stride: number;
  /** How far through a leap she is, from 0 to 1; and whether it is only a hop for joy. */
  leap?: number | null;
  hop?: boolean;
  /** How far her head is down to the grass, from 0 to 1. */
  graze?: number;
  /** She is stepping over something, and lifts her feet well up. */
  over?: boolean;
  /** The clock, for breathing, munching and a swish of the tail. */
  time?: number;
  /** How hard she munches with her head up, from 0 to 1: she has been given something. */
  munch?: number;
  /** How far she looks round, from -1 to 1 (see `PonyPose.turn`). */
  turn?: number;
  /** How high she tosses her head, from 0 to 1. */
  toss?: number;
}

/** How she goes in one gait. Times are shares of a stride, from the moment her hind foot on the -x side comes down. */
interface Going {
  /** When each foot comes down, and what share of the stride it then stays down. */
  lands: readonly [number, number, number, number];
  down: number;
  /** How far a foot is carried from front to back while it is down, and how high it is lifted between. */
  reach: number;
  lift: number;
  /** How far a foot swings past both ends of that on its way. */
  swing: number;
  /** How much lower she carries herself, and how she bobs: how far, how often in a stride, and when she is highest. */
  low: number;
  bob: number;
  beats: number;
  highest: number;
  /** How far she rocks, nose up as her hind feet come down. */
  rock: number;
  /** How her neck nods with it, and how far it is stretched out. */
  nod: number;
  stretch: number;
  tail: number;
  /** How far her rider rises out of the saddle with it. */
  sit: number;
}

const GOING: Readonly<Record<Exclude<Gait, "stand">, Going>> = {
  walk: { lands: [0.25, 0.75, 0, 0.5], down: 0.62, reach: 0.46, lift: 0.09, swing: 0.2, low: 0.035, bob: 0.01, beats: 2, highest: 0.12, rock: 0.012, nod: 0.06, stretch: 0.06, tail: 0.12, sit: 0.004 },
  trot: { lands: [0, 0.5, 0.5, 0], down: 0.36, reach: 0.54, lift: 0.14, swing: 0.25, low: 0.055, bob: 0.03, beats: 2, highest: 0.43, rock: 0, nod: 0.03, stretch: 0, tail: 0.35, sit: 0.045 },
  canter: { lands: [0.44, 0.22, 0.22, 0], down: 0.3, reach: 0.62, lift: 0.18, swing: 0.35, low: 0.075, bob: 0.045, beats: 1, highest: 0.87, rock: 0.1, nod: 0.1, stretch: 0.12, tail: 0.65, sit: 0.03 },
  gallop: { lands: [0.44, 0.32, 0.12, 0], down: 0.24, reach: 0.72, lift: 0.22, swing: 0.45, low: 0.1, bob: 0.045, beats: 1, highest: 0.84, rock: 0.07, nod: 0.12, stretch: 0.34, tail: 0.95, sit: 0.02 },
};
const MOVING = GAITS.filter((gait): gait is Exclude<Gait, "stand"> => gait !== "stand");

const TURN = Math.PI * 2;
const part = (value: number) => value - Math.floor(value);

/** Where a foot is as it swings from the back of its reach to the front: it goes on back a little first, and comes to meet the ground. */
function swung(u: number, reach: number, swing: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  // A curve from one end to the other that leaves and arrives still going backwards.
  return (2 * u3 - 3 * u2 + 1) * (-reach / 2) + (3 * u2 - 2 * u3) * (reach / 2) - (u3 - 2 * u2 + u + (u3 - u2)) * swing;
}

/** Where a foot is in one gait: in front of its joint (z), and over the ground (y). */
function footIn(going: Going, leg: number, stride: number): { y: number; z: number } {
  const since = part(stride - going.lands[leg]);
  if (since < going.down) return { y: 0, z: going.reach * (0.5 - since / going.down) };
  const u = (since - going.down) / (1 - going.down);
  // The hind feet are not picked up as high as the fore ones.
  return { y: going.lift * (isFore(leg) ? 1 : 0.8) * Math.sin(Math.PI * u), z: swung(u, going.reach, going.swing) };
}

/** The feet in a leap, from their joints: how far in front and how far below, at times from 0 to 1. She pushes off with her hind feet behind her, tucks up, and reaches for the ground with her fore feet. */
type Key = readonly [at: number, z: number, y: number];
const LEAP_FEET: { readonly fore: readonly Key[]; readonly hind: readonly Key[] } = {
  fore: [[0, 0.12, -0.6], [0.16, 0.14, -0.4], [0.36, 0.06, -0.33], [0.6, 0.16, -0.36], [0.82, 0.5, -0.45], [1, 0.4, -0.57]],
  hind: [[0, -0.24, -0.64], [0.14, -0.5, -0.47], [0.36, -0.44, -0.4], [0.6, -0.24, -0.34], [0.84, 0.02, -0.5], [1, 0.12, -0.64]],
};

/** A smooth line through a row of keys. */
function through(keys: readonly Key[], t: number, value: 1 | 2): number {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [from, to] = [keys[i], keys[i + 1]];
  const slope = (k: number) => {
    const [before, after] = [keys[Math.max(0, k - 1)], keys[Math.min(keys.length - 1, k + 1)]];
    return (after[value] - before[value]) / (after[0] - before[0]);
  };
  const long = to[0] - from[0];
  const u = clamp((t - from[0]) / long, 0, 1);
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * from[value] + (3 * u2 - 2 * u3) * to[value] + ((u3 - 2 * u2 + u) * slope(i) + (u3 - u2) * slope(i + 1)) * long;
}

/** How much of a leap shows at a moment of it: she is in her stride again as she comes down. */
const leapShows = (t: number) => smoothstep(0, 0.12, t) * (1 - smoothstep(0.9, 1, t));

/** The longest a leg is ever stretched, a little short of straight, and the shortest it is ever folded. */
const STRETCHED = (PONY_RIG.upper + PONY_RIG.lower) * 0.985;
const FOLDED = 0.2;

/** Bends a leg so that its foot comes to a place measured from its joint: a fore leg's knee goes forward, a hind leg's hock back. */
function bend(leg: number, z: number, y: number, out: LegTurn): void {
  const { upper, lower } = PONY_RIG;
  const long = clamp(Math.hypot(z, y), FOLDED, STRETCHED);
  const towards = Math.atan2(-z, -y);
  const atJoint = Math.acos(clamp((upper * upper + long * long - lower * lower) / (2 * upper * long), -1, 1));
  const atFoot = Math.acos(clamp((lower * lower + long * long - upper * upper) / (2 * lower * long), -1, 1));
  const way = isFore(leg) ? -1 : 1;
  out.thigh = towards + way * atJoint;
  out.shin = -way * (atJoint + atFoot);
}

/** How far down her head goes to graze: the neck's turn, and the head's on top of it. */
const GRAZING = { neck: 1.86, head: -1.02 } as const;

/** A swish of the tail every few seconds, to one side and back. */
function swish(time: number): number {
  const since = part(time / 5.3) * 5.3;
  return since < 0.9 ? Math.sin((since / 0.9) * TURN) * 0.5 * Math.sin((since / 0.9) * Math.PI) : 0;
}

/** How a pony holds herself at a moment. */
export function ponyPose({ mix, stride, leap = null, hop = false, graze = 0, over = false, time = 0, munch: given = 0, turn = 0, toss = 0 }: PoseHow, out: PonyPose = newPose()): PonyPose {
  let rise = 0;
  let pitch = 0;
  let neck = 0;
  let head = 0;
  let sit = 0;
  let tail = 0.1 * mix.stand;
  for (const gait of MOVING) {
    const share = mix[gait];
    if (share <= 0) continue;
    const going = GOING[gait];
    const wave = Math.cos(TURN * going.beats * (stride - going.highest));
    rise += share * (going.bob * wave - going.low);
    pitch -= share * going.rock * Math.cos(TURN * (stride - 0.05));
    // The neck goes the other way from the body, so that her head is carried along quietly.
    neck += share * (going.stretch + going.nod * Math.cos(TURN * going.beats * (stride - going.highest + 0.12)));
    head -= share * going.stretch * 0.5;
    tail += share * (going.tail + 0.08 * wave);
    // The rider follows her up a moment late.
    sit += share * going.sit * (0.5 + 0.5 * Math.cos(TURN * going.beats * (stride - going.highest - 0.1)));
  }
  const inAir = leap === null ? 0 : leapShows(leap) * (hop ? 0.8 : 1);
  if (leap !== null && inAir > 0) {
    rise = lerp(rise, 0, inAir);
    pitch = lerp(pitch, (hop ? -0.16 : -0.34) * Math.cos(Math.PI * leap), inAir);
    neck = lerp(neck, 0.1 + 0.3 * Math.sin(Math.PI * leap), inAir);
    head = lerp(head, -0.12, inAir);
    tail = lerp(tail, 0.7, inAir);
    sit = lerp(sit, (hop ? 0.03 : 0.07) * Math.sin(Math.PI * leap), inAir);
  }
  const breath = Math.sin(time * 1.7) * mix.stand;
  const munch = graze > 0.9 ? Math.sin(time * 6.5) * 0.035 : 0;
  // Given something, she puts her head down to it a little, and nods as she eats.
  neck += given * 0.34;
  head += given * (0.1 + Math.sin(time * 9) * 0.07);
  neck -= toss * 0.12;
  head -= toss * 0.3;
  out.rise = rise + breath * 0.004;
  out.pitch = pitch;
  out.neck = lerp(neck + breath * 0.015, GRAZING.neck, graze);
  out.head = lerp(head, GRAZING.head + munch, graze);
  out.turn = turn;
  out.sit = sit;
  out.tailLift = tail;
  out.tailSwing = swish(time) + 0.1 * Math.sin(TURN * stride) * (1 - mix.stand);

  const { middle } = PONY_RIG;
  const cos = Math.cos(out.pitch);
  const sin = Math.sin(out.pitch);
  for (const leg of LEGS) {
    const [, jointY, jointZ] = legJoint(leg);
    let y = 0;
    let z = 0;
    for (const gait of MOVING) {
      if (mix[gait] <= 0) continue;
      const foot = footIn(GOING[gait], leg, stride);
      y += mix[gait] * foot.y;
      z += mix[gait] * foot.z;
    }
    if (over) y *= 2;
    // The foot's place on the ground, as her body has it, which is lifted and tipped.
    const up = y - out.rise - middle;
    const along = z + jointZ;
    let footY = middle + up * cos + along * sin - jointY;
    let footZ = along * cos - up * sin - jointZ;
    if (leap !== null && inAir > 0) {
      const keys = isFore(leg) ? LEAP_FEET.fore : LEAP_FEET.hind;
      // The leading leg is a little ahead of the other.
      const t = clamp(leap + legSide(leg) * 0.03, 0, 1);
      footZ = lerp(footZ, through(keys, t, 1), inAir);
      footY = lerp(footY, through(keys, t, 2), inAir);
    }
    bend(leg, footZ, footY, out.legs[leg]);
  }
  return out;
}

/** Where something on her body is, once her body is lifted and tipped: over the ground, and in front of her middle. */
function onBody(pose: PonyPose, y: number, z: number): { y: number; z: number } {
  const { middle } = PONY_RIG;
  const cos = Math.cos(pose.pitch);
  const sin = Math.sin(pose.pitch);
  return { y: pose.rise + middle + (y - middle) * cos - z * sin, z: (y - middle) * sin + z * cos };
}

/** Where the sole of a hoof is in a pose: over the ground, and in front of her middle. */
export function hoofAt(pose: PonyPose, leg: LegIndex): { y: number; z: number } {
  const [, y, z] = legJoint(leg);
  const { thigh, shin } = pose.legs[leg];
  const { upper, lower } = PONY_RIG;
  return onBody(pose, y - upper * Math.cos(thigh) - lower * Math.cos(thigh + shin), z - upper * Math.sin(thigh) - lower * Math.sin(thigh + shin));
}

/** Where the end of her nose is in a pose. */
export function muzzleAt(pose: PonyPose): { y: number; z: number } {
  const { neck, neckLong, neckUp, headLong, headDown } = PONY_RIG;
  const up = neckUp - pose.neck;
  const down = -headDown - pose.neck - pose.head;
  return onBody(pose, neck[1] + neckLong * Math.sin(up) + headLong * Math.sin(down), neck[2] + neckLong * Math.cos(up) + headLong * Math.cos(down));
}

// ---------------------------------------------------------------------------
// From frame to frame
// ---------------------------------------------------------------------------

/** What a pony is doing this frame. */
export interface PonyHow {
  gait: Gait;
  speed: number;
  stride: number;
  /** How far through a leap or a hop she is, from 0 to 1, or null. */
  leap: number | null;
  hop?: boolean;
  over?: boolean;
  /** The way she faces, and how steeply the ground rises that way, in metres to the metre. */
  yaw: number;
  slope: number;
  /** She is listening for a word, and does not graze. */
  alert?: boolean;
  /** How far round she looks at somebody, from -1 to 1 (see `PonyPose.turn`). */
  look?: number;
  /** Deep water has just turned her. */
  shies?: boolean;
}

/** What is remembered of a pony from one frame to the next, so that everything about her goes over smoothly. */
export interface PonyLook {
  mix: GaitMix;
  /** How far over she leans into a bend, and how she is tipped with the ground. */
  lean: number;
  tip: number;
  /** How far down her head is (see `ponyPose`), how far it has got on its way there, and how long she has stood. */
  graze: number;
  lowered: number;
  stood: number;
  /** How far she has turned her head. */
  turn: number;
  /** How high she tosses her head just now (see `ponyPose`), and since when she has been turned by deep water, if she is. */
  toss: number;
  /** How far she shakes it to a side as she does, as `turn`: from behind, Milo hides all but that. */
  shake: number;
  shied: number | null;
  yaw: number | null;
  time: number;
}

/** `since` sets her clock going somewhere of its own, so that no two ponies swish their tails together. */
export function newLook(since = 0): PonyLook {
  return { mix: { stand: 1, walk: 0, trot: 0, canter: 0, gallop: 0 }, lean: 0, tip: 0, graze: 0, lowered: 0, stood: 0, turn: 0, toss: 0, shake: 0, shied: null, yaw: null, time: since };
}

const LOOK = {
  /** How quickly she goes over from one gait into the next, leans, tips with the ground, and turns her head. */
  gait: 5,
  lean: 5,
  tip: 8,
  turn: 4,
  /** How long she stands before she grazes, how long her head takes to go down, and how long to come up. */
  patience: 1.6,
  down: 1.3,
  up: 0.5,
  /** How long a toss of the head takes, and how many times it goes up. */
  toss: 1.1,
  tosses: 2,
  shake: 0.9,
  /** How far she leans for each radian a second she turns at a metre a second, and at most. */
  each: 0.014,
  most: 0.2,
} as const;

/** Follows a pony on by `dt` seconds. */
export function stepLook(look: PonyLook, how: PonyHow, dt: number): PonyLook {
  if (dt <= 0) return look;
  look.time += dt;
  for (const gait of GAITS) look.mix[gait] = expDamp(look.mix[gait], gait === how.gait ? 1 : 0, LOOK.gait, dt);
  const turning = look.yaw === null ? 0 : angleDelta(look.yaw, how.yaw) / dt;
  look.yaw = how.yaw;
  look.lean = expDamp(look.lean, how.leap === null ? clamp(-turning * Math.abs(how.speed) * LOOK.each, -LOOK.most, LOOK.most) : 0, LOOK.lean, dt);
  look.tip = expDamp(look.tip, how.leap === null ? -Math.atan(how.slope) : 0, LOOK.tip, dt);
  const resting = how.gait === "stand" && how.leap === null && !how.alert;
  look.stood = resting ? look.stood + dt : 0;
  look.lowered = clamp(look.lowered + (look.stood > LOOK.patience ? dt / LOOK.down : resting ? 0 : -dt / LOOK.up), 0, 1);
  look.graze = smoothstep(0, 1, look.lowered);
  look.turn = expDamp(look.turn, how.look ?? 0, LOOK.turn, dt);
  look.shied = how.shies ? (look.shied ?? 0) + dt : null;
  // Up twice, the second time lower; and that is all, however long she is kept at the water.
  const tossed = look.shied === null ? 1 : Math.min(1, look.shied / LOOK.toss);
  look.toss = expDamp(look.toss, (1 - tossed) * Math.sin(Math.PI * LOOK.tosses * tossed) ** 2, 18, dt);
  look.shake = expDamp(look.shake, (1 - tossed) * Math.sin(2 * Math.PI * tossed) * LOOK.shake, 18, dt);
  return look;
}

/** Her body, where it is in the world: tipped with the ground and with her stride, and leaning. What is on it is found with `placePoint`, and whoever sits on it with `seatOn`. */
export function ponyBody(at: { x: number; y: number; z: number; yaw: number }, look: Pick<PonyLook, "tip" | "lean">, pose: Pick<PonyPose, "rise" | "pitch">, out: Place): Place {
  const { middle } = PONY_RIG;
  // Her middle first, and then her hooves' level under it, as her body is turned.
  out.x = at.x;
  out.y = at.y;
  out.z = at.z;
  out.yaw = at.yaw;
  out.roll = look.lean;
  out.pitch = look.tip;
  const centre = placePoint(out, [0, middle + pose.rise, 0]);
  out.pitch = look.tip + pose.pitch;
  out.x = out.y = out.z = 0;
  const under = placePoint(out, [0, middle, 0]);
  out.x = centre.x - under.x;
  out.y = centre.y - under.y;
  out.z = centre.z - under.z;
  return out;
}

/**
 * The rings of the Ring Race: striped hoops that hang from balloons, one
 * behind another along the course, and a chequered one over the line. The
 * room inside a hoop is exactly the room that counts as flown through. The
 * next one is gold and has a soft light round it; it springs open as Milo
 * flies through. For a child who needs help, or has flown off, an arrow floats
 * beside the plane, on the side to turn to, and points the way.
 */
import * as THREE from "three";
import { angleDelta, clamp, dampAngle, expDamp, lerp, smoothstep, TAU } from "@/game/core/math";
import type { Plane } from "@/game/logic/plane";
import { nextRing, raceGlow, type RingRaceState } from "@/game/logic/ringRace";
import { RING_REACH, RINGS, type RingSpec } from "@/game/world/airfield/courses";
import type { Point3 } from "@/game/world/types";
import { at, ball, cone, extrude, merge, paint, paintFaces, part, rod, torus, type Vec3 } from "../../lib/geometry";
import { ARROW, RING } from "./palette";
import { FLY_SHOT, MIDDLE } from "./planeRide";

type Geo = THREE.BufferGeometry;

/** The hoop: half as thick as it is, and how many stripes go round it. */
export const HOOP = { thick: 0.25, many: 12, stripes: RING.stripes, checks: RING.checks, balloons: RING.balloons } as const;

/** So many straight pieces make one stripe of it. */
const SMOOTH = 3;

/** The balloons it hangs from: where each floats, over the ring's middle, and how big it is. */
const BALLOONS: readonly { x: number; y: number; r: number }[] = [
  { x: -1.35, y: 6.3, r: 0.72 },
  { x: 0.05, y: 7.1, r: 0.84 },
  { x: 1.4, y: 6.25, r: 0.7 },
];

/** A balloon with its knot, and the string that goes from it to the hoop. */
function balloon({ x, y, r }: (typeof BALLOONS)[number], colour: string): Geo[] {
  const high = r * 1.18;
  const across = x * 0.62;
  const foot: Vec3 = [across, Math.sqrt((RING_REACH + HOOP.thick) ** 2 - across ** 2), 0];
  return [
    part(at(ball(r, 1), { s: [1, 1.18, 1] }), colour, { p: [x, y, 0] }),
    part(cone(r * 0.24, r * 0.34, 5), colour, { p: [x, y - high - r * 0.06, 0] }),
    part(rod(foot, [x, y - high, 0], 0.035, 3), RING.string),
  ];
}

/** A ring as it hangs, its middle at the middle and flown through along +z; the one over the line is chequered. */
export function buildRing(line: boolean): Geo {
  const middle = RING_REACH + HOOP.thick;
  const hoop = torus(middle, HOOP.thick, HOOP.many * SMOOTH, 8);
  const [dark, light] = line ? HOOP.checks : HOOP.stripes;
  const striped = paintFaces(hoop, ({ x, y }) => {
    const stripe = Math.floor(((Math.atan2(y, x) + TAU) / TAU) * HOOP.many);
    const row = line && Math.hypot(x, y) > middle ? 1 : 0;
    return (stripe + row) % 2 === 0 ? dark : light;
  });
  tintOnly(striped, light);
  return merge([striped, ...BALLOONS.flatMap((each, i) => balloon(each, HOOP.balloons[i]))]);
}

/** Lets the colour a ring is drawn in change what is painted in one colour, and nothing else: its white can turn to gold. */
function tintOnly(geometry: THREE.BufferGeometry, hex: string): void {
  const { color, traits } = geometry.attributes;
  const { r, g, b } = new THREE.Color(hex);
  for (let i = 0; i < color.count; i++) {
    const is = Math.abs(color.getX(i) - r) + Math.abs(color.getY(i) - g) + Math.abs(color.getZ(i) - b) < 0.01;
    traits.setX(i, is ? 1 : 0);
  }
}

// ---------------------------------------------------------------------------
// How they hang
// ---------------------------------------------------------------------------

/** How a ring sways on its balloons: how far up and down, how quickly, and how far one is out of step with the next. */
const SWAY = { high: 0.12, every: 1.1, step: 1.7 } as const;

/** How much wider a ring is, `since` seconds after Milo flew through it: it springs open, and is itself again within a second. */
export function ringPop(since: number): number {
  if (since <= 0 || since > 1) return 0;
  return 0.18 * smoothstep(0, 0.16, since) * (1 - smoothstep(0.16, 0.85, since));
}

const spot = new THREE.Vector3();
const turned = new THREE.Quaternion();
const size = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Where a ring of a course hangs, and how: round where the middle of a plane goes through that has its wheels where the ring is. */
export function ringPlace(ring: RingSpec, which: number, now: number, pop: number, out: THREE.Matrix4, calm = false): THREE.Matrix4 {
  const sway = calm ? 0 : Math.sin(now * SWAY.every + which * SWAY.step) * SWAY.high;
  turned.setFromAxisAngle(UP, Math.atan2(ring.dirX, ring.dirZ));
  return out.compose(spot.set(ring.x, ring.y + MIDDLE + sway, ring.z), turned, size.setScalar(1 + pop));
}

// ---------------------------------------------------------------------------
// The light on the one that comes next
// ---------------------------------------------------------------------------

/** How much light there is on the ring after the next one: enough to see where it goes on. */
const AFTER = 0.35;

/** How far a ring of the course is lit up, from 0 to 1. */
export function ringLit(s: RingRaceState, which: number): number {
  if ((s.phase !== "race" && s.phase !== "ready") || !nextRing(s)) return 0;
  const { length } = RINGS[s.round - 1];
  if (which === s.next % length) return 1;
  return which === (s.next + 1) % length && nextRing({ ...s, next: s.next + 1 }) ? AFTER : 0;
}

/** Half as wide as the square the light round a ring is drawn on. */
export const HOOP_LIGHT = 6.4;
/** How far the light goes from the hoop, towards the middle and away from it, in metres. */
const SHINES = { inside: 0.95, outside: 1.35 } as const;

/** How much light there is at a point of that square: most on the hoop, and hardly any in the middle, where he has to see through. */
export function hoopLight(u: number, v: number): number {
  const from = Math.hypot(u, v) * HOOP_LIGHT - (RING_REACH + HOOP.thick);
  const soft = Math.exp(-((from / (from < 0 ? SHINES.inside : SHINES.outside)) ** 2));
  return soft * (1 - smoothstep(0.88, 0.99, Math.hypot(u, v)));
}

// ---------------------------------------------------------------------------
// The arrow
// ---------------------------------------------------------------------------

export const ARROW_COLOURS = ARROW;
/** Where the arrow begins and ends, along the way it points. */
export const ARROW_ENDS = { tail: -0.62, tip: 0.78 } as const;

/** How wide its rim is. */
const RIM = 0.085;

/** The arrow, lying flat and pointing along +z: the same above and below. */
export function buildArrow(): Geo {
  const outline = (out: number) => {
    const { tail, tip } = ARROW_ENDS;
    const rim = RIM - out;
    const [neck, half, head] = [0.02, 0.24, 0.7];
    const shape = new THREE.Shape();
    shape.moveTo(0, tip - rim * 1.55);
    shape.lineTo(-head + rim * 1.9, neck + rim * 0.6);
    shape.lineTo(-head + rim * 1.9, neck - 0.12 + rim);
    shape.lineTo(-half + rim, neck - 0.12 + rim);
    shape.lineTo(-half + rim, tail + rim);
    shape.lineTo(half - rim, tail + rim);
    shape.lineTo(half - rim, neck - 0.12 + rim);
    shape.lineTo(head - rim * 1.9, neck - 0.12 + rim);
    shape.lineTo(head - rim * 1.9, neck + rim * 0.6);
    shape.closePath();
    return shape;
  };
  // Drawn standing up, and laid down with its point ahead.
  const laid = (out: number, thick: number) => extrude(outline(out), thick, 0).rotateX(Math.PI / 2);
  return merge([paint(laid(0, 0.12), ARROW.face), paint(laid(RIM, 0.07), ARROW.rim)]);
}

/**
 * How the arrow stands to her: how far round her it floats, as whoever flies
 * behind her sees it (nothing is to her right, and a quarter of a turn over
 * her), and how far to the left of straight on and how far up it is drawn.
 */
export interface Pointer {
  around: number;
  turn: number;
  rise: number;
}
export const newPointer = (): Pointer => ({ around: Math.PI / 2, turn: 0, rise: 0 });

/**
 * What counts as far to the side, in radians, and as far up, in metres. The
 * arrow points no further round than `most`, or it would point at whoever
 * looks. It floats to that side of her, `over` or `beside` a little higher
 * than what it points to; and straight over her only as it goes from the one
 * side to the other, for there are Milo's ears, and what is said is written
 * over them on a small phone. With nothing to turn for it is to her right.
 */
const POINTS = { side: 0.6, up: 5, most: 1.85, over: 0.4, beside: 0.22, rightish: 0.25, quick: 2.2, steep: 0.8, soon: 5 } as const;
/**
 * An arrow that points away from whoever looks is seen from its end, and tells
 * nothing. So only a part of what it points straight on is drawn, and with
 * nothing to show to the side or up it is tipped up a little.
 */
const DRAWN = { ahead: 0.25, tipped: 0.17 } as const;

/** Turns the arrow towards a place by `dt` seconds, as the camera behind her looks along `heading`; straight to it when `snap` is set. */
export function pointTo(pointer: Pointer, plane: Pick<Plane, "x" | "y" | "z">, to: Point3, heading: number, dt: number, snap: boolean): Pointer {
  const left = clamp(angleDelta(heading, Math.atan2(to.x - plane.x, to.z - plane.z)), -POINTS.most, POINTS.most);
  const up = clamp((to.y - plane.y) / POINTS.up, -1, 1);
  const right = clamp(-left / POINTS.side, -1, 1);
  const beside = clamp((right + POINTS.rightish) * POINTS.quick, -1, 1);
  const around = Math.atan2((up + lerp(POINTS.over, POINTS.beside, Math.abs(beside)) * (1 - Math.abs(up))) * POINTS.steep, beside);
  const [aside, on] = [Math.sin(left), Math.cos(left) * DRAWN.ahead];
  const turn = Math.atan2(aside, on);
  const rise = Math.atan2(Math.sign(up) * Math.sqrt(Math.abs(up)) + DRAWN.tipped * (1 - Math.abs(up)) * (1 - Math.abs(right)), Math.hypot(aside, on));
  if (snap) return Object.assign(pointer, { around, turn, rise });
  pointer.around = dampAngle(pointer.around, around, POINTS.soon, dt);
  pointer.turn = expDamp(pointer.turn, turn, POINTS.soon, dt);
  pointer.rise = expDamp(pointer.rise, rise, POINTS.soon, dt);
  return pointer;
}

/** How far out from her middle the arrow floats, to the side and up and down, and how it comes and goes to beckon him. */
const FLOATS = { side: 2.5, up: 2, down: 1.6, beckon: 0.14, every: 4 } as const;
const ahead = new THREE.Vector3();
const face = new THREE.Vector3();
const across = new THREE.Vector3();

/** Where the arrow floats, its broad side to whoever flies behind her. */
export function ringArrow({ around, turn, rise }: Pointer, plane: Pick<Plane, "x" | "y" | "z">, heading: number, now: number, calm: boolean, out: THREE.Matrix4): THREE.Matrix4 {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  const far = calm ? 0 : Math.sin(now * FLOATS.every) * FLOATS.beckon;
  const right = Math.cos(around) * (FLOATS.side + far);
  const up = Math.sin(around) * ((around > 0 ? FLOATS.up : FLOATS.down) + far);
  spot.set(plane.x - cos * right, plane.y + MIDDLE + up, plane.z + sin * right);
  ahead.set(Math.sin(heading + turn) * Math.cos(rise), Math.sin(rise), Math.cos(heading + turn) * Math.cos(rise));
  // Towards the camera, but for as much of that as is along the arrow.
  face.set(plane.x - sin * FLY_SHOT.back, plane.y + FLY_SHOT.up, plane.z - cos * FLY_SHOT.back).sub(spot).normalize();
  face.addScaledVector(ahead, -face.dot(ahead)).normalize();
  across.crossVectors(face, ahead);
  return out.makeBasis(across, face, ahead).setPosition(spot);
}

/** Whether the arrow is there: while the way back is shown, to a ring or to the line, and while the rings are called and she has to turn or climb for the next. */
export const arrowUp = (s: RingRaceState): boolean => s.phase === "race" && (s.astray || raceGlow(s) !== null);

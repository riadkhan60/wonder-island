/**
 * What happens in Friendship Field. Milo is set down on a wide empty plain,
 * and everybody comes running, family by family, from all sides. From then on
 * they are with him wherever he goes (see fieldCrowd.ts), and answer him:
 * whoever he stands beside says who they are, whoever is tapped hops, and four
 * calls are for all of them at once. While he rests they doze off. And when
 * enough of the field is in flower the rest of it opens by itself, and the
 * camera goes up until the picture can be seen.
 *
 * Nothing here can go wrong, nothing has to be done, and there is no hurry.
 */
import { CAMERA, viewAngle } from "@/game/config/player";
import { angleDelta, clamp, lerp, smoothstep } from "@/game/core/math";
import { orbit } from "@/game/logic/cameraGlide";
import type { CameraRuntime, ShotRuntime } from "@/game/state/runtime";
import { WORLD_IDS, type Point2, type Point3, type WorldId } from "@/game/world/types";
import type { Call } from "./fieldCrowd";
import { FIELD, FIELD_START } from "./fieldPlaces";
import { FLIERS, WALKERS, type ShapeName } from "./formations";
import type { Hop } from "./party";

export const TOGETHER = {
  /** For so long he sees the empty field as he comes: at least, whatever is touched, and at the most. */
  arrives: { least: 1.6, most: 6.6 },
  /** The first family comes running so long after he has landed, and then one every so many seconds; and so long the last of them needs until they are with him. */
  first: 1.6,
  every: 0.42,
  reach: 5,
  /** Somebody says who they are once he has stood for so long; so long a name is left to be heard; and so long nobody says it again. */
  stands: 0.45,
  named: 1.3,
  again: 25,
  /** So long everybody cheers; a hug, a shape and a dance last so long; and he can go so far before they are over. */
  cheer: 2,
  hug: 3.4,
  shape: 9,
  dance: 13,
  leaves: 1.7,
  /** Two presses closer to each other than this are one. */
  press: 0.4,
  /** They doze off so long after the last touch. */
  naps: 22,
  /** So much of the field in flower is enough: the rest opens by itself, in a wave that goes so fast from him outwards. */
  enough: 0.7,
  wave: 34,
  /** So many notes there are in all of the field's flowers. */
  notes: 220,
  /** With so much of it in flower a child is told that flowers open wherever they run, and that it is going to be a picture; but not sooner than so long after everybody was there. */
  told: [0.04, 0.42],
  after: 5,
  /** So long the camera goes up; the field is looked at, at least and at the most; and so long it comes down. */
  rises: 3.4,
  looks: { least: 3, most: 8.5 },
  lands: 2.6,
  /** When they all have run so many metres with him, they are told to be his. */
  follows: 60,
} as const;

/** So many of his hops are remembered, for so long: until the last of them has run through the crowd. */
const HOPS = { most: 4, last: 5 } as const;
/** Slower than this, in metres a second, he stands. */
const STANDS = 0.4;

/** He comes; they are together; the camera goes up, looks at all of the field, and comes down again. */
export type FieldStage = "arrival" | "together" | "rises" | "looks" | "lands";

/** What the four buttons are for. */
export type CallName = "hooray" | "line" | "shape" | "hug";
const SHAPES_IN_TURN: readonly ShapeName[] = ["heart", "star", "smile", "dance"];

/** How the camera follows him just now. */
type View = Readonly<Pick<CameraRuntime, "yaw" | "pitch" | "distance">>;

export interface FieldState {
  now: number;
  /** When each family came running, or null as long as it has not. */
  came: Readonly<Record<WorldId, number | null>>;
  /** From when on the next one may; and when it was told that everybody is there. */
  next: number;
  told: number | null;
  stage: FieldStage;
  since: number;
  /** What he has called for, as long as it goes on, and where he stood then. */
  call: Call | null;
  called: Point2;
  /** When he last called hooray, or they cheered by themselves. */
  cheered: number;
  /** Which of the shapes comes next. */
  shape: number;
  hops: readonly Hop[];
  tapped: { who: string; at: number } | null;
  /** Whose name is on the plate and since when; and who said theirs last, and when. */
  near: string | null;
  named: number;
  said: { who: string; at: number } | null;
  /** For how long nobody has touched anything; since when they doze off; and when they were last woken. */
  idle: number;
  dozes: number | null;
  woke: number;
  /** Where he is, which way he faces, and for how long he has stood there. */
  at: Point3;
  faces: number;
  still: number;
  /** The how-manieth picture is growing here; and when and from where the rest of it opened by itself, or null as long as it has not. */
  picture: number;
  painted: (Point2 & { at: number }) | null;
  /** How many notes of its flowers have been rung, or null before it is known how many were open when he came; and how much he has been told about them. */
  rung: number | null;
  hint: 0 | 1 | 2;
  /** How the camera follows him, and did as it went up. */
  view: View;
  /** Whether it has been told that they all follow him, and how far they have run with him. */
  followed: boolean;
  ran: number;
}

export type FieldEvent =
  | { type: "comes"; world: WorldId }
  | { type: "all-here" }
  | { type: "hello"; who: string }
  /** He calls, and they do so: what, or for a shape which. */
  | { type: "calls"; call: "hooray" | "line" | "together" | "hug" | ShapeName }
  | { type: "dozes" }
  | { type: "wakes" }
  /** The how-manieth note of the flowers. */
  | { type: "blooms"; n: number }
  /** There is something to be told about them: that they open wherever anybody runs (1), and that it is going to be a picture (2). */
  | { type: "flowers"; n: 1 | 2 }
  /** They all have run with him. */
  | { type: "follows" }
  /** The camera goes up, and it comes down. */
  | { type: "up" }
  | { type: "down" }
  /** The rest of a picture opens by itself; it can be seen; and the next one begins with buds. */
  | { type: "paints"; n: number }
  | { type: "picture"; n: number }
  | { type: "buds"; n: number };

export interface FieldInput {
  milo: Point3 & { yaw: number };
  /** Somebody is steering him, or has just pressed something. */
  hands: boolean;
  /** He has just hopped. */
  hopped: boolean;
  /** He reads a card. */
  busy?: boolean;
  view: View;
  /** Whether a family's shapes are ready to be drawn. */
  ready: (world: WorldId) => boolean;
  /** Who is nearest to him, near enough to talk to. */
  near: string | null;
  /** How much of the field is in flower, from 0 to 1. */
  open: number;
}

/** The field a moment later, and what happened in it. */
export interface Step {
  state: FieldState;
  events: FieldEvent[];
}

const FAMILY_OF: ReadonlyMap<string, WorldId> = new Map([...WALKERS, ...FLIERS].map(({ who }) => [who.id, who.world]));

const flat = (a: Point2, b: Point2): number => Math.hypot(a.x - b.x, a.z - b.z);

/** The field as he comes to it: the how-manieth picture is growing there, and whether it is known already that they all follow him. */
export function newField(now: number, picture: number, followed: boolean): FieldState {
  return {
    now,
    came: Object.fromEntries(WORLD_IDS.map((world) => [world, null])) as FieldState["came"],
    next: now + TOGETHER.first,
    told: null,
    stage: "arrival",
    since: now,
    call: null,
    called: FIELD_START,
    cheered: -Infinity,
    shape: 0,
    hops: [],
    tapped: null,
    near: null,
    named: -Infinity,
    said: null,
    idle: 0,
    dozes: null,
    woke: -Infinity,
    at: FIELD_START,
    faces: FIELD_START.yaw,
    still: 0,
    picture,
    painted: null,
    rung: null,
    // Whoever has seen a picture open knows what the flowers are about.
    hint: picture > 0 ? 1 : 0,
    view: { yaw: FIELD_START.yaw, pitch: CAMERA.pitch, distance: CAMERA.distance },
    followed,
    ran: 0,
  };
}

/** Whether Milo goes where the child wants: always, but while the camera is so high up that nobody could see him. */
export const isFieldFree = ({ stage }: Pick<FieldState, "stage">): boolean => stage === "arrival" || stage === "together";

/** Whether every family has set out, and the last one has had time to reach him. */
export const isEverybodyThere = ({ came, now }: Pick<FieldState, "came" | "now">): boolean => WORLD_IDS.every((world) => now - (came[world] ?? Infinity) >= TOGETHER.reach);

/** How many of them are with him, all of a family at once as they come running. */
export const howManyFollow = ({ came }: Pick<FieldState, "came">): number => [...FAMILY_OF.values()].reduce((sum, world) => sum + (came[world] === null ? 0 : 1), 0);

const nothing = (state: FieldState): Step => ({ state, events: [] });

/** Everybody is awake again. */
function wake(field: FieldState, events: FieldEvent[]): void {
  field.idle = 0;
  if (field.dozes === null) return;
  Object.assign(field, { dozes: null, woke: field.now });
  events.push({ type: "wakes" });
}

/** He calls all of them at once. `yaw` is where the camera looks: a shape has its top there. */
export function callAll(before: FieldState, name: CallName, yaw: number): Step {
  const { now, call, cheered } = before;
  if (before.stage !== "together") return nothing(before);
  if (name === "hooray" ? now - cheered < TOGETHER.cheer : call !== null && (now - call.at < TOGETHER.press || (name === "hug" && call.kind === "hug"))) return nothing(before);
  const field = { ...before };
  const events: FieldEvent[] = [];
  wake(field, events);
  const calls = (next: Partial<Call> | null, told: Extract<FieldEvent, { type: "calls" }>["call"]): Step => {
    Object.assign(field, { call: next && { at: now, yaw, ...next }, called: { x: field.at.x, z: field.at.z } });
    events.push({ type: "calls", call: told });
    return { state: field, events };
  };
  switch (name) {
    case "hooray":
      field.cheered = now;
      events.push({ type: "calls", call: "hooray" });
      return { state: field, events };
    case "line":
      return call?.kind === "line" ? calls(null, "together") : calls({ kind: "line" }, "line");
    case "hug":
      return calls({ kind: "hug" }, "hug");
    case "shape": {
      const shape = SHAPES_IN_TURN[field.shape % SHAPES_IN_TURN.length];
      field.shape++;
      return calls({ kind: "shape", shape }, shape);
    }
  }
}

/** Somebody is tapped: they hop, and say who they are. */
export function tapOn(before: FieldState, who: string): Step {
  const { now, came, stage } = before;
  const family = FAMILY_OF.get(who);
  if (!isFieldFree({ stage }) || family === undefined || came[family] === null) return nothing(before);
  const field: FieldState = { ...before, tapped: { who, at: now }, near: who, named: now, said: { who, at: now } };
  const events: FieldEvent[] = [];
  wake(field, events);
  events.push({ type: "hello", who });
  return { state: field, events };
}

/** Up goes the camera, to see how far the field is in flower. */
export function lookFromAbove(before: FieldState): Step {
  if (before.stage !== "together") return nothing(before);
  const field = { ...before };
  const events: FieldEvent[] = [];
  wake(field, events);
  goUp(field, events);
  return { state: field, events };
}

function goUp(field: FieldState, events: FieldEvent[]): void {
  Object.assign(field, { stage: "rises", since: field.now, call: null, near: null });
  events.push({ type: "up" });
}

/** A picture is done, and the next one is to grow: there are buds everywhere again. */
export function sowAgain(before: FieldState): Step {
  if (before.stage !== "together" || before.painted === null) return nothing(before);
  const picture = before.picture + 1;
  const field: FieldState = { ...before, picture, painted: null, rung: 0, hint: 1 };
  const events: FieldEvent[] = [];
  wake(field, events);
  events.push({ type: "buds", n: picture });
  return { state: field, events };
}

/** Moves the field on to this moment. */
export function tickField(before: FieldState, now: number, { milo, hands, hopped, busy = false, view, ready, near, open }: FieldInput): Step {
  const events: FieldEvent[] = [];
  const field: FieldState = { ...before, now, at: { x: milo.x, y: milo.y, z: milo.z }, faces: milo.yaw };
  const passed = clamp(now - before.now, 0, 0.1);
  const free = isFieldFree(field);
  if (free) field.view = { yaw: view.yaw, pitch: view.pitch, distance: view.distance };
  // Where he has been put somewhere else he has not run there.
  const gone = flat(milo, before.at);
  const speed = passed > 0 && gone < 3 ? gone / passed : 0;
  if (passed > 0) field.still = speed < STANDS ? before.still + passed : 0;
  if (hopped && !busy) field.hops = [...field.hops.slice(1 - HOPS.most), { x: milo.x, z: milo.z, at: now }];
  if (field.hops.length > 0 && now - field.hops[0].at > HOPS.last) field.hops = field.hops.slice(1);
  field.idle = before.idle + passed;
  if (hands || hopped) wake(field, events);
  if (busy || field.call !== null || !free) field.idle = 0;

  // The next family, if there is one whose shapes are ready.
  if (now >= field.next) {
    const world = WORLD_IDS.find((one) => field.came[one] === null && ready(one));
    if (world) {
      field.came = { ...field.came, [world]: now };
      // In step with the clock, not with the pictures.
      field.next = Math.max(field.next + TOGETHER.every, now);
      events.push({ type: "comes", world });
    }
  }
  const there = isEverybodyThere(field);
  if (there && field.told === null) {
    field.told = now;
    events.push({ type: "all-here" });
  }
  if (there && !field.followed && free) {
    field.ran += gone < 3 ? gone : 0;
    if (field.ran >= TOGETHER.follows) {
      field.followed = true;
      events.push({ type: "follows" });
    }
  }

  const enter = (stage: FieldStage) => Object.assign(field, { stage, since: now, idle: 0 });
  const spent = now - field.since;
  switch (field.stage) {
    case "arrival":
      if (spent >= (hands ? TOGETHER.arrives.least : TOGETHER.arrives.most)) enter("together");
      break;
    case "together":
      answers(field, { busy, near, there }, events);
      if (open >= TOGETHER.enough && field.painted === null && !busy) {
        wake(field, events);
        Object.assign(field, { painted: { at: now, x: milo.x, z: milo.z }, cheered: now });
        events.push({ type: "paints", n: field.picture });
        goUp(field, events);
      }
      break;
    case "rises":
      if (spent < TOGETHER.rises) break;
      enter("looks");
      if (field.painted) {
        events.push({ type: "picture", n: field.picture });
        field.cheered = now;
      }
      break;
    case "looks":
      if (spent < (hands || hopped ? TOGETHER.looks.least : TOGETHER.looks.most)) break;
      enter("lands");
      events.push({ type: "down" });
      break;
    case "lands":
      if (spent >= TOGETHER.lands) enter("together");
      break;
  }

  // The flowers ring as they open; but not those that were open already, nor all at once.
  const rung = Math.floor(open * TOGETHER.notes + 1e-6);
  const knows = TOGETHER.told.filter((share) => open >= share).length as 0 | 1 | 2;
  if (field.rung === null) {
    field.rung = rung;
    if (knows > field.hint) field.hint = knows;
  } else if (field.painted === null) {
    if (rung > field.rung && isFieldFree(field)) events.push({ type: "blooms", n: rung });
    field.rung = rung;
    if (knows > field.hint && field.stage === "together" && field.call === null && field.told !== null && now - field.told >= TOGETHER.after) {
      field.hint = knows;
      events.push({ type: "flowers", n: knows as 1 | 2 });
    }
  }
  return { state: field, events };
}

/** How they answer him while they are together: how a call ends, who says who they are, and when they doze off. */
function answers(field: FieldState, { busy, near, there }: { busy: boolean; near: string | null; there: boolean }, events: FieldEvent[]): void {
  const { now, call } = field;
  if (call && call.kind !== "line") {
    const lasts = call.kind === "hug" ? TOGETHER.hug : call.shape === "dance" ? TOGETHER.dance : TOGETHER.shape;
    if (now - call.at >= lasts || flat(field.at, field.called) > TOGETHER.leaves) field.call = null;
  }
  if (field.dozes === null && there && field.call === null && field.idle >= TOGETHER.naps) {
    Object.assign(field, { dozes: now, near: null });
    events.push({ type: "dozes" });
  }
  const heard = now - field.named >= TOGETHER.named;
  if (busy || field.dozes !== null || !heard) return;
  if (field.still < TOGETHER.stands || near === null) {
    // Off he goes, or they do: the plate goes with them.
    field.near = null;
    return;
  }
  if (near === field.near) return;
  Object.assign(field, { near, named: now });
  if (field.said?.who === near && now - field.said.at < TOGETHER.again) return;
  field.said = { who: near, at: now };
  events.push({ type: "hello", who: near });
}

// ---------------------------------------------------------------------------
// The camera
// ---------------------------------------------------------------------------

/** A place to look at, from which side, how far down and from how far away. */
interface Look extends Point3 {
  yaw: number;
  down: number;
  far: number;
}

/** As he comes: from so high, and so far away on a wide screen and on an upright one; and from when on it comes down to him. */
const ARRIVAL = { down: 0.92, wide: 50, upright: 66, from: 0.3 } as const;
/**
 * A shape is seen from almost straight above, from so far away that so much of
 * the ground is in the picture. On a wide screen it stands a little above the
 * middle, for the buttons are below it; on an upright one there is room enough.
 */
const OVER_A_SHAPE = { down: 1.18, up: 0.8, wide: { half: 17.2, back: 2 }, upright: { half: 15, back: 0.6 } } as const;
/** All of the field, with a little of its shore to every side. */
const OVER_ALL = { down: 1.46, ground: 2, half: 86 } as const;

/** From how far away so many metres to either side of the middle are in the picture, up and down and across. */
function farEnough(half: number, aspect: number): number {
  return half / (Math.tan((viewAngle(aspect) * Math.PI) / 360) * Math.min(1, aspect));
}

/** Behind him, as the camera follows him. */
function behindHim({ at, view: { pitch, distance } }: FieldState, yaw: number, aspect: number): Look {
  return { x: at.x, y: at.y + CAMERA.targetHeight, z: at.z, yaw, down: pitch, far: distance * (aspect < 1 ? CAMERA.portraitDistance / CAMERA.distance : 1) };
}

/** From one way of looking to another, `t` from 0 to 1. Far away it goes faster than near by, so that it looks even; and it turns the short way round. */
function between(a: Look, b: Look, t: number): Look {
  const far = a.far * (b.far / a.far) ** t;
  const moved = Math.abs(b.far - a.far) < 1 ? t : (far - a.far) / (b.far - a.far);
  return {
    x: lerp(a.x, b.x, moved),
    y: lerp(a.y, b.y, moved),
    z: lerp(a.z, b.z, moved),
    yaw: a.yaw + angleDelta(a.yaw, b.yaw) * t,
    down: lerp(a.down, b.down, t),
    far,
  };
}

const shot: ShotRuntime = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0 };

/** From where to look while it is not simply behind Milo, or null. With less motion (`calm`) the camera does not travel: it is there. */
export function fieldShot(field: FieldState, aspect: number, calm = false): Readonly<ShotRuntime> | null {
  const { stage, call, called, at } = field;
  const spent = field.now - field.since;
  const show = (look: Look, leaves: number) => Object.assign(orbit(look, look.yaw, look.down, look.far, shot), { leaves });
  const above = (): Look => ({ x: 0, y: OVER_ALL.ground, z: 0, yaw: Math.PI, down: OVER_ALL.down, far: farEnough(OVER_ALL.half, aspect) });
  switch (stage) {
    case "arrival": {
      const first: Look = { ...FIELD_START, y: FIELD_START.y + 1, yaw: FIELD_START.yaw, down: ARRIVAL.down, far: aspect < 1 ? ARRIVAL.upright : ARRIVAL.wide };
      const t = calm ? 0 : smoothstep(ARRIVAL.from * TOGETHER.arrives.most, TOGETHER.arrives.most, spent);
      return show(between(first, behindHim(field, field.view.yaw, aspect), t), field.view.yaw);
    }
    case "together": {
      if (call?.kind !== "shape") return null;
      const { half, back } = aspect < 1 ? OVER_A_SHAPE.upright : OVER_A_SHAPE.wide;
      const [x, z] = [called.x - back * Math.sin(call.yaw), called.z - back * Math.cos(call.yaw)];
      return show({ x, y: at.y + OVER_A_SHAPE.up, z, yaw: call.yaw, down: OVER_A_SHAPE.down, far: farEnough(half, aspect) }, call.yaw);
    }
    case "rises":
      return show(between(behindHim(field, field.view.yaw, aspect), above(), calm ? 1 : smoothstep(0, TOGETHER.rises, spent)), field.faces);
    case "looks":
      return show(above(), field.faces);
    case "lands":
      // The camera goes on behind him.
      return show(between(above(), behindHim(field, field.faces, aspect), calm ? 1 : smoothstep(0, TOGETHER.lands, spent)), field.faces);
  }
}

/** How far from where he stood the flowers have opened by themselves, once a picture is done, in metres; 0 before that. */
export const openedTo = ({ painted, now }: Pick<FieldState, "painted" | "now">): number => (painted ? Math.min(2 * FIELD.flowers + 10, (now - painted.at) * TOGETHER.wave) : 0);

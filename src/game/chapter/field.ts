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
import type { CameraRuntime, Room, ShotRuntime } from "@/game/state/runtime";
import { WORLD_IDS, type Point2, type Point3, type WorldId } from "@/game/world/types";
import { middleOf, type Call } from "./fieldCrowd";
import { fieldHeight } from "./fieldGround";
import { FIELD, FIELD_START } from "./fieldPlaces";
import { FLIERS, WALKERS, shapePlaces, type ShapeName } from "./formations";
import type { Hop } from "./party";

export const TOGETHER = {
  /** He sees them come running until so many families are with him, or so long at the most; then the camera takes so long to where it follows him from. Whoever touches anything has it there after the least of all. */
  arrives: { least: 1.6, families: 3, waits: 9, most: 11.4, rises: 2.4 },
  /** The first family comes running so long after he has landed, and then one every so many seconds; and so long the last of them needs until they are with him. */
  first: 1.6,
  every: 0.42,
  reach: 5,
  /** Somebody says who they are once he has stood for so long; so long a name is left to be heard, and a name that was tapped for to be read as well; and so long nobody says it again. */
  stands: 0.45,
  named: 1.3,
  tapped: 2.4,
  again: 25,
  /** So long everybody cheers; a hug, a shape and a dance last so long; and he can go so far before they are over. */
  cheer: 2,
  hug: 3.4,
  shape: 9,
  dance: 13,
  leaves: 1.7,
  /** Two presses closer to each other than this are one. */
  press: 0.4,
  /** He has come to a stand after so long; and when he is still on his way so long after he has called for a hug or a shape, he is told to stop for it. */
  stops: 0.12,
  onTheWay: 0.6,
  /** They doze off so long after the last touch. */
  naps: 22,
  /** So much of the field in flower is enough, which takes a child a minute or two of running: the rest opens by itself, in a wave that goes so fast from him outwards. */
  enough: 0.45,
  wave: 34,
  /** So many notes there are in all of the field's flowers. */
  notes: 330,
  /** With so much of it in flower a child is told that flowers open wherever they run, and that it is going to be a picture; but not sooner than so long after everybody was there. */
  told: [0.04, 0.32],
  after: 5,
  /** So long after the first family has set out nothing waits any longer for those that have not come yet. */
  waits: 20,
  /** So long the camera goes up; the field is looked at, at least and at the most; and so long it comes down. */
  rises: 3.4,
  looks: { least: 3, most: 8.5 },
  lands: 2.6,
  /** When they all have run so many metres with him, they are told to be his; but as long as one family after another still comes, and none has been so long in coming, that waits until everybody is there. */
  follows: 60,
  late: 12,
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
/** Which of them they make the next time he calls for one. */
export const nextShape = ({ shape }: Pick<FieldState, "shape">): ShapeName => SHAPES_IN_TURN[shape % SHAPES_IN_TURN.length];

/** How the camera follows him just now. */
type View = Readonly<Pick<CameraRuntime, "yaw" | "pitch" | "distance">>;

export interface FieldState {
  now: number;
  /** When each family came running, or null as long as it has not. */
  came: Readonly<Record<WorldId, number | null>>;
  /** From when on the next one may; whether it has been told that everybody is there; and when that was told, or something of the flowers. */
  next: number;
  complete: boolean;
  told: number;
  stage: FieldStage;
  since: number;
  /** Since when the first families are with him, as he comes: from then on the camera goes up. */
  met: number | null;
  /** What he has called for, as long as it goes on, and where he stood then. */
  call: Call | null;
  called: Point2;
  /** What he has called for on his way somewhere: they can only do it where he stands, and begin as soon as he does. And whether he has been told so. */
  waits: { call: "shape" | "hug"; at: number; told: boolean } | null;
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
  /** Whether anything was held down a moment ago, and whether he has touched something since the field is looked at from above: he has seen enough of it. */
  held: boolean;
  seen: boolean;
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
  /** What it shows while they stand in a shape, and shows still as it goes up from there. */
  over: Gliding | null;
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
  /** They would like to, but he is still on his way. */
  | { type: "waits"; call: "hug" | ShapeName }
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
  /** Somebody has just tapped on the picture. */
  touched?: boolean;
  /** He reads a card. */
  busy?: boolean;
  /** Less motion is wanted: the camera does not travel, but is there at once. */
  calm?: boolean;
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
    complete: false,
    told: -Infinity,
    stage: "arrival",
    since: now,
    met: null,
    call: null,
    called: FIELD_START,
    waits: null,
    cheered: -Infinity,
    shape: 0,
    hops: [],
    tapped: null,
    near: null,
    named: -Infinity,
    said: null,
    held: false,
    seen: false,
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
    over: null,
    followed,
    ran: 0,
  };
}

/** Whether Milo goes where the child wants: always, but while the camera is so high up that nobody could see him. */
export const isFieldFree = ({ stage }: Pick<FieldState, "stage">): boolean => stage === "arrival" || stage === "together";

/** Whether every family has set out, and the last one has had time to reach him. */
export const isEverybodyThere = ({ came, now }: Pick<FieldState, "came" | "now">): boolean => WORLD_IDS.every((world) => now - (came[world] ?? Infinity) >= TOGETHER.reach);

/** Whether what is meant for all of them may begin: everybody is there, or whoever is has waited long enough for the others. */
function isTime(field: FieldState): boolean {
  return isEverybodyThere(field) || WORLD_IDS.some((world) => field.now - (field.came[world] ?? Infinity) >= TOGETHER.waits);
}

/** How many families have had time to reach him. */
const howManyMet = ({ came, now }: Pick<FieldState, "came" | "now">): number => WORLD_IDS.reduce((sum, world) => sum + (now - (came[world] ?? Infinity) >= TOGETHER.reach ? 1 : 0), 0);

/** Whether nobody else is to be waited for: everybody is there and that has been said, or the last who came did so long ago. */
const isNobodyMissed = ({ came, now, complete }: FieldState): boolean => complete || (WORLD_IDS.some((world) => came[world] === null) && WORLD_IDS.every((world) => now - (came[world] ?? -Infinity) >= TOGETHER.late));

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
  const { now, call, cheered, waits } = before;
  if (before.stage !== "together") return nothing(before);
  if (name === "hooray" ? now - cheered < TOGETHER.cheer : call !== null && (now - call.at < TOGETHER.press || (name === "hug" && call.kind === "hug"))) return nothing(before);
  const field = { ...before };
  const events: FieldEvent[] = [];
  wake(field, events);
  if (name === "hooray") {
    field.cheered = now;
    events.push({ type: "calls", call: "hooray" });
  } else if (name === "line" || field.still >= TOGETHER.stops) begin(field, name, yaw, events);
  else if (waits?.call !== name) field.waits = { call: name, at: now, told: false };
  return { state: field, events };
}

/** They do what he has called for, here where he is. */
function begin(field: FieldState, name: Exclude<CallName, "hooray">, yaw: number, events: FieldEvent[]): void {
  const { now, at, call } = field;
  const calls = (next: Partial<Call> | null, told: Extract<FieldEvent, { type: "calls" }>["call"]) => {
    Object.assign(field, { call: next && { at: now, yaw, ...next }, called: { x: at.x, z: at.z }, waits: null });
    events.push({ type: "calls", call: told });
  };
  switch (name) {
    case "line":
      return call?.kind === "line" ? calls(null, "together") : calls({ kind: "line" }, "line");
    case "hug":
      return calls({ kind: "hug" }, "hug");
    case "shape": {
      const shape = nextShape(field);
      const middle = middleOf(shape, at);
      field.shape++;
      field.over = glideTo(frameOf(shape, middle, at, yaw), call?.kind === "shape" ? field.over : null, now);
      return calls({ kind: "shape", shape, middle }, shape);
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
  const { now, call, over } = field;
  // What they do round him is over; a line is worth seeing from up there.
  Object.assign(field, { stage: "rises", since: now, call: call?.kind === "line" ? call : null, waits: null, near: null, over: call?.kind === "shape" ? over : null });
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
export function tickField(before: FieldState, now: number, { milo, hands, hopped, touched = false, busy = false, calm = false, view, ready, near, open }: FieldInput): Step {
  const events: FieldEvent[] = [];
  const field: FieldState = { ...before, now, at: { x: milo.x, y: milo.y, z: milo.z }, faces: milo.yaw, held: hands };
  const passed = clamp(now - before.now, 0, 0.1);
  const free = isFieldFree(field);
  if (free) field.view = { yaw: view.yaw, pitch: view.pitch, distance: view.distance };
  const gone = flat(milo, before.at);
  if (passed > 0) field.still = gone / passed < STANDS ? before.still + passed : 0;
  if (hopped) field.hops = [...field.hops.slice(1 - HOPS.most), { x: milo.x, z: milo.z, at: now }];
  if (field.hops.length > 0 && now - field.hops[0].at > HOPS.last) field.hops = field.hops.slice(1);
  field.idle = before.idle + passed;
  if (hands || hopped || touched) wake(field, events);
  if (busy || field.call !== null || !free) field.idle = 0;

  // The next family, if there is one whose shapes are ready.
  if (now >= field.next) {
    const world = WORLD_IDS.find((one) => field.came[one] === null && ready(one));
    if (world) {
      field.came = { ...field.came, [world]: now };
      // In step with the clock, not with the pictures.
      field.next = Math.max(field.next + TOGETHER.every, now);
      events.push({ type: "comes", world });
      // Whoever hears them coming does not doze off, and wakes up.
      wake(field, events);
    }
  }
  const there = isTime(field);
  // One thing after the other is told.
  const quiet = now - field.told >= TOGETHER.after;
  if (!field.complete && quiet && isEverybodyThere(field)) {
    Object.assign(field, { complete: true, told: now });
    events.push({ type: "all-here" });
  }
  if (there && !field.followed && free) {
    field.ran += gone;
    // It comes with a card, which would hide whatever is to be seen just then.
    if (field.ran >= TOGETHER.follows && quiet && field.told !== now && field.call === null && isNobodyMissed(field)) {
      field.followed = true;
      events.push({ type: "follows" });
    }
  }

  const enter = (stage: FieldStage) => Object.assign(field, { stage, since: now, idle: 0, seen: false });
  const spent = now - field.since;
  switch (field.stage) {
    case "arrival":
      if (field.met === null && (howManyMet(field) >= TOGETHER.arrives.families || spent >= TOGETHER.arrives.waits)) field.met = now;
      if (hands ? spent >= TOGETHER.arrives.least : field.met !== null && now - field.met >= TOGETHER.arrives.rises) enter("together");
      break;
    case "together":
      answers(field, { busy, near, there }, events);
      if (open >= TOGETHER.enough && field.painted === null && !busy) {
        wake(field, events);
        Object.assign(field, { painted: { at: now, x: milo.x, z: milo.z }, cheered: now });
        // For this they all leave off whatever they are doing.
        if (field.call?.kind === "line") field.call = null;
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
      // A tap is over in a moment, but it counts; what he holds down still from before does so only as long as he does.
      if (touched || (hands && !before.held)) field.seen = true;
      if (spent < (hands || field.seen ? TOGETHER.looks.least : TOGETHER.looks.most)) break;
      enter("lands");
      events.push({ type: "down" });
      break;
    case "lands":
      if (calm || spent >= TOGETHER.lands) enter("together");
      break;
  }

  // The flowers ring as they open; but not those that were open already, nor all at once, nor while one family after another is heard to come.
  const rung = Math.floor(open * TOGETHER.notes + 1e-6);
  const knows = TOGETHER.told.filter((share) => open >= share).length as 0 | 1 | 2;
  if (field.rung === null) {
    field.rung = rung;
    if (knows > field.hint) field.hint = knows;
  } else if (field.painted === null) {
    if (rung > field.rung && there && field.stage === "together") events.push({ type: "blooms", n: rung });
    field.rung = rung;
    // Once most of them are there, and however fast the flowers open.
    if (knows > field.hint && there && quiet && field.told !== now && field.stage === "together" && field.call === null) {
      field.hint = (field.hint + 1) as 1 | 2;
      field.told = now;
      events.push({ type: "flowers", n: field.hint });
    }
  }
  return { state: field, events };
}

/** How they answer him while they are together: how a call begins once he stands and how it ends, who says who they are, and when they doze off. */
function answers(field: FieldState, { busy, near, there }: { busy: boolean; near: string | null; there: boolean }, events: FieldEvent[]): void {
  const { now, call, waits } = field;
  if (call && call.kind !== "line") {
    const lasts = call.kind === "hug" ? TOGETHER.hug : call.shape === "dance" ? TOGETHER.dance : TOGETHER.shape;
    if (now - call.at >= lasts || flat(field.at, field.called) > TOGETHER.leaves) field.call = null;
  }
  if (waits && !busy) {
    if (field.still >= TOGETHER.stops) begin(field, waits.call, field.view.yaw, events);
    else if (!waits.told && now - waits.at >= TOGETHER.onTheWay) {
      field.waits = { ...waits, told: true };
      events.push({ type: "waits", call: waits.call === "hug" ? "hug" : nextShape(field) });
    }
  }
  if (field.dozes === null && there && field.call === null && field.idle >= TOGETHER.naps) {
    Object.assign(field, { dozes: now, near: null });
    events.push({ type: "dozes" });
  }
  const heard = now - field.named >= (field.tapped?.at === field.named ? TOGETHER.tapped : TOGETHER.named);
  if (busy || field.dozes !== null || !heard) return;
  if (field.still < TOGETHER.stands || near === null || field.call?.kind === "shape") {
    // Off he goes, or they do: the plate goes with them. A shape is to be looked at, and nobody says anything then who has not been asked.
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

/** As he comes: from low behind him, looking so high above the ground there, to where the first families come running from. */
const ARRIVAL = { down: 0.16, up: 2.6, wide: 12, upright: 13 } as const;
/** A shape is seen from almost straight above; the camera looks at a point so high above the ground, `stands` is for the width of whoever stands at its rim, and so tall are those in its upper row. */
const OVER_A_SHAPE = { down: 1.18, up: 1, stands: 0.8, tall: 2.5 } as const;
/** The room for a shape on the screen as long as nobody has measured it. */
const SOME_ROOM: Readonly<Room> = { left: 0.22, right: 0.78, top: 0.12, bottom: 0.84 };
/** From one shape to the next the camera glides for so long, in seconds, and for longer when it has to turn: so many seconds for a radian. */
const GLIDES = { least: 1.1, turns: 0.62 } as const;
/** All of the field with its shore, just fitting into the picture. */
const OVER_ALL = { down: 1.46, ground: 2, half: 97.5 } as const;

/** What a shape takes of the ground: where the middle of that is and how high up the ground there, which way it is seen, and how far it reaches from there across and up and down. */
interface Frame extends Point3 {
  yaw: number;
  across: number;
  deep: number;
}
const OF_A_FRAME = ["x", "y", "z", "yaw", "across", "deep"] as const;

/** On the way from what is seen of one shape to what is seen of the next: how fast it went as it began, and so on. */
interface Gliding {
  from: Frame;
  speed: Frame;
  to: Frame;
  at: number;
  takes: number;
}

/** What a shape takes that is made there: all of it, and Milo, who stands beside it where the grass is too narrow for it to be all round him. */
function frameOf(shape: ShapeName, middle: Point2, milo: Point2, yaw: number): Frame {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const [dx, dz] = [milo.x - middle.x, milo.z - middle.z];
  const his = { x: dz * sin - dx * cos, z: -dx * sin - dz * cos };
  let [left, top, right, bottom] = [his.x, his.z, his.x, his.z];
  for (const place of shapePlaces(shape)) {
    [left, right] = [Math.min(left, place.x), Math.max(right, place.x)];
    [top, bottom] = [Math.min(top, place.z), Math.max(bottom, place.z)];
  }
  const [x, z] = [(left + right) / 2, (top + bottom) / 2];
  const { stands } = OVER_A_SHAPE;
  // By the sea he may stand lower down than all the others.
  const y = fieldHeight(middle.x, middle.z);
  return { x: middle.x - x * cos - z * sin, y, z: middle.z + x * sin - z * cos, yaw, across: (right - left) / 2 + stands, deep: (bottom - top) / 2 + stands };
}

/** What is seen on the way, and how fast it changes: it sets out as fast as it was going already, and comes to rest. */
function onTheWay({ from, speed, to, at, takes }: Gliding, now: number): { frame: Frame; speed: Frame } {
  const t = clamp((now - at) / takes, 0, 1);
  if (t === 1) return { frame: to, speed: { x: 0, y: 0, z: 0, yaw: 0, across: 0, deep: 0 } };
  const [frame, going] = [{ ...from }, { ...speed }];
  for (const part of OF_A_FRAME) {
    const way = to[part] - from[part];
    frame[part] += way * t * t * (3 - 2 * t) + speed[part] * takes * t * (1 - t) * (1 - t);
    going[part] = (way * 6 * t * (1 - t)) / takes + speed[part] * (1 - t) * (1 - 3 * t);
  }
  return { frame, speed: going };
}

/** The camera sets out for what a shape takes: from what is seen of the one before, or it is there already. */
function glideTo(to: Frame, before: Gliding | null, now: number): Gliding {
  if (!before) return { from: to, speed: to, to, at: -Infinity, takes: 1 };
  const { frame: from, speed } = onTheWay(before, now);
  const turn = angleDelta(from.yaw, to.yaw);
  return { from, speed, to: { ...to, yaw: from.yaw + turn }, at: now, takes: Math.max(GLIDES.least, Math.abs(turn) * GLIDES.turns) };
}

/** From how far away so many metres to either side of the middle are in the picture, up and down and across. */
function farEnough(half: number, aspect: number): number {
  return half / (Math.tan((viewAngle(aspect) * Math.PI) / 360) * Math.min(1, aspect));
}

/**
 * Over a shape: as near as the room for it on the screen lets the camera be,
 * and so that it is in the middle of that room. The buttons take another part
 * of every screen, so the camera looks past the middle of the shape.
 */
function overAShape({ x, y, z, yaw, across, deep }: Frame, aspect: number, room: Readonly<Room>): Look {
  const { down, up } = OVER_A_SHAPE;
  const tall = Math.tan((viewAngle(aspect) * Math.PI) / 360);
  // For every metre that the camera is away from what it looks at, the ground is seen so far on, at the top of the room, and so far back, at its foot.
  const ground = (edge: number) => {
    const steep = (1 - 2 * edge) * tall;
    return steep / (Math.sin(down) - steep * Math.cos(down));
  };
  const [head, foot] = [ground(room.top), ground(room.bottom)];
  // Whoever stands in the upper row reaches further up on the screen than the ground at their feet: as far as the ground so far behind them.
  const heads = Math.max(0, (OVER_A_SHAPE.tall - up) / Math.tan(down - Math.atan((1 - 2 * room.top) * tall)) - OVER_A_SHAPE.stands);
  const middle = (head + foot) / 2;
  // And so far to either side of the middle of the picture, as far on as the middle of the room.
  const wide = tall * aspect * (1 + middle * Math.cos(down));
  const far = Math.max((2 * deep + heads) / (head - foot), across / ((room.right - room.left) * wide));
  const on = middle - heads / 2 / far;
  const aside = (room.left + room.right - 1) * wide;
  const [sin, cos] = [far * Math.sin(yaw), far * Math.cos(yaw)];
  return { x: x - on * sin + aside * cos, y: y + up, z: z - on * cos - aside * sin, yaw, down, far };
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
export function fieldShot(field: FieldState, aspect: number, calm = false, room: Readonly<Room> = SOME_ROOM): Readonly<ShotRuntime> | null {
  const { stage, call, over } = field;
  const spent = field.now - field.since;
  const show = (look: Look, leaves: number) => Object.assign(orbit(look, look.yaw, look.down, look.far, shot), { leaves });
  const above = (): Look => ({ x: 0, y: OVER_ALL.ground, z: 0, yaw: Math.PI, down: OVER_ALL.down, far: farEnough(OVER_ALL.half, aspect) });
  switch (stage) {
    case "arrival": {
      const first: Look = { ...FIELD_START, y: FIELD_START.y + ARRIVAL.up, yaw: FIELD_START.yaw, down: ARRIVAL.down, far: aspect < 1 ? ARRIVAL.upright : ARRIVAL.wide };
      const t = calm || field.met === null ? 0 : smoothstep(0, TOGETHER.arrives.rises, field.now - field.met);
      return show(between(first, behindHim(field, field.view.yaw, aspect), t), field.view.yaw);
    }
    case "together": {
      if (call?.kind !== "shape" || !over) return null;
      return show(overAShape(calm ? over.to : onTheWay(over, field.now).frame, aspect, room), call.yaw);
    }
    case "rises": {
      const from = over ? overAShape(onTheWay(over, field.now).frame, aspect, room) : behindHim(field, field.view.yaw, aspect);
      return show(between(from, above(), calm ? 1 : smoothstep(0, TOGETHER.rises, spent)), field.faces);
    }
    case "looks":
      return show(above(), field.faces);
    case "lands":
      // The camera goes on behind him.
      return show(between(above(), behindHim(field, field.faces, aspect), calm ? 1 : smoothstep(0, TOGETHER.lands, spent)), field.faces);
  }
}

/** How far from where he stood the flowers have opened by themselves, once a picture is done, in metres; 0 before that. */
export const openedTo = ({ painted, now }: Pick<FieldState, "painted" | "now">): number => (painted ? Math.min(2 * FIELD.flowers + 10, (now - painted.at) * TOGETHER.wave) : 0);

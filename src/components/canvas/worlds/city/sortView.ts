/**
 * Pascal's machine as it is to be seen, worked out afresh each frame from the
 * state of the Sorting Machine alone: the things on the belt, on their way
 * and in the two boxes; the bars of the belt, which move along with them; the
 * rule on the sign; the lever; and the machine's eyes, which look at whatever
 * it is about. Between games it stands there half way through a load, and
 * looks at whoever comes by. Nothing here draws: it says what there is and
 * where, things for one batch and light for another (see `pieceKit.ts`).
 */
import * as THREE from "three";
import { expDamp } from "@/game/core/math";
import { fits, SORT_FEATURES, SORTING, sortHint, startSorting, thingsNow, type SortBoard, type SortCoat, type SortFeature, type SortRule, type SortSeen, type SortShape, type SortState, type SortThing } from "@/game/logic/sortMachine";
import { SORT_BELT } from "@/game/world/city/sites";
import type { Point3 } from "@/game/world/types";
import type { LightPiece } from "./lights";
import { SORT_PAINT } from "./palette";
import type { PieceKind, Put } from "./pieceKit";
import { LOOKS, SORTER, sorterSpot, thingSpot, TOY_SIZE } from "./play";
import { BOW_AT, BOW_WIDE, buildAskSign, buildCoat, buildFeature, buildNotSign, buildPlusSign, buildPupil, buildSlat, buildSortLever, buildToy, buildToyBow, SIGN_OFF } from "./sortPieces";

const SHAPES: readonly SortShape[] = ["round", "square", "pointed"];
const COATS: readonly Exclude<SortCoat, "plain">[] = ["striped", "spotted"];
type ToyPiece = `toy:${SortShape}`;
type CoatPiece = `coat:${SortShape}:${Exclude<SortCoat, "plain">}`;
type SignPiece = `sign:${SortFeature}`;

/** The things of two turns are there at once for a moment, the old ones going and the new ones coming. */
const MOST = 2 * Math.max(...SORTING.things.flat());
const TOYS = Object.fromEntries(SHAPES.map((shape) => [`toy:${shape}`, { build: () => buildToy(shape), most: MOST, tinted: true }])) as Record<ToyPiece, PieceKind>;
const COATED = Object.fromEntries(SHAPES.flatMap((shape) => COATS.map((coat) => [`coat:${shape}:${coat}`, { build: () => buildCoat(shape, coat), most: MOST }]))) as Record<CoatPiece, PieceKind>;
const SIGNS = Object.fromEntries(SORT_FEATURES.map((feature) => [`sign:${feature}`, { build: () => buildFeature(feature), most: 1 }])) as Record<SignPiece, PieceKind>;

/** Every piece of the machine, and the most there are of it at once. */
export const SORT_PIECES = {
  ...TOYS,
  ...COATED,
  toyBow: { build: buildToyBow, most: MOST },
  slat: { build: buildSlat, most: 12 },
  pupil: { build: buildPupil, most: 2 },
  sortLever: { build: buildSortLever, most: 1 },
  ...SIGNS,
  signNot: { build: buildNotSign, most: 1 },
  signPlus: { build: buildPlusSign, most: 1 },
  signAsk: { build: buildAskSign, most: 1 },
} as const satisfies Record<string, PieceKind>;
export type SortPiece = keyof typeof SORT_PIECES;

/** What the drawing keeps from one frame to the next. */
export interface SortView {
  /** The load it saw last, the state that went with it, and for how many seconds it has been there. */
  board: SortBoard | null;
  last: SortState | null;
  since: number;
  /** The load before that, while it is on its way out. */
  old: SortState | null;
  /** The thing that shows why a card is not the rule, and for how long it has been doing that. */
  shown: { thing: number; since: number } | null;
  /** What on the sign was being talked of after a thing was sent to the other box, and for how long. */
  told: { parts: readonly SortFeature[]; since: number } | null;
  /** For how long everything has been glad, how the lever leans, and where the eyes look. */
  glad: number;
  lever: number | null;
  eyes: { over: number; up: number } | null;
}
export const newSortView = (): SortView => ({ board: null, last: null, since: Infinity, old: null, shown: null, told: null, glad: 0, lever: null, eyes: null });

const thing = (shape: SortShape, coat: SortCoat, size: SortThing["size"], colour: number, bow = false): SortThing => ({ shape, coat, size, bow, colour });
/** The load that stands there while nobody plays: the round ones to the left. */
const DEMO: SortState = {
  ...startSorting(1, 1, 0),
  board: {
    rule: [{ is: "round", not: false }],
    things: [
      thing("round", "striped", "big", 0), thing("square", "spotted", "big", 2), thing("round", "plain", "small", 1, true), thing("pointed", "plain", "big", 4, true), thing("square", "plain", "small", 3),
      thing("round", "spotted", "big", 1), thing("pointed", "striped", "small", 0), thing("square", "striped", "big", 4), thing("round", "plain", "big", 2),
    ],
    cards: [],
    right: 0,
  },
  at: 5,
};

/** Seconds: a new load rides in, and an old one goes; a thing shows itself, and pictures on the sign do; and how high things hop for that, and for joy. */
const RIDES = 0.7;
const GOES = 0.4;
const SHOWS = 2.7;
const TELLS = 1.6;
const HOPS = { shown: 0.3, glad: 0.14 } as const;
/** How far along the belt things and its bars are to be seen, and how far apart those are. */
const BELT_END = SORT_BELT.from - SORT_BELT.gate;
const BARS = { from: 0.44, to: BELT_END + 0.4, apart: SORTER.belt.apart / 2 } as const;
/** How wide the pictures on the sign are: one alone, two of them and how far out they stand, the plus between them, and what crosses one out. */
const PICTURES = { one: 0.92, two: 0.66, out: 0.5, plus: 0.26, ask: 0.9, no: 1.08 } as const;
/** How far a pupil goes from the middle of its eye, and how readily. */
const EYES = { far: 0.055, eager: 1.3 } as const;
const TINTS = SORT_PAINT.toys.map((colour) => new THREE.Color(colour));
const LIGHT = new THREE.Color("#ffc04d");

const spot = { x: 0, y: 0, z: 0 };
const at = new THREE.Vector3();
const turn = new THREE.Euler();
const facing = new THREE.Quaternion();
const size = new THREE.Vector3();
const matrix = new THREE.Matrix4();
const tint = new THREE.Color();

/** A matrix for something as wide as that at a place, `over` and `up` from it, leaning back or to a side. */
function set(from: Point3, up: number, before: number, wide: number, back = 0, aside = 0): THREE.Matrix4 {
  return matrix.compose(at.set(from.x, from.y + up, from.z + before), facing.setFromEuler(turn.set(-back, 0, aside)), size.setScalar(wide));
}

/** A thing with all that is on it, `grown` of its size. */
function toy(put: Put<SortPiece>, { shape, coat, size: big, bow, colour }: SortThing, from: Point3, grown = 1): void {
  const wide = TOY_SIZE[big] * grown;
  put(`toy:${shape}`, set(from, 0, 0, wide), TINTS[colour]);
  if (coat !== "plain") put(`coat:${shape}:${coat}`, set(from, 0, 0, wide));
  const { y, z, lean } = BOW_AT[shape];
  if (bow) put("toyBow", set(from, y * wide, z * wide, BOW_WIDE[big] * grown, lean));
}

/** Where a thing of a load is; and `spot` is then there. */
function find({ board }: SortState, seen: SortSeen, i: number): Point3 {
  const place = board.things.slice(0, i).filter((other) => fits(board.rule, other) === seen.yes).length;
  return thingSpot(seen, place, spot);
}

/** What the machine looks at. */
function wanted(now: SortState, places: readonly SortSeen[], playing: boolean, time: number, onlooker: Point3 | null): Point3 {
  // The child is where the picture is taken from.
  const child = () => sorterSpot(0, SORTER.face.up + Math.sin(LOOKS.sifting.pitch) * 10, SORTER.face.back - Math.cos(LOOKS.sifting.pitch) * 10, spot);
  if (!playing) {
    if (onlooker) return onlooker;
    // By itself it looks from the thing at the gate to one box and to the other.
    const box = [0, -1, 0, 1][Math.floor(time / 2.4) % 4];
    if (box !== 0) return sorterSpot(box * SORTER.box.out, 1, 1.4, spot);
  } else if (now.phase === "rest" || now.phase === "finish" || now.phase === "done") return child();
  if (now.card !== null && !now.sent) return sorterSpot(-SORTER.sign.out, SORTER.sign.up, SORTER.sign.back, spot);
  if (now.at >= places.length) return child();
  find(now, places[now.at], now.at);
  spot.y += TOY_SIZE.small / 2;
  return spot;
}

/** Says what there is to be seen of the machine this frame: things by `put`, and light by `shine`. `state` is that of the game, if it is on; `time` is the clock of the scenery, and `still` keeps everything from moving by itself. `onlooker` is whoever comes by while nobody plays. */
export function drawSorting(put: Put<SortPiece>, shine: Put<LightPiece>, state: SortState | null, view: SortView, dt: number, time: number, still = false, onlooker: Point3 | null = null): void {
  const now = state ?? DEMO;
  const { board, round, sent } = now;
  const moves = !still && dt > 0;
  if (view.board !== board) {
    // A new load rides in while the old one goes; the very first is simply there.
    const first = view.board === null || !moves;
    Object.assign(view, { board, old: first ? null : view.last, since: first ? Infinity : 0, shown: null, told: null, glad: 0 });
  }
  view.last = now;
  view.since += dt;
  for (const key of ["shown", "told"] as const) {
    const one = view[key];
    if (!one) continue;
    one.since += dt;
    if (one.since > (key === "shown" ? SHOWS : TELLS)) view[key] = null;
  }
  const glad = state !== null && (now.phase === "finish" || now.phase === "done");
  view.glad = glad && moves ? view.glad + dt : 0;

  // --- The things. ---
  const places = thingsNow(now);
  // Whatever is on its way to a box goes from the gate, so all the others are where they are to be by then.
  const left = sent ? 0 : Math.max(0, 1 - view.since / RIDES);
  const behind = left * left * BELT_END;
  places.forEach((seen, i) => {
    const from = find(now, seen, i);
    if (seen.on === "belt") {
      from.x += behind;
      if (from.x - SORT_BELT.gate >= BELT_END + 0.3) return;
    }
    if (view.shown?.thing === i) {
      const { since } = view.shown;
      const { size: big } = board.things[i];
      if (!still) from.y += Math.abs(Math.sin((since * Math.PI) / (SHOWS / 3))) * HOPS.shown;
      const wide = TOY_SIZE[big] * 0.8 + 0.4;
      shine("glow", set(from, TOY_SIZE[big] / 2, 0, wide, LOOKS.sifting.pitch), tint.copy(LIGHT).multiplyScalar(still ? 0.7 : 0.7 * Math.min(1, since / 0.3, (SHOWS - since) / 0.3)));
    } else if (glad) from.y += Math.max(0, Math.sin(view.glad * 6 - i * 0.8)) * HOPS.glad * Math.min(1, view.glad * 3);
    toy(put, board.things[i], from);
  });
  if (view.old) {
    const { old, since } = view;
    if (since >= GOES) view.old = null;
    else thingsNow(old).forEach((seen, i) => {
      const from = find(old, seen, i);
      if (from.x - SORT_BELT.gate < BELT_END + 0.3) toy(put, old.board.things[i], from, 1 - since / GOES);
    });
  }

  // --- The bars of the belt go with what stands on it. ---
  const gone = sent?.well ? (places.find((one) => one.on === "way")?.at ?? 0) : 0;
  const shift = behind - gone * SORTER.belt.apart;
  for (let out = ((shift % BARS.apart) + BARS.apart) % BARS.apart; out < BARS.to; out += BARS.apart) {
    if (out > BARS.from) put("slat", set(sorterSpot(out, SORTER.belt.up, 0, spot), 0, 0, 1));
  }

  // --- The sign: the rule, or in the third round only what is being looked at. ---
  drawSign(put, round < 3 ? board.rule : now.card !== null ? board.cards[now.card] : null, view, still);

  // --- The lever leans to where things go. In the third round it is thrown right over for one thing more. ---
  const way = sent && now.phase === "run" ? (round === 3 || !sent.yes ? 1 : -1) : round === 3 ? -1 : 0;
  view.lever = view.lever === null || !moves ? way : expDamp(view.lever, way, 14, dt);
  const lean = view.lever * SORTER.lever.swing;
  put("sortLever", set(sorterSpot(-SORTER.lever.out, SORTER.lever.up, 0, spot), 0, 0, 1, 0, -lean));

  // --- What is to be pressed, once that is lit: the rim of a box, or the knob of the lever. ---
  const hint = state?.lit && now.phase === "play" ? sortHint(now) : null;
  const strong = still ? 0.9 : 0.75 + 0.25 * Math.sin(time * 4);
  if (hint?.kind === "box") drawRim(shine, hint.yes ? -1 : 1, strong);
  if (hint?.kind === "lever") {
    const { out, up: foot, long } = SORTER.lever;
    // Behind the knob, so that this is seen in the middle of it.
    shine("glow", set(sorterSpot(Math.sin(lean) * long - out, foot + Math.cos(lean) * long, 0.1, spot), 0, 0, 0.8, LOOKS.sifting.pitch), tint.copy(LIGHT).multiplyScalar(strong));
  }

  // --- The eyes. ---
  const to = wanted(now, places, state !== null, still ? 0 : time, onlooker);
  const { up, back, apart } = SORTER.face;
  const [x, y, z] = [to.x - SORT_BELT.gate, to.y - sorterSpot(0, up, 0, spot).y, to.z - (SORT_BELT.z - back)];
  const far = Math.max(0.01, Math.hypot(x, y, z)) / EYES.eager;
  const most = Math.max(1, Math.hypot(x, y) / far) / EYES.far;
  const eyes = { over: x / far / most, up: y / far / most };
  if (view.eyes && moves) {
    eyes.over = expDamp(view.eyes.over, eyes.over, 9, dt);
    eyes.up = expDamp(view.eyes.up, eyes.up, 9, dt);
  }
  view.eyes = eyes;
  for (const side of [-1, 1]) put("pupil", set(sorterSpot(side * apart + eyes.over, up + 0.04 + eyes.up, back - 0.04, spot), 0, 0, 1));
}

/** The pictures of a rule side by side, what must not be crossed out; or a question mark. */
function drawSign(put: Put<SortPiece>, rule: SortRule | null, { told }: SortView, still: boolean): void {
  const picture = (piece: SortPiece, out: number, off: number, wide: number) => put(piece, set(sorterSpot(out - SORTER.sign.out, SORTER.sign.up, SORTER.sign.back, spot), 0, off, wide));
  if (!rule) return picture("signAsk", 0, SIGN_OFF.picture, PICTURES.ask);
  rule.forEach(({ is, not }, i) => {
    const swells = told?.parts.includes(is) && !still ? 1 + 0.16 * Math.sin((told.since * 2 * Math.PI) / TELLS) ** 2 : 1;
    const out = rule.length > 1 ? (i * 2 - 1) * PICTURES.out : 0;
    const wide = (rule.length > 1 ? PICTURES.two : PICTURES.one) * swells;
    picture(`sign:${is}`, out, SIGN_OFF.picture, wide);
    if (not) picture("signNot", out, SIGN_OFF.no, wide * PICTURES.no);
  });
  if (rule.length > 1) picture("signPlus", 0, SIGN_OFF.picture, PICTURES.plus);
}

/** The rim of a box, from corner to corner: `out` from the middle of it towards the side that it is on. The back of it is a step higher. */
const RIM: readonly (readonly [number, number, number])[] = (() => {
  const { half, front, end, rows } = SORTER.box;
  const [near, far, step] = [rows[0].up + 0.14, rows[1].up + 0.14, (rows[0].back + rows[1].back) / 2];
  return [[-half, near, front], [half, near, front], [half, near, step], [half, far, step], [half, far, end], [-half, far, end], [-half, far, step], [-half, near, step], [-half, near, front]];
})();
/** The way from there to where the picture is taken from. */
const EYE = new THREE.Vector3(0, Math.sin(LOOKS.sifting.pitch), Math.cos(LOOKS.sifting.pitch));
const [from, to, along, across, off] = Array.from({ length: 5 }, () => new THREE.Vector3());

/** The rim of the box on that side all in light, each stretch of it turned to face the child. */
function drawRim(shine: Put<LightPiece>, side: 1 | -1, strong: number): void {
  RIM.slice(1).forEach((corner, i) => {
    for (const [end, [out, up, back]] of [[from, RIM[i]], [to, corner]] as const) {
      const { x, y, z } = sorterSpot(side * (SORTER.box.out + out), up, back, spot);
      end.set(x, y, z);
    }
    along.subVectors(to, from);
    const long = along.length();
    if (long < 0.2) return;
    along.divideScalar(long);
    off.copy(EYE).addScaledVector(along, -EYE.dot(along)).normalize();
    across.crossVectors(off, along).multiplyScalar(0.13);
    shine("beam", matrix.makeBasis(along.multiplyScalar(long), across, off).setPosition(from), tint.copy(LIGHT).multiplyScalar(strong));
  });
}

/** Where the light that helps is at the machine, measured from under its gate, and how wide, once the next step is lit: on the box to press, or on the lever. A card is a button, and lights itself. */
export function sortGlow(state: SortState): { out: number; up: number; back: number; size: number } | null {
  if (!state.lit || state.phase !== "play") return null;
  const hint = sortHint(state);
  if (hint.kind === "card") return null;
  if (hint.kind === "lever") return { out: -SORTER.lever.out, up: 0.95, back: -0.36, size: 1.7 };
  return { out: (hint.yes ? -1 : 1) * SORTER.box.out, up: 1, back: 0.52, size: 2.8 };
}

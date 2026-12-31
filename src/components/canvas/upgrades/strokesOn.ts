/**
 * Lays the pictures of the strokes on what is built of a model: works out
 * for each corner where on which picture it is, and writes that beside what
 * the corner is made of (the attribute `made`). Worked out from the finished
 * model rather than when a board is painted, as boards are turned, moved and
 * joined in a hundred ways after that.
 *
 * A face is laid flat, so that the strokes on it are true to size: along a
 * board, level round a wall, up a roof from its eaves. What is round has the
 * picture rolled round it (see `rolled.ts`).
 */
import type * as THREE from "three";
import type { Vec3 } from "../lib/geometry";
import { SURFACE_ROOM, SURFACES } from "../lib/surfaces";
import { axesOf, crossed, dot, heap } from "./axes";
import { FLAT, LOOSE, readBuilt, type Built } from "./built";
import { fitted, REACH } from "./fitted";
import { Rolling } from "./rolled";
import { PICTURES, pictureOf, type PictureName } from "./strokePictures";
import { BOARDED, RULES, type Coat, type Rule } from "./strokeRules";

/** Where a corner is on its picture is a whole number, so many to each picture. */
export const TO_A_PICTURE = 512;
/** What else it carries is in one number: which picture, in how many steps it is weaker than at its firmest, and how light. */
export const PICTURE_ROOM = 16;
export const FIRM_STEPS = 15;
export const OWN_STEPS = 127;

/** What a corner carries of its strokes: the number of its picture, where on it it is, in pictures, how firm the strokes are, and how much lighter or darker, from -1 to 1, the whole piece is. */
export function readStroke({ attributes: { made } }: THREE.BufferGeometry, corner: number): { layer: number; across: number; along: number; firm: number; own: number } {
  const rest = made.getW(corner);
  return {
    layer: rest % PICTURE_ROOM,
    across: made.getY(corner) / TO_A_PICTURE,
    along: made.getZ(corner) / TO_A_PICTURE,
    firm: (Math.floor(rest / PICTURE_ROOM) % (FIRM_STEPS + 1)) / FIRM_STEPS,
    own: (Math.floor(rest / (PICTURE_ROOM * (FIRM_STEPS + 1))) / OWN_STEPS) * 2 - 1,
  };
}

/** The rule for each surface, by its number. */
const RULE_OF = SURFACES.map((name): Rule | undefined => (name === "nothing" ? undefined : RULES[name]));
const LAYER_OF = Object.fromEntries(PICTURES.map((name, i) => [name, i])) as Record<PictureName, number>;

/** What is left of a way when it is pressed flat on a face, and how much that is. */
function pressed(way: Readonly<Vec3>, face: Readonly<Vec3>): { way: Vec3; left: number } {
  const off = dot(way, face);
  const flat: Vec3 = [way[0] - off * face[0], way[1] - off * face[1], way[2] - off * face[2]];
  const left = Math.hypot(...flat);
  const by = 1 / (left || 1);
  return { way: [flat[0] * by, flat[1] * by, flat[2] * by], left };
}

/** A number from 0 to 1 that hangs on where something is alone. */
function chanceAt(x: number, y: number, z: number, seed: number): number {
  let h = Math.imul(Math.round(x * 100), 0x27d4eb2d) ^ Math.imul(Math.round(y * 100), 0x165667b1) ^ Math.imul(Math.round(z * 100), 0x1b873593) ^ Math.imul(seed, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** One face of a piece: what looks one way. */
interface Face {
  way: Vec3;
  area: number;
  facets: number[];
}

/** A way a piece may run, and how well it is liked. */
interface Way {
  readonly way: Vec3;
  readonly liked: number;
}

/** So near to each other do two facets look for them to be one face. */
const ONE_FACE = 0.978;
/** A facet of a soft edge belongs to the face it is nearest to, if that is at least so large a part of the whole and not turned further away than this. */
const SOFT_EDGE = 0.52;
const LARGE = 0.03;
/** Of the faces, only so many of the largest are asked which way the grain runs. */
const ASKED = 8;
/** A face that sees so little of the grain is an end of it. */
const END = 0.34;
/** Of two ways a trunk may have grown, one is no better than the other if there is less than this between them. */
const AS_GOOD = 0.05;

/** After so many facets the rest may wait for another turn. */
const BIT = 400;

/**
 * Lays the strokes on a model that is drawn `scale` times as large as it is.
 * What is not built keeps none. The same comes of it every time.
 */
export function* laidOn(geometry: THREE.BufferGeometry, scale: Readonly<Vec3>): Generator<void, void> {
  const made = geometry.attributes.made as THREE.BufferAttribute | undefined;
  if (!made) return;
  const built = yield* readBuilt(geometry, scale, (mark) => RULE_OF[mark % SURFACE_ROOM] !== undefined);
  const { starts, corners } = built;
  const laying = new Laying(built, made);
  let since = 0;
  for (let piece = 0; piece < starts.length - 1; piece++) {
    since += starts[piece + 1] - starts[piece];
    const rule = RULE_OF[made.getX(corners[built.order[starts[piece]] * 3]) % SURFACE_ROOM];
    if (rule) yield* laying.lay(starts[piece], starts[piece + 1], rule);
    if (since < BIT) continue;
    since = 0;
    yield;
  }
  made.needsUpdate = true;
}

class Laying {
  private readonly rolling: Rolling;
  /** The corners of what is being laid, each once. */
  private readonly all: Int32Array;
  private readonly seen: Int32Array;
  private turn = 0;

  constructor(
    private readonly built: Built,
    private readonly made: THREE.BufferAttribute,
  ) {
    this.rolling = new Rolling(built);
    this.all = new Int32Array(built.spots);
    this.seen = new Int32Array(built.spots);
  }

  /** Lays the piece that is made of these facets. */
  *lay(from: number, to: number, rule: Rule): Generator<void, void> {
    const { order, corners, places, facing, areas, kinds, spot } = this.built;
    // Each spot of it once, its middle, and how it spreads.
    const turn = ++this.turn;
    let many = 0;
    let area = 0;
    const middle: Vec3 = [0, 0, 0];
    for (let i = from; i < to; i++) {
      const f = order[i];
      area += areas[f];
      for (let k = 0; k < 3; k++) {
        const corner = corners[f * 3 + k];
        for (let d = 0; d < 3; d++) middle[d] += (places[corner * 3 + d] * areas[f]) / 3;
        if (this.seen[spot[corner]] === turn) continue;
        this.seen[spot[corner]] = turn;
        this.all[many++] = corner;
      }
    }
    for (let d = 0; d < 3; d++) middle[d] /= area;
    const sums = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < many; i++) {
      const at = this.all[i] * 3;
      heap(sums, places[at] - middle[0], places[at + 1] - middle[1], places[at + 2] - middle[2]);
    }
    const axes = axesOf(sums).map(({ way }) => way);

    const faces = this.facesOf(from, to);
    const round: number[] = [];
    for (let i = from; i < to; i++) {
      const f = order[i];
      if (kinds[f] === FLAT) continue;
      const face = kinds[f] === LOOSE ? nearestFace(faces, facing, f, area * LARGE) : null;
      if (face) face.facets.push(f);
      else round.push(f);
    }

    const own = chanceAt(...middle, 1) * 2 - 1;
    const shift = [chanceAt(...middle, 2), chanceAt(...middle, 3)] as const;
    const grain = rule.runs === "up" ? ([0, 1, 0] as Vec3) : this.longest(rule.runs === "grown" ? this.grown(from, to, faces, axes) : this.waysOf(faces, axes, area), many);
    for (const face of faces) this.layFace(face, faces, grain, axes, rule, own, shift);
    if (round.length === 0) return;
    yield* this.rolling.roll(round, { rule, grain, axes, shift }, (corner, across, along, coat) => this.put(corner, across, along, coat, own));
  }

  /** The flat facets of a piece, gathered into faces, the largest first. */
  private facesOf(from: number, to: number): Face[] {
    const { order, facing, areas, kinds } = this.built;
    const faces: Face[] = [];
    for (let i = from; i < to; i++) {
      const f = order[i];
      if (kinds[f] !== FLAT) continue;
      const [x, y, z] = [facing[f * 3], facing[f * 3 + 1], facing[f * 3 + 2]];
      let best: Face | null = null;
      let most = ONE_FACE;
      for (const face of faces) {
        const near = face.way[0] * x + face.way[1] * y + face.way[2] * z;
        if (near > most) [best, most] = [face, near];
        if (near > 0.99999) break;
      }
      if (best) {
        best.facets.push(f);
        best.area += areas[f];
      } else faces.push({ way: [x, y, z], area: areas[f], facets: [f] });
    }
    return faces.sort((a, b) => b.area - a.area);
  }

  /** How far the spots gathered in `all` reach along a way. */
  private reach(way: Readonly<Vec3>, many: number): [low: number, high: number] {
    const { places } = this.built;
    const [x, y, z] = way;
    let [low, high] = [Infinity, -Infinity];
    for (let i = 0; i < many; i++) {
      const at = this.all[i] * 3;
      const far = places[at] * x + places[at + 1] * y + places[at + 2] * z;
      if (far < low) low = far;
      if (far > high) high = far;
    }
    return [low, high];
  }

  private span(way: Readonly<Vec3>, many: number): number {
    const [low, high] = this.reach(way, many);
    return high - low;
  }

  /** The ways a board may run, and how well each is liked: one that a face of it looks, if that is any to speak of, or the way it spreads the most. */
  private waysOf(faces: readonly Face[], axes: readonly Vec3[], area: number): Way[] {
    return [...faces.slice(0, ASKED).map(({ way, area: own }) => ({ way, liked: own > area * LARGE ? 1.03 : 0.97 })), { way: axes[0], liked: 1 }];
  }

  /** The ways a trunk may have grown: everything on it looks out square to that, or is an end of it. Of a ball or a ring as much can be said of one way as of another. */
  private grown(from: number, to: number, faces: readonly Face[], axes: readonly Vec3[]): Way[] {
    const { order, facing, areas } = this.built;
    const looks = [0, 0, 0, 0, 0, 0];
    let area = 0;
    for (let i = from; i < to; i++) {
      const f = order[i];
      heap(looks, facing[f * 3], facing[f * 3 + 1], facing[f * 3 + 2], areas[f]);
      area += areas[f];
    }
    const ways = [...faces.slice(0, ASKED), ...axesOf(looks), ...axes.map((way) => ({ way }))].map(({ way }) => {
      let odd = 0;
      for (let i = from; i < to; i++) {
        const f = order[i];
        const off = (facing[f * 3] * way[0] + facing[f * 3 + 1] * way[1] + facing[f * 3 + 2] * way[2]) ** 2;
        odd += areas[f] * Math.min(off, 1 - off);
      }
      return { way, liked: 1, odd: odd / area };
    });
    const least = Math.min(...ways.map(({ odd }) => odd));
    return ways.filter(({ odd }) => odd < least + AS_GOOD);
  }

  /** The way a piece is longest, of these. Of two alike, the one that lies level. */
  private longest(ways: readonly Way[], many: number): Vec3 {
    let [best, most] = [ways[0].way, 0];
    for (const { way, liked } of ways) {
      const long = this.span(way, many) * liked * (Math.abs(way[1]) > 0.7 ? 1 : 1.02);
      if (long > most) [best, most] = [way, long];
    }
    return best;
  }

  private layFace(face: Face, faces: readonly Face[], grain: Readonly<Vec3>, axes: readonly Vec3[], rule: Rule, own: number, shift: readonly [number, number]): void {
    const { corners, places, kinds, spot } = this.built;
    const turn = ++this.turn;
    let many = 0;
    for (const f of face.facets) {
      if (kinds[f] !== FLAT) continue;
      for (let k = 0; k < 3; k++) {
        const corner = corners[f * 3 + k];
        if (this.seen[spot[corner]] === turn) continue;
        this.seen[spot[corner]] = turn;
        this.all[many++] = corner;
      }
    }
    const flat = pressed(grain, face.way);
    let along = flat.way;
    let end = flat.left < END;
    if (end) {
      // It looks along the grain, or up. Rows and boards lie the longest way of it, or level if it stands.
      along = this.lengthOf(face, faces, axes, many);
      if (rule.runs === "up") {
        along = crossed(face.way, along);
        end = false;
      } else if (rule.runs === "long") end = Math.min(this.span(along, many), this.span(crossed(along, face.way), many)) < BOARDED;
    }
    const across = crossed(along, face.way);
    const [left, right] = this.reach(across, many);
    const [low, high] = this.reach(along, many);
    const coat = rule.coat(right - left, high - low, end);
    const { wide, long } = pictureOf(coat.picture);
    const { parts = [0, 0] } = coat;
    const u = fitted(left, right, wide, parts[0], rule.runs === "long" || !parts[0] ? shift[0] : 0);
    const v = fitted(low, high, long, parts[1], parts[1] ? 0 : shift[1]);
    for (const f of face.facets) {
      for (let k = 0; k < 3; k++) {
        const corner = corners[f * 3 + k];
        const x = places[corner * 3];
        const y = places[corner * 3 + 1];
        const z = places[corner * 3 + 2];
        this.put(corner, (across[0] * x + across[1] * y + across[2] * z - u.from) * u.by, (along[0] * x + along[1] * y + along[2] * z - v.from) * v.by, coat, own);
      }
    }
  }

  /** The longest way over a face that looks along the grain: level, if it stands upright. */
  private lengthOf(face: Face, faces: readonly Face[], axes: readonly Vec3[], many: number): Vec3 {
    if (Math.abs(face.way[1]) < 0.8) return pressed([-face.way[2], 0, face.way[0]], face.way).way;
    let [best, most]: [Vec3, number] = [pressed([1, 0, 0], face.way).way, 0];
    for (const way of [...faces.slice(0, ASKED).map((other) => other.way), ...axes]) {
      const flat = pressed(way, face.way);
      if (flat.left < 0.7) continue;
      const long = this.span(flat.way, many);
      if (long > most) [best, most] = [flat.way, long];
    }
    return best;
  }

  /** Writes down where on which picture a corner is. */
  private put(corner: number, across: number, along: number, { picture, firm, own: share = 0 }: Coat, own: number): void {
    const { made } = this;
    const most = TO_A_PICTURE * (REACH + 0.99);
    made.setY(corner, Math.max(-most, Math.min(most, Math.round(across * TO_A_PICTURE))));
    made.setZ(corner, Math.max(-most, Math.min(most, Math.round(along * TO_A_PICTURE))));
    made.setW(corner, LAYER_OF[picture] + PICTURE_ROOM * (Math.round(firm * FIRM_STEPS) + (FIRM_STEPS + 1) * Math.round(((own * share + 1) / 2) * OWN_STEPS)));
  }
}

function nearestFace(faces: readonly Face[], facing: Float32Array, f: number, least: number): Face | null {
  let best: Face | null = null;
  let most = SOFT_EDGE;
  for (const face of faces) {
    if (face.area < least) break;
    const near = face.way[0] * facing[f * 3] + face.way[1] * facing[f * 3 + 1] + face.way[2] * facing[f * 3 + 2];
    if (near > most) [best, most] = [face, near];
  }
  return best;
}

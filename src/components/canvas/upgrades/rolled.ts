/**
 * Lays a picture on what is round, such as a trunk, a tower, a barrel or the
 * hull of a boat: rolls it round an axis as paper is rolled round a tin, up
 * along the outline whatever way that bends, or presses it on flat where the
 * thing is hardly round at all. Of several axes it takes the one round which
 * the picture is drawn out and squeezed the least.
 *
 * As in `built.ts`, the loops keep to plain numbers.
 */
import { finish } from "../lib/background";
import type { Vec3 } from "../lib/geometry";
import { axesOf, crossed, dot, heap, squareTo } from "./axes";
import { BOUND, LOOSE, type Built } from "./built";
import { fitted, type Run } from "./fitted";
import { pictureOf } from "./strokePictures";
import type { Coat, Rule } from "./strokeRules";
import { unfold } from "./unfolded";

const TURN = Math.PI * 2;
/** Drawn out or squeezed less than this on the whole, and no other axis is tried. */
const GOOD = 0.08;
/** How much more that may be for the axis the strokes should follow than for any other. */
const LIKED = 0.12;
/** Rows that do not lie level are as bad as this, where they lie quite askew; on a slope of less than so much it hardly shows. */
const [ASKEW, SLOPE] = [1, 0.12];
/** So much of a skin looks one way, or that way and back again as a wing does, that it is worth trying to press the picture on flat... */
const FLATTISH = 0.6;
/** ...or to take that way for the axis. */
const LEANS = 0.15;
/** Where the outline runs so nearly straight in or out, its length is measured from the axis rather than along it. */
const LYING = 0.2;
/** An outline of which less than this lies, or runs down again inside, goes simply from one end to the other: its length is measured in so many steps along the axis. */
const [SIMPLE, STEPS] = [0.01, 48];
/** So much of a turn makes a ring, if it covers so much of the sheet that is rolled round it: a hull does not, that is closed at its bow alone. */
const [RING, CLOSED] = [0.97 * TURN, 0.6];
/** A ring this many times longer round than it is high has its grain running round it... */
const HOOP = 5;
/** ...and so has one of bark, if that has not grown along the axis at least so much. */
const ALONG = 0.7;
/** A piece of a ring, such as a bent limb, has so much of it look inwards, and is so many times longer than it is round. */
const [INWARDS, BENT] = [0.25, 2];
/** A ring narrower than so much of a picture has a seam rather than a whole picture squeezed onto it. */
const NARROW = 0.6;
/** After so many facets the rest may wait for another turn. */
const BIT = 200;

export type Put = (corner: number, across: number, along: number, coat: Coat) => void;

/** What the strokes on a piece have to keep to. */
export interface Plan {
  readonly rule: Rule;
  /** Which way they are to run. */
  readonly grain: Readonly<Vec3>;
  /** The ways the piece spreads, the longest first. */
  readonly axes: readonly Readonly<Vec3>[];
  /** Where on the picture it begins, across and along, as chance has it. */
  readonly shift: readonly [number, number];
}

/** How a skin has been laid. */
interface Laid {
  cost: number;
  /** The axis it is rolled round, or none if it is pressed flat. */
  axis: Readonly<Vec3> | null;
  /** How far round it goes, in radians, and how many metres a turn is long. */
  sweep: number;
  turn: number;
  /** How much of it looks towards the axis. */
  inwards: number;
}

/** Whether the strokes go up over an arch, such as the cover of a wagon, whose axis lies level. */
const arches = (axis: Readonly<Vec3>, rule: Rule) => rule.runs === "up" && Math.abs(axis[1]) < 0.5;

export class Rolling {
  /** The facets at each spot, as a chain: the first corner of a facet that is there, and after each the next. */
  private readonly first: Int32Array;
  private readonly next: Int32Array;
  /** The facets of a skin in the order they are reached, each by the corner it is reached at; and how many there are. */
  private readonly walk: Int32Array;
  private readonly reached: Uint8Array;
  private many = 0;
  /** For each spot, as seen from the axis: how far round it is, how far out, how far along the axis, and how far along the outline; and in which try that was found. */
  private readonly turnAt: Float32Array;
  private readonly outAt: Float32Array;
  private readonly highAt: Float32Array;
  private readonly lengthAt: Float32Array;
  private readonly measured: Int32Array;
  private readonly arrived: Int32Array;
  /** Where on the picture each corner is, two numbers each: as it is being tried, and the best so far. */
  private now: Float32Array;
  private best: Float32Array;
  private readonly set: Int32Array;
  private attempt = 0;
  /** The axis being tried: two ways square to it, where it runs, and how far from it the skin is. */
  private one: Vec3 = [1, 0, 0];
  private other: Vec3 = [0, 0, 1];
  private x0 = 0;
  private y0 = 0;
  private radius = 1;
  /** How far round its facets reach on the whole, in radians. */
  private stride = 0;
  /** How much of the skin looks towards the axis, and how much of the sheet it covers. */
  private inwards = 0;
  private covers = 0;
  /** How long the outline is up to each step along the axis, and how long that step of it is. */
  private readonly lengths = new Float64Array(STEPS);
  private readonly weights = new Float64Array(STEPS);

  constructor(private readonly built: Built) {
    const { spots, corners, places } = built;
    const total = places.length / 3;
    this.first = new Int32Array(spots).fill(-1);
    this.next = new Int32Array(corners.length);
    this.walk = new Int32Array(corners.length);
    this.reached = new Uint8Array(corners.length / 3);
    this.turnAt = new Float32Array(spots);
    this.outAt = new Float32Array(spots);
    this.highAt = new Float32Array(spots);
    this.lengthAt = new Float32Array(spots);
    this.measured = new Int32Array(spots);
    this.arrived = new Int32Array(spots);
    this.now = new Float32Array(total * 2);
    this.best = new Float32Array(total * 2);
    this.set = new Int32Array(total);
  }

  /** Lays the facets of a piece that are round, skin by skin. */
  *roll(facets: readonly number[], plan: Plan, put: Put): Generator<void, void> {
    this.chain(facets);
    let since = 0;
    for (const f of facets) {
      if (this.reached[f]) continue;
      this.walked(f);
      since += this.many;
      if (this.many > BIT) yield* this.lay(plan, put);
      else finish(this.lay(plan, put));
      if (since < BIT) continue;
      since = 0;
      yield;
    }
    this.unchain(facets);
  }

  private chain(facets: readonly number[]): void {
    const { first, next } = this;
    const { corners, spot } = this.built;
    for (let i = 0; i < facets.length; i++) {
      for (let k = facets[i] * 3; k < facets[i] * 3 + 3; k++) {
        const at = spot[corners[k]];
        next[k] = first[at];
        first[at] = k;
      }
    }
  }

  private unchain(facets: readonly number[]): void {
    const { corners, spot } = this.built;
    for (const f of facets) for (let k = f * 3; k < f * 3 + 3; k++) this.first[spot[corners[k]]] = -1;
  }

  /** Walks over a skin from one of its facets: over shared corners as far as they lead, and only then to what merely touches. */
  private walked(start: number): void {
    const { walk, reached, first, next } = this;
    const { corners, spot } = this.built;
    let many = 0;
    const touching = [start * 3];
    while (touching.length) {
      const door = touching.pop()!;
      if (reached[Math.floor(door / 3)]) continue;
      reached[Math.floor(door / 3)] = 1;
      let open = many;
      walk[many++] = door;
      for (; open < many; open++) {
        const f = Math.floor(walk[open] / 3) * 3;
        for (let k = f; k < f + 3; k++) {
          const corner = corners[k];
          for (let other = first[spot[corner]]; other >= 0; other = next[other]) {
            const beside = Math.floor(other / 3);
            if (reached[beside]) continue;
            if (corners[other] !== corner) {
              touching.push(other);
              continue;
            }
            reached[beside] = 1;
            walk[many++] = other;
          }
        }
      }
    }
    this.many = many;
  }

  /** Lays the skin that was walked over. */
  private *lay(plan: Plan, put: Put): Generator<void, void> {
    const { rule, grain, axes } = plan;
    const { spread, mean, even } = this.looks();
    const looks = axesOf(spread);
    let laid: Laid = { cost: Infinity, axis: null, sweep: 0, turn: 0, inwards: 0 };
    const keep = (tried: Laid, disliked: number) => {
      const cost = tried.cost * (1 + LIKED * disliked);
      if (cost >= laid.cost) return;
      laid = { ...tried, cost };
      [this.now, this.best] = [this.best, this.now];
    };
    if (looks[0].share > FLATTISH * (looks[0].share + looks[1].share + looks[2].share)) {
      keep(this.pressed(even > FLATTISH ? mean : looks[0].way, plan), 0);
      yield;
    }
    const tried: Readonly<Vec3>[] = [];
    for (const way of [looks[2].way, ...(even > LEANS ? [mean] : []), grain, axes[2], axes[0]]) {
      if (laid.cost < GOOD) break;
      if (tried.some((other) => Math.abs(dot(other, way)) > 0.995)) continue;
      tried.push(way);
      keep(this.wrapped(way, rule), 1 - Math.abs(dot(way, grain)));
      yield;
    }
    if (laid.cost > GOOD && laid.sweep <= RING && laid.inwards < INWARDS) {
      keep(yield* this.unfolded(plan), 0);
      yield;
    }
    this.fit(laid, plan, put);
  }

  /** Which ways the skin looks: how they spread, the mean of them, and how much of it all looks that way. */
  private looks(): { spread: number[]; mean: Vec3; even: number } {
    const { walk, many } = this;
    const { facing, areas } = this.built;
    const spread = [0, 0, 0, 0, 0, 0];
    const mean: Vec3 = [0, 0, 0];
    let area = 0;
    for (let i = 0; i < many; i++) {
      const f = Math.floor(walk[i] / 3);
      const w = areas[f];
      heap(spread, facing[f * 3], facing[f * 3 + 1], facing[f * 3 + 2], w);
      mean[0] += facing[f * 3] * w;
      mean[1] += facing[f * 3 + 1] * w;
      mean[2] += facing[f * 3 + 2] * w;
      area += w;
    }
    const long = Math.hypot(...mean);
    for (let d = 0; d < 3; d++) mean[d] /= long || 1;
    return { spread, mean, even: long / area };
  }

  /** Makes the best that was found fit: whole boards and whole rows, and no seam in a ring. */
  private fit({ axis, sweep, turn, inwards }: Laid, { rule, grain, shift }: Plan, put: Put): void {
    const { walk, best, many } = this;
    const { corners } = this.built;
    let left = Infinity;
    let right = -Infinity;
    let low = Infinity;
    let high = -Infinity;
    for (let i = 0; i < many; i++) {
      const f = Math.floor(walk[i] / 3) * 3;
      for (let k = f; k < f + 3; k++) {
        const u = best[corners[k] * 2];
        const v = best[corners[k] * 2 + 1];
        if (u < left) left = u;
        if (u > right) right = u;
        if (v < low) low = v;
        if (v > high) high = v;
      }
    }
    const ring = axis !== null && sweep > RING;
    // Over an arch, round a hoop and along a bent limb the strokes follow the bend.
    const hoop = rule.runs === "long" ? right - left > HOOP * (high - low) : rule.runs === "grown" && axis !== null && Math.abs(dot(axis, grain)) < ALONG;
    const limb = rule.runs !== "up" && inwards > INWARDS && right - left > BENT * (high - low);
    const bends = axis !== null && (arches(axis, rule) || (ring ? hoop : limb));
    const coat = bends ? rule.coat(high - low, right - left, false) : rule.coat(right - left, high - low, false);
    const { wide, long } = pictureOf(coat.picture);
    const [across, along] = coat.parts ?? [0, 0];
    const size = bends ? long : wide;
    const parts = bends ? along : across;
    let round: Run = fitted(left, right, size, parts, parts ? 0 : shift[bends ? 1 : 0]);
    const whole = (turn / size) * (parts || 1);
    if (ring && whole > NARROW) round = { by: Math.max(1, Math.round(whole)) / (parts || 1) / turn, from: (left + right) / 2 };
    const up = bends ? fitted(low, high, wide, across, across ? 0 : shift[0]) : fitted(low, high, long, along, along ? 0 : shift[1]);
    for (let i = 0; i < many; i++) {
      const f = Math.floor(walk[i] / 3) * 3;
      for (let k = f; k < f + 3; k++) {
        const u = (best[corners[k] * 2] - round.from) * round.by;
        const v = (best[corners[k] * 2 + 1] - up.from) * up.by;
        if (bends) put(corners[k], v, u, coat);
        else put(corners[k], u, v, coat);
      }
    }
  }

  /** Tries to press the picture on flat, as seen along `face`. */
  private pressed(face: Readonly<Vec3>, { rule, grain }: Plan): Laid {
    const { walk, now, many } = this;
    const { corners, places } = this.built;
    const along = squareTo(face, grain, [0, 0, 1], [1, 0, 0]);
    const across = crossed(along, face);
    for (let i = 0; i < many; i++) {
      const f = Math.floor(walk[i] / 3) * 3;
      for (let k = f; k < f + 3; k++) {
        const corner = corners[k];
        const x = places[corner * 3];
        const y = places[corner * 3 + 1];
        const z = places[corner * 3 + 2];
        now[corner * 2] = x * across[0] + y * across[1] + z * across[2];
        now[corner * 2 + 1] = x * along[0] + y * along[1] + z * along[2];
      }
    }
    return { cost: this.drawnOut(rule, false), axis: null, sweep: 0, turn: 0, inwards: 0 };
  }

  /** Tries to do better than the best so far, facet by facet. */
  private *unfolded({ rule, grain }: Plan): Generator<void, Laid> {
    const { walk, many, now, best } = this;
    const { corners } = this.built;
    for (let i = 0; i < many; i++) {
      const f = Math.floor(walk[i] / 3) * 3;
      for (let k = f; k < f + 3; k++) {
        now[corners[k] * 2] = best[corners[k] * 2];
        now[corners[k] * 2 + 1] = best[corners[k] * 2 + 1];
      }
    }
    yield* unfold(this.built, walk.subarray(0, many), grain, now);
    return { cost: this.drawnOut(rule, false), axis: null, sweep: 0, turn: 0, inwards: 0 };
  }

  /** Tries to roll the picture round this axis. */
  private wrapped(axis: Readonly<Vec3>, rule: Rule): Laid {
    this.attempt++;
    // An arch is measured from its lowest line.
    this.one = squareTo(axis, [0, rule.runs === "up" ? -1 : 1, 0], [1, 0, 0]);
    this.other = crossed(axis, this.one);
    this.centre();
    this.measure(axis);
    const { torn, sweep } = this.unroll(axis, this.outline(axis));
    if (arches(axis, rule)) this.close(0);
    else if (torn) this.close(this.fold());
    else this.close(null);
    const cost = this.drawnOut(rule, arches(axis, rule));
    return { cost, axis, sweep: torn || this.covers < CLOSED ? 0 : sweep, turn: TURN * this.radius, inwards: this.inwards };
  }

  /** Finds where the axis runs: as near as may be to every line along which a facet looks, and if these do not say, through the middle. */
  private centre(): void {
    const { walk, many, one, other } = this;
    const { corners, places, facing, areas } = this.built;
    let a = 0;
    let b = 0;
    let c = 0;
    let d = 0;
    let e = 0;
    let mx = 0;
    let my = 0;
    let area = 0;
    for (let i = 0; i < many; i++) {
      const f = Math.floor(walk[i] / 3) * 3;
      const w = areas[f / 3];
      let x = 0;
      let y = 0;
      for (let k = f; k < f + 3; k++) {
        const at = corners[k] * 3;
        x += (places[at] * one[0] + places[at + 1] * one[1] + places[at + 2] * one[2]) / 3;
        y += (places[at] * other[0] + places[at + 1] * other[1] + places[at + 2] * other[2]) / 3;
      }
      const nx = facing[f] * one[0] + facing[f + 1] * one[1] + facing[f + 2] * one[2];
      const ny = facing[f] * other[0] + facing[f + 1] * other[1] + facing[f + 2] * other[2];
      const side = x * ny - y * nx;
      a += w * ny * ny;
      b -= w * nx * ny;
      c += w * nx * nx;
      d += w * side * ny;
      e -= w * side * nx;
      mx += w * x;
      my += w * y;
      area += w;
    }
    mx /= area;
    my /= area;
    const loose = 0.01 * area;
    a += loose;
    c += loose;
    d += loose * mx;
    e += loose * my;
    const whole = a * c - b * b;
    this.x0 = (d * c - b * e) / whole;
    this.y0 = (a * e - b * d) / whole;
  }

  /** Measures each spot from the axis, and how far from it the skin is on the whole: a little more than the mean, as the widest part of a thing is what is seen the most. */
  private measure(axis: Readonly<Vec3>): void {
    const { walk, many, one, other, x0, y0, turnAt, outAt, highAt, measured, attempt } = this;
    const { corners, places, areas, spot } = this.built;
    let far = 0;
    let sum = 0;
    let area = 0;
    for (let i = 0; i < many; i++) {
      const f = Math.floor(walk[i] / 3) * 3;
      const w = areas[f / 3];
      area += w;
      for (let k = f; k < f + 3; k++) {
        const s = spot[corners[k]];
        if (measured[s] !== attempt) {
          measured[s] = attempt;
          const at = corners[k] * 3;
          const x = places[at] * one[0] + places[at + 1] * one[1] + places[at + 2] * one[2] - x0;
          const y = places[at] * other[0] + places[at + 1] * other[1] + places[at + 2] * other[2] - y0;
          turnAt[s] = Math.atan2(y, x);
          highAt[s] = places[at] * axis[0] + places[at + 1] * axis[1] + places[at + 2] * axis[2];
          outAt[s] = Math.sqrt(x * x + y * y);
          if (outAt[s] > far) far = outAt[s];
        }
        sum += (outAt[s] * w) / 3;
      }
    }
    this.radius = Math.max(1e-6, Math.min(far, (sum / area) * 1.2));
  }

  /** Whether a facet looks away from the axis, or towards it as the inside of a ring does. */
  private looksOut(f: number): boolean {
    const { one, other, x0, y0 } = this;
    const { corners, places, facing } = this.built;
    let x = -x0 * 3;
    let y = -y0 * 3;
    for (let k = f; k < f + 3; k++) {
      const at = corners[k] * 3;
      x += places[at] * one[0] + places[at + 1] * one[1] + places[at + 2] * one[2];
      y += places[at] * other[0] + places[at + 1] * other[1] + places[at + 2] * other[2];
    }
    const nx = facing[f] * one[0] + facing[f + 1] * one[1] + facing[f + 2] * one[2];
    const ny = facing[f] * other[0] + facing[f + 1] * other[1] + facing[f + 2] * other[2];
    return x * nx + y * ny >= 0;
  }

  /**
   * Measures how far along the outline each spot is, if that goes simply from
   * one end of the axis to the other, as that of a trunk or the hull of a boat
   * does. It is the same then all round, however crooked the thing is. If not,
   * says so: it has to be measured from facet to facet.
   */
  private outline(axis: Readonly<Vec3>): boolean {
    const { walk, many, highAt, lengthAt, lengths, weights } = this;
    const { corners, facing, areas, spot } = this.built;
    let low = Infinity;
    let high = -Infinity;
    let area = 0;
    let odd = 0;
    let inwards = 0;
    for (let i = 0; i < many; i++) {
      const f = Math.floor(walk[i] / 3) * 3;
      const nh = facing[f] * axis[0] + facing[f + 1] * axis[1] + facing[f + 2] * axis[2];
      const inside = !this.looksOut(f);
      area += areas[f / 3];
      if (inside) inwards += areas[f / 3];
      if (inside || 1 - nh * nh <= LYING * LYING) odd += areas[f / 3];
      for (let k = f; k < f + 3; k++) {
        const h = highAt[spot[corners[k]]];
        if (h < low) low = h;
        if (h > high) high = h;
      }
    }
    this.inwards = inwards / area;
    if (odd > SIMPLE * area || high - low < 1e-6) return false;
    // How much longer the outline is than the axis, step by step: as it is on the whole of the ring there.
    lengths.fill(0);
    weights.fill(0);
    const by = (STEPS - 1e-3) / (high - low);
    for (let i = 0; i < many; i++) {
      const f = Math.floor(walk[i] / 3) * 3;
      const nh = facing[f] * axis[0] + facing[f + 1] * axis[1] + facing[f + 2] * axis[2];
      const a = (highAt[spot[corners[f]]] - low) * by;
      const b = (highAt[spot[corners[f + 1]]] - low) * by;
      const c = (highAt[spot[corners[f + 2]]] - low) * by;
      const from = Math.floor(Math.min(a, b, c));
      const to = Math.floor(Math.max(a, b, c));
      const w = areas[f / 3] / (to - from + 1);
      const longer = w / Math.sqrt(1 - nh * nh);
      for (let step = from; step <= to; step++) {
        lengths[step] += longer;
        weights[step] += w;
      }
    }
    let sum = 0;
    for (let step = 0; step < STEPS; step++) {
      const own = weights[step] > 0 ? lengths[step] / weights[step] : 1;
      lengths[step] = sum;
      weights[step] = own / by;
      sum += own / by;
    }
    for (let i = 0; i < many; i++) {
      const f = Math.floor(walk[i] / 3) * 3;
      for (let k = f; k < f + 3; k++) {
        const s = spot[corners[k]];
        const at = (highAt[s] - low) * by;
        const step = Math.floor(at);
        lengthAt[s] = lengths[step] + weights[step] * (at - step);
      }
    }
    return true;
  }

  /** Goes from facet to facet and writes down for each corner how far round it is, in radians, and how far along the outline, unless that is known (`simple`): so that nothing leaps a whole turn within a facet. */
  private unroll(axis: Readonly<Vec3>, simple: boolean): { torn: boolean; sweep: number } {
    const { walk, many, now, set, turnAt, outAt, lengthAt, arrived, attempt } = this;
    const { corners, places, facing, areas, kinds, spot } = this.built;
    /** What is nearer to the axis than this has no turn of its own. */
    const pole = this.radius * 0.02;
    let torn = false;
    let least = Infinity;
    let most = -Infinity;
    let strides = 0;
    let area = 0;
    for (let i = 0; i < many; i++) {
      const f = Math.floor(walk[i] / 3) * 3;
      // It is measured from a corner that is known already, best from one that has a turn of its own.
      let from = walk[i];
      let known = 0;
      for (let k = f; k < f + 3; k++) {
        const good = set[corners[k]] !== attempt ? 0 : outAt[spot[corners[k]]] > pole ? 2 : 1;
        if (good <= known) continue;
        known = good;
        from = k;
      }
      const door = corners[from];
      const s0 = spot[door];
      if (arrived[s0] !== attempt) {
        arrived[s0] = attempt;
        if (!simple) lengthAt[s0] = 0;
      }
      const turn0 = known ? now[door * 2] : turnAt[s0];
      const length0 = known ? now[door * 2 + 1] : lengthAt[s0];

      const nh = facing[f] * axis[0] + facing[f + 1] * axis[1] + facing[f + 2] * axis[2];
      const slope = Math.sqrt(Math.max(0, 1 - nh * nh));
      const lies = slope <= LYING;
      // On the inside of a ring the outline runs down again.
      const step = lies ? (nh > 0 ? -1 : 1) : (this.looksOut(f) ? 1 : -1) / slope;
      let low = Infinity;
      let high = -Infinity;
      for (let k = f; k < f + 3; k++) {
        const corner = corners[k];
        const s = spot[corner];
        if (set[corner] !== attempt) {
          set[corner] = attempt;
          let length = simple ? lengthAt[s] : length0;
          if (!simple && corner !== door) {
            const at = corner * 3;
            const at0 = door * 3;
            const along = lies ? outAt[s] - outAt[s0] : (places[at] - places[at0]) * axis[0] + (places[at + 1] - places[at0 + 1]) * axis[1] + (places[at + 2] - places[at0 + 2]) * axis[2];
            length += along * step;
            if (arrived[s] !== attempt) {
              arrived[s] = attempt;
              lengthAt[s] = length;
            } else if (Math.abs(lengthAt[s] - length) < 0.02 + 0.3 * Math.abs(length - length0)) length = lengthAt[s];
          }
          now[corner * 2] = outAt[s] > pole ? turnAt[s] + TURN * Math.round((turn0 - turnAt[s]) / TURN) : turn0;
          now[corner * 2 + 1] = length;
        }
        const turn = now[corner * 2];
        if (turn < low) low = turn;
        if (turn > high) high = turn;
      }
      if (high - low > Math.PI && kinds[f / 3] === BOUND) torn = true;
      else {
        strides += (high - low) * areas[f / 3];
        area += areas[f / 3];
      }
      if (low < least) least = low;
      if (high > most) most = high;
      if (kinds[f / 3] !== LOOSE) continue;
      // The tip of a facet that is nobody else's points to the middle of the side across from it.
      for (let k = 0; k < 3; k++) if (outAt[spot[corners[f + k]]] <= pole) now[corners[f + k] * 2] = (now[corners[f + ((k + 1) % 3)] * 2] + now[corners[f + ((k + 2) % 3)] * 2]) / 2;
    }
    this.stride = strides / (area || 1);
    return { torn, sweep: most - least };
  }

  /** Where a skin that has no seam is best folded: at one of its edges, so that few facets lie across the fold. */
  private fold(): number {
    const { walk, many, outAt, turnAt, radius } = this;
    const { corners, spot } = this.built;
    for (let i = 0; i < many; i++) if (outAt[spot[corners[walk[i]]]] > radius * 0.5) return turnAt[spot[corners[walk[i]]]];
    return 0;
  }

  /** Makes metres of the turns. With a fold the picture goes up one side of it and comes back down the other: so it does on an arch, and round a skin that has no seam. */
  private close(fold: number | null): void {
    const { walk, many, now, set, attempt, radius } = this;
    const { corners } = this.built;
    /** A corner this near to the fold is taken to be on it, so that the facets there begin with it. */
    const near = this.stride * 0.4;
    for (let i = 0; i < many; i++) {
      const f = Math.floor(walk[i] / 3) * 3;
      for (let k = f; k < f + 3; k++) {
        const corner = corners[k];
        if (set[corner] !== attempt) continue;
        set[corner] = 0;
        let turn = now[corner * 2];
        if (fold !== null) {
          turn = Math.abs(turn - fold - TURN * Math.round((turn - fold) / TURN));
          if (turn < near) turn = 0;
          if (turn > Math.PI - near) turn = Math.PI;
        }
        now[corner * 2] = turn * radius;
      }
    }
  }

  /**
   * How much the picture is drawn out and squeezed, as it is being tried, over
   * the whole of the skin, and how far its rows are from level, if it has any
   * (`turned`: they run along it rather than across): 0 is true to size
   * everywhere. Finds too how much of the sheet is covered.
   */
  private drawnOut(rule: Rule, turned: boolean): number {
    const { walk, now, many } = this;
    const { corners, places, facing, areas } = this.built;
    let cost = 0;
    let area = 0;
    let covered = 0;
    let left = Infinity;
    let right = -Infinity;
    let low = Infinity;
    let high = -Infinity;
    for (let i = 0; i < many; i++) {
      const f = Math.floor(walk[i] / 3) * 3;
      const a = corners[f];
      const b = corners[f + 1];
      const c = corners[f + 2];
      for (let k = f; k < f + 3; k++) {
        const u = now[corners[k] * 2];
        const v = now[corners[k] * 2 + 1];
        if (u < left) left = u;
        if (u > right) right = u;
        if (v < low) low = v;
        if (v > high) high = v;
      }
      const bx = places[b * 3] - places[a * 3];
      const by = places[b * 3 + 1] - places[a * 3 + 1];
      const bz = places[b * 3 + 2] - places[a * 3 + 2];
      const cx = places[c * 3] - places[a * 3];
      const cy = places[c * 3 + 1] - places[a * 3 + 1];
      const cz = places[c * 3 + 2] - places[a * 3 + 2];
      const bu = now[b * 2] - now[a * 2];
      const bv = now[b * 2 + 1] - now[a * 2 + 1];
      const cu = now[c * 2] - now[a * 2];
      const cv = now[c * 2 + 1] - now[a * 2 + 1];
      covered += Math.abs(bu * cv - bv * cu) / 2;
      // From the squares of the sides, on the skin and on the picture.
      const bb = bx * bx + by * by + bz * bz;
      const bc = bx * cx + by * cy + bz * cz;
      const cc = cx * cx + cy * cy + cz * cz;
      const ee = bu * bu + bv * bv;
      const ef = bu * cu + bv * cv;
      const ff = cu * cu + cv * cv;
      const square = bb * cc - bc * bc;
      const w = areas[f / 3];
      area += w;
      if (square < 1e-18) continue;
      const both = (ee * cc - 2 * ef * bc + ff * bb) / square;
      const surface = (ee * ff - ef * ef) / square;
      const apart = Math.sqrt(Math.max(0, both * both - 4 * surface));
      cost += w * Math.min(3, (Math.abs(Math.log((both + apart) / 2 + 1e-6)) + Math.abs(Math.log((both - apart) / 2 + 1e-6))) / 2);
      if (rule.runs !== "up") continue;
      // The way over the facet that stays in one place across the picture: it should go straight up the slope.
      const s = turned ? cv : cu;
      const t = turned ? bv : bu;
      const x = s * bx - t * cx;
      const y = s * by - t * cy;
      const z = s * bz - t * cz;
      const slope = Math.sqrt(Math.max(0, 1 - facing[f + 1] * facing[f + 1]));
      const straight = Math.abs(y) / (Math.sqrt(x * x + y * y + z * z) * slope + 1e-9);
      cost += w * ASKEW * Math.max(0, 1 - straight) * Math.min(1, slope / SLOPE);
    }
    this.covers = covered / ((right - left) * (high - low) || 1);
    return cost / (area || 1);
  }
}

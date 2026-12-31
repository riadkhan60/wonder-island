/**
 * How everybody follows Milo in Friendship Field.
 *
 * Nobody marches in formation. While he runs, each of them only wants to be
 * somewhere in a wide fan beside and behind him, not further off than suits
 * their size, and takes over his speed a moment later the further they are
 * from him; so they stream after him, and a start or a turn runs through all
 * of them like a wave. When he stands, everybody is given a place round him
 * once, goes there, looks at him and stays put.
 *
 * Nobody has a solid body. Whoever is in his way steps aside before he is
 * there, and nobody can hold him up. They keep out of each other and go round
 * the balloon, and they stay on the grass: when he goes down to the sea they
 * wait for him as near to it as they all have room.
 *
 * Only for the drawing: one `go` for every picture.
 */
import { PLAYER } from "@/game/config/player";
import { TAU, angleDelta, clamp, expDamp, smoothstep } from "@/game/core/math";
import { WORLD_IDS, type Point2, type Point3, type WorldId } from "@/game/world/types";
import { Apart } from "./apart";
import { FIELD, FIELD_START, FIELD_WORLD, MILOS_LIGHT, OBSTACLES } from "./fieldPlaces";
import { FLIERS, RADII, WALKERS, leastWalking, ringPlaces, rowsBehind, shapePlaces, type Body, type ShapeName } from "./formations";
import { rippleAt, type Hop } from "./party";

/** Something that everybody does together because Milo has called for it; `yaw` is where the camera looked when he did. Of a shape it is told which, and where its middle is. */
export interface Call {
  kind: "line" | "shape" | "hug";
  at: number;
  yaw: number;
  shape?: ShapeName;
  middle?: Point2;
}

/** What they have to know of what goes on in the field. */
export interface Told {
  now: number;
  /** When each family came running, or null if it has not yet. */
  came: Readonly<Record<WorldId, number | null>>;
  call: Call | null;
  /** When he last called hooray. */
  cheered: number;
  hops: readonly Hop[];
  tapped: { who: string; at: number } | null;
  /** Since when they have been dozing off, or null while they are awake; and when he last woke them. */
  dozes: number | null;
  woke: number;
  /** Which way the camera looks. */
  view: Readonly<{ yaw: number }>;
}

export interface Follower {
  who: string;
  world: WorldId;
  /** Not before their family has come. */
  here: boolean;
  /** Whether flowers open where they are: once they have come up to Milo. On its way to him only the first of a family leaves some, so that every family brings a path of flowers and the rest of the field is his. */
  sows: boolean;
  /** The feet or, for a dragonfly, the middle of her. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** How fast they go, in metres a second. */
  speed: number;
  /** So high off the ground they are, bouncing along; and so high in a hop for joy. */
  bounce: number;
  hop: number;
  /** How far they have their arms up, and how fast asleep they are, both from 0 to 1. */
  lift: number;
  asleep: number;
}

/** The crowd moves on in steps no longer than this, however slow the pictures come. */
const STEP = 1 / 40;

/** Milo as they see him: how quickly they notice how fast he goes and which way, and from when on he stands. */
const EYES = { speed: 12, turn: 7, turns: 7, goes: 0.8, stands: 0.5, after: 0.12 } as const;
/** So far back they remember how he went, in so many pieces of this length. */
const MEMORY = { every: 1 / 60, long: 120 } as const;

/**
 * The fan they run in: half as wide as this to either side of straight
 * behind, in radians; how close they are in it; how much room he has; how
 * fast a change of his runs through them; how strongly they are drawn into
 * it, sideways too, and how fast at the most.
 */
const FAN = { half: 1.62, close: 0.6, room: 0.95, wave: 22, pull: 2.4, sideways: 5, most: 3.8, further: 0.4 } as const;
/** How strongly they are drawn to their place when he stands, how fast they go there, and how much faster for every metre they are off all the others. */
const HOME = { pull: 4, most: 5.8, further: 0.45 } as const;
/** So far he can go from the middle of them before they come after him: running, and even if he only creeps. */
const LEAVES = { running: 1.05, creeping: 1.6, speed: 1.2 } as const;
/** How fast they can go at the most: near him, and when they have been left far behind. */
const FASTEST = { near: 10, far: 13.5, from: 18, to: 40 } as const;
/** How quickly they change how fast they go. */
const NIMBLE = 8;

/** The lane they make for him: how far ahead of him it begins, how much wider than he is, and how quickly they are out of it. */
const LANE = { ahead: 4.4, behind: 0.3, room: 0.32, quick: 7, speed: 1 } as const;
/** Nobody comes nearer to him than this, whatever happens, nor in a hug, so that he is still to be seen in the middle of it; and nobody's place is nearer to him than this: round him outside of his ring of light, in a shape a little nearer, for there everybody is needed where they are. */
const TOUCH = 0.12;
const HUGGED = 0.42;
const AWAY = { round: MILOS_LIGHT - PLAYER.radius, shape: 0.6 } as const;

/** They go round whatever stands in their way: so many seconds before they are there, and at least so far off. */
const ROUND_IT = { sooner: 0.45, room: 0.35 } as const;
/** On the way to their place they squeeze past those who are in theirs already: how slim they make themselves, how near to their place they stop doing so, as shares of their width, and how quickly. */
const SQUEEZE = { slim: 0.25, from: 1.6, to: 0.4, quick: 7 } as const;

/** How fast they turn: gently, and never faster than so many radians in a second; and from which speed on they look where they go. */
const TURNS = { gentle: 9, most: 9, looks: 0.9 } as const;

/** They bounce along: how long a bounce is for the smallest and how much longer for bigger ones, how high it is, and from which speed on. */
const BOUNCE = { long: 0.95, longer: 1.7, low: 0.09, high: 0.2, from: 0.15, full: 3 } as const;
/** So near to him they have come up to him: nobody's place round him is further off. */
const MET = 15;
/** Whoever goes slower than this, in metres a second, is not heard to go; and from this speed on their feet are heard in full. */
const FEET = { from: 0.3, full: 2.6 } as const;
/** Three hops and a cheer: how high and how long each hop is, and how much later for whoever is further off. */
export const CHEER = { hops: 3, high: 0.55, time: 0.56, later: 0.02, own: 0.12, up: 0.2, down: 0.35 } as const;
/** Two little hops for whoever has been tapped. */
const TAPPED = { hops: 2, high: 0.45, time: 0.42 } as const;

/** A hug: a step back first, for so long and so far, and then so far in; and how far their arms are out. */
const HUG = { back: 0.55, out: 0.75, in: 2.4, arms: 0.8 } as const;
/** How fast they go in a ring dance, in metres a second along their ring. */
const DANCE = 1.1;

/** How they doze off, one by one, and wake up, those near him first. */
const DOZE = { own: 3.6, falls: 0.9, wakes: 0.35, later: 0.045, wakesOwn: 0.2 } as const;

/** They come from so far away, from the edge of the plain, each family from a side of its own; nobody appears nearer to Milo than this. */
const COMES = { from: 74, first: 0.06, apart: 0.95, clear: 45 } as const;

/** Where the dragonflies fly: how far round him from straight away from the camera, so that they never come between the two; how far off and how high; how quickly they follow and how fast they dart when they are `near` that place already, and how they bob. */
const AIR: readonly { way: number; far: number; high: number }[] = [
  { way: 0.95, far: 5.4, high: 3.9 },
  { way: -0.95, far: 5.8, high: 4.5 },
  { way: 1.95, far: 6.6, high: 4.8 },
  { way: -1.95, far: 6.2, high: 4.2 },
];
const FLIES = { follows: 4.4, darts: 18, near: 5, turns: 2.2, bob: 0.22, beat: 1.3 } as const;

/** How near somebody has to be to be the one who says their name, and how much nearer than the one before. */
const NEAR = { within: 3.4, sooner: 0.4 } as const;

const EVERYBODY: readonly Body[] = [...WALKERS, ...FLIERS];
const ROWS = rowsBehind();
/** How much of all the room they need is taken by those before each of them and themselves: so far out they may be. */
const WITHIN = (() => {
  let sum = 0;
  return Float64Array.from(RADII, (radius) => (sum += Math.PI * radius * radius));
})();

/** All of them round him need so much room to every side. */
const ROOM = 10.3;

/** How long a way is; `Math.hypot` does the same, but takes several times as long, and this is asked for thousands of times a second. */
const long = (x: number, z: number): number => Math.sqrt(x * x + z * z);

/** The same spot, or the one nearest to it that is so near to the middle of the field. */
function inland<Spot extends { x: number; z: number }>({ x, z }: Point2, most: number, out: Spot): Spot {
  const share = Math.min(1, most / (long(x, z) || 1));
  out.x = x * share;
  out.z = z * share;
  return out;
}

/** Where the middle of a shape is when he calls for it here: he himself, or by the sea the spot nearest to him that leaves all of it on the grass. */
export function middleOf(shape: ShapeName, milo: Point2): Point2 {
  const wide = Math.max(...shapePlaces(shape).map((place, i) => long(place.x, place.z) + RADII[i]));
  return inland(milo, FIELD.roam - wide, { x: 0, z: 0 });
}

/** Puts somebody who is nearer to this spot than that so far off, on the side where they are. Tells whether they were. */
function pushOut(x: Float64Array, z: Float64Array, i: number, from: Point2, least: number): boolean {
  let [dx, dz] = [x[i] - from.x, z[i] - from.z];
  let far = long(dx, dz);
  if (far >= least) return false;
  if (far < 1e-3) [dx, dz, far] = [Math.sin(i), Math.cos(i), 1];
  x[i] = from.x + (dx / far) * least;
  z[i] = from.z + (dz / far) * least;
  return true;
}

/** Milo, as the crowd sees him. */
class Lead {
  x = NaN;
  z = NaN;
  vx = 0;
  vz = 0;
  /** Which way he goes: he keeps it when he stands. */
  way = Math.PI;
  /** For how long he has stood. */
  still = 0;
  /** Which way he went lately and how fast, the latest first from `at` on, once round. */
  private readonly past = new Float64Array(3 * MEMORY.long);
  private at = 0;
  private since = 0;
  /** The very way he went: a spot every so often, the latest first from `last` on. */
  private readonly spots = new Float64Array(2 * TRAIL.long);
  private last = 0;
  private many = 0;

  get speed(): number {
    return long(this.vx, this.vz);
  }

  go(x: number, z: number, yaw: number, dt: number): void {
    const far = long(x - this.x, z - this.z);
    // The first time, or when he has been put somewhere else: he did not run there.
    const jumps = !(far < Math.max(1, 30 * dt));
    this.vx = jumps ? 0 : expDamp(this.vx, (x - this.x) / dt, EYES.speed, dt);
    this.vz = jumps ? 0 : expDamp(this.vz, (z - this.z) / dt, EYES.speed, dt);
    if (Number.isNaN(this.x)) this.way = yaw;
    if (jumps) {
      this.many = 0;
      // As if he had always stood there.
      for (let i = 0; i < MEMORY.long; i++) this.past.set([0, 0, this.way], 3 * i);
    }
    this.x = x;
    this.z = z;
    const { speed } = this;
    if (speed > EYES.goes) {
      const turn = angleDelta(this.way, Math.atan2(this.vx, this.vz)) * (1 - Math.exp(-EYES.turn * dt));
      this.way += clamp(turn, -EYES.turns * dt, EYES.turns * dt);
    }
    this.still = speed < EYES.stands ? this.still + dt : 0;
    for (this.since += dt; this.since >= MEMORY.every; this.since -= MEMORY.every) this.remember();
    this.mark();
  }

  private remember(): void {
    this.at = (this.at + MEMORY.long - 1) % MEMORY.long;
    this.past.set([this.vx, this.vz, this.way], 3 * this.at);
  }

  /** How he went so many seconds ago: how fast to either side, and which way. */
  ago(seconds: number, out: { vx: number; vz: number; way: number }): void {
    const i = 3 * ((this.at + Math.min(MEMORY.long - 1, Math.round(seconds / MEMORY.every))) % MEMORY.long);
    out.vx = this.past[i];
    out.vz = this.past[i + 1];
    out.way = this.past[i + 2];
  }

  private mark(): void {
    const { spots } = this;
    if (this.many > 0 && long(this.x - spots[2 * this.last], this.z - spots[2 * this.last + 1]) < TRAIL.every) return;
    this.last = (this.last + TRAIL.long - 1) % TRAIL.long;
    spots[2 * this.last] = this.x;
    spots[2 * this.last + 1] = this.z;
    this.many = Math.min(TRAIL.long, this.many + 1);
  }

  /** From here on he leaves a new trail. */
  startsTrail(): void {
    this.many = 0;
    this.mark();
  }

  /** Where he was so many metres ago, and which way he went there; false if he has not come so far yet. */
  behind(metres: number, out: { x: number; z: number; way: number }): boolean {
    const { spots, last, many } = this;
    // From him to the last spot, and then from spot to spot.
    const first = long(this.x - spots[2 * last], this.z - spots[2 * last + 1]);
    const steps = Math.max(0, (metres - first) / TRAIL.every);
    const i = Math.floor(steps);
    if (i + 1 >= many) return false;
    const [a, b] = [2 * ((last + i) % TRAIL.long), 2 * ((last + i + 1) % TRAIL.long)];
    const t = steps - i;
    out.x = spots[a] + (spots[b] - spots[a]) * t;
    out.z = spots[a + 1] + (spots[b + 1] - spots[a + 1]) * t;
    // Which way he went is told by a longer piece: one spot to the next is too short a step for that.
    const c = 2 * ((last + Math.min(many - 1, i + 3)) % TRAIL.long);
    out.way = Math.atan2(spots[a] - spots[c], spots[a + 1] - spots[c + 1]);
    return true;
  }
}

/** The way he went is kept in spots so far apart, and so many of them: longer than the longest line. */
const TRAIL = { every: 0.3, long: 640 } as const;

type Doing = "round" | "fan" | "line" | "shape";

/** How many of their own family come before each of them. */
const NTH: readonly number[] = EVERYBODY.map((body, i) => EVERYBODY.slice(0, i).filter((other) => other.who.world === body.who.world).length);

/** Where somebody comes from: the edge of the plain, together with their family. */
function edgeFor(i: number, milo: Point2): Point2 {
  // The first of them from nearly straight ahead, where the camera looks as he comes; the others from further and further round, from the right and from the left in turn.
  const nth = WORLD_IDS.indexOf(EVERYBODY[i].who.world);
  let way = FIELD_START.yaw + COMES.first + ((nth % 2 === 1 ? -1 : 1) * Math.ceil(nth / 2) * TAU) / WORLD_IDS.length;
  // Nobody pops up right beside him: if he is over there, they come from the other side.
  if (long(COMES.from * Math.sin(way) - milo.x, COMES.from * Math.cos(way) - milo.z) < COMES.clear) way += Math.PI;
  const [off, round] = [COMES.apart * Math.sqrt(NTH[i]), NTH[i] * 2.4];
  return { x: COMES.from * Math.sin(way) + off * Math.sin(round), z: COMES.from * Math.cos(way) + off * Math.cos(round) };
}

export class FieldCrowd {
  /** Everybody, those on foot first, from those nearest to Milo at rest to those furthest off. */
  readonly figures: readonly Follower[];
  private readonly byName: ReadonlyMap<string, Follower>;
  /** Milo himself; and the spot they follow, which is where he is, but never so near to the sea that they would not all have room round it. */
  private readonly him = new Lead();
  private readonly lead = new Lead();
  private readonly apart = new Apart(RADII);

  private readonly x = new Float64Array(WALKERS.length);
  private readonly z = new Float64Array(WALKERS.length);
  private readonly vx = new Float64Array(WALKERS.length);
  private readonly vz = new Float64Array(WALKERS.length);
  /** How much of their width each of them takes up just now: 0 for whoever has not come yet. */
  private readonly slim = new Float64Array(WALKERS.length);
  private readonly wasX = new Float64Array(WALKERS.length);
  private readonly wasZ = new Float64Array(WALKERS.length);
  /** How far they have bounced along, in bounces. */
  private readonly stride = Float64Array.from(WALKERS, (body) => body.own);

  /** What they are doing: nothing yet, before they have been told anything. */
  private doing: Doing | null = null;
  /** The place that each has been given, round the spot where Milo stood; for a dance, in which ring it is. */
  private readonly placeX = new Float64Array(WALKERS.length);
  private readonly placeZ = new Float64Array(WALKERS.length);
  private ring: readonly number[] = [];
  private middle: Point2 = { x: 0, z: 0 };
  /** How far the outermost of those places is from there. */
  private reach = 0;
  /** The call they are answering. */
  private call: Call | null = null;

  private readonly then = { vx: 0, vz: 0, way: 0 };
  private readonly spot = { x: 0, z: 0, way: 0 };

  constructor() {
    this.figures = EVERYBODY.map(({ who }): Follower => ({ who: who.id, world: who.world, here: false, sows: false, x: 0, y: 0, z: 0, yaw: 0, speed: 0, bounce: 0, hop: 0, lift: 0, asleep: 0 }));
    this.byName = new Map(this.figures.map((figure) => [figure.who, figure]));
  }

  at(id: string): Follower {
    const figure = this.byName.get(id);
    if (!figure) throw new Error(`Nobody in the field is called ${id}`);
    return figure;
  }

  /** What there is to be heard of their feet: how many of all who have any are on their way, from 0 to 1, and how fast those go, in metres a second. */
  get feet(): { many: number; pace: number } {
    let [many, all] = [0, 0];
    for (let i = 0; i < WALKERS.length; i++) {
      const { here, speed } = this.figures[i];
      if (!here || speed <= FEET.from) continue;
      const heard = smoothstep(FEET.from, FEET.full, speed);
      many += heard;
      all += heard * speed;
    }
    return { many: many / WALKERS.length, pace: many > 0 ? all / many : 0 };
  }

  /** Who is nearest to him and near enough to talk to; whoever was before keeps the word until somebody is clearly nearer. */
  nearest(milo: Point2, before: string | null): string | null {
    let nearest: string | null = null;
    let least: number = NEAR.within;
    let kept = Infinity;
    for (const one of this.figures) {
      if (!one.here) continue;
      const far = long(one.x - milo.x, one.z - milo.z);
      if (one.who === before && far < NEAR.within + NEAR.sooner) kept = far;
      if (far < least) [nearest, least] = [one.who, far];
    }
    return kept <= least + NEAR.sooner ? before : nearest;
  }

  /** Puts everybody who is here where they belong round Milo, at once. */
  settle(told: Told, milo: Point2): void {
    this.gather();
    for (let i = 0; i < WALKERS.length; i++) {
      if (this.slim[i] === 0) continue;
      this.slim[i] = 1;
      this.x[i] = this.placeX[i];
      this.z[i] = this.placeZ[i];
      this.vx[i] = this.vz[i] = 0;
      this.figures[i].yaw = Math.atan2(milo.x - this.x[i], milo.z - this.z[i]);
    }
    for (let k = 0; k < FLIERS.length; k++) this.hover(k, told, Infinity);
    this.show();
  }

  /** Everybody on to this moment, `dt` seconds after the last one. */
  go(told: Told, milo: Point3 & { yaw: number }, dt: number): void {
    const { him, lead, spot } = this;
    this.welcome(told, milo);
    // Where a browser's clock ticks only now and then, two pictures may come at the same moment: nobody can have gone anywhere.
    if (dt <= 0) return;
    const [fromX, fromZ] = [Number.isNaN(him.x) ? milo.x : him.x, Number.isNaN(him.z) ? milo.z : him.z];
    const steps = Math.max(1, Math.ceil(dt / STEP));
    // Put somewhere else he is there at once, and has not run there in steps.
    const jumps = long(milo.x - fromX, milo.z - fromZ) > Math.max(1, 30 * dt);
    this.wasX.set(this.x);
    this.wasZ.set(this.z);
    for (let k = 1; k <= steps; k++) {
      const t = jumps ? 1 : k / steps;
      him.go(fromX + (milo.x - fromX) * t, fromZ + (milo.z - fromZ) * t, milo.yaw, dt / steps);
      inland(him, FIELD.roam - ROOM, spot);
      lead.go(spot.x, spot.z, milo.yaw, dt / steps);
      this.step(told, dt / steps);
    }
    for (let k = 0; k < FLIERS.length; k++) this.hover(k, told, dt);
    this.manners(told, dt);
    this.show();
  }

  /** Whoever's family has come starts out at the edge of the plain. */
  private welcome(told: Told, milo: Point2): void {
    this.figures.forEach((figure, i) => {
      if (figure.here || told.came[figure.world] === null) return;
      figure.here = true;
      figure.sows = NTH[i] === 0;
      const { x, z } = edgeFor(i, milo);
      figure.yaw = Math.atan2(milo.x - x, milo.z - z);
      figure.x = x;
      figure.z = z;
      if (i < WALKERS.length) {
        [this.x[i], this.z[i], this.slim[i]] = [x, z, 1];
        [this.wasX[i], this.wasZ[i]] = [x, z];
      }
      this.ground(figure, i);
    });
  }

  private ground(figure: Follower, i: number): void {
    figure.y = FIELD_WORLD.groundHeight(figure.x, figure.z) + (i < WALKERS.length ? 0 : AIR[i - WALKERS.length].high);
  }

  // -------------------------------------------------------------------------
  // Where they want to be
  // -------------------------------------------------------------------------

  /** Gives everybody a place round him. */
  private gather(): void {
    const { lead } = this;
    this.doing = "round";
    this.middle = { x: lead.x, z: lead.z };
    this.take(ringPlaces(this.whereFrom(), this.middle, this.givePlaces));
  }

  /** Where they all are; whoever has not come yet will come from the edge of the plain. */
  private whereFrom(): Point2[] {
    return WALKERS.map((_, i) => (this.slim[i] > 0 ? { x: this.x[i], z: this.z[i] } : edgeFor(i, this.him)));
  }

  /** Gives everybody a place in a shape, its top the way the camera looks. */
  private shape({ yaw, shape = "heart", middle = middleOf(shape, this.him) }: Call): void {
    const places = shapePlaces(shape);
    this.doing = "shape";
    this.middle = middle;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    // The picture's up is where the camera looks, its right is on the camera's right.
    const from = this.whereFrom().map(({ x, z }) => {
      const [dx, dz] = [x - middle.x, z - middle.z];
      return { x: -dx * cos + dz * sin, z: -dx * sin - dz * cos };
    });
    const given = leastWalking(from, places);
    this.ring = given.map((place) => places[place].ring ?? -1);
    const x = Float64Array.from(given, (place) => middle.x - places[place].x * cos - places[place].z * sin);
    const z = Float64Array.from(given, (place) => middle.z + places[place].x * sin - places[place].z * cos);
    // Somebody a little wider than their place needs a little more room, and where the balloon is in the way they stand beside it.
    for (let k = 0; k < 8; k++) {
      this.givePlaces(x, z);
      this.apart.push(x, z, 0.8);
    }
    this.take(Array.from(x, (at, i) => ({ x: at, z: z[i] })));
  }

  /** Nobody is given a place in the balloon or right where he stands himself. */
  private readonly givePlaces = (x: Float64Array, z: Float64Array): boolean => {
    const moved = this.keep(x, z);
    const { him } = this;
    const away = PLAYER.radius + (this.doing === "shape" ? AWAY.shape : AWAY.round);
    let near = false;
    for (let i = 0; i < x.length; i++) near = pushOut(x, z, i, him, away + RADII[i]) || near;
    return moved || near;
  };

  private take(places: readonly Point2[]): void {
    this.reach = 0;
    places.forEach(({ x, z }, i) => {
      this.placeX[i] = x;
      this.placeZ[i] = z;
      this.reach = Math.max(this.reach, long(x - this.middle.x, z - this.middle.z));
    });
  }

  /** Keeps everybody on the plain and out of what stands on it. Tells whether anybody had to be moved. */
  private keep(x: Float64Array, z: Float64Array): boolean {
    let moved = false;
    for (let i = 0; i < x.length; i++) {
      const out = long(x[i], z[i]);
      const most = FIELD.roam - RADII[i] * 0.5;
      if (out > most) {
        x[i] *= most / out;
        z[i] *= most / out;
        moved = true;
      }
      for (const thing of OBSTACLES) moved = pushOut(x, z, i, thing, thing.radius + RADII[i]) || moved;
    }
    return moved;
  }

  /** What they are doing from now on. */
  private decide(told: Told): void {
    const { lead } = this;
    if (told.call !== this.call && told.call?.at !== this.call?.at) {
      this.call = told.call;
      if (told.call?.kind === "shape") return this.shape(told.call);
      if (told.call?.kind === "line") {
        this.doing = "line";
        return this.him.startsTrail();
      }
      // Whatever they did before, they are round him again, or after him.
      if (this.doing === "line" || this.doing === "shape" || told.call?.kind === "hug") return this.gather();
    }
    if (this.doing === null) return this.gather();
    if (this.doing === "line" || this.doing === "shape") return;
    if (this.doing === "fan") {
      if (lead.still > EYES.after) this.gather();
      return;
    }
    const gone = long(lead.x - this.middle.x, lead.z - this.middle.z);
    if (gone > LEAVES.creeping || (gone > LEAVES.running && lead.speed > LEAVES.speed)) this.doing = "fan";
  }

  // -------------------------------------------------------------------------
  // How they get there
  // -------------------------------------------------------------------------

  private step(told: Told, dt: number): void {
    this.decide(told);
    const { him, x, z, vx, vz, slim } = this;
    const { speed } = him;
    const [aheadX, aheadZ] = speed > LANE.speed ? [him.vx / speed, him.vz / speed] : [0, 0];
    const wants = { x: 0, z: 0 };
    for (let i = 0; i < WALKERS.length; i++) {
      if (slim[i] === 0) continue;
      wants.x = wants.z = 0;
      const left = this.doing === "fan" ? this.stream(i, wants) : this.doing === "line" ? this.queue(i, wants) : this.goHome(i, told, wants);
      const room = SQUEEZE.slim + (1 - SQUEEZE.slim) * smoothstep(SQUEEZE.from * RADII[i], SQUEEZE.to * RADII[i], left);
      slim[i] = expDamp(slim[i], room, SQUEEZE.quick, dt);
      for (const thing of OBSTACLES) this.goRound(i, thing, thing.radius, wants);
      if (aheadX !== 0 || aheadZ !== 0) this.stepAside(i, aheadX, aheadZ, wants);
      else this.goRound(i, him, PLAYER.radius + TOUCH, wants);
      const far = long(x[i] - him.x, z[i] - him.z);
      const most = FASTEST.near + (FASTEST.far - FASTEST.near) * smoothstep(FASTEST.from, FASTEST.to, far);
      const fast = long(wants.x, wants.z);
      const share = fast > most ? most / fast : 1;
      vx[i] = expDamp(vx[i], wants.x * share, NIMBLE, dt);
      vz[i] = expDamp(vz[i], wants.z * share, NIMBLE, dt);
    }
    const [oldX, oldZ] = [this.oldX, this.oldZ];
    oldX.set(x);
    oldZ.set(z);
    for (let i = 0; i < WALKERS.length; i++) {
      x[i] += vx[i] * dt;
      z[i] += vz[i] * dt;
    }
    for (let k = 0; k < 3; k++) {
      this.apart.push(x, z, 0.6, slim);
      this.keep(x, z);
      this.leaveHimRoom();
    }
    // Whoever has been held up by the others does not go on pushing.
    for (let i = 0; i < WALKERS.length; i++) {
      vx[i] = expDamp(vx[i], (x[i] - oldX[i]) / dt, 10, dt);
      vz[i] = expDamp(vz[i], (z[i] - oldZ[i]) / dt, 10, dt);
    }
  }

  private readonly oldX = new Float64Array(WALKERS.length);
  private readonly oldZ = new Float64Array(WALKERS.length);

  /** After him in the fan. Like the other two it tells how far they still have to go to a place of their own: here they have none. */
  private stream(i: number, wants: { x: number; z: number }): number {
    const { lead, then } = this;
    const [dx, dz] = [this.x[i] - lead.x, this.z[i] - lead.z];
    const far = long(dx, dz) || 1e-3;
    lead.ago(far / FAN.wave, then);
    const least = PLAYER.radius + FAN.room + RADII[i];
    const most = Math.sqrt(least * least + WITHIN[i] / (FAN.half * FAN.close));
    const side = angleDelta(then.way + Math.PI, Math.atan2(dx, dz));
    let out = FAN.pull * (clamp(far, least, most) - far);
    let round = FAN.pull * (clamp(side, -FAN.half, FAN.half) - side) * Math.min(far, FAN.sideways);
    const fast = long(out, round);
    const top = FAN.most + FAN.further * Math.max(0, far - most);
    if (fast > top) {
      out *= top / fast;
      round *= top / fast;
    }
    const [ux, uz] = [dx / far, dz / far];
    wants.x = then.vx + ux * out + uz * round;
    wants.z = then.vz + uz * out - ux * round;
    return 0;
  }

  /** To the place they have been given: round him, not through the middle. */
  private goHome(i: number, told: Told, wants: { x: number; z: number }): number {
    const { him, middle } = this;
    let [px, pz] = [this.placeX[i] - middle.x, this.placeZ[i] - middle.z];
    const home = long(px, pz) || 1e-3;
    let [turnX, turnZ] = [0, 0];
    if (this.doing === "shape" && this.ring[i] >= 0) {
      // In a dance the places themselves go round.
      const way = ((this.ring[i] % 2 === 0 ? 1 : -1) * DANCE) / home;
      const turned = way * (told.now - this.call!.at);
      const [sin, cos] = [Math.sin(turned), Math.cos(turned)];
      [px, pz] = [px * cos + pz * sin, pz * cos - px * sin];
      [turnX, turnZ] = [pz * way, -px * way];
    }
    if (this.call?.kind === "hug") {
      // To him himself: by the sea he does not stand in the middle of them.
      const [hisX, hisZ] = [him.x - middle.x, him.z - middle.z];
      const near = long(px - hisX, pz - hisZ) || 1e-3;
      const off = told.now - this.call.at < HUG.back ? HUG.out : -HUG.in;
      const share = Math.max(0.1, near + off) / near;
      px = hisX + (px - hisX) * share;
      pz = hisZ + (pz - hisZ) * share;
    }
    const [dx, dz] = [this.x[i] - middle.x, this.z[i] - middle.z];
    const far = long(dx, dz) || 1e-3;
    const top = HOME.most + HOME.further * Math.max(0, far - this.reach);
    const goal = long(px, pz);
    const [tx, tz] = [px - dx, pz - dz];
    const left = long(tx, tz) || 1e-3;
    if (far > this.reach + 6 || far < 0.5) {
      // From outside straight there.
      const fast = Math.min(HOME.pull * left, top);
      wants.x = (tx / left) * fast;
      wants.z = (tz / left) * fast;
      return left;
    }
    let out = HOME.pull * (goal - far);
    let round = HOME.pull * angleDelta(Math.atan2(dx, dz), Math.atan2(px, pz)) * far;
    const fast = long(out, round);
    if (fast > top) {
      out *= top / fast;
      round *= top / fast;
    }
    const [ux, uz] = [dx / far, dz / far];
    wants.x = turnX + ux * out + uz * round;
    wants.z = turnZ + uz * out - ux * round;
    return left;
  }

  /** Two by two after him, on the way he went; whoever's turn it is not yet waits where they are. */
  private queue(i: number, wants: { x: number; z: number }): number {
    const { him, spot } = this;
    const { behind, side } = ROWS[i];
    if (!him.behind(behind, spot)) return 0;
    const [tx, tz] = [spot.x - Math.cos(spot.way) * side - this.x[i], spot.z + Math.sin(spot.way) * side - this.z[i]];
    const left = long(tx, tz) || 1e-3;
    const fast = Math.min(HOME.pull * left, HOME.most + HOME.further * left);
    // As fast as he goes, for the place itself goes on along the way.
    const { speed } = him;
    const along = Math.min(1, 1.5 / left);
    wants.x = (tx / left) * fast + Math.sin(spot.way) * speed * along;
    wants.z = (tz / left) * fast + Math.cos(spot.way) * speed * along;
    return left;
  }

  /** Round something that stands in their way: whatever would take them into it takes them past it. */
  private goRound(i: number, thing: Point2, radius: number, wants: { x: number; z: number }): void {
    const [dx, dz] = [this.x[i] - thing.x, this.z[i] - thing.z];
    const far = long(dx, dz);
    const least = radius + RADII[i];
    const soon = ROUND_IT.room + ROUND_IT.sooner * long(this.vx[i], this.vz[i]);
    if (far > least + soon || far < 1e-3) return;
    const [ux, uz] = [dx / far, dz / far];
    const into = -(wants.x * ux + wants.z * uz);
    if (into <= 0) return;
    const past = wants.x * uz - wants.z * ux;
    // Somebody who would get past it anyway need not mind it.
    if (Math.abs(past) * far > (into + Math.abs(past)) * least * 1.2) return;
    const side = Math.abs(past) > 0.02 * into ? Math.sign(past) : WALKERS[i].own > 0.5 ? 1 : -1;
    const share = into * Math.min(1, 1.5 * (1 - (far - least) / soon));
    wants.x += share * (ux + side * uz);
    wants.z += share * (uz - side * ux);
  }

  /** Out of the way he is going. */
  private stepAside(i: number, aheadX: number, aheadZ: number, wants: { x: number; z: number }): void {
    const { him } = this;
    const [dx, dz] = [this.x[i] - him.x, this.z[i] - him.z];
    const ahead = dx * aheadX + dz * aheadZ;
    if (ahead < -LANE.behind || ahead > LANE.ahead) return;
    const beside = dx * aheadZ - dz * aheadX;
    const missing = RADII[i] + PLAYER.radius + LANE.room - Math.abs(beside);
    if (missing <= 0) return;
    const side = Math.abs(beside) > 0.05 ? Math.sign(beside) : WALKERS[i].own > 0.5 ? 1 : -1;
    const push = side * LANE.quick * Math.min(1, 1.6 * missing) * (1 - (0.55 * Math.max(0, ahead)) / LANE.ahead);
    wants.x += aheadZ * push;
    wants.z -= aheadX * push;
  }

  /** Whatever happens, nobody stands in him. */
  private leaveHimRoom(): void {
    const { him, x, z, slim } = this;
    const least = PLAYER.radius + (this.call?.kind === "hug" && him.still > 0 ? HUGGED : TOUCH);
    for (let i = 0; i < WALKERS.length; i++) if (slim[i] > 0) pushOut(x, z, i, him, RADII[i] + least);
  }

  // -------------------------------------------------------------------------
  // How they carry themselves
  // -------------------------------------------------------------------------

  /** A dragonfly on her way to where she flies, near him. */
  private hover(k: number, { now, view }: Told, dt: number): void {
    const figure = this.figures[WALKERS.length + k];
    if (!figure.here) return;
    const { him } = this;
    const { way, far, high } = AIR[k];
    const at = view.yaw + way;
    const [toX, toZ] = [him.x + far * Math.sin(at), him.z + far * Math.cos(at)];
    const [wasX, wasZ] = [figure.x, figure.z];
    const share = 1 - Math.exp(-FLIES.follows * dt);
    const left = long(toX - wasX, toZ - wasZ);
    // From far away she comes as fast as the others and no faster. Near him she would fall behind then, and into the picture of him, while the camera turns as he runs.
    const step = Math.min(1, ((left < FLIES.near ? FLIES.darts : FASTEST.far) * dt) / (left * share || 1)) * share;
    figure.x += (toX - wasX) * step;
    figure.z += (toZ - wasZ) * step;
    const speed = Number.isFinite(dt) ? long(figure.x - wasX, figure.z - wasZ) / dt : 0;
    figure.speed = speed;
    figure.y = FIELD_WORLD.groundHeight(figure.x, figure.z) + high + FLIES.bob * Math.sin(now * FLIES.beat * TAU * 0.4 + k * 1.7);
    const looks = speed > TURNS.looks ? Math.atan2(figure.x - wasX, figure.z - wasZ) : Math.atan2(him.x - figure.x, him.z - figure.z);
    figure.yaw += angleDelta(figure.yaw, looks) * (Number.isFinite(dt) ? 1 - Math.exp(-FLIES.turns * dt) : 1);
  }

  private manners(told: Told, dt: number): void {
    const { him } = this;
    const { now, call, tapped } = told;
    this.figures.forEach((figure, i) => {
      if (!figure.here) return;
      const { own } = EVERYBODY[i];
      const walks = i < WALKERS.length;
      if (walks) this.runs(figure, i, told, dt);
      const far = long(figure.x - him.x, figure.z - him.z);
      if (far < MET) figure.sows = true;

      // Hops: with one of his, for joy, or because somebody has tapped them.
      const cheers = now - told.cheered - CHEER.later * far - CHEER.own * own;
      const whole = CHEER.hops * CHEER.time;
      const joy = cheers > 0 && cheers < whole ? CHEER.high * Math.abs(Math.sin((cheers / CHEER.time) * Math.PI)) : 0;
      const mine = tapped?.who === figure.who ? now - tapped.at : -1;
      const answers = mine > 0 && mine < TAPPED.hops * TAPPED.time;
      figure.hop = Math.max(rippleAt(told, figure, now), joy, answers ? TAPPED.high * Math.abs(Math.sin((mine / TAPPED.time) * Math.PI)) : 0);

      // Arms: up for a cheer and for a hello, out for a hug.
      const cheer = cheers > 0 ? Math.min(smoothstep(0, CHEER.up, cheers), smoothstep(whole + CHEER.down, whole, cheers)) : 0;
      const hello = answers ? Math.sin((mine / (TAPPED.hops * TAPPED.time)) * Math.PI) : 0;
      const hug = call?.kind === "hug" ? HUG.arms : 0;
      const wants = Math.max(cheer, hello, hug);
      figure.lift = wants === 0 && figure.lift < 0.005 ? 0 : expDamp(figure.lift, wants, 14, dt);

      // The dragonflies watch over the others while they sleep.
      if (told.dozes !== null && walks) {
        if (now - told.dozes > DOZE.own * own) figure.asleep = Math.min(1, figure.asleep + dt / DOZE.falls);
      } else if (figure.asleep > 0 && now - told.woke > DOZE.later * far + DOZE.wakesOwn * own) {
        figure.asleep = Math.max(0, figure.asleep - dt / DOZE.wakes);
      }
    });
  }

  /** Where they look, and how they bounce along. */
  private runs(figure: Follower, i: number, told: Told, dt: number): void {
    const { him } = this;
    const [goneX, goneZ] = [this.x[i] - this.wasX[i], this.z[i] - this.wasZ[i]];
    const gone = long(goneX, goneZ);
    figure.speed = expDamp(figure.speed, gone / dt, 14, dt);
    if (figure.speed < 0.02) figure.speed = 0;
    const looks =
      figure.speed > TURNS.looks && gone > 0 && !(this.doing === "shape" && this.ring[i] >= 0)
        ? Math.atan2(goneX, goneZ)
        : this.doing === "shape" && this.ring[i] < 0
          ? told.call!.yaw + Math.PI
          : this.doing === "line" && him.behind(ROWS[i].behind, this.spot)
            ? this.spot.way
            : Math.atan2(him.x - this.x[i], him.z - this.z[i]);
    const turn = angleDelta(figure.yaw, looks) * (1 - Math.exp(-TURNS.gentle * dt));
    figure.yaw += clamp(turn, -TURNS.most * dt, TURNS.most * dt);
    this.stride[i] += gone / (BOUNCE.long + BOUNCE.longer * Math.max(0, RADII[i] - 0.3));
    const high = BOUNCE.low + (BOUNCE.high - BOUNCE.low) * WALKERS[i].own;
    figure.bounce = high * smoothstep(BOUNCE.from, BOUNCE.full, figure.speed) * Math.abs(Math.sin(this.stride[i] * Math.PI));
  }

  /** Writes down where everybody on foot is. */
  private show(): void {
    for (let i = 0; i < WALKERS.length; i++) {
      const figure = this.figures[i];
      if (!figure.here) continue;
      figure.x = this.x[i];
      figure.z = this.z[i];
      figure.y = FIELD_WORLD.groundHeight(figure.x, figure.z);
    }
  }
}

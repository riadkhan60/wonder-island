/**
 * Everybody on the sea as they are drawn. Nobody is to be seen while the
 * cloud still sleeps on their island. As it gets up the friends stand on the
 * shore and wave, and hop up one after another; the little ones float off on
 * the cloud's smallest puffs, hop into the cups on Buttercup's wings when Milo
 * flies past, and from there across to their cloud. From then on everybody
 * sits where they belong, and throws up their arms at every Hooray.
 *
 * Only for the drawing: one `go` for every picture, after the parade's.
 */
import { angleDelta, clamp, lerp, smoothstep } from "@/game/core/math";
import { once } from "@/game/core/once";
import type { Point3 } from "@/game/world/types";
import { adriftAt, littleOnesOf } from "./adrift";
import { EXTRAS, GUEST_WORLDS, passengersOf, type GuestWorld, type Passenger } from "./cast";
import type { CloudPlace } from "./parade";
import { PARTY, leapAt } from "./party";
import { RESCUE, type IslandState, type SeaState } from "./rescue";
import { HOME_ISLET, LID, isletHeight, isletOf, wayTo } from "./sea";
import { onCloud, seatsOn, type Seat } from "./seats";
import { sizeOf } from "./sizes";

/** Somewhere, looking some way. */
export interface Standing extends Point3 {
  yaw: number;
}

export interface SeaFigure extends Standing {
  who: string;
  world: GuestWorld;
  /** Under the sleeping cloud, on the shore, in the air on a leap, on the cloud, on a puff that drifts about, or in a cup on her wings. */
  on: "hidden" | "shore" | "leap" | "cloud" | "puff" | "cup";
  /** How big they are drawn: whoever rides in a cup is smaller. */
  size: number;
  /** So high off the ground, for joy. */
  hop: number;
  /** How far their arms are up, from 0 to 1. */
  lift: number;
  /** 1 as their feet touch down, and gone soon after: for soft knees. */
  landed: number;
  /** How big the puff under them is, from 0 to 1. */
  puff: number;
}

/** Where a cup on her wings is just now, with its rim at `y`. */
export type CupPlace = (cup: number, out: Standing) => Standing;

/** Where they wait on their island: so far from its middle, and how far apart. */
const SHORE = { far: 13.6, spread: 1.12, flies: 2.6 } as const;
/** Lola's lambs run after her, so long after each other. */
const AFTER = 0.13;
/** In a cup: how big they are, how far down in it they sit, and how long it takes to hop into it at the most. */
export const CUP = { size: 0.62, down: 0.12, time: 0.95 } as const;
/** From where on the cloud's back the puffs float off, how far they rise on their way, and how far under a cloud's back they begin. */
const FLOATS = { from: 13.5, rises: 2.4, under: 1.2 } as const;
/** How fast they turn to look at him, in radians a second. */
const TURNS = 2.6;
/** For how long their knees are soft. */
const LANDS = 0.4;
/** How they hop for joy: how high, how often and for how long: at a Hooray, on the shore as their cloud gets up, when all of them are together, and how high through a loop. */
const JOY = {
  hooray: { high: 0.6, hops: 2, time: 1 },
  shore: { high: 0.45, hops: 4, time: 1.9 },
  together: { high: 0.4, hops: 5, time: 2.8 },
  loop: 0.35,
} as const;

// ---------------------------------------------------------------------------
// On the shore
// ---------------------------------------------------------------------------

export interface ShorePlace extends Standing {
  who: Passenger;
  flies: boolean;
}

/** Lola's lambs, for the mountain. */
const lambsOf = (world: GuestWorld): readonly Passenger[] => EXTRAS.filter((one) => one.world === world);

function shoreFor(world: GuestWorld): ShorePlace[] {
  const islet = isletOf(world);
  const little = littleOnesOf(world);
  const waiting = [...passengersOf(world).filter((one) => !little.includes(one)), ...lambsOf(world)];
  const flying = new Set(seatsOn(world).filter((seat) => seat.flies).map((seat) => seat.who.id));
  const standing = waiting.filter((one) => !flying.has(one.id));
  const middle = wayTo(islet, HOME_ISLET).yaw;
  const at = (who: Passenger, along: number, up: number): ShorePlace => {
    // Along the shore, from one side of the cloud's place to the other.
    const bearing = middle + along / SHORE.far;
    const [x, z] = [Math.sin(bearing) * SHORE.far, Math.cos(bearing) * SHORE.far];
    return { who, x: islet.x + x, y: isletHeight(islet, x, z) + up, z: islet.z + z, yaw: bearing, flies: up > 0 };
  };
  const wide = standing.reduce((sum, one) => sum + 2 * sizeOf(one).wide * SHORE.spread, 0);
  let along = -wide / 2;
  const places = standing.map((who) => {
    const half = sizeOf(who).wide * SHORE.spread;
    along += 2 * half;
    return at(who, along - half, 0);
  });
  const others = waiting.filter((one) => flying.has(one.id));
  return [...places, ...others.map((who, i) => at(who, (i - (others.length - 1) / 2) * 4.2, SHORE.flies + (i % 2) * 0.8))];
}

const SHORES = Object.fromEntries(GUEST_WORLDS.map((world) => [world, once(() => shoreFor(world))])) as unknown as Readonly<Record<GuestWorld, () => readonly ShorePlace[]>>;

/** Where the friends of an island wait for their cloud, and whoever else hops up with them. */
export const shorePlaces = (world: GuestWorld): readonly ShorePlace[] => SHORES[world]();

// ---------------------------------------------------------------------------
// Everybody
// ---------------------------------------------------------------------------

const flat = (a: Point3, b: Point3): number => Math.hypot(a.x - b.x, a.z - b.z);
const nowhere = (): Standing => ({ x: 0, y: 0, z: 0, yaw: 0 });
/** How high somebody is in a row of so many hops, `t` from 0 to 1. */
const hopping = (t: number, hops: number): number => (t > 0 && t < 1 ? Math.abs(Math.sin(t * hops * Math.PI)) : 0);
/** Arms go up in no time, and come down again before it is over. */
const armsUp = (t: number): number => (t > 0 && t < 1 ? smoothstep(0, 0.12, t) * smoothstep(1, 0.8, t) : 0);

/** Whoever leaps: from where, since when, and for how long; and how far they have to turn on the way, which stays the same way round even where the place they leap to turns itself. */
interface Leap {
  from: Standing;
  at: number;
  time: number;
  turn?: number;
}

/** Who somebody is, and what does not change about them. */
interface Person {
  figure: SeaFigure;
  seat: Seat;
  /** Whoever waits on the shore, and which one after the other they set off; a lamb a little after that. */
  shore: ShorePlace | null;
  turn: number;
  after: number;
  /** Which of the little ones they are, and so which cup they have. */
  little: number | null;
  /** How far behind the others they hop, so that nobody is quite in step: 0 to 1. */
  late: number;
  leap: Leap | null;
}

const [here, there] = [nowhere(), nowhere()];

export class SeaCrowd {
  /** Everybody, island by island. */
  readonly figures: readonly SeaFigure[];
  private readonly people: Readonly<Record<GuestWorld, readonly Person[]>>;
  private readonly byWorld: Readonly<Record<GuestWorld, readonly SeaFigure[]>>;

  constructor() {
    this.people = Object.fromEntries(GUEST_WORLDS.map((world) => [world, peopleOf(world)])) as unknown as Record<GuestWorld, readonly Person[]>;
    this.byWorld = Object.fromEntries(GUEST_WORLDS.map((world) => [world, this.people[world].map((person) => person.figure)])) as unknown as Record<GuestWorld, readonly SeaFigure[]>;
    this.figures = GUEST_WORLDS.flatMap((world) => this.byWorld[world]);
  }

  /** Those of an island. */
  of(world: GuestWorld): readonly SeaFigure[] {
    return this.byWorld[world];
  }

  /** Everybody on to this moment, `dt` seconds after the last one, with their clouds and her cups where they are now. */
  go(sea: SeaState, clouds: Readonly<Record<GuestWorld, CloudPlace>>, cup: CupPlace, dt: number): void {
    for (const world of GUEST_WORLDS) {
      const island = sea.islands[world];
      for (const person of this.people[world]) {
        const { figure } = person;
        if (island.up === null) {
          person.leap = null;
          figure.on = "hidden";
          continue;
        }
        const was = figure.on;
        figure.size = 1;
        figure.puff = 0;
        figure.landed = 0;
        if (person.little === null) this.grown(person, island, sea, clouds[world], dt);
        else this.small(person, person.little, island, sea, clouds[world], cup);
        this.beGlad(person, island, sea);
        // Whoever has just come out from under the cloud was nowhere before.
        if (was === "hidden" && figure.on === "shore") figure.yaw = person.shore!.yaw;
      }
    }
  }

  /** A friend, or whoever else lives there: on the shore, up in one leap, and on their seat. */
  private grown(person: Person, { stage, since }: IslandState, { now, plane }: SeaState, cloud: CloudPlace, dt: number): void {
    const { figure, seat, shore } = person;
    const off = stage === "waking" ? Infinity : stage === "boarding" ? since + (person.turn + 1) * RESCUE.hop + person.after : -Infinity;
    if (now < off) {
      const { x, y, z } = shore!;
      const look = angleDelta(figure.yaw, wayTo(shore!, plane).yaw) * (1 - Math.exp(-4 * dt));
      put(figure, "shore", x, y, z, figure.yaw + clamp(look, -TURNS * dt, TURNS * dt));
      person.leap = null;
      return;
    }
    onCloud(cloud, seat, there);
    if (off === -Infinity) {
      put(figure, "cloud", there.x, there.y, there.z, there.yaw);
      person.leap = null;
      return;
    }
    person.leap ??= { from: { ...shore!, yaw: figure.on === "shore" ? figure.yaw : shore!.yaw }, at: off, time: PARTY.leaps(flat(shore!, there)) };
    this.leapTo(person, there, now, "cloud");
  }

  /** A little one: on its puff, in its cup, and across to the cloud. */
  private small(person: Person, i: number, { up, caught, across }: IslandState, { now }: SeaState, cloud: CloudPlace, cup: CupPlace): void {
    const { figure, seat } = person;
    const world = figure.world;
    const [caughtAt, crosses] = [caught[i], across[i]];
    if (caughtAt === null) {
      this.drift(figure, i, now, up!, here);
      put(figure, "puff", here.x, here.y, here.z, here.yaw);
      figure.puff = 1;
      person.leap = null;
      return;
    }
    if (crosses !== null && now >= crosses) {
      onCloud(cloud, seat, there);
      cup(i, here);
      here.y -= CUP.down;
      const time = PARTY.leaps(flat(here, there));
      if (person.leap?.at !== crosses) person.leap = { from: { ...here }, at: crosses, time };
      // Off her wing while that flies on, and so from wherever it is just now.
      Object.assign(person.leap.from, here);
      const t = this.leapTo(person, there, now, "cloud");
      if (t < 1) figure.size = lerp(CUP.size, 1, smoothstep(0.1, 0.8, t));
      return;
    }
    cup(i, there);
    there.y -= CUP.down;
    if (person.leap === null) {
      const from = { ...adriftAt(world, i, caughtAt), yaw: figure.yaw };
      person.leap = { from, at: caughtAt, time: Math.min(CUP.time, PARTY.leaps(flat(from, there)) * 0.6) };
    }
    const t = this.leapTo(person, there, now, "cup");
    figure.size = lerp(1, CUP.size, smoothstep(0.2, 0.95, t));
    // The puff stays behind and is gone.
    figure.puff = 0;
  }

  /** On its puff: off the cloud's back as that gets up, and then where it drifts. */
  private drift(figure: SeaFigure, i: number, now: number, up: number, out: Standing): void {
    const { world } = figure;
    const islet = isletOf(world);
    const at = adriftAt(world, i, now);
    const gone = clamp((now - up) / RESCUE.gathers, 0, 1);
    const { yaw } = wayTo(islet, at);
    out.x = at.x;
    out.y = at.y;
    out.z = at.z;
    // It looks out from the island, to whoever comes.
    out.yaw = yaw;
    if (gone >= 1) return;
    const t = smoothstep(0, 1, gone);
    out.x = lerp(islet.x + Math.sin(yaw) * FLOATS.from, at.x, t);
    out.z = lerp(islet.z + Math.cos(yaw) * FLOATS.from, at.z, t);
    out.y = lerp(LID.top - FLOATS.under, at.y, t) + FLOATS.rises * 4 * t * (1 - t);
  }

  /** On the leap they are on, to a place that may move; and how far on it they are: 1 when they have landed. */
  private leapTo({ figure, leap }: Person, to: Standing, now: number, on: "cloud" | "cup"): number {
    const { from, at, time } = leap!;
    const t = clamp((now - at) / time, 0, 1);
    if (t >= 1) {
      put(figure, on, to.x, to.y, to.z, to.yaw);
      if (on === "cloud") figure.landed = clamp(1 - (now - at - time) / LANDS, 0, 1);
      return 1;
    }
    leapAt(from, to, t, figure);
    figure.on = "leap";
    const turn = angleDelta(from.yaw, to.yaw);
    leap!.turn = leap!.turn === undefined ? turn : leap!.turn + angleDelta(leap!.turn, turn);
    figure.yaw = from.yaw + leap!.turn * smoothstep(0, 1, t);
    return t;
  }

  /** Hops for joy, and arms in the air. */
  private beGlad({ figure, late, little }: Person, { stage, since, up }: IslandState, { now, cheers, plane, show }: SeaState): void {
    figure.hop = 0;
    figure.lift = 0;
    const glad = ({ high, hops, time }: { high: number; hops: number; time: number }, from: number, share = 1): void => {
      const t = (now - from - late * 0.16) / time;
      figure.hop = Math.max(figure.hop, high * share * hopping(t, hops) * (0.75 + 0.25 * late));
      figure.lift = Math.max(figure.lift, armsUp(t));
    };
    switch (figure.on) {
      case "leap":
        figure.lift = 1;
        return;
      case "shore":
        glad(JOY.shore, up! + 0.35);
        return;
      case "cloud":
        for (const at of cheers) if (now - at < 2) glad(JOY.hooray, at);
        if (show?.kind === "joining" && show.world === figure.world && stage === "joining" && little === null) glad(JOY.together, since + 0.2);
        // Milo looks back, and all of them wave to him.
        if (show?.kind === "parade") glad(JOY.together, show.since + 0.7);
        if (plane.loop > 0) {
          figure.hop = Math.max(figure.hop, JOY.loop * Math.abs(Math.sin((plane.loop * 3 + late * 0.45) * Math.PI)) * Math.sin(plane.loop * Math.PI));
          figure.lift = Math.max(figure.lift, armsUp(plane.loop));
        }
        return;
      default:
    }
  }
}

function put(figure: SeaFigure, on: SeaFigure["on"], x: number, y: number, z: number, yaw: number): void {
  figure.on = on;
  figure.x = x;
  figure.y = y;
  figure.z = z;
  figure.yaw = yaw;
}

function peopleOf(world: GuestWorld): Person[] {
  const [seats, shore, little, lambs] = [seatsOn(world), shorePlaces(world), littleOnesOf(world), lambsOf(world)];
  const friends = passengersOf(world).filter((one) => !little.includes(one));
  const lola = friends.findIndex((one) => one.id === "lola");
  return [...passengersOf(world), ...lambs].map((who, k): Person => {
    const lamb = lambs.indexOf(who);
    const small = little.indexOf(who);
    return {
      figure: { who: who.id, world, x: 0, y: 0, z: 0, yaw: 0, on: "hidden", size: 1, hop: 0, lift: 0, landed: 0, puff: 0 },
      seat: seats.find((seat) => seat.who.id === who.id)!,
      shore: shore.find((place) => place.who.id === who.id) ?? null,
      turn: lamb >= 0 ? lola : friends.indexOf(who),
      after: lamb >= 0 ? (lamb + 1) * AFTER : 0,
      little: small >= 0 ? small : null,
      late: (k * 0.618) % 1,
      leap: null,
    };
  });
}

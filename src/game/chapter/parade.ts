/**
 * Where the eighteen clouds are: asleep on their islands, getting up, lying
 * beside the shore while everybody climbs aboard, and then flying along behind
 * Milo in a parade that grows with every island. While he is busy at the next
 * one they wait round about and watch, low over the water, and at the end they
 * make one big ring round the great cloud.
 *
 * Nothing in the rescue depends on it: it is for whoever draws the clouds, and
 * asks for them once in every picture. They keep out of each other's way, out
 * of hers and off the islands, and go from place to place as gently as clouds.
 */
import { TAU, angleDelta, clamp, expDamp, lerp, smoothstep, wrapAngle } from "@/game/core/math";
import type { Plane } from "@/game/logic/plane";
import type { Point2 } from "@/game/world/types";
import { GUEST_WORLDS, type GuestWorld } from "./cast";
import { RESCUE, type SeaState } from "./rescue";
import { BOAT, HOME_ISLET, HOME_LID, ISLETS, boatPlace, isletOf, wayTo } from "./sea";

export const PARADE = {
  /** Behind her: the first two so far back and to the sides, the next two so much further back, all of them so far below her but not lower than this. */
  aside: 9,
  first: 16,
  row: 15.5,
  below: 4,
  lowest: 3,
  /** Round about an island he is busy with: how far from its middle, and how low. */
  watch: 67,
  low: 2.6,
  /** Round the great cloud. */
  ring: 72,
  high: 7,
  /** The new one beside her while the little ones hop across: how far, and how far below. */
  beside: 11.5,
  under: 3,
  /** So far apart they keep, and so far from her, from the middle of one to the middle of the other; and so far from the middle of an island, and of the airfield. */
  apart: 14.5,
  hers: 13,
  shore: 31,
  home: 42,
  /** The fastest they go, in metres a second: a good deal faster than she does, to catch up. */
  fastest: 24,
} as const;

export interface CloudPlace {
  x: number;
  /** How high its deck is. */
  y: number;
  z: number;
  /** Where its face looks. */
  yaw: number;
  /** 0 for a cloud spread out on its island, 1 for one that carries everybody. */
  boat: number;
}

interface Moving extends Point2 {
  vx: number;
  vz: number;
}
/** One that flies by itself, and how fast. */
interface Flier extends CloudPlace, Moving {}

/** Where a flier is to be, how fast that place moves, and which way it looks there. */
interface Goal {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
}

type Way = { kind: "trail" } | { kind: "watch"; world: GuestWorld } | { kind: "ring" };

/** The deck of one that is asleep would be here. */
const ASLEEP = BOAT.deck;
/** How high it rises over that on its way to the shore. */
const RISES = 6;
/** They begin to watch when she is so near an island she is busy with, and follow her again when she is so far away from it. */
const BUSY = [72, 90] as const;
/** One sample of her way every so many metres. */
const SAMPLE = 1;
/** How firmly they are drawn to their places, and how hard at the most. */
const SPRING = 1.7;
const PULL = 22;
/** As near as this, as a share of how far apart they keep, nobody comes any nearer; and whoever is nearer than so much of it drifts away, so fast for every metre. */
const TIGHT = 0.86;
const EASY = 0.96;
const AWAY = 1.2;
/** How fast they turn, in radians a second, and go up and down, in metres a second. */
const TURNS = 1.9;
const CLIMBS = 9;
/** How fast a sleeping cloud turns its face to whoever comes. */
const LISTENS = 0.6;
/** How much further back than here the clouds are looked for on the way she came. */
const BACK = PARADE.first + PARADE.row * 9 + 20;

const left = (yaw: number): Point2 => ({ x: Math.cos(yaw), z: -Math.sin(yaw) });
const flat = (a: Point2, b: Point2): number => Math.hypot(a.x - b.x, a.z - b.z);

export class Parade {
  readonly clouds: Readonly<Record<GuestWorld, CloudPlace>>;
  /** Where the great cloud on the airfield turns its face. */
  great: number;
  private readonly fliers: Record<GuestWorld, Flier>;
  /** The way she came, the newest place first. */
  private trail: { x: number; y: number; z: number }[] = [];
  private way: Way = { kind: "trail" };
  /** Who flies along, and the place each of them has: its number in the arrow, or its bearing on a ring. */
  private along: GuestWorld[] = [];
  private spots = new Map<GuestWorld, number>();
  /** The one that is beside her, and on which side: 1 for her left. */
  private side: 1 | -1 = 1;
  private newest: GuestWorld | null = null;
  /** Where the one that wakes up looked last before it got up. */
  private looked = 0;

  constructor(sea: SeaState) {
    const { plane } = sea;
    this.fliers = Object.fromEntries(
      GUEST_WORLDS.map((world): [GuestWorld, Flier] => {
        const { x, z } = isletOf(world);
        return [world, { x, y: ASLEEP, z, yaw: wayTo({ x, z }, plane).yaw, boat: 0, vx: 0, vz: 0 }];
      }),
    ) as Record<GuestWorld, Flier>;
    this.clouds = this.fliers;
    this.great = wayTo(HOME_ISLET, plane).far < HOME_LID.radius ? plane.yaw : wayTo(HOME_ISLET, plane).yaw;
    this.along = GUEST_WORLDS.filter((world) => sea.islands[world].stage === "following");
    this.along.forEach((world, i) => this.spots.set(world, i));
    // As if she had come straight from far away.
    this.fallIn(plane, (d) => ({ x: plane.x - Math.sin(plane.yaw) * d, z: plane.z - Math.cos(plane.yaw) * d }));
  }

  /** A moment on. */
  go(sea: SeaState, dt: number): void {
    const { plane, islands, now } = sea;
    for (const world of GUEST_WORLDS) {
      const { stage, up, since } = islands[world];
      if (stage === "joining" && !this.along.includes(world)) this.setOut(world, sea);
      if (stage === "following" && !this.along.includes(world)) this.join(world, plane);
      if (stage === "asleep") this.sleep(world, sea, dt);
      else if (stage === "waking" && up === null) this.wake(world, plane);
      else if (stage === "waking") this.getUp(world, now - up!);
      else if (stage === "boarding") this.lie(world, now, dt);
      else if (stage === "joining") this.flyBeside(world, plane, now - since);
    }
    // The great one listens to her all the way round. The picture goes over to another place as it opens its eyes, right in front of it.
    const { yaw, far } = wayTo(HOME_ISLET, plane);
    if (sea.phase === "opening" || sea.phase === "done") this.great = 0;
    else if (far > HOME_LID.radius) this.great = wrapAngle(this.great + clamp(angleDelta(this.great, yaw), -LISTENS * dt, LISTENS * dt));
    this.record(plane);
    this.choose(sea);

    // What does not give way to them: whoever lies at a shore, or is beside her.
    const others = GUEST_WORLDS.flatMap((world): Moving[] => {
      const { stage, up } = islands[world];
      if (stage === "joining") return [this.fliers[world]];
      return stage === "boarding" || (stage === "waking" && up !== null) ? [{ ...boatPlace(isletOf(world)), vx: 0, vz: 0 }] : [];
    });
    const flying = this.along.filter((world) => islands[world].stage !== "joining");
    // In steps short enough to come out the same at any number of pictures a second.
    const steps = Math.max(1, Math.ceil(dt * 60 - 0.01));
    for (let i = 0; i < steps; i++) this.fly(flying, plane, dt / steps, others);
  }

  /** Everybody at once to their places behind her, on a way that is known. */
  private fallIn(plane: Plane, way: (d: number) => Point2, newest?: GuestWorld): void {
    this.way = { kind: "trail" };
    this.trail = [];
    for (let d = 0; d <= BACK; d += SAMPLE) this.trail.push({ ...way(d), y: plane.y });
    const flying = this.along.filter((world) => world !== newest);
    for (const world of flying) Object.assign(this.fliers[world], this.onTrail(this.spots.get(world)!, plane), { boat: 1 });
    // Till those whose places are taken by an island have found others.
    const still = { ...plane, speed: 0 };
    for (let i = 0; i < 90; i++) this.fly(flying, still, 1 / 60, newest === undefined ? [] : [this.fliers[newest]]);
    for (const world of flying) {
      const { vx, vz } = this.onTrail(this.spots.get(world)!, plane);
      Object.assign(this.fliers[world], { vx, vz });
    }
  }

  // -- asleep, and by the shore --

  /** Its face follows whoever comes, till he is there. */
  private sleep(world: GuestWorld, { plane, met }: SeaState, dt: number): void {
    const cloud = this.fliers[world];
    if (!met.includes(world)) cloud.yaw = wrapAngle(cloud.yaw + clamp(angleDelta(cloud.yaw, wayTo(cloud, plane).yaw), -LISTENS * dt, LISTENS * dt));
  }

  /** The picture has gone over to another place, right in front of it: it opens its eyes, and looks at him. */
  private wake(world: GuestWorld, plane: Plane): void {
    const cloud = this.fliers[world];
    cloud.yaw = this.looked = wayTo(cloud, plane).yaw;
  }

  private getUp(world: GuestWorld, since: number): void {
    const cloud = this.fliers[world];
    const islet = isletOf(world);
    const place = boatPlace(islet);
    const t = clamp(since / RESCUE.gathers, 0, 1);
    const gone = smoothstep(0, 1, t);
    cloud.x = lerp(islet.x, place.x, gone);
    cloud.z = lerp(islet.z, place.z, gone);
    cloud.y = lerp(ASLEEP, BOAT.deck, gone) + RISES * Math.sin(Math.PI * t) ** 2;
    cloud.yaw = wrapAngle(this.looked + angleDelta(this.looked, wayTo(islet, HOME_ISLET).yaw) * gone);
    cloud.boat = Math.max(cloud.boat, gone);
  }

  private lie(world: GuestWorld, now: number, dt: number): void {
    const cloud = this.fliers[world];
    const islet = isletOf(world);
    const place = boatPlace(islet);
    cloud.x = place.x;
    cloud.z = place.z;
    cloud.y = expDamp(cloud.y, BOAT.deck + 0.18 * Math.sin((now / 3.4) * TAU), 4, dt);
    cloud.yaw = wayTo(islet, HOME_ISLET).yaw;
    cloud.boat = 1;
    cloud.vx = cloud.vz = 0;
  }

  /** The picture goes over to another place, where she comes round the island with the new one beside her, on the far side of the island, and with all the others in the arrow behind her. */
  private setOut(world: GuestWorld, { plane, show }: SeaState): void {
    const islet = isletOf(world);
    const { yaw: at, far } = wayTo(islet, plane);
    const turn = show?.turn ?? 1;
    this.newest = world;
    this.side = turn === 1 ? -1 : 1;
    this.along.push(world);
    this.arrow(plane);
    this.flyBeside(world, plane, 0);
    this.fallIn(plane, (d) => ({ x: islet.x + Math.sin(at - (turn * d) / far) * far, z: islet.z + Math.cos(at - (turn * d) / far) * far }), world);
  }

  /** One that has been brought along without being shown. */
  private join(world: GuestWorld, plane: Plane): void {
    this.fliers[world].boat = 1;
    this.along.push(world);
    if (this.way.kind === "trail") this.arrow(plane);
    else this.round(this.way.kind === "ring" ? HOME_ISLET : isletOf(this.way.world), this.way.kind === "ring");
  }

  /** It comes up to her side from a little further out, and stays there wherever she turns, so that the little ones can hop across. */
  private flyBeside(world: GuestWorld, plane: Plane, since: number): void {
    const cloud = this.fliers[world];
    const [ahead, l] = [{ x: Math.sin(plane.yaw), z: Math.cos(plane.yaw) }, left(plane.yaw)];
    const gone = smoothstep(0, RESCUE.across, since);
    const [aside, back] = [this.side * (PARADE.beside + 7 * (1 - gone)), 7 * (1 - gone)];
    cloud.x = plane.x + l.x * aside - ahead.x * back;
    cloud.z = plane.z + l.z * aside - ahead.z * back;
    cloud.y = Math.max(PARADE.lowest, plane.y - PARADE.under - 1.5 * (1 - gone));
    cloud.yaw = plane.yaw;
    cloud.boat = 1;
    cloud.vx = ahead.x * plane.speed;
    cloud.vz = ahead.z * plane.speed;
  }

  // -- where they are to be --

  private record({ x, y, z }: Plane): void {
    const last = this.trail[0];
    const far = flat(last, { x, z });
    // Every sample is just as far from the next, however long the steps are, so that counting them is measuring.
    for (let gone = SAMPLE; gone <= Math.min(far, 40); gone += SAMPLE) this.trail.unshift({ x: lerp(last.x, x, gone / far), y: lerp(last.y, y, gone / far), z: lerp(last.z, z, gone / far) });
    if (this.trail.length > BACK / SAMPLE + 60) this.trail.length = Math.ceil(BACK / SAMPLE + 60);
  }

  /** The place so many metres back on the way she came, measured from where she is. */
  private behind(plane: Plane, d: number): { x: number; y: number; z: number } {
    const lead = flat(plane, this.trail[0]);
    const at = clamp((d - lead) / SAMPLE, 0, this.trail.length - 1);
    if (d <= lead) return plane;
    const i = Math.min(Math.floor(at), this.trail.length - 2);
    const [a, b] = [this.trail[i], this.trail[i + 1]];
    return { x: lerp(a.x, b.x, at - i), y: lerp(a.y, b.y, at - i), z: lerp(a.z, b.z, at - i) };
  }

  /** The arrow behind her: 0 and 1 are the first two, left and right. */
  private onTrail(spot: number, plane: Plane): Goal {
    const d = PARADE.first + PARADE.row * Math.floor(spot / 2);
    const at = this.behind(plane, d);
    const [ahead, after] = [this.behind(plane, d - 6), this.behind(plane, d + 6)];
    const yaw = Math.atan2(ahead.x - after.x, ahead.z - after.z);
    const l = left(yaw);
    const aside = spot % 2 === 0 ? PARADE.aside : -PARADE.aside;
    return {
      x: at.x + l.x * aside,
      y: Math.max(PARADE.lowest, at.y - PARADE.below),
      z: at.z + l.z * aside,
      vx: Math.sin(yaw) * plane.speed,
      vz: Math.cos(yaw) * plane.speed,
      yaw,
    };
  }

  private onRing(bearing: number, middle: Point2, far: number, y: number): Goal {
    return { x: middle.x + Math.sin(bearing) * far, y, z: middle.z + Math.cos(bearing) * far, vx: 0, vz: 0, yaw: wrapAngle(bearing + Math.PI) };
  }

  private goalOf(world: GuestWorld, plane: Plane): Goal {
    const spot = this.spots.get(world) ?? 0;
    switch (this.way.kind) {
      case "trail":
        return this.onTrail(spot, plane);
      case "watch":
        return this.onRing(spot, isletOf(this.way.world), PARADE.watch, PARADE.low);
      case "ring":
        return this.onRing(spot, HOME_ISLET, PARADE.ring, PARADE.high);
    }
  }

  // -- who goes where --

  private choose({ plane, islands, phase, show }: SeaState): void {
    if (phase !== "flying") {
      if (this.way.kind !== "ring") {
        this.way = { kind: "ring" };
        this.round(HOME_ISLET, true);
      }
      return;
    }
    const open = (world: GuestWorld): boolean => islands[world].stage !== "joining" && islands[world].stage !== "following";
    if (this.way.kind === "watch") {
      const { world } = this.way;
      if (open(world) && flat(plane, isletOf(world)) < BUSY[1]) return;
      this.way = { kind: "trail" };
      this.arrow(plane);
    }
    // While everybody is shown together they stay with her.
    const near = show ? undefined : ISLETS.find(({ world, x, z }) => open(world) && Math.hypot(plane.x - x, plane.z - z) < BUSY[0]);
    if (!near) return;
    this.way = { kind: "watch", world: near.world };
    this.round(near, false);
  }

  /** The newest is one of the first two, on the side where it is already; and every place after that goes to whoever is nearest to it. */
  private arrow(plane: Plane): void {
    const left = [...this.along];
    this.spots.clear();
    const taken = new Set<number>();
    if (this.newest !== null && left.includes(this.newest)) {
      const first = this.side > 0 ? 0 : 1;
      this.spots.set(this.newest, first);
      taken.add(first);
      left.splice(left.indexOf(this.newest), 1);
    }
    for (let spot = 0; left.length > 0; spot++) {
      if (taken.has(spot)) continue;
      const goal = this.onTrail(spot, plane);
      const nearest = left.reduce((best, world) => (flat(this.fliers[world], goal) < flat(this.fliers[best], goal) ? world : best));
      this.spots.set(nearest, spot);
      left.splice(left.indexOf(nearest), 1);
    }
  }

  /** Round a place, all the way or as far as there are clouds for it, in the order in which they are round it already, so that none has to pass another. */
  private round(middle: Point2, whole: boolean): void {
    const n = this.along.length;
    if (n === 0) return;
    const bearing = (world: GuestWorld): number => wayTo(middle, this.fliers[world]).yaw;
    const sum = this.along.reduce((all, world) => ({ x: all.x + Math.sin(bearing(world)), z: all.z + Math.cos(bearing(world)) }), { x: 0, z: 0 });
    const from = Math.atan2(sum.x, sum.z);
    const gap = whole ? TAU / n : Math.min(TAU / n, (PARADE.apart + 1.5) / PARADE.watch);
    const inOrder = [...this.along].sort((a, b) => angleDelta(from, bearing(a)) - angleDelta(from, bearing(b)));
    inOrder.forEach((world, i) => this.spots.set(world, wrapAngle(from + (i - (n - 1) / 2) * gap)));
  }

  // -- on the wing --

  /** Everybody who flies along a moment on: drawn to their places, held back by what is in the way, and then on. */
  private fly(flying: readonly GuestWorld[], plane: Plane, dt: number, others: readonly Moving[]): void {
    const goals = new Map(flying.map((world) => [world, this.goalOf(world, plane)]));
    for (const world of flying) this.pull(this.fliers[world], goals.get(world)!, dt);
    const her: Moving = { x: plane.x, z: plane.z, vx: Math.sin(plane.yaw) * plane.speed, vz: Math.cos(plane.yaw) * plane.speed };
    // Twice over, for what holds one back pushes it to another.
    for (let round = 0; round < 2; round++) {
      flying.forEach((world, i) => {
        const cloud = this.fliers[world];
        for (const other of flying.slice(i + 1)) this.passEachOther(cloud, this.fliers[other]);
        const goal = goals.get(world)!;
        for (const other of others) goRound(cloud, other, PARADE.apart, goal);
        for (const islet of ISLETS) goRound(cloud, islet, PARADE.shore, goal);
        if (cloud.y < HOME_LID.top + 2) goRound(cloud, HOME_ISLET, PARADE.home, goal);
        if (Math.abs(cloud.y + 2 - plane.y) < 7) goRound(cloud, her, PARADE.hers, goal);
      });
    }
    for (const world of flying) {
      const cloud = this.fliers[world];
      const goal = goals.get(world)!;
      const speed = Math.hypot(cloud.vx, cloud.vz);
      const share = speed > PARADE.fastest ? PARADE.fastest / speed : 1;
      cloud.vx *= share;
      cloud.vz *= share;
      cloud.x += cloud.vx * dt;
      cloud.z += cloud.vz * dt;
      cloud.y += clamp(expDamp(cloud.y, goal.y, 1.6, dt) - cloud.y, -CLIMBS * dt, CLIMBS * dt);
      // On a long way it looks where it goes, and in its place where all of them look.
      const yaw = flat(cloud, goal) > 12 && speed > 4 ? Math.atan2(cloud.vx, cloud.vz) : goal.yaw;
      cloud.yaw = wrapAngle(cloud.yaw + clamp(angleDelta(cloud.yaw, yaw) * (1 - Math.exp(-3 * dt)), -TURNS * dt, TURNS * dt));
    }
  }

  /** A spring that is neither slack nor springy, to a place that moves as she does. */
  private pull(cloud: Flier, goal: Goal, dt: number): void {
    let ax = SPRING * SPRING * (goal.x - cloud.x) + 2 * SPRING * (goal.vx - cloud.vx);
    let az = SPRING * SPRING * (goal.z - cloud.z) + 2 * SPRING * (goal.vz - cloud.vz);
    const hard = Math.hypot(ax, az);
    if (hard > PULL) [ax, az] = [(ax * PULL) / hard, (az * PULL) / hard];
    cloud.vx += ax * dt;
    cloud.vz += az * dt;
  }

  /** Two that come too near to each other each give way by half, and pass on the right. */
  private passEachOther(a: Flier, b: Flier): void {
    const far = flat(a, b);
    if (far >= PARADE.apart) return;
    const [nx, nz] = far > 0.01 ? [(a.x - b.x) / far, (a.z - b.z) / far] : [1, 0];
    const held = smoothstep(PARADE.apart, PARADE.apart * TIGHT, far);
    const nearing = Math.max(0, -((a.vx - b.vx) * nx + (a.vz - b.vz) * nz));
    const back = (nearing * held + Math.max(0, PARADE.apart * EASY - far) * AWAY) / 2;
    const by = (nearing * held) / 3;
    a.vx += nx * back - nz * by;
    a.vz += nz * back + nx * by;
    b.vx -= nx * back - nz * by;
    b.vz -= nz * back + nx * by;
  }
}

/** Whoever comes too near to something that does not give way goes round it, on the side that is nearer to where they are going. */
function goRound(cloud: Flier, it: Point2 & Partial<Moving>, near: number, goal: Point2): void {
  const far = flat(cloud, it);
  if (far >= near) return;
  const [nx, nz] = far > 0.01 ? [(cloud.x - it.x) / far, (cloud.z - it.z) / far] : [1, 0];
  const held = smoothstep(near, near * TIGHT, far);
  const nearing = Math.max(0, -((cloud.vx - (it.vx ?? 0)) * nx + (cloud.vz - (it.vz ?? 0)) * nz));
  const back = nearing * held + Math.max(0, near * EASY - far) * AWAY;
  const side = (goal.x - it.x) * -nz + (goal.z - it.z) * nx >= 0 ? 1 : -1;
  const by = nearing * held * 0.7 * side;
  cloud.vx += nx * back - nz * by;
  cloud.vz += nz * back + nx * by;
}

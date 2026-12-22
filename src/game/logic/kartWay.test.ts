import { describe, expect, it } from "vitest";
import { KART, type KartWorld, type Round } from "./kart";
import { aimAlong, mapWays, wayMap, wayTo, WAYS, type Way } from "./kartWay";

const AREA = { minX: -40, minZ: -40, maxX: 40, maxZ: 40 };
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Flat sand with nothing on it but what is given. */
function flat(obstacles: Round[] = [], ground: Partial<KartWorld> = {}): KartWorld {
  return { support: () => 0, ground: () => 0, surface: () => "sand", deepWater: -1, obstacles, ...ground };
}

/** Posts in a line from one spot to another, too close together for a kart to pass between. */
function fence(x0: number, z0: number, x1: number, z1: number, reach = 0.4, every = 1.2): Round[] {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / every));
  return Array.from({ length: n + 1 }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / n, z: z0 + ((z1 - z0) * i) / n, reach }));
}

/** Posts in a ring round a spot, too close together for a kart to pass between. */
function ring(x: number, z: number, radius: number, reach = 0.6, every = 1.2): Round[] {
  const n = Math.ceil((2 * Math.PI * radius) / every);
  return Array.from({ length: n }, (_, i) => ({ x: x + Math.sin((2 * Math.PI * i) / n) * radius, z: z + Math.cos((2 * Math.PI * i) / n) * radius, reach }));
}

/** Follows the arrow from a spot, a little at a time, as exactly as a careful driver could: whether it got there, and every spot it passed. */
function follow(way: Way, from: { x: number; z: number }, stride = 0.4, steps = 1500) {
  const path = [from];
  let at = from;
  for (let i = 0; i < steps; i++) {
    if (apart(at, way.spot) <= way.within) return { arrived: true, path };
    const aim = aimAlong(way, at.x, at.z);
    const d = apart(aim, at);
    if (!(d > 1e-9)) break;
    const k = Math.min(stride, d) / d;
    at = { x: at.x + (aim.x - at.x) * k, z: at.z + (aim.z - at.z) * k };
    path.push(at);
  }
  return { arrived: false, path };
}

/** A spot and eight more round it, half a metre out: the ground a kart's wheels are on there, with a little to spare. */
const around = (p: { x: number; z: number }) => [p, ...Array.from({ length: 8 }, (_, a) => ({ x: p.x + Math.sin((a * Math.PI) / 4) * 0.5, z: p.z + Math.cos((a * Math.PI) / 4) * 0.5 }))];

/** The closest a path comes to touching anything: how far its kart's bumpers stay from the nearest thing, at the worst. */
function closest(path: readonly { x: number; z: number }[], things: readonly Round[]): number {
  let least = Infinity;
  for (const p of path) for (const t of things) least = Math.min(least, apart(p, t) - t.reach - KART.radius);
  return least;
}

describe("finding the way for a kart", () => {
  it("points straight at the spot over open ground, from anywhere", () => {
    const way = wayTo(wayMap(flat(), AREA), { x: 12, z: -7 }, 4);
    for (const from of [{ x: -30, z: -30 }, { x: 25, z: 10 }, { x: 0, z: 39 }, { x: 12, z: -2 }]) {
      expect(aimAlong(way, from.x, from.z)).toEqual({ x: 12, z: -7 });
    }
  });

  it("leads round a fence too tight to pass, to one end of it and on, never touching a post", () => {
    const posts = fence(0, -25, 0, 25);
    const way = wayTo(wayMap(flat(posts), AREA), { x: 15, z: 0 }, 4);
    const first = aimAlong(way, -15, 0);
    // Not through the fence: the arrow points at a spot on this side of it, out towards an end.
    expect(first.x).toBeLessThan(0);
    expect(Math.abs(first.z)).toBeGreaterThan(5);
    const trip = follow(way, { x: -15, z: 0 });
    expect(trip.arrived).toBe(true);
    expect(closest(trip.path, posts)).toBeGreaterThan(0);
    // The long way round one end is all the way there is, and it is taken without wandering: under twice the straight line plus the fence.
    expect(trip.path.length * 0.4).toBeLessThan(2 * (30 + 25));
  });

  it("keeps out of deep water, going round a lake rather than into it", () => {
    // A lake whose bed falls away gently from its shore, too gently to be steep: it is too deep to drive into from eight metres out.
    const lake = (x: number, z: number) => -0.25 * Math.max(0, 12 - Math.hypot(x, z));
    const world = flat([], { ground: lake, support: lake });
    const way = wayTo(wayMap(world, AREA), { x: 25, z: 0 }, 4);
    const trip = follow(way, { x: -25, z: 0 });
    expect(trip.arrived).toBe(true);
    for (const p of trip.path) for (const q of around(p)) expect(world.ground(q.x, q.z)).toBeGreaterThanOrEqual(world.deepWater);
  });

  it("never climbs onto a mesa or drives into its sides, and goes round it", () => {
    const mesa = (x: number, z: number) => (Math.abs(x) < 5 && Math.abs(z) < 20 ? 3 : 0);
    const world = flat([], { ground: mesa, support: mesa });
    const way = wayTo(wayMap(world, AREA), { x: 20, z: 3 }, 4);
    const trip = follow(way, { x: -20, z: -3 });
    expect(trip.arrived).toBe(true);
    for (const p of trip.path) for (const q of around(p)) expect(world.support(q.x, q.z)).toBe(0);
  });

  it("keeps clear of a mesa's corners too, going round one from below it on one side to above it on the other", () => {
    const mesa = (x: number, z: number) => (Math.abs(x) < 5 && Math.abs(z) < 20 ? 3 : 0);
    const world = flat([], { ground: mesa, support: mesa });
    for (const [from, to] of [
      [{ x: -10, z: -26 }, { x: 10, z: 26 }],
      [{ x: 10, z: -26 }, { x: -10, z: 26 }],
      [{ x: -11, z: 24 }, { x: 11, z: -24 }],
    ]) {
      const trip = follow(wayTo(wayMap(world, AREA), to, 4), from);
      expect(trip.arrived).toBe(true);
      for (const p of trip.path) for (const q of around(p)) expect(world.support(q.x, q.z), `${JSON.stringify(from)} at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`).toBe(0);
    }
  });

  it("does not lead a kart up a ledge too tall for its wheels, though it is far lower than a mesa", () => {
    // A long, low shelf of rock across the way: a single step up, a little taller than a kart can roll up.
    const shelf = (x: number, z: number) => (Math.abs(z) < 18 && Math.abs(x) < 3 ? 1.1 : 0);
    const world = flat([], { ground: shelf, support: shelf });
    const way = wayTo(wayMap(world, AREA), { x: 15, z: 0 }, 4);
    const trip = follow(way, { x: -15, z: 0 });
    expect(trip.arrived).toBe(true);
    for (const p of trip.path) for (const q of around(p)) expect(shelf(q.x, q.z)).toBe(0);
  });

  it("does not lead a kart up a slope too steep to drive, however smooth", () => {
    // A ridge across the way, rising one metre in every metre: smooth, but steeper than a kart can climb.
    const ridge = (x: number, z: number) => (Math.abs(z) < 18 ? Math.max(0, 3 - Math.abs(x)) : 0);
    const world = flat([], { ground: ridge, support: ridge });
    const way = wayTo(wayMap(world, AREA), { x: 15, z: 0 }, 4);
    const trip = follow(way, { x: -15, z: 0 });
    expect(trip.arrived).toBe(true);
    for (const p of trip.path) expect(ridge(p.x, p.z)).toBe(0);
  });

  it("leads straight over gentle slopes a kart drives up easily", () => {
    const rolling = (x: number, z: number) => 0.6 * Math.sin(x / 6) + 0.4 * Math.cos(z / 7);
    const way = wayTo(wayMap(flat([], { ground: rolling, support: rolling }), AREA), { x: 25, z: 5 }, 4);
    expect(aimAlong(way, -25, -5)).toEqual({ x: 25, z: 5 });
  });

  it("finds the way from a kart pressed against a post, backing off it rather than pushing on", () => {
    const posts = fence(0, -25, 0, 25);
    const way = wayTo(wayMap(flat(posts), AREA), { x: 15, z: 0 }, 4);
    const post = posts[Math.floor(posts.length / 2)];
    const pressed = { x: post.x - post.reach - KART.radius, z: post.z + 0.1 };
    const trip = follow(way, pressed);
    expect(trip.arrived).toBe(true);
    // From where it was pressed on, it never gets any closer to a post.
    expect(closest(trip.path.slice(1), posts)).toBeGreaterThanOrEqual(closest([pressed], posts) - 1e-9);
  });

  it("does not lead a kart between posts set a little too close for it, in a line corner to corner across the way", () => {
    // Posts down a diagonal, one in the middle of each square: the gaps between them are wider than a kart, but not by enough to drive through.
    const posts = Array.from({ length: 21 }, (_, i) => ({ x: -21 + 2 * i, z: -21 + 2 * i, reach: 0.35 }));
    const way = wayTo(wayMap(flat(posts), AREA), { x: 10, z: -10 }, 4);
    const trip = follow(way, { x: -10, z: 10 });
    expect(trip.arrived).toBe(true);
    expect(closest(trip.path, posts)).toBeGreaterThan(0);
  });

  it("measures the way as long as it is: over open ground, the straight run to within reach of the spot, give or take a tenth and a square", () => {
    const way = wayTo(wayMap(flat(), AREA), { x: 0, z: 0 }, 4);
    for (const [i, j] of [[0, 0], [5, 30], [30, 30], [39, 2], [12, 20]]) {
      const k = j * way.map.cols + i;
      const middle = { x: AREA.minX + (i + 0.5) * 2, z: AREA.minZ + (j + 0.5) * 2 };
      const straight = apart(middle, way.spot);
      expect(Math.abs(way.far[k] - (straight - way.within)), `${i}, ${j}`).toBeLessThan(0.1 * straight + 2);
    }
  });

  it("points a kart off the ground it knows straight at the spot", () => {
    const way = wayTo(wayMap(flat(fence(0, -25, 0, 25)), AREA), { x: 15, z: 0 }, 4);
    expect(aimAlong(way, -45, 0)).toEqual({ x: 15, z: 0 });
    expect(aimAlong(way, 0, 41)).toEqual({ x: 15, z: 0 });
  });

  it("points straight at a spot there is no way to at all, rather than nowhere", () => {
    const fenced = ring(0, 0, 8);
    const way = wayTo(wayMap(flat(fenced), AREA), { x: 0, z: 0 }, 4);
    expect(aimAlong(way, -20, 0)).toEqual({ x: 0, z: 0 });
    // And from a kart shut in, to a spot outside.
    const out = wayTo(wayMap(flat(fenced), AREA), { x: 25, z: 0 }, 4);
    expect(aimAlong(out, 0, 0)).toEqual({ x: 25, z: 0 });
  });

  it("can be worked out a little at a time, a row of squares or a few posts at each go, and comes out the same", () => {
    // A lake, a slope too steep to drive, and a great many posts.
    const lake = (x: number, z: number) => (Math.hypot(x + 20, z - 10) < 8 ? -3 : 0);
    const bank = (x: number, z: number) => lake(x, z) + (z < -20 ? (-20 - z) * 1.2 : 0);
    let looks = 0;
    const ground = { support: (x: number, z: number) => (looks++, bank(x, z)), ground: lake };
    const posts = [...ring(10, 10, 6), ...fence(-30, -10, 30, -10), ...Array.from({ length: 300 }, (_, i) => ({ x: -39 + (i % 20) * 4, z: 8 + Math.floor(i / 20) * 2, reach: 0.2 }))];
    const seen = new Set<Round>();
    const world = flat(
      posts.map((post) => ({
        get x() {
          seen.add(post);
          return post.x;
        },
        z: post.z,
        reach: post.reach,
      })),
      ground,
    );
    const work = mapWays(world, AREA);
    const across = (AREA.maxX - AREA.minX) / WAYS.cell;
    let goes = 0;
    let most = 0;
    let mostPosts = 0;
    let done = work.next();
    while (!done.done) {
      goes++;
      looks = 0;
      seen.clear();
      done = work.next();
      most = Math.max(most, looks);
      mostPosts = Math.max(mostPosts, seen.size);
    }
    // No go looks at more ground than one row of squares and the ways out of it.
    expect(most).toBeLessThanOrEqual(across * 4 * 8);
    expect(most).toBeGreaterThan(0);
    // Nor at more than a part of the posts.
    expect(mostPosts).toBeGreaterThan(0);
    expect(mostPosts).toBeLessThan(posts.length / 2);
    expect(goes).toBeGreaterThan(3 * across);
    const whole = wayMap(world, AREA);
    for (const part of ["rough", "shut", "joins"] as const) expect([...done.value[part]], part).toEqual([...whole[part]]);
    expect(done.value.near).toEqual(whole.near);
    expect(whole.rough.some((square) => square === 1)).toBe(true);
    expect(whole.rough.some((square) => square === 0)).toBe(true);
  });

  it("looks no closer at the bottom of the sea, where nothing drives, than once for each square", () => {
    let looks = 0;
    // A sea bed that slopes gently, but by more than the wheels roll up between one square and the next: on land that would want a closer look.
    const slope = (KART.climb * 1.5) / WAYS.cell;
    const bed = (x: number) => -30 + x * slope;
    wayMap(flat([], { support: (x) => (looks++, bed(x)), ground: bed }), AREA);
    expect(looks).toBe(((AREA.maxX - AREA.minX) / WAYS.cell) * ((AREA.maxZ - AREA.minZ) / WAYS.cell));
    looks = 0;
    wayMap(flat([], { support: (x) => (looks++, 40 + bed(x)), ground: (x) => 40 + bed(x) }), AREA);
    expect(looks).toBeGreaterThan(((AREA.maxX - AREA.minX) / WAYS.cell) * ((AREA.maxZ - AREA.minZ) / WAYS.cell) * 2);
  });

  it("gives the same arrow from the same spot, whatever was asked before", () => {
    const way = wayTo(wayMap(flat(fence(0, -25, 0, 25)), AREA), { x: 15, z: 0 }, 4);
    const first = aimAlong(way, -15, 2);
    for (const other of [{ x: -30, z: 30 }, { x: 20, z: -20 }, { x: -1.5, z: 0 }]) aimAlong(way, other.x, other.z);
    expect(aimAlong(way, -15, 2)).toEqual(first);
  });

});

import { describe, expect, it } from "vitest";
import { aheadAlong, bendAt, groundLoop, groundTrack, nearestNear, nearestOnTrack, poseAt, roundedLoop, roundedSkyLoop, skyLoop, wrapAlong, type Track, type TrackNearest } from "./track";

const STRAIGHT = groundTrack([
  { x: 0, z: 0 },
  { x: 0, z: 5 },
  { x: 0, z: 10 },
]);

/** A bend: east along the bottom, then north. */
const BEND = [
  { x: 0, z: 0 },
  { x: 10, z: 0 },
  { x: 14, z: -6 },
  { x: 14, z: -16 },
];

const LOOP = [
  { x: 0, y: 10, z: 0 },
  { x: 20, y: 14, z: 0 },
  { x: 20, y: 18, z: 20 },
  { x: 0, y: 12, z: 20 },
];

/** Length of the straight lines from point to point: the shortest way through them in order. */
function polylineLength(points: readonly { x: number; z: number; y?: number }[], closed: boolean): number {
  let total = 0;
  const n = closed ? points.length : points.length - 1;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    total += Math.hypot(b.x - a.x, b.z - a.z, (b.y ?? 0) - (a.y ?? 0));
  }
  return total;
}

describe("a track on the ground", () => {
  it("runs from its first point to its last, through every point between", () => {
    const track = groundTrack(BEND);
    expect(track.closed).toBe(false);
    for (const p of BEND) {
      let nearest = Infinity;
      for (let i = 0; i < track.xs.length; i++) nearest = Math.min(nearest, Math.hypot(track.xs[i] - p.x, track.zs[i] - p.z));
      expect(nearest).toBeLessThan(1e-9);
    }
    expect(poseAt(track, 0).x).toBeCloseTo(0, 9);
    expect(poseAt(track, track.length).z).toBeCloseTo(-16, 9);
  });

  it("is a little longer than the straight lines between its points, as a smooth bend is", () => {
    const track = groundTrack(BEND);
    const straight = polylineLength(BEND, false);
    expect(track.length).toBeGreaterThanOrEqual(straight - 1e-9);
    expect(track.length).toBeLessThan(straight * 1.1);
  });

  it("finds the point a distance along it, and which way it runs there", () => {
    const pose = poseAt(STRAIGHT, 3.25);
    expect(pose.x).toBeCloseTo(0, 9);
    expect(pose.z).toBeCloseTo(3.25, 9);
    expect(pose.dirX).toBeCloseTo(0, 9);
    expect(pose.dirZ).toBeCloseTo(1, 9);
    expect(pose.y).toBe(0);
    expect(pose.climb).toBe(0);
  });

  it("stops at its ends rather than carrying on past them", () => {
    expect(wrapAlong(STRAIGHT, -4)).toBe(0);
    expect(wrapAlong(STRAIGHT, STRAIGHT.length + 4)).toBe(STRAIGHT.length);
    expect(poseAt(STRAIGHT, 99).z).toBeCloseTo(10, 9);
  });

  it("fills in the pose it is given, so a moving thing needs no new one each frame", () => {
    const out = { x: 0, y: 0, z: 0, dirX: 0, dirZ: 0, climb: 0 };
    expect(poseAt(STRAIGHT, 5, out)).toBe(out);
    expect(out.z).toBeCloseTo(5, 9);
  });
});

describe("a loop through the sky", () => {
  const loop = skyLoop(LOOP);

  it("goes through every point and back to the first", () => {
    expect(loop.closed).toBe(true);
    const n = loop.xs.length;
    expect(loop.xs[n - 1]).toBe(LOOP[0].x);
    expect(loop.ys[n - 1]).toBe(LOOP[0].y);
    expect(loop.zs[n - 1]).toBe(LOOP[0].z);
    expect(loop.length).toBeGreaterThanOrEqual(polylineLength(LOOP, true) - 1e-9);
  });

  it("carries on round from its start when something flies past its end, either way", () => {
    expect(wrapAlong(loop, loop.length + 3)).toBeCloseTo(3, 9);
    expect(wrapAlong(loop, -3)).toBeCloseTo(loop.length - 3, 9);
    const start = poseAt(loop, 0);
    const round = poseAt(loop, loop.length * 2);
    expect(round.x).toBeCloseTo(start.x, 6);
    expect(round.y).toBeCloseTo(start.y, 6);
    expect(round.z).toBeCloseTo(start.z, 6);
  });

  it("knows its height everywhere, and whether it climbs or dips", () => {
    // From the first point to the second the loop climbs from 10 to 14; from the third to the fourth it dips.
    const rising = poseAt(loop, loop.length * 0.12);
    expect(rising.y).toBeGreaterThan(10);
    expect(rising.climb).toBeGreaterThan(0);
    const falling = poseAt(loop, loop.length * 0.62);
    expect(falling.climb).toBeLessThan(0);
  });
});

describe("which way a track runs", () => {
  const heading = (pose: { dirX: number; dirZ: number }) => Math.atan2(pose.dirX, pose.dirZ);
  const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

  /** The biggest turn from one step along a track to the next, and the biggest change of climb. */
  function steadiness(track: ReturnType<typeof groundTrack>, from: number, to: number, step: number) {
    let turn = 0;
    let climb = 0;
    let last = poseAt(track, from);
    for (let s = from + step; s <= to; s += step) {
      const pose = poseAt(track, s);
      turn = Math.max(turn, Math.abs(wrap(heading(pose) - heading(last))));
      climb = Math.max(climb, Math.abs(pose.climb - last.climb));
      last = pose;
    }
    return { turn, climb };
  }

  it("turns a little at a time round a bend, never all at once at one of its points", () => {
    // Turning a quarter turn over the bend's length, a step 1/200 of a metre turns only a sliver.
    const bend = groundTrack(BEND, 4);
    const sharpest = Array.from({ length: bend.xs.length - 2 }, (_, i) =>
      Math.abs(wrap(Math.atan2(bend.xs[i + 2] - bend.xs[i + 1], bend.zs[i + 2] - bend.zs[i + 1]) - Math.atan2(bend.xs[i + 1] - bend.xs[i], bend.zs[i + 1] - bend.zs[i]))),
    ).reduce((a, b) => Math.max(a, b));
    expect(sharpest).toBeGreaterThan(0.1);
    expect(steadiness(bend, 0, bend.length, 0.005).turn).toBeLessThan(sharpest / 50);
  });

  it("points between the ways of the stretches either side of each of its points", () => {
    const bend = groundTrack(BEND, 4);
    for (let i = 1; i < bend.xs.length - 1; i++) {
      const before = Math.atan2(bend.xs[i] - bend.xs[i - 1], bend.zs[i] - bend.zs[i - 1]);
      const after = Math.atan2(bend.xs[i + 1] - bend.xs[i], bend.zs[i + 1] - bend.zs[i]);
      expect(Math.abs(wrap(heading(poseAt(bend, bend.along[i])) - (before + wrap(after - before) / 2)))).toBeLessThan(1e-9);
    }
  });

  it("turns and climbs smoothly all the way round a loop, past its start too", () => {
    const loop = skyLoop(LOOP, 4);
    const { turn, climb } = steadiness(loop, -5, loop.length + 5, 0.005);
    expect(turn).toBeLessThan(0.01);
    expect(climb).toBeLessThan(0.01);
  });

  it("points one metre along the ground everywhere, however the track bends, climbs or loops", () => {
    const bend = groundTrack(BEND, 4);
    const loop = skyLoop(LOOP, 4);
    for (const [track, from, to] of [
      [bend, 0, bend.length],
      [loop, -5, loop.length + 5],
    ] as const) {
      for (let s = from; s <= to; s += 0.01) {
        const pose = poseAt(track, s);
        expect(Math.abs(Math.hypot(pose.dirX, pose.dirZ) - 1)).toBeLessThan(1e-12);
      }
    }
  });

  it("runs straight along a straight track, right to its ends", () => {
    for (const s of [0, 0.01, 2.5, 5, 9.99, 10]) {
      const pose = poseAt(STRAIGHT, s);
      expect(pose.dirX).toBeCloseTo(0, 9);
      expect(pose.dirZ).toBeCloseTo(1, 9);
    }
  });
});

describe("the nearest point of a track", () => {
  it("says how far along and how far away it is", () => {
    const near = nearestOnTrack(STRAIGHT, 2, 5)!;
    expect(near.along).toBeCloseTo(5, 9);
    expect(near.distance).toBeCloseTo(2, 9);
  });

  it("says which side a spot is on, as something travelling along it sees it", () => {
    // Travelling towards +z, the right hand points to -x.
    expect(nearestOnTrack(STRAIGHT, -2, 5)!.side).toBeCloseTo(2, 9);
    expect(nearestOnTrack(STRAIGHT, 2, 5)!.side).toBeCloseTo(-2, 9);
    expect(nearestOnTrack(STRAIGHT, 0, 5)!.side).toBeCloseTo(0, 9);
  });

  it("agrees with where the track says it is", () => {
    const track = groundTrack(BEND);
    for (const s of [1, 7.5, 13, 20]) {
      const pose = poseAt(track, s);
      // A step to the right of the track at that point.
      const near = nearestOnTrack(track, pose.x - pose.dirZ * 0.5, pose.z + pose.dirX * 0.5)!;
      expect(near.along).toBeCloseTo(s, 1);
      expect(near.side).toBeCloseTo(0.5, 2);
    }
  });

  it("gives no answer for a spot further away than asked", () => {
    expect(nearestOnTrack(STRAIGHT, 6, 5, 4)).toBeNull();
    expect(nearestOnTrack(STRAIGHT, 50, 5, 4)).toBeNull();
    expect(nearestOnTrack(STRAIGHT, 3, 5, 4)).not.toBeNull();
  });
});

/** A square circuit on the ground, driven anticlockwise as seen on a map. */
const CIRCUIT = [
  { x: -20, z: 20 },
  { x: 20, z: 20 },
  { x: 20, z: -20 },
  { x: -20, z: -20 },
];

describe("a loop on the ground", () => {
  const loop = groundLoop(CIRCUIT);

  it("goes through every point and back to the first, flat on the ground", () => {
    expect(loop.closed).toBe(true);
    for (const p of CIRCUIT) {
      let nearest = Infinity;
      for (let i = 0; i < loop.xs.length; i++) nearest = Math.min(nearest, Math.hypot(loop.xs[i] - p.x, loop.zs[i] - p.z));
      expect(nearest).toBeLessThan(1e-9);
    }
    const last = loop.xs.length - 1;
    expect(loop.xs[last]).toBe(loop.xs[0]);
    expect(loop.zs[last]).toBe(loop.zs[0]);
    expect(Array.from(loop.ys).every((y) => y === 0)).toBe(true);
  });

  it("is a little longer than the straight lines between its points", () => {
    const straight = polylineLength(CIRCUIT, true);
    expect(loop.length).toBeGreaterThan(straight);
    expect(loop.length).toBeLessThan(straight * 1.15);
  });

  it("carries on round from its start when something drives past its end, either way", () => {
    const pose = poseAt(loop, 7);
    const lapLater = poseAt(loop, 7 + loop.length * 2);
    expect(lapLater.x).toBeCloseTo(pose.x, 9);
    expect(lapLater.z).toBeCloseTo(pose.z, 9);
    const before = poseAt(loop, -3);
    const same = poseAt(loop, loop.length - 3);
    expect(before.x).toBeCloseTo(same.x, 9);
    expect(before.z).toBeCloseTo(same.z, 9);
  });

  it("runs the same way just before its start line as just after it", () => {
    const before = poseAt(loop, loop.length - 0.01);
    const after = poseAt(loop, 0.01);
    expect(before.dirX).toBeCloseTo(after.dirX, 2);
    expect(before.dirZ).toBeCloseTo(after.dirZ, 2);
  });
});

describe("the nearest point of a track, near where something was last", () => {
  /** Up one side of a hairpin and back down the other, the two sides four units apart. */
  const hairpin = groundTrack([
    { x: 0, z: 0 },
    { x: 0, z: 10 },
    { x: 0, z: 20 },
    { x: 2, z: 23 },
    { x: 4, z: 20 },
    { x: 4, z: 10 },
    { x: 4, z: 0 },
  ]);

  it("stays on the stretch it was on, even where another stretch of the track is nearer", () => {
    // Nearer the way back (x = 4) than the way out (x = 0).
    const anywhere = nearestOnTrack(hairpin, 2.6, 10)!;
    expect(anywhere.distance).toBeCloseTo(1.4, 1);
    const near = nearestNear(hairpin, 2.6, 10, 10, 8);
    expect(near.along).toBeCloseTo(10, 1);
    expect(near.distance).toBeCloseTo(2.6, 1);
    // Travelling towards +z, a spot to the east is on the left.
    expect(near.side).toBeCloseTo(-2.6, 1);
  });

  it("agrees with a search of the whole track where no other stretch is near", () => {
    const loop = groundLoop(CIRCUIT);
    for (const s of [3, 40, 77, 120]) {
      const pose = poseAt(loop, s);
      const x = pose.x - pose.dirZ * 1.5;
      const z = pose.z + pose.dirX * 1.5;
      const anywhere = nearestOnTrack(loop, x, z)!;
      const near = nearestNear(loop, x, z, s + 2, 10);
      expect(near.along).toBeCloseTo(anywhere.along, 6);
      expect(near.distance).toBeCloseTo(anywhere.distance, 6);
      expect(near.side).toBeCloseTo(anywhere.side, 6);
    }
  });

  it("looks both ways past a loop's start line", () => {
    const loop = groundLoop(CIRCUIT);
    const justBefore = poseAt(loop, loop.length - 2);
    const fromStart = nearestNear(loop, justBefore.x, justBefore.z, 1, 6);
    expect(fromStart.along).toBeCloseTo(loop.length - 2, 1);
    const justAfter = poseAt(loop, 2);
    const fromEnd = nearestNear(loop, justAfter.x, justAfter.z, loop.length - 1, 6);
    expect(fromEnd.along).toBeCloseTo(2, 1);
  });

  it("never looks past the ends of an open track", () => {
    const near = nearestNear(hairpin, 0, -5, 1, 6);
    expect(near.along).toBe(0);
    expect(near.distance).toBeCloseTo(5, 9);
  });

  /**
   * The plain search: every stretch the window takes in, one by one from the
   * window's start, keeping the first of any that are equally near.
   */
  function oneByOne(track: Track, x: number, z: number, hint: number, window: number): TrackNearest {
    const stretches = track.xs.length - 1;
    // The stretch a distance along the track falls on.
    const on = (d: number) => {
      let i = 0;
      while (i < stretches - 1 && track.along[i + 1] <= d) i++;
      return i;
    };
    const order: number[] = [];
    const centre = wrapAlong(track, hint);
    if (track.closed && window * 2 >= track.length) for (let i = 0; i < stretches; i++) order.push(i);
    else if (track.closed) {
      const last = on(wrapAlong(track, centre + window));
      for (let i = on(wrapAlong(track, centre - window)); ; i = (i + 1) % stretches) {
        order.push(i);
        if (i === last) break;
      }
    } else for (let i = on(Math.max(0, centre - window)); i <= on(Math.min(track.length, centre + window)); i++) order.push(i);
    let best: TrackNearest = { along: 0, distance: Infinity, side: 0 };
    for (const i of order) {
      const ex = track.xs[i + 1] - track.xs[i];
      const ez = track.zs[i + 1] - track.zs[i];
      const lengthSq = ex * ex + ez * ez || 1;
      const t = Math.min(1, Math.max(0, ((x - track.xs[i]) * ex + (z - track.zs[i]) * ez) / lengthSq));
      const px = track.xs[i] + ex * t;
      const pz = track.zs[i] + ez * t;
      const distance = Math.hypot(x - px, z - pz);
      if (distance < best.distance) {
        best = { along: track.along[i] + (track.along[i + 1] - track.along[i]) * t, distance, side: ((x - px) * -ez + (z - pz) * ex) / Math.sqrt(lengthSq) };
      }
    }
    return best;
  }

  it("finds exactly what looking at every stretch in the window one by one finds, wherever the spot and however wide the window", () => {
    // Straights a metre a point with round bends, as a race circuit is; a smooth loop with longer stretches; and a hairpin.
    const loop = roundedLoop(
      CIRCUIT.map((corner, i) => ({ ...corner, radius: 4 + i * 2 })),
      1,
    );
    const wiggly = groundLoop(CIRCUIT);
    let seed = 12345;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const track of [loop, wiggly, hairpin]) {
      const span = Math.max(track.maxX - track.minX, track.maxZ - track.minZ);
      for (let n = 0; n < 1500; n++) {
        // Anywhere about the track, near its line, or right on one of its points where two stretches meet.
        const k = Math.floor(random() * track.xs.length);
        const kind = n % 3;
        const x = kind === 0 ? track.minX - 10 + random() * (span + 20) : track.xs[k] + (kind === 1 ? (random() - 0.5) * 12 : 0);
        const z = kind === 0 ? track.minZ - 10 + random() * (span + 20) : track.zs[k] + (kind === 1 ? (random() - 0.5) * 12 : 0);
        const hint = kind === 0 ? (random() - 0.5) * 3 * track.length : track.along[k] + (random() - 0.5) * 8;
        // A window less than nothing is nonsense, but it gives the same answer too.
        const window = [2, 6, 15, 40, track.length, -3][n % 6];
        expect(nearestNear(track, x, z, hint, window), `${x},${z} near ${hint} within ${window}`).toEqual(oneByOne(track, x, z, hint, window));
      }
    }
  });
});

describe("a loop of straights and round bends", () => {
  /** A square, forty units a side, driven east along its south side first: anticlockwise on a map, so every bend is to the left. */
  const SQUARE = [
    { x: 20, z: 20, radius: 8 },
    { x: 20, z: -20, radius: 8 },
    { x: -20, z: -20, radius: 8 },
    { x: -20, z: 20, radius: 8 },
  ];
  const loop = roundedLoop(SQUARE);

  it("starts in the middle of the straight that leads to its first corner, and closes", () => {
    expect(loop.closed).toBe(true);
    expect(loop.xs[0]).toBeCloseTo(0, 9);
    expect(loop.zs[0]).toBeCloseTo(20, 9);
    const last = loop.xs.length - 1;
    expect(loop.xs[last]).toBe(loop.xs[0]);
    expect(loop.zs[last]).toBe(loop.zs[0]);
    const pose = poseAt(loop, 1);
    expect(pose.dirX).toBeCloseTo(1, 9);
    expect(pose.dirZ).toBeCloseTo(0, 9);
  });

  it("keeps every point on a side of the square or on a bend of exactly the radius asked for", () => {
    for (let i = 0; i < loop.xs.length; i++) {
      const x = loop.xs[i];
      const z = loop.zs[i];
      const onSide = Math.abs(Math.abs(x) - 20) < 1e-9 || Math.abs(Math.abs(z) - 20) < 1e-9;
      // The middle of the bend at each corner is eight units in from both sides.
      const fromBend = Math.hypot(Math.abs(x) - 12, Math.abs(z) - 12);
      const onBend = Math.abs(x) >= 12 - 1e-9 && Math.abs(z) >= 12 - 1e-9 && Math.abs(fromBend - 8) < 1e-9;
      expect(onSide || onBend, `${x},${z}`).toBe(true);
    }
  });

  it("is as long as its straights and its bends together", () => {
    const exact = 4 * (40 - 16) + 2 * Math.PI * 8;
    expect(loop.length).toBeGreaterThan(exact - 0.1);
    expect(loop.length).toBeLessThanOrEqual(exact + 1e-9);
  });

  it("lays its points about a step apart, never two in the same place", () => {
    for (let i = 1; i < loop.along.length; i++) {
      const gap = loop.along[i] - loop.along[i - 1];
      expect(gap).toBeGreaterThan(1e-6);
      expect(gap).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it("says how sharply it bends, and which way", () => {
    // Half way along the first straight after the start: no bend.
    expect(bendAt(loop, 4)).toBeCloseTo(0, 6);
    // The middle of the first bend: to the left, as sharp as a circle of radius eight.
    const middle = 12 + (Math.PI * 8) / 4;
    expect(bendAt(loop, middle)).toBeCloseTo(-1 / 8, 2);
    // Driven the other way round, the same bends are to the right.
    const clockwise = roundedLoop([...SQUARE].reverse());
    expect(bendAt(clockwise, 12 + (Math.PI * 8) / 4)).toBeCloseTo(1 / 8, 2);
  });

  it("makes a hairpin of two corners whose bends meet", () => {
    const hairpin = roundedLoop([
      { x: 30, z: 10, radius: 10 },
      { x: 30, z: -10, radius: 10 },
      { x: -30, z: -10, radius: 10 },
      { x: -30, z: 10, radius: 10 },
    ]);
    // Two half circles and two straights.
    const exact = 2 * 40 + 2 * Math.PI * 10;
    expect(hairpin.length).toBeGreaterThan(exact - 0.1);
    expect(hairpin.length).toBeLessThanOrEqual(exact + 1e-9);
  });

  it("refuses bends too wide to fit between their corners", () => {
    expect(() =>
      roundedLoop([
        { x: 20, z: 20, radius: 25 },
        { x: 20, z: -20, radius: 25 },
        { x: -20, z: -20, radius: 8 },
        { x: -20, z: 20, radius: 8 },
      ]),
    ).toThrow(/fit/);
  });
});

describe("how far ahead along a track one place is of another", () => {
  const square = roundedLoop(
    [
      { x: 20, z: 0, radius: 5 },
      { x: 20, z: 20, radius: 5 },
      { x: 0, z: 20, radius: 5 },
      { x: 0, z: 0, radius: 5 },
    ],
    1,
  );

  it("is simply the distance between them on an open track, less than nothing for a place behind", () => {
    expect(aheadAlong(STRAIGHT, 2, 9)).toBe(7);
    expect(aheadAlong(STRAIGHT, 9, 2)).toBe(-7);
    expect(aheadAlong(STRAIGHT, 4, 4)).toBe(0);
  });

  it("goes the shorter way round a loop, past the start line if need be", () => {
    const lap = square.length;
    expect(aheadAlong(square, 3, 10)).toBeCloseTo(7, 9);
    expect(aheadAlong(square, 10, 3)).toBeCloseTo(-7, 9);
    // Just before the line to just after it is a few steps on, not a lap back.
    expect(aheadAlong(square, lap - 2, 3)).toBeCloseTo(5, 9);
    expect(aheadAlong(square, 3, lap - 2)).toBeCloseTo(-5, 9);
    // Never more than half a lap either way.
    for (let to = 0; to < lap; to += 1.7) expect(Math.abs(aheadAlong(square, 5, to))).toBeLessThanOrEqual(lap / 2 + 1e-9);
  });

  it("takes places written past the ends of a loop for what they are", () => {
    const lap = square.length;
    expect(aheadAlong(square, -4, 3)).toBeCloseTo(7, 9);
    expect(aheadAlong(square, lap + 2, lap * 3 + 6)).toBeCloseTo(4, 9);
  });
});

describe("a loop of straights and round bends in the air", () => {
  const SQUARE = [
    { x: 40, z: 0, radius: 10 },
    { x: 40, z: 40, radius: 10 },
    { x: -40, z: 40, radius: 10 },
    { x: -40, z: 0, radius: 10 },
  ];
  const HEIGHTS = [
    { x: 0, z: 0, y: 5 },
    { x: 40, z: 20, y: 12 },
    { x: 0, z: 40, y: 7 },
    { x: -40, z: 20, y: 15 },
  ];

  it("lies on the ground as the flat one does, and is a little longer for its ups and downs", () => {
    const flat = roundedLoop(SQUARE);
    const loop = roundedSkyLoop(SQUARE, HEIGHTS);
    expect(Array.from(loop.xs)).toEqual(Array.from(flat.xs));
    expect(Array.from(loop.zs)).toEqual(Array.from(flat.zs));
    expect(loop.closed).toBe(true);
    expect(loop.length).toBeGreaterThan(flat.length);
    expect(loop.length).toBeLessThan(flat.length * 1.05);
  });

  it("is as high as asked where asked, level there, and between the two heights on either side everywhere else", () => {
    const loop = roundedSkyLoop(SQUARE, HEIGHTS);
    for (const mark of HEIGHTS) {
      const near = nearestOnTrack(loop, mark.x, mark.z)!;
      const pose = poseAt(loop, near.along);
      expect(pose.y).toBeCloseTo(mark.y, 1);
      expect(Math.abs(pose.climb)).toBeLessThan(0.03);
    }
    for (let s = 0; s < loop.length; s += 1) {
      const { y } = poseAt(loop, s);
      expect(y).toBeGreaterThanOrEqual(5 - 1e-6);
      expect(y).toBeLessThanOrEqual(15 + 1e-6);
      // No step anywhere, the join from the last point to the first included.
      expect(Math.abs(poseAt(loop, s + 1).y - y)).toBeLessThan(0.5);
    }
  });

  it("begins and ends every climb gently: half way up in the middle, and hardly risen a tenth of the way along", () => {
    const loop = roundedSkyLoop(SQUARE, HEIGHTS);
    const from = nearestOnTrack(loop, 0, 0)!.along;
    const to = nearestOnTrack(loop, 40, 20)!.along;
    const up = (share: number) => (poseAt(loop, from + (to - from) * share).y - 5) / (12 - 5);
    expect(up(0.5)).toBeCloseTo(0.5, 1);
    expect(up(0.1)).toBeLessThan(0.06);
    expect(up(0.9)).toBeGreaterThan(0.94);
  });

  it("takes its heights in any order, and is level all round with only one", () => {
    const shuffled = roundedSkyLoop(SQUARE, [HEIGHTS[2], HEIGHTS[0], HEIGHTS[3], HEIGHTS[1]]);
    expect(Array.from(shuffled.ys)).toEqual(Array.from(roundedSkyLoop(SQUARE, HEIGHTS).ys));
    expect(new Set(Array.from(roundedSkyLoop(SQUARE, [HEIGHTS[1]]).ys))).toEqual(new Set([12]));
  });
});

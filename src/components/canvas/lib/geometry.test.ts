import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { at, ball, box, clipBelow, insideOut, leafy, madeAt, madeBy, madeOf, merge, mirrored, moonShape, paint, paintFaces, paintGradient, skin, topAt, tube, turned, unmarked, windOnly, withoutMarks } from "./geometry";
import { SURFACE_ROOM, SURFACES, surfaces, type Surface } from "./surfaces";

/** Every corner of a geometry. */
function corners(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const positions = geometry.attributes.position;
  return Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i));
}

/** The corners of every triangle, three at a time. */
function triangles(geometry: THREE.BufferGeometry): [number, number, number][] {
  const index = geometry.index!;
  return Array.from({ length: index.count / 3 }, (_, i) => [index.getX(i * 3), index.getX(i * 3 + 1), index.getX(i * 3 + 2)]);
}

/** How much room a closed shape holds: only right when every triangle faces outward. */
function volume(geometry: THREE.BufferGeometry): number {
  const points = corners(geometry);
  let sum = 0;
  for (const [a, b, c] of triangles(geometry)) sum += points[a].dot(points[b].clone().cross(points[c])) / 6;
  return sum;
}

describe("a ball", () => {
  it("is round whatever its size: each corner on it once, shared by the triangles that meet there, and lit straight outwards", () => {
    for (const [detail, faces] of [20, 80, 180, 320].entries()) {
      for (const radius of [0.02, 0.35, 1, 12]) {
        const name = `${radius} at ${detail}`;
        const round = ball(radius, detail);
        const points = corners(round);
        expect(round.index!.count, name).toBe(faces * 3);
        // A closed ball of triangles has half as many corners as it has faces, and two more.
        expect(points.length, name).toBe(faces / 2 + 2);
        const normal = new THREE.Vector3();
        points.forEach((point, i) => {
          expect(point.length() / radius, name).toBeCloseTo(1, 5);
          normal.fromBufferAttribute(round.attributes.normal, i);
          expect(normal.length(), name).toBeCloseTo(1, 5);
          expect(normal.dot(point) / radius, name).toBeCloseTo(1, 5);
        });
        // No two corners in one place, and its faces all about the same size.
        const nearest = Math.min(...points.slice(1).map((point) => point.distanceTo(points[0])));
        expect(nearest / radius, name).toBeGreaterThan(0.2);
        const areas = each(round).map(([a, b, c]) => new THREE.Triangle(a, b, c).getArea() / (radius * radius));
        expect(Math.max(...areas) / Math.min(...areas), name).toBeLessThan(2.2);
        expect(room(round) / radius ** 3, name).toBeGreaterThan(2.5);
        expect(Object.keys(round.attributes).sort(), name).toEqual(["normal", "position"]);
      }
    }
  });

  it("is a new one each time: squashing one, or turning it inside out, leaves the next round", () => {
    const first = ball(0.5, 1);
    const triangles = [...first.index!.array];
    const squashed = at(first, { p: [0, 3, 0], s: [1, 0.2, 1] });
    squashed.index!.array.reverse();
    squashed.attributes.normal.setXYZ(0, 9, 9, 9);
    const next = ball(0.5, 1);
    expect([...next.index!.array]).toEqual(triangles);
    expect(room(next)).toBeGreaterThan(2.5 * 0.125);
    const normal = new THREE.Vector3();
    corners(next).forEach((point, i) => {
      expect(point.length()).toBeCloseTo(0.5, 6);
      expect(normal.fromBufferAttribute(next.attributes.normal, i).dot(point)).toBeCloseTo(0.5, 6);
    });
    expect(boundsOf(next).max.y).toBeLessThan(0.51);
  });
});

describe("a tube: a neck, a tail, a trunk", () => {
  const straight = tube(
    [
      { p: [0, 0, 0], r: 0.3 },
      { p: [0, 1, 0], r: 0.2 },
      { p: [0, 2, 0], r: 0.1 },
    ],
    12,
    3,
  );

  it("is as thick as each joint says where it goes through that joint", () => {
    const all = corners(straight);
    for (const [y, radius] of [
      [0, 0.3],
      [1, 0.2],
      [2, 0.1],
    ]) {
      const ring = all.filter((point) => Math.abs(point.y - y) < 1e-6);
      expect(ring).toHaveLength(12);
      for (const point of ring) expect(Math.hypot(point.x, point.z)).toBeCloseTo(radius, 5);
    }
  });

  it("gets thinner evenly from one joint to the next", () => {
    const between = corners(straight).filter((point) => point.y > 1e-6 && point.y < 2 - 1e-6);
    expect(between.length).toBeGreaterThan(12 * 4);
    for (const point of between) expect(Math.hypot(point.x, point.z)).toBeCloseTo(0.3 - 0.1 * point.y, 3);
  });

  it("is rounded off at both ends", () => {
    straight.computeBoundingBox();
    expect(straight.boundingBox!.min.y).toBeCloseTo(-0.3, 5);
    expect(straight.boundingBox!.max.y).toBeCloseTo(2.1, 5);
    // The round ends never stick out sideways.
    expect(straight.boundingBox!.max.x).toBeLessThanOrEqual(0.3 + 1e-6);
  });

  it("is closed all the way round: every edge joins exactly two triangles", () => {
    const edges = new Map<string, number>();
    for (const [a, b, c] of triangles(straight)) {
      for (const [from, to] of [
        [a, b],
        [b, c],
        [c, a],
      ]) {
        const key = from < to ? `${from}-${to}` : `${to}-${from}`;
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
    expect([...edges.values()].every((count) => count === 2)).toBe(true);
  });

  it("faces outward everywhere", () => {
    const even = tube(
      [
        { p: [0, 0, 0], r: 0.2 },
        { p: [0, 2, 0], r: 0.2 },
      ],
      16,
      2,
    );
    // A pipe 2 long with half a ball on each end.
    const exact = Math.PI * 0.2 ** 2 * 2 + (4 / 3) * Math.PI * 0.2 ** 3;
    expect(volume(even)).toBeGreaterThan(exact * 0.9);
    expect(volume(even)).toBeLessThan(exact);
    // Smooth shading: the normal at each corner points away from the middle line.
    const normals = even.attributes.normal;
    corners(even).forEach((point, i) => {
      const normal = new THREE.Vector3().fromBufferAttribute(normals, i);
      const outward = new THREE.Vector3(point.x, point.y < 0 ? point.y : point.y > 2 ? point.y - 2 : 0, point.z).normalize();
      expect(normal.dot(outward)).toBeGreaterThan(0.9);
    });
  });

  it("bends smoothly through its joints and keeps its thickness round the bend", () => {
    const joints = [
      { p: [0, 0, 0], r: 0.25 },
      { p: [0, 1, 0], r: 0.25 },
      { p: [1, 2, 0], r: 0.25 },
      { p: [2, 2, 0], r: 0.25 },
    ] as const;
    const bent = tube(joints, 10, 4);
    const middle = new THREE.CatmullRomCurve3(
      joints.map((joint) => new THREE.Vector3(...joint.p)),
      false,
      "centripetal",
    ).getPoints(240);
    for (const point of corners(bent)) {
      const nearest = Math.min(...middle.map((m) => m.distanceTo(point)));
      expect(nearest).toBeLessThan(0.25 + 1e-3);
    }
    // It holds about as much as a straight pipe of the same length would: it is not pinched in the bends.
    let length = 0;
    for (let i = 1; i < middle.length; i++) length += middle[i].distanceTo(middle[i - 1]);
    const pipe = Math.PI * 0.25 ** 2 * length + (4 / 3) * Math.PI * 0.25 ** 3;
    expect(volume(bent)).toBeGreaterThan(pipe * 0.85);
    expect(volume(bent)).toBeLessThan(pipe * 1.02);
  });

  it("costs few triangles", () => {
    // Eleven rings of twelve sides, and a tip at each end.
    expect(triangles(straight).length).toBeLessThan(300);
  });

  it("will not make a tube from one joint alone", () => {
    expect(() => tube([{ p: [0, 0, 0], r: 1 }])).toThrow();
  });
});

describe("a shape turned on a lathe: a pot, a vase, a plate", () => {
  // A spinning top: narrow at the foot, widest a little way up, pointed on top.
  const top = turned(
    [
      [0.1, 0],
      [0.4, 0.3],
      [0, 0.9],
    ],
    12,
  );

  it("is as wide at each height as its outline says", () => {
    const all = corners(top);
    for (const [radius, y] of [
      [0.1, 0],
      [0.4, 0.3],
      [0, 0.9],
    ]) {
      const ring = all.filter((point) => Math.abs(point.y - y) < 1e-6);
      expect(ring.length).toBeGreaterThanOrEqual(12);
      for (const point of ring) expect(Math.hypot(point.x, point.z)).toBeCloseTo(radius, 5);
    }
  });

  it("faces outward", () => {
    // Two cone slices: a third of the height times (R² + Rr + r²) each, for a round one.
    const exact = (Math.PI / 3) * (0.3 * (0.1 ** 2 + 0.1 * 0.4 + 0.4 ** 2) + 0.6 * 0.4 ** 2);
    // The open foot is flat on the ground, so it adds nothing to the sum.
    expect(volume(top)).toBeGreaterThan(exact * 0.9);
    expect(volume(top)).toBeLessThan(exact);
  });

  it("can be painted and joined to the other parts of a model", () => {
    expect(() => merge([paint(top, "#ffcc00"), paint(ball(0.2), "#ffffff")])).not.toThrow();
  });

  it("has no triangles without a size where its outline touches the middle, so that a leg or a hat costs what can be seen of it", () => {
    // Closed at both ends: a fan of eight at the foot and at the top, and two for each side of each band between them.
    const drop = turned([[0, 0], [1, 0.2], [1, 1.6], [0, 2]], 8);
    expect(triangles(drop)).toHaveLength(8 + 16 + 8);
    const points = corners(drop);
    for (const [a, b, c] of triangles(drop)) expect(points[b].clone().sub(points[a]).cross(points[c].clone().sub(points[a])).length()).toBeGreaterThan(1e-6);
    expect(volume(drop)).toBeGreaterThan(0);
    // Open at both ends, nothing is left out.
    expect(triangles(turned([[1, 0], [1, 1]], 8))).toHaveLength(16);
  });
});

describe("the lit part of a moon", () => {
  const outline = (lit: number, side: "left" | "right", radius = 1) => moonShape(radius, lit, side).getPoints(24);
  const area = (points: THREE.Vector2[]) => Math.abs(THREE.ShapeUtils.area(points));

  it("takes up as much of the disc as is lit", () => {
    for (const lit of [0.25, 0.5, 0.75, 1]) {
      expect(area(outline(lit, "right")) / Math.PI, `lit ${lit}`).toBeCloseTo(lit, 1);
      expect(area(outline(lit, "left", 2)) / (Math.PI * 4), `lit ${lit}`).toBeCloseTo(lit, 1);
    }
  });

  it("stays inside the round edge of the moon, and reaches it on the lit side", () => {
    for (const lit of [0.25, 0.5, 0.75, 1]) {
      const points = outline(lit, "right", 0.5);
      for (const point of points) expect(point.length()).toBeLessThan(0.5 + 1e-6);
      expect(Math.max(...points.map((point) => point.x))).toBeCloseTo(0.5, 3);
      expect(Math.max(...points.map((point) => point.y))).toBeCloseTo(0.5, 3);
      expect(Math.min(...points.map((point) => point.y))).toBeCloseTo(-0.5, 3);
    }
  });

  it("is a thin crescent, a half or a nearly whole disc: the dark edge moves across the moon", () => {
    const darkEdge = (lit: number) => outline(lit, "right").filter((point) => Math.abs(point.y) < 0.05 && point.x < 0.99).map((point) => point.x);
    // At the height of the middle, the dark edge is half way out, in the middle, and half way out on the other side.
    for (const x of darkEdge(0.25)) expect(x).toBeCloseTo(0.5, 1);
    for (const x of darkEdge(0.5)) expect(x).toBeCloseTo(0, 1);
    for (const x of darkEdge(0.75)) expect(x).toBeCloseTo(-0.5, 1);
    expect(darkEdge(0.25).length).toBeGreaterThan(0);
    expect(darkEdge(0.75).length).toBeGreaterThan(0);
  });

  it("is lit on the side it is asked for: left is the mirror image of right", () => {
    const right = outline(0.25, "right");
    const left = outline(0.25, "left");
    expect(Math.min(...right.map((point) => point.x))).toBeGreaterThan(-1e-6);
    expect(Math.max(...left.map((point) => point.x))).toBeLessThan(1e-6);
    expect(area(left)).toBeCloseTo(area(right), 6);
  });

  it("has no shape at all for a moon that is not lit", () => {
    expect(() => moonShape(1, 0, "right")).toThrow();
    expect(() => moonShape(1, 1.2, "left")).toThrow();
  });
});

describe("how high a shape is over a point: where to set an eye on a face, a shell on a rock", () => {
  it("is the height of a slope right there, in between its corners", () => {
    // A ramp that climbs from 0 at x = 0 to 2 at x = 4, and is level across.
    const ramp = skin([
      [
        [0, 0, 0],
        [0, 0, 2],
      ],
      [
        [4, 2, 0],
        [4, 2, 2],
      ],
    ]);
    expect(topAt(ramp, 1, 1)).toBeCloseTo(0.5, 6);
    expect(topAt(ramp, 3, 0.25)).toBeCloseTo(1.5, 6);
    // Its edges and corners belong to it.
    expect(topAt(ramp, 0, 0)).toBeCloseTo(0, 6);
    expect(topAt(ramp, 4, 2)).toBeCloseTo(2, 6);
    expect(topAt(ramp, 2, 2)).toBeCloseTo(1, 6);
  });

  it("is the same whichever side the slope is seen from", () => {
    const rows: [number, number, number][][] = [
      [
        [0, 0, 0],
        [0, 0, 2],
      ],
      [
        [4, 2, 0],
        [4, 2, 2],
      ],
    ];
    expect(topAt(skin(rows, true), 1, 1)).toBeCloseTo(topAt(skin(rows), 1, 1)!, 6);
  });

  it("is the top of a solid shape, not its underside", () => {
    expect(topAt(ball(1, 2), 0, 0)).toBeGreaterThan(0.95);
    expect(topAt(ball(1, 2), 0, 0)).toBeLessThanOrEqual(1 + 1e-6);
    // Half-way out, a ball is 0.866 high: this one is drawn with flat faces, so a little less.
    expect(topAt(ball(1, 2), 0.5, 0)).toBeGreaterThan(0.82);
    expect(topAt(ball(1, 2), 0.5, 0)).toBeLessThan(0.867);
  });

  it("is the higher of two parts where one stands on the other", () => {
    const table = merge([paint(box(2, 0.2, 2), "#ffffff"), paint(at(box(0.5, 0.5, 0.5), { p: [0.5, 0.35, 0] }), "#ffffff")]);
    expect(topAt(table, -0.5, 0)).toBeCloseTo(0.1, 6);
    expect(topAt(table, 0.5, 0)).toBeCloseTo(0.6, 6);
  });

  it("is nothing at all beside the shape", () => {
    expect(topAt(ball(1, 2), 1.5, 0)).toBeNull();
    expect(topAt(box(2, 0.2, 2), 0, 1.01)).toBeNull();
  });

  it("does not count a wall seen edge-on from above", () => {
    // Over the side wall of a box, only its top and bottom are there to stand on.
    expect(topAt(box(2, 1, 2), 1, 0)).toBeCloseTo(0.5, 6);
  });
});

/** The corners of every triangle, three at a time, whether the corners are shared or not. */
function each(geometry: THREE.BufferGeometry): [THREE.Vector3, THREE.Vector3, THREE.Vector3][] {
  const points = corners(geometry);
  const index = geometry.index;
  const count = index ? index.count : points.length;
  const at = (i: number) => points[index ? index.getX(i) : i];
  return Array.from({ length: count / 3 }, (_, i) => [at(i * 3), at(i * 3 + 1), at(i * 3 + 2)]);
}

/** How much room a closed shape holds, from its triangles as they come: only right when every one faces outward. */
const room = (geometry: THREE.BufferGeometry) => each(geometry).reduce((sum, [a, b, c]) => sum + a.dot(b.clone().cross(c)) / 6, 0);

/** How much skin a shape has. */
const area = (geometry: THREE.BufferGeometry) => each(geometry).reduce((sum, [a, b, c]) => sum + b.clone().sub(a).cross(c.clone().sub(a)).length() / 2, 0);

function boundsOf(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!.clone();
}

describe("a mirror image: the other wing, the other arm", () => {
  // An arm off to one side, hanging down from its shoulder and reaching forward a little.
  const arm = () => paint(at(box(0.2, 0.6, 0.3), { p: [0.3, -0.3, 0.1], r: [0.3, 0, 0.2] }), "#c08040");

  it("is the same shape on the other side of the middle", () => {
    const one = boundsOf(arm());
    const other = boundsOf(mirrored(arm()));
    expect(other.min.x).toBeCloseTo(-one.max.x, 6);
    expect(other.max.x).toBeCloseTo(-one.min.x, 6);
    for (const axis of ["y", "z"] as const) {
      expect(other.min[axis]).toBeCloseTo(one.min[axis], 6);
      expect(other.max[axis]).toBeCloseTo(one.max[axis], 6);
    }
    expect(area(mirrored(arm()))).toBeCloseTo(area(arm()), 6);
  });

  it("still faces outward, and is lit from outside", () => {
    const other = mirrored(arm());
    expect(room(arm())).toBeGreaterThan(0);
    expect(room(other)).toBeCloseTo(room(arm()), 6);
    const middle = boundsOf(other).getCenter(new THREE.Vector3());
    const normals = other.attributes.normal;
    const points = corners(other);
    for (let i = 0; i < points.length; i++) {
      const normal = new THREE.Vector3().fromBufferAttribute(normals, i);
      expect(normal.dot(points[i].clone().sub(middle)), `${i}`).toBeGreaterThan(0);
    }
  });

  it("keeps its colours, and leaves the shape it was made from as it was", () => {
    const one = arm();
    const before = corners(one);
    const other = mirrored(one);
    expect(corners(one).every((corner, i) => corner.equals(before[i]))).toBe(true);
    expect(other.attributes.color.count).toBe(other.attributes.position.count);
    expect(other.attributes.traits.count).toBe(other.attributes.position.count);
    expect(new THREE.Color().fromBufferAttribute(other.attributes.color, 0).getHexString()).toBe("c08040");
  });
});

describe("a model cut off flat: a friend sitting down inside a kart", () => {
  // A block standing on the ground, a metre each way, dark at its foot and pale at its top.
  const block = () => paintGradient(at(box(1, 1, 1), { p: [0, 0.5, 0] }), "#000000", "#ffffff");

  it("keeps all of it above the cut and none of it below", () => {
    const kept = boundsOf(clipBelow(block(), 0.3));
    expect(kept.min.y).toBeCloseTo(0.3, 6);
    expect(kept.max.y).toBeCloseTo(1, 6);
    for (const axis of ["x", "z"] as const) {
      expect(kept.min[axis]).toBeCloseTo(-0.5, 6);
      expect(kept.max[axis]).toBeCloseTo(0.5, 6);
    }
  });

  it("cuts the triangles it goes through along the cut, so the sides come right down to it", () => {
    // The top, a metre square, and four sides each a metre wide and 0.7 m high above the cut.
    expect(area(clipBelow(block(), 0.3))).toBeCloseTo(1 + 4 * 0.7, 5);
    // Every triangle left faces the way the side it came from faced.
    for (const [a, b, c] of each(clipBelow(block(), 0.3))) {
      const facing = b.clone().sub(a).cross(c.clone().sub(a));
      const middle = a.clone().add(b).add(c).divideScalar(3).sub(new THREE.Vector3(0, 0.5, 0));
      expect(facing.dot(middle)).toBeGreaterThan(0);
    }
  });

  it("gives the corners it makes on the cut the colour and lighting of the side there", () => {
    const kept = clipBelow(block(), 0.3);
    const points = corners(kept);
    const color = new THREE.Color();
    const normal = new THREE.Vector3();
    let onCut = 0;
    for (let i = 0; i < points.length; i++) {
      color.fromBufferAttribute(kept.attributes.color, i);
      // The gradient is linear in height, so the colour at any corner tells its height.
      expect(color.r, `${i}`).toBeCloseTo(points[i].y, 5);
      expect(normal.fromBufferAttribute(kept.attributes.normal, i).length(), `${i}`).toBeCloseTo(1, 5);
      if (Math.abs(points[i].y - 0.3) < 1e-6) onCut++;
    }
    expect(onCut).toBeGreaterThan(7);
    expect(kept.attributes.traits.count).toBe(points.length);
  });

  it("leaves a part wholly below the cut out, and keeps one wholly above it whole", () => {
    expect(clipBelow(block(), 1.5).attributes.position.count).toBe(0);
    const whole = clipBelow(block(), -0.5);
    expect(area(whole)).toBeCloseTo(6, 5);
    expect(room(whole)).toBeCloseTo(1, 5);
  });
});

describe("a bush that gives way", () => {
  it("stands still on the ground and moves the more the higher up, evenly, by no more than it is told", () => {
    const bush = leafy(paint(new THREE.SphereGeometry(1, 8, 6), "#ffffff"), 0.05);
    const { position, traits } = bush.attributes;
    for (let i = 0; i < position.count; i++) expect(traits.getY(i)).toBeCloseTo(Math.max(0, position.getY(i)) * 0.05, 6);
  });

  it("is told from what only the wind may move, such as a waving arm: that sways below nothing, by as much", () => {
    const arm = windOnly(leafy(paint(new THREE.SphereGeometry(1, 8, 6), "#ffffff"), 0.05));
    const { position, traits } = arm.attributes;
    for (let i = 0; i < position.count; i++) expect(traits.getY(i)).toBeCloseTo(-Math.max(0, position.getY(i)) * 0.05, 6);
  });
});

describe("what a model is made of", () => {
  const WOODEN = "#0a0b0c";
  const STONY = "#0a0b0d";
  surfaces({ wood: WOODEN, stone: STONY });
  const idOf = (surface: Surface) => SURFACES.indexOf(surface);
  /** The surfaces its corners are said to have, each once. */
  const madeIn = (geometry: THREE.BufferGeometry) => [...new Set(Array.from({ length: geometry.attributes.made?.count ?? 0 }, (_, i) => madeAt(geometry, i)))];

  it("is remembered corner by corner from the colour it is painted in", () => {
    const plank = paint(box(1, 1, 1), WOODEN);
    expect(plank.attributes.made.count).toBe(plank.attributes.position.count);
    expect(plank.attributes.made.array).toBeInstanceOf(Int16Array);
    expect(madeIn(plank)).toEqual([idOf("wood")]);
    // Either end of a gradient says it.
    expect(madeIn(paintGradient(box(1, 1, 1), "#0a0b0e", WOODEN))).toEqual([idOf("wood")]);
    expect(madeIn(paintGradient(box(1, 1, 1), STONY, "#0a0b0e"))).toEqual([idOf("stone")]);
  });

  it("is told face by face where every face has a colour of its own", () => {
    const pillar = paintFaces(box(1, 1, 1), (middle) => (middle.y > 0.4 ? STONY : middle.y < -0.4 ? WOODEN : "#0a0b0e"));
    const { made, position } = pillar.attributes;
    for (let i = 0; i < made.count; i += 3) {
      const y = (position.getY(i) + position.getY(i + 1) + position.getY(i + 2)) / 3;
      for (let k = 0; k < 3; k++) expect(madeAt(pillar, i + k)).toBe(y > 0.4 ? idOf("stone") : y < -0.4 ? idOf("wood") : 0);
    }
  });

  it("goes with a number of the part it was painted as, so that two boards that touch can be told apart", () => {
    const board = () => box(0.2, 1, 0.05);
    const marks = (geometry: THREE.BufferGeometry, from = 0, to = geometry.attributes.made.count) => [...new Set(Array.from({ length: to - from }, (_, i) => geometry.attributes.made.getX(from + i)))];
    const row = merge([0, 1, 2, 3].map((i) => paint(at(board(), { p: [i * 0.2, 0, 0] }), WOODEN)));
    const each = [0, 1, 2, 3].map((i) => marks(row, i * 24, i * 24 + 24));
    for (const own of each) expect(own).toHaveLength(1);
    expect(new Set(each.flat()).size).toBe(4);
    // One that was painted once and put in many places, by itself or as part of something, is many boards all the same.
    const plank = paint(board(), WOODEN);
    const pair = merge([plank, paint(at(board(), { p: [0, 0, 1] }), WOODEN)]);
    const copies = merge([plank, at(plank.clone(), { p: [0.2, 0, 0] }), at(plank.clone(), { p: [0.4, 0, 0] }), at(pair.clone(), { p: [0.6, 0, 0] }), at(pair.clone(), { p: [0.8, 0, 0] })]);
    expect(marks(copies)).toHaveLength(7);
    expect(madeIn(copies)).toEqual([idOf("wood")]);
    // Those it was made from keep the numbers they had, and the same model has the same ones each time.
    expect(marks(plank)).toEqual(marks(paint(board(), WOODEN)));
    // Two things on one part are two, and what is made of nothing has no number.
    const both = paintFaces(box(1, 1, 1), (middle) => (middle.y > 0.4 ? STONY : middle.y < -0.4 ? WOODEN : "#0a0b0e"));
    expect(marks(both)).toHaveLength(3);
    expect(marks(both)).toContain(0);
    expect(marks(merge([both, both.clone()]))).toHaveLength(5);
  });

  it("keeps the number of its part when it is said anew what it is", () => {
    const part = paint(box(1, 1, 1), WOODEN);
    const before = part.attributes.made.getX(0) - madeAt(part, 0);
    madeOf(part, "stone");
    expect(part.attributes.made.getX(0) - madeAt(part, 0)).toBe(before);
    expect(before).toBeGreaterThan(0);
    expect(part.attributes.made.getX(0)).toBeLessThan(32768);
  });

  it("can be asked of any corner, whatever else is written beside it", () => {
    const plank = merge([paint(box(1, 1, 1), WOODEN), paint(ball(1, 1), "#0a0b0e")]);
    const { made } = plank.attributes;
    expect(madeAt(plank, 0)).toBe(idOf("wood"));
    expect(madeAt(plank, made.count - 1)).toBe(0);
    made.setX(0, idOf("wood") + 5 * SURFACE_ROOM);
    expect(madeAt(plank, 0)).toBe(idOf("wood"));
    expect(madeAt(paint(ball(1, 1), "#0a0b0e"), 0)).toBe(0);
  });

  it("is not carried by what is made of nothing in particular", () => {
    expect(paint(box(1, 1, 1), "#0a0b0e").attributes.made).toBeUndefined();
    expect(paintFaces(box(1, 1, 1), () => "#0a0b0e").attributes.made).toBeUndefined();
    expect(merge([paint(box(1, 1, 1), "#0a0b0e"), paint(ball(1, 1), "#0a0b0e")]).attributes.made).toBeUndefined();
    // Painted over in a colour that says nothing, it is nothing again.
    expect(paint(paint(box(1, 1, 1), WOODEN), "#0a0b0e").attributes.made).toBeUndefined();
  });

  it("stays with every part when parts are joined, cut and turned", () => {
    const plain = paint(ball(0.5, 1), "#0a0b0e");
    const cut = clipBelow(paint(box(1, 1, 1), STONY), 0);
    const whole = merge([paint(box(1, 1, 1), WOODEN), plain, cut, mirrored(insideOut(paint(box(1, 1, 1), STONY)))]);
    expect(whole.attributes.made.count).toBe(whole.attributes.position.count);
    expect(whole.attributes.made.array).toBeInstanceOf(Int16Array);
    expect(madeIn(whole).sort()).toEqual([0, idOf("wood"), idOf("stone")].sort());
    // The parts themselves are left as they were.
    expect(plain.attributes.made).toBeUndefined();
  });

  it("can be said outright, where the colours do not tell", () => {
    const crown = madeOf(paint(ball(1, 1), "#bdbdbd", 1, 0.04), "leaf");
    expect(madeIn(crown)).toEqual([idOf("leaf")]);
    const cap = madeOf(paint(ball(1, 1), "#0a0b0e"), "snow", (i, geometry) => geometry.attributes.position.getY(i) > 0);
    const { made, position } = cap.attributes;
    for (let i = 0; i < made.count; i++) expect(madeAt(cap, i)).toBe(position.getY(i) > 0 ? idOf("snow") : 0);
  });

  it("can be told afterwards from the colours somebody wrote in by hand, corner by corner", () => {
    const written = (i: number) => (i < 6 ? WOODEN : i < 12 ? "#0a0b0e" : STONY);
    const told = madeBy(box(1, 1, 1), written);
    const { made } = told.attributes;
    expect(made.array).toBeInstanceOf(Int16Array);
    for (let i = 0; i < made.count; i++) expect(madeAt(told, i)).toBe(i < 6 ? idOf("wood") : i < 12 ? 0 : idOf("stone"));
    // It says anew what was said before, or nothing at all where no colour says anything, and nothing of somebody.
    expect(madeIn(madeBy(paint(box(1, 1, 1), WOODEN), () => STONY))).toEqual([idOf("stone")]);
    expect(madeBy(paint(box(1, 1, 1), WOODEN), () => "#0a0b0e").attributes.made).toBeUndefined();
    expect(unmarked(() => madeBy(box(1, 1, 1), () => WOODEN)).attributes.made).toBeUndefined();
  });

  it("is not said of what is built unmarked: brown fur is not wood", () => {
    const [body, scarf] = unmarked(() => [paint(ball(1, 1), WOODEN), unmarked(() => paintFaces(box(1, 1, 1), () => STONY))]);
    expect(body.attributes.made).toBeUndefined();
    expect(scarf.attributes.made).toBeUndefined();
    // One within another does not end the outer one early.
    expect(unmarked(() => [unmarked(() => 1), paint(ball(1, 1), WOODEN)] as const)[1].attributes.made).toBeUndefined();
    // Afterwards everything is marked again, even when the building came to nothing.
    expect(() => unmarked(() => { throw new Error("no wool left"); })).toThrow("no wool left");
    expect(madeIn(paint(box(1, 1, 1), WOODEN))).toEqual([idOf("wood")]);
  });

  it("can be left behind without copying a corner", () => {
    const plank = paint(box(1, 1, 1), WOODEN);
    plank.computeBoundingBox();
    plank.computeBoundingSphere();
    const plain = withoutMarks(plank);
    expect(Object.keys(plain.attributes).sort()).toEqual(["color", "normal", "position", "traits"]);
    for (const name of Object.keys(plain.attributes)) expect(plain.attributes[name]).toBe(plank.attributes[name]);
    expect(plain.index).toBe(plank.index);
    expect(plain.boundingBox).toEqual(plank.boundingBox);
    expect(plain.boundingSphere).toEqual(plank.boundingSphere);
    // The plank itself still knows, and what never had any marks is handed back as it is.
    expect(madeIn(plank)).toEqual([idOf("wood")]);
    expect(withoutMarks(plain)).toBe(plain);
  });
});

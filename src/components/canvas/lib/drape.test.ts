import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { angleDelta } from "@/game/core/math";
import { pathsDistance, polylineDistance } from "@/game/world/curves";
import { buildHeightGrid, sampleHeightGrid } from "@/game/world/heights";
import { getWorld } from "@/game/world/worlds";
import { corners, facesOf, lookingDownOn, triangles } from "@/test/models";
import { Drape, softened, wayPatches, type Corner } from "./drape";

const FAIR = getWorld("funfair");
/** A sloping spot by the run, and a patch of paint on it that lies askew to the ground's own squares. */
const PATCH = [
  [-52, 30],
  [-49.3, 31.2],
  [-50.1, 34.4],
  [-53.2, 33.1],
] as const;

function painted(lift = 0.02) {
  const drape = new Drape(FAIR.heightGrid());
  drape.lay(PATCH, new THREE.Color("#ef4f7d"), lift);
  return drape.build();
}

/** Twice the area of a flat four-cornered patch, seen from above. */
const areaOf = (corners: readonly (readonly [number, number])[]) =>
  Math.abs(corners.reduce((sum, [x, z], i) => sum + x * corners[(i + 1) % corners.length][1] - corners[(i + 1) % corners.length][0] * z, 0)) / 2;

describe("paint laid on uneven ground", () => {
  it("lies on the ground's own faces: every corner of it, and the middle of every face of it, is the same little way above the ground", () => {
    const geometry = painted(0.02);
    const at = geometry.attributes.position;
    const index = geometry.index!;
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      const [x, y, z] = [0, 1, 2].map((axis) => (at.getComponent(a, axis) + at.getComponent(b, axis) + at.getComponent(c, axis)) / 3);
      expect(y - FAIR.groundHeight(x, z)).toBeCloseTo(0.02, 4);
    }
    for (let i = 0; i < at.count; i++) expect(at.getY(i) - FAIR.groundHeight(at.getX(i), at.getZ(i))).toBeCloseTo(0.02, 4);
  });

  it("covers the whole patch and nothing beside it, facing the sky, in one colour", () => {
    const geometry = painted();
    const at = geometry.attributes.position;
    const index = geometry.index!;
    let area = 0;
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      // Positive when the face is seen from above.
      const twice = (at.getZ(b) - at.getZ(a)) * (at.getX(c) - at.getX(a)) - (at.getX(b) - at.getX(a)) * (at.getZ(c) - at.getZ(a));
      expect(twice).toBeGreaterThan(0);
      area += twice / 2;
    }
    expect(area).toBeCloseTo(areaOf(PATCH), 3);
    const pink = new THREE.Color("#ef4f7d");
    const colour = geometry.attributes.color;
    for (let i = 0; i < colour.count; i++) expect([colour.getX(i), colour.getY(i), colour.getZ(i)].map((v) => +v.toFixed(3))).toEqual(pink.toArray().map((v) => +v.toFixed(3)));
  });

  it("is lit like the ground under it, and shares its corners, so that it is cheap", () => {
    const geometry = painted();
    const normal = geometry.attributes.normal;
    for (let i = 0; i < normal.count; i++) {
      expect(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))).toBeCloseTo(1, 4);
      expect(normal.getY(i)).toBeGreaterThan(0.7);
    }
    expect(geometry.attributes.position.count).toBeLessThan(triangles(geometry) * 1.1);
  });

  it("may be shaded from corner to corner", () => {
    const drape = new Drape(FAIR.heightGrid());
    const [low, high] = [new THREE.Color("#000000"), new THREE.Color("#ffffff")];
    drape.lay(PATCH, (out, x) => out.copy(low).lerp(high, (x + 53.2) / 3.9), 0.02);
    const geometry = drape.build();
    const at = geometry.attributes.position;
    for (let i = 0; i < at.count; i++) expect(geometry.attributes.color.getX(i)).toBeCloseTo((at.getX(i) + 53.2) / 3.9, 2);
  });

  it("lays nothing off the edge of the ground, and no paint makes an empty piece", () => {
    const drape = new Drape(FAIR.heightGrid());
    drape.lay([[900, 900], [901, 900], [901, 901]], new THREE.Color("#ffffff"), 0.02);
    expect(triangles(drape.build())).toBe(0);
  });
});

describe("paint laid on level ground", () => {
  const FIELD = getWorld("airfield");
  /** A long patch in the middle of the runway, where the ground is as level as a table. */
  const LEVEL: readonly Corner[] = [
    [-50, -12],
    [50.3, -12],
    [50.3, -4.2],
    [-50, -4.2],
  ];

  it("is laid in one piece, as there is nothing for it to bend over", () => {
    const drape = new Drape(FIELD.heightGrid());
    drape.lay(LEVEL, new THREE.Color("#ffffff"), 0.02);
    const geometry = drape.build();
    expect(triangles(geometry)).toBe(2);
    const at = corners(geometry);
    expect(at.map((p) => [+p.x.toFixed(3), +p.z.toFixed(3)]).sort((a, b) => a[0] - b[0] || a[1] - b[1])).toEqual([...LEVEL].map(([x, z]) => [x, z]).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
    for (const p of at) expect(p.y - FIELD.groundHeight(p.x, p.z)).toBeCloseTo(0.02, 4);
    for (let i = 0; i < at.length; i++) expect(geometry.attributes.normal.getY(i)).toBeCloseTo(1, 5);
    // The side that is drawn looks up.
    const [a, b, c] = [0, 1, 2].map((i) => at[geometry.index!.getX(i)]);
    expect((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z)).toBeGreaterThan(0);
  });

  it("is laid in one piece whatever its shape and however it is turned, with no corners but its own", () => {
    for (const patch of [
      [[-20.3, -10], [-14.2, -12.9], [-12.1, -7.7], [-18, -3.1]],
      [[8.8, -13.2], [14.4, -8.1], [3.3, -5.6]],
      [[30, -6], [36.6, -9.9], [36.8, -9.6], [30.2, -5.7]],
    ] as Corner[][]) {
      const drape = new Drape(FIELD.heightGrid());
      drape.lay(patch, new THREE.Color("#ffffff"), 0.02);
      const geometry = drape.build();
      expect(corners(geometry).length).toBe(patch.length);
      expect(triangles(geometry)).toBe(patch.length - 2);
    }
  });

  it("goes over a single bump, wherever in the patch it is, and is laid in big pieces round it", () => {
    for (const [bumpX, bumpZ] of [[-3, -2], [3, -2], [0, 1], [-4, 3], [4, 4], [2, 0], [-1, 5]]) {
      const ground = buildHeightGrid((x, z) => (x === bumpX && z === bumpZ ? 1.4 : 1), 14, 14);
      const drape = new Drape(ground);
      drape.lay([[-5.5, -5.5], [5.5, -5.5], [5.5, 5.5], [-5.5, 5.5]], new THREE.Color("#ffffff"), 0.02);
      const geometry = drape.build();
      const faceAt = lookingDownOn(facesOf(geometry));
      for (let x = -5.4; x < 5.5; x += 0.35) {
        for (let z = -5.4; z < 5.5; z += 0.35) {
          const face = faceAt(x, z);
          expect(face, `${x}, ${z}`).not.toBeNull();
          const { middle, looks } = face!;
          const y = middle.y - (looks.x * (x - middle.x) + looks.z * (z - middle.z)) / looks.y;
          expect(y - sampleHeightGrid(ground, x, z), `bump at ${bumpX}, ${bumpZ}: ${x}, ${z}`).toBeCloseTo(0.02, 4);
        }
      }
      expect(triangles(geometry)).toBeLessThan(40);
    }
  });

  it("is still cut along the ground's own lines where its colour changes from place to place", () => {
    const washed = new Drape(FIELD.heightGrid());
    washed.lay(LEVEL, (out, x) => out.setScalar(x > 0 ? 1 : 0), 0.02);
    expect(triangles(washed.build())).toBeGreaterThan(200);
  });

  it("is laid in big pieces as far as the ground is level, and cut along the ground's own lines where it begins to roll", () => {
    // From the lawn by the runway out over the meadow north of it, and askew to the ground's own squares.
    const patch: readonly Corner[] = [
      [-62, -39],
      [-51, -36],
      [-52, -12],
      [-62.5, -13],
    ];
    const drape = new Drape(FIELD.heightGrid());
    drape.lay(patch, new THREE.Color("#ffffff"), 0.02);
    const faces = facesOf(drape.build());
    let area = 0;
    for (const { corners: [a, b, c], middle, looks } of faces) {
      expect(middle.y - FIELD.groundHeight(middle.x, middle.z)).toBeCloseTo(0.02, 4);
      expect(looks.y).toBeGreaterThan(0.7);
      area += ((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z)) / 2;
    }
    expect(area).toBeCloseTo(areaOf(patch), 2);
    expect(faces.filter(({ corners }) => corners.every((p) => p.z > -22.6)).length).toBeLessThan(8);
    expect(faces.filter(({ middle }) => middle.z < -25).length).toBeGreaterThan(100);
  });

  it("lies in one plane only where the ground does: two level places at different heights are never joined", () => {
    // Two steps of a stair, each as level as a table, on a net of three squares by two.
    const heights = [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1];
    const drape = new Drape({ size: 3, segments: 3, heights: new Float32Array([...heights, 0, 0, 1, 1]) });
    drape.lay([[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]], new THREE.Color("#ffffff"), 0);
    const faces = facesOf(drape.build());
    for (const { middle } of faces) expect(middle.y).toBeCloseTo(Math.min(1, Math.max(0, middle.x + 0.5)), 5);
    // The two steps in a piece each, the slope between them in three squares.
    expect(faces.length).toBe(2 + 2 + 6);
  });
});

describe("a way laid as patches", () => {
  const BEND = [
    { x: 0, z: 0 },
    { x: 10, z: 0 },
    { x: 16, z: 8 },
  ];
  const holds = (patch: readonly Corner[], x: number, z: number) => {
    const sides = patch.map(([ax, az], i) => {
      const [bx, bz] = patch[(i + 1) % patch.length];
      return (bx - ax) * (z - az) - (bz - az) * (x - ax);
    });
    return sides.every((side) => side >= -1e-9) || sides.every((side) => side <= 1e-9);
  };
  const within = (patches: readonly (readonly Corner[])[], x: number, z: number) => patches.some((patch) => holds(patch, x, z));

  it("covers all that is within half its width of its middle, round its ends and its corners too, and nothing further off", () => {
    const patches = wayPatches(BEND, 1.3);
    let [covered, bare] = [0, 0];
    for (let x = -3; x < 20; x += 0.23) {
      for (let z = -3; z < 11; z += 0.23) {
        const off = pathsDistance([BEND], x, z);
        const laid = within(patches, x, z);
        if (off < 1.24) {
          covered++;
          expect(laid, `${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(true);
        }
        // A corner comes to a point, which reaches a little further than a side does.
        if (off > 1.3 * 1.13) {
          bare++;
          expect(laid, `${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(false);
        }
      }
    }
    expect(covered).toBeGreaterThan(900);
    expect(bare).toBeGreaterThan(900);
  });

  it("has ends so round that no corner of them can be seen, whether it is a line or a broad path", () => {
    for (const half of [0.16, 0.5, 1.3, 1.52, 3]) {
      const [start, end] = [{ x: 0, z: 0 }, { x: 9, z: 0 }];
      const patches = wayPatches([start, end], half);
      expect(patches.length).toBe(3);
      for (const [i, middle] of [[1, start], [2, end]] as const) {
        const cap = patches[i];
        for (let k = 0; k < cap.length; k++) {
          const [a, b] = [cap[k], cap[(k + 1) % cap.length]];
          expect(Math.hypot(a[0] - middle.x, a[1] - middle.z)).toBeCloseTo(half, 6);
          const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          expect(half - Math.hypot(mx - middle.x, mz - middle.z), `${half}`).toBeLessThan(0.016);
        }
        // And no more corners than it takes.
        expect(cap.length).toBeLessThan(36);
      }
      expect(patches[1].length).toBe(patches[2].length);
    }
  });

  it("has no ends where it comes back to where it began", () => {
    const ring = [
      { x: 0, z: 0 },
      { x: 12, z: 0 },
      { x: 12, z: 12 },
      { x: 0, z: 0 },
    ];
    const patches = wayPatches(ring, 1);
    expect(patches).toHaveLength(3);
    expect(patches.every((patch) => patch.length === 4)).toBe(true);
    expect(within(patches, 0.4, 0.3)).toBe(true);
  });

  it("is laid in as many pieces as asked, stretch by stretch, that cover the same ground", () => {
    const patches = wayPatches(BEND, 1.3, (from) => (from.x === 0 ? 5 : 1));
    expect(patches).toHaveLength(5 + 1 + 2);
    for (let far = 0; far <= 10; far += 0.4) for (const side of [-1.2, 0, 1.2]) expect(within(patches, far * 0.95, side)).toBe(true);
  });
});

describe("a line with its corners rounded off", () => {
  const line = [
    { x: 0, z: 0 },
    { x: 20, z: 0 },
    { x: 20, z: 12 },
    { x: 26, z: 18 },
  ];
  const turnAt = (points: readonly { x: number; z: number }[], i: number) => {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    return Math.abs(angleDelta(Math.atan2(b.x - a.x, b.z - a.z), Math.atan2(c.x - b.x, c.z - b.z)));
  };

  it("begins and ends where it did, never bends sharply, and cuts no corner by more than it may", () => {
    for (const slack of [0.2, 0.45]) {
      const soft = softened(line, slack);
      expect(soft[0]).toEqual(line[0]);
      expect(soft[soft.length - 1]).toEqual(line[line.length - 1]);
      for (let i = 1; i + 1 < soft.length; i++) expect(turnAt(soft, i)).toBeLessThan(0.27);
      for (const p of line) expect(polylineDistance(soft, p.x, p.z)).toBeLessThanOrEqual(slack + 1e-9);
      // It cuts the corner of a right angle by as much as it may, and so bends as softly as it can.
      expect(polylineDistance(soft, 20, 0)).toBeGreaterThan(slack * 0.8);
    }
  });

  it("leaves a straight line as it is, and never rounds off more than half of a short stretch", () => {
    const straight = [{ x: 0, z: 0 }, { x: 5, z: 5 }, { x: 9, z: 9 }];
    for (const p of softened(straight, 0.4)) expect(Math.abs(p.x - p.z)).toBeLessThan(1e-9);
    expect(softened(straight, 0.4).length).toBe(3);
    const short = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 1 }, { x: 20, z: 1 }];
    const soft = softened(short, 0.45);
    // Neither of the two corners takes the other's half of the metre between them.
    let last = -Infinity;
    for (const p of soft) {
      expect(p.z).toBeGreaterThanOrEqual(last - 1e-9);
      last = Math.max(last, p.z);
    }
    expect(soft.some((p) => Math.abs(p.x - 10) < 1e-9 && Math.abs(p.z - 0.5) < 1e-9)).toBe(true);
  });
});

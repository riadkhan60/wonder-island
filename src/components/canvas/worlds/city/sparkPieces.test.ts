import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { METAL, SPARK_THINGS, SPARKS, type LampId, type SparkThing } from "@/game/logic/brightSparks";
import { apart, lightness } from "@/test/colours";
import { bounds, corners, facesOf, frontAt, paintedIn, ready, triangles } from "@/test/models";
import { BRASS, SPARK_PAINT, STEEL } from "./palette";
import {
  ARM_OPEN, buildArm, buildBattery, buildGapPatch, buildGapRing, buildGoal, buildKnot, buildLamp, buildLever, buildLink, buildPost, buildSpark, buildSparkThing, buildTrail, buildWire, FOIL, GAP, LEVER_ARM,
} from "./sparkPieces";
import { BOARD_PAINT } from "./street";

const LAMPS: readonly LampId[] = ["lamp", "star", "moon"];
const far = (points: readonly THREE.Vector3[]) => Math.max(...points.map((p) => Math.hypot(p.x, p.y)));

/** Which of the squares of a little grid a model covers when it is looked at from the front. */
function outline(model: THREE.BufferGeometry, half: number, cells = 24): boolean[] {
  const covered = new Array<boolean>(cells * cells).fill(false);
  const step = (half * 2) / cells;
  for (const { corners: [a, b, c] } of facesOf(model)) {
    const [left, right] = [Math.min(a.x, b.x, c.x), Math.max(a.x, b.x, c.x)];
    const [low, high] = [Math.min(a.y, b.y, c.y), Math.max(a.y, b.y, c.y)];
    const side = (p: THREE.Vector3, q: THREE.Vector3, x: number, y: number) => (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x);
    for (let row = Math.max(0, Math.floor((low + half) / step)); row < Math.min(cells, (high + half) / step); row++) {
      for (let column = Math.max(0, Math.floor((left + half) / step)); column < Math.min(cells, (right + half) / step); column++) {
        const [x, y] = [-half + (column + 0.5) * step, -half + (row + 0.5) * step];
        const [p, q, r] = [side(a, b, x, y), side(b, c, x, y), side(c, a, x, y)];
        if ((p >= 0 && q >= 0 && r >= 0) || (p <= 0 && q <= 0 && r <= 0)) covered[row * cells + column] = true;
      }
    }
  }
  return covered;
}
const unlike = (a: readonly boolean[], b: readonly boolean[]) => a.filter((on, i) => on !== b[i]).length;

describe("the wires of Greta's board", () => {
  it("are pale on the dark board, and golden where a spark has been, which is laid over them", () => {
    const [wire, trail] = [buildWire(), buildTrail()];
    for (const model of [wire, trail]) {
      ready(model);
      expect(triangles(model)).toBeLessThan(40);
      const all = bounds(corners(model));
      // One long, to be stretched to what is needed.
      expect([all.min.x, all.max.x]).toEqual([expect.closeTo(-0.5, 5), expect.closeTo(0.5, 5)]);
    }
    expect(bounds(corners(trail)).max.y).toBeGreaterThan(bounds(corners(wire)).max.y + 0.005);
    expect(apart(SPARK_PAINT.wire, BOARD_PAINT.sparks)).toBeGreaterThan(0.35);
    expect(apart(SPARK_PAINT.lit, BOARD_PAINT.sparks)).toBeGreaterThan(0.35);
    expect(apart(SPARK_PAINT.lit, SPARK_PAINT.wire)).toBeGreaterThan(0.12);
  });

  it("have a gap between two posts just as wide as the rules leave it, and a patch to touch that is seen on the board", () => {
    // The spark stops at the post on its side.
    expect(Math.abs(GAP - SPARKS.gap)).toBeLessThan(0.05);
    for (const model of [buildPost(), buildKnot(), buildGapPatch(), buildGapRing()]) {
      ready(model);
      expect(triangles(model)).toBeLessThan(120);
    }
    const patch = far(corners(buildGapPatch()));
    expect(patch).toBeGreaterThan(GAP + far(corners(buildPost())) + 0.03);
    // Two of them can be round one corner from each other: they do not touch.
    expect(patch).toBeLessThan(Math.hypot(0.85, 0.65) / 2);
    expect(apart(SPARK_PAINT.patch, BOARD_PAINT.sparks)).toBeGreaterThan(0.1);
    const ring = corners(buildGapRing());
    expect(Math.min(...ring.map((p) => Math.hypot(p.x, p.y)))).toBeGreaterThan(patch);
  });
});

describe("what closes a gap", () => {
  it("is a link that reaches from post to post, in the colour of all that is the child's to put on and off", () => {
    const link = buildLink();
    ready(link);
    const all = bounds(corners(link));
    expect(all.max.x).toBeGreaterThan(GAP);
    expect(all.max.x).toBeCloseTo(-all.min.x, 5);
    expect(all.max.x).toBeLessThan(GAP + 0.2);
    expect(paintedIn(link, SPARK_PAINT.child).length).toBeGreaterThan(20);
    expect(triangles(link)).toBeLessThan(260);
    expect(apart(SPARK_PAINT.child, BOARD_PAINT.sparks)).toBeGreaterThan(0.35);
    expect(apart(SPARK_PAINT.child, SPARK_PAINT.wire)).toBeGreaterThan(0.15);
  });

  it("or a switch, whose arm lies across to the other post, and stands well clear of it when it is open", () => {
    const arm = buildArm();
    ready(arm);
    const all = bounds(corners(arm));
    expect(all.max.x).toBeGreaterThan(GAP * 2);
    expect(all.min.x).toBeGreaterThan(-0.16);
    expect(paintedIn(arm, SPARK_PAINT.child).length).toBeGreaterThan(10);
    // Its tip, open: over and beside the post it belongs on.
    const [x, y] = [Math.cos(ARM_OPEN) * GAP * 2, Math.sin(ARM_OPEN) * GAP * 2];
    expect(Math.hypot(x - GAP * 2, y)).toBeGreaterThan(0.38);
  });
});

describe("the things out of the box", () => {
  const things = SPARK_THINGS.map((kind) => [kind, buildSparkThing(kind)] as const);
  /** Every colour that stands for metal in the city. */
  const METALS = [...Object.values(STEEL), ...Object.values(BRASS), FOIL];

  it("lie in a gap from post to post, big enough to be known, and light", () => {
    for (const [kind, model] of things) {
      ready(model);
      const all = bounds(corners(model));
      expect(all.min.x, kind).toBeLessThan(-GAP + 0.04);
      expect(all.max.x, kind).toBeGreaterThan(GAP - 0.04);
      expect(all.max.x - all.min.x, kind).toBeLessThan(1.02);
      expect(all.max.y - all.min.y, kind).toBeGreaterThan(0.2);
      expect(all.max.y - all.min.y, kind).toBeLessThan(0.8);
      expect(triangles(model), kind).toBeLessThan(420);
      expect(facesOf(model).filter((face) => face.looks.z < -0.6), kind).toHaveLength(0);
    }
  });

  it("are of metal to look at if they are, and if they are not there is none on them", () => {
    for (const [kind, model] of things) {
      const all = triangles(model) * 3;
      const metal = METALS.reduce((sum, colour) => sum + paintedIn(model, colour).length, 0);
      if (METAL.has(kind)) expect(metal / all, kind).toBeGreaterThan(0.95);
      else expect(metal, kind).toBe(0);
    }
  });

  it("have each a shape of its own", () => {
    const shapes = new Map<SparkThing, boolean[]>(things.map(([kind, model]) => [kind, outline(model, 0.52)]));
    for (const [a, first] of shapes) for (const [b, second] of shapes) if (a < b) expect(unlike(first, second), `${a} and ${b}`).toBeGreaterThan(24);
  });
});

describe("the battery and the lamps", () => {
  it("has a battery that is plainly a small toy one, with a plus at the end the spark leaves by", () => {
    const battery = buildBattery();
    ready(battery);
    const all = bounds(corners(battery));
    // Between its two knots, with some wire to be seen at either side.
    expect(all.max.x).toBeLessThan(0.7);
    expect(all.min.x).toBeGreaterThan(-0.7);
    expect(all.max.x - all.min.x).toBeGreaterThan(1);
    const plus = paintedIn(battery, SPARK_PAINT.ink);
    const minus = paintedIn(battery, SPARK_PAINT.plusEnd).filter((p) => p.x < 0);
    expect(plus.every((p) => p.x > 0)).toBe(true);
    const cross = bounds(plus);
    // The plus is at the end that has the little metal knob.
    const knob = paintedIn(battery, BRASS.mid);
    expect(knob.length).toBeGreaterThan(0);
    expect(knob.every((p) => p.x > cross.max.x)).toBe(true);
    expect(cross.max.x - cross.min.x).toBeCloseTo(cross.max.y - cross.min.y, 2);
    expect(minus.length).toBeGreaterThan(0);
    const dash = bounds(minus);
    expect(dash.max.x - dash.min.x).toBeGreaterThan((dash.max.y - dash.min.y) * 2);
    // The one end is as yellow as the plus is dark: it can be told from the other by more than the sign.
    expect(paintedIn(battery, SPARK_PAINT.plusEnd).filter((p) => p.x > 0).length).toBeGreaterThan(20);
    expect(triangles(battery)).toBeLessThan(320);
  });

  it("has three lamps of three shapes, which are the shapes of their pictures", () => {
    const shapes = LAMPS.map((id) => {
      const model = buildLamp(id, false);
      ready(model);
      expect(far(corners(model)), id).toBeLessThan(0.5);
      expect(triangles(model), id).toBeLessThan(420);
      // Its near side is the one that is drawn, and stands well out from the plate.
      expect(frontAt(model, id === "moon" ? -0.2 : 0.01, 0.06), id).toBeGreaterThan(0.08);
      // The glass of it alone, without the plate it is on.
      const glass = paintedIn(model, SPARK_PAINT.dark);
      expect(glass.length, id).toBeGreaterThan(30);
      const flat = new THREE.BufferGeometry().setFromPoints(glass);
      flat.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(glass.length * 3), 3));
      return outline(flat, 0.45);
    });
    expect(unlike(shapes[0], shapes[1])).toBeGreaterThan(40);
    expect(unlike(shapes[0], shapes[2])).toBeGreaterThan(40);
    expect(unlike(shapes[1], shapes[2])).toBeGreaterThan(40);
  });

  it("lights them so that it is seen by more than the colour: they are much brighter, and have rays", () => {
    expect(lightness(SPARK_PAINT.shine) - lightness(SPARK_PAINT.dark)).toBeGreaterThan(0.18);
    expect(apart(SPARK_PAINT.shine, SPARK_PAINT.dark)).toBeGreaterThan(0.2);
    for (const id of LAMPS) {
      const [dark, lit] = [buildLamp(id, false), buildLamp(id, true)];
      ready(lit);
      expect(paintedIn(lit, SPARK_PAINT.dark)).toHaveLength(0);
      expect(paintedIn(lit, SPARK_PAINT.shine).length).toBeGreaterThan(30);
      const rays = paintedIn(lit, SPARK_PAINT.shine).filter((p) => Math.hypot(p.x, p.y) > far(corners(dark)) + 0.01);
      const round = new Set(rays.map((p) => Math.round((Math.atan2(p.y, p.x) / Math.PI) * 4 - 0.5)));
      expect(round.size, id).toBe(8);
      // Two lamps can be one over the other, and one of them just under the frame.
      expect(far(corners(lit)), id).toBeLessThan(0.645);
    }
  });

  it("has a spark that is the brightest thing of all", () => {
    const spark = buildSpark();
    ready(spark);
    expect(far(corners(spark))).toBeGreaterThan(0.15);
    expect(far(corners(spark))).toBeLessThan(0.3);
    for (const face of facesOf(spark)) expect(face.is(SPARK_PAINT.spark)).toBe(true);
    expect(lightness(SPARK_PAINT.spark)).toBeGreaterThan(lightness(SPARK_PAINT.lit) + 0.05);
  });
});

describe("the big switch and what is to light", () => {
  it("has a lever with a red knob, as long as it is said to be", () => {
    const lever = buildLever();
    ready(lever);
    const all = bounds(corners(lever));
    expect(all.max.y).toBeGreaterThan(LEVER_ARM);
    expect(all.max.y).toBeLessThan(LEVER_ARM + 0.25);
    expect(Math.abs(all.min.x + all.max.x)).toBeLessThan(0.02);
    expect(triangles(lever)).toBeLessThan(300);
  });

  it("says with a picture which lamps are to light and which are to stay dark", () => {
    for (const id of LAMPS) {
      const [dark, lit] = [buildGoal(id, false), buildGoal(id, true)];
      for (const model of [dark, lit]) {
        ready(model);
        expect(far(corners(model))).toBeCloseTo(1, 2);
        expect(facesOf(model).every((face) => face.looks.z > 0.99)).toBe(true);
        expect(triangles(model)).toBeLessThan(160);
      }
      expect(paintedIn(lit, SPARK_PAINT.shine).length).toBeGreaterThan(paintedIn(dark, SPARK_PAINT.dark).length + 12);
      expect(paintedIn(dark, SPARK_PAINT.shine)).toHaveLength(0);
    }
  });
});

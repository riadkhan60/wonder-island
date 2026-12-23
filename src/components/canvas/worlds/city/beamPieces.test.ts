import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BEAMS } from "@/game/logic/beamCourt";
import { apart, blueness, lightness } from "@/test/colours";
import { bounds, corners, facesOf, frontAt, paintedIn, ready, triangles } from "@/test/models";
import { topAt } from "../../lib/geometry";
import {
  BEAM_HIGH, BLOOM, buildHeart, buildHedge, buildLantern, buildMirror, buildPetal, buildPickRing, buildSplitter, buildStalk, buildTub, buildTurnArrow, buildTurntable, LENS, PANE_SIZE, PETALS, petalPlace,
} from "./beamPieces";
import { COURT_PAINT, PAVING } from "./palette";

const across = (points: readonly THREE.Vector3[]) => Math.max(...points.map((p) => Math.hypot(p.x, p.z)));

describe("what Bounce the Beam is played with", () => {
  it("is light enough for a phone, and made as one batch wants it", () => {
    const most: [name: string, model: THREE.BufferGeometry, triangles: number][] = [
      ["turntable", buildTurntable(), 380], ["mirror", buildMirror(), 200], ["splitter", buildSplitter(), 200], ["ring", buildPickRing(), 100], ["arrow", buildTurnArrow(1), 60], ["lantern", buildLantern(), 640],
      ["hedge", buildHedge(), 480], ["tub", buildTub(), 420], ["stalk", buildStalk(), 120], ["petal", buildPetal(), 90], ["heart", buildHeart(false), 420], ["heart, awake", buildHeart(true), 420],
    ];
    for (const [name, model, limit] of most) {
      ready(model);
      expect(triangles(model), name).toBeLessThan(limit);
    }
  });

  it("has a mirror as wide as the light finds it, upright and alike from both sides, with the light on the middle of it", () => {
    const model = buildMirror();
    const all = bounds(corners(model));
    expect(all.max.x - all.min.x).toBeCloseTo(BEAMS.mirror, 1);
    // Thin, so that it is a line when it is seen from above.
    expect(all.max.z - all.min.z).toBeLessThan(0.24);
    expect(all.min.z).toBeCloseTo(-all.max.z, 5);
    expect(BEAM_HIGH).toBeGreaterThan(all.min.y + 0.25);
    expect(BEAM_HIGH).toBeLessThan(all.max.y - 0.25);
    const back = model.clone().rotateY(Math.PI);
    for (const x of [-0.8, -0.3, 0.1, 0.55, 0.9]) for (const y of [0.4, BEAM_HIGH, 0.9]) expect(Math.abs(frontAt(back, x, y)! - frontAt(model, x, y)!)).toBeLessThan(0.01);
    // Silver, with the rail along the top of it in a colour that is seen on its turntable and on the floor.
    expect(lightness(COURT_PAINT.silver)).toBeGreaterThan(0.8);
    const rail = bounds(paintedIn(model, COURT_PAINT.rail));
    expect(rail.max.x - rail.min.x).toBeGreaterThan(2);
    expect(rail.max.z - rail.min.z).toBeGreaterThan(0.15);
    for (const under of [...PAVING.court, COURT_PAINT.table]) expect(apart(COURT_PAINT.rail, under)).toBeGreaterThan(0.2);
  });

  it("has a glass that is told from a mirror by its colour and by being clear: one looks right through it", () => {
    const [mirror, glass] = [buildMirror(), buildSplitter()];
    const [a, b] = [bounds(corners(mirror)), bounds(corners(glass))];
    expect(b.max.x).toBeCloseTo(a.max.x, 2);
    expect(b.max.y).toBeCloseTo(a.max.y, 2);
    for (const x of [-0.7, 0, 0.6]) {
      expect(frontAt(mirror, x, BEAM_HIGH)).not.toBeNull();
      expect(frontAt(glass, x, BEAM_HIGH)).toBeNull();
    }
    expect(apart(COURT_PAINT.rail, COURT_PAINT.glassRail)).toBeGreaterThan(0.25);
    expect(blueness(COURT_PAINT.glassRail)).toBeGreaterThan(blueness(COURT_PAINT.rail) + 0.2);
    // The clear pane that is drawn as light fits into its frame.
    expect(PANE_SIZE.wide).toBeLessThan(BEAMS.mirror);
    expect(BEAM_HIGH + PANE_SIZE.off + PANE_SIZE.high / 2).toBeLessThan(b.max.y);
    expect(BEAM_HIGH + PANE_SIZE.off - PANE_SIZE.high / 2).toBeGreaterThan(b.min.y);
  });

  it("stands each on a round table that is seen to turn, low enough for the light to go over it", () => {
    const model = buildTurntable();
    const all = bounds(corners(model));
    expect(all.max.y).toBeLessThan(BEAM_HIGH - 0.3);
    expect(all.min.y).toBeLessThanOrEqual(0);
    expect(across(corners(model))).toBeGreaterThanOrEqual(BEAMS.mirror / 2);
    expect(across(corners(model))).toBeLessThan(BEAMS.mirror / 2 + 0.1);
    // Marks round its rim: a table without any would look the same however it is turned.
    const marks = paintedIn(model, COURT_PAINT.tick).filter((p) => p.y > all.max.y - 0.005);
    expect(marks.length).toBeGreaterThan(20);
    expect(apart(COURT_PAINT.tick, COURT_PAINT.table)).toBeGreaterThan(0.2);
    // The mirror stands on it, and not in the air.
    for (const stands of [buildMirror(), buildSplitter()]) expect(bounds(corners(stands)).min.y).toBeLessThan(all.max.y);
  });

  it("shows the two ways to turn by an arrow at either side: the right one goes the way a clock goes, seen from above", () => {
    const [right, left] = [buildTurnArrow(1), buildTurnArrow(-1)];
    for (const [model, side] of [[right, 1], [left, -1]] as const) {
      const all = bounds(corners(model));
      // It lies flat, and is seen from above.
      expect(all.max.y - all.min.y).toBeLessThan(1e-6);
      expect(facesOf(model).every((face) => face.looks.y > 0.99)).toBe(true);
      expect(Math.sign(all.min.x)).toBe(side);
      expect(Math.sign(all.max.x)).toBe(side);
      const out = corners(model).map((p) => Math.hypot(p.x, p.z));
      expect(Math.min(...out)).toBeGreaterThan(bounds(corners(buildTurntable())).max.x + 0.02);
      expect(Math.max(...out)).toBeLessThan(BEAMS.mirror / 2 + 0.75);
      // Its head is the widest of it, and is at the south end: at the right the south is where the hand of a clock goes on to.
      const widest = (south: boolean) => {
        const part = corners(model).filter((p) => (south ? p.z > all.max.z - 0.5 : p.z < all.min.z + 0.5)).map((p) => Math.hypot(p.x, p.z));
        return Math.max(...part) - Math.min(...part);
      };
      expect(widest(true)).toBeGreaterThan(widest(false) * 1.6);
    }
    expect(bounds(corners(right)).max.x).toBeCloseTo(-bounds(corners(left)).min.x, 5);
    const ring = corners(buildPickRing()).map((p) => Math.hypot(p.x, p.z));
    expect(Math.min(...ring)).toBeGreaterThan(across(corners(buildTurntable())));
    expect(Math.max(...ring)).toBeLessThan(Math.min(...corners(right).map((p) => Math.hypot(p.x, p.z))));
  });

  it("has a warm lantern that looks one way, with its lens where the light sets out", () => {
    const model = buildLantern();
    expect(across(corners(model))).toBeLessThan(BEAMS.lantern + 0.02);
    const lens = bounds(paintedIn(model, COURT_PAINT.lens));
    expect((lens.min.y + lens.max.y) / 2).toBeCloseTo(BEAM_HIGH, 2);
    expect((lens.min.x + lens.max.x) / 2).toBeCloseTo(0, 3);
    expect(lens.max.z).toBeCloseTo(LENS, 1);
    // Nothing of it is before its lens but the rim round that.
    expect(bounds(corners(model)).max.z).toBeLessThan(LENS + 0.12);
    expect(frontAt(model, 0, BEAM_HIGH)).toBeCloseTo(lens.max.z, 5);
    // It is much longer than it is wide seen from above, so the way it looks is plain.
    const body = corners(model).filter((p) => Math.abs(p.y - BEAM_HIGH) < 0.3);
    expect(bounds(body).max.z - bounds(body).min.z).toBeGreaterThan(0.9);
  });

  it("has round hedges that no light goes over or past", () => {
    const model = buildHedge();
    const all = bounds(corners(model));
    // One from the middle to the edge, to be made as big as each is.
    expect(across(corners(model))).toBeLessThan(1.05);
    expect(all.max.y).toBeGreaterThan(BEAM_HIGH + 0.35);
    expect(all.max.y).toBeLessThan(1.5);
    for (let k = 0; k < 12; k++) {
      const turned = model.clone().rotateY((k * Math.PI) / 6);
      expect(frontAt(turned, 0, BEAM_HIGH)).toBeGreaterThan(0.94);
    }
  });
});

describe("the sleepy flowers", () => {
  /** A flower's head with its petals so far open: 0 is a bud, 1 is wide awake. */
  const petals = (open: number) => Array.from({ length: PETALS }, (_, k) => corners(buildPetal().applyMatrix4(petalPlace(k, open, new THREE.Matrix4())))).flat();

  it("grow in a tub no wider than the light finds them, and lower than the light", () => {
    const tub = buildTub();
    expect(across(corners(tub))).toBeLessThanOrEqual(BEAMS.flower + 0.01);
    expect(across(corners(tub))).toBeGreaterThan(BEAMS.flower - 0.15);
    expect(bounds(corners(tub)).max.y).toBeLessThan(BEAM_HIGH - 0.1);
    // The stalk goes from the earth up to where the head sits on it.
    const stalk = bounds(corners(buildStalk()));
    expect(stalk.max.y).toBeCloseTo(BLOOM.high, 1);
    expect(stalk.min.y).toBeLessThan(topAt(tub, 0, 0)!);
  });

  it("have seven petals that close to a slim bud and open wide, all the way round", () => {
    const [bud, bloom] = [petals(0), petals(1)];
    const width = (points: readonly THREE.Vector3[]) => Math.max(...points.map((p) => Math.hypot(p.x, p.z)));
    expect(width(bud)).toBeLessThan(0.36);
    expect(width(bloom)).toBeGreaterThan(0.75);
    expect(width(bloom)).toBeLessThan(1);
    expect(bounds(bud).max.y).toBeGreaterThan(bounds(bloom).max.y + 0.2);
    // In between it is in between, and never narrower than before.
    let last = 0;
    for (let open = 0; open <= 1.001; open += 0.1) {
      const now = width(petals(open));
      expect(now).toBeGreaterThanOrEqual(last - 0.02);
      last = now;
    }
    // Awake, there is a petal wherever one looks; no wide gap.
    for (let k = 0; k < 28; k++) {
      const angle = (k * Math.PI) / 14;
      expect(bloom.some((p) => Math.hypot(p.x, p.z) > 0.5 && Math.abs(Math.atan2(Math.sin(Math.atan2(p.x, p.z) - angle), Math.cos(Math.atan2(p.x, p.z) - angle))) < 0.3)).toBe(true);
    }
  });

  it("hide their face in the bud and show it once they open: asleep with their eyes closed, and then awake", () => {
    const [asleep, awake] = [buildHeart(false), buildHeart(true)];
    // The face is on the top of the heart, which is what looks out of the open flower; the mouth is towards +z, which is down when the head is held up to the child.
    for (const model of [asleep, awake]) {
      const all = bounds(corners(model));
      expect(across(corners(model))).toBeLessThan(0.36);
      const ink = paintedIn(model, COURT_PAINT.ink);
      expect(ink.length).toBeGreaterThan(10);
      // The eyes and the mouth stand out from it, so that they are not lost in it.
      expect(bounds(ink).max.y).toBeGreaterThan(all.max.y - 0.12);
      // Two sides alike.
      expect(bounds(ink).min.x).toBeCloseTo(-bounds(ink).max.x, 2);
    }
    // Eyes that are open are taller than eyes that are shut.
    const eye = (model: THREE.BufferGeometry) => {
      const points = paintedIn(model, COURT_PAINT.ink).filter((p) => p.x > 0.05 && p.z < 0.02);
      const box = bounds(points);
      return box.max.z - box.min.z;
    };
    expect(eye(awake)).toBeGreaterThan(eye(asleep) * 1.5);
    expect(COURT_PAINT.petals.length).toBe(3);
    for (const colour of COURT_PAINT.petals) for (const floor of PAVING.court) expect(apart(colour, floor)).toBeGreaterThan(0.3);
  });
});

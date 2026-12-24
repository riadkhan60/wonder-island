import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { LOADING, tipOf } from "@/game/logic/levelLoad";
import { CARGO_PLANE, supportHeight } from "@/game/world/airfield/layout";
import { apart } from "@/test/colours";
import { bounds, corners, type Face, facesOf, floating, holes, inkOn, lookingDownOn, out, paintedIn, ready, reads, triangles, UP } from "@/test/models";
import { at } from "../../lib/geometry";
import { buildCrate, buildFreighter, buildHoldFrame, buildTrestle, CRATE, FREIGHTER, HOLD_SIGN, holdSpot, tiltFor, TILT } from "./cargo";
import { BUTTERCUP, GROUND, MARK_FRAME, PAINT, PLANES } from "./palette";

const body = buildFreighter();
const trestle = buildTrestle();
const faces = facesOf(body);
const wood = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const mesh = new THREE.Mesh(body, wood);
const ray = new THREE.Raycaster();
/** The first thing met on the way from one point to another, or null. */
function met(from: readonly [number, number, number], to: readonly [number, number, number]): (Face & { at: THREE.Vector3 }) | null {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  ray.set(a, b.clone().sub(a).normalize());
  ray.far = a.distanceTo(b);
  const [hit] = ray.intersectObject(mesh);
  return hit ? { ...faces[hit.faceIndex!], at: hit.point } : null;
}
const ENDS = ["nose", "tail"] as const;
const STEPS = Array.from({ length: LOADING.steps }, (_, i) => i + 1);
/** Every hold: her end, its step, and where its floor is. */
const HOLDS = ENDS.flatMap((end) => STEPS.map((step) => ({ end, step, at: holdSpot(end, step, 0) })));

describe("the big cargo plane", () => {
  it("has four holds on either side of her middle, as far from each other as the first is from the middle: that is what makes her tip", () => {
    for (const { end, step, at } of HOLDS) {
      // It stands near the side that Milo loads it from, and does not stick out there.
      expect(at.x + CRATE.half).toBeLessThan(FREIGHTER.halfWide - 0.15);
      expect(at.x + CRATE.half).toBeGreaterThan(FREIGHTER.halfWide - 0.35);
      expect(at.z, `${end} ${step}`).toBeCloseTo((end === "nose" ? 1 : -1) * step * FREIGHTER.step, 9);
      expect(at.y).toBeCloseTo(FREIGHTER.floor + CRATE.half, 9);
      // A second crate stands on the first.
      expect(holdSpot(end, step, 1).y - at.y).toBeCloseTo(CRATE.half * 2, 9);
    }
  });

  it("lets a pair of crates through each hold, from one of her sides to the other, and keeps them apart", () => {
    for (const { end, step, at } of HOLDS) {
      for (const level of [0, 1]) {
        const { y } = holdSpot(end, step, level);
        for (const [u, v] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const [z, up] = [at.z + u * (CRATE.half + 0.02), y + v * (CRATE.half - 0.02)];
          expect(met([4, up, z], [-4, up, z]), `${end} ${step} level ${level}, ${u} ${v}`).toBeNull();
        }
      }
      // They stand on the floor of the hold, and there is a roof over them and a wall on either side.
      const under = met([0, at.y, at.z], [0, at.y - 3, at.z])!;
      expect(under.at.y).toBeCloseTo(FREIGHTER.floor, 2);
      expect(met([0, at.y, at.z], [0, at.y + 3, at.z])).not.toBeNull();
      for (const way of [-1, 1]) {
        const wall = met([0.6, at.y, at.z], [0.6, at.y, at.z + way * FREIGHTER.step])!;
        expect(Math.abs(wall.at.z - at.z), `${end} ${step}`).toBeLessThan(FREIGHTER.step / 2);
      }
    }
  });

  it("has the number of its step under every hold, on both her sides, the right way round", () => {
    for (const side of [1, -1] as const) {
      const facing = new THREE.Vector3(side, 0, 0);
      const right = new THREE.Vector3().crossVectors(UP, facing).normalize();
      for (const { end, step, at } of HOLDS) {
        const ink = faces.filter((face) => face.is(PAINT.ink) && face.looks.x * side > 0.9 && Math.abs(face.middle.z - at.z) < FREIGHTER.step / 2 && face.middle.y < FREIGHTER.floor).flatMap((face) => [...face.corners]);
        expect(reads(ink, right, UP, String(step), HOLD_SIGN), `${end} ${step} from ${side}`).toBe(true);
        const { min, max } = bounds(ink);
        expect(Math.abs((min.z + max.z) / 2 - at.z)).toBeLessThan(0.05);
        expect(max.y).toBeLessThan(FREIGHTER.floor - 0.02);
        // Nothing lies over it.
        const spot = met([4, (min.y + max.y) / 2, at.z], [0, (min.y + max.y) / 2, at.z]);
        expect(spot).not.toBeNull();
      }
    }
    expect(apart(PAINT.ink, PAINT.cream)).toBeGreaterThan(0.35);
  });

  it("has a long round nose with glass all round the front of it, where her pilot would sit, and a belly that sweeps up to her tail", () => {
    const last = FREIGHTER.step * LOADING.steps + FREIGHTER.hold / 2;
    const { min, max } = bounds(corners(body));
    expect(max.z - last).toBeGreaterThan(1.8);
    // One sees the glass from ahead and from both sides, over the red tip.
    const glass = faces.filter((face) => face.middle.z > last && ![PAINT.cream, PAINT.red, PAINT.navy].some(face.is));
    for (const looks of [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1)]) {
      const seen = glass.filter((face) => face.looks.dot(looks) > 0.45);
      const area = seen.reduce((all, { corners: [a, b, c] }) => all + new THREE.Triangle(a, b, c).getArea(), 0);
      expect(area, looks.toArray().join()).toBeGreaterThan(0.35);
      expect(Math.min(...seen.map((face) => face.middle.y))).toBeGreaterThan(FREIGHTER.floor + 0.5);
    }
    // Behind, she is not as deep as in her middle, and ends high up.
    const under = (z: number) => met([0.02, 0, z], [0.02, 6, z])!.at.y;
    expect(under(-last)).toBeCloseTo(FREIGHTER.foot, 1);
    expect(under(min.z + 0.5)).toBeGreaterThan(FREIGHTER.foot + 1);
    expect(under(-last - 1)).toBeGreaterThan(under(-last - 0.4));
  });

  it("looks ahead like every plane, with a rounded nose, a glass front, and a tail that stands up behind", () => {
    ready(body);
    const all = corners(body);
    const { min, max } = bounds(all);
    // Her two ends are as long, or she would not lie level by herself.
    expect(Math.abs(max.z + min.z)).toBeLessThan(0.7);
    const high = all.filter((p) => p.y > FREIGHTER.top + 1.3);
    expect(high.length).toBeGreaterThan(0);
    for (const p of high) expect(p.z).toBeLessThan(-FREIGHTER.step * LOADING.steps);
    const glass = [...paintedIn(body, PAINT.glass), ...paintedIn(body, PAINT.glassHigh)];
    expect(Math.min(...glass.map((p) => p.z))).toBeGreaterThan(FREIGHTER.step * LOADING.steps);
    // The nose is round: from its middle outwards it falls back on every side.
    const front = (x: number, y: number) => met([x, y, 12], [x, y, 0])!.at.z;
    const middle = (FREIGHTER.foot + FREIGHTER.top) / 2;
    for (const [x, y] of [[0.9, middle], [-0.9, middle], [0.05, FREIGHTER.top - 0.35], [0.05, FREIGHTER.foot + 0.3]]) expect(front(0.02, middle) - front(x, y)).toBeGreaterThan(0.12);
  });

  it("has her wings above her holds, and her engines above her wings, so that nothing hides a crate from either side", () => {
    const wide = corners(body).filter((p) => Math.abs(p.x) > FREIGHTER.halfWide + 0.1);
    expect(Math.max(...wide.map((p) => p.x))).toBeGreaterThan(5);
    expect(Math.min(...wide.map((p) => p.y))).toBeGreaterThan(FREIGHTER.ceiling);
    const { min, max } = bounds(wide.filter((p) => Math.abs(p.x) > 4));
    expect(max.z - min.z).toBeLessThan(2.4);
    expect(Math.abs(max.x + min.x)).toBeLessThan(0.01);
  });

  it("is in one piece with nothing to see through but her holds, and costs little", () => {
    expect(floating(body, () => FREIGHTER.foot)).toEqual([]);
    expect(holes(body, 900).slice(0, 6)).toEqual([]);
    expect(triangles(body)).toBeLessThan(4500);
    expect(paintedIn(body, BUTTERCUP)).toHaveLength(0);
  });
});

describe("the frame round a hold", () => {
  it("goes round the hold and its number and covers neither, nor anything of the holds beside it, and stands out from her side", () => {
    for (const colour of Object.values(MARK_FRAME)) {
      const frame = buildHoldFrame(colour);
      ready(frame);
      const { min, max } = bounds(corners(frame));
      for (const face of facesOf(frame)) {
        const [y, z] = [face.middle.y, face.middle.z];
        const inside = Math.abs(z) < FREIGHTER.hold / 2 - 0.001 && y > (FREIGHTER.foot + FREIGHTER.floor) / 2 - HOLD_SIGN.size / 2 - 0.02 && y < FREIGHTER.ceiling - 0.001;
        expect(inside, face.middle.toArray().map((v) => v.toFixed(2)).join()).toBe(false);
      }
      expect(Math.max(-min.z, max.z)).toBeLessThan(FREIGHTER.step - FREIGHTER.hold / 2);
      expect(max.y).toBeGreaterThan(FREIGHTER.ceiling + 0.12);
      expect(max.x).toBeGreaterThan(FREIGHTER.halfWide + 0.06);
      expect(min.x).toBeLessThan(FREIGHTER.halfWide);
      expect(triangles(frame)).toBeLessThan(60);
    }
  });

  it("is seen against her, and the one that is lit is not taken for the one that is picked out", () => {
    for (const colour of Object.values(MARK_FRAME)) expect(apart(colour, PAINT.cream), colour).toBeGreaterThan(0.18);
    expect(apart(MARK_FRAME.pick, MARK_FRAME.lit)).toBeGreaterThan(0.3);
  });
});

describe("how she stands", () => {
  /** Where a point of her is once she is turned about the bar she rests on. */
  const stood = (tilt: number) => (p: THREE.Vector3) => p.clone().setY(p.y - FREIGHTER.foot).applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt).add(new THREE.Vector3(0, FREIGHTER.foot, 0));

  it("rests with her middle on a trestle, that stands on the ground between her two first holds", () => {
    ready(trestle);
    const all = corners(trestle);
    expect(bounds(all).max.y).toBeCloseTo(FREIGHTER.foot, 1);
    expect(floating(trestle)).toEqual([]);
    expect(holes(trestle, 500)).toEqual([]);
    expect(bounds(all).min.y).toBeLessThan(-0.05);
    for (const p of all) expect(Math.abs(p.z)).toBeLessThan(FREIGHTER.step);
    expect(triangles(trestle)).toBeLessThan(500);
    // What she turns on is right under her middle.
    expect(met([0.4, 0, 0.001], [0.41, 9, 0.002])!.at.y).toBeCloseTo(FREIGHTER.foot, 2);
  });

  it("tips the more, the further her two ends are out of balance, and the end with more on it goes down", () => {
    expect(tiltFor(0)).toBe(0);
    // Her tail is behind her: with her tail down her nose points up.
    const nose = stood(tiltFor(3))(new THREE.Vector3(0, FREIGHTER.foot, 6));
    expect(tipOf({ side: "tail", theirs: [1], ours: [4] })).toBe(3);
    expect(nose.y).toBeGreaterThan(FREIGHTER.foot + 0.4);
    for (let tip = 1; tip <= 4; tip++) {
      expect(tiltFor(tip)).toBeCloseTo(-tiltFor(-tip), 9);
      expect(Math.abs(tiltFor(tip))).toBeGreaterThan(Math.abs(tiltFor(tip - 1)) + 0.025);
    }
    // One step too far is plain to see: her nose is a hand's breadth higher than her tail.
    expect(2 * Math.sin(Math.abs(tiltFor(1))) * 6.5).toBeGreaterThan(0.35);
  });

  it("never touches the ground, however far she tips", () => {
    for (const tip of [-9, -8, -4, 4, 6, 9]) {
      expect(Math.abs(tiltFor(tip))).toBeLessThanOrEqual(TILT.most);
      for (const p of corners(body).map(stood(tiltFor(tip)))) expect(p.y).toBeGreaterThan(0.08);
    }
  });

  it("reaches no further and no higher than the map has it, on level ground", () => {
    const all = corners(body);
    expect(Math.max(...all.map(out))).toBeLessThan(CARGO_PLANE.radius + 0.35);
    expect(bounds(all).max.y).toBeLessThan(CARGO_PLANE.height + 0.02);
    expect(bounds(all).max.y).toBeGreaterThan(CARGO_PLANE.height - 0.3);
    for (let i = 0; i < 24; i++) {
      const [x, z] = [CARGO_PLANE.x + Math.sin(i) * 7, CARGO_PLANE.z + Math.cos(i) * 5];
      expect(Math.abs(supportHeight(x, z) - CARGO_PLANE.y)).toBeLessThan(0.12);
    }
    // Her nose looks to the west: seen from the south it is on the left, as the rules have it.
    expect(Math.sin(CARGO_PLANE.yaw)).toBeCloseTo(-1, 9);
  });
});

describe("the crates", () => {
  const both = (["rufus", "milo"] as const).map((whose) => ({ whose, model: buildCrate(whose) }));

  it("are of one size, for they all weigh the same, and fit two on top of each other", () => {
    for (const { model } of both) {
      ready(model);
      const { min, max } = bounds(corners(model));
      for (const axis of ["x", "y", "z"] as const) {
        expect(max[axis], axis).toBeCloseTo(CRATE.half, 1);
        expect(min[axis], axis).toBeCloseTo(-CRATE.half, 1);
      }
      expect(triangles(model)).toBeLessThan(420);
      expect(holes(model, 300)).toEqual([]);
    }
    expect(CRATE.half * 4).toBeLessThan(FREIGHTER.ceiling - FREIGHTER.floor);
    expect(CRATE.half * 2).toBeLessThan(FREIGHTER.hold);
  });

  it("are told apart by their colour and by the sign on them, on both sides one can see of her", () => {
    const [rufus, milo] = both.map(({ model }) => model);
    /** The colour one sees most of from above. */
    const main = (model: THREE.BufferGeometry) => {
      const seen = lookingDownOn(facesOf(model));
      const spots = new Map<string, number>();
      for (let i = 0; i < 400; i++) {
        const hex = seen(((i % 20) / 19.7 - 0.48) * CRATE.half * 2, (Math.floor(i / 20) / 19.7 - 0.48) * CRATE.half * 2)!.colour.getHexString();
        spots.set(hex, (spots.get(hex) ?? 0) + 1);
      }
      return `#${[...spots].sort((a, b) => b[1] - a[1])[0][0]}`;
    };
    expect(apart(main(rufus), main(milo))).toBeGreaterThan(0.25);
    for (const crate of [rufus, milo]) {
      expect(apart(main(crate), PAINT.cream)).toBeGreaterThan(0.15);
      expect(apart(main(crate), GROUND.grass)).toBeGreaterThan(0.15);
    }
    // Rufus paints his as he paints his plane.
    expect(apart(main(rufus), PLANES.rufus.color)).toBeLessThan(0.05);
    for (const side of [1, -1]) {
      const signs = [rufus, milo].map((model) => facesOf(model).filter((face) => face.looks.x * side > 0.9 && face.is(CRATE.sign)));
      for (const sign of signs) {
        const { min, max } = bounds(sign.flatMap((face) => [...face.corners]));
        expect(max.y - min.y).toBeGreaterThan(0.4);
        expect(Math.abs(min.z + max.z)).toBeLessThan(0.06);
      }
      // The horn of a rhino, which is one piece and leans to a side, and a bunny's face with two ears.
      const [horn, bunny] = [rufus, milo].map((model) => inkOn(facesOf(at(model.clone(), { r: [0, (-side * Math.PI) / 2, 0] })).filter((face) => face.looks.z > 0.9 && face.is(CRATE.sign))));
      expect([-0.085, 0, 0.085].map((x) => bunny(x, 0.2)), `the bunny, side ${side}`).toEqual([true, false, true]);
      expect([-0.06, 0.1].map((x) => horn(x, 0.2)), `the horn, side ${side}`).toEqual([true, false]);
      expect([bunny(0, -0.1), horn(0, -0.1)]).toEqual([true, true]);
    }
  });
});

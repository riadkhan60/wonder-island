import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CAMERA, PLAYER } from "@/game/config/player";
import { apart, lightness } from "@/test/colours";
import { bounds, corners, facesOf, floating, holes, out, paintedBetween, paintedIn, ready, triangles, type Face } from "@/test/models";
import { merge } from "../lib/geometry";
import { GEM_RAINBOW } from "../lib/palette";
import { GROUND } from "../worlds/airfield/palette";
import { buildJobModels, JOB_REACH, JOB_SOLIDS } from "./jobModels";
import { PINWHEEL } from "./pinwheel";
import { buildWheel, IVY, POLE, SAIL } from "./pinwheelModel";

const { PI, hypot, max, min } = Math;
const job = buildJobModels("spin");
const area = ({ corners: [a, b, c] }: Face) => new THREE.Triangle(a, b, c).getArea();
const sum = (numbers: readonly number[]) => numbers.reduce((all, n) => all + n, 0);

/** The wheel by itself with its axle along +z, seen from in front: x across, y up. */
const flat = buildWheel().applyMatrix4(new THREE.Matrix4().makeTranslation(0, PINWHEEL.axle, PINWHEEL.out).multiply(new THREE.Matrix4().makeRotationX(-PINWHEEL.tilt)).invert());
/** What takes the place's own colour. */
const tinted = (geometry: THREE.BufferGeometry) => {
  const traits = (geometry.index ? geometry.toNonIndexed() : geometry).attributes.traits;
  return facesOf(geometry).filter((_, i) => traits.getX(i * 3) > 0.99);
};

describe("a big pinwheel", () => {
  it("is as tall as a race flag, with its wheel over Milo's ears, so that he can stand under it", () => {
    ready(job.base);
    ready(job.after);
    const { min: low, max: high } = bounds(corners(job.after));
    expect(low.y).toBeGreaterThan(PINWHEEL.clear);
    expect(PINWHEEL.clear).toBeGreaterThanOrEqual(1.35);
    expect(high.y).toBeGreaterThan(2.9);
    expect(high.y).toBeLessThan(3.4);
    // Big: it is as wide as one and a half Milos are tall.
    expect(high.x - low.x).toBeGreaterThan(1.7);
    expect(job.focus).toBeCloseTo(PINWHEEL.axle, 2);
  });

  it("has four sails, each with its corner folded to the middle, so that a pocket of paper catches the wind", () => {
    ready(flat);
    expect(triangles(flat)).toBeLessThan(420);
    const points = corners(flat);
    expect(max(...points.map((p) => hypot(p.x, p.y)))).toBeCloseTo(PINWHEEL.reach, 2);
    // Four tips, a quarter of a turn from one another.
    const tips = points.filter((p) => hypot(p.x, p.y) > PINWHEEL.reach - 0.02);
    const at = [...new Set(tips.map((p) => ((Math.atan2(p.y, p.x) + PI * 2.01) % (PI * 2)).toFixed(1)))].map(Number).sort((a, b) => a - b);
    expect(at).toHaveLength(4);
    for (let i = 1; i < 4; i++) expect(at[i] - at[i - 1]).toBeCloseTo(PI / 2, 0);
    // Turned a quarter, its paper is where it was.
    const paper = points.filter((p) => hypot(p.x, p.y) > 0.2);
    expect(paper.length).toBeGreaterThan(60);
    const turned = paper.map((p) => p.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), PI / 2));
    for (const p of turned) expect(min(...points.map((q) => q.distanceTo(p)))).toBeLessThan(1e-4);
    // Each pocket: ahead of a tip the paper is met twice, once in front and once behind, a hand apart.
    const mesh = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    for (const tip of at) {
      // The way the wheel turns, with the clock, the pocket goes ahead of its tip.
      const [x, y] = [Math.cos(tip - 1) * SAIL.pocket * 0.8, Math.sin(tip - 1) * SAIL.pocket * 0.8];
      const hits = new THREE.Raycaster(new THREE.Vector3(x, y, 3), new THREE.Vector3(0, 0, -1)).intersectObject(mesh).map((hit) => hit.point.z);
      expect(max(...hits) - min(...hits), `beside the tip at ${tip}`).toBeGreaterThan(0.1);
    }
  });

  it("opens its pockets against the way it turns, as a pinwheel does", () => {
    // Seen from in front it turns with the clock. The rounded back of each fold goes first, its open side last:
    // so whoever flies along with a fold and looks back into it sees the inside of the paper.
    const folds = facesOf(flat).filter((face) => face.middle.z > SAIL.deep * 0.3 && face.middle.z < SAIL.deep * 0.7 && hypot(face.middle.x, face.middle.y) > 0.15);
    expect(folds.length).toBeGreaterThan(7);
    const ray = new THREE.Raycaster();
    const mesh = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    let checked = 0;
    for (let k = 0; k < 4; k++) {
      // From the hollow of a pocket: forwards there is paper close by, backwards there is none.
      const turn = SAIL.rest + (k * PI) / 2;
      const [along, ahead] = [new THREE.Vector3(Math.cos(turn), Math.sin(turn), 0), new THREE.Vector3(Math.sin(turn), -Math.cos(turn), 0)];
      const from = along.clone().multiplyScalar(PINWHEEL.reach * 0.22).addScaledVector(ahead, PINWHEEL.reach * 0.3).setZ(SAIL.deep / 2);
      ray.set(from, ahead);
      const forwards = ray.intersectObject(mesh)[0];
      expect(forwards, `pocket ${k}`).toBeDefined();
      expect(forwards.distance).toBeLessThan(PINWHEEL.reach * 0.25);
      ray.set(from, ahead.clone().negate());
      const backwards = ray.intersectObject(mesh)[0];
      expect(backwards === undefined || backwards.distance > PINWHEEL.reach * 0.25, `pocket ${k}`).toBe(true);
      checked++;
    }
    expect(checked).toBe(4);
  });

  it("shows its place's colour and cream by turns, from in front and from behind, and has no holes", () => {
    for (const side of [1, -1]) {
      const [mine, all] = [tinted(flat), facesOf(flat)].map((faces) => sum(faces.filter((face) => face.looks.z * side > 0.3).map(area)));
      expect(mine / all, side > 0 ? "in front" : "behind").toBeGreaterThan(0.35);
      expect(mine / all, side > 0 ? "in front" : "behind").toBeLessThan(0.75);
    }
    const plain = facesOf(flat).filter((face) => face.is(SAIL.plain));
    expect(plain.length).toBeGreaterThan(8);
    // Every colour a place can have shows beside the plain paper, and on the grass.
    for (const colour of GEM_RAINBOW) expect(apart(colour, SAIL.plain), colour).toBeGreaterThan(0.12);
    expect(apart(SAIL.plain, GROUND.grass)).toBeGreaterThan(0.2);
    expect(holes(flat, 600)).toEqual([]);
    expect(holes(job.base, 400)).toEqual([]);
  });

  it("stands in a flowerpot, which stops Milo, on a white pole with a red band wound round it", () => {
    expect(triangles(job.base)).toBeLessThan(400);
    const pot = paintedBetween(job.base, POLE.pot, POLE.rim);
    const solid = JOB_SOLIDS.spin!;
    // He stops where the pot does, not in the air beside it.
    expect(max(...pot.map(out))).toBeLessThan(solid.radius + 0.06);
    expect(max(...pot.map(out))).toBeGreaterThan(solid.radius - 0.03);
    expect(bounds(pot).max.y).toBeGreaterThan(0.22);
    expect(solid.height).toBeGreaterThan(PLAYER.radius * 2);
    // The pole goes up out of the pot to the axle, and no further than the wheel leaves room for.
    const pole = [...paintedIn(job.base, POLE.white)];
    expect(max(...pole.map(out))).toBeLessThan(0.1);
    expect(bounds(pole).min.y).toBeLessThan(0.25);
    expect(bounds(pole).max.y).toBeGreaterThan(PINWHEEL.axle - 0.05);
    expect(bounds(pole).max.y).toBeLessThan(PINWHEEL.axle + 0.12);
    const band = paintedIn(job.base, POLE.band);
    expect(band.length).toBeGreaterThan(40);
    // It goes round and round: all the way up, on every side.
    for (let k = 0; k < 8; k++) {
      const [a, b] = [(k / 8) * PI * 2 - PI, ((k + 1) / 8) * PI * 2 - PI];
      expect(band.some((p) => Math.atan2(p.z, p.x) >= a - 0.01 && Math.atan2(p.z, p.x) <= b + 0.01), `side ${k}`).toBe(true);
    }
    expect(bounds(band).max.y - bounds(band).min.y).toBeGreaterThan(1.4);
    expect(apart(POLE.white, POLE.band)).toBeGreaterThan(0.25);
  });

  it("is wound in ivy until Milo helps: round its pole, over its hub and across its sails, with leaves on both sides", () => {
    ready(job.before);
    expect(triangles(job.before)).toBeLessThan(800);
    const ivy = corners(job.before);
    // Up the pole from the ground, all round it.
    const low = ivy.filter((p) => p.y < PINWHEEL.axle - PINWHEEL.reach * 0.6 && out(p) < 0.35);
    expect(bounds(low).min.y).toBeLessThan(0.3);
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(max(...low.map((p) => p.x * x + p.z * z))).toBeGreaterThan(0.09);
    // Over the wheel: in front of it and behind it, on both sides of the hub, above it and below it.
    const upright = job.before.clone().applyMatrix4(new THREE.Matrix4().makeTranslation(0, PINWHEEL.axle, PINWHEEL.out).multiply(new THREE.Matrix4().makeRotationX(-PINWHEEL.tilt)).invert());
    const wound = corners(upright).filter((p) => hypot(p.x, p.y) < PINWHEEL.reach);
    const leafy = facesOf(upright).filter((face) => face.is(IVY.leaf) || face.is(IVY.young));
    for (const side of [-1, 1]) {
      expect(wound.filter((p) => p.x * side > 0.25 && p.z > SAIL.deep).length, "in front").toBeGreaterThan(12);
      expect(leafy.filter(({ middle }) => middle.x * side > 0.1 && middle.z < 0 && middle.y > -PINWHEEL.reach * 0.5).length, "behind").toBeGreaterThan(6);
      expect(wound.filter((p) => p.y * side > 0.2 && p.z > SAIL.deep).length, "above and below").toBeGreaterThan(6);
    }
    // Its leaves are green, darker than the grass and nothing like any wheel.
    for (const green of [IVY.leaf, IVY.young]) {
      expect(paintedIn(job.before, green).length, green).toBeGreaterThan(30);
      expect(apart(green, SAIL.plain), green).toBeGreaterThan(0.25);
      expect(lightness(green)).toBeLessThan(lightness(GROUND.grass) - 0.05);
      for (const colour of GEM_RAINBOW) expect(apart(green, colour), `${green} on ${colour}`).toBeGreaterThan(0.1);
    }
    // It takes nobody's colour, and hides enough of the wheel to be seen from the path, but not the wheel.
    expect(tinted(job.before)).toEqual([]);
    const leaves = facesOf(upright).filter((face) => face.looks.z > 0.2 && face.middle.z > SAIL.deep && (face.is(IVY.leaf) || face.is(IVY.young)));
    const covered = sum(leaves.map(area)) / (PI * PINWHEEL.reach ** 2);
    expect(covered).toBeGreaterThan(0.1);
    expect(covered).toBeLessThan(0.4);
  });

  it("hangs together, held by the ivy and free of it", () => {
    expect(floating(merge([job.base, job.before, job.after]))).toEqual([]);
    expect(floating(merge([job.base, job.after]))).toEqual([]);
  });

  it("can be seen whole when he stands by it to help, whichever side he comes from, on a wide screen", () => {
    const camera = new THREE.PerspectiveCamera(CAMERA.fov, 16 / 9, 0.1, 200);
    const all = [...corners(job.after), ...corners(job.base), ...corners(job.before)];
    for (const reach of [1, JOB_REACH]) {
      for (let k = 0; k < 8; k++) {
        const from = (k / 8) * PI * 2;
        const target = new THREE.Vector3(Math.sin(from) * reach, CAMERA.targetHeight, Math.cos(from) * reach);
        const back = Math.cos(CAMERA.pitch) * CAMERA.distance;
        camera.position.set(target.x + Math.sin(from) * back, target.y + Math.sin(CAMERA.pitch) * CAMERA.distance, target.z + Math.cos(from) * back);
        camera.lookAt(target);
        camera.updateMatrixWorld();
        for (const corner of all) {
          const seen = corner.clone().project(camera);
          expect(max(Math.abs(seen.x), Math.abs(seen.y)), `from side ${k}, ${reach} away`).toBeLessThan(1);
        }
      }
    }
  });
});

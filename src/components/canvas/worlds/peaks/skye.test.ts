import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { getMiloParts, MILO_RIG } from "../../characters/miloParts";
import { heldPose, type Grips } from "../../characters/miloRide";
import { FRIENDS } from "../../lib/palette";
import { SKYE_AIR } from "./creatures";
import { FLIGHT } from "@/game/logic/eagleFlight";
import {
  applyLegs,
  applyScarf,
  applyWing,
  buildSkyeAir,
  flapAt,
  flapEffort,
  scarfWave,
  SKYE_BODY,
  SKYE_REACH,
  SKYE_RIG,
  SKYE_SCARF,
  SKYE_WING,
  wingBeat,
  wingPose,
} from "./skye";

const c = FRIENDS.eagle;
const model = buildSkyeAir();
const triangles = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function corners(geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const positions = geometry.attributes.position;
  return Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i));
}

function same(color: THREE.Color, wanted: string): boolean {
  const other = new THREE.Color(wanted);
  return Math.abs(color.r - other.r) < 1e-4 && Math.abs(color.g - other.g) < 1e-4 && Math.abs(color.b - other.b) < 1e-4;
}

/** The corners of a model painted in any of these colours. */
function painted(geometry: THREE.BufferGeometry, ...wanted: string[]): THREE.Vector3[] {
  const colors = geometry.attributes.color;
  const positions = geometry.attributes.position;
  const found: THREE.Vector3[] = [];
  const color = new THREE.Color();
  for (let i = 0; i < colors.count; i++) {
    color.fromBufferAttribute(colors, i);
    if (wanted.some((each) => same(color, each))) found.push(new THREE.Vector3().fromBufferAttribute(positions, i));
  }
  return found;
}

const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const raycaster = new THREE.Raycaster();

/** The first thing seen looking from `from` along `direction`, and its colour. */
function seen(geometry: THREE.BufferGeometry, from: THREE.Vector3, direction: THREE.Vector3): { point: THREE.Vector3; color: THREE.Color } | null {
  raycaster.set(from, direction.clone().normalize());
  const hit = raycaster.intersectObject(new THREE.Mesh(geometry, material))[0];
  if (!hit || !hit.face) return null;
  return { point: hit.point, color: new THREE.Color().fromBufferAttribute(geometry.attributes.color, hit.face.a) };
}

/** A part of her as the scene hangs it: moved, turned and mirrored by `object`. */
function hung(geometry: THREE.BufferGeometry, object: THREE.Object3D): THREE.BufferGeometry {
  object.updateMatrixWorld(true);
  return geometry.clone().applyMatrix4(object.matrixWorld);
}

function wing(side: 1 | -1, spread: number, flap: number): THREE.BufferGeometry {
  const object = new THREE.Object3D();
  applyWing(object, side, wingPose(spread, flap));
  return hung(model.wing, object);
}

function legs(spread: number): THREE.BufferGeometry {
  const object = new THREE.Object3D();
  applyLegs(object, spread);
  return hung(model.legs, object);
}

function scarf(wave: number): THREE.BufferGeometry {
  const object = new THREE.Object3D();
  applyScarf(object, wave);
  return hung(model.scarf, object);
}

const WAVES = [-SKYE_SCARF.wave, 0, SKYE_SCARF.wave];

const FLAPS = [SKYE_WING.down, SKYE_WING.down / 2, 0, SKYE_WING.up / 2, SKYE_WING.up];

/** How far out of an egg-shaped part a point is: 0 on its skin, below 0 inside, roughly in metres. */
function outOf({ centre, radii }: { centre: readonly number[]; radii: readonly number[] }, p: THREE.Vector3): number {
  const k = Math.hypot((p.x - centre[0]) / radii[0], (p.y - centre[1]) / radii[1], (p.z - centre[2]) / radii[2]);
  return (k - 1) * Math.min(...radii);
}

describe("Skye flying with Milo on her back", () => {
  it("is built round the middle of her body, facing +z: her beak in front, her tail behind and her back on top", () => {
    const beak = painted(model.body, c.beak, c.beakTip);
    expect(beak.length).toBeGreaterThan(20);
    for (const corner of beak) expect(corner.z).toBeGreaterThan(0.85);
    model.body.computeBoundingBox();
    const box = model.body.boundingBox!;
    expect(box.max.z).toBeGreaterThan(1.05);
    expect(box.min.z).toBeLessThan(-0.9);
    // White tail feathers fanned out behind her.
    expect(painted(model.body, c.tail).filter((corner) => corner.z < -0.7).length).toBeGreaterThan(20);
    // Her back is above her middle and her tummy below it.
    expect(outOf(SKYE_BODY.trunk, new THREE.Vector3(0, 0, 0))).toBeLessThan(-0.3);
  });

  it("seats Milo on top of her back, snug in her feathers", () => {
    const [x, y, z] = SKYE_AIR.seat;
    const top = seen(model.body, new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0))!;
    expect(top).not.toBeNull();
    expect(top.point.y).toBeGreaterThanOrEqual(y - 0.01);
    expect(top.point.y).toBeLessThan(y + 0.06);
  });

  it("lets Milo hug her neck without sinking into it, resting just into the feathers of her back", () => {
    const milo = getMiloParts();
    const grips: Grips = [
      [-SKYE_AIR.grip[0], SKYE_AIR.grip[1], SKYE_AIR.grip[2]],
      [SKYE_AIR.grip[0], SKYE_AIR.grip[1], SKYE_AIR.grip[2]],
    ];
    const tuftLeft = { centre: [-SKYE_BODY.tuft.centre[0], SKYE_BODY.tuft.centre[1], SKYE_BODY.tuft.centre[2]], radii: SKYE_BODY.tuft.radii };
    for (const cheer of [0, 1]) {
      for (const steer of [-1, 0, 1]) {
        const pose = heldPose("ride", grips, { steer, speed: 8.5, time: 0.3, cheer });
        const root = new THREE.Group();
        root.position.set(...SKYE_AIR.seat);
        const body = new THREE.Group();
        body.position.y = pose.bodyY;
        body.rotation.set(pose.lean, 0, pose.tilt);
        root.add(body);
        const head = new THREE.Group();
        head.position.set(...MILO_RIG.neck);
        head.rotation.set(pose.headPitch, pose.headTurn, 0);
        body.add(head);
        root.updateMatrixWorld(true);
        const him = [...corners(hung(milo.torso, body)), ...corners(hung(milo.head, head))];
        const deepest = (part: { centre: readonly number[]; radii: readonly number[] }) => Math.min(...him.map((corner) => outOf(part, corner)));
        for (const part of [SKYE_BODY.neck, SKYE_BODY.head, SKYE_BODY.tuft, tuftLeft]) expect(deepest(part), `cheer ${cheer} steer ${steer}`).toBeGreaterThan(0);
        expect(deepest(SKYE_BODY.trunk), `cheer ${cheer} steer ${steer}`).toBeGreaterThan(-0.03);
      }
    }
  });

  it("gives Milo the white feathers at the bottom of her neck to hold, one paw either side", () => {
    const chest = new THREE.Vector3(SKYE_AIR.seat[0], SKYE_AIR.seat[1] + 0.35, SKYE_AIR.seat[2]);
    for (const side of [-1, 1]) {
      const grip = new THREE.Vector3(SKYE_AIR.seat[0] + side * SKYE_AIR.grip[0], SKYE_AIR.seat[1] + SKYE_AIR.grip[1], SKYE_AIR.seat[2] + SKYE_AIR.grip[2]);
      const held = seen(model.body, chest, grip.clone().sub(chest))!;
      expect(held, `side ${side}`).not.toBeNull();
      expect(held.point.distanceTo(grip), `side ${side}`).toBeLessThan(0.04);
      // Pale head feathers, not her brown back or her orange scarf.
      expect(Math.min(held.color.r, held.color.g, held.color.b), `side ${side}`).toBeGreaterThan(0.85);
    }
  });

  it("wears the colours she wears in her nest: brown with a white head and tail, a yellow beak and feet, and her orange scarf", () => {
    expect(painted(model.body, c.head).length).toBeGreaterThan(50);
    expect(painted(model.body, c.scarf).length + painted(model.scarf, c.scarf).length).toBeGreaterThan(50);
    expect(painted(model.scarf, c.scarf).length).toBe(model.scarf.attributes.position.count);
    expect(painted(model.wing, c.wingTip).length).toBeGreaterThan(30);
    expect(painted(model.legs, c.feet).length).toBeGreaterThan(30);
  });

  it("stands on her feet on her perch with her wings folded, her soles as far below her middle as she stands", () => {
    const standing = legs(0);
    standing.computeBoundingBox();
    expect(standing.boundingBox!.min.y).toBeCloseTo(-SKYE_AIR.stand, 2);
    // Both feet, yellow, on the ground.
    const soles = painted(standing, c.feet).filter((corner) => corner.y < -SKYE_AIR.stand + 0.03);
    expect(soles.filter((corner) => corner.x < 0).length).toBeGreaterThan(3);
    expect(soles.filter((corner) => corner.x > 0).length).toBeGreaterThan(3);
  });

  it("tucks her feet up under her tummy as she flies", () => {
    for (const corner of corners(legs(1))) {
      expect(corner.y).toBeLessThan(0);
      expect(outOf(SKYE_BODY.trunk, corner)).toBeLessThan(0.08);
    }
  });

  it("spreads her wings wide to fly, with dark feathers at their tips", () => {
    for (const side of [-1, 1] as const) {
      const spread = corners(wing(side, 1, 0));
      const reach = Math.max(...spread.map((corner) => side * corner.x));
      expect(reach).toBeGreaterThan(1.6);
      for (const corner of spread) expect(Math.abs(corner.y - SKYE_RIG.shoulder[1])).toBeLessThan(0.25);
      const tips = painted(wing(side, 1, 0), c.wingTip);
      expect(Math.min(...tips.map((corner) => side * corner.x))).toBeGreaterThan(0.6);
    }
  });

  it("folds her wings flat along her sides on her perch, their tips behind her and their tops below Milo's seat", () => {
    const body = model.body;
    for (const side of [-1, 1] as const) {
      const folded = wing(side, 0, 0);
      const all = corners(folded);
      for (const corner of all) {
        expect(side * corner.x).toBeGreaterThan(0.15);
        expect(side * corner.x).toBeLessThan(0.62);
        expect(corner.z).toBeLessThan(0.55);
        expect(corner.y).toBeLessThan(SKYE_AIR.seat[1]);
      }
      // Opening or closing, a wing never sweeps up over Milo's legs either.
      for (const spread of [0.25, 0.5, 0.75]) {
        for (const corner of corners(wing(side, spread, 0))) {
          if (side * corner.x < 0.45) expect(corner.y, `spread ${spread}`).toBeLessThan(SKYE_AIR.seat[1]);
        }
      }
      expect(Math.min(...all.map((corner) => corner.z))).toBeLessThan(-0.9);
      // From beside her, a folded wing is what shows, not her body under it.
      const both = new THREE.Mesh(folded, material);
      const beside = new THREE.Vector3(side * 3, 0.05, -0.3);
      raycaster.set(beside, new THREE.Vector3(-side, 0, 0));
      const wingHit = raycaster.intersectObject(both)[0];
      const bodyHit = raycaster.intersectObject(new THREE.Mesh(body, material))[0];
      expect(wingHit).toBeDefined();
      expect(wingHit.distance).toBeLessThan(bodyHit.distance);
    }
  });

  it("flaps both wings alike, each the mirror image of the other", () => {
    for (const spread of [0, 0.5, 1]) {
      for (const flap of FLAPS) {
        const right = corners(wing(1, spread, flap));
        const left = corners(wing(-1, spread, flap));
        expect(left.length).toBe(right.length);
        for (let i = 0; i < right.length; i += 7) {
          const mirror = new THREE.Vector3(-right[i].x, right[i].y, right[i].z);
          expect(Math.min(...left.map((corner) => corner.distanceTo(mirror)))).toBeLessThan(1e-4);
        }
      }
    }
  });

  it("raises her wingtips high and brings them down low as she flaps", () => {
    const tipY = (flap: number) => {
      const all = corners(wing(1, 1, flap));
      const far = all.reduce((a, b) => (b.x > a.x ? b : a));
      return far.y;
    };
    expect(tipY(SKYE_WING.up)).toBeGreaterThan(0.9);
    expect(tipY(SKYE_WING.down)).toBeLessThan(-0.2);
    expect(tipY(0)).toBeCloseTo(SKYE_RIG.shoulder[1], 0);
  });

  it("keeps every part of her within her reach as she flies, wings at any flap", () => {
    let side = 0;
    let up = -Infinity;
    let down = Infinity;
    let radial = 0;
    const see = (geometry: THREE.BufferGeometry) => {
      for (const corner of corners(geometry)) {
        side = Math.max(side, Math.abs(corner.x));
        up = Math.max(up, corner.y);
        down = Math.min(down, corner.y);
        radial = Math.max(radial, Math.hypot(corner.x, corner.y));
      }
    };
    see(model.body);
    see(legs(1));
    for (const wave of WAVES) see(scarf(wave));
    for (const flap of FLAPS) {
      see(wing(1, 1, flap));
      see(wing(-1, 1, flap));
    }
    expect(side).toBeLessThanOrEqual(SKYE_REACH.side);
    expect(-down).toBeLessThanOrEqual(SKYE_REACH.down);
    expect(radial).toBeLessThanOrEqual(SKYE_REACH.radial);
    // Her reach is what she needs, give or take a hand's width.
    expect(side).toBeGreaterThan(SKYE_REACH.side - 0.1);
    expect(-down).toBeGreaterThan(SKYE_REACH.down - 0.1);
    expect(up).toBeLessThanOrEqual(SKYE_REACH.up);
  });

  it("keeps Milo on her back within her reach above her, however fast she flies and however he cheers", () => {
    const grips: Grips = [
      [-SKYE_AIR.grip[0], SKYE_AIR.grip[1], SKYE_AIR.grip[2]],
      [SKYE_AIR.grip[0], SKYE_AIR.grip[1], SKYE_AIR.grip[2]],
    ];
    let up = 0;
    let radial = 0;
    for (const cheer of [0, 1]) {
      for (const speed of [0, 8.5]) {
        const pose = heldPose("ride", grips, { steer: 0, speed, time: 0.3, cheer });
        const root = new THREE.Group();
        root.position.set(...SKYE_AIR.seat);
        const body = new THREE.Group();
        body.position.y = pose.bodyY;
        body.rotation.set(pose.lean, 0, pose.tilt);
        root.add(body);
        const head = new THREE.Object3D();
        head.position.set(...MILO_RIG.neck);
        head.rotation.set(pose.headPitch, pose.headTurn, 0);
        body.add(head);
        const ears = [MILO_RIG.earLeft, MILO_RIG.earRight].map((at, i) => {
          const ear = new THREE.Object3D();
          ear.position.set(at[0], at[1], at[2]);
          ear.rotation.set(pose.earBack, 0, (i === 0 ? 1 : -1) * pose.earSplay);
          head.add(ear);
          return ear;
        });
        const arms = [MILO_RIG.shoulderLeft, MILO_RIG.shoulderRight].map((at, i) => {
          const arm = new THREE.Object3D();
          arm.position.set(at[0], at[1], at[2]);
          arm.rotation.set(pose.arms[i].x, 0, pose.arms[i].z);
          body.add(arm);
          return arm;
        });
        root.updateMatrixWorld(true);
        const points = [
          // The top of his head, the tips of his ears (an ear is a little wide), and his paws.
          head.localToWorld(new THREE.Vector3(0, 0.618, 0.02)),
          ...ears.map((ear) => ear.localToWorld(new THREE.Vector3(0, 0.588 + 0.05, 0))),
          ...arms.map((arm) => arm.localToWorld(new THREE.Vector3(0, -0.26 - 0.08, 0.01))),
        ];
        for (const point of points) {
          up = Math.max(up, point.y);
          radial = Math.max(radial, Math.hypot(point.x, point.y));
        }
      }
    }
    expect(up).toBeLessThanOrEqual(SKYE_REACH.up);
    expect(radial).toBeLessThanOrEqual(SKYE_REACH.radial);
    expect(up).toBeGreaterThan(SKYE_REACH.up - 0.1);
  });

  it("draws her and both wings in under 4,000 triangles", () => {
    const total = triangles(model.body) + 2 * triangles(model.wing) + triangles(model.legs) + triangles(model.scarf);
    expect(total).toBeLessThan(4000);
  });
});

describe("how Skye beats her wings and her scarf flutters as she flies", () => {
  const efforts = Array.from({ length: 11 }, (_, i) => i / 10);
  const phases = Array.from({ length: 48 }, (_, i) => (i / 48) * 2 * Math.PI);

  it("flaps no higher and no lower than her wings were measured at, however hard she works", () => {
    for (const effort of [...efforts, -1, 2]) {
      for (const phase of phases) {
        expect(flapAt(effort, phase)).toBeLessThanOrEqual(SKYE_WING.up + 1e-9);
        expect(flapAt(effort, phase)).toBeGreaterThanOrEqual(SKYE_WING.down - 1e-9);
      }
    }
    // Working her hardest, she sweeps them all the way.
    const hardest = phases.map((phase) => flapAt(1, phase));
    expect(Math.max(...hardest)).toBeCloseTo(SKYE_WING.up, 2);
    expect(Math.min(...hardest)).toBeCloseTo(SKYE_WING.down, 2);
  });

  it("beats them faster and further the harder she works, and only stirs them as she glides", () => {
    for (let i = 1; i < efforts.length; i++) {
      expect(wingBeat(efforts[i]).rate).toBeGreaterThan(wingBeat(efforts[i - 1]).rate);
      expect(wingBeat(efforts[i]).sweep).toBeGreaterThan(wingBeat(efforts[i - 1]).sweep);
    }
    expect(wingBeat(0).sweep).toBeLessThan(0.2);
    // A big bird's slow, strong beat, even at her hardest.
    expect(wingBeat(1).rate).toBeGreaterThan(2.5);
    expect(wingBeat(1).rate).toBeLessThan(4);
  });

  it("works hardest hovering or climbing, steadily round her loop, and least gliding down", () => {
    const cruise = flapEffort(FLIGHT.speed, 0);
    // Hovering in front of a place while a child chooses.
    expect(flapEffort(0, 0)).toBeGreaterThan(0.9);
    expect(cruise).toBeGreaterThan(0.15);
    expect(cruise).toBeLessThan(0.5);
    expect(flapEffort(FLIGHT.speed, 2.5)).toBeGreaterThan(cruise + 0.3);
    expect(flapEffort(FLIGHT.speed, -2.5)).toBeLessThan(cruise - 0.2);
    for (const along of [0, 2, 5, FLIGHT.speed, 12]) {
      for (const up of [-6, -2, 0, 2, 6]) {
        expect(flapEffort(along, up)).toBeGreaterThanOrEqual(0);
        expect(flapEffort(along, up)).toBeLessThanOrEqual(1);
      }
    }
  });

  it("flutters her scarf, more the faster she flies, never further than she was measured with", () => {
    const most = (speed: number) => Math.max(...Array.from({ length: 600 }, (_, i) => Math.abs(scarfWave(i * 0.0173, speed))));
    for (const speed of [0, 3, FLIGHT.speed, 14]) expect(most(speed)).toBeLessThanOrEqual(SKYE_SCARF.wave);
    expect(most(FLIGHT.speed)).toBeGreaterThan(SKYE_SCARF.wave * 0.9);
    expect(most(0)).toBeLessThan(most(FLIGHT.speed) * 0.6);
  });

  it("tucks her legs and swings her scarf just as the scene hangs them", () => {
    const legsAt = new THREE.Object3D();
    applyLegs(legsAt, 0.5);
    expect(legsAt.position.toArray()).toEqual([...SKYE_RIG.hip]);
    expect(legsAt.rotation.x).toBeGreaterThan(0);
    const scarfAt = new THREE.Object3D();
    applyScarf(scarfAt, 0.3);
    expect(scarfAt.position.toArray()).toEqual([...SKYE_RIG.knot]);
    expect(scarfAt.rotation.y).toBeCloseTo(0.3, 9);
  });
});

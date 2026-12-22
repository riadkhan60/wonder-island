import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { lerp } from "@/game/core/math";
import { DIGGING, type Bucket } from "@/game/logic/diggerDig";
import { KART } from "@/game/logic/kart";
import { DIGGER_HOME, TOWN_DIG, TOWN_ROADS } from "@/game/logic/townSite";
import { DIGGER_SHED, HOME, HOUSES, LODGE, SAND_PILE } from "@/game/world/town/layout";
import { HUT } from "@/game/world/town/sites";
import { lightness } from "@/test/colours";
import { miloBody, skeleton } from "@/test/miloBody";
import { corners, paintedIn, triangles } from "@/test/models";
import { heldPose } from "../../characters/miloRide";
import { BLOB_SHADOW_LIFT } from "../../lib/materials";
import { CHASE_SHOT, type ShotWorld } from "../canyon/drive";
import { newCarry } from "../peaks/carry";
import { seatOn, type Place } from "../peaks/rides";
import { newShot } from "../peaks/shots";
import {
  ARM,
  CAB,
  DIGGER_HANDS,
  DIGGER_SEAT,
  DIGGER_SHOT,
  DIGGER_TIP,
  SCOOP,
  armPose,
  buildDigger,
  carryInDigger,
  diggerShade,
  diggerShadow,
  diggerShot,
  placeArm,
  type ArmPose,
} from "./digger";
import { buildCabin, buildLodge, buildShed, HOUSE_SIZE } from "./landmarks";
import { DIGGER, SITE } from "./palette";

const parts = buildDigger();

const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const raycaster = new THREE.Raycaster();

/** The first thing seen looking from `from` along `direction`, and its colour. */
function seen(geometry: THREE.BufferGeometry, from: THREE.Vector3, direction: THREE.Vector3): { point: THREE.Vector3; color: THREE.Color } | null {
  raycaster.set(from, direction.clone().normalize());
  const hit = raycaster.intersectObject(new THREE.Mesh(geometry, material))[0];
  if (!hit || !hit.face) return null;
  return { point: hit.point, color: new THREE.Color().fromBufferAttribute(geometry.attributes.color, hit.face.a) };
}

const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);

function same(color: THREE.Color, wanted: string): boolean {
  const other = new THREE.Color(wanted);
  return Math.abs(color.r - other.r) < 0.004 && Math.abs(color.g - other.g) < 0.004 && Math.abs(color.b - other.b) < 0.004;
}

/** The arm and the bucket where a pose puts them on the digger. */
function posed(pose: ArmPose): { arm: THREE.BufferGeometry; bucket: THREE.BufferGeometry } {
  const armAt = new THREE.Matrix4();
  const bucketAt = new THREE.Matrix4();
  placeArm(pose, armAt, bucketAt);
  return { arm: parts.arm.clone().applyMatrix4(armAt), bucket: parts.bucket.clone().applyMatrix4(bucketAt) };
}

/** The whole digger with its arm in a pose. */
function wholeDigger(pose: ArmPose): THREE.BufferGeometry[] {
  const { arm, bucket } = posed(pose);
  return [parts.tracks, parts.body, arm, bucket];
}

/** Where the hand on one side holds its lever, and the same place measured from the seat under Milo. */
const hand = (side: number) => new THREE.Vector3(side * DIGGER_HANDS[0], DIGGER_HANDS[1], DIGGER_HANDS[2]);
const handFromSeat = (side: number) => hand(side).sub(new THREE.Vector3(0, DIGGER_SEAT.y, DIGGER_SEAT.z));
const SEAT = new THREE.Vector3(0, DIGGER_SEAT.y, DIGGER_SEAT.z);

/** Milo sitting in the cab with a paw on each lever, measured from the seat under him. */
function miloSitting() {
  const grips = [handFromSeat(-1).toArray(), handFromSeat(1).toArray()] as const;
  return heldPose("sit", grips, { steer: 0, speed: 0, time: 0, cheer: 0 });
}

/** Every point of Milo sitting in the cab, his arms too if asked, where they are on the digger. */
function miloInCab({ arms = false } = {}): THREE.Vector3[] {
  return miloBody(miloSitting(), { arms }).flatMap(({ points }) => points.map((point) => point.clone().add(SEAT)));
}

const FOLDED: Bucket[] = ["empty", "full"];

const near = (a: ArmPose, b: ArmPose) => Math.abs(a.lift - b.lift) < 1e-9 && Math.abs(a.tip - b.tip) < 1e-9;

describe("the digger", () => {
  it("keeps the digger inside the kart's bump circle with its arm folded", () => {
    for (const bucket of FOLDED) {
      const { arm, bucket: scoop } = posed(armPose(bucket, 0));
      for (const [name, geometry] of [
        ["tracks", parts.tracks],
        ["body", parts.body],
        ["arm", arm],
        ["bucket", scoop],
      ] as const) {
        for (const corner of corners(geometry)) expect(Math.hypot(corner.x, corner.z), `${bucket} ${name}`).toBeLessThanOrEqual(KART.radius + 1e-3);
      }
    }
    // It stands on its tracks, and nothing of it is lower than they are.
    const lowest = (geometry: THREE.BufferGeometry) => Math.min(...corners(geometry).map((corner) => corner.y));
    expect(Math.abs(lowest(parts.tracks))).toBeLessThan(0.005);
    for (const geometry of [parts.body, ...Object.values(posed(armPose("empty", 0)))]) expect(lowest(geometry)).toBeGreaterThan(0.05);
  });

  it("paints the digger safety yellow, on dark tracks", () => {
    const whole = wholeDigger(armPose("empty", 0));
    // Seen from above, from either side, from in front and from behind, more of it is safety yellow than any other colour.
    const views: [THREE.Vector3, THREE.Vector3, (a: number, b: number) => THREE.Vector3][] = [
      [UP, DOWN, (a, b) => new THREE.Vector3(a, 5, b)],
      [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), (a, b) => new THREE.Vector3(5, 0.1 + (b + 1) * 1.2, a)],
      [new THREE.Vector3(-1, 0, 0), new THREE.Vector3(1, 0, 0), (a, b) => new THREE.Vector3(-5, 0.1 + (b + 1) * 1.2, a)],
      [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1), (a, b) => new THREE.Vector3(a, 0.1 + (b + 1) * 1.2, 5)],
      [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, 1), (a, b) => new THREE.Vector3(a, 0.1 + (b + 1) * 1.2, -5)],
    ];
    for (const [name, direction, from] of views) {
      const counts = new Map<string, number>();
      for (let a = -0.9; a <= 0.9; a += 0.05) {
        for (let b = -0.95; b <= 0.95; b += 0.05) {
          const hits = whole.map((geometry) => seen(geometry, from(a, b), direction)).filter((hit) => hit !== null);
          if (hits.length === 0) continue;
          const first = hits.reduce((x, y) => (x.point.distanceTo(from(a, b)) < y.point.distanceTo(from(a, b)) ? x : y));
          const key = first.color.getHexString();
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
      }
      const most = [...counts.entries()].reduce((x, y) => (y[1] > x[1] ? y : x));
      expect(`#${most[0]}`, `from ${name.toArray()}`).toBe(new THREE.Color(SITE.yellow).getHexString().replace(/^/, "#"));
    }
    // Its tracks are dark rubber: from either side, low down where they run along the ground, a child sees dark tracks under the yellow.
    for (const side of [-1, 1]) {
      for (let z = -0.5; z <= 0.5; z += 0.1) {
        const hit = seen(parts.tracks, new THREE.Vector3(side * 3, 0.02, z), new THREE.Vector3(-side, 0, 0))!;
        expect(lightness(hit.color), `${side} ${z.toFixed(1)}`).toBeLessThan(0.4);
      }
    }
    expect(DIGGER.body).toBe(SITE.yellow);
  });

  it("turns Milo with the house as it swings its arm round", () => {
    // The seat is in the house, behind the line the house turns about: as the house swings round on the tracks,
    // Milo goes round with it and looks the way the arm points, exactly where the house is drawn.
    const flat: Place = { x: 3, y: 1.2, z: -4, yaw: 0, pitch: 0, roll: 0 };
    const quarter = carryInDigger(flat, { steer: 0, speed: 0 }, newCarry(), Math.PI / 2);
    expect(quarter.x).toBeCloseTo(flat.x + DIGGER_SEAT.z, 9);
    expect(quarter.y).toBeCloseTo(flat.y + DIGGER_SEAT.y, 9);
    expect(quarter.z).toBeCloseTo(flat.z, 9);
    expect(quarter.yaw).toBeCloseTo(Math.PI / 2, 9);
    expect(quarter.pitch).toBeCloseTo(0, 9);
    expect(quarter.roll).toBeCloseTo(0, 9);

    // On tipped ground too: on the seat of the house as it is drawn (the tracks' place, then the house's turn), and
    // turned and tipped exactly as the house is.
    const tipped: Place = { x: -2, y: 1.6, z: 5, yaw: 0.7, pitch: 0.1, roll: -0.05 };
    for (const slew of [-2.4, -0.6, 0.9, 3]) {
      const out = carryInDigger(tipped, { steer: 0, speed: 0 }, newCarry(), slew);
      const tracks = new THREE.Matrix4().compose(new THREE.Vector3(tipped.x, tipped.y, tipped.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tipped.pitch, tipped.yaw, tipped.roll, "YXZ")), new THREE.Vector3(1, 1, 1));
      const house = tracks.clone().multiply(new THREE.Matrix4().makeRotationY(slew));
      const seat = new THREE.Vector3(0, DIGGER_SEAT.y, DIGGER_SEAT.z).applyMatrix4(house);
      expect(new THREE.Vector3(out.x, out.y, out.z).distanceTo(seat), `seat at ${slew}`).toBeLessThan(1e-9);
      const turned = new THREE.Quaternion().setFromEuler(new THREE.Euler(out.pitch, out.yaw, out.roll, "YXZ"));
      const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(turned);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(turned);
      expect(ahead.distanceTo(new THREE.Vector3(0, 0, 1).transformDirection(house)), `ahead at ${slew}`).toBeLessThan(1e-9);
      expect(up.distanceTo(new THREE.Vector3(0, 1, 0).transformDirection(house)), `up at ${slew}`).toBeLessThan(1e-9);
    }

    // With the house straight on its tracks, nothing changes.
    const straight = carryInDigger(tipped, { steer: 0, speed: 0 }, newCarry(), 0);
    const plain = carryInDigger(tipped, { steer: 0, speed: 0 }, newCarry());
    for (const key of ["x", "y", "z", "yaw", "pitch", "roll"] as const) expect(straight[key], key).toBe(plain[key]);
  });

  it("seats Milo in the cab with his hands on the levers", () => {
    // Carried in it wherever it is drawn: on the seat, sitting, his paws on the levers' knobs.
    const place: Place = { x: 3, y: 1.2, z: -4, yaw: 0.7, pitch: 0.1, roll: -0.05 };
    const out = carryInDigger(place, { steer: 0.4, speed: 2.5 }, newCarry());
    const seat = seatOn(place, [0, DIGGER_SEAT.y, DIGGER_SEAT.z]);
    for (const key of ["x", "y", "z", "yaw", "pitch", "roll"] as const) expect(out[key], key).toBeCloseTo(seat[key], 9);
    expect(out.pose).toBe("sit");
    expect(out.steer).toBe(0.4);
    expect(out.speed).toBe(2.5);
    out.grips.forEach((grip, i) => {
      const wanted = handFromSeat(i === 0 ? -1 : 1);
      expect(grip[0], `grip ${i}`).toBeCloseTo(wanted.x, 9);
      expect(grip[1], `grip ${i}`).toBeCloseTo(wanted.y, 9);
      expect(grip[2], `grip ${i}`).toBeCloseTo(wanted.z, 9);
    });

    // His paws reach the knobs, and each knob tops a lever that runs down to the floor of the cab in front of him.
    const bones = skeleton(miloSitting());
    for (const [i, side] of [
      [0, -1],
      [1, 1],
    ]) {
      expect(bones.paw(i).distanceTo(handFromSeat(side)), `paw ${i}`).toBeLessThan(0.035);
    }
    const knobs = paintedIn(parts.body, DIGGER.knob);
    const levers = paintedIn(parts.body, DIGGER.lever);
    for (const side of [-1, 1]) {
      const knob = knobs.filter((corner) => corner.x * side > 0);
      expect(knob.length, `knob ${side}`).toBeGreaterThan(8);
      const middle = knob.reduce((sum, corner) => sum.add(corner), new THREE.Vector3()).divideScalar(knob.length);
      expect(middle.distanceTo(hand(side)), `knob ${side}`).toBeLessThan(0.01);
      for (const corner of knob) expect(corner.distanceTo(hand(side)), `knob ${side}`).toBeLessThan(0.07);
      const lever = levers.filter((corner) => corner.x * side > 0);
      expect(lever.length, `lever ${side}`).toBeGreaterThan(8);
      expect(Math.min(...lever.map((corner) => corner.y)), `lever ${side}`).toBeLessThan(CAB.floor + 0.02);
      expect(Math.max(...lever.map((corner) => corner.distanceTo(hand(side)))), `lever ${side}`).toBeGreaterThan(0.25);
      for (const corner of lever) expect(corner.z, `lever ${side}`).toBeGreaterThan(DIGGER_HANDS[2] - 0.05);
    }

    // His feet rest on the floor of the cab (looking down at it from just over them, under the roof), and he sits
    // on the seat, with its back just behind him.
    for (const i of [0, 1]) {
      const sole = bones.sole(i).add(SEAT);
      const floor = seen(parts.body, sole.clone().setY(sole.y + 0.3), DOWN)!;
      expect(floor.point.y, `foot ${i}`).toBeLessThan(sole.y + 0.01);
      expect(floor.point.y, `foot ${i}`).toBeGreaterThan(sole.y - 0.04);
    }
    const under = seen(parts.body, new THREE.Vector3(0, DIGGER_SEAT.y + 0.5, DIGGER_SEAT.z), DOWN)!;
    expect(same(under.color, DIGGER.seat)).toBe(true);
    expect(Math.abs(under.point.y - DIGGER_SEAT.y)).toBeLessThan(0.006);
    const back = seen(parts.body, new THREE.Vector3(0, DIGGER_SEAT.y + 0.25, DIGGER_SEAT.z), new THREE.Vector3(0, 0, -1))!;
    expect(same(back.color, DIGGER.seat)).toBe(true);
    expect(back.point.z).toBeLessThan(DIGGER_SEAT.z - 0.35);
    expect(back.point.z).toBeGreaterThan(DIGGER_SEAT.z - 0.45);

    // The cab's roof is over him, clear of his ears, on posts either side of him: straight up from the seat, from
    // every point of both his ears, and from as far back as his back goes, the first thing there is its flat underside.
    const milo = miloInCab({ arms: true });
    for (const point of milo) expect(point.y).toBeLessThan(CAB.roof - 0.03);
    const ears = miloBody(miloSitting(), { arms: false })
      .filter(({ what }) => what === "ear")
      .flatMap(({ points }) => points.map((point) => point.clone().add(SEAT)));
    expect(ears.length).toBeGreaterThan(20);
    const backmost = Math.min(...milo.map((point) => point.z));
    for (const from of [new THREE.Vector3(0, DIGGER_SEAT.y + 0.5, DIGGER_SEAT.z), new THREE.Vector3(0, CAB.roof - 0.4, backmost), ...ears]) {
      const over = seen(parts.body, from, UP);
      expect(over && Math.abs(over.point.y - CAB.roof), `roof over ${from.toArray().map((n) => n.toFixed(2))}`).toBeLessThan(0.006);
    }
    for (const side of [-1, 1]) {
      for (const z of [CAB.posts.back, CAB.posts.front]) {
        const post = seen(parts.body, new THREE.Vector3(side * 3, 1.6, z), new THREE.Vector3(-side, 0, 0))!;
        expect(Math.abs(post.point.x - side * (CAB.posts.x + CAB.posts.radius)), `post ${side} ${z}`).toBeLessThan(0.01);
      }
    }
    for (const point of milo) expect(Math.abs(point.x)).toBeLessThan(CAB.posts.x - CAB.posts.radius - 0.02);
    for (const point of milo) expect(point.z).toBeGreaterThan(back.point.z + 0.005);

    // Nothing of him (but the arms that reach the knobs) is at or in front of the levers, nor in the arm or the bucket folded up in front of him.
    const body = miloInCab();
    const inFront = [...levers.filter((corner) => corner.distanceTo(hand(corner.x > 0 ? 1 : -1)) > 0.05)];
    for (const bucket of FOLDED) {
      const { arm, bucket: scoop } = posed(armPose(bucket, 0));
      inFront.push(...corners(arm), ...corners(scoop));
    }
    for (const corner of inFront) {
      const there = body.filter((point) => Math.abs(point.x - corner.x) < 0.05 && Math.abs(point.y - corner.y) < 0.05);
      for (const point of there) expect(point.z, `${corner.toArray().map((n) => n.toFixed(2))}`).toBeLessThan(corner.z - 0.03);
    }
  });

  it("lifts the arm to scoop and tips the bucket over the truck, and folds it again", () => {
    const empty = armPose("empty", 0);
    const full = armPose("full", 0);
    // A scoop starts from the empty bucket folded up and ends with it full and folded up; a tip goes the other way.
    expect(near(armPose("scooping", DIGGING.scoopTime), empty)).toBe(true);
    expect(near(armPose("scooping", 0), full)).toBe(true);
    expect(near(armPose("tipping", DIGGING.tipTime), full)).toBe(true);
    expect(near(armPose("tipping", 0), empty)).toBe(true);
    // Longer still to go than a whole move holds the start; less than nothing holds the end.
    expect(near(armPose("scooping", DIGGING.scoopTime + 3), empty)).toBe(true);
    expect(near(armPose("scooping", -1), full)).toBe(true);
    expect(near(armPose("tipping", DIGGING.tipTime + 3), full)).toBe(true);
    expect(near(armPose("tipping", -1), empty)).toBe(true);
    // How long the bucket has still to move does not matter while it stands still.
    expect(near(armPose("empty", 0.5), empty)).toBe(true);
    expect(near(armPose("full", 0.5), full)).toBe(true);

    // Folded up full, its mouth is to the sky with the sand in it; folded up empty, it is turned over.
    const lookIn = (geometry: THREE.BufferGeometry, direction: THREE.Vector3) => {
      const box = new THREE.Box3().setFromPoints(corners(geometry));
      const middle = box.getCenter(new THREE.Vector3());
      return seen(geometry, middle.clone().addScaledVector(direction, -4), direction);
    };
    expect(same(lookIn(posed(full).bucket, DOWN)!.color, DIGGER.inside)).toBe(true);
    expect(same(lookIn(posed(empty).bucket, DOWN)!.color, DIGGER.inside)).toBe(false);

    for (const [moving, time] of [
      ["scooping", DIGGING.scoopTime],
      ["tipping", DIGGING.tipTime],
    ] as const) {
      // Smoothly, never jumping: in each 4 ms the arm and the bucket turn a tenth of a radian at most.
      let before = armPose(moving, time);
      for (let left = time; left >= -0.01; left -= 0.004) {
        const now = armPose(moving, left);
        expect(Math.abs(now.lift - before.lift), `${moving} ${left.toFixed(3)}`).toBeLessThan(0.1);
        expect(Math.abs(now.tip - before.tip), `${moving} ${left.toFixed(3)}`).toBeLessThan(0.1);
        before = now;
      }
    }

    // The scoop: down into the sand straight ahead, out beyond the bump circle as far as the arm's reach at the pile.
    let deepest: THREE.Vector3[] = [];
    for (let left = DIGGING.scoopTime; left >= 0; left -= 0.01) {
      const scoop = corners(posed(armPose("scooping", left)).bucket);
      if (deepest.length === 0 || Math.min(...scoop.map((c) => c.y)) < Math.min(...deepest.map((c) => c.y))) deepest = scoop;
    }
    expect(Math.min(...deepest.map((corner) => corner.y))).toBeLessThan(0.02);
    expect(Math.min(...deepest.map((corner) => corner.y))).toBeGreaterThan(-0.1);
    for (const corner of deepest) {
      expect(corner.z).toBeGreaterThan(KART.radius + 0.7);
      expect(Math.abs(corner.x)).toBeLessThan(SCOOP.half + SCOOP.side);
    }
    // At the pile the digger's middle can be as far as `reach` from the pile's middle: the bucket reaches its foot.
    expect(Math.max(...deepest.map((corner) => corner.z))).toBeGreaterThan(TOWN_DIG.pile.reach - SAND_PILE.radius);

    // The tip: up over the truck, where it turns its mouth down and the sand falls out, every bit of it out beyond
    // the bump circle held high enough for a truck to stand under it; then folded up again, empty.
    let poured = false;
    for (let left = DIGGING.tipTime; left >= 0; left -= 0.01) {
      const tipped = posed(armPose("tipping", left)).bucket;
      for (const corner of corners(tipped)) if (Math.hypot(corner.x, corner.z) > KART.radius) expect(corner.y, `${left.toFixed(2)}`).toBeGreaterThan(DIGGER_TIP.clear);
      const below = lookIn(tipped, UP);
      if (below && same(below.color, DIGGER.inside) && Math.min(...corners(tipped).map((c) => c.z)) > KART.radius + 0.4) poured = true;
    }
    expect(poured).toBe(true);
    expect(DIGGER_TIP.clear).toBeGreaterThan(1.1);
    // The arm swings out from its pivot at the front of the deck, as long as the arm's numbers say.
    const { arm } = posed({ lift: Math.PI / 2, tip: 0 });
    expect(Math.max(...corners(arm).map((corner) => corner.z))).toBeGreaterThan(ARM.pivot.z + ARM.length - 0.02);
  });

  it("frames the digger from behind and above, never inside a house", () => {
    expect(DIGGER_SHOT.back).toBeGreaterThan(CHASE_SHOT.back);
    expect(DIGGER_SHOT.up).toBeGreaterThan(CHASE_SHOT.up);
    // On open ground: straight behind it and up above it, looking ahead of it.
    const open: ShotWorld = { ground: () => 2, obstacles: [] };
    for (const heading of [0, 1, 2.5, -2]) {
      const shot = diggerShot({ x: 4, y: 2, z: -3 }, heading, open, newShot());
      expect(shot.x).toBeCloseTo(4 - Math.sin(heading) * DIGGER_SHOT.back, 9);
      expect(shot.z).toBeCloseTo(-3 - Math.cos(heading) * DIGGER_SHOT.back, 9);
      expect(shot.y).toBeCloseTo(2 + DIGGER_SHOT.up, 9);
      expect(shot.lookX).toBeCloseTo(4 + Math.sin(heading) * DIGGER_SHOT.ahead, 9);
      expect(shot.lookZ).toBeCloseTo(-3 + Math.cos(heading) * DIGGER_SHOT.ahead, 9);
      expect(shot.lookY).toBeCloseTo(2 + DIGGER_SHOT.lookUp, 9);
    }
    // From there a child sees Milo in his seat: the way to the top of his head passes under the back of the cab's
    // roof. (The tips of his ears, nearly up to the roof, are behind it from any camera up over the roof.)
    const head = miloBody(miloSitting(), { arms: false })
      .filter(({ what }) => what === "head")
      .flatMap(({ points }) => points.map((point) => point.clone().add(SEAT)))
      .reduce((top, point) => (point.y > top.y ? point : top));
    const eye = new THREE.Vector3(0, DIGGER_SHOT.up, -DIGGER_SHOT.back);
    const atBack = eye.clone().lerp(head, (CAB.posts.back - CAB.posts.radius - eye.z) / (head.z - eye.z));
    expect(atBack.y).toBeLessThan(CAB.roof - 0.05);
    // And it looks at him up in the cab, not down at the tracks: higher than at a kart, between his lap and the top of his head.
    expect(DIGGER_SHOT.lookUp).toBeGreaterThan(CHASE_SHOT.lookUp);
    expect(DIGGER_SHOT.lookUp).toBeGreaterThan(DIGGER_SEAT.y + 0.3);
    expect(DIGGER_SHOT.lookUp).toBeLessThan(head.y);

    // All over the town, wherever the digger can stand and whichever way it faces, the camera is never inside a house.
    const inside: string[] = [];
    let shots = 0;
    const out = newShot();
    const { half, scaffold } = HOUSE_SIZE;
    for (let x = -84; x <= 84; x += 1.5) {
      for (let z = -84; z <= 84; z += 1.5) {
        if (Math.hypot(x, z) > 84 || TOWN_ROADS.ground(x, z) < TOWN_ROADS.deepWater) continue;
        if (TOWN_ROADS.obstacles.some((round) => Math.hypot(x - round.x, z - round.z) < round.reach + KART.radius)) continue;
        for (let k = 0; k < 8; k++) {
          const heading = (k * Math.PI) / 4;
          diggerShot({ x, y: TOWN_ROADS.support(x, z), z }, heading, TOWN_ROADS, out);
          shots++;
          for (const house of HOUSES) {
            const dx = out.x - house.x;
            const dz = out.z - house.z;
            // Measured in the house's own frame: across it (its scaffolding on +x) and out from its front.
            const across = dx * Math.cos(house.yaw) - dz * Math.sin(house.yaw);
            const outward = dx * Math.sin(house.yaw) + dz * Math.cos(house.yaw);
            const within = across > -half - 0.3 && across < scaffold.outer + 0.3 && Math.abs(outward) < half + 0.3 && out.y < house.y + scaffold.top + 0.3;
            if (within) inside.push(`${house.id} from (${x}, ${z}) facing ${k}`);
          }
        }
      }
    }
    expect(inside).toEqual([]);
    expect(shots).toBeGreaterThan(20000);
  });

  it("keeps the camera out of the shed, the hut and the lodge too, starting behind the digger in its bay", () => {
    const top = (geometry: THREE.BufferGeometry) => Math.max(...corners(geometry).map((corner) => corner.y));
    const buildings = [
      { name: "shed", ...DIGGER_SHED, height: top(buildShed()) },
      { name: "hut", x: HUT.x, z: HUT.z, y: TOWN_ROADS.ground(HUT.x, HUT.z), radius: HUT.radius, height: top(buildCabin()) },
      { name: "lodge", ...LODGE, height: top(buildLodge()) },
    ];
    const inside: string[] = [];
    const out = newShot();
    for (const building of buildings) {
      for (let x = building.x - 14; x <= building.x + 14; x += 0.5) {
        for (let z = building.z - 14; z <= building.z + 14; z += 0.5) {
          if (TOWN_ROADS.ground(x, z) < TOWN_ROADS.deepWater) continue;
          if (TOWN_ROADS.obstacles.some((round) => Math.hypot(x - round.x, z - round.z) < round.reach + KART.radius)) continue;
          for (let k = 0; k < 16; k++) {
            diggerShot({ x, y: TOWN_ROADS.support(x, z), z }, (k * Math.PI) / 8, TOWN_ROADS, out);
            if (Math.hypot(out.x - building.x, out.z - building.z) < building.radius && out.y < building.y + building.height + 0.3) inside.push(`${building.name} from (${x}, ${z}) facing ${k}`);
          }
        }
      }
    }
    expect(inside).toEqual([]);
    // Hopping in at the bay: the camera starts its full way behind the digger, between it and Milo's hut, well clear of the hut and of the shed.
    const bay = { x: DIGGER_HOME.x, y: TOWN_ROADS.support(DIGGER_HOME.x, DIGGER_HOME.z), z: DIGGER_HOME.z };
    const shot = diggerShot(bay, DIGGER_HOME.yaw, TOWN_ROADS, newShot());
    for (const building of [HOME, DIGGER_SHED]) expect(Math.hypot(shot.x - building.x, shot.z - building.z)).toBeGreaterThan(building.radius + 1.5);
    expect(Math.hypot(shot.x - bay.x, shot.z - bay.z)).toBeCloseTo(DIGGER_SHOT.back, 1);
    expect(shot.z).toBeGreaterThan(bay.z);
  }, 60_000);

  it("lays a soft shadow under it when the sun casts none: dark under its tracks, fading to nothing just past its house", () => {
    const flat = { support: () => 2 };
    // On the ground under the digger's middle, just over it, and turned the way the digger faces.
    for (const yaw of [0, 0.7, -2.4, Math.PI]) {
      const shadow = diggerShadow({ x: 3, y: 2, z: -4, yaw, pitch: 0, roll: 0 }, flat, new THREE.Matrix4());
      const middle = new THREE.Vector3().applyMatrix4(shadow);
      expect(middle.x).toBeCloseTo(3, 9);
      expect(middle.z).toBeCloseTo(-4, 9);
      expect(middle.y).toBeCloseTo(2 + BLOB_SHADOW_LIFT, 9);
      const ahead = new THREE.Vector3(0, 0, 1).applyMatrix4(shadow).sub(middle).normalize();
      expect(ahead.x).toBeCloseTo(Math.sin(yaw), 9);
      expect(ahead.z).toBeCloseTo(Math.cos(yaw), 9);
    }
    // How dark it is on the ground round a digger standing at the origin facing +z.
    const inverse = diggerShadow({ x: 0, y: 2, z: 0, yaw: 0, pitch: 0, roll: 0 }, flat, new THREE.Matrix4()).invert();
    const shadeAt = (x: number, z: number) => {
      const p = new THREE.Vector3(x, 2 + BLOB_SHADOW_LIFT, z).applyMatrix4(inverse);
      return Math.abs(p.x) > 1 || Math.abs(p.z) > 1 ? 0 : diggerShade(p.x, p.z);
    };
    const tracks = new THREE.Box3().setFromPoints(corners(parts.tracks));
    for (let i = 0; i <= 10; i++) {
      for (let j = 0; j <= 10; j++) expect(shadeAt(lerp(tracks.min.x, tracks.max.x, i / 10), lerp(tracks.min.z, tracks.max.z, j / 10))).toBe(1);
    }
    const house = Math.max(...corners(parts.body).map((corner) => Math.hypot(corner.x, corner.z)));
    for (let k = 0; k < 16; k++) {
      const dx = Math.sin((k * Math.PI) / 8);
      const dz = Math.cos((k * Math.PI) / 8);
      // Where a line out from the middle leaves the tracks' footprint.
      const edge = Math.min(tracks.max.x / Math.max(Math.abs(dx), 1e-9), tracks.max.z / Math.max(Math.abs(dz), 1e-9));
      expect(shadeAt(dx * (edge + 0.08), dz * (edge + 0.08)), `just past the tracks, way ${k}`).toBeGreaterThan(0.4);
      // Fading steadily and softly from there, with no hard edge anywhere, to nothing a little way past the house.
      let last = 1;
      for (let out = edge; out <= house + 0.45; out += 0.02) {
        const shade = shadeAt(dx * out, dz * out);
        expect(shade).toBeLessThanOrEqual(last + 1e-12);
        expect(last - shade, `${out.toFixed(2)} m out, way ${k}`).toBeLessThan(0.2);
        last = shade;
      }
      expect(shadeAt(dx * (house + 0.45), dz * (house + 0.45)), `well past the house, way ${k}`).toBe(0);
    }
    // Clear all round the edges of the square it is drawn on, so that the square never shows.
    for (let i = 0; i <= 40; i++) {
      const t = -1 + i / 20;
      for (const [u, v] of [
        [1, t],
        [-1, t],
        [t, 1],
        [t, -1],
      ]) expect(diggerShade(u, v)).toBe(0);
    }
  });

  it("draws the digger in under 3,200 triangles", () => {
    const total = Object.values(parts).reduce((sum, geometry) => sum + triangles(geometry), 0);
    expect(total).toBeLessThan(3200);
  });
});

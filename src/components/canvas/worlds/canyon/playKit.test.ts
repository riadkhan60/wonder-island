import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CANYON_GATES, CANYON_JUMP, CANYON_ROADS } from "@/game/logic/canyonDriving";
import { IDLE, KART, parkedKart, stepKart, type Kart, type KartInput } from "@/game/logic/kart";
import { GATES } from "@/game/logic/sumGates";
import { GATE_OFFSETS, GATE_ROWS, roadSpot } from "@/game/world/canyon/circuit";
import { MAILBOXES } from "@/game/world/canyon/layout";
import { jumpLineX } from "@/game/world/canyon/sites";
import { bounds, corners, paintedIn, triangles, UP } from "@/test/models";
import { dampShot, newShot } from "../peaks/shots";
import { chaseShot, followHeading, kartPlace } from "./drive";
import { buildKart, KART_SEAT, KART_WHEELS } from "./karts";
import { ROAD } from "./palette";
import { buildBayFloorNumber, buildBayNumber, buildGateBoard, buildGatePost, buildPadBoard, buildSkittle, gateMiddle, gateRowPlace, GATE_POSTS, PARCEL, SKITTLE, SKITTLE_OUTLINE } from "./pieces";
import {
  besideMailbox,
  boardKit,
  CAMERA_REACH,
  intoRow,
  kartMotion,
  lineMarkSpot,
  newPostSwing,
  PARCEL_HOP,
  parcelHop,
  pieceLook,
  popScale,
  POST_SWING,
  postClearing,
  postTurn,
  SKITTLE_REST,
  skittleLift,
  skittleMatrix,
  skittlePose,
  swingPost,
  TOPPLE,
  type NearThing,
  type PostSwing,
} from "./playKit";
import { buildJumpStrip, JUMP_PAINT } from "./roads";

const DT = 1 / 60;
const ONE = new THREE.Vector3(1, 1, 1);
const ACROSS = new THREE.Vector3(1, 0, 0);

// ---------------------------------------------------------------------------
// Looks and boards
// ---------------------------------------------------------------------------

describe("the looks of the pieces in play", () => {
  it("lights up the pad a game shows as the one to land on, and keeps every other look as it is", () => {
    expect(pieceLook("target")).toBe("glow");
    expect(pieceLook("glow")).toBe("glow");
    expect(pieceLook("tried")).toBe("tried");
    expect(pieceLook("plain")).toBe("plain");
  });
});

describe("the kit of number boards", () => {
  it("builds each board once for each number and look, and hands the same one back after that", () => {
    const kit = boardKit();
    expect(kit.gate("7", "plain")).toBe(kit.gate("7", "plain"));
    expect(kit.gate("7", "glow")).not.toBe(kit.gate("7", "plain"));
    expect(kit.gate("8", "plain")).not.toBe(kit.gate("7", "plain"));
    expect(kit.bay("3", "tried")).toBe(kit.bay("3", "tried"));
    expect(kit.bay("3", "plain")).not.toBe(kit.bay("3", "tried"));
    expect(kit.pad("20", 1, "glow")).toBe(kit.pad("20", 1, "glow"));
    expect(kit.floor("3", "tried")).toBe(kit.floor("3", "tried"));
    expect(kit.floor("3", "plain")).not.toBe(kit.floor("3", "tried"));
    // The number on a bay's floor is a piece of its own, not the one on its sign.
    expect(kit.floor("3", "tried")).not.toBe(kit.bay("3", "tried"));
    kit.dispose();
  });

  it("builds just the boards the pieces are modelled as, the same size and shape, standing or lying as they do", () => {
    const kit = boardKit();
    // A sign and a patch on the floor can share a count of triangles, so the room each one takes tells them apart.
    const same = (built: THREE.BufferGeometry, modelled: THREE.BufferGeometry) => {
      expect(triangles(built)).toBe(triangles(modelled));
      expect(bounds(corners(built)).equals(bounds(corners(modelled)))).toBe(true);
    };
    same(kit.gate("12", "glow"), buildGateBoard("12", "glow"));
    same(kit.bay("4", "tried"), buildBayNumber("4", "tried"));
    same(kit.pad("30", 2, "plain"), buildPadBoard("30", 2, "plain"));
    same(kit.floor("41", "glow"), buildBayFloorNumber("41", "glow"));
    kit.dispose();
  });

  it("keeps each pad's board in its own pad's colour, even where two pads carry the same number", () => {
    const kit = boardKit();
    const first = kit.pad("6", 1, "plain");
    const second = kit.pad("6", 2, "plain");
    expect(first).not.toBe(second);
    expect(paintedIn(first, ROAD.pads[1]).length).toBeGreaterThan(0);
    expect(paintedIn(first, ROAD.pads[2]).length).toBe(0);
    expect(paintedIn(second, ROAD.pads[2]).length).toBeGreaterThan(0);
    kit.dispose();
  });

  it("lets go of every board it built once it is done with, and builds afresh after that", () => {
    const kit = boardKit();
    const built = [kit.gate("5", "plain"), kit.bay("2", "glow"), kit.pad("10", 0, "plain"), kit.floor("2", "glow")];
    const gone = new Set<THREE.BufferGeometry>();
    for (const geometry of built) geometry.addEventListener("dispose", () => gone.add(geometry));
    kit.dispose();
    expect(gone.size).toBe(built.length);
    expect(kit.gate("5", "plain")).not.toBe(built[0]);
    kit.dispose();
  });
});

// ---------------------------------------------------------------------------
// A row of gates, and the soft posts between its gates
// ---------------------------------------------------------------------------

describe("a row of gates as it sees what is near it", () => {
  it("puts the middle of each gate where its board hangs across the row, up from the road, and the way the karts drive along +z", () => {
    for (let row = 0; row < GATE_ROWS.length; row++) {
      const place = gateRowPlace(row);
      GATE_OFFSETS.forEach((offset, gate) => {
        const spot = roadSpot(GATE_ROWS[row], offset);
        const seen = intoRow(place, { x: spot.x, y: place.y + 1.2, z: spot.z }, 0.5);
        expect(seen.x).toBeCloseTo(gateMiddle(gate), 6);
        expect(seen.y).toBeCloseTo(1.2, 9);
        expect(seen.z).toBeCloseTo(0, 6);
        expect(seen.reach).toBe(0.5);
      });
      const ahead = intoRow(place, { x: place.x + 3 * Math.sin(place.yaw), y: place.y, z: place.z + 3 * Math.cos(place.yaw) }, 0);
      expect(ahead.x).toBeCloseTo(0, 9);
      expect(ahead.z).toBeCloseTo(3, 9);
      expect(ahead.vx).toBeCloseTo(0, 12);
      expect(ahead.vz).toBeCloseTo(0, 12);
      // Something moving is seen moving the same way in the row's frame: along the row the way karts drive, and across it.
      const along = intoRow(place, place, 0, { x: 5 * Math.sin(place.yaw), z: 5 * Math.cos(place.yaw) });
      expect(along.vx).toBeCloseTo(0, 9);
      expect(along.vz).toBeCloseTo(5, 9);
      const across = intoRow(place, place, 0, { x: 2 * Math.cos(place.yaw), z: -2 * Math.sin(place.yaw) });
      expect(across.vx).toBeCloseTo(2, 9);
      expect(across.vz).toBeCloseTo(0, 9);
    }
  });

  it("moves a kart the way it points as it drives, and the other way as it backs up", () => {
    for (const yaw of [0, 0.7, -2.2, Math.PI]) {
      const forward = kartMotion({ yaw, speed: 12 });
      expect(forward.x).toBeCloseTo(12 * Math.sin(yaw), 9);
      expect(forward.z).toBeCloseTo(12 * Math.cos(yaw), 9);
      const backing = kartMotion({ yaw, speed: -4 });
      expect(backing.x).toBeCloseTo(-4 * Math.sin(yaw), 9);
      expect(backing.z).toBeCloseTo(-4 * Math.cos(yaw), 9);
    }
    const out = { x: 9, z: 9 };
    expect(kartMotion({ yaw: 0, speed: 0 }, out)).toBe(out);
    expect(out).toEqual({ x: 0, z: 0 });
  });
});

/** From a post's hinge to the middle of its round foot. */
const DROP = GATE_POSTS.top - GATE_POSTS.foot - GATE_POSTS.radius;

/** The line down the middle of a post as it is drawn, swung by its swing, from its hinge to the middle of its foot: in its row's frame, or the world's. */
function postAxis(postX: number, swing: PostSwing, row?: THREE.Matrix4): [THREE.Vector3, THREE.Vector3] {
  const hinge = new THREE.Vector3(postX, GATE_POSTS.top, 0);
  const foot = new THREE.Vector3(0, -DROP, 0).applyAxisAngle(ACROSS, postTurn(swing)).add(hinge);
  return row ? [hinge.applyMatrix4(row), foot.applyMatrix4(row)] : [hinge, foot];
}

/** How far a point is from the line between two others. */
function toSegment(point: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3): number {
  const along = to.clone().sub(from);
  const share = THREE.MathUtils.clamp(point.clone().sub(from).dot(along) / along.lengthSq(), 0, 1);
  return point.distanceTo(from.clone().addScaledVector(along, share));
}

const thing = (x: number, z: number, reach: number = KART.radius, y = 0, vx = 0, vz = 0): NearThing => ({ x, y, z, reach, vx, vz });
const swung = (angle: number, spin = 0): PostSwing => ({ angle, spin });

describe("the soft posts between the gates", () => {
  const POST = GATE_POSTS.at[1];

  it("is drawn as a round of its own radius about a line from its hinge down to its foot", () => {
    const axisTop = new THREE.Vector3(0, 0, 0);
    const axisFoot = new THREE.Vector3(0, -DROP, 0);
    const points = corners(buildGatePost());
    for (const point of points) expect(toSegment(point, axisTop, axisFoot)).toBeLessThanOrEqual(GATE_POSTS.radius + 1e-6);
    expect(Math.min(...points.map((p) => p.y))).toBeCloseTo(GATE_POSTS.foot - GATE_POSTS.top, 3);
    expect(Math.max(...points.map((p) => p.y))).toBeCloseTo(0, 6);
  });

  it("hangs straight down and still while nothing is near it", () => {
    const swing = newPostSwing();
    expect(swing).toEqual({ angle: 0, spin: 0 });
    for (let frame = 0; frame < 120; frame++) swingPost(swing, postClearing(POST, [], swing), DT);
    expect(swing).toEqual({ angle: 0, spin: 0 });
    const [hinge, foot] = postAxis(POST, swing);
    expect(foot.x).toBeCloseTo(hinge.x, 9);
    expect(foot.z).toBeCloseTo(0, 9);
  });

  it("swings its foot up away from a kart coming up to it, from either way, and holds it up while the kart passes under", () => {
    for (const from of [-1, 1]) {
      const swing = newPostSwing();
      expect(postClearing(POST, [thing(POST, from * 4.2)], swing)).toBe(-from);
      // The kart drives on through until it is three metres past it on the other side.
      for (let z = from * 4.2; z * from > -3; z -= from * 12.75 * DT) swingPost(swing, postClearing(POST, [thing(POST, z)], swing), DT);
      expect(Math.abs(swing.angle)).toBeCloseTo(POST_SWING.up, 9);
      const [hinge, foot] = postAxis(POST, swing);
      expect(Math.sign(foot.z)).toBe(-from);
      expect(foot.y - GATE_POSTS.radius).toBeGreaterThan(hinge.y - 1.2);
    }
  });

  it("swings up as soon as something it is in the way of comes near, before it gets there", () => {
    const swing = newPostSwing();
    expect(postClearing(POST, [thing(POST, -(POST_SWING.see + KART.radius) + 0.05)], swing)).toBe(1);
    expect(postClearing(POST, [thing(POST, -(POST_SWING.see + KART.radius) - 0.05)], swing)).toBe(0);
    // Flat out in Sum Gates, a kart that sets a post swinging reaches it no sooner than the post is all the way up.
    const reaching = (POST_SWING.see - GATE_POSTS.radius) / (KART.top * GATES.gear);
    expect(POST_SWING.up / POST_SWING.rate).toBeLessThan(reaching);
  });

  it("pays no heed to a kart passing clear of it to the side, nor to anything above its hinge", () => {
    const swing = newPostSwing();
    expect(postClearing(POST, [thing(POST + KART.radius + POST_SWING.side + 0.01, -2)], swing)).toBe(0);
    expect(postClearing(POST, [thing(POST - KART.radius - POST_SWING.side - 0.01, -2)], swing)).toBe(0);
    expect(postClearing(POST, [thing(POST + KART.radius + POST_SWING.side - 0.01, -2)], swing)).toBe(1);
    // Anything whose side would pass within a little of the post's padded round, it swings up for.
    expect(postClearing(POST, [thing(POST + 0.5 + GATE_POSTS.radius + 0.1, -2, 0.5)], swing)).toBe(1);
    expect(postClearing(POST, [thing(POST - 0.5 - GATE_POSTS.radius - 0.1, -2, 0.5)], swing)).toBe(1);
    expect(postClearing(POST, [thing(POST, -2, CAMERA_REACH, GATE_POSTS.top + CAMERA_REACH + 0.01)], swing)).toBe(0);
    expect(postClearing(POST, [thing(POST, -2, CAMERA_REACH, GATE_POSTS.top + CAMERA_REACH - 0.01)], swing)).toBe(1);
  });

  it("keeps swinging up the way it leans while something is under it, and stays up the way it swung until nothing is near", () => {
    expect(postClearing(POST, [thing(POST, -0.2)], swung(0.4))).toBe(1);
    expect(postClearing(POST, [thing(POST, 0.2)], swung(-0.4))).toBe(-1);
    // Even once the middle of what is under it has gone past its own, so that it never swings back down onto it.
    expect(postClearing(POST, [thing(POST, 0.2)], swung(0.4))).toBe(1);
    expect(postClearing(POST, [thing(POST, -0.2)], swung(-0.4))).toBe(-1);
    // All the way up, it stays so while what it let pass goes on its way past its foot, and while the camera behind comes up under it.
    expect(postClearing(POST, [thing(POST, 2.5)], swung(POST_SWING.up))).toBe(1);
    expect(postClearing(POST, [thing(POST, 2.5), thing(POST, -3, CAMERA_REACH, 2.3)], swung(POST_SWING.up))).toBe(1);
    expect(postClearing(POST, [thing(POST, -2.5)], swung(-POST_SWING.up))).toBe(-1);
  });

  it("hanging straight with something already under it, as when a kart is set down there, swings up away from that thing's middle", () => {
    expect(postClearing(POST, [thing(POST, 0.3)], newPostSwing())).toBe(-1);
    expect(postClearing(POST, [thing(POST, -0.3)], newPostSwing())).toBe(1);
    // With something coming from each side, away from the nearer.
    expect(postClearing(POST, [thing(POST, -3.5), thing(POST, 2)], newPostSwing())).toBe(-1);
    expect(postClearing(POST, [thing(POST, 3.5), thing(POST, -2)], newPostSwing())).toBe(1);
  });

  it("swings up in time for something coming at it slantwise, before it is in its way, but not for a kart going straight through the next gate", () => {
    const speed = KART.top * GATES.gear;
    const slant = speed / Math.SQRT2;
    // Three metres before the row and three across from the post, heading for it at full speed.
    expect(postClearing(POST, [thing(POST + 3, -3, KART.radius, 0, -slant, slant)], newPostSwing())).toBe(1);
    expect(postClearing(POST, [thing(POST - 3, 3, KART.radius, 0, slant, -slant)], newPostSwing())).toBe(-1);
    // Standing there, or heading away from it, it is not coming.
    expect(postClearing(POST, [thing(POST + 3, -3)], newPostSwing())).toBe(0);
    expect(postClearing(POST, [thing(POST + 3, -3, KART.radius, 0, slant, slant)], newPostSwing())).toBe(0);
    // Straight through the middle of the next gate at full speed, it never comes near.
    for (const gate of [POST - 1.6, POST + 1.6]) expect(postClearing(POST, [thing(gate, -2, KART.radius, 0, 0, speed)], newPostSwing())).toBe(0);
    // It looks ahead along the row as it does across it: something coming fast straight at it is seen a moment before it is near.
    const beyond = -(POST_SWING.see + KART.radius + 2);
    expect(postClearing(POST, [thing(POST, beyond, KART.radius, 0, 0, 12)], newPostSwing())).toBe(1);
    expect(postClearing(POST, [thing(POST, beyond)], newPostSwing())).toBe(0);
    // It looks ahead long enough to be all the way up before what it saw coming is in its way.
    expect(POST_SWING.ahead).toBeGreaterThan(POST_SWING.up / POST_SWING.rate);
  });

  it("turns back from swinging towards a kart coming up to it, and swings up away from it instead", () => {
    expect(postClearing(POST, [thing(POST, -4)], swung(-0.5, -1))).toBe(1);
    expect(postClearing(POST, [thing(POST, 4)], swung(0.6, 1))).toBe(-1);
  });

  it("swings up no further than its full lift, and once let go swings back past straight down and comes to hang still within a few seconds", () => {
    const swing = newPostSwing();
    let highest = 0;
    for (let frame = 0; frame < 60; frame++) highest = Math.max(highest, swingPost(swing, 1, DT).angle);
    expect(swing.angle).toBe(POST_SWING.up);
    expect(highest).toBe(POST_SWING.up);
    let lowest = 0;
    for (let frame = 0; frame < 9 / DT; frame++) {
      swingPost(swing, 0, DT);
      lowest = Math.min(lowest, swing.angle);
      expect(Math.abs(swing.angle)).toBeLessThanOrEqual(POST_SWING.up);
    }
    expect(lowest).toBeLessThan(-0.05);
    expect(Math.abs(swing.angle)).toBeLessThan(0.01);
    expect(Math.abs(swing.spin)).toBeLessThan(0.02);
    // Let go while swinging up, it swings on up a little way, as a real post would, before it falls back.
    const pushed = newPostSwing();
    for (let frame = 0; frame < 5; frame++) swingPost(pushed, 1, DT);
    expect(pushed.spin).toBeCloseTo(POST_SWING.rate, 9);
    const letGo = pushed.angle;
    expect(swingPost(pushed, 0, DT).angle).toBeGreaterThan(letGo);
    // Let go while still rising fast, it swings on no higher than its full lift.
    const rising = swung(1.2, POST_SWING.rate);
    for (let frame = 0; frame < 60; frame++) expect(Math.abs(swingPost(rising, 0, DT).angle)).toBeLessThanOrEqual(POST_SWING.up);
  });

  it("swings clear of the kart, Milo, the kart's whip and the chase camera as a kart drives or backs straight through a row from a standstill, and hangs still again after", () => {
    const ways = [
      { name: "driving along the road", way: 0, backing: false, run: 16 },
      { name: "driving the wrong way", way: Math.PI, backing: false, run: 16 },
      { name: "backing up along the road", way: 0, backing: true, run: 9 },
      { name: "backing up the wrong way", way: Math.PI, backing: true, run: 9 },
    ];
    expect(KART_BOX.max.y).toBeGreaterThanOrEqual(2);
    expect(Math.max(-KART_BOX.min.x, KART_BOX.max.x, -KART_BOX.min.z, KART_BOX.max.z)).toBeLessThan(KART.radius + 0.05);
    const problems: string[] = [];
    for (let row = 0; row < GATE_ROWS.length; row++) {
      for (const postX of GATE_POSTS.at) {
        for (const off of [-0.45, 0, 0.45]) {
          for (const { name, ...way } of ways) driveThroughRow({ label: `row ${row}, post at ${postX}, kart ${off} from it, ${name}`, row, lineX: postX + off, ...way, speed: 0, settle: true }, problems);
        }
      }
    }
    expect(problems).toEqual([]);
  }, 180_000);

  it("swings clear of the kart, Milo, the kart's whip and the chase camera as a kart crosses a row slantwise at full speed, driving or backing, either way along the road", () => {
    const problems: string[] = [];
    for (let row = 0; row < GATE_ROWS.length; row++) {
      for (const postX of GATE_POSTS.at) {
        for (const off of [-0.9, 0, 0.9]) {
          for (const slant of [-0.8, -0.45, 0.45, 0.8]) {
            for (const along of [0, Math.PI]) {
              for (const backing of [false, true]) {
                const label = `row ${row}, post at ${postX}, crossing ${off} from it at ${slant} ${along ? "the wrong way" : "along the road"}, ${backing ? "backing" : "driving"}`;
                driveThroughRow({ label, row, lineX: postX + off, way: along + slant, backing, run: 6, speed: backing ? KART.reverseTop : KART.top * GATES.gear, settle: false }, problems);
              }
            }
          }
        }
      }
    }
    expect(problems).toEqual([]);
  }, 180_000);
});

/** The kart as it is drawn, with its wheels and with Milo sitting in it up to the tips of his ears. */
const KART_BOX = (() => {
  const box = bounds(corners(buildKart("milo")));
  const wheel = KART_WHEELS.rear;
  box.union(new THREE.Box3(new THREE.Vector3(-wheel.x - wheel.width / 2, 0, KART_WHEELS.rear.z - wheel.radius), new THREE.Vector3(wheel.x + wheel.width / 2, 2 * wheel.radius, KART_WHEELS.front.z + KART_WHEELS.front.radius)));
  box.union(new THREE.Box3(new THREE.Vector3(-0.42, KART_SEAT.y, KART_SEAT.z - 0.45), new THREE.Vector3(0.42, 2, KART_SEAT.z + 0.45)));
  return box;
})();

/** How far from the middle of a post the camera has to keep: its radius, and the nearest the camera draws anything. */
const CAMERA_ROOM = GATE_POSTS.radius + 0.3 + 0.1;

/** A kart going through a row of gates: where its middle crosses the row, the way it goes in the row's frame (0 is along +z, the way the karts drive), whether it backs that way, how far before the row it starts and how fast, and whether to wait after for the posts to hang still. */
interface RowRun {
  label: string;
  row: number;
  lineX: number;
  way: number;
  backing: boolean;
  run: number;
  speed: number;
  settle: boolean;
}

/**
 * Takes a kart through a row of gates in a straight line with the chase
 * camera behind it, the row's posts swinging as they do in the game, and
 * notes each time a post touches the kart or comes too near the camera,
 * and whether the kart went through where it was meant to, at speed.
 */
function driveThroughRow(r: RowRun, problems: string[]): void {
  const place = gateRowPlace(r.row);
  const rowMatrix = new THREE.Matrix4().compose(new THREE.Vector3(place.x, place.y, place.z), new THREE.Quaternion().setFromAxisAngle(UP, place.yaw), ONE);
  const travel = Math.sign(Math.cos(r.way));
  const start = new THREE.Vector3(r.lineX - Math.sin(r.way) * r.run, 0, -Math.cos(r.way) * r.run).applyMatrix4(rowMatrix);
  const input: KartInput = r.backing ? { steer: 0, throttle: 0, brake: 1 } : { steer: 0, throttle: GATES.gear, brake: 0 };
  let kart: Kart = { ...parkedKart({ x: start.x, z: start.z, yaw: place.yaw + r.way + (r.backing ? Math.PI : 0) }, CANYON_GATES.world), speed: r.backing ? -r.speed : r.speed };
  let heading = kart.yaw;
  const shot = newShot();
  const target = newShot();
  const lastShot = { x: 0, z: 0 };
  const shotMotion = { x: 0, z: 0 };
  const swings = GATE_POSTS.at.map(() => newPostSwing());
  const near = [thing(0, 0), thing(0, 0, CAMERA_REACH)];
  const kartMatrix = new THREE.Matrix4();
  const intoKart = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const sample = new THREE.Vector3();
  const camera = new THREE.Vector3();
  let passed: number | null = null;
  let stopping = false;
  let lastNear = 0;
  for (let frame = 0; frame < 30 / DT; frame++) {
    const time = frame * DT;
    const before = intoRow(place, kart, 0).z * travel;
    let drive = input;
    if (passed !== null && time > passed + 2.5) stopping = true;
    if (stopping) drive = r.backing || Math.abs(kart.speed) < 0.3 ? IDLE : { steer: 0, throttle: 0, brake: 1 };
    if (frame > 0) kart = stepKart(kart, drive, DT, CANYON_GATES.world).kart;
    const seen = intoRow(place, kart, 0);
    if (passed === null && before < 0 && seen.z * travel >= 0) {
      passed = time;
      const fast = Math.abs(kart.speed) > (r.backing ? 4.5 : 11);
      if (Math.abs(seen.x - r.lineX) >= 0.3 || !fast) problems.push(`${r.label}: went through at ${seen.x.toFixed(2)} across at ${kart.speed.toFixed(1)} m/s`);
    }
    heading = followHeading(heading, kart.yaw, DT);
    dampShot(shot, chaseShot(kart, heading, CANYON_GATES.world, target), DT, frame === 0);
    shotMotion.x = frame === 0 ? 0 : (shot.x - lastShot.x) / DT;
    shotMotion.z = frame === 0 ? 0 : (shot.z - lastShot.z) / DT;
    lastShot.x = shot.x;
    lastShot.z = shot.z;
    intoRow(place, kart, KART.radius, kartMotion(kart), near[0]);
    intoRow(place, shot, CAMERA_REACH, shotMotion, near[1]);
    const where = kartPlace(kart, CANYON_GATES.world);
    kartMatrix.compose(sample.set(where.x, where.y, where.z), turn.setFromEuler(euler.set(where.pitch, where.yaw, where.roll, "YXZ")), ONE);
    intoKart.copy(kartMatrix).invert();
    camera.set(shot.x, shot.y, shot.z);
    GATE_POSTS.at.forEach((x, post) => {
      const clearing = postClearing(x, near, swings[post]);
      if (clearing !== 0) lastNear = time;
      swingPost(swings[post], clearing, DT);
      const [hinge, foot] = postAxis(x, swings[post], rowMatrix);
      if (hinge.distanceTo(camera) > 6 && hinge.distanceTo(sample.set(kart.x, kart.y, kart.z)) > 6) return;
      for (let k = 0; k <= 24; k++) {
        sample.lerpVectors(hinge, foot, k / 24).applyMatrix4(intoKart);
        const gap = KART_BOX.distanceToPoint(sample);
        if (gap <= GATE_POSTS.radius && problems.length < 20) problems.push(`${r.label}: post ${x} touches the kart at ${time.toFixed(2)} s (${gap.toFixed(2)} from it)`);
      }
      const fromCamera = toSegment(camera, hinge, foot);
      if (fromCamera <= CAMERA_ROOM && problems.length < 20) problems.push(`${r.label}: post ${x} comes ${fromCamera.toFixed(2)} from the camera at ${time.toFixed(2)} s`);
    });
    if (passed !== null && (r.settle ? time > lastNear + 9 : time > passed + 1.5)) break;
  }
  if (passed === null) problems.push(`${r.label}: never went through the row`);
  if (!r.settle) return;
  swings.forEach((swing, post) => {
    if (Math.abs(swing.angle) >= 0.01 || Math.abs(swing.spin) >= 0.02) problems.push(`${r.label}: post ${GATE_POSTS.at[post]} still swinging (${swing.angle.toFixed(3)})`);
  });
}

// ---------------------------------------------------------------------------
// The skittles
// ---------------------------------------------------------------------------

describe("the skittles as they fall and are cleared away", () => {
  const skittle = buildSkittle();
  const points = corners(skittle);
  const GROUND = 1.6;
  const placed = (look: "up" | "down" | "gone", sinceFell: number, sinceGone: number, yaw: number) => {
    const pose = skittlePose(look, sinceFell, sinceGone);
    const matrix = skittleMatrix(4, GROUND, -7, yaw, pose, new THREE.Matrix4());
    return { pose, matrix, at: (point: THREE.Vector3) => point.clone().applyMatrix4(matrix) };
  };
  /** The point of the skittle's outline on the side it falls to, at a height. */
  const onFallSide = (height: number) => {
    const [r] = SKITTLE_OUTLINE.find(([, h]) => h === height)!;
    return new THREE.Vector3(0, height, r);
  };

  it("stands upright and full size where it was set, until it is knocked", () => {
    const { pose, at } = placed("up", 0, 0, 0.7);
    expect(pose).toEqual({ tip: 0, lift: 0, slide: 0, scale: 1 });
    expect(at(new THREE.Vector3(0, SKITTLE.height, 0)).toArray()).toEqual([4, GROUND + SKITTLE.height, -7].map((v) => expect.closeTo(v, 9)));
  });

  it("keeps the lowest point of a falling skittle on the ground all the way down", () => {
    for (let since = 0; since <= TOPPLE.time + 0.2; since += TOPPLE.time / 25) {
      const { at } = placed("down", since, 0, 0.7);
      const lowest = Math.min(...points.map((p) => at(p).y));
      expect(lowest, `${since.toFixed(2)} s`).toBeCloseTo(GROUND, 3);
    }
    expect(skittleLift(0)).toBe(0);
  });

  it("lets a fallen skittle lie on its belly and its head, a little head down", () => {
    expect(SKITTLE_REST).toBeGreaterThan(Math.PI / 2);
    expect(SKITTLE_REST).toBeLessThan(Math.PI / 2 + 0.3);
    const { pose, at } = placed("down", 5, 0, -2.1);
    expect(pose.tip).toBeCloseTo(SKITTLE_REST, 9);
    const belly = Math.max(...SKITTLE_OUTLINE.map(([r]) => r));
    const bellyAt = SKITTLE_OUTLINE.find(([r]) => r === belly)![1];
    expect(at(onFallSide(bellyAt)).y - GROUND).toBeLessThan(0.015);
    expect(at(onFallSide(SKITTLE.headAt)).y - GROUND).toBeLessThan(0.015);
    expect(at(new THREE.Vector3(0, SKITTLE.headAt, 0)).y).toBeLessThan(at(new THREE.Vector3(0, 0, 0)).y);
  });

  it("drops a skittle the way it was knocked, sliding it a little that way as it falls", () => {
    for (const yaw of [0, 1.1, 2.6, -0.8, -2.9]) {
      const way = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const { pose, at } = placed("down", 5, 0, yaw);
      const foot = at(new THREE.Vector3(0, 0, 0));
      const top = at(new THREE.Vector3(0, SKITTLE.height, 0));
      const lying = top.clone().sub(foot).setY(0).normalize();
      expect(lying.dot(way), `fell towards ${yaw}`).toBeGreaterThan(0.99);
      expect(pose.slide).toBeGreaterThan(0.1);
      expect(pose.slide).toBeLessThan(0.5);
      const slid = new THREE.Vector3(foot.x - 4, 0, foot.z + 7);
      expect(slid.dot(way)).toBeGreaterThan(pose.slide - 0.2);
    }
  });

  it("tips a skittle over in about half a second, faster as it goes, then leaves it lying there", () => {
    expect(TOPPLE.time).toBeGreaterThanOrEqual(0.3);
    expect(TOPPLE.time).toBeLessThanOrEqual(0.8);
    const tip = (since: number) => skittlePose("down", since, 0).tip;
    expect(tip(0)).toBe(0);
    expect(tip(TOPPLE.time)).toBeCloseTo(SKITTLE_REST, 9);
    expect(tip(TOPPLE.time * 4)).toBeCloseTo(SKITTLE_REST, 9);
    expect(tip(Number.POSITIVE_INFINITY)).toBeCloseTo(SKITTLE_REST, 9);
    const step = TOPPLE.time / 10;
    for (let since = step; since < TOPPLE.time - step / 2; since += step) expect(tip(since + step) - tip(since)).toBeGreaterThan(tip(since) - tip(since - step));
    expect(skittlePose("down", 0, 0).slide).toBe(0);
  });

  it("shrinks a skittle away once it is gone, and keeps one that is down full size", () => {
    const scale = (sinceGone: number) => skittlePose("gone", 5, sinceGone).scale;
    expect(scale(0)).toBe(1);
    expect(scale(TOPPLE.clear)).toBe(0);
    expect(scale(TOPPLE.clear * 3)).toBe(0);
    for (let since = 0; since < TOPPLE.clear; since += TOPPLE.clear / 10) expect(scale(since + TOPPLE.clear / 10)).toBeLessThanOrEqual(scale(since));
    expect(skittlePose("down", 5, 3).scale).toBe(1);
    expect(TOPPLE.clear).toBeLessThanOrEqual(0.6);
  });
});

// ---------------------------------------------------------------------------
// Popping in
// ---------------------------------------------------------------------------

describe("popping in", () => {
  const POP = 0.35;

  it("pops in from nothing to its full size, just a little past it on the way", () => {
    expect(popScale(0, POP)).toBe(0);
    expect(popScale(-1, POP)).toBe(0);
    expect(popScale(POP, POP)).toBe(1);
    expect(popScale(5, POP)).toBe(1);
    const sizes = Array.from({ length: 30 }, (_, i) => popScale(((i + 1) / 30) * POP, POP));
    expect(Math.max(...sizes)).toBeGreaterThan(1.02);
    expect(Math.max(...sizes)).toBeLessThan(1.15);
    expect(sizes[0]).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// The parcels
// ---------------------------------------------------------------------------

describe("the parcels left at the mailboxes", () => {
  const halfDiagonal = Math.hypot(PARCEL.width, PARCEL.depth) / 2;

  it("leaves a parcel on flat ground just in front of its mailbox, square to it and clear of it and of anything solid", () => {
    for (const box of MAILBOXES) {
      const spot = besideMailbox(box);
      const ahead = new THREE.Vector2(Math.sin(box.yaw), Math.cos(box.yaw));
      const off = new THREE.Vector2(spot.x - box.x, spot.z - box.z);
      expect(off.dot(ahead), box.point).toBeGreaterThan(box.radius + halfDiagonal + 0.05);
      expect(off.dot(ahead), box.point).toBeLessThan(1);
      expect(Math.abs(off.cross(ahead)), box.point).toBeLessThan(0.05);
      expect(spot.yaw).toBe(box.yaw);
      expect(spot.y).toBeCloseTo(CANYON_ROADS.ground(spot.x, spot.z), 9);
      for (const [dx, dz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) expect(Math.abs(CANYON_ROADS.ground(spot.x + dx * halfDiagonal, spot.z + dz * halfDiagonal) - spot.y), box.point).toBeLessThan(0.03);
      for (const round of CANYON_ROADS.obstacles) {
        if (Math.hypot(round.x - box.x, round.z - box.z) < 1e-6) continue;
        expect(Math.hypot(round.x - spot.x, round.z - spot.z), `${box.point} by ${round.x.toFixed(1)}, ${round.z.toFixed(1)}`).toBeGreaterThan(round.reach + halfDiagonal);
      }
    }
  });

  it("hops a parcel from the kart to there in a high arc that starts and ends just where it should", () => {
    const from = { x: 2, y: 2.1, z: -3 };
    const to = { x: 5, y: 1.6, z: 1 };
    const at = (t: number) => parcelHop(from, to, t, { x: 0, y: 0, z: 0 });
    expect(at(0)).toEqual(from);
    expect(at(1)).toEqual(to);
    expect(at(-0.5)).toEqual(from);
    expect(at(1.5)).toEqual(to);
    const middle = at(0.5);
    expect(middle.x).toBeCloseTo(3.5, 9);
    expect(middle.z).toBeCloseTo(-1, 9);
    expect(middle.y).toBeCloseTo((from.y + to.y) / 2 + PARCEL_HOP.height, 9);
    for (let t = 0; t <= 1; t += 0.05) expect(at(t).y).toBeGreaterThanOrEqual(from.y + (to.y - from.y) * t - 1e-9);
    expect(PARCEL_HOP.time).toBeGreaterThan(0.4);
    expect(PARCEL_HOP.time).toBeLessThan(1.2);
  });
});

// ---------------------------------------------------------------------------
// The marks on the start lines of the Long Jump
// ---------------------------------------------------------------------------

describe("the marks on the start lines", () => {
  // The flat triangles of the strip painted in the colour of its lines, narrow across and long: its start lines.
  const strip = buildJumpStrip();
  const positions = strip.attributes.position;
  const colours = strip.attributes.color;
  const colour = new THREE.Color();
  const lines: THREE.Vector3[][] = [];
  for (let i = 0; i < positions.count; i += 3) {
    colour.setRGB(colours.getX(i), colours.getY(i), colours.getZ(i));
    if (`#${colour.getHexString()}` !== ROAD.line) continue;
    const corners3 = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(positions, i + k));
    const xs = corners3.map((p) => p.x);
    const zs = corners3.map((p) => p.z);
    if (Math.max(...xs) - Math.min(...xs) < 0.3 && Math.max(...zs) - Math.min(...zs) > 2) lines.push(corners3);
  }

  it("lies over each painted start line, end to end and a little wider, just above the paint", () => {
    expect(CANYON_JUMP.lines.length).toBe(10);
    CANYON_JUMP.lines.forEach((_, line) => {
      const x = jumpLineX(line + 1);
      const painted = lines.filter((triangle) => triangle.every((p) => Math.abs(p.x - x) < 0.2)).flat();
      expect(painted.length, `line ${line}`).toBeGreaterThan(0);
      const north = Math.min(...painted.map((p) => p.z));
      const south = Math.max(...painted.map((p) => p.z));
      const top = Math.max(...painted.map((p) => p.y));
      const mark = lineMarkSpot(line);
      expect(mark.x).toBeCloseTo(x, 9);
      expect(mark.z - mark.length / 2).toBeCloseTo(north, 5);
      expect(mark.z + mark.length / 2).toBeCloseTo(south, 5);
      expect(mark.width).toBeGreaterThanOrEqual(JUMP_PAINT.line);
      expect(mark.width).toBeLessThanOrEqual(JUMP_PAINT.line + 0.12);
      expect(mark.y - top).toBeGreaterThan(0.002);
      expect(mark.y - top).toBeLessThanOrEqual(0.02);
    });
  });
});

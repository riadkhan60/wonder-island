import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CAMERA } from "@/game/config/player";
import { CANYON_GATES, CANYON_JUMP, CANYON_PARK, CANYON_POST, CANYON_ROADS, CANYON_SKITTLES, CIRCUIT_ROAD, KART_HOME } from "@/game/logic/canyonDriving";
import { IDLE, parkedKart, type Kart, type KartInput, type Round } from "@/game/logic/kart";
import { startSkittles, tickSkittles, type Skittle, type SkittlesState } from "@/game/logic/kartSkittles";
import { startJump, tickJump, type JumpState } from "@/game/logic/longJump";
import { startPark, tickPark, type ParkState } from "@/game/logic/parkIt";
import { onScreen as inPicture } from "@/game/logic/onScreen";
import { PLANE } from "@/game/logic/plane";
import { spotOn } from "@/game/logic/roadMarks";
import type { ShotRuntime } from "@/game/state/runtime";
import { GRID, gridSpot } from "@/game/world/canyon/circuit";
import { bounds, corners, paintedIn, standingAt } from "@/test/models";
import { newCarry } from "../peaks/carry";
import { placePoint, type Place } from "../peaks/rides";
import { dampShot, newShot } from "../peaks/shots";
import {
  AIR_TIP,
  CHASE_SHOT,
  FAST,
  JUMP_SHOT,
  KART_SHADOW,
  PARK_SHOT,
  ROW_SHOT,
  SKITTLE_SHOT,
  WHEEL_LOCK,
  bayRowShot,
  carryInKart,
  chaseShot,
  fastShare,
  followHeading,
  jumpShot,
  kartPlace,
  kartShade,
  kartShadow,
  leanIntoBend,
  lookAside,
  pastTheCard,
  rollWheel,
  showsBayRow,
  skittleShot,
  wasPut,
  wheelTurn,
  type ShotWorld,
} from "./drive";
import { BLOB_SHADOW_LIFT, blobSize } from "../../lib/materials";
import { KART_HANDS, KART_SEAT, KART_WHEELS, buildKart, buildRacerKart } from "./karts";
import { BAY_FLOOR_RISE, LOOK_PAINT, PAD_BOARD, bayFloorSpot, buildBayFloorNumber, buildSkittle, padBoardSpot } from "./pieces";
import { skittleMatrix, skittlePose } from "./playKit";
import { PAINT_TOP } from "./roads";

const flat = { support: () => 2 };
const kartAt = (x: number, z: number, yaw: number, more: Partial<Kart> = {}, world: { support(x: number, z: number): number } = flat): Kart => ({
  ...parkedKart({ x, z, yaw }, world),
  ...more,
});
const open: ShotWorld = { ground: () => 2, obstacles: [] };

describe("where a kart is drawn", () => {
  it("stands level on level ground, where the rules have it and pointing their way", () => {
    const place = kartPlace(kartAt(3, -4, 0.7), flat);
    expect(place).toMatchObject({ x: 3, y: 2, z: -4, yaw: 0.7 });
    expect(place.pitch).toBeCloseTo(0, 6);
    expect(place.roll).toBeCloseTo(0, 6);
  });

  it("tips its nose up a slope rising ahead of it, and down one falling away, by the slope's angle", () => {
    // The ground rises a metre in every four going north (-z).
    const hill = { support: (_x: number, z: number) => 2 - z * 0.25 };
    const north = kartPlace(kartAt(0, 0, Math.PI, {}, hill), hill);
    expect(north.pitch).toBeLessThan(0);
    expect(north.pitch).toBeCloseTo(-Math.atan(0.25), 2);
    const south = kartPlace(kartAt(0, 0, 0, {}, hill), hill);
    expect(south.pitch).toBeCloseTo(Math.atan(0.25), 2);
    expect(Math.abs(north.roll)).toBeLessThan(1e-6);
  });

  it("leans with ground that slopes across it: down on whichever side is lower", () => {
    // The ground rises going east (+x). Facing south (+z), east is on the kart's left, so its right side is down.
    const bank = { support: (x: number) => 2 + x * 0.2 };
    const south = kartPlace(kartAt(0, 0, 0, {}, bank), bank);
    expect(south.roll).toBeGreaterThan(0);
    expect(south.roll).toBeCloseTo(Math.atan(0.2), 2);
    const north = kartPlace(kartAt(0, 0, Math.PI, {}, bank), bank);
    expect(north.roll).toBeCloseTo(-Math.atan(0.2), 2);
    expect(Math.abs(south.pitch)).toBeLessThan(1e-6);
    // Facing east (+x), north is on the kart's left: ground rising to the north puts its right side down.
    const hill = { support: (_x: number, z: number) => 2 - z * 0.25 };
    const east = kartPlace(kartAt(0, 0, Math.PI / 2, {}, hill), hill);
    expect(east.roll).toBeCloseTo(Math.atan(0.25), 2);
    expect(Math.abs(east.pitch)).toBeLessThan(1e-6);
    // Facing a little east of south, up the same hill behind it: it tips nose down, by the share of the slope along its way.
    const slant = kartPlace(kartAt(0, 0, 0.5, {}, hill), hill);
    expect(slant.pitch).toBeCloseTo(Math.atan(0.25 * Math.cos(0.5)), 2);
    expect(slant.roll).toBeCloseTo(Math.atan(0.25 * Math.sin(0.5)), 2);
  });

  it("flies nose up while it rises and nose down as it falls, never tipping too far, whatever the ground below", () => {
    const rising = kartPlace(kartAt(0, 0, 0, { y: 4, airborne: true, speed: 12, lift: 4 }), flat);
    expect(rising.y).toBe(4);
    expect(rising.pitch).toBeLessThan(-0.1);
    const falling = kartPlace(kartAt(0, 0, 0, { y: 4, airborne: true, speed: 12, lift: -5 }), flat);
    expect(falling.pitch).toBeGreaterThan(0.1);
    for (const lift of [-40, 40]) {
      const steep = kartPlace(kartAt(0, 0, 0, { y: 4, airborne: true, speed: 2, lift }), flat);
      expect(Math.abs(steep.pitch)).toBeLessThanOrEqual(AIR_TIP + 1e-9);
    }
    expect(rising.roll).toBe(0);
  });
});

describe("Milo in his kart", () => {
  it("sits on its seat wherever it is drawn, holding the grips, leaning and streaming with the kart", () => {
    const hill = { support: (_x: number, z: number) => 2 - z * 0.25 };
    const kart = kartAt(5, 1, 2.2, { speed: 9, steer: -0.6 }, hill);
    const place = kartPlace(kart, hill);
    const carry = carryInKart(place, kart, newCarry());
    const seat = placePoint(place, [0, KART_SEAT.y, KART_SEAT.z]);
    expect(carry.x).toBeCloseTo(seat.x, 9);
    expect(carry.y).toBeCloseTo(seat.y, 9);
    expect(carry.z).toBeCloseTo(seat.z, 9);
    expect(carry).toMatchObject({ yaw: place.yaw, pitch: place.pitch, roll: place.roll, pose: "sit", steer: -0.6, speed: 9 });
    const [x, y, z] = KART_HANDS;
    expect(carry.grips[1]).toEqual([x, y - KART_SEAT.y, z - KART_SEAT.z]);
    expect(carry.grips[0]).toEqual([-x, y - KART_SEAT.y, z - KART_SEAT.z]);
  });
});

describe("the wheels", () => {
  it("turns the front wheels the way the kart is steered, to its right for right, as far as their lock and no further", () => {
    const ahead = (angle: number) => ({ x: Math.sin(angle), z: Math.cos(angle) });
    // A kart's right is its -x side.
    expect(ahead(wheelTurn(1)).x).toBeLessThan(0);
    expect(ahead(wheelTurn(-1)).x).toBeGreaterThan(0);
    expect(wheelTurn(1)).toBeCloseTo(-WHEEL_LOCK, 9);
    expect(wheelTurn(0)).toBe(0);
    expect(Math.abs(wheelTurn(3))).toBeCloseTo(WHEEL_LOCK, 9);
    expect(WHEEL_LOCK).toBeGreaterThan(0.3);
    expect(WHEEL_LOCK).toBeLessThan(0.7);
  });

  it("rolls each wheel a whole turn for every time its rim's length goes by, backwards when the kart backs up", () => {
    const radius = 0.2;
    let turned = 0;
    for (let i = 0; i < 100; i++) turned = rollWheel(turned, (2 * Math.PI * radius) / 1, 0.01, radius);
    expect(turned).toBeCloseTo(2 * Math.PI, 6);
    expect(rollWheel(0, -3, 0.1, radius)).toBeCloseTo(-1.5, 9);
    // Forwards is the way the wheel's top goes towards the nose: a turn about its axle from +z down through -y.
    expect(rollWheel(0, 3, 0.1, radius)).toBeGreaterThan(0);
  });
});

describe("a kart leaning into a bend", () => {
  const lowest = (place: ReturnType<typeof kartPlace>) =>
    [-1, 1].map((side) => placePoint(place, [side * KART_WHEELS.rear.x, 0, 0]).y);

  it("dips on the inside, more the faster it goes and the harder it steers, and only by a few degrees", () => {
    const lean = (steer: number, fast: number) => leanIntoBend(kartPlace(kartAt(0, 0, 0.4), flat), steer, fast);
    expect(lean(0, 1).roll).toBeCloseTo(0, 9);
    expect(lean(1, 0).roll).toBeCloseTo(0, 9);
    expect(lean(1, 1).roll).toBeCloseTo(FAST.lean, 9);
    expect(lean(-1, 1).roll).toBeCloseTo(-FAST.lean, 9);
    expect(lean(0.5, 0.5).roll).toBeCloseTo(FAST.lean / 4, 9);
    expect(FAST.lean).toBeLessThan(0.08);
    // Steering right, its right side is the lower one: the kart's own +x is its left.
    const [right, left] = lowest(lean(1, 1));
    expect(right).toBeLessThan(left);
  });

  it("keeps its inner wheels on the ground, not in it", () => {
    for (const steer of [-1, -0.4, 0.7, 1]) {
      const inner = Math.min(...lowest(leanIntoBend(kartPlace(kartAt(0, 0, 0), flat), steer, 1)));
      expect(inner).toBeGreaterThan(2 - 0.005);
      expect(inner).toBeLessThan(2 + 0.01);
    }
  });
});

describe("the chase camera", () => {
  it("watches from behind and above the kart on open ground, looking past it the way it heads", () => {
    const kart = kartAt(10, 20, Math.PI / 2);
    const shot = chaseShot(kart, Math.PI / 2, open, newShot());
    expect(shot.x).toBeCloseTo(10 - CHASE_SHOT.back, 9);
    expect(shot.z).toBeCloseTo(20, 9);
    expect(shot.y).toBeCloseTo(2 + CHASE_SHOT.up, 9);
    expect(shot.lookX).toBeCloseTo(10 + CHASE_SHOT.ahead, 9);
    expect(shot.lookZ).toBeCloseTo(20, 9);
    expect(shot.lookY).toBeCloseTo(2 + CHASE_SHOT.lookUp, 9);
  });

  it("goes by the heading it is given, not the way the kart points, so it swings round smoothly and stays put when the kart backs up", () => {
    const kart = kartAt(0, 0, 1.2, { speed: -3 });
    const shot = chaseShot(kart, 0, open, newShot());
    expect(shot.x).toBeCloseTo(0, 9);
    expect(shot.z).toBeCloseTo(-CHASE_SHOT.back, 9);
  });

  it("comes in close rather than go into anything solid behind the kart, rising a little to see over it", () => {
    const wall: Round = { x: 0, z: -5, reach: 1.5 };
    const world: ShotWorld = { ground: () => 2, obstacles: [wall] };
    const kart = kartAt(0, 0, 0);
    const shot = chaseShot(kart, 0, world, newShot());
    expect(Math.hypot(shot.x - wall.x, shot.z - wall.z)).toBeGreaterThanOrEqual(wall.reach + CHASE_SHOT.room - 1e-9);
    expect(shot.z).toBeGreaterThan(-CHASE_SHOT.back);
    expect(shot.z).toBeLessThanOrEqual(-CHASE_SHOT.nearest + 1e-9);
    expect(shot.y).toBeGreaterThan(2 + CHASE_SHOT.up);
    // Something off to the side of the line behind the kart changes nothing.
    const aside: ShotWorld = { ground: () => 2, obstacles: [{ x: 4, z: -4, reach: 1.5 }] };
    expect(chaseShot(kart, 0, aside, newShot()).z).toBeCloseTo(-CHASE_SHOT.back, 9);
    // Nor does something in front of it.
    const ahead: ShotWorld = { ground: () => 2, obstacles: [{ x: 0, z: 4, reach: 1.5 }] };
    expect(chaseShot(kart, 0, ahead, newShot()).z).toBeCloseTo(-CHASE_SHOT.back, 9);
  });

  it("never comes nearer than its closest, and rises over a solid thing it cannot keep out of, to look down from above", () => {
    const hugging: ShotWorld = { ground: () => 2, obstacles: [{ x: 0, z: -2.4, reach: 1.2 }] };
    const kart = kartAt(0, 0, 0);
    const shot = chaseShot(kart, 0, hugging, newShot());
    expect(Math.hypot(shot.x, shot.z)).toBeCloseTo(CHASE_SHOT.nearest, 9);
    expect(shot.y).toBeGreaterThanOrEqual(2 + CHASE_SHOT.over - 1e-9);
  });

  it("looks nearer to the kart the nearer it has to come, so that the kart never sinks out of the picture", () => {
    const kart = kartAt(0, 0, 0);
    for (const frame of [CHASE_SHOT, PARK_SHOT, SKITTLE_SHOT]) {
      for (let behind = 1.8; behind < 9; behind += 0.1) {
        for (const reach of [0.4, 1.2, 2.5]) {
          const shot = chaseShot(kart, 0, { ground: () => 2, obstacles: [{ x: 0.2, z: -behind - reach, reach }] }, newShot(), frame);
          for (const aspect of [844 / 390, 390 / 664]) {
            const { y, far } = inPicture({ x: 0, y: 2.6, z: 0 }, shot, aspect);
            expect(far).toBeGreaterThan(0);
            // From the top of the picture, 0, to its foot, 1.
            expect((1 - y) / 2, `something ${behind.toFixed(1)} m behind`).toBeLessThan(0.88);
          }
          // It still looks ahead of the kart, and never further than in the open.
          expect(shot.lookZ).toBeGreaterThan(0.5);
          expect(shot.lookZ).toBeLessThanOrEqual(frame.ahead + 1e-9);
        }
      }
    }
  });

  it("stays above the ground under it, up a hill behind the kart", () => {
    const hill: ShotWorld = { ground: (_x, z) => (z < -3 ? 9 : 2), obstacles: [] };
    const shot = chaseShot(kartAt(0, 0, 0), 0, hill, newShot());
    expect(shot.y).toBeCloseTo(9 + CHASE_SHOT.clear, 9);
  });

  it("watches parking from higher up and further back, to see the lines of the bays round the kart", () => {
    const shot = chaseShot(kartAt(0, 0, 0), 0, open, newShot(), PARK_SHOT);
    expect(PARK_SHOT.up).toBeGreaterThan(CHASE_SHOT.up + 1);
    expect(shot.y).toBeCloseTo(2 + PARK_SHOT.up, 9);
    expect(shot.z).toBeCloseTo(-PARK_SHOT.back, 9);
  });

  it("opens out as the kart goes faster: a little further back, a little wider, still clear of what stands behind; and not for whoever asks for less motion", () => {
    const kart = kartAt(0, 0, 0);
    const [slow, half, full] = [0, 0.5, 1].map((fast) => chaseShot(kart, 0, open, newShot(), CHASE_SHOT, fast));
    expect([slow.z, half.z, full.z]).toEqual([-CHASE_SHOT.back, -CHASE_SHOT.back - FAST.back / 2, -CHASE_SHOT.back - FAST.back]);
    expect([slow.wider, half.wider, full.wider]).toEqual([0, FAST.wider / 2, FAST.wider]);
    expect(FAST.wider).toBeLessThanOrEqual(5);
    // From no higher up, and looking at the same place.
    expect([full.y, full.lookX, full.lookY, full.lookZ]).toEqual([slow.y, slow.lookX, slow.lookY, slow.lookZ]);
    const wall: Round = { x: 0, z: -8, reach: 1.5 };
    const close = chaseShot(kart, 0, { ground: () => 2, obstacles: [wall] }, newShot(), CHASE_SHOT, 1);
    expect(Math.hypot(close.x - wall.x, close.z - wall.z)).toBeGreaterThanOrEqual(wall.reach + CHASE_SHOT.room - 1e-9);
    expect([fastShare(0, 17, false), fastShare(8.5, 17, false), fastShare(17, 17, false), fastShare(25, 17, false), fastShare(-5, 17, false)]).toEqual([0, 0.5, 1, 1, 0]);
    expect(fastShare(17, 17, true)).toBe(0);
  });

  it("glides wider and back again, never at a jerk, and is told to a shot that is cut to", () => {
    const [wide, plain] = [chaseShot(kartAt(0, 0, 0), 0, open, newShot(), CHASE_SHOT, 1), chaseShot(kartAt(0, 0, 0), 0, open, newShot())];
    const shot = dampShot(newShot(), plain, 0, true);
    let before = shot.wider!;
    for (let i = 0; i < 120; i++) {
      dampShot(shot, wide, 1 / 60, false);
      expect(shot.wider! - before).toBeLessThan(0.35);
      before = shot.wider!;
    }
    expect(shot.wider).toBeCloseTo(FAST.wider, 1);
    dampShot(shot, plain, 0, true);
    expect(shot.wider).toBe(0);
  });

  it("turns its heading after the kart's, the short way round, and settles on it", () => {
    let heading = 3;
    for (let i = 0; i < 300; i++) heading = followHeading(heading, -3, 1 / 60);
    expect(Math.cos(heading - -3)).toBeCloseTo(1, 4);
    // From just short of a half turn one way to just past it, it goes forward over the half turn, not back round the whole circle.
    const step = followHeading(3, -3, 1 / 60);
    expect(Math.abs(Math.sin(step))).toBeLessThan(Math.abs(Math.sin(3)));
    expect(Math.cos(step)).toBeLessThan(Math.cos(3) + 1e-9);
  });
});

describe("somebody who has been put somewhere, as when a round begins", () => {
  it("is told from whoever drives, rides or flies there, at their quickest and on the slowest device", () => {
    const here = { x: 12, z: -7 };
    expect(wasPut(null, here)).toBe(true);
    expect(wasPut(here, { ...here })).toBe(false);
    // Nobody is quicker than Buttercup when a ring has pushed her on; and no frame counts for more than a tenth of a second.
    const most = PLANE.cruise * PLANE.pushed * 0.1;
    expect(wasPut(here, { x: here.x + most * 1.5, z: here.z })).toBe(false);
    expect(wasPut(here, { x: here.x, z: here.z - 6 })).toBe(true);
    expect(wasPut(here, { x: here.x + 60, z: here.z + 40 })).toBe(true);
  });
});

describe("the chase camera at the start of every driving game", () => {
  it("has its full distance behind the kart, with nothing solid in the way", () => {
    const starts = [
      { game: "free driving", spot: KART_HOME, frame: CHASE_SHOT },
      ...GRID.map((_, slot) => ({ game: `the Cup, place ${slot + 1} on the grid`, spot: gridSpot(slot), frame: CHASE_SHOT })),
      { game: "Sum Gates", spot: spotOn(CIRCUIT_ROAD.track, CANYON_GATES.start), frame: CHASE_SHOT },
      ...CANYON_JUMP.lines.map((x, i) => ({ game: `the Long Jump, line ${i + 1}`, spot: { x, z: CANYON_JUMP.z, yaw: Math.PI / 2 }, frame: CHASE_SHOT })),
      { game: "Parcel Post", spot: CANYON_POST.start, frame: CHASE_SHOT },
      { game: "Park It!", spot: CANYON_PARK.start, frame: PARK_SHOT },
      { game: "Kart Skittles", spot: CANYON_SKITTLES.start, frame: SKITTLE_SHOT },
    ];
    for (const { game, spot, frame } of starts) {
      const kart = parkedKart(spot, CANYON_ROADS);
      const shot = chaseShot(kart, kart.yaw, CANYON_ROADS, newShot(), frame);
      expect(Math.hypot(shot.x - kart.x, shot.z - kart.z), game).toBeCloseTo(frame.back, 6);
      expect(shot.y - kart.y, game).toBeCloseTo(frame.up, 6);
    }
  });
});

describe("the camera on the Long Jump", () => {
  const strip = CANYON_JUMP;
  const east = Math.PI / 2;
  const kartOn = (x: number, height = 0, speed = 0) => kartAt(x, strip.z, east, { y: strip.ground + height, speed }, { support: () => strip.ground });
  const shotOf = (x: number, height = 0, speed = 0) => jumpShot(kartOn(x, height, speed), strip, newShot());
  /** Everywhere a kart goes on the jump: every start line, up the ramp, off its lip, and down on every pad. */
  const along = [...strip.lines, strip.lip - strip.rampLength / 2, strip.lip, ...strip.pads];
  const screens = [
    { aspect: 16 / 9, fov: CAMERA.fov },
    { aspect: 9 / 16, fov: CAMERA.portraitFov },
  ];
  function lens(shot: { x: number; y: number; z: number; lookX: number; lookY: number; lookZ: number }, screen: { aspect: number; fov: number }) {
    const camera = new THREE.PerspectiveCamera(screen.fov, screen.aspect, 0.1, 500);
    camera.position.set(shot.x, shot.y, shot.z);
    camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
    camera.updateMatrixWorld();
    return camera;
  }
  /** The corners of a box round a kart with Milo in it. */
  const kartBox = (x: number, y: number) => [-0.7, 0.7].flatMap((dx) => [0, 1.5].flatMap((dy) => [-0.7, 0.7].map((dz) => new THREE.Vector3(x + dx, y + dy, strip.z + dz))));
  const inView = (point: THREE.Vector3, camera: THREE.Camera, edge: number) => {
    const p = point.clone().project(camera);
    return Math.abs(p.x) < edge && Math.abs(p.y) < edge && p.z < 1;
  };

  it("watches from the south side of the strip, the side it is set out to be seen from, looking straight across it", () => {
    for (const x of along) {
      const shot = shotOf(x);
      expect(shot.z - strip.z).toBeCloseTo(JUMP_SHOT.out, 6);
      expect(shot.y - strip.ground).toBeCloseTo(JUMP_SHOT.up, 6);
      expect(shot.lookZ).toBeLessThan(strip.z);
      expect(shot.lookX).toBeCloseTo(shot.x, 9);
      // For a kart on the move both lead it, where the camera looks by less, as the look glides after it more quickly.
      const moving = jumpShot(kartOn(x, 0, 10), strip, newShot());
      expect(moving.x).toBeGreaterThan(moving.lookX);
      expect(moving.lookX).toBeGreaterThan(shot.lookX);
      expect(shot.lookY).toBeLessThan(shot.y);
    }
  });

  it("goes to the pad that is asked for and has it in view, half way there is half of the way, and otherwise it stays with the kart", () => {
    for (const line of strip.lines) {
      strip.pads.forEach((x, pad) => {
        const at = (glance: number) => jumpShot(kartOn(line), strip, newShot(), pad, glance);
        for (const screen of screens) expect(inView(new THREE.Vector3(x, strip.ground, strip.z), lens(at(1), screen), 0.6), `pad ${pad}`).toBe(true);
        expect(at(0)).toEqual(shotOf(line));
        expect(at(0.5).x).toBeCloseTo((at(0).x + at(1).x) / 2, 6);
      });
    }
  });

  it("keeps a kart standing anywhere on the jump well in view, on a wide screen and an upright one: on a start line, on the ramp and on a pad", () => {
    const stands = [...strip.lines.map((x) => [x, 0]), [strip.lip - strip.rampLength / 2, strip.rampHeight / 2], [strip.lip, strip.rampHeight], ...strip.pads.map((x) => [x, 0])];
    for (const screen of screens) {
      for (const [x, height] of stands) {
        const camera = lens(shotOf(x, height), screen);
        for (const corner of kartBox(x, strip.ground + height)) expect(inView(corner, camera, 0.85), `${x.toFixed(1)}, ${screen.aspect.toFixed(2)}`).toBe(true);
      }
    }
  });

  it("gliding after the kart, keeps it in view all through a run and its flight from every line, even on an upright screen", () => {
    const fps = 60;
    const step = (state: JumpState, input: KartInput) => tickJump(state, state.time + 1 / fps, input, strip).state;
    for (let line = 0; line < strip.lines.length; line++) {
      let state = step(startJump(1, 7, 0, strip), IDLE);
      // Back to the line with taps of the wheel to the left, and left to roll there.
      for (let taps = 0; taps < 40 && state.line !== line; taps++) state = step(step(state, { steer: -1, throttle: 0, brake: 0 }), IDLE);
      for (let wait = 0; wait < 10 * fps && state.kart.x !== strip.lines[line]; wait++) state = step(state, IDLE);
      const target = newShot();
      const shot = jumpShot(state.kart, strip, newShot());
      const cameras = screens.map((screen) => lens(shot, screen));
      state = step(step(state, { steer: 0, throttle: 1, brake: 0 }), IDLE);
      let rest = fps;
      for (let frame = 0; frame < 15 * fps && rest > 0; frame++) {
        state = step(state, IDLE);
        if (state.phase === "landed" || state.phase === "finish") rest--;
        dampShot(shot, jumpShot(state.kart, strip, target), 1 / fps, false);
        for (const camera of cameras) {
          camera.position.set(shot.x, shot.y, shot.z);
          camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
          camera.updateMatrixWorld();
          for (const corner of kartBox(state.kart.x, state.kart.y)) expect(inView(corner, camera, 0.95), `line ${line}: at ${state.kart.x.toFixed(1)}, ${(state.kart.y - strip.ground).toFixed(1)} up`).toBe(true);
        }
      }
      expect(rest, `line ${line}: the kart came down`).toBe(0);
    }
  });

  it("shows the board behind the pad a kart comes down on face on, from in front of it", () => {
    strip.pads.forEach((x, pad) => {
      const spot = padBoardSpot(pad);
      const board = new THREE.Vector3(spot.x, spot.y + PAD_BOARD.middle, spot.z);
      const shot = shotOf(x);
      for (const screen of screens) expect(inView(board, lens(shot, screen), 0.9), `pad ${pad}`).toBe(true);
      const toCamera = new THREE.Vector3(shot.x - board.x, shot.y - board.y, shot.z - board.z).normalize();
      // The board faces south, along +z.
      expect(toCamera.z, `pad ${pad}`).toBeGreaterThan(0.9);
    });
  });

  it("is never in the ground nor in anything solid, wherever along the strip it follows a kart", () => {
    const first = Math.min(...strip.lines) - 8;
    const last = Math.max(...strip.pads) + 8;
    for (let x = first; x <= last; x += 0.5) {
      for (const speed of [-6, 0, 20]) {
        const shot = shotOf(x, 0, speed);
        const above = shot.y - CANYON_ROADS.ground(shot.x, shot.z);
        expect(above).toBeGreaterThan(2.5);
        for (const round of CANYON_ROADS.obstacles) {
          const apart = Math.hypot(round.x - shot.x, round.z - shot.z) - round.reach;
          // A small thing, a cactus or a rock, on ground well below the camera is lower than it; nothing big is anywhere near it.
          if (round.reach < 1.2 && shot.y - CANYON_ROADS.ground(round.x, round.z) > 3.8) continue;
          expect(apart, `at ${x.toFixed(1)}: the thing at ${round.x.toFixed(1)}, ${round.z.toFixed(1)}`).toBeGreaterThan(0.5);
        }
      }
    }
  });
});

// How far down each shape of screen the instruction card and the friend's words under it reach at Park It!, as a share of its
// height, measured in the running game; and the foot of it kept for buttons 110 px high.
const SCREENS = [
  { width: 1280, height: 720, words: 0.321 },
  { width: 1024, height: 768, words: 0.301 },
  { width: 844, height: 390, words: 0.3 },
  { width: 667, height: 375, words: 0.312 },
  { width: 568, height: 320, words: 0.41 },
  { width: 768, height: 1024, words: 0.248 },
  { width: 390, height: 844, words: 0.304 },
  { width: 390, height: 664, words: 0.39 },
].map((screen) => ({ ...screen, foot: 110 / screen.height }));
type Screen = (typeof SCREENS)[number];

/**
 * What lies over the picture while Arlo asks about his skittles, measured in the running game, in pixels: where the free
 * part of the screen begins, right of his card and the words under it on a screen wider than high and under them on one
 * held upright, and where his answers begin.
 */
const ASKING = [
  { width: 844, height: 390, left: 316, top: 56, foot: 276 },
  { width: 667, height: 375, left: 252, top: 56, foot: 265 },
  { width: 568, height: 320, left: 252, top: 56, foot: 216 },
  { width: 1024, height: 768, left: 381, top: 56, foot: 640 },
  { width: 1280, height: 720, left: 396, top: 56, foot: 592 },
  { width: 390, height: 664, left: 0, top: 242, foot: 539 },
  { width: 390, height: 844, left: 0, top: 242, foot: 719 },
  { width: 768, height: 1024, left: 0, top: 242, foot: 896 },
];

/** The game's camera at `shot` on a screen of this shape, widening its view on an upright screen as the game does. */
const lens = (shot: ShotRuntime, width: number, height: number) => {
  const aspect = width / height;
  const fov = aspect < 1 ? CAMERA.fov + (CAMERA.portraitFov - CAMERA.fov) * Math.min(1, (1 - aspect) / 0.5) : CAMERA.fov;
  const camera = new THREE.PerspectiveCamera(fov, aspect, 0.3, 900);
  camera.position.set(shot.x, shot.y, shot.z);
  camera.lookAt(shot.lookX, shot.lookY, shot.lookZ);
  camera.updateMatrixWorld();
  return camera;
};

/** The same shot a seventh of the way nearer to what it looks at. */
const seventhNearer = (shot: ShotRuntime): ShotRuntime => ({
  ...shot,
  x: shot.x + (shot.lookX - shot.x) / 7,
  y: shot.y + (shot.lookY - shot.y) / 7,
  z: shot.z + (shot.lookZ - shot.z) / 7,
});

describe("the camera at Kart Skittles while a question about the skittles is asked", () => {
  const lane = CANYON_SKITTLES;
  const ground = lane.world.support(lane.start.x, lane.start.z);
  const down = { x: Math.sin(lane.start.yaw), z: Math.cos(lane.start.yaw) };
  const right = { x: -Math.cos(lane.start.yaw), z: Math.sin(lane.start.yaw) };
  /** How far down the lane from where the kart starts, and how far to the right of its middle line. */
  const along = (p: { x: number; z: number }) => (p.x - lane.start.x) * down.x + (p.z - lane.start.z) * down.z;
  const aside = (p: { x: number; z: number }) => (p.x - lane.start.x) * right.x + (p.z - lane.start.z) * right.z;

  /** The corners of the box round a skittle as it is drawn: standing, or lying where it fell. */
  const skittleBox = bounds(corners(buildSkittle()));
  const boxCorners = [skittleBox.min.x, skittleBox.max.x].flatMap((x) => [skittleBox.min.y, skittleBox.max.y].flatMap((y) => [skittleBox.min.z, skittleBox.max.z].map((z) => new THREE.Vector3(x, y, z))));
  const drawn = (pin: Skittle) => {
    const matrix = skittleMatrix(pin.x, ground, pin.z, pin.yaw, skittlePose(pin.fell ? "down" : "up", 10, 0), new THREE.Matrix4());
    return boxCorners.map((corner) => corner.clone().applyMatrix4(matrix));
  };

  /** The game played to its first question, with the wheel turned as `steer` has it all through the go. */
  const asked = (round: number, seed: number, steer: (t: number) => number): SkittlesState | null => {
    let state = startSkittles(round, seed, 0, lane);
    for (let t = 0; t < 40; t += 1 / 30) {
      state = tickSkittles(state, t + 1 / 30, state.phase === "go" ? { steer: steer(t), throttle: 1, brake: 0 } : IDLE, lane).state;
      if (state.phase === "ask") return state;
      if (state.phase === "pause") return null;
    }
    return null;
  };
  // Straight down the lane, with the wheel held over a little or a lot either way, weaving, and swerving late.
  const steers: ((t: number) => number)[] = [() => 0, () => 0.25, () => -0.25, () => 0.5, () => -0.5, () => 1, () => -1, (t) => Math.sin(t * 3), (t) => -Math.sin(t * 2), (t) => (t > 1.2 ? 0.8 : 0), (t) => (t > 1.2 ? -0.8 : 0)];
  const questions = [1, 2, 3].map((round) =>
    Array.from({ length: 24 }, (_, seed) => steers.map((steer) => asked(round, seed + 1, steer))).flat().filter((state): state is SkittlesState => state !== null),
  );

  it("is asked about skittles knocked down in every round, in many ways", () => {
    for (const asks of questions) expect(asks.length).toBeGreaterThan(20);
  });

  it("looks straight down the lane from over it, behind the nearest skittle, tipped well down to see over the ones still standing", () => {
    for (const state of questions.flat()) {
      const shot = skittleShot(state.pins, lane, 390, 844, newShot());
      const look = { x: shot.lookX, z: shot.lookZ };
      expect(along(shot)).toBeGreaterThan(0);
      expect(along(shot)).toBeLessThan(Math.min(...state.pins.map(along)) - 2);
      expect(aside(shot)).toBeCloseTo(aside(look), 6);
      expect(Math.abs(aside(shot))).toBeLessThan(lane.halfWidth);
      const tipped = Math.atan2(shot.y - shot.lookY, along(look) - along(shot));
      expect(tipped).toBeGreaterThan(0.55);
      expect(tipped).toBeLessThan(0.8);
    }
  });

  /** Whether some of a skittle would be under Arlo's card, his words or his answers, or off the screen. */
  const hidden = (shot: ShotRuntime, state: SkittlesState, { width, height, left, top, foot }: (typeof ASKING)[number]) => {
    const camera = lens(shot, width, height);
    return state.pins.filter((pin) =>
      drawn(pin).some((point) => {
        const seen = point.project(camera);
        const [x, y] = [((seen.x + 1) / 2) * width, ((1 - seen.y) / 2) * height];
        return x < left + 4 || x > width - 4 || y < top + 4 || y > foot - 4;
      }),
    );
  };

  it("shows every skittle, standing or fallen, clear of the friend's card, what he says, the plate and the answers, on every shape of screen", () => {
    for (const state of questions.flat()) {
      for (const screen of ASKING) {
        const shot = skittleShot(state.pins, lane, screen.width, screen.height, newShot());
        expect(hidden(shot, state, screen).length, `round ${state.round}, seed ${state.seed}, on ${screen.width}x${screen.height}`).toBe(0);
      }
    }
  });

  it("stands back no further than it needs to: a quarter nearer, some skittle would be out of the clear", () => {
    for (const asks of questions) {
      for (const screen of ASKING) {
        const cramped = asks.some((state) => {
          const shot = skittleShot(state.pins, lane, screen.width, screen.height, newShot());
          const nearer = { ...shot, x: shot.x + (shot.lookX - shot.x) / 4, y: shot.y + (shot.lookY - shot.y) / 4, z: shot.z + (shot.lookZ - shot.z) / 4 };
          return hidden(nearer, state, screen).length > 0;
        });
        expect(cramped, `round ${asks[0].round} on ${screen.width}x${screen.height}`).toBe(true);
      }
    }
  });

  it("shows the skittles as they stand, in a triangle upright on the screen, so that no row stands in front of the next", () => {
    for (const { width, height } of ASKING) {
      const standing = questions[0][0].pins;
      const camera = lens(skittleShot(standing, lane, width, height, newShot()), width, height);
      const across = (pin: { x: number; z: number }) => ((new THREE.Vector3(pin.x, ground, pin.z).project(camera).x + 1) / 2) * width;
      const [front, back] = [across(standing[0]), standing.slice(-4).map(across)];
      const middle = (Math.min(...back) + Math.max(...back)) / 2;
      expect(Math.abs(front - middle), `on ${width}x${height}`).toBeLessThan((Math.max(...back) - Math.min(...back)) / 8);
    }
  });

  it("shows a skittle big enough to be counted: at least 26 px high in the first two rounds, on every screen", () => {
    for (const state of [...questions[0], ...questions[1]]) {
      for (const { width, height } of ASKING) {
        const camera = lens(skittleShot(state.pins, lane, width, height, newShot()), width, height);
        for (const pin of state.pins) {
          const [foot, top] = [0, skittleBox.max.y].map((up) => new THREE.Vector3(pin.x, ground + up, pin.z).project(camera).y);
          expect(((top - foot) / 2) * height, `on ${width}x${height}`).toBeGreaterThan(26);
        }
      }
    }
  });

  it("frames a lane that runs any other way just the same, turned with it", () => {
    const flat = { ...lane, world: { ...lane.world, support: () => ground } };
    for (const state of [questions[0][0], questions[2][0], questions[2][5]]) {
      const shot = skittleShot(state.pins, flat, 844, 390, newShot());
      for (const turn of [0.4, 1.3, 2.5, -2, Math.PI]) {
        // Turned about where the kart starts, the way a kart turns as its yaw grows.
        const turned = (p: { x: number; z: number }) => {
          const dx = p.x - lane.start.x;
          const dz = p.z - lane.start.z;
          return { x: lane.start.x + dx * Math.cos(turn) + dz * Math.sin(turn), z: lane.start.z + dz * Math.cos(turn) - dx * Math.sin(turn) };
        };
        const other = skittleShot(state.pins.map(turned), { ...flat, start: { ...lane.start, yaw: lane.start.yaw + turn } }, 844, 390, newShot());
        const at = turned(shot);
        const look = turned({ x: shot.lookX, z: shot.lookZ });
        const label = `turned ${turn.toFixed(2)}`;
        expect(other.x, label).toBeCloseTo(at.x, 6);
        expect(other.z, label).toBeCloseTo(at.z, 6);
        expect(other.y, label).toBeCloseTo(shot.y, 6);
        expect(other.lookX, label).toBeCloseTo(look.x, 6);
        expect(other.lookZ, label).toBeCloseTo(look.z, 6);
        expect(other.lookY, label).toBeCloseTo(shot.lookY, 6);
      }
    }
  });

  it("frames the skittles where they were stood up, so that it holds still as they fall", () => {
    for (const state of questions.flat()) {
      const standing = state.pins.map((pin) => ({ ...pin, fell: 0 as const, yaw: 0 }));
      expect(skittleShot(state.pins, lane, 844, 390, newShot())).toEqual(skittleShot(standing, lane, 844, 390, newShot()));
    }
  });
});

describe("the camera while Milo drives at Arlo's skittles", () => {
  const lane = CANYON_SKITTLES;
  const skittleBox = bounds(corners(buildSkittle()));
  const kart = parkedKart(lane.start, CANYON_ROADS);
  const shotOn = ({ width, height }: { width: number; height: number }) => lookAside(chaseShot(kart, kart.yaw, CANYON_ROADS, newShot(), SKITTLE_SHOT), pastTheCard(width, height));
  const ground = lane.world.support(lane.start.x, lane.start.z);
  const goes = [1, 2, 3].flatMap((round) => Array.from({ length: 12 }, (_, seed) => startSkittles(round, seed + 1, 0, lane)));
  /** Where a point is on the screen, in pixels from its top left corner. */
  const onScreen = ({ width, height }: { width: number; height: number }) => {
    const camera = lens(shotOn({ width, height }), width, height);
    return (point: THREE.Vector3) => {
      const seen = point.clone().project(camera);
      return { x: ((seen.x + 1) / 2) * width, y: ((1 - seen.y) / 2) * height };
    };
  };
  /** A point of the kart, or of Milo in it: `x` across it, `y` up from the ground and `z` along it. */
  const place = { x: kart.x, y: kart.y, z: kart.z, yaw: kart.yaw, pitch: 0, roll: 0 };
  const onKart = (x: number, y: number, z: number) => {
    const at = placePoint(place, [x, y, z]);
    return new THREE.Vector3(at.x, at.y, at.z);
  };

  it("shows every skittle whole above the tips of Milo's ears from the start line, on every shape of screen", () => {
    for (const screen of ASKING) {
      const at = onScreen(screen);
      // Sitting in the kart, his ears reach 2 m up.
      const ears = Math.min(...[-0.42, 0.42].flatMap((x) => [-0.45, 0.45].map((z) => at(onKart(x, 2, KART_SEAT.z + z)).y)));
      for (const { pins } of goes) {
        for (const pin of pins) expect(at(new THREE.Vector3(pin.x, ground, pin.z)).y, `on ${screen.width}x${screen.height}`).toBeLessThan(ears - 16);
      }
    }
  });

  it("has none of them under Arlo's card or the plate", () => {
    for (const screen of ASKING) {
      const at = onScreen(screen);
      for (const { pins } of goes) {
        for (const pin of pins) {
          for (const side of [-skittleBox.max.x, skittleBox.max.x]) {
            const head = at(new THREE.Vector3(pin.x + side * Math.cos(kart.yaw), ground + skittleBox.max.y, pin.z - side * Math.sin(kart.yaw)));
            expect(head.x, `on ${screen.width}x${screen.height}`).toBeGreaterThan(screen.left);
            // On a phone held upright what he says as a set begins takes one line, less than his question later on.
            expect(head.y, `on ${screen.width}x${screen.height}`).toBeGreaterThan(screen.width < 500 ? 230 : screen.top);
          }
        }
      }
    }
  });

  it("looks straight down the lane but on the smallest phones, where the card comes to the middle of the screen", () => {
    for (const { width, height } of ASKING) {
      if (width === 568) expect(pastTheCard(width, height)).toBeGreaterThan(0.05);
      else expect(pastTheCard(width, height), `on ${width}x${height}`).toBeLessThan(0.02);
    }
    // However narrow the window, the kart stays clear of the pedals.
    for (let width = 340; width <= 568; width += 12) expect(pastTheCard(width, 320), `${width} wide`).toBeLessThanOrEqual(0.1);
    // To the left of the way it goes, and from the same place, as far off and as high.
    const straight = chaseShot(kart, kart.yaw, CANYON_ROADS, newShot(), SKITTLE_SHOT);
    const aside = lookAside({ ...straight }, 0.1);
    expect([aside.x, aside.y, aside.z, aside.lookY]).toEqual([straight.x, straight.y, straight.z, straight.lookY]);
    const way = (one: ShotRuntime) => Math.atan2(one.lookX - one.x, one.lookZ - one.z);
    expect(way(aside) - way(straight)).toBeCloseTo(0.1, 6);
    expect(Math.hypot(aside.lookX - aside.x, aside.lookZ - aside.z)).toBeCloseTo(Math.hypot(straight.lookX - straight.x, straight.lookZ - straight.z), 6);
  });

  it("has the whole kart in the picture, down to its back wheels, and clear of the pedals", () => {
    for (const screen of ASKING) {
      const at = onScreen(screen);
      for (const x of [-1, 1]) {
        const tyre = at(onKart(x * (KART_WHEELS.rear.x + KART_WHEELS.rear.width / 2), 0, KART_WHEELS.rear.z - KART_WHEELS.rear.radius));
        expect(tyre.y, `on ${screen.width}x${screen.height}`).toBeLessThan(screen.height * 0.95);
        expect(tyre.x).toBeGreaterThan(screen.width * 0.02);
        expect(tyre.x).toBeLessThan(screen.width * 0.98);
        // Brake begins 190 px from the right edge on a screen wider than high.
        if (screen.width > screen.height) expect(tyre.x, `on ${screen.width}x${screen.height}`).toBeLessThan(screen.width - 194);
      }
    }
  });
});

describe("the camera at Park It! while the kart stands still", () => {
  const course = CANYON_PARK;
  const inward = { x: Math.sin(course.bays[0].yaw), z: Math.cos(course.bays[0].yaw) };
  /** The corners of the patch of paint with the number on it, on the floor of every bay. */
  const patch = bounds(paintedIn(buildBayFloorNumber("100", "plain"), LOOK_PAINT.plain.board));
  const floors = course.bays.flatMap((_, bay) =>
    [patch.min.x, patch.max.x].flatMap((x) => [patch.min.z, patch.max.z].map((z) => standingAt(bayFloorSpot(bay))(new THREE.Vector3(x, 0, z)))),
  );
  const shotFor = ({ width, height }: Screen) => bayRowShot(course, width / height, newShot());
  /** The corners of the patches out of the clear between the friend's words and the foot of the screen. */
  const outOfClear = (shot: ShotRuntime, { width, height, words, foot }: Screen) => {
    const camera = lens(shot, width, height);
    return floors.filter((point) => {
      const seen = point.clone().project(camera);
      return Math.abs(seen.z) > 1 || seen.y > 1 - 2 * words - 0.04 || seen.y < -1 + 2 * foot + 0.04 || Math.abs(seen.x) > 0.9;
    });
  };

  it("shows the number on every bay's floor in the clear between the friend's words and the foot of the screen, on a wide screen, a sideways phone, an upright tablet and an upright phone", () => {
    for (const screen of SCREENS) expect(outOfClear(shotFor(screen), screen), `${screen.width}x${screen.height}`).toEqual([]);
  });

  it("looks up the bays the way a kart drives into them, at the middle of the row on its floor, from high over the apron and tipped well down to see the numbers flat on the floors", () => {
    const middle = { x: course.bays.reduce((sum, bay) => sum + bay.x, 0) / course.bays.length, z: course.bays.reduce((sum, bay) => sum + bay.z, 0) / course.bays.length };
    for (const screen of SCREENS) {
      const shot = shotFor(screen);
      const level = Math.hypot(shot.lookX - shot.x, shot.lookZ - shot.z);
      expect((shot.lookX - shot.x) / level).toBeCloseTo(inward.x, 6);
      expect((shot.lookZ - shot.z) / level).toBeCloseTo(inward.z, 6);
      expect(shot.lookX).toBeCloseTo(middle.x, 6);
      expect(shot.lookZ).toBeCloseTo(middle.z, 6);
      expect(shot.lookY).toBeCloseTo(course.world.support(middle.x, middle.z) + BAY_FLOOR_RISE, 6);
      // Out in front of every bay, over the apron.
      for (const bay of course.bays) expect((bay.x - shot.x) * inward.x + (bay.z - shot.z) * inward.z).toBeGreaterThan(bay.halfDepth + 2);
      const tipped = Math.atan2(shot.y - shot.lookY, level);
      expect(tipped).toBeGreaterThan(0.7);
      expect(tipped).toBeLessThan(1.05);
    }
  });

  it("stands back no further than it needs to on every shape of screen: a seventh nearer, some number would be out of the clear", () => {
    for (const screen of SCREENS) expect(outOfClear(seventhNearer(shotFor(screen)), screen).length, `${screen.width}x${screen.height}`).toBeGreaterThan(0);
  });

  it("gives the patches shares of the view that fit between the friend's words and the foot of every screen, the most crowded included", () => {
    // On a phone held upright, and on the small ones held sideways, the row is as wide as the screen and low, and takes far less than its share of the height.
    for (const { width, height, words, foot } of SCREENS.filter((screen) => screen.width > 700)) {
      const label = `${width}x${height}`;
      expect(ROW_SHOT.top, label).toBeLessThanOrEqual(1 - 2 * words - 0.04);
      expect(ROW_SHOT.bottom, label).toBeGreaterThanOrEqual(-1 + 2 * foot + 0.04);
      expect(ROW_SHOT.across, label).toBeLessThanOrEqual(0.9);
    }
  });

  it("keeps every patch inside those shares on any shape of screen, even a short wide window where the depth of the row and not its width decides how far back to stand, and fills one share to the brim", () => {
    for (const [width, height] of [[390, 844], [600, 800], [700, 700], [1280, 720], [844, 390], [1500, 500], [2000, 500], [2400, 480]]) {
      const camera = lens(bayRowShot(course, width / height, newShot()), width, height);
      // How much of its share of the view each corner takes up: across, above the middle or below it.
      const taken = floors.map((point) => {
        const seen = point.clone().project(camera);
        return Math.max(Math.abs(seen.x) / ROW_SHOT.across, seen.y > 0 ? seen.y / ROW_SHOT.top : seen.y / ROW_SHOT.bottom);
      });
      const label = `${width}x${height}`;
      expect(Math.max(...taken), label).toBeLessThan(1.0001);
      expect(Math.max(...taken), label).toBeGreaterThan(0.9999);
    }
  });

  it("stands further back on a narrower screen, to get the whole row across it", () => {
    const back = (width: number, height: number) => {
      const shot = bayRowShot(course, width / height, newShot());
      return Math.hypot(shot.x - shot.lookX, shot.y - shot.lookY, shot.z - shot.lookZ);
    };
    const [wide, sideways, tablet, upright] = [back(1280, 720), back(844, 390), back(768, 1024), back(390, 844)];
    expect(sideways).toBeLessThan(wide);
    expect(wide).toBeLessThan(tablet);
    expect(tablet).toBeLessThan(upright);
  });

  it("frames a car park that faces any other way just the same, turned with it", () => {
    const level = { ...course, world: { ...course.world, support: () => 2 } };
    const shot = bayRowShot(level, 16 / 9, newShot());
    for (const turn of [0.4, 1.3, 2.5, -2, Math.PI]) {
      // Turned about where the kart starts, the way a kart turns as its yaw grows.
      const turned = (p: { x: number; z: number }) => {
        const dx = p.x - course.start.x;
        const dz = p.z - course.start.z;
        return { x: course.start.x + dx * Math.cos(turn) + dz * Math.sin(turn), z: course.start.z + dz * Math.cos(turn) - dx * Math.sin(turn) };
      };
      const other = bayRowShot({ ...level, start: { ...course.start, yaw: course.start.yaw + turn }, bays: level.bays.map((bay) => ({ ...bay, ...turned(bay), yaw: bay.yaw + turn })) }, 16 / 9, newShot());
      const at = turned(shot);
      const look = turned({ x: shot.lookX, z: shot.lookZ });
      const label = `turned ${turn.toFixed(2)}`;
      expect(other.x, label).toBeCloseTo(at.x, 6);
      expect(other.z, label).toBeCloseTo(at.z, 6);
      expect(other.y, label).toBeCloseTo(shot.y, 6);
      expect(other.lookX, label).toBeCloseTo(look.x, 6);
      expect(other.lookZ, label).toBeCloseTo(look.z, 6);
      expect(other.lookY, label).toBeCloseTo(shot.lookY, 6);
    }
  });

  describe("when it is shown", () => {
    const standing = (more: Partial<ParkState>, speed = 0): ParkState => {
      const state = startPark(1, 3, 0, course);
      return { ...state, played: 20, since: 5, still: 0, ...more, kart: { ...state.kart, speed } };
    };

    it("as a game begins, and for a moment as each new sum is asked with the kart standing in the bay it was parked in", () => {
      expect(showsBayRow(startPark(1, 3, 0, course))).toBe(true);
      expect(showsBayRow(standing({ since: 20 }))).toBe(true);
      expect(showsBayRow(standing({ since: 20 - ROW_SHOT.stand / 2 }))).toBe(true);
      expect(showsBayRow(standing({ played: 2 * ROW_SHOT.stand, since: ROW_SHOT.stand }))).toBe(false);
    });

    it("once the kart has stood still a moment, and not before", () => {
      expect(showsBayRow(standing({ still: ROW_SHOT.stand }))).toBe(true);
      expect(showsBayRow(standing({ still: ROW_SHOT.stand + 30 }))).toBe(true);
      expect(showsBayRow(standing({ still: ROW_SHOT.stand - 0.1 }))).toBe(false);
      expect(showsBayRow(standing({ still: 0 }))).toBe(false);
    });

    it("never while the kart is moving, however slowly it creeps or however long it has been slow", () => {
      for (const speed of [ROW_SHOT.moving, -ROW_SHOT.moving, 0.8, -1.5, 4]) {
        expect(showsBayRow(standing({ still: 30 }, speed)), `at ${speed}`).toBe(false);
        expect(showsBayRow(standing({ since: 20, still: 30 }, speed)), `at ${speed}, just asked`).toBe(false);
      }
      expect(ROW_SHOT.stand).toBeGreaterThanOrEqual(1);
    });

    it("so in play: over the bays at the start, behind the kart as it drives off, and over the bays again once it has rolled to a stop", () => {
      let state = startPark(1, 3, 0, course);
      expect(showsBayRow(state)).toBe(true);
      const step = 1 / 30;
      let t = 0;
      for (; t < 0.6; t += step) state = tickPark(state, t + step, { steer: 0, throttle: 1, brake: 0 }, course).state;
      expect(showsBayRow(state)).toBe(false);
      for (; t < 8; t += step) state = tickPark(state, t + step, IDLE, course).state;
      expect(Math.abs(state.kart.speed)).toBeLessThan(0.01);
      expect(showsBayRow(state)).toBe(true);
    });
  });
});

describe("a kart's soft shadow, when the sun casts none", () => {
  // The flat square every soft shadow is drawn on: two metres across, its corners at (±1, 0, ±1) until the shadow's matrix places it.
  const SQUARE = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ] as const;
  const wheelsMiddle = (KART_WHEELS.front.z + KART_WHEELS.rear.z) / 2;
  const shadowOf = (place: Place, world: { support(x: number, z: number): number } = flat) => kartShadow(place, world, new THREE.Matrix4());
  const point = (matrix: THREE.Matrix4, u: number, v: number) => new THREE.Vector3(u, 0, v).applyMatrix4(matrix);
  const across = (matrix: THREE.Matrix4) => point(matrix, 1, 0).sub(point(matrix, 0, 0));
  const along = (matrix: THREE.Matrix4) => point(matrix, 0, 1).sub(point(matrix, 0, 0));
  const wide = KART_SHADOW.halfWidth + KART_SHADOW.fade;
  const long = KART_SHADOW.halfLength + KART_SHADOW.fade;

  it("lies on the ground under the middle of the kart's wheels, as long as the kart along its way and as wide as it across", () => {
    for (const yaw of [0, 0.7, -2.4, Math.PI]) {
      const shadow = shadowOf(kartPlace(kartAt(3, -4, yaw), flat));
      const middle = point(shadow, 0, 0);
      expect(middle.x).toBeCloseTo(3 + Math.sin(yaw) * wheelsMiddle, 9);
      expect(middle.z).toBeCloseTo(-4 + Math.cos(yaw) * wheelsMiddle, 9);
      expect(middle.y).toBeCloseTo(2 + BLOB_SHADOW_LIFT, 9);
      const ahead = along(shadow);
      expect(ahead.length()).toBeCloseTo(long, 9);
      expect(ahead.x / long).toBeCloseTo(Math.sin(yaw), 9);
      expect(ahead.z / long).toBeCloseTo(Math.cos(yaw), 9);
      expect(ahead.y).toBeCloseTo(0, 9);
      expect(across(shadow).length()).toBeCloseTo(wide, 9);
      expect(across(shadow).dot(ahead)).toBeCloseTo(0, 9);
    }
  });

  it("lies over the road's paint and the numbers on the bays' floors, so that none of them shows through it", () => {
    const ink = bounds(corners(buildBayFloorNumber("8", "plain"))).max.y;
    CANYON_PARK.bays.forEach((bay, i) => {
      const shadow = shadowOf(kartPlace(parkedKart(bay, CANYON_ROADS), CANYON_ROADS), CANYON_ROADS);
      for (const [u, v] of SQUARE) {
        const corner = point(shadow, u, v);
        expect(corner.y).toBeGreaterThan(PAINT_TOP + 0.002);
        expect(corner.y).toBeGreaterThan(bayFloorSpot(i).y + ink + 0.002);
      }
    });
  });

  it("tips with the ground under the kart just as the kart itself does, lying along it out to its corners", () => {
    // Ground rising to the north and to the east at once.
    const hill = { support: (x: number, z: number) => 2 - z * 0.25 + x * 0.1 };
    for (const yaw of [0, 0.5, Math.PI / 2, -2.2]) {
      const place = kartPlace(kartAt(1, 2, yaw, {}, hill), hill);
      const shadow = shadowOf(place, hill);
      const turned = new THREE.Quaternion().setFromEuler(new THREE.Euler(place.pitch, place.yaw, place.roll, "YXZ"));
      const turn = new THREE.Quaternion();
      shadow.decompose(new THREE.Vector3(), turn, new THREE.Vector3());
      expect(turn.angleTo(turned)).toBeLessThan(1e-6);
      const middle = point(shadow, 0, 0);
      expect(middle.y - hill.support(middle.x, middle.z)).toBeCloseTo(BLOB_SHADOW_LIFT, 9);
      for (const [u, v] of SQUARE) {
        const corner = point(shadow, u, v);
        const over = corner.y - hill.support(corner.x, corner.z);
        expect(over, `corner ${u}, ${v} facing ${yaw}`).toBeGreaterThan(BLOB_SHADOW_LIFT / 2);
        expect(over, `corner ${u}, ${v} facing ${yaw}`).toBeLessThan(BLOB_SHADOW_LIFT * 1.5);
      }
    }
  });

  it("stays flat on the ground under a kart in the air, however it is tipped, and grows smaller the higher it flies, as every soft shadow does", () => {
    for (const height of [0, 0.5, 2, 4, 9]) {
      const place = kartPlace(kartAt(5, 1, 0.4, { y: 2 + height, airborne: height > 0, speed: 12, lift: 3 }), flat);
      const shadow = shadowOf(place);
      const middle = point(shadow, 0, 0);
      expect(middle.x).toBeCloseTo(5 + Math.sin(0.4) * wheelsMiddle, 9);
      expect(middle.z).toBeCloseTo(1 + Math.cos(0.4) * wheelsMiddle, 9);
      for (const [u, v] of [...SQUARE, [0, 0]]) expect(point(shadow, u, v).y).toBeCloseTo(2 + BLOB_SHADOW_LIFT, 9);
      expect(along(shadow).length()).toBeCloseTo(long * blobSize(height), 9);
      expect(across(shadow).length()).toBeCloseTo(wide * blobSize(height), 9);
    }
    expect(blobSize(4)).toBeLessThan(blobSize(0.5));
  });

  it("is as dark as it gets out to the edges of every kart, its wheels and bumpers too, then fades away to nothing a little way beyond them", () => {
    const shadow = shadowOf(kartPlace(kartAt(0, 0, 0), flat));
    const inverse = shadow.clone().invert();
    // How dark the shadow is on the ground at (x, z), round a kart standing at the origin facing +z.
    const shadeAt = (x: number, z: number) => {
      const p = new THREE.Vector3(x, 2 + BLOB_SHADOW_LIFT, z).applyMatrix4(inverse);
      return Math.abs(p.x) > 1 || Math.abs(p.z) > 1 ? 0 : kartShade(p.x, p.z);
    };
    const { front, rear } = KART_WHEELS;
    for (const body of [buildKart("milo"), buildRacerKart("skip"), buildRacerKart("pepper"), buildRacerKart("monty")]) {
      // The kart's footprint: its body, and its wheels where they stand.
      const box = bounds(corners(body));
      const side = Math.max(box.max.x, -box.min.x, front.x + front.width / 2, rear.x + rear.width / 2);
      const nose = Math.max(box.max.z, front.z + front.radius);
      const tail = Math.min(box.min.z, rear.z - rear.radius);
      for (let i = 0; i <= 10; i++) {
        for (let j = 0; j <= 10; j++) expect(shadeAt(-side + (2 * side * i) / 10, tail + ((nose - tail) * j) / 10)).toBe(1);
      }
      const edges = [
        [side, 0, 1, 0],
        [-side, 0, -1, 0],
        [0, nose, 0, 1],
        [0, tail, 0, -1],
        [side, nose, Math.SQRT1_2, Math.SQRT1_2],
        [-side, tail, -Math.SQRT1_2, -Math.SQRT1_2],
      ] as const;
      for (const [x, z, dx, dz] of edges) {
        // Hugging the kart: already fading a hand's width past its edges, but still plain to see there.
        expect(shadeAt(x + dx * 0.08, z + dz * 0.08), `just past ${x}, ${z}`).toBeGreaterThan(0.4);
        expect(shadeAt(x + dx * 0.08, z + dz * 0.08), `just past ${x}, ${z}`).toBeLessThan(1);
        // Fading steadily and softly out from the kart to nothing, with no hard edge anywhere.
        let last = 1;
        for (let out = 0; out <= 0.6; out += 0.02) {
          const shade = shadeAt(x + dx * out, z + dz * out);
          expect(shade).toBeLessThanOrEqual(last + 1e-12);
          expect(last - shade, `${out.toFixed(2)} m past ${x}, ${z}`).toBeLessThan(0.2);
          last = shade;
        }
        expect(shadeAt(x + dx * 0.45, z + dz * 0.45), `well past ${x}, ${z}`).toBe(0);
      }
    }
  });

  it("is clear all round the edges of the square it is drawn on, so that its square outline never shows, and never darker than dark", () => {
    for (let i = 0; i <= 40; i++) {
      const t = -1 + i / 20;
      expect(kartShade(1, t)).toBe(0);
      expect(kartShade(-1, t)).toBe(0);
      expect(kartShade(t, 1)).toBe(0);
      expect(kartShade(t, -1)).toBe(0);
      for (let j = 0; j <= 40; j++) {
        const shade = kartShade(t, -1 + j / 20);
        expect(shade).toBeGreaterThanOrEqual(0);
        expect(shade).toBeLessThanOrEqual(1);
      }
    }
  });
});

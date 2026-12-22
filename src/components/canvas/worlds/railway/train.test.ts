import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { RAILWAY_GROUND } from "@/game/logic/railwaySite";
import { GAUGE } from "@/game/world/railway/tracks";
import { newCarry } from "../peaks/carry";
import { newShot } from "../peaks/shots";
import { ENGINES } from "./palette";
import { BORE } from "./landmarks";
import { RAIL_TOP } from "./rails";
import {
  buildArrow,
  buildAxle,
  buildClosed,
  buildCoach,
  buildCousin,
  buildEngine,
  buildGoodsCrate,
  buildGoodsTruck,
  buildParcel,
  buildPassenger,
  buildPlate,
  buildPointer,
  buildRods,
  buildSmallTruck,
  buildWhistleBoard,
  carryInCab,
  COACH,
  coachSeat,
  cratePlace,
  ENGINE_SIZE,
  engineShot,
  GOODS,
  rodPlace,
  SMALL_TRUCK,
} from "./train";

function boxOf(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

const models: Record<string, () => THREE.BufferGeometry> = {
  engine: () => buildEngine(ENGINES.milo),
  axle: buildAxle,
  rods: buildRods,
  cousin: buildCousin,
  coach: buildCoach,
  truck: buildSmallTruck,
  passenger: buildPassenger,
  goods: () => buildGoodsTruck({ body: "#ff0000", dark: "#880000" }),
  crate: buildGoodsCrate,
  plate: () => buildPlate("17"),
  sign: () => buildPlate("6", true),
  arrow: buildArrow,
  closed: buildClosed,
  parcel: buildParcel,
  board: buildWhistleBoard,
  pointer: buildPointer,
};

describe("what runs on the rails", () => {
  it.each(Object.keys(models))("the %s is made of real, painted faces, with everything the shared materials read", (name) => {
    const geometry = models[name]();
    const { position, color, normal } = geometry.attributes;
    expect(position.count).toBeGreaterThan(10);
    expect(color.count).toBe(position.count);
    expect(normal.count).toBe(position.count);
    for (const value of position.array) expect(Number.isFinite(value)).toBe(true);
    expect((geometry.index?.count ?? position.count) / 3).toBeLessThan(4500);
  });

  it("keeps the engine within the room it says it takes, and through the tunnel with room to spare", () => {
    const box = boxOf(models.engine());
    expect(box.max.z).toBeLessThan(ENGINE_SIZE.front + 0.1);
    expect(box.min.z).toBeGreaterThan(-ENGINE_SIZE.back - 0.1);
    expect(box.max.x).toBeLessThanOrEqual(ENGINE_SIZE.half + 0.05);
    expect(RAIL_TOP + box.max.y).toBeLessThan(BORE.top - 1);
  });

  it("stands its wheels on the rails", () => {
    const box = boxOf(buildAxle());
    expect(ENGINE_SIZE.wheel + box.min.y).toBeCloseTo(0, 1);
    expect(box.max.x).toBeGreaterThan(GAUGE / 2);
    for (const build of [buildCoach, buildSmallTruck]) expect(Math.abs(boxOf(build()).min.y)).toBeLessThan(0.03);
  });

  it("carries the rods round with the wheels", () => {
    const place = { y: 0, z: 0 };
    expect(rodPlace(0, place)).toEqual({ y: ENGINE_SIZE.wheel + ENGINE_SIZE.crank, z: 0 });
    // A quarter of a turn forward takes the pin from the top to the front.
    rodPlace(Math.PI / 2, place);
    expect(place.z).toBeCloseTo(ENGINE_SIZE.crank);
    expect(place.y).toBeCloseTo(ENGINE_SIZE.wheel);
  });
});

describe("a seat for everyone", () => {
  it("has ten seats in a coach, apart from each other and inside it", () => {
    const seats = Array.from({ length: COACH.seats }, (_, i) => coachSeat(i));
    expect(seats).toHaveLength(10);
    seats.forEach(([x, , z], i) => {
      expect(Math.abs(x)).toBeLessThan(COACH.half - 0.15);
      expect(Math.abs(z)).toBeLessThan(COACH.pitch / 2 - 0.2);
      for (let j = 0; j < i; j++) expect(Math.hypot(seats[j][0] - x, seats[j][2] - z)).toBeGreaterThan(0.35);
    });
  });

  it("makes a coach and a truck no longer than the place they take in a train", () => {
    for (const [build, { pitch }] of [[buildCoach, COACH], [buildSmallTruck, SMALL_TRUCK]] as const) {
      const box = boxOf(build());
      expect(box.max.z - box.min.z).toBeLessThan(pitch + 0.1);
    }
  });

  it("puts nine crates side by side in a goods truck, inside its boards", () => {
    const crate = boxOf(buildGoodsCrate());
    for (let i = 0; i < 9; i++) {
      const [x, , z] = cratePlace(i);
      expect(Math.abs(x) + crate.max.x).toBeLessThan(GOODS.half);
      expect(Math.abs(z) + crate.max.z).toBeLessThan(GOODS.half);
      for (let j = 0; j < i; j++) expect(Math.hypot(cratePlace(j)[0] - x, cratePlace(j)[2] - z)).toBeGreaterThan(0.42);
    }
  });
});

describe("Milo at the levers", () => {
  it("sits him on the seat whichever way the engine faces, with a paw on each lever", () => {
    for (const yaw of [0, 1.2, -2.6]) {
      const carry = carryInCab({ x: 5, z: -3, yaw, sway: 0.05, speed: 4 }, newCarry());
      expect(carry.pose).toBe("sit");
      expect(carry.yaw).toBe(yaw);
      expect(carry.roll).toBe(0.05);
      expect(Math.hypot(carry.x - 5, carry.z + 3)).toBeCloseTo(Math.abs(ENGINE_SIZE.seat.z));
      // Behind the middle, not in front of it.
      expect((carry.x - 5) * Math.sin(yaw) + (carry.z + 3) * Math.cos(yaw)).toBeLessThan(0);
      expect(carry.y).toBeCloseTo(RAIL_TOP + ENGINE_SIZE.seat.y);
      expect(carry.grips[0][0]).toBeCloseTo(-carry.grips[1][0]);
      expect(carry.grips[0][2]).toBeGreaterThan(0);
    }
  });

  it("looks at the engine from behind and above", () => {
    const shot = engineShot({ x: 0, z: 38 }, Math.PI / 2, RAILWAY_GROUND, newShot());
    expect(shot.x).toBeLessThan(-4);
    expect(shot.y).toBeGreaterThan(RAIL_TOP + 2.4);
    expect(shot.lookX).toBeGreaterThan(0);
  });
});

/**
 * How the mountain carries Milo: standing in a cable-car cabin, sitting on
 * his sled, riding on Skye's back and climbing the rock. Each fills in the
 * shared carry the controller and Milo's animation read: where he is, how
 * he is turned, how he holds himself and where his paws hold on, worked out
 * from the same maths the scene draws the cabin, the sled, Skye and the
 * holds with, so he always sits exactly on them.
 */
import { CLIMB, type ClimbState } from "@/game/logic/abcClimb";
import type { CarryGrip, CarryRuntime } from "@/game/state/runtime";
import type { Point3 } from "@/game/world/types";
import { ARMS_UP } from "../../characters/miloRide";
import { SKYE_AIR, SLED_HANDS, SLED_SEAT } from "./creatures";
import { climberGrips, climberPlace, LEDGE, localPoint, seatOn, type Place } from "./rides";

/** About how fast he slides back down the face on his bottom, for the wind in his ears. */
const SLIDE_SPEED = LEDGE.y / CLIMB.slideTime;

export function newCarry(): CarryRuntime {
  return { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, pose: "stand", steer: 0, speed: 0, grips: [[0, 0, 0], [0, 0, 0]] };
}

function setGrip(grip: CarryGrip, x: number, y: number, z: number): void {
  grip[0] = x;
  grip[1] = y;
  grip[2] = z;
}

/** Both paws on the same place either side of him: `[x, y, z]` for the one on his +x side, mirrored for the other. */
function setBothSides(carry: CarryRuntime, [x, y, z]: readonly [number, number, number]): void {
  setGrip(carry.grips[0], -x, y, z);
  setGrip(carry.grips[1], x, y, z);
}

function setPlace(carry: CarryRuntime, place: Place): void {
  carry.x = place.x;
  carry.y = place.y;
  carry.z = place.z;
  carry.yaw = place.yaw;
  carry.pitch = place.pitch;
  carry.roll = place.roll;
}

/** Standing in the middle of the floor of his cabin, facing the way it goes. */
export function carryInCabin(cabin: Point3 & { facing: number }, out: CarryRuntime): CarryRuntime {
  setPlace(out, { x: cabin.x, y: cabin.y, z: cabin.z, yaw: cabin.facing, pitch: 0, roll: 0 });
  out.pose = "stand";
  out.steer = 0;
  out.speed = 0;
  setBothSides(out, [0, 0, 0]);
  return out;
}

/** Sitting on his sled wherever it is drawn, both paws on its rope, leaning with the steering. */
export function carryOnSled(sled: Place, speed: number, steer: number, out: CarryRuntime): CarryRuntime {
  setPlace(out, seatOn(sled, [0, SLED_SEAT.y, SLED_SEAT.z]));
  out.pose = "sit";
  out.steer = steer;
  out.speed = speed;
  const [x, y, z] = SLED_HANDS.milo;
  setBothSides(out, [x, y - SLED_SEAT.y, z - SLED_SEAT.z]);
  return out;
}

/** Riding on Skye's back wherever she is drawn, holding the feathers at the bottom of her neck. */
export function carryOnSkye(skye: Place, speed: number, out: CarryRuntime): CarryRuntime {
  setPlace(out, seatOn(skye, SKYE_AIR.seat));
  out.pose = "ride";
  out.steer = 0;
  out.speed = speed;
  setBothSides(out, SKYE_AIR.grip);
  return out;
}

/**
 * On the climbing rock: holding its holds and then the boards of the deck
 * at its top while he climbs, standing at its foot or on the deck, and
 * sliding back down on his bottom with his arms up in the air.
 */
export function carryOnRock(state: ClimbState, now: number, out: CarryRuntime): CarryRuntime {
  const place = climberPlace(state, now);
  setPlace(out, place);
  out.pose = place.pose;
  out.steer = 0;
  out.speed = place.pose === "sit" ? SLIDE_SPEED : 0;
  const grips = climberGrips(state, now);
  if (grips) {
    for (const i of [0, 1]) {
      const [x, y, z] = localPoint(place, grips[i]);
      setGrip(out.grips[i], x, y, z);
    }
  } else if (place.pose === "sit") {
    for (const i of [0, 1]) setGrip(out.grips[i], ARMS_UP[i][0], ARMS_UP[i][1], ARMS_UP[i][2]);
  } else {
    setBothSides(out, [0, 0, 0]);
  }
  return out;
}

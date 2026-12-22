import { describe, expect, it } from "vitest";
import type { MoveInput } from "@/game/input/input";
import { driveFor, holdDirection, newPick, pressesFor, steerFor, type PressKeys } from "./actionInput";
import { IDLE } from "./kart";

const move = (x: number, y: number): MoveInput => ({ x, y, magnitude: Math.min(1, Math.hypot(x, y)) });

describe("steering the mountain's games", () => {
  it("steers the sled left and right with the stick or the arrow keys", () => {
    expect(steerFor("racing", move(-1, 0), false)).toBe(-1);
    expect(steerFor("racing", move(1, 0), false)).toBe(1);
    expect(steerFor("racing", move(0.4, 0.9), false)).toBe(0.4);
    // Forward and the jump button do nothing on a sled.
    expect(steerFor("racing", move(0, 1), true)).toBe(0);
  });

  it("steers Skye up and down, and the jump button lifts her too", () => {
    expect(steerFor("flying", move(0, 1), false)).toBe(1);
    expect(steerFor("flying", move(0, -1), false)).toBe(-1);
    expect(steerFor("flying", move(0, 0), true)).toBe(1);
    expect(steerFor("flying", move(0, -1), true)).toBe(0);
    expect(steerFor("flying", move(0, 1), true)).toBe(1);
    // Left and right do nothing in the sky: she follows her loop.
    expect(steerFor("flying", move(1, 0), false)).toBe(0);
  });

  it("does not steer the climb or the round-up", () => {
    expect(steerFor("climbing", move(1, 1), true)).toBe(0);
    expect(steerFor("herding", move(1, 1), true)).toBe(0);
  });
});

describe("picking a hold on the climbing rock", () => {
  it("reads left, up and right as the three holds of a row, left to right", () => {
    expect(holdDirection(move(-1, 0))).toBe(0);
    expect(holdDirection(move(0, 1))).toBe(1);
    expect(holdDirection(move(1, 0))).toBe(2);
    // Mostly sideways counts as sideways.
    expect(holdDirection(move(0.8, 0.5))).toBe(2);
    expect(holdDirection(move(-0.6, 0.55))).toBe(0);
  });

  it("ignores a gentle nudge, and down", () => {
    expect(holdDirection(move(0.3, 0))).toBeNull();
    expect(holdDirection(move(0, 0))).toBeNull();
    expect(holdDirection(move(0, -1))).toBeNull();
  });

  it("picks once for each push, not again for as long as it is held", () => {
    expect(newPick(2, null, false)).toBe(2);
    expect(newPick(2, 2, false)).toBeNull();
    expect(newPick(0, 2, false)).toBe(0);
    expect(newPick(null, 0, false)).toBeNull();
  });

  it("picks the middle hold for a press of the jump button", () => {
    expect(newPick(null, null, true)).toBe(1);
    expect(newPick(1, 1, true)).toBe(1);
    // A push and a press at once: the push wins.
    expect(newPick(0, null, true)).toBe(0);
  });
});

describe("driving a kart", () => {
  const NO_KEYS = { up: false, down: false, left: false, right: false };
  const CENTRE = { x: 0, y: 0 };
  const keys = (...held: (keyof typeof NO_KEYS)[]) => ({ ...NO_KEYS, ...Object.fromEntries(held.map((key) => [key, true])) });

  it("leaves the pedals and the wheel alone while nothing is pressed", () => {
    expect(driveFor(NO_KEYS, CENTRE, false)).toEqual(IDLE);
  });

  it("takes forward as the go pedal, back as the brake, and left and right as the wheel", () => {
    expect(driveFor(keys("up"), CENTRE, false)).toEqual({ steer: 0, throttle: 1, brake: 0 });
    expect(driveFor(keys("down"), CENTRE, false)).toEqual({ steer: 0, throttle: 0, brake: 1 });
    expect(driveFor(keys("left"), CENTRE, false)).toEqual({ steer: -1, throttle: 0, brake: 0 });
    expect(driveFor(keys("right"), CENTRE, false)).toEqual({ steer: 1, throttle: 0, brake: 0 });
    // Left and right together cancel out, as on a stick.
    expect(driveFor(keys("left", "right"), CENTRE, false).steer).toBe(0);
  });

  it("reads the joystick the same way, as gently as it is pushed", () => {
    expect(driveFor(NO_KEYS, { x: 0.5, y: 0.6 }, false)).toEqual({ steer: 0.5, throttle: 0.6, brake: 0 });
    expect(driveFor(NO_KEYS, { x: -1, y: -0.4 }, false)).toEqual({ steer: -1, throttle: 0, brake: 0.4 });
  });

  it("goes flat out and steers hard at once: the wheel and the pedals do not share one push, as walking does", () => {
    expect(driveFor(keys("up", "right"), CENTRE, false)).toEqual({ steer: 1, throttle: 1, brake: 0 });
    expect(driveFor(NO_KEYS, { x: -1, y: 1 }, false)).toEqual({ steer: -1, throttle: 1, brake: 0 });
    expect(driveFor(keys("down", "left"), CENTRE, false)).toEqual({ steer: -1, throttle: 0, brake: 1 });
  });

  it("adds the keys and the stick together, and never asks for more than all the way", () => {
    expect(driveFor(keys("right"), { x: 0.7, y: 0 }, false).steer).toBe(1);
    expect(driveFor(keys("left"), { x: 0.4, y: 0 }, false).steer).toBeCloseTo(-0.6, 10);
    expect(driveFor(keys("up"), { x: 0, y: 0.8 }, false).throttle).toBe(1);
    expect(driveFor(keys("down"), { x: 0, y: -0.8 }, false).brake).toBe(1);
    // A stick pushed past its rim is still only all the way.
    expect(driveFor(NO_KEYS, { x: 3, y: 5 }, false)).toEqual({ steer: 1, throttle: 1, brake: 0 });
    expect(driveFor(NO_KEYS, { x: -3, y: -5 }, false)).toEqual({ steer: -1, throttle: 0, brake: 1 });
  });

  it("brakes with the jump key or button too, whatever else is held", () => {
    expect(driveFor(NO_KEYS, CENTRE, true)).toEqual({ steer: 0, throttle: 0, brake: 1 });
    expect(driveFor(keys("right"), { x: 0, y: -0.3 }, true)).toEqual({ steer: 1, throttle: 0, brake: 1 });
    // Held with the go pedal, both are pressed: the kart itself lets the brake win.
    expect(driveFor(keys("up"), CENTRE, true)).toEqual({ steer: 0, throttle: 1, brake: 1 });
  });

  it("leaves Space off the digger's brake in Digger Dig, where it scoops, and brakes with it everywhere else", () => {
    expect(driveFor(keys("up"), CENTRE, true, "digging")).toEqual({ steer: 0, throttle: 1, brake: 0 });
    expect(driveFor(NO_KEYS, CENTRE, true, "digging")).toEqual(IDLE);
    // Back is the brake there as anywhere.
    expect(driveFor(keys("down"), CENTRE, true, "digging").brake).toBe(1);
    expect(driveFor(NO_KEYS, { x: 0, y: -0.5 }, true, "digging").brake).toBe(0.5);
    // On the new road, about the town and in the canyon's games, the jump key brakes as ever.
    for (const game of ["bridging", "laps", "skittles", null, undefined] as const) {
      expect(driveFor(keys("up"), CENTRE, true, game), `${game}`).toEqual({ steer: 0, throttle: 1, brake: 1 });
    }
  });

  it("presses both pedals when forward and back are held together, which the kart takes as braking", () => {
    expect(driveFor(keys("up", "down"), CENTRE, false)).toEqual({ steer: 0, throttle: 1, brake: 1 });
    // A key one way and the stick the other: both pedals as far as each is pushed.
    expect(driveFor(keys("up"), { x: 0, y: -0.5 }, false)).toEqual({ steer: 0, throttle: 1, brake: 0.5 });
    expect(driveFor(keys("down"), { x: 0, y: 0.5 }, false)).toEqual({ steer: 0, throttle: 0.5, brake: 1 });
  });
});

describe("pressing the town's machine buttons with the keys", () => {
  const NONE: PressKeys = { left: false, right: false, up: false, down: false, jump: false };
  const held = (...keys: (keyof PressKeys)[]): PressKeys => ({ ...NONE, ...Object.fromEntries(keys.map((key) => [key, true])) });

  it("makes one press of a key held down", () => {
    expect(pressesFor("stacking", held("right"), NONE)).toEqual(["right"]);
    // Held on, frame after frame, it makes no more presses however long it is held.
    expect(pressesFor("stacking", held("right"), held("right"))).toEqual([]);
    expect(pressesFor("piping", held("jump"), held("jump"))).toEqual([]);
    // Let go, it makes none; pressed again, it makes one again.
    expect(pressesFor("stacking", NONE, held("right"))).toEqual([]);
    expect(pressesFor("stacking", held("right"), NONE)).toEqual(["right"]);
    // A second key going down while the first is held is a press of its own.
    expect(pressesFor("weighing", held("up", "down"), held("up"))).toEqual(["down"]);
  });

  it("presses Lower with Space at the crane, Let go at the ramp, Turn at the pipes and Scoop at the digger", () => {
    const space = held("jump");
    expect(pressesFor("stacking", space, NONE)).toEqual(["down"]);
    expect(pressesFor("rolling", space, NONE)).toEqual(["go"]);
    expect(pressesFor("piping", space, NONE)).toEqual(["go"]);
    expect(pressesFor("digging", space, NONE)).toEqual(["scoop"]);
    // The scale has only its buttons for more bricks and fewer, and the planks are tapped.
    expect(pressesFor("weighing", space, NONE)).toEqual([]);
    expect(pressesFor("bridging", space, NONE)).toEqual([]);
  });

  it("presses the arrows each machine has: the crane's left, right and down, the scale's and the ramp's up and down, and all four at the pipes", () => {
    const arrows = held("left", "right", "up", "down");
    expect(pressesFor("stacking", arrows, NONE)).toEqual(["left", "right", "down"]);
    expect(pressesFor("weighing", arrows, NONE)).toEqual(["up", "down"]);
    expect(pressesFor("rolling", arrows, NONE)).toEqual(["up", "down"]);
    expect(pressesFor("piping", arrows, NONE)).toEqual(["left", "right", "up", "down"]);
    // In the digger the arrows drive: they are no presses.
    expect(pressesFor("digging", arrows, NONE)).toEqual([]);
    expect(pressesFor("bridging", arrows, NONE)).toEqual([]);
    // Nor in the other worlds' games, which read the keys their own way.
    for (const id of ["racing", "flying", "climbing", "herding", "laps", "gates", "jumps", "parcels", "parking", "skittles"] as const) {
      expect(pressesFor(id, held("left", "right", "up", "down", "jump"), NONE), id).toEqual([]);
    }
  });

  it("lowers the hook once when down and Space go down together", () => {
    expect(pressesFor("stacking", held("down", "jump"), NONE)).toEqual(["down"]);
    expect(pressesFor("piping", held("right", "jump"), NONE)).toEqual(["right", "go"]);
  });
});

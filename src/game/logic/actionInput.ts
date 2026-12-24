/**
 * How a child steers the mountain's games, with the joystick, the arrow keys
 * or the buttons on screen: left and right on the sled; up and down on Skye's
 * back, where the jump button lifts her too; and on the climbing rock a push
 * left, up or right for the three holds of each row, or jump for the middle.
 * How the same keys, stick and buttons drive a kart in Turbo Canyon and the
 * digger in Builder's Town, and the hover racer in Cogwheel City; and how the
 * keys press the buttons of the town's machines.
 */
import type { MoveInput } from "@/game/input/input";
import type { ActionGameId } from "@/game/world/types";
import type { AnyPress } from "./activities";
import type { HoverInput } from "./hover";
import type { KartInput } from "./kart";
import type { PonyInput } from "./pony";
import type { EngineInput } from "./railEngine";

/** How far the stick has to be pushed to pick a hold. */
export const PICK_PUSH = 0.5;

const clamp1 = (value: number) => Math.max(-1, Math.min(1, value));

/** The steering a game is given this frame: the sled's -1 left to 1 right, or Skye's -1 down to 1 up. */
export function steerFor(id: ActionGameId, move: MoveInput, jumpHeld: boolean): number {
  switch (id) {
    case "racing":
      return clamp1(move.x);
    case "flying":
      return clamp1(move.y + (jumpHeld ? 1 : 0));
    default:
      return 0;
  }
}

/** Which hold the stick or the keys point at: 0 the left one, 1 the one above, 2 the right one; or none. */
export function holdDirection(move: MoveInput): 0 | 1 | 2 | null {
  if (move.magnitude < PICK_PUSH) return null;
  if (Math.abs(move.x) >= Math.abs(move.y)) return move.x < 0 ? 0 : 2;
  return move.y > 0 ? 1 : null;
}

/**
 * The hold picked this frame: the one pointed at, if it was not already
 * pointed at the frame before; otherwise the middle one for a press of jump.
 */
export function newPick(now: 0 | 1 | 2 | null, before: 0 | 1 | 2 | null, jumped: boolean): number | null {
  if (now !== null && now !== before) return now;
  return jumped ? 1 : null;
}

/** The four ways of the arrow keys, each held or not. */
export interface DriveKeys {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

/**
 * A kart's wheel and pedals this frame, from the arrow keys and from the
 * stick, which the buttons on screen push too: left and right turn the
 * wheel, forward is the go pedal and back is the brake, as far as each is
 * pushed. The jump key or button is a brake as well, but for in Digger Dig,
 * where it is the digger's Scoop. The wheel and the pedals do not share one
 * push, as the two ways of walking do: going flat out and steering hard at
 * once is what two thumbs are for.
 */
export function driveFor(keys: DriveKeys, stick: { x: number; y: number }, brakeHeld: boolean, game?: ActionGameId | null): KartInput {
  const jumpBrakes = brakeHeld && game !== "digging";
  return {
    steer: clamp1((keys.right ? 1 : 0) - (keys.left ? 1 : 0) + stick.x),
    throttle: Math.min(1, (keys.up ? 1 : 0) + Math.max(0, stick.y)),
    brake: Math.min(1, (keys.down || jumpBrakes ? 1 : 0) + Math.max(0, -stick.y)),
  };
}

/**
 * The steam engine's levers this frame, from the same keys, stick and buttons:
 * forward is Go, back is the brake, left and right push the lever for the
 * points ahead, and the jump key or button pulls the whistle's cord.
 */
export function leversFor(keys: DriveKeys, stick: { x: number; y: number }, whistleHeld: boolean): EngineInput {
  return { ...driveFor(keys, stick, false), whistle: whistleHeld };
}

/** The hover racer's wheel, pedals and Hop this frame: driven as a kart is, but for the jump key or button, which makes it hop. */
export function hoverFor(keys: DriveKeys, stick: { x: number; y: number }, hopHeld: boolean): HoverInput {
  return { ...driveFor(keys, stick, false), hop: hopHeld };
}

/** Domino's reins this frame, from the same keys, stick and buttons: forward asks her on, back is Whoa, and the jump key or button asks for a jump. */
export function reinsFor(keys: DriveKeys, stick: { x: number; y: number }, jumpHeld: boolean): PonyInput {
  return { ...driveFor(keys, stick, false), jump: jumpHeld };
}

/** The arrow keys and the jump key, each held or not; and the two keys that turn a tile and take the next on the fair's stage. */
export interface PressKeys {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  turn?: boolean;
  next?: boolean;
}

/**
 * Which button of each town game a key presses: the crane's levers, with
 * Space to lower the hook; the scale's buttons for a brick more or less; the
 * ramp's higher and lower, with Space to let the barrel go; the pipe yard's
 * arrows, with Space to turn a pipe; and Scoop in the digger, whose arrows
 * drive it. In the railway's games the arrows couple coaches and trucks, pick
 * a siding, turn the clock and lay the plan, and Space is Go. On the harbour's
 * quay the arrows go along what there is to choose from and put things down or
 * take them back, and Space is the big button; and so they do in Cogwheel
 * City, but that Iris's mirrors are turned by holding left or right. A game
 * with no keys here takes no presses from them.
 */
const PRESS_KEYS: Partial<Record<ActionGameId, Partial<Record<keyof PressKeys, AnyPress>>>> = {
  stacking: { left: "left", right: "right", down: "down", jump: "down" },
  weighing: { up: "up", down: "down" },
  rolling: { up: "up", down: "down", jump: "go" },
  piping: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  digging: { jump: "scoop" },
  coupling: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  shunting: { left: "left", right: "right", jump: "go" },
  chiming: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  routing: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  paying: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  sharing: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  mooring: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  tallying: { left: "left", right: "right", jump: "go" },
  planting: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  doubling: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  mirroring: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  slicing: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  drumming: { left: "left", right: "right", up: "up", jump: "go" },
  coding: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  gearing: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  wiring: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  beaming: { up: "up", down: "down", jump: "go" },
  sifting: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  spelling: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  rhyming: { left: "left", right: "right", jump: "go" },
  telling: { left: "left", right: "right", jump: "go" },
  shelving: { left: "left", right: "right", jump: "go" },
  coasting: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  putting: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  tossing: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  wheeling: { left: "left", right: "right", up: "up", down: "down", jump: "go" },
  tiling: { left: "left", right: "right", up: "up", down: "down", jump: "go", turn: "turn", next: "next" },
  landing: { left: "left", right: "right", jump: "go" },
  balancing: { left: "left", right: "right", jump: "go" },
};

/** The order presses come in when keys go down together. */
const KEY_ORDER: readonly (keyof PressKeys)[] = ["left", "right", "up", "down", "jump", "turn", "next"];

/**
 * The buttons pressed this frame in one of the town's games: one press for
 * each key that has just gone down, and none more however long it is held.
 * Two keys going down together for the same button press it once.
 */
export function pressesFor(id: ActionGameId, keys: PressKeys, before: PressKeys): AnyPress[] {
  const buttons = PRESS_KEYS[id];
  if (!buttons) return [];
  const presses: AnyPress[] = [];
  for (const key of KEY_ORDER) {
    const press = buttons[key];
    if (press && keys[key] && !before[key] && !presses.includes(press)) presses.push(press);
  }
  return presses;
}

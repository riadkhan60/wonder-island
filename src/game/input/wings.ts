/**
 * How a child flies Shimmer. With the keys: up is forward, left and right
 * turn, Space goes up and down goes down. With two thumbs: the stick goes
 * forward, back and round, and two big buttons go up and down. The up button
 * holds the jump key's own switch; the down button has this one.
 */
import type { FlightHands } from "@/game/logic/dragonflyFlight";
import type { InputState } from "./input";

/** Whether the button that goes down is held on a touch screen. */
export const wings = { sinkHeld: false };

const clamp1 = (value: number) => Math.max(-1, Math.min(1, value));

/** The stick has to be pushed this far before she turns or goes, so a thumb resting on it does nothing. */
const REST = 0.12;
const pushed = (value: number) => (Math.abs(value) < REST ? 0 : value);

/** The child's hands this frame. */
export function flightHands({ keys, stick, jumpHeld }: Pick<InputState, "keys" | "stick" | "jumpHeld">, sinkHeld = wings.sinkHeld): FlightHands {
  return {
    go: clamp1((keys.up ? 1 : 0) + pushed(stick.y)),
    turn: clamp1((keys.right ? 1 : 0) - (keys.left ? 1 : 0) + pushed(stick.x)),
    lift: (jumpHeld ? 1 : 0) - (keys.down || sinkHeld ? 1 : 0),
  };
}

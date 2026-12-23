import { gameEvents } from "./events";

/**
 * Presses something in the game that is on, be it a button, a key or a thing
 * in the scene. What comes of a press has a sound of its own; one that nothing
 * comes of, or that only moves what is picked out, is answered with a soft tap.
 */
export function answered(press: () => void): void {
  let heard = false;
  const off = gameEvents.on("activity-event", () => {
    heard = true;
  });
  press();
  off();
  if (!heard) gameEvents.emit("ui-tap", {});
}

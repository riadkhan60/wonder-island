/**
 * Whether the player is using fingers: either the device's main pointer is a
 * touch screen, or a touch has been seen during this visit (laptops with touch
 * screens). Decides whether the joystick or the keyboard hints show, and
 * whether a button or a key is spoken of.
 */
let touchSeen = false;

const mainPointer = () => window.matchMedia?.("(pointer: coarse)");

/** Tells of every change, and sees the first touch. */
export function watchTouchMode(onChange: () => void): () => void {
  const coarse = mainPointer();
  const onPointer = (event: PointerEvent) => {
    if (touchSeen || event.pointerType !== "touch") return;
    touchSeen = true;
    onChange();
  };
  coarse?.addEventListener("change", onChange);
  window.addEventListener("pointerdown", onPointer, true);
  return () => {
    coarse?.removeEventListener("change", onChange);
    window.removeEventListener("pointerdown", onPointer, true);
  };
}

/** Fingers are what most children have: so it is where there is no window to ask. */
export const isTouchMode = (): boolean => typeof window === "undefined" || touchSeen || (mainPointer()?.matches ?? false);

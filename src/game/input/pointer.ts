/**
 * Mouse, touch and wheel on the 3D view: drag to look around, pinch or scroll
 * to zoom. Feeds the shared input state; the camera reads it each frame. A
 * short press that stays where it is means whoever stands there. A thumb that
 * lands where the stick may be has the stick, and does not look round.
 */
import { gameEvents } from "@/game/state/events";
import { input } from "./input";
import { createOrbitGesture } from "./orbitGesture";
import { createStillPress } from "./stillPress";
import { thumbs } from "./thumbStick";

/** Wires camera gestures to an element. Returns a cleanup function. */
export function bindCameraPointer(element: HTMLElement): () => void {
  const gesture = createOrbitGesture();
  const press = createStillPress();
  // The stick's thumb has a press of its own: it may tap somebody as well, and is no second finger to one that does.
  const thumb = createStillPress();

  const onDown = (event: PointerEvent) => {
    // Left or right mouse button, any finger, any pen.
    if (event.pointerType === "mouse" && event.button !== 0 && event.button !== 2) return;
    if (thumbs.take?.(event)) {
      thumb.down(event.pointerId, event.clientX, event.clientY, event.timeStamp);
      return;
    }
    gesture.down(event.pointerId, event.clientX, event.clientY);
    // The right button only looks round.
    if (event.button === 0) press.down(event.pointerId, event.clientX, event.clientY, event.timeStamp);
  };

  const onMove = (event: PointerEvent) => {
    thumb.move(event.pointerId, event.clientX, event.clientY);
    if (!gesture.active) return;
    press.move(event.pointerId, event.clientX, event.clientY);
    const delta = gesture.move(event.pointerId, event.clientX, event.clientY);
    input.cameraDragX += delta.dragX;
    input.cameraDragY += delta.dragY;
    input.cameraZoom += delta.zoom;
  };

  const onUp = (event: PointerEvent) => {
    gesture.up(event.pointerId);
    const tapped = [press, thumb].filter((one) => one.up(event.pointerId, event.clientX, event.clientY, event.timeStamp));
    if (tapped.length === 0) return;
    const { left, top, width, height } = element.getBoundingClientRect();
    gameEvents.emit("view-tap", { x: ((event.clientX - left) / Math.max(1, width)) * 2 - 1, y: 1 - ((event.clientY - top) / Math.max(1, height)) * 2 });
  };
  const onCancel = () => {
    gesture.cancel();
    press.cancel();
    thumb.cancel();
  };

  const onWheel = (event: WheelEvent) => {
    // Lines and pages (old mice) are turned into roughly the same number of pixels.
    const scale = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? 300 : 1;
    input.cameraZoom += Math.max(-300, Math.min(300, event.deltaY * scale));
    event.preventDefault();
  };

  const onContextMenu = (event: Event) => event.preventDefault();

  element.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onCancel);
  window.addEventListener("blur", onCancel);
  element.addEventListener("wheel", onWheel, { passive: false });
  element.addEventListener("contextmenu", onContextMenu);

  return () => {
    element.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
    window.removeEventListener("blur", onCancel);
    element.removeEventListener("wheel", onWheel);
    element.removeEventListener("contextmenu", onContextMenu);
  };
}

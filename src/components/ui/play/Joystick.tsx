"use client";

import { useEffect, useRef } from "react";
import { input } from "@/game/input/input";
import { stickFromOffset } from "@/game/input/joystick";

/** The knob may travel this fraction of the base's radius. */
const STICK_TRAVEL = 0.62;

/** The on-screen joystick. It writes straight into the shared input state, never through React. */
export function Joystick() {
  const zoneRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const zone = zoneRef.current;
    const base = baseRef.current;
    const knob = knobRef.current;
    if (!zone || !base || !knob) return;
    let pointerId: number | null = null;

    const follow = (event: PointerEvent) => {
      const box = base.getBoundingClientRect();
      const reading = stickFromOffset(
        event.clientX - (box.left + box.width / 2),
        event.clientY - (box.top + box.height / 2),
        (box.width / 2) * STICK_TRAVEL,
      );
      input.stick.x = reading.x;
      input.stick.y = reading.y;
      knob.style.translate = `${reading.knobX}px ${reading.knobY}px`;
    };

    const release = () => {
      pointerId = null;
      input.stick.x = 0;
      input.stick.y = 0;
      knob.style.translate = "";
      zone.removeAttribute("data-active");
    };

    const onDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      // A new thumb always wins, in case an earlier lift was never reported.
      pointerId = event.pointerId;
      zone.setPointerCapture(event.pointerId);
      zone.setAttribute("data-active", "");
      follow(event);
      event.preventDefault();
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerId === pointerId) follow(event);
    };
    const onUp = (event: PointerEvent) => {
      if (event.pointerId === pointerId) release();
    };

    zone.addEventListener("pointerdown", onDown);
    zone.addEventListener("pointermove", onMove);
    zone.addEventListener("pointerup", onUp);
    zone.addEventListener("pointercancel", onUp);
    zone.addEventListener("lostpointercapture", onUp);
    return () => {
      zone.removeEventListener("pointerdown", onDown);
      zone.removeEventListener("pointermove", onMove);
      zone.removeEventListener("pointerup", onUp);
      zone.removeEventListener("pointercancel", onUp);
      zone.removeEventListener("lostpointercapture", onUp);
      release();
    };
  }, []);

  return (
    <div ref={zoneRef} className="stick" data-touchable aria-hidden="true">
      <div ref={baseRef} className="stick__base">
        <div ref={knobRef} className="stick__knob" />
      </div>
    </div>
  );
}

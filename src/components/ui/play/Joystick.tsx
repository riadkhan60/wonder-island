"use client";

import { useEffect, useRef } from "react";
import { input, wantsRun } from "@/game/input/input";
import { createThumbStick, onThumbLand, thumbs } from "@/game/input/thumbStick";

/**
 * The on-screen joystick. It lies in its corner until a thumb lands anywhere
 * near there, comes under it, and glides home when the thumb is gone. It
 * writes straight into the shared input state, never through React. With
 * `teach` a see-through thumb pushes it forwards again and again, until a real
 * one does.
 */
export function Joystick({ teach = false }: { teach?: boolean }) {
  const zoneRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const zone = zoneRef.current;
    const base = baseRef.current;
    const knob = knobRef.current;
    if (!zone || !base || !knob) return;
    const stick = createThumbStick();
    // Where the middle of the ring is at home, read when a thumb lands.
    let homeX = 0;
    let homeY = 0;

    const follow = (event: PointerEvent) => {
      const place = stick.move(event.pointerId, event.clientX, event.clientY);
      if (!place) return;
      input.stick.x = place.x;
      input.stick.y = place.y;
      base.style.translate = `${place.middleX - homeX}px ${place.middleY - homeY}px`;
      knob.style.translate = `${place.knobX}px ${place.knobY}px`;
      zone.toggleAttribute("data-running", wantsRun(Math.hypot(place.x, place.y)));
    };

    const release = () => {
      input.stick.x = 0;
      input.stick.y = 0;
      base.style.translate = "";
      knob.style.translate = "";
      zone.removeAttribute("data-active");
      zone.removeAttribute("data-running");
    };

    const take = (event: PointerEvent): boolean => {
      const { innerWidth: width, innerHeight: height } = window;
      // The first finger on the glass is the only one: if the stick still has another, its lift was never told.
      if (!stick.down(event.pointerId, event.clientX, event.clientY, { width, height, rim: base.offsetWidth / 2 }, event.isPrimary)) return false;
      const box = zone.getBoundingClientRect();
      homeX = box.left + base.offsetLeft + base.offsetWidth / 2;
      homeY = box.top + base.offsetTop + base.offsetHeight / 2;
      zone.setAttribute("data-active", "");
      follow(event);
      return true;
    };

    // On the picture only fingers and pens: a mouse looks round there.
    const fromPicture = (event: PointerEvent): boolean => {
      if (event.pointerType === "mouse") return false;
      if (!onThumbLand(event.clientX, event.clientY, window.innerWidth, window.innerHeight)) return false;
      // While one thumb walks, a hand that rests beside it does nothing at all.
      return take(event) || stick.finger !== null;
    };

    const onDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      event.preventDefault();
      // A mouse keeps hold of the knob outside the window too.
      if (take(event)) zone.setPointerCapture(event.pointerId);
    };
    const onUp = (event: PointerEvent) => {
      if (stick.up(event.pointerId)) release();
    };
    const onBlur = () => {
      if (stick.finger !== null) stick.up(stick.finger);
      release();
    };

    thumbs.take = fromPicture;
    zone.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", follow);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      if (thumbs.take === fromPicture) thumbs.take = null;
      zone.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("blur", onBlur);
      release();
    };
  }, []);

  return (
    <div ref={zoneRef} className="stick" data-touchable data-teach={teach || undefined} aria-hidden="true">
      <div ref={baseRef} className="stick__base">
        <div ref={knobRef} className="stick__knob">
          {/* It lies on the ball, and so goes where that goes. */}
          {teach && (
            <svg className="stick__thumb" viewBox="0 0 60 100" focusable="false">
              <path d="M8 98V44C8 18 14 4 30 4s22 14 22 40v54Z" />
              <path d="M17 34c0-13 4-20 13-20s13 7 13 20c0 4-3 6-6 6H23c-3 0-6-2-6-6Z" />
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}

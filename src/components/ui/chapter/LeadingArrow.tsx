"use client";

import { useEffect, useRef } from "react";
import { everyFrame } from "../hooks/everyFrame";
import { Icon } from "../kit/Icon";
import type { Arrow } from "../play/actionPad";
import { follow, lit, stageOn, type Gliding, type Pressing, type Stage, type Way } from "./arrow";

interface LeadingArrowProps {
  /** Asked in every frame, and always the same function. Null while there is nowhere to go to. */
  way: () => Way | null;
  /** Told which button is to be lit, for whoever is not on foot. */
  onLit?: (button: Arrow | null) => void;
}

/**
 * The arrow that shows the way in the last chapter, over the sea and at the
 * party: over what there is to go to, or at the side to turn to; in the air
 * in the color of the button that does it. What it stands over moves in every
 * frame, so it is moved every frame straight on the page, from the game and
 * the camera; only which button is to be lit is told to the page around it.
 * The room it keeps to is laid out by the stylesheet, clear of the plates,
 * the words, the map and the buttons, and measured here whenever it changes.
 */
export function LeadingArrow({ way, onLit }: LeadingArrowProps) {
  const room = useRef<HTMLDivElement>(null);
  const arrow = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const [free, badge] = [room.current, arrow.current];
    const screen = free?.parentElement;
    if (!free || !badge || !screen) return;

    let stage: Stage | null = null;
    const measure = () => {
      stage = stageOn(screen.getBoundingClientRect(), free.getBoundingClientRect(), badge.offsetWidth / 2);
    };
    const sizes = new ResizeObserver(measure);
    sizes.observe(screen);
    sizes.observe(free);

    let place: Gliding | null = null;
    let pressing: Pressing | null = null;
    const stop = everyFrame((dt) => {
      const now = way();
      if (!now || !stage) return;
      place = follow(place, now, stage, dt);
      badge.style.translate = `${(place.x - stage.half).toFixed(1)}px ${(place.y - stage.half).toFixed(1)}px`;
      badge.dataset.way = place.way;
      // On foot no button is asked for: he runs where the arrow points.
      const press = now.onFoot ? null : place.press;
      if (press) badge.dataset.press = "";
      else delete badge.dataset.press;
      if (place.hides) delete badge.dataset.placed;
      else badge.dataset.placed = "";
      const was: Arrow | null = pressing?.glow ?? null;
      pressing = lit(pressing, press, dt);
      if (pressing.glow !== was) onLit?.(pressing.glow);
    });
    return () => {
      stop();
      sizes.disconnect();
      onLit?.(null);
    };
  }, [way, onLit]);
  return (
    <>
      <div ref={room} className="lead-room" />
      <span ref={arrow} className="lead-arrow" aria-hidden="true">
        <Icon name="next" />
      </span>
    </>
  );
}

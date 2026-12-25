"use client";

import { useEffect, useRef } from "react";
import { guide } from "@/game/chapter/rescue";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { everyFrame } from "../hooks/everyFrame";
import { Icon } from "../kit/Icon";
import type { Arrow } from "../play/actionPad";
import { arrowTo, goalPoint, lit, moved, stageOn, type Gliding, type Pressing, type Stage } from "./arrow";

/**
 * The arrow that shows the way over the sea: over what there is to fly to, or
 * at the side to turn to in the color of the button that does it. What it is
 * drawn over moves in every frame, so it is moved every frame straight on the
 * page, from the game and the camera; only which button is to be lit is told
 * to the page around it. The room it keeps to is laid out by the stylesheet,
 * clear of the plate, the words, the map and the buttons, and measured here
 * whenever it changes.
 */
export function SeaArrow({ onLit }: { onLit: (button: Arrow | null) => void }) {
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
    let roomOf: Stage | null = null;
    let pressing: Pressing | null = null;
    const stop = everyFrame((dt) => {
      const { chapter } = useGameStore.getState();
      if (chapter?.stage !== "sea" || !runtime.shot || !stage) return;
      place = moved(place, arrowTo(goalPoint(guide(chapter.sea)), runtime.shot, stage, place), dt, stage !== roomOf);
      roomOf = stage;
      badge.style.translate = `${(place.x - stage.half).toFixed(1)}px ${(place.y - stage.half).toFixed(1)}px`;
      badge.dataset.way = place.way;
      if (place.press) badge.dataset.press = "";
      else delete badge.dataset.press;
      badge.dataset.placed = "";
      const was: Arrow | null = pressing?.glow ?? null;
      pressing = lit(pressing, place.press, dt);
      if (pressing.glow !== was) onLit(pressing.glow);
    });
    return () => {
      stop();
      sizes.disconnect();
      onLit(null);
    };
  }, [onLit]);
  return (
    <>
      <div ref={room} className="sea__room" />
      <span ref={arrow} className="sea__arrow" aria-hidden="true">
        <Icon name="next" />
      </span>
    </>
  );
}

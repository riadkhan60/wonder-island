"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BUBBLE } from "@/game/logic/bubbleRide";
import { gameEvents } from "@/game/state/events";
import { useGameStore } from "@/game/state/gameStore";
import { runtime } from "@/game/state/runtime";
import { BUBBLE_STOPS, type BubbleStop } from "@/game/world/castle/layout";
import { spawnBurst } from "../../effects/particleBus";
import { frameStep } from "../canyon/inPlay";
import { drawBubbles, newBubbles } from "./bubbleView";
import { BubbleField } from "./soap";

/** Children who ask their device for less motion get bubbles that do not wobble, and colours that hold still. */
const lessMotion = typeof window !== "undefined" && "matchMedia" in window ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

const SOAP = ["#ffffff", "#ffd9ea", "#c9f2e4", "#cfe6ff", "#ffeeb0"];

/** A soft burst of drops and gold where a bubble goes, or where one comes off its hoop. */
function pop(at: BubbleStop["id"], count: number) {
  const stop = BUBBLE_STOPS.find((s) => s.id === at)!;
  spawnBurst({ x: stop.x, y: stop.y + BUBBLE.low + BUBBLE.middle, z: stop.z, count, colors: SOAP, speed: 2.6, lift: 1, gravity: 2.4, life: 1.1, size: 0.2 });
}

/**
 * Esme's soap bubbles: a film ready in each of the three hoops, the one that
 * Milo floats over the castle in, and small ones over her pool. Moving the
 * ride on, and carrying Milo, is done in `CastleGames.tsx`.
 */
export function SoapBubbles() {
  const field = useMemo(() => new BubbleField(), []);
  useEffect(() => () => field.dispose(), [field]);
  const bubbles = useRef(newBubbles());

  useEffect(() => {
    const off = [gameEvents.on("bubble-in", ({ from }) => pop(from, 8)), gameEvents.on("bubble-out", ({ at }) => pop(at, 20))];
    return () => off.forEach((stop) => stop());
  }, []);

  useFrame((three, rawDelta) => {
    const still = lessMotion?.matches ?? false;
    const { bubble } = useGameStore.getState();
    const { x, z } = three.camera.position;
    field.draw(drawBubbles(bubbles.current, { ride: bubble, time: runtime.time, dt: frameStep(rawDelta), milo: runtime.player, eye: { x, z }, still }), still ? 0 : runtime.time);
  });

  return <primitive object={field.mesh} />;
}

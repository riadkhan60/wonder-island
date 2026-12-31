"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect } from "react";
import { keepRipples, raiseRipples } from "./rippleTexture";

/** From so many places the map is read for each dot of the screen where one looks along the water, on a phone and on a big screen. */
const SHARP = { 1: 2, 2: 4 } as const;

/** Has the map of the ripples ready for the water while there is any that shows them. Draws nothing by itself. */
export function RippleKeeper({ strength }: { strength: 1 | 2 }) {
  useEffect(() => keepRipples(SHARP[strength]), [strength]);
  useFrame((_, seconds) => raiseRipples(seconds));
  return null;
}

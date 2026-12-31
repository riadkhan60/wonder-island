"use client";

import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import { takeLook } from "../lib/look";
import { useUpgrades } from "../lib/useUpgrades";

/**
 * Hands the shaders the look that is chosen in the settings. It stands before
 * everything else in the scene: the shaders are made with the first picture,
 * and are then made only once. A picture that is resting, with a card in front
 * of it, is drawn once more to show the change.
 */
export function LookKeeper() {
  const strengths = useUpgrades();
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    if (takeLook(strengths)) invalidate();
  }, [strengths, invalidate]);
  return null;
}

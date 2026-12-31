"use client";

import { useLayoutEffect } from "react";
import type { WorldId } from "@/game/world/types";
import { useUpgrades } from "../lib/useUpgrades";
import { Halos } from "./Halos";
import { steps } from "./Picture";
import { SpilledLight } from "./spilledLight";

/** On the moon it is night, and whatever shines gives so many times as much light there. By day it is a modest one. */
const BY_NIGHT = 1.9;

/** Has the picture drawn with the light of whatever shines spilled over it (see `spilledLight.ts`), `brighter` times as much as by day, for as long as this is there. */
function Spilled({ brighter }: { brighter: number }) {
  useLayoutEffect(() => {
    const light = new SpilledLight(brighter);
    steps.draw = light.draw;
    return () => {
      steps.draw = null;
      light.dispose();
    };
  }, [brighter]);
  return null;
}

/**
 * Lamps, lit windows, crystals, stars and whatever else gives light glows: with
 * a soft halo before each on Medium, and with its own light spilled over the
 * picture on High.
 */
export function Glow({ place }: { place: WorldId | null }) {
  const { emissiveBloom } = useUpgrades();
  const brighter = place === "moon" ? BY_NIGHT : 1;
  if (emissiveBloom === 2) return <Spilled brighter={brighter} />;
  return emissiveBloom === 1 ? <Halos place={place} strength={brighter} /> : null;
}

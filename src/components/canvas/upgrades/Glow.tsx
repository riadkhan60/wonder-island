"use client";

import { useLayoutEffect } from "react";
import type { WorldId } from "@/game/world/types";
import { useUpgrades } from "../lib/useUpgrades";
import { Halos } from "./Halos";
import { steps } from "./Picture";
import { SpilledLight } from "./spilledLight";

/** On the moon it is night, and a halo is as bright as it looks there. By day it is a modest one. */
const BY_NIGHT = 1.9;

/** Has the picture drawn with the light of whatever shines spilled over it (see `spilledLight.ts`), for as long as this is there. */
function Spilled() {
  useLayoutEffect(() => {
    const light = new SpilledLight();
    steps.draw = light.draw;
    return () => {
      steps.draw = null;
      light.dispose();
    };
  }, []);
  return null;
}

/**
 * Lamps, lit windows, crystals, stars and whatever else gives light glows: with
 * a soft halo before each on Medium, and with its own light spilled over the
 * picture on High.
 */
export function Glow({ place }: { place: WorldId | null }) {
  const { emissiveBloom } = useUpgrades();
  if (emissiveBloom === 2) return <Spilled />;
  return emissiveBloom === 1 ? <Halos place={place} strength={place === "moon" ? BY_NIGHT : 1} /> : null;
}

"use client";

import { BRIDGES } from "@/game/world/forest/layout";
import type { BridgeColors } from "../../lib/bridge";
import { RAINBOW, WOOD } from "../../lib/palette";
import { ArchedBridge } from "../../world/ArchedBridge";

/** One bridge has a plank in every colour of the rainbow; the other is plain wood. */
const RAINBOW_BRIDGE: BridgeColors = {
  plank: (index) => RAINBOW[index % RAINBOW.length],
  knob: (index) => RAINBOW[(index * 2) % RAINBOW.length],
};
const WOODEN_BRIDGE: BridgeColors = {
  plank: (index) => (index % 2 === 0 ? WOOD.plank : WOOD.plankDark),
  knob: () => WOOD.rope,
};

export function Bridges() {
  return (
    <>
      {BRIDGES.map((bridge) => (
        <ArchedBridge key={bridge.id} bridge={bridge} colors={bridge.id === "rainbow-bridge" ? RAINBOW_BRIDGE : WOODEN_BRIDGE} />
      ))}
    </>
  );
}

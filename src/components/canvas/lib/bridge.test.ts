import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BRIDGES as FOREST_BRIDGES } from "@/game/world/forest/layout";
import { BRIDGE as MEADOW_BRIDGE } from "@/game/world/meadow/layout";
import { bridgeDeckHeight } from "@/game/world/props";
import { BRIDGE_PLANKS, BRIDGE_RAIL_HEIGHT, buildArchedBridge, type BridgeColors } from "./bridge";

const FOREST_BRIDGE = FOREST_BRIDGES[0];
const PLAIN: BridgeColors = { plank: () => "#00ff00", knob: () => "#0000ff" };

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

/** The colours of the points inside a slice of the bridge along its deck, as hex strings. */
function colorsBetween(geometry: THREE.BufferGeometry, from: number, to: number, belowY: number): Set<string> {
  const positions = geometry.attributes.position;
  const colors = geometry.attributes.color;
  const found = new Set<string>();
  const color = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    if (positions.getZ(i) < from || positions.getZ(i) > to || positions.getY(i) > belowY) continue;
    found.add(color.setRGB(colors.getX(i), colors.getY(i), colors.getZ(i)).getHexString());
  }
  return found;
}

describe("an arched footbridge", () => {
  it("is as long and as wide as the bridge Milo walks over", () => {
    for (const bridge of [FOREST_BRIDGE, MEADOW_BRIDGE]) {
      const box = bounds(buildArchedBridge(bridge, PLAIN));
      expect(box.max.z).toBeCloseTo(bridge.length / 2, 0);
      expect(box.min.z).toBeCloseTo(-bridge.length / 2, 0);
      expect(box.max.x).toBeCloseTo(bridge.width / 2, 1);
      expect(box.min.x).toBeCloseTo(-bridge.width / 2, 1);
    }
  });

  it("lays its planks along the arch, just under the surface he walks on", () => {
    const bridge = MEADOW_BRIDGE;
    const geometry = buildArchedBridge(bridge, { plank: () => "#00ff00", knob: () => "#0000ff" });
    const positions = geometry.attributes.position;
    const colors = geometry.attributes.color;
    // The highest green point over the middle is the top of the deck.
    let top = -Infinity;
    for (let i = 0; i < positions.count; i++) {
      if (Math.abs(positions.getZ(i)) > 0.5 || colors.getY(i) < 0.99 || colors.getX(i) > 0.01) continue;
      top = Math.max(top, positions.getY(i));
    }
    expect(top).toBeGreaterThan(bridgeDeckHeight(bridge, 0) - 0.04);
    expect(top).toBeLessThan(bridgeDeckHeight(bridge, 0) + 0.04);
    // The rails and the knobs on the posts stand above it.
    expect(bounds(geometry).max.y).toBeGreaterThan(bridgeDeckHeight(bridge, 0) + BRIDGE_RAIL_HEIGHT);
  });

  it("paints every plank and every knob the colour it is given", () => {
    const bridge = FOREST_BRIDGE;
    const step = bridge.length / BRIDGE_PLANKS;
    const geometry = buildArchedBridge(bridge, {
      plank: (index) => (index === 0 ? "#ff0000" : index === BRIDGE_PLANKS - 1 ? "#ffff00" : "#00ff00"),
      knob: (index) => (index === 0 ? "#ff00ff" : "#0000ff"),
    });
    const deckTop = Math.max(bridge.startHeight, bridge.endHeight) + bridge.arch + 0.3;
    // The first plank is at the start of the deck, the last at its far end.
    expect(colorsBetween(geometry, -bridge.length / 2 - 0.2, -bridge.length / 2 + step * 0.3, deckTop)).toContain("ff0000");
    expect(colorsBetween(geometry, bridge.length / 2 - step * 0.3, bridge.length / 2 + 0.2, deckTop)).toContain("ffff00");
    expect(colorsBetween(geometry, -step * 0.2, step * 0.2, deckTop)).toContain("00ff00");
    // The knob of the first post on each side.
    const everything = colorsBetween(geometry, -Infinity, Infinity, Infinity);
    expect(everything).toContain("ff00ff");
    expect(everything).toContain("0000ff");
  });
});

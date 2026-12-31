/** Where the soft spots are put into the scenes, and when there are any at all. */
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NO_UPGRADES, STRENGTHS, type Strengths } from "@/game/config/graphics";
import { runtime } from "@/game/state/runtime";
import { getWorld } from "@/game/world/worlds";
import { shadeOn, type SoftSpots } from "./softSpots";

interface Drawing {
  make: () => SoftSpots;
  draw: (spots: SoftSpots) => void;
}
const LIGHT = vi.hoisted(() => ({ sun: "#ffffff", sunStrength: 2, skyBounce: "#c0d8ff", groundBounce: "#80a060", bounceStrength: 1.5 }));
const set = vi.hoisted(() => ({ strengths: null as unknown as Strengths, drawings: [] as unknown[] }));
vi.mock("../lib/useUpgrades", () => ({ useUpgrades: () => set.strengths }));
vi.mock("../lib/sceneWorld", async () => {
  const { getWorld: find } = await import("@/game/world/worlds");
  return { useSceneWorld: () => find("forest"), useWorldLook: () => ({ light: LIGHT }) };
});
vi.mock("../chapter/Drawn", () => ({ Drawn: (drawing: unknown) => (set.drawings.push(drawing), null) }));

const { UnderEverybody } = await import("./UnderEverybody");

function drawingsWith(strengths: Strengths, only?: "milo"): Drawing[] {
  set.strengths = strengths;
  set.drawings = [];
  renderToStaticMarkup(createElement(UnderEverybody, { only }));
  return set.drawings as Drawing[];
}
/** How many spots a drawing shows after a picture. */
function shown({ make, draw }: Drawing): number {
  const spots = make();
  draw(spots);
  const { geometry, visible } = spots.mesh as THREE.Mesh<THREE.BufferGeometry>;
  spots.dispose();
  return visible ? geometry.drawRange.count / 24 : 0;
}

beforeEach(() => void (runtime.littleOnes = []));
afterEach(() => void (runtime.littleOnes = []));

describe("the soft spots of a scene", () => {
  it("are there with the soft shadows, on Medium and on High, and not without them", () => {
    expect(drawingsWith(NO_UPGRADES)).toEqual([]);
    for (const strengths of [STRENGTHS.medium, STRENGTHS.high]) {
      const drawings = drawingsWith(strengths);
      expect(drawings).toHaveLength(1);
      expect(shown(drawings[0])).toBe(1 + getWorld("forest").npcs.length);
      expect(drawings[0].make().material.color).toEqual(shadeOn(LIGHT));
      expect(shown(drawingsWith(strengths, "milo")[0])).toBe(1);
    }
  });

  it("lie under everybody on an island, and under Milo alone where the crowd has its own", () => {
    const read = (file: string) => readFileSync(`src/components/canvas/${file}.tsx`, "utf8").match(/<UnderEverybody[^>]*>/g);
    expect(read("Scene")).toEqual(["<UnderEverybody />"]);
    for (const scene of ["chapter/PartyScene", "chapter/FieldScene"]) expect(read(scene), scene).toEqual(['<UnderEverybody only="milo" />']);
    // At sea nobody stands on anything.
    expect(read("chapter/SeaScene")).toBe(null);
  });

  it("are drawn after the friends and the little ones have been moved", () => {
    const scene = readFileSync("src/components/canvas/Scene.tsx", "utf8");
    const at = (piece: string) => scene.indexOf(piece);
    for (const before of ["<Scenery />", "<Friends />", "<LittleOnes />"]) expect(at(before), before).toBeLessThan(at("<UnderEverybody />"));
    expect(at("<Scenery />")).toBeGreaterThan(0);
  });

  it("leave the old soft shadow of the lowest setting as it is", () => {
    for (const scene of ["Scene", "chapter/PartyScene", "chapter/FieldScene"]) {
      expect(readFileSync(`src/components/canvas/${scene}.tsx`, "utf8"), scene).toContain("{!shadows && <BlobShadow source={runtime.view} />}");
    }
  });
});

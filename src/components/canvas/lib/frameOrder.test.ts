/** In which order things happen in one picture of Friendship Field. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FRAME } from "./frameOrder";

const source = (file: string) => readFileSync(`src/components/canvas/${file}`, "utf8");

describe("the order of the work in one picture", () => {
  it("moves Milo first, then everybody who follows him, and looks at them last", () => {
    // Whoever has no number of their own comes at 0: the camera, and all that is drawn.
    expect(FRAME.physics).toBeLessThan(FRAME.milo);
    expect(FRAME.milo).toBeLessThan(FRAME.crowd);
    expect(FRAME.crowd).toBeLessThan(0);
  });

  it("is kept in the field: were the crowd a picture behind him, they would stand in him on a slow phone whenever he runs through them", () => {
    expect(source("characters/Player.tsx")).toContain("}, FRAME.milo);");
    const field = source("chapter/FieldScene.tsx");
    expect(field).toContain("}, FRAME.crowd);");
    expect(field).toContain("updatePriority={FRAME.physics}");
  });

  it("goes on for as long as the physics do, however late a picture comes: they carry him on by half a second at once, where the game's clock goes on by a tenth", () => {
    expect(readFileSync("node_modules/@react-three/rapier/dist/react-three-rapier.esm.js", "utf8")).toContain("clamp(dt, 0, 0.5)");
    const field = source("chapter/FieldScene.tsx");
    expect(field).toContain("const PHYSICS_MOST = 0.5;");
    expect(field).toContain("passed: clamp(rawDelta, 0, PHYSICS_MOST)");
  });
});

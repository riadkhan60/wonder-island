import { describe, expect, it } from "vitest";
import { terrainHeight } from "@/game/world/city/terrain";
import { facesOf, triangles } from "@/test/models";
import { areaOf, FlatPaint, trimmed } from "./flatPaint";

const square = [{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 2, z: 2 }, { x: 0, z: 2 }];

describe("flat paint", () => {
  it("keeps what lies on the side of a line that is asked for", () => {
    const east = trimmed(square, { x: 0.5, z: 0 }, 1, 0);
    expect(Math.abs(areaOf(east))).toBeCloseTo(3, 9);
    expect(Math.min(...east.map((p) => p.x))).toBeCloseTo(0.5, 9);
    // Nothing is left of a shape on the far side, and all of one on the near side.
    expect(trimmed(square, { x: 3, z: 0 }, 1, 0)).toHaveLength(0);
    expect(trimmed(square, { x: -1, z: 0 }, 1, 0)).toEqual(square);
  });

  it("faces the sky whichever way round the corners of a shape are given, at the height it is laid", () => {
    const paint = new FlatPaint();
    paint.lay(square, "#ff0000", 0.05);
    paint.lay([...square].reverse().map((p) => ({ x: p.x + 5, z: p.z })), "#00ff00", 0.02);
    paint.box(10, 11, 0, 1, "#0000ff", 0.03);
    const faces = facesOf(paint.build());
    expect(faces).toHaveLength(6);
    for (const face of faces) expect(face.looks.y).toBeGreaterThan(0.99);
    for (const [colour, lift] of [["#ff0000", 0.05], ["#00ff00", 0.02], ["#0000ff", 0.03]] as const) {
      for (const face of faces.filter((each) => each.is(colour))) for (const p of face.corners) expect(p.y).toBeCloseTo(terrainHeight(p.x, p.z) + lift, 4);
    }
  });

  it("leaves out crumbs, and shapes that were cut away to nothing", () => {
    const paint = new FlatPaint();
    paint.lay([{ x: 0, z: 0 }, { x: 0.1, z: 0 }, { x: 0.1, z: 0.1 }], "#ff0000", 0.05);
    paint.lay([], "#ff0000", 0.05);
    paint.lay(square, "#ff0000", 0.05);
    expect(triangles(paint.build())).toBe(2);
  });
});

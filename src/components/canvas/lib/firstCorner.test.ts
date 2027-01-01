import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { takeFirstCorner } from "./firstCorner";

/** A canvas with as much of its drawing side as is asked for. `choice` is what the browser offers to choose the corner with. */
function surface(choice: { FIRST_VERTEX_CONVENTION_WEBGL: number; provokingVertexWEBGL: (corner: number) => void } | null) {
  const asked: string[] = [];
  const domElement = new EventTarget();
  const context = { getExtension: (name: string) => (asked.push(name), choice) };
  return { asked, domElement, gl: { domElement, getContext: () => context } as never };
}

describe("which corner of a triangle hands on what is not mixed on the way", () => {
  it("is the first one where the browser can be told so, and again once the graphics have been gone for a while", () => {
    const provokingVertexWEBGL = vi.fn();
    const { asked, domElement, gl } = surface({ FIRST_VERTEX_CONVENTION_WEBGL: 0x8e4d, provokingVertexWEBGL });
    const leave = takeFirstCorner(gl);
    expect(asked).toEqual(["WEBGL_provoking_vertex"]);
    expect(provokingVertexWEBGL.mock.calls).toEqual([[0x8e4d]]);
    domElement.dispatchEvent(new Event("webglcontextrestored"));
    expect(provokingVertexWEBGL).toHaveBeenCalledTimes(2);
    leave();
    domElement.dispatchEvent(new Event("webglcontextrestored"));
    expect(provokingVertexWEBGL).toHaveBeenCalledTimes(2);
  });

  it("stays the last one where it cannot, as on most phones, which take that one anyway", () => {
    const { gl } = surface(null);
    expect(() => takeFirstCorner(gl)()).not.toThrow();
  });

  it("is asked for on both surfaces that are drawn on: the island's and the storybook's", () => {
    for (const file of ["world/LookKeeper.tsx", "storybook/Stage.tsx"]) expect(readFileSync(`src/components/canvas/${file}`, "utf8"), file).toMatch(/takeFirstCorner\(gl\)/);
  });
});

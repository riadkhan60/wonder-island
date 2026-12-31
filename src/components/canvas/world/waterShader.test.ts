/** What the water is drawn with: with its upgrades off it is the old text letter for letter, and with them on every piece is in its place. */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { waterFragment, waterVertex } from "./waterShader";

const fingerprint = (text: string) => createHash("sha256").update(text).digest("hex");
/** A text without its comments. */
const bare = (text: string) => text.replace(/\/\/[^\n]*/g, "");

describe("the shaders of the water", () => {
  it("are those from before the upgrades, letter for letter, while the water has none", () => {
    // Whoever changes the old look of the water on purpose takes the fingerprint of the new text.
    expect(fingerprint(waterVertex)).toBe("16120f7bb85488a5f68fe7969686a64e613f56f00712b17fe7df41a87db98aa3");
    expect(fingerprint(waterFragment({ ripples: 0 }))).toBe("1b97540b6beaa6c28c5f23dd0345b311edb7b251e441172310a3c52b31a90e10");
  });

  it("have ripples in place of the old glints, which would be a second pattern under them", () => {
    expect(waterFragment({ ripples: 0 })).toContain("float glint");
    for (const ripples of [1, 2] as const) {
      const text = waterFragment({ ripples });
      expect(text).toContain("uniform sampler2D uRipples;");
      expect(bare(text)).not.toContain("glint ");
      // The broad patches, as if the wind had stroked the water, are the same with both.
      expect(text).toContain("color += patches * 0.022;");
    }
  });

  it("lay the foam of the shores over the ripples", () => {
    for (const ripples of [1, 2] as const) {
      const text = waterFragment({ ripples });
      expect(text.indexOf("rippleOf( place")).toBeGreaterThan(text.indexOf("float patches"));
      expect(text.indexOf("color = mix( color, uFoam, white * 0.92 );")).toBeGreaterThan(text.lastIndexOf("uRippling"));
    }
  });

  it("move by the game's own clock, which stands still while it is paused, and by nothing else", () => {
    for (const ripples of [0, 1, 2] as const) {
      const text = bare(waterFragment({ ripples }));
      expect(text.match(/uTime/g)).toHaveLength(2);
      expect(text).toContain("float time = uTime * uSway;");
    }
  });

  it("use no name twice in one place, also where the wide sea has its own", () => {
    for (const ripples of [1, 2] as const) {
      const main = bare(waterFragment({ ripples })).split("void main() {")[1];
      const names = Array.from(main.matchAll(/^\s*(?:const )?(?:float|vec[234]) (\w+) =/gm), (match) => match[1]);
      expect(names.length).toBeGreaterThan(20);
      expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
      // Words the graphics card keeps for itself.
      for (const word of ["long", "short", "half", "input", "output", "common", "active", "filter", "fixed", "sample"]) expect(names).not.toContain(word);
    }
  });
});

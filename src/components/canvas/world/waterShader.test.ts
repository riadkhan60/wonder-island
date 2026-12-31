/** What the water is drawn with: with its upgrades off it is the old text letter for letter, and with them on every piece is in its place. */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { worksOut } from "@/test/glsl";
import { waterFragment, waterVertex, type WaterLook } from "./waterShader";

const fingerprint = (text: string) => createHash("sha256").update(text).digest("hex");
/** A text without its comments. */
const bare = (text: string) => text.replace(/\/\/[^\n]*/g, "");
/** The water with each of its upgrades off, as on a phone, and as on a big screen. */
const LOOKS: readonly WaterLook[] = ([0, 1, 2] as const).flatMap((ripples) => ([0, 1, 2] as const).map((mirror) => ({ ripples, mirror })));
const each = (test: (text: string, look: WaterLook) => void) => LOOKS.forEach((look) => test(waterFragment(look), look));

describe("the shaders of the water", () => {
  it("are those from before the upgrades, letter for letter, while the water has none", () => {
    // Whoever changes the old look of the water on purpose takes the fingerprint of the new text.
    expect(fingerprint(waterVertex)).toBe("16120f7bb85488a5f68fe7969686a64e613f56f00712b17fe7df41a87db98aa3");
    expect(fingerprint(waterFragment({ ripples: 0, mirror: 0 }))).toBe("1b97540b6beaa6c28c5f23dd0345b311edb7b251e441172310a3c52b31a90e10");
  });

  it("have ripples in place of the old glints, which would be a second pattern under them", () => {
    each((text, { ripples }) => {
      expect(text.includes("uniform sampler2D uRipples;")).toBe(ripples > 0);
      expect(bare(text).includes("float glint ")).toBe(ripples === 0);
      // The broad patches, as if the wind had stroked the water, are the same with both.
      expect(text).toContain("color += patches * 0.022");
    });
  });

  it("have the sky in the water only while it mirrors, over the ripples that bend it and under the path of the sun", () => {
    each((text, { ripples, mirror }) => {
      expect(text.includes("seen = skyAt(")).toBe(mirror > 0);
      if (!mirror) return;
      expect(text.indexOf("seen = skyAt(")).toBeGreaterThan(text.indexOf("vec3 over = reflect( back,"));
      if (ripples) expect(text.indexOf("float sunny =")).toBeGreaterThan(text.indexOf("seen = skyAt("));
      // What is mirrored may be seen where the water itself is hardly there.
      expect(text).toContain("alpha = max( alpha, whole );");
    });
  });

  it("have the island in the water only on a big screen, before the path of the sun and the foam", () => {
    each((text, { ripples, mirror }) => {
      expect(text.includes("uniform sampler2D uIsland;")).toBe(mirror === 2);
      expect(text.includes("islandAt( (")).toBe(mirror === 2);
      if (mirror === 2 && ripples) expect(text.indexOf("float sunny =")).toBeGreaterThan(text.indexOf("islandAt( ("));
    });
  });

  it("lay the foam of the shores over all of it", () => {
    each((text) => {
      const foam = text.indexOf("color = mix( color, uFoam, white * 0.92 );");
      const main = text.slice(text.indexOf("void main() {"));
      for (const piece of ["uRippling", "mirrors = ", "float sunny ="]) expect(foam).toBeGreaterThan(text.indexOf("void main() {") + main.lastIndexOf(piece));
    });
  });

  it("keep the thin ring of foam to where the ground comes up to the shore, where there are ripples: over level ground it would lie in stripes", () => {
    each((text, { ripples }) => {
      expect(bare(text).includes("ring *= ")).toBe(ripples > 0);
      if (!ripples) return;
      const left = worksOut(/ring \*= (.+);/.exec(bare(text))![1], "length", "rises");
      const at = (slope: number) => left(((value: number) => value) as never, slope);
      expect(at(0)).toBe(0);
      // The depths are known to 2 cm, so level ground may look as if it rose a little.
      expect(at(0.02)).toBe(0);
      expect(at(0.12)).toBe(1);
      expect(at(0.06)).toBeGreaterThan(0.2);
      expect(at(0.06)).toBeLessThan(0.8);
      expect(text.indexOf("ring *= ")).toBeLessThan(text.indexOf("float white = "));
    });
  });

  it("move by the game's own clock, which stands still while it is paused, and by nothing else", () => {
    each((text) => {
      expect(bare(text).match(/uTime/g)).toHaveLength(2);
      expect(text).toContain("float time = uTime * uSway;");
    });
  });

  it("use no name twice in one place, also where the wide sea has its own", () => {
    each((text) => {
      const main = bare(text).split("void main() {")[1];
      const names = Array.from(main.matchAll(/^\s*(?:const )?(?:float|vec[234]) (\w+) =/gm), (match) => match[1]);
      expect(names.length).toBeGreaterThan(18);
      expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
      // Words the graphics card keeps for itself.
      for (const word of ["long", "short", "half", "input", "output", "common", "active", "filter", "fixed", "sample"]) expect(names).not.toContain(word);
    });
  });

  it("are all different, so that none of them is drawn with the shader of another", () => {
    expect(new Set(LOOKS.map(waterFragment)).size).toBe(9);
  });
});

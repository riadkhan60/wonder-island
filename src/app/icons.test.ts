import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "./manifest";

const root = path.resolve(__dirname, "..", "..");

/** What a PNG picture says of itself in its first bytes. */
function png(file: string) {
  const bytes = readFileSync(file);
  expect(bytes.subarray(1, 4).toString("latin1"), file).toBe("PNG");
  // Kind 6 has a see-through part to every dot, kind 2 has none.
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), seeThrough: bytes[25] === 6 };
}

describe("the game's picture on a home screen", () => {
  const icons = manifest().icons!;

  it("is there, in the size it is said to have", () => {
    for (const { src, sizes, type } of icons) {
      if (type === "image/svg+xml") {
        expect(existsSync(path.join(root, "src", "app", path.basename(src))), src).toBe(true);
        continue;
      }
      const { width, height } = png(path.join(root, "public", src));
      expect(`${width}x${height}`, src).toBe(sizes);
    }
  });

  it("comes in the sizes a phone asks for before it offers to install a game", () => {
    const whole = icons.filter(({ type, purpose }) => type === "image/png" && purpose !== "maskable").map(({ sizes }) => sizes);
    expect(whole).toEqual(["192x192", "512x512"]);
  });

  it("has one that fills its square, for phones that cut every picture to the same shape", () => {
    const cut = icons.filter(({ purpose }) => purpose === "maskable");
    expect(cut).toHaveLength(1);
    expect(png(path.join(root, "public", cut[0].src)).seeThrough).toBe(false);
  });

  it("has one for iPhones and iPads, which know no other kind and paint what is see-through black", () => {
    expect(png(path.join(root, "src", "app", "apple-icon.png"))).toEqual({ width: 180, height: 180, seeThrough: false });
  });

  it("has round corners all round, the grass as well as the sky", () => {
    const picture = readFileSync(path.join(root, "src", "app", "icon.svg"), "utf8");
    const land = picture.slice(picture.indexOf("<g clip-path"), picture.indexOf("</g>"));
    expect(picture).toMatch(/<clipPath id="tile">\s*<rect width="512" height="512" rx="116" ?\/>\s*<\/clipPath>/);
    expect(land.match(/<(rect|path)/g)).toHaveLength(3);
  });
});

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config";
import { SOUNDS_ARE, soundFile, soundUrl, toDataAddress } from "./soundFiles";

describe("where the sound files are", () => {
  it("addresses a sound relative to the page, so the game also plays from a sub-folder or inside another page", () => {
    expect(soundUrl("star")).toBe(`audio/star.mp3?v=${SOUNDS_ARE}`);
    expect(soundUrl("music")).toBe(`audio/music.mp3?v=${SOUNDS_ARE}`);
  });

  it("points at a file that ships with the game", () => {
    expect(existsSync(join(process.cwd(), "public", soundFile("star")))).toBe(true);
    expect(existsSync(join(process.cwd(), "public", soundFile("music")))).toBe(true);
  });
});

// A browser that keeps a file for good would play an old tune by the new one's loop.
describe("a sound that a browser has fetched before", () => {
  it("is kept, and not asked for again on the next visit", async () => {
    const [{ source, headers }] = await nextConfig.headers!();
    expect(source).toBe("/audio/:path*");
    expect(headers).toEqual([{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }]);
  });

  it("has another address as soon as any sound has changed: SOUNDS_ARE is the beginning of a sum over all the files", () => {
    const folder = join(process.cwd(), "public/audio");
    const sum = createHash("sha256");
    for (const name of readdirSync(folder).sort()) sum.update(name).update(readFileSync(join(folder, name)));
    expect(SOUNDS_ARE).toBe(sum.digest("hex").slice(0, 8));
  });
});

describe("a sound held as data", () => {
  it("is written as an address that holds the sound itself, so nothing has to be fetched to play it", () => {
    expect(toDataAddress(new Uint8Array([0, 1, 2, 253, 254, 255]))).toBe("data:audio/mpeg;base64,AAEC/f7/");
  });

  it("keeps every byte of a sound as long as the music", () => {
    const bytes = Uint8Array.from({ length: 150_000 }, (_, i) => (i * 31 + 7) % 256);
    const address = toDataAddress(bytes);
    const back = Buffer.from(address.slice(address.indexOf(",") + 1), "base64");
    expect(back.equals(Buffer.from(bytes))).toBe(true);
  });
});

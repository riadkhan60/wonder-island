import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { soundUrl, toDataAddress } from "./soundFiles";

describe("where the sound files are", () => {
  it("addresses a sound relative to the page, so the game also plays from a sub-folder or inside another page", () => {
    expect(soundUrl("star")).toBe("audio/star.mp3");
    expect(soundUrl("music")).toBe("audio/music.mp3");
  });

  it("points at a file that ships with the game", () => {
    expect(existsSync(join(process.cwd(), "public", soundUrl("star")))).toBe(true);
    expect(existsSync(join(process.cwd(), "public", soundUrl("music")))).toBe(true);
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

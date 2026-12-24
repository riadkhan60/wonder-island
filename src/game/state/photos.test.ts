import { describe, expect, it } from "vitest";
import { dropPhotos, keepPhoto, usePhotoStore } from "./photos";

const photo = () => ({}) as HTMLCanvasElement;
const kept = () => usePhotoStore.getState().photos;

describe("the photographs of Photo Flight", () => {
  it("are kept as they are developed, each with the thing that is on it, and are all thrown away together", () => {
    expect(kept()).toEqual({});
    const [heart, pier] = [photo(), photo()];
    keepPhoto("heart", heart);
    const before = kept();
    keepPhoto("pier", pier);
    expect(kept().heart).toBe(heart);
    expect(kept().pier).toBe(pier);
    // Whoever looks at them is told of the new one.
    expect(kept()).not.toBe(before);
    dropPhotos();
    expect(kept()).toEqual({});
  });
});

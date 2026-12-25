/** The two big photographs: kept while the game is on, the later one of each instead of the one before, and thrown away when they are done with. */
import { beforeEach, describe, expect, it } from "vitest";
import { dropAlbum, keepPicture, useAlbum } from "./album";

const picture = (name: string) => ({ name }) as unknown as HTMLCanvasElement;

describe("the album", () => {
  beforeEach(dropAlbum);

  it("is empty at first, and keeps the picture with somebody missing apart from the one with everybody", () => {
    expect(useAlbum.getState().pictures).toEqual({});
    const [first, second, again] = ["missing", "everybody", "another day"].map(picture);
    keepPicture(1, first);
    expect(useAlbum.getState().pictures).toEqual({ 1: first });
    keepPicture(2, second);
    expect(useAlbum.getState().pictures).toEqual({ 1: first, 2: second });
    keepPicture(1, again);
    expect(useAlbum.getState().pictures[1]).toBe(again);
    expect(useAlbum.getState().pictures[2]).toBe(second);
    dropAlbum();
    expect(useAlbum.getState().pictures).toEqual({});
  });
});

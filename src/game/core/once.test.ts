import { describe, expect, it, vi } from "vitest";
import { once, sameBut } from "./once";

describe("something that is made when it is first asked for", () => {
  it("is not made before, and only once", () => {
    const make = vi.fn(() => ["a tree"]);
    const trees = once(make);
    expect(make).not.toHaveBeenCalled();
    expect(trees()).toEqual(["a tree"]);
    expect(trees()).toBe(trees());
    expect(make).toHaveBeenCalledTimes(1);
  });

  it("is made only once even if it turns out to be nothing", () => {
    const make = vi.fn(() => undefined);
    const nothing = once(make);
    expect([nothing(), nothing()]).toEqual([undefined, undefined]);
    expect(make).toHaveBeenCalledTimes(1);
  });
});

describe("the same thing with some of it changed", () => {
  const island = () => {
    const layOut = vi.fn(() => ["a tree", "a stone"]);
    return { layOut, land: { deep: 1, get trees() { return layOut(); } } };
  };

  it("has what was changed, and leaves the first one as it was", () => {
    const { land } = island();
    const other = sameBut(land, { deep: 3 });
    expect([other.deep, land.deep]).toEqual([3, 1]);
    expect(other.trees).toEqual(["a tree", "a stone"]);
  });

  it("asks for nothing that is made only when it is asked for", () => {
    const { layOut, land } = island();
    const other = sameBut(land, { deep: 3 });
    expect(layOut).not.toHaveBeenCalled();
    expect(sameBut(other, {}).trees).toEqual(["a tree", "a stone"]);
  });

  it("may have such a thing among what is changed", () => {
    const { layOut, land } = island();
    const more = vi.fn(() => [...land.trees, "a kart"]);
    const other = sameBut(land, { get trees() { return more(); } });
    expect([more, layOut].map((made) => made.mock.calls.length)).toEqual([0, 0]);
    expect(other.trees).toEqual(["a tree", "a stone", "a kart"]);
    expect(land.trees).toEqual(["a tree", "a stone"]);
  });

  it("shows all it has to whoever copies it or goes through it", () => {
    const { land } = island();
    expect({ ...sameBut(land, { deep: 3 }) }).toEqual({ deep: 3, trees: ["a tree", "a stone"] });
  });
});

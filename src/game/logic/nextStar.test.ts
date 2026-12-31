/** Which star calls once another one has been caught. */
import { describe, expect, it } from "vitest";
import { nextStar } from "./nextStar";

const stars = [
  { id: "a", x: 0, y: 1, z: 2 },
  { id: "b", x: 0, y: 1, z: 12 },
  { id: "c", x: 30, y: 1, z: 0 },
  { id: "sky", x: 0, y: 26, z: 5 },
];
const milo = { x: 0, y: 0, z: 0 };

describe("the star that calls next", () => {
  it("is the nearest that is still to be found", () => {
    expect(nextStar(stars, ["a"], milo)?.id).toBe("b");
    expect(nextStar(stars, ["a", "b"], milo)?.id).toBe("c");
  });
  it("is one high up in the sky only when there is no other: nobody walks there", () => {
    expect(nextStar(stars, ["a"], milo)?.id).not.toBe("sky");
    expect(nextStar(stars, ["a", "b", "c"], milo)?.id).toBe("sky");
  });
  it("is none once all are found", () => {
    expect(nextStar(stars, stars.map(({ id }) => id), milo)).toBeNull();
  });
});

/** Who or what a child means with a touch on the picture. */
import { describe, expect, it } from "vitest";
import { onScreen } from "./onScreen";
import { isMeant, whatIsTouched, type Touchable } from "./touched";

/** Behind Milo, who stands at the origin and looks along +z, as it follows him. */
const SHOT = { x: 0, y: 5.4, z: -8.7, lookX: 0, lookY: 1.7, lookZ: 0 };
const WIDE = 844 / 390;
const MILO: Touchable = { kind: "milo", id: "milo", x: 0, y: 0, z: 0, tall: 1.6, wide: 0.4 };
const OLIVE: Touchable = { kind: "friend", id: "olive", x: 4, y: 0, z: 9, tall: 1.5, wide: 0.6 };
const STAR: Touchable = { kind: "star", id: "star-1", x: -3, y: 1, z: 7, tall: 0.6, wide: 0.5 };

const at = (thing: Touchable, up = 0.5) => onScreen({ x: thing.x, y: thing.y + thing.tall * up, z: thing.z }, SHOT, WIDE);
const touch = (x: number, y: number, things: Touchable[] = [MILO, OLIVE, STAR]) => whatIsTouched({ x, y }, things, SHOT, WIDE, 390)?.id ?? null;

describe("a touch on the picture", () => {
  it("means whoever is under it", () => {
    for (const thing of [MILO, OLIVE, STAR]) {
      const { x, y } = at(thing);
      expect(touch(x, y), thing.id).toBe(thing.id);
    }
  });

  it("means them at their feet and at the top of their head as well", () => {
    // Milo is so near that his head is further from his feet than a finger is wide.
    for (const thing of [MILO, OLIVE])
      for (const up of [0.05, 0.95]) {
        const { x, y } = at(thing, up);
        expect(touch(x, y), `${thing.id} at ${up}`).toBe(thing.id);
      }
  });

  it("may miss somebody small by the width of a finger, and no more", () => {
    const { x, y } = at(STAR);
    const pixel = 2 / 844;
    expect(touch(x - 30 * pixel, y)).toBe("star-1");
    expect(touch(x - 70 * pixel, y)).toBeNull();
  });

  it("means nobody on the empty grass, nor somebody behind the camera", () => {
    expect(touch(0.8, -0.8)).toBeNull();
    // Worked out all the same, somebody behind it would be seen upside down in the middle of the picture.
    const behind = { ...OLIVE, x: 1, z: -30 };
    expect(touch(at(behind).x, at(behind).y, [behind])).toBeNull();
  });

  it("means the nearer to the finger where two are close to each other", () => {
    const dottie = { ...OLIVE, id: "dottie", x: 5.2 };
    expect(touch(at(OLIVE).x, at(OLIVE).y, [OLIVE, dottie])).toBe("olive");
    expect(touch(at(dottie).x, at(dottie).y, [OLIVE, dottie])).toBe("dottie");
  });
});

describe("what is too far away", () => {
  it("is not meant: nobody walks for half a minute because of one touch", () => {
    expect(isMeant(OLIVE, MILO)).toBe(true);
    expect(isMeant({ ...OLIVE, z: 60 }, MILO)).toBe(false);
  });
});

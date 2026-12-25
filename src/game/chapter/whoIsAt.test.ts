/** Who is meant when a child taps the picture of Friendship Field. */
import { describe, expect, it } from "vitest";
import { CAMERA } from "@/game/config/player";
import { orbit } from "@/game/logic/cameraGlide";
import type { ShotRuntime } from "@/game/state/runtime";
import { everybodyRound } from "@/test/onTheField";
import { SCREENS, seen } from "@/test/screen";
import { FIELD_START, FIELD_WORLD } from "./fieldPlaces";
import { passenger } from "./cast";
import { sizeOf } from "./sizes";
import { whoIsAt } from "./whoIsAt";

const MILO = { ...FIELD_START };
const crowd = everybodyRound(MILO);
/** The camera behind him as it follows him, or nearer. */
const behind = (aspect: number, far = FIELD_WORLD.cameraRange!.start): ShotRuntime =>
  orbit({ ...MILO, y: MILO.y + CAMERA.targetHeight }, MILO.yaw, FIELD_WORLD.cameraPitch!, far * (aspect < 1 ? CAMERA.portraitDistance / CAMERA.distance : 1), { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0 });

describe("a tap on the crowd", () => {
  it("means whoever is under it, everywhere on every screen", () => {
    for (const [wide, high] of SCREENS) {
      const aspect = wide / high;
      const shot = behind(aspect);
      let [right, asked] = [0, 0];
      for (const one of crowd.figures) {
        const { tall } = sizeOf(passenger(one.who));
        const middle = seen({ x: one.x, y: one.y + tall / 2, z: one.z }, shot, aspect);
        if (middle.far < 0 || Math.abs(middle.x) > 1 || Math.abs(middle.y) > 1) continue;
        asked++;
        if (whoIsAt(middle, crowd.figures, shot, aspect, high) === one.who) right++;
      }
      expect(asked, `${wide}x${high}`).toBeGreaterThan(60);
      // Some stand right behind somebody else: then that one is meant, or this one.
      expect(right / asked, `${wide}x${high}`).toBeGreaterThan(0.93);
    }
  });

  it("means nobody where there is nobody", () => {
    for (const [wide, high] of SCREENS) {
      const aspect = wide / high;
      const shot = behind(aspect);
      // On Milo himself there is room round him; and up in the picture there is only grass.
      expect(whoIsAt({ x: 0, y: 0.97 }, crowd.figures.filter(({ z }) => z > MILO.z - 6), shot, aspect, high), `${wide}x${high}`).toBeNull();
      expect(whoIsAt({ x: 0, y: 0 }, [], shot, aspect, high)).toBeNull();
    }
  });

  it("means the whole of somebody tall, head and feet, and is not strict with the smallest", () => {
    const [wide, high] = [844, 390];
    const shot = behind(wide / high);
    const figure = (who: string) => ({ who, here: true, hop: 0, x: MILO.x + 4, y: MILO.y, z: MILO.z });
    // The giraffe.
    const giraffe = [...crowd.figures].sort((a, b) => sizeOf(passenger(b.who)).tall - sizeOf(passenger(a.who)).tall)[0].who;
    const { tall } = sizeOf(passenger(giraffe));
    for (const share of [0.08, 0.5, 0.95]) {
      const point = seen({ x: MILO.x + 4, y: MILO.y + tall * share, z: MILO.z }, shot, wide / high);
      expect(whoIsAt(point, [figure(giraffe)], shot, wide / high, high), `${share}`).toBe(giraffe);
    }
    // But not the grass beside those long legs.
    const legs = seen({ x: MILO.x + 4 + 0.6 * tall, y: MILO.y + tall / 2, z: MILO.z }, shot, wide / high);
    expect(whoIsAt(legs, [figure(giraffe)], shot, wide / high, high)).toBeNull();
    // A finger is forty pixels wide and more: twenty beside the middle of a small one is near enough.
    const least = [...crowd.figures].sort((a, b) => sizeOf(passenger(a.who)).tall - sizeOf(passenger(b.who)).tall)[0].who;
    const small = seen({ x: MILO.x + 4, y: MILO.y + sizeOf(passenger(least)).tall / 2, z: MILO.z }, shot, wide / high);
    const beside = (pixels: number) => whoIsAt({ x: small.x + (2 * pixels) / wide, y: small.y }, [figure(least)], shot, wide / high, high);
    expect(beside(20)).toBe(least);
    expect(beside(60)).toBeNull();
  });

  it("means somebody who hops where they are just now, up in the air", () => {
    const [wide, high] = [1280, 720];
    const shot = behind(wide / high, 9);
    const one = { who: "penny", here: true, hop: 1.5, x: MILO.x + 1, y: MILO.y, z: MILO.z };
    const { tall } = sizeOf(passenger("penny"));
    const at = (up: number) => whoIsAt(seen({ x: one.x, y: one.y + up, z: one.z }, shot, wide / high), [one], shot, wide / high, high);
    expect(at(1.5 + 0.8 * tall)).toBe("penny");
    expect(at(0.1)).toBeNull();
  });

  it("goes by who is there: not by those who are still on their way to the field, nor by anybody behind the camera", () => {
    const shot = behind(1.6);
    const one = { who: "penny", here: true, hop: 0, x: MILO.x, y: MILO.y, z: MILO.z };
    const at = seen({ x: one.x, y: one.y + 0.9, z: one.z }, shot, 1.6);
    expect(whoIsAt(at, [one], shot, 1.6, 720)).toBe("penny");
    expect(whoIsAt(at, [{ ...one, here: false }], shot, 1.6, 720)).toBeNull();
    // As far behind the camera as Milo is in front of it, and head down: that would be the very same spot of the picture.
    const back = { ...one, x: 2 * shot.x - one.x, y: 2 * shot.y - one.y - sizeOf(passenger("penny")).tall, z: 2 * shot.z - one.z };
    expect(whoIsAt(at, [back], shot, 1.6, 720)).toBeNull();
  });
});

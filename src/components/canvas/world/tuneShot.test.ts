import { describe, expect, it } from "vitest";
import { PLAYER, viewAngle } from "@/game/config/player";
import { angleDelta } from "@/game/core/math";
import { aboveGround, type Shot } from "@/game/logic/cameraGlide";
import { inPicture } from "@/game/logic/homecoming";
import { staysInPicture, TUNE_SHOT, tuneShot, tuneYaw } from "@/game/logic/tuneShot";
import { MUSIC_REACH, nearMusicBox } from "@/game/world/music";
import type { World } from "@/game/world/types";
import { ALL_WORLDS } from "@/game/world/worlds";
import { MUSIC_BOX_SCALE, MUSIC_BOX_SIZE } from "./musicBoxModel";

const SCREENS = [
  { name: "a phone held sideways", wide: 844, high: 390 },
  { name: "a small phone held sideways", wide: 568, high: 320 },
  { name: "a phone held upright", wide: 390, high: 664 },
  { name: "a small phone held upright", wide: 320, high: 568 },
  { name: "a laptop", wide: 1280, high: 720 },
] as const;

/** Where the tune's plate ends, from the upper edge, in pixels, as `hud.css` lays it out in letters of 16 pixels. */
const plateEnds = (high: number) => (high <= 496 ? 3.7 : 4.9) * 16 + 3.7 * 16;

/** So many pixels from the edge of the screen the stick ends, as `hud.css` lays it out in letters of 16 pixels. */
const THUMB = 154;

/** Everywhere Milo may be as the box plays: before it, beside it, and on every one of the stones. */
function places(world: World): { x: number; y: number; z: number }[] {
  const { music, chimes } = world;
  const round = Array.from({ length: 8 }, (_, i) => {
    const x = music.x + Math.sin(music.yaw + (i / 8) * Math.PI * 2) * MUSIC_REACH * 0.95;
    const z = music.z + Math.cos(music.yaw + (i / 8) * Math.PI * 2) * MUSIC_REACH * 0.95;
    return { x, y: world.groundHeight(x, z), z };
  });
  return [...round, ...chimes.map(({ x, y, z }) => ({ x, y, z }))];
}

/** The picture with Milo at one place, after he has started the tune at another. */
function shotFrom(world: World, began: { x: number; z: number }, milo: { x: number; y: number; z: number }, screen: { wide: number; high: number }) {
  const aspect = screen.wide / screen.high;
  const fov = (viewAngle(aspect) * Math.PI) / 180;
  const yaw = tuneYaw(world.music, world.chimes, began);
  const at: Shot = { x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0 };
  aboveGround(world, tuneShot({ yaw, fov, aspect, width: screen.wide, box: world.music, stones: world.chimes, milo }, at));
  return { yaw, view: { ...at, fov, aspect, card: 0 } };
}

describe.each(ALL_WORLDS.map((world) => [world.id, world] as const))("the music box of %s while a tune is going", (_, world) => {
  it.each(SCREENS)("shows every stone, Milo and the box clear of the plate and the thumbs, on $name", (screen) => {
    const top = 1 - (2 * plateEnds(screen.high)) / screen.high;
    const all = places(world);
    for (const [began, milo] of all.flatMap((a) => all.map((b) => [a, b] as const))) {
      const { view } = shotFrom(world, began, milo, screen);
      const see = (what: string, x: number, y: number, z: number) => {
        const { depth, across, up } = inPicture(view, { x, y, z });
        // The stick and the buttons take the corners below a third of the height, each so many pixels wide.
        const between = up > -1 / 3 - 0.03 || (screen.wide > screen.high && up > -0.6 && Math.abs(across) < 1 - (2 * THUMB) / screen.wide);
        if (depth > 2 && Math.abs(across) < 1 && up < top && between) return;
        expect.unreachable(`${what} is seen ${across.toFixed(2)} across and ${up.toFixed(2)} up`);
      };
      for (const stone of world.chimes) {
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) see(stone.id, stone.x + dx * stone.radius * 0.7, stone.y, stone.z + dz * stone.radius * 0.7);
      }
      see("Milo's feet", milo.x, milo.y, milo.z);
      see("Milo's face", milo.x, milo.y + 2 * PLAYER.centerHeight, milo.z);
      see("the box", world.music.x, world.music.y + MUSIC_BOX_SIZE.star[1] * MUSIC_BOX_SCALE, world.music.z);
    }
  });

  it("has no hill, house or box before a stone", () => {
    const { music } = world;
    for (const screen of SCREENS) {
      for (const milo of places(world)) {
        const { view } = shotFrom(world, milo, milo, screen);
        for (const stone of world.chimes) {
          for (let t = 0.02; t < 0.97; t += 0.02) {
            const [x, z] = [view.x + (stone.x - view.x) * t, view.z + (stone.z - view.z) * t];
            const y = view.y + (stone.y + 0.1 - view.y) * t;
            expect(y, `${stone.id} seen from ${milo.x.toFixed(1)} ${milo.z.toFixed(1)}`).toBeGreaterThan(Math.max(world.groundHeight(x, z), world.propHeight(x, z)));
            if (Math.hypot(x - music.x, z - music.z) < MUSIC_BOX_SIZE.halfDepth * MUSIC_BOX_SCALE) expect(y).toBeGreaterThan(music.y + MUSIC_BOX_SIZE.height * MUSIC_BOX_SCALE);
          }
        }
      }
    }
  });

  it("has the stones before Milo as it begins, and all of them near enough to be shown", () => {
    for (const milo of places(world)) {
      const yaw = tuneYaw(world.music, world.chimes, milo);
      const middle = world.chimes.reduce((sum, { x, z }) => sum + (x - milo.x) * Math.sin(yaw) + (z - milo.z) * Math.cos(yaw), 0) / world.chimes.length;
      // Or all round him, where he stands in their very middle.
      expect(middle).toBeGreaterThan(-0.3);
      expect(staysInPicture(false, Math.hypot(milo.x - world.music.x, milo.z - world.music.z))).toBe(true);
    }
  });
});

describe("the way the picture looks", () => {
  const world = ALL_WORLDS[0];
  it("is over the box to its stones for a child who has come to its front", () => {
    const { music } = world;
    const front = { x: music.x + Math.sin(music.yaw) * 2, z: music.z + Math.cos(music.yaw) * 2 };
    expect(Math.abs(angleDelta(tuneYaw(music, world.chimes, front), music.yaw + Math.PI))).toBeLessThan(0.05);
  });

  it("does not depend on a step more or less in the middle of them all", () => {
    const middle = { x: 0, z: 0 };
    for (const { x, z } of world.chimes) {
      middle.x += x / world.chimes.length;
      middle.z += z / world.chimes.length;
    }
    for (const step of [0.1, -0.1]) {
      expect(Math.abs(angleDelta(tuneYaw(world.music, world.chimes, { x: middle.x + step, z: middle.z }), world.music.yaw + Math.PI))).toBeLessThan(1e-6);
    }
  });

  it("lets go of a Milo who walks away, and takes him in again a little nearer", () => {
    expect(staysInPicture(true, TUNE_SHOT.strays - 0.1)).toBe(true);
    expect(staysInPicture(true, TUNE_SHOT.strays + 0.1)).toBe(false);
    expect(staysInPicture(false, TUNE_SHOT.strays - 0.1)).toBe(false);
    // Twelve meters off he is on his way to something else.
    expect(staysInPicture(true, 12)).toBe(false);
    // Wherever the box can be asked again, on the widest arc too, it is the stones that are seen.
    for (const { music, chimes } of ALL_WORLDS) expect(nearMusicBox({ x: music.x + TUNE_SHOT.returns, y: music.y, z: music.z }, music, chimes)).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { angleDelta } from "@/game/core/math";
import { createRng, randRange } from "@/game/core/rng";
import type { Point3 } from "@/game/world/types";
import { ALL_WORLDS } from "@/game/world/worlds";
import { CAMERA } from "@/game/config/player";
import { aboveGround, beginGlide, followDistance, glideOn, GLIDE, orbit, type Shot } from "./cameraGlide";
import { createMenuShot, menuShot } from "./menuShot";
import { STAGE_PITCH } from "./stageShot";

const nothing = (): Shot => ({ x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0 });
/** From so far off and so steeply above a place, looking that way. */
const from = (x: number, y: number, z: number, yaw: number, down: number, far: number) => orbit({ x, y, z }, yaw, down, far, nothing());
/** How a camera is turned: which way it looks, how far down, and from how far off. */
function bearing({ x, y, z, lookX, lookY, lookZ }: Shot): { yaw: number; down: number; far: number } {
  const flat = Math.hypot(lookX - x, lookZ - z);
  return { yaw: Math.atan2(lookX - x, lookZ - z), down: Math.atan2(y - lookY, flat), far: Math.hypot(flat, y - lookY) };
}
/** How far the picture is turned from one frame to the next. */
function turned(one: Shot, next: Shot): number {
  const [a, b] = [bearing(one), bearing(next)];
  return Math.hypot(angleDelta(a.yaw, b.yaw), b.down - a.down);
}
const numbers = ({ x, y, z, lookX, lookY, lookZ }: Shot) => [x, y, z, lookX, lookY, lookZ];
type Ground = Parameters<typeof aboveGround>[0];
const landOf = (groundHeight: (x: number, z: number) => number, seaLevel = -100) => ({ config: { seaLevel }, groundHeight }) as unknown as Ground;
/** Nothing is in the camera's way. */
const EMPTY = landOf(() => -100);
/** A ridge along the z axis, ten metres high and as wide on either side. */
const RIDGE = landOf((x) => Math.max(0, 10 - Math.abs(x)), 0);

/** What a camera looks at. */
const lookOf = ({ lookX, lookY, lookZ }: Shot): Point3 => ({ x: lookX, y: lookY, z: lookZ });

/** Every frame of a glide, the shot it sets out from first, and how long it took. Milo is where it sets out to look, unless told otherwise. */
function glided(start: Shot, to: (t: number) => Shot, { seconds = 1, fps = 60, calm = false, land = EMPTY, milo = lookOf(start) } = {}) {
  const glide = beginGlide(start, seconds, calm);
  const frames = [start];
  for (let i = 1; i < 20 * fps; i++) {
    const out = nothing();
    const there = glideOn(glide, to(i / fps), 1 / fps, out, milo, land);
    frames.push(out);
    if (there) return { frames, took: i / fps, fps };
  }
  throw new Error("it never gets there");
}
const quickest = ({ frames, fps }: { frames: Shot[]; fps: number }) => Math.max(...frames.slice(1).map((next, i) => turned(frames[i], next))) * fps;

/** Pairs of shots that lie any which way to one another: near and far, level and steep, up to sixty metres apart. */
const PAIRS = (() => {
  const rng = createRng(77);
  const any = () => from(randRange(rng, -30, 30), randRange(rng, 0, 12), randRange(rng, -30, 30), randRange(rng, -Math.PI, Math.PI), randRange(rng, 0.05, 1.4), randRange(rng, 5, 60));
  return Array.from({ length: 120 }, () => [any(), any()] as const);
})();

describe("the camera's way from one shot to the next", () => {
  it("sets out from the one, gently, and ends right on the other", () => {
    for (const [start, end] of PAIRS) {
      const { frames } = glided(start, () => end);
      expect(turned(frames[0], frames[1])).toBeLessThan(0.02);
      expect(turned(frames.at(-2)!, frames.at(-1)!)).toBeLessThan(0.02);
      numbers(frames.at(-1)!).forEach((value, i) => expect(value).toBeCloseTo(numbers(end)[i], 9));
    }
  });

  it("never whips the picture round, however the two lie to one another, and at any rate of frames", () => {
    expect(GLIDE.most).toBeLessThanOrEqual(2.7);
    for (const fps of [24, 60, 144]) {
      // And wherever Milo is, too.
      PAIRS.forEach(([start, end], i) => expect(quickest(glided(start, () => end, { fps, milo: lookOf(PAIRS[(i * 7) % PAIRS.length][i % 2]) }))).toBeLessThan(GLIDE.most * 1.01));
    }
    // From right in front of somebody to right behind them as well: a straight line would go through their head.
    const [front, behind] = [from(0, 1.7, 0, 0, 0.3, 9), from(0, 1.7, 0, Math.PI, 0.3, 9)];
    const round = glided(front, () => behind);
    expect(quickest(round)).toBeLessThan(GLIDE.most * 1.01);
    for (const shot of round.frames) expect(bearing(shot).far).toBeCloseTo(9, 6);
  });

  it("goes round what it looks at the short way, no nearer to it than the nearer of the two and no further off than the other", () => {
    for (const [start, other] of PAIRS) {
      // The same place, seen from elsewhere.
      const to = bearing(other);
      const end = orbit(lookOf(start), to.yaw, to.down, to.far, nothing());
      const [a, b] = [bearing(start), bearing(end)];
      // Milo may be just there, or a long way behind it.
      const look = lookOf(start);
      const behind = { x: look.x + (look.x - start.x) * 2, y: look.y, z: look.z + (look.z - start.z) * 2 };
      for (const milo of [look, behind]) {
        const { frames } = glided(start, () => end, { milo });
        let round = 0;
        frames.slice(1).forEach((shot, i) => {
          const now = bearing(shot);
          round += angleDelta(bearing(frames[i]).yaw, now.yaw);
          expect(now.far).toBeGreaterThan(Math.min(a.far, b.far) * (milo === look ? 1 : 0.3) - 1e-6);
          expect(now.far).toBeLessThan(Math.max(a.far, b.far) + 1e-6);
          expect(now.down).toBeGreaterThan(Math.min(a.down, b.down) - 1e-6);
          expect(now.down).toBeLessThan(Math.max(a.down, b.down) + 1e-6);
          // The camera is never further from the place than in the two shots.
          expect(Math.hypot(shot.x - look.x, shot.y - look.y, shot.z - look.z)).toBeLessThan(Math.max(a.far, b.far) + 1e-6);
        });
        expect(round).toBeCloseTo(angleDelta(a.yaw, b.yaw), 6);
      }
    }
  });

  it("may be given the very shot it moves to set out from, as the game's camera does", () => {
    for (const [start, end] of PAIRS.slice(0, 20)) {
      const shot = { ...start };
      const glide = beginGlide(shot, 1, false);
      const own = [];
      for (let there = false; !there; ) {
        there = glideOn(glide, end, 1 / 60, shot, lookOf(start), EMPTY);
        own.push(numbers(shot));
      }
      expect(own).toEqual(glided(start, () => end).frames.slice(1).map(numbers));
    }
  });

  it("takes the time that is asked for, and longer only for a long way round: two seconds at the most", () => {
    const usual = glided(from(0, 1, 0, 0.2, 0.4, 9), () => from(3, 1, 2, 0.7, 0.5, 7), { seconds: 0.9 });
    expect(usual.took).toBeCloseTo(0.9, 1);
    const half = glided(from(0, 1, 0, 0, 0.4, 9), () => from(3, 1, 2, 3.1, 0.4, 7), { seconds: 0.9 });
    expect(half.took).toBeGreaterThan(1.5);
    for (const [start, end] of PAIRS) expect(glided(start, () => end).took).toBeLessThan(2.05);
  });

  it("goes round Milo, who stays well in the picture, also to a shot that looks past him at what is ahead", () => {
    const milo = { x: 3, y: 1.7, z: -2 };
    for (let way = 0.2; way < 6.2; way += 0.5) {
      // From wherever he has been looked at, to right behind him, looking over his head and far ahead; and back again.
      const at = orbit(milo, way, 0.4, 12, nothing());
      const past = { ...from(milo.x, milo.y + 1, milo.z, 0, 0.25, 7) };
      Object.assign(past, { lookX: past.x, lookY: past.y - Math.tan(0.25) * 20, lookZ: past.z + 20 });
      for (const [start, end] of [[at, past], [past, at]]) {
        for (const shot of glided(start, () => end, { milo }).frames) {
          const [d, m] = [[shot.lookX - shot.x, shot.lookY - shot.y, shot.lookZ - shot.z], [milo.x - shot.x, milo.y - shot.y, milo.z - shot.z]];
          const cos = (d[0] * m[0] + d[1] * m[1] + d[2] * m[2]) / Math.hypot(...d) / Math.hypot(...m);
          // Within nine degrees of the middle of the picture: an upright phone shows twice that on either side.
          expect((Math.acos(Math.min(1, cos)) * 180) / Math.PI, `from ${way.toFixed(1)}`).toBeLessThan(9);
        }
      }
    }
  });

  it("looks as far past him all the way as it does in the two shots, for what stands before that steps aside", () => {
    const milo = { x: 3, y: 1.7, z: -2 };
    const at = orbit(milo, 2, 0.4, 12, nothing());
    const past = from(3, 1, 22, 0.1, 0.3, 30);
    for (const [start, end] of [[at, past], [past, at]]) {
      const { frames } = glided(start, () => end, { milo });
      const fars = frames.map((shot) => bearing(shot).far);
      expect(fars[1]).toBeCloseTo(bearing(start).far, 0);
      expect(fars.at(-2)).toBeCloseTo(bearing(end).far, 0);
      // From the one to the other without a step back.
      const way = Math.sign(bearing(end).far - bearing(start).far);
      for (let i = 1; i < fars.length; i++) expect((fars[i] - fars[i - 1]) * way).toBeGreaterThan(-1e-9);
    }
  });

  it("goes on round the same side when what it goes to moves on meanwhile, and ends on that", () => {
    // Somebody it is to be behind of turns past right behind the camera, and flies away.
    for (const way of [1, -1]) {
      const to = (t: number) => from(t * 10, 1, 0, way * (Math.PI - 0.3 + t * 0.6), 0.3, 9);
      const { frames, took, fps } = glided(from(0, 1, 0, 0, 0.3, 9), to);
      expect(quickest({ frames, fps })).toBeLessThan(GLIDE.most + 0.65);
      expect(turned(frames.at(-1)!, to(took))).toBeLessThan(1e-6);
      let round = 0;
      frames.slice(1).forEach((shot, i) => {
        round += angleDelta(bearing(frames[i]).yaw, bearing(shot).yaw);
      });
      expect(Math.sign(round)).toBe(way);
      expect(Math.abs(round)).toBeGreaterThan(Math.PI);
    }
  });

  it("is told where it is to end a moment late, as when Milo has been set down somewhere, and is hardly quicker for that", () => {
    for (const late of [1, 2, 4]) {
      const to = (t: number) => (t * 60 < late + 0.5 ? from(0, 1, 0, 0.1, 0.4, 9) : from(0, 1, 0, 3, 0.4, 9));
      expect(quickest(glided(from(0, 1, 0, 0, 0.4, 9), to))).toBeLessThan(GLIDE.most + 0.4);
    }
  });

  it("is a cut for whoever asks for less motion", () => {
    for (const [start, end] of PAIRS.slice(0, 20)) {
      const { frames } = glided(start, () => end, { calm: true });
      expect(frames).toHaveLength(2);
      numbers(frames[1]).forEach((value, i) => expect(value).toBeCloseTo(numbers(end)[i], 9));
    }
  });

  it("does not spin over a place that is looked at from straight above", () => {
    const above = from(4, 0, 4, 0, Math.PI / 2, 30);
    const { frames } = glided(above, () => from(0, 1, 0, 2.5, 0.4, 9));
    for (const shot of frames) for (const value of numbers(shot)) expect(Number.isFinite(value)).toBe(true);
    expect(quickest({ frames: frames.slice(1), fps: 60 })).toBeLessThan(GLIDE.most * 1.01);
    expect(Math.abs(angleDelta(bearing(frames[3]).yaw, 2.5))).toBeLessThan(0.01);
  });
});

describe("a camera over hilly ground", () => {
  const highest = ({ x, y, lookX, lookY }: Shot) =>
    Math.min(...Array.from({ length: 21 }, (_, i) => i / 20).slice(0, 17).map((t) => y + (lookY - y) * t - RIDGE.groundHeight(x + (lookX - x) * t, 0)));

  it("rises over a hill that is in its way, as gently as it does everything else, and never goes through it", () => {
    const ways = [
      // Straight across, looking along the ridge; across and round to look back; and round a place on the slope.
      [from(-16, 1.5, 0, 0.3, 0.3, 9), from(16, 1.5, 0, 0.3, 0.3, 9)],
      [from(-20, 1.5, 0, Math.PI / 2, 0.3, 9), from(20, 1.5, 4, -Math.PI / 2 + 0.2, 0.3, 9)],
      [from(-8, 3.5, 0, Math.PI / 2, 0.3, 12), from(-8, 3.5, 0, -Math.PI / 2 + 0.3, 1.1, 12)],
    ] as const;
    for (const fps of [24, 60, 144]) {
      ways.forEach(([start, end], i) => {
        const { frames } = glided(start, () => end, { fps, land: RIDGE });
        for (const shot of frames) expect(shot.y, `way ${i + 1} at ${fps}, at ${shot.x.toFixed(1)}`).toBeGreaterThan(RIDGE.groundHeight(shot.x, shot.z) + 0.3);
        expect(quickest({ frames, fps }), `way ${i + 1} at ${fps}`).toBeLessThan(Math.PI);
        numbers(frames.at(-1)!).forEach((value, k) => expect(value).toBeCloseTo(numbers(end)[k], 9));
      });
    }
    // Close over a slope, along which it goes, it rises next to nothing.
    const slope = landOf((x) => x * 0.35);
    const over = (x: number, yaw: number) => aboveGround(slope, from(x, x * 0.35 + 1, 0, yaw, 0.05, 9));
    for (const [start, end] of [[over(0, 0.4), over(6, 2.4)], [over(6, -1.2), over(-6, 1.4)]]) {
      const plain = glided(start, () => end).frames;
      glided(start, () => end, { land: slope }).frames.forEach((shot, i) => expect(shot.y - (plain[i] ?? shot).y).toBeLessThan(1.5));
    }
    // Where there is no hill in its way it does not rise at all.
    const [start, end] = [from(-60, 1, 0, 0, 0.3, 9), from(-45, 1, 0, 1, 0.3, 9)];
    expect(glided(start, () => end, { land: RIDGE }).frames).toEqual(glided(start, () => end).frames);
  });

  it("is lifted out of a hill, and over one that hides what it looks at", () => {
    const inside = aboveGround(RIDGE, from(-8, 1, 0, -Math.PI / 2, 0.2, 9));
    expect(inside.y).toBeGreaterThan(RIDGE.groundHeight(inside.x, 0) + 0.85);
    const behind = aboveGround(RIDGE, from(-12, 1, 0, -Math.PI / 2, 0.3, 26));
    expect(highest(behind)).toBeGreaterThan(0.2);
    // Only up: what it looks at and where it is over stay the same.
    const plain = from(-12, 1, 0, -Math.PI / 2, 0.3, 26);
    expect([behind.x, behind.z, behind.lookX, behind.lookY, behind.lookZ]).toEqual([plain.x, plain.z, plain.lookX, plain.lookY, plain.lookZ]);
    // The water is a floor to it as well.
    const sea = landOf(() => -6, 0);
    expect(aboveGround(sea, from(0, -1, 0, 1, 0, 9)).y).toBeGreaterThan(0.5);
    const clear = from(-40, 1, 0, Math.PI / 2, 0.4, 9);
    expect(aboveGround(RIDGE, { ...clear })).toEqual(clear);
  });

  it("leaves the title's shot and the shots of the play mats as they are on every island, so that nothing jumps when a glide begins there or ends there", () => {
    const lifted: string[] = [];
    for (const world of ALL_WORLDS) {
      const check = (what: string, shot: Shot) => {
        const by = aboveGround(world, { ...shot }).y - shot.y;
        if (by > 0.01) lifted.push(`${world.id}, ${what}: ${by.toFixed(2)}`);
      };
      for (let time = 0; time < 210; time += 7) {
        for (const aspect of [0.5, 1.8]) {
          const { position, look } = menuShot(createMenuShot(), time, aspect, false, world.menuFocus, world.menuHeight);
          check(`title at ${time} s`, { ...position, lookX: look.x, lookY: look.y, lookZ: look.z });
        }
      }
      for (const { id, stage } of world.npcs) {
        if (!stage) continue;
        for (const [name, pitch] of Object.entries(STAGE_PITCH)) for (const far of [7, 11, 16]) for (const z of [-1.5, 1.5]) check(`${id}'s mat, ${name}, ${far} m`, from(stage.x, stage.y, stage.z + z, Math.PI, pitch, far));
      }
    }
    expect(lifted).toEqual([]);
  });
});

describe("how far behind Milo the camera follows him", () => {
  const range = { start: 18, least: 9, most: 26 };

  it("is as a child has zoomed it, and farther on a screen that stands upright", () => {
    expect(followDistance({ distance: 9.5, range: { start: 9.5, least: 6, most: 15 } }, 0, 16 / 9)).toBe(9.5);
    expect(followDistance({ distance: 12, range }, 0, 1280 / 720)).toBe(12);
    expect(followDistance({ distance: 12, range }, 0, 390 / 664)).toBeCloseTo((12 * CAMERA.portraitDistance) / CAMERA.distance, 9);
  });

  it("is as far as it goes once the camera has stepped back, whatever it was, and in between on the way", () => {
    for (const distance of [9, 18, 26]) {
      expect(followDistance({ distance, range }, 1, 2)).toBe(26);
      expect(followDistance({ distance, range }, 0.5, 2)).toBe((distance + 26) / 2);
    }
    expect(followDistance({ distance: 18, range }, 1, 0.5)).toBeCloseTo((26 * CAMERA.portraitDistance) / CAMERA.distance, 9);
  });
});

import { describe, expect, it } from "vitest";
import type { PlaneInput } from "@/game/logic/plane";
import { drawingTo, SKY_FIELD, SKY_FIGURES, startSkyDrawing, tickSkyDrawing, type SkyDrawingState, type SkyFigureId } from "@/game/logic/skyDrawing";
import { lowCraft } from "@/game/logic/lowFlight";
import type { Point2 } from "@/game/world/types";
import { pointAt } from "@/test/airfieldGames";
import { apart } from "@/test/colours";
import { SCREENS, seen } from "@/test/screen";
import { roomOn, screenOf } from "../funfair/rooms";
import { newShot } from "../peaks/shots";
import { LOW_SIZE, lowShot } from "./lowShots";
import { PAINT, WATER } from "./palette";
import { MIDDLE } from "./planeRide";
import { bobOf, cutTo, PAPER, pictureOf, PictureShown, PUFFS_AT } from "./skyPicture";
import { PUFF } from "./skyPieces";

const FIGURES: readonly SkyFigureId[] = ["kite", "fish", "rocket"];
const BOTH = FIGURES.flatMap((figure) => [false, true].map((turned) => ({ figure, turned, picture: pictureOf(figure, turned), label: `${figure}${turned ? " turned" : ""}` })));

/** Whether a place is within an outline. */
const inside = ({ x, z }: Point2, outline: readonly Point2[]) =>
  outline.reduce((is, a, i) => {
    const b = outline[(i + 1) % outline.length];
    return a.z > z !== b.z > z && x < a.x + ((z - a.z) / (b.z - a.z)) * (b.x - a.x) ? !is : is;
  }, false);
/** How far a place is from the nearest edge of an outline. */
const toEdge = ({ x, z }: Point2, outline: readonly Point2[]) =>
  Math.min(
    ...outline.map((a, i) => {
      const b = outline[(i + 1) % outline.length];
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const share = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(a.x + dx * share - x, a.z + dz * share - z);
    }),
  );
const middleOf = (points: readonly Point2[]): Point2 => ({ x: points.reduce((sum, p) => sum + p.x, 0) / points.length, z: points.reduce((sum, p) => sum + p.z, 0) / points.length });

describe("the finished pictures", () => {
  it("are filled out right to their outline, each place of them in one colour, and nothing beyond it", () => {
    for (const { picture, label } of BOTH) {
      const outline = picture.corners.slice(picture.closes);
      const fills = picture.patches.filter((patch) => patch.over === 0);
      const wrong: string[] = [];
      for (let x = -24; x <= 24; x += 0.7) {
        for (let z = -24; z <= 24; z += 0.7) {
          const at = { x, z };
          if ([outline, ...fills.map((fill) => fill.points)].some((edge) => toEdge(at, edge) < 0.1)) continue;
          if (fills.filter((fill) => inside(at, fill.points)).length !== (inside(at, outline) ? 1 : 0)) wrong.push(`${x.toFixed(1)} ${z.toFixed(1)}`);
        }
      }
      expect(wrong, label).toEqual([]);
    }
  });

  it("have some things drawn upon them, wholly on the picture or on the kite's tail", () => {
    for (const { figure, picture, label } of BOTH) {
      const more = picture.patches.filter((patch) => patch.over > 0);
      expect(more.length, label).toBeGreaterThan(1);
      const outline = picture.corners.slice(picture.closes);
      const tail = picture.corners.slice(0, picture.closes);
      for (const { points } of more) {
        if (figure === "kite") expect(Math.min(...tail.map((corner) => Math.hypot(corner.x - middleOf(points).x, corner.z - middleOf(points).z))), label).toBeLessThan(1.7);
        else expect(points.every((p) => inside(p, outline) || toEdge(p, outline) < 0.01), label).toBe(true);
      }
    }
  });

  it("are in bright colours: each patch stands out from the sea and from what it lies on or beside, and so does the pen", () => {
    for (const { picture, label } of BOTH) {
      const { patches, pen } = picture;
      for (const ink of [pen, PAINT.white]) expect(apart(ink, WATER.deep), label).toBeGreaterThan(0.2);
      expect(apart(pen, PAINT.white), label).toBeGreaterThan(0.25);
      patches.forEach((patch, i) => {
        if (patch.over === 0) expect(apart(patch.colour, WATER.deep), `${label} ${i}`).toBeGreaterThan(0.2);
        // What it lies on, uppermost of all, or whom it has a side in common with.
        const under = patches.filter((other) => other.over < patch.over && patch.points.some((p) => inside(p, other.points)));
        const others = [
          ...under.filter(({ over }) => over === Math.max(...under.map((other) => other.over))),
          ...patches.slice(0, i).filter((other) => other.over === patch.over && patch.points.filter((p) => toEdge(p, other.points) < 0.01).length > 1),
        ];
        for (const other of others) expect(apart(patch.colour, other.colour), `${label} ${i}`).toBeGreaterThan(0.1);
      });
    }
    // Every picture has a pen of its own.
    for (const a of FIGURES) for (const b of FIGURES) if (a !== b) expect(apart(pictureOf(a, false).pen, pictureOf(b, false).pen)).toBeGreaterThan(0.1);
  });

  it("meet along the sticks of the kite, as cloth that is sewn to them", () => {
    for (const turned of [false, true]) {
      const { patches, extras } = pictureOf("kite", turned);
      const cloths = patches.filter(({ over }) => over === 0);
      expect(extras.length).toBeGreaterThan(1);
      for (const [from, to] of extras) {
        for (const share of [0.1, 0.35, 0.6, 0.9]) {
          const at = { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share };
          expect(cloths.filter(({ points }) => toEdge(at, points) < 1e-6).length, `${at.x.toFixed(1)}, ${at.z.toFixed(1)}`).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it("have their corners where the numbers hang, the other way round as well, and all their lines with them", () => {
    for (const round of [1, 2, 3]) {
      const seen = new Set<boolean>();
      for (let seed = 1; seed <= 8; seed++) {
        const state = startSkyDrawing(round, seed, 0);
        const picture = pictureOf(state.figure, state.turned);
        seen.add(state.turned);
        for (const { x, z, step } of state.puffs) {
          if (step === null) continue;
          expect(picture.corners[step].x + SKY_FIELD.x).toBeCloseTo(x, 9);
          expect(picture.corners[step].z + SKY_FIELD.z).toBeCloseTo(z, 9);
        }
        expect(picture.closes).toBe(SKY_FIGURES[state.figure].closes);
        expect(picture.extras.map((line) => line.length)).toEqual(SKY_FIGURES[state.figure].extras.map((line) => line.length));
        picture.extras.flat().forEach((p, i) => {
          const as = SKY_FIGURES[state.figure].extras.flat()[i];
          expect([p.x, p.z]).toEqual([state.turned ? expect.closeTo(-as.x, 9) : as.x, as.z]);
        });
      }
      expect(seen.size).toBe(2);
    }
    for (const figure of FIGURES) {
      const [as, turned] = [pictureOf(figure, false), pictureOf(figure, true)];
      as.patches.forEach((patch, i) => {
        expect(turned.patches[i].colour).toBe(patch.colour);
        patch.points.forEach((p, k) => expect([turned.patches[i].points[k].x, turned.patches[i].points[k].z]).toEqual([expect.closeTo(-p.x, 9), p.z]));
      });
    }
  });
});

describe("a line that is being drawn", () => {
  const line = [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 3 }];
  const long = (share: number) => cutTo(line, share).reduce((sum, { ax, az, bx, bz }) => sum + Math.hypot(bx - ax, bz - az), 0);

  it("goes from its beginning just as far as it is drawn, round its corners", () => {
    expect(cutTo(line, 0)).toEqual([]);
    expect(cutTo(line, 2 / 7)).toEqual([{ ax: 0, az: 0, bx: 2, bz: 0 }]);
    expect(cutTo(line, 5 / 7)).toEqual([{ ax: 0, az: 0, bx: 4, bz: 0 }, { ax: 4, az: 0, bx: 4, bz: expect.closeTo(1, 9) }]);
    for (const share of [0.1, 0.4, 0.7, 1]) expect(long(share)).toBeCloseTo(7 * share, 9);
    expect(cutTo(line, 1)).toHaveLength(2);
  });
});

/** A round as it is played, frame by frame, and what is to be seen of it. */
function play(round: number, seed: number, { rate = 60, calm = false, hands = (s: SkyDrawingState): PlaneInput => pointAt(s.plane, drawingTo(s)), most = 120, after = 1, shown = new PictureShown() } = {}) {
  let state = startSkyDrawing(round, seed, 0);
  const frames = [];
  let done = 0;
  for (let i = 1; i <= most * rate; i++) {
    const now = i / rate;
    state = tickSkyDrawing(state, now, hands(state)).state;
    shown.show(state, 1 / rate, calm);
    const { line, alive, ready, badges, puffs, patches, extras } = shown;
    frames.push({ now, state, line, alive, ready, badges: [...badges], puffs: puffs.map((puff) => ({ ...puff })), patches: [...patches], extras: [...extras] });
    if (state.phase === "done") done ||= now;
    if (done && now - done >= after) break;
  }
  return frames;
}
const ROUNDS = [1, 2, 3] as const;
const PLAYED = ROUNDS.map((round) => play(round, 4));

describe("a picture as it is drawn", () => {
  it("has a line from each number she has flown through to the next, and never beyond them", () => {
    for (const frames of PLAYED) {
      const count = SKY_FIGURES[frames[0].state.figure].corners.length;
      let before = 0;
      const wrong: string[] = [];
      for (const { now, state, line } of frames) {
        const most = state.phase === "play" ? Math.max(0, state.next - 1) : count;
        if (line > most || line < before || line - before > 0.08) wrong.push(`${now.toFixed(2)}: ${before} to ${line}, at ${state.next}`);
        before = line;
      }
      expect(wrong).toEqual([]);
      // The line keeps up with her: by the time she is at the next number it is there.
      for (const { state, line } of frames) if (state.phase === "play" && state.next > 1) expect(line).toBeGreaterThan(state.next - 2);
      const last = frames[frames.length - 1];
      expect(last.line).toBe(count);
    }
  });

  it("leaves a badge where each number was, as soon as it is taken", () => {
    for (const frames of PLAYED) {
      for (const { state, badges, puffs } of frames) {
        if (state.phase !== "play") continue;
        badges.forEach((size, step) => step >= state.next && expect(size).toBe(0));
        state.puffs.forEach(({ step }, i) => (step === null || step >= state.next) && expect(puffs[i].size).toBe(1));
      }
      // Half a second after it is taken the puff is gone and the badge is there.
      const count = SKY_FIGURES[frames[0].state.figure].corners.length;
      for (let step = 0; step < count - 1; step++) {
        const taken = frames.find(({ state }) => state.next > step)!.now;
        const later = frames.find(({ now }) => now > taken + 0.5)!;
        expect(later.puffs[step].size).toBe(0);
        expect(later.badges[step]).toBeGreaterThan(0.9);
      }
    }
  });

  it("shows the last number of the count bigger than those before it, for that is where it goes on from", () => {
    for (const frames of PLAYED) {
      for (const { state, badges, now } of frames) {
        if (state.phase !== "play" || state.next < 2) continue;
        const since = now - frames.find((frame) => frame.state.next === state.next)!.now;
        if (since > 0.6) for (let step = 0; step < state.next - 1; step++) expect(badges[state.next - 1]).toBeGreaterThan(badges[step] * 1.25);
      }
    }
  });

  it("closes itself after the last number, is coloured in patch by patch, and is all there before the card comes", () => {
    for (const frames of PLAYED) {
      const { state } = frames[0];
      const picture = pictureOf(state.figure, state.turned);
      const count = picture.corners.length;
      const whole = frames.find(({ line }) => line === count)!;
      // One patch after another, each with a moment of its own.
      const began = picture.patches.map((_, i) => frames.find(({ patches }) => patches[i] > 0)!.now);
      for (let i = 1; i < began.length; i++) expect(began[i] - began[i - 1], `patch ${i}`).toBeGreaterThan(0.08);
      const done = frames.find((frame) => frame.state.phase === "done")!;
      for (const { line, patches, extras, state: now } of frames) {
        if (line < count) expect([...patches, ...extras].every((share) => share === 0), `${line} ${now.phase}`).toBe(true);
        // What lies on a patch comes after it.
        picture.patches.forEach(({ over }, i) => picture.patches.forEach((under, j) => under.over < over && patches[i] > 0 && expect(patches[j]).toBeGreaterThan(0)));
        expect(Math.max(...patches), "bigger than itself for a moment, but not by much").toBeLessThan(1.15);
      }
      expect(whole.now).toBeLessThan(done.now - 2);
      expect(done.patches.every((size) => size === 1)).toBe(true);
      expect(done.extras.every((share) => share === 1)).toBe(true);
      expect(done.patches).toHaveLength(picture.patches.length);
      expect(done.extras).toHaveLength(picture.extras.length);
      // No number is left on it or round it.
      expect(done.puffs.every(({ size }) => size === 0)).toBe(true);
      expect(done.badges.every((size) => size === 0)).toBe(true);
      expect(done.alive).toBeGreaterThan(0.5);
      for (const { ready, patches, extras } of frames) expect(ready).toBe([...patches, ...extras].every((share) => share === 1));
      expect(frames[frames.length - 1].alive).toBe(1);
      expect(frames.filter((frame) => frame.state.phase === "play").every(({ alive }) => alive === 0)).toBe(true);
    }
  });

  it("changes without a jump, whatever comes and goes", () => {
    for (const frames of PLAYED) {
      const wrong: string[] = [];
      for (let i = 1; i < frames.length; i++) {
        const [a, b] = [frames[i - 1], frames[i]];
        const steps = [a.alive - b.alive, ...a.badges.map((size, k) => size - b.badges[k]), ...a.puffs.map(({ size }, k) => size - b.puffs[k].size), ...a.patches.map((size, k) => size - b.patches[k]), ...a.extras.map((share, k) => share - b.extras[k])];
        if (Math.max(...steps.map(Math.abs)) > 0.2) wrong.push(`${b.now.toFixed(2)}`);
      }
      expect(wrong).toEqual([]);
    }
  });

  it("is the same on a slow phone as on a quick one", () => {
    // From when the last number is taken on, so many seconds later.
    const at = (rate: number, later: number) => {
      const frames = play(2, 4, { rate });
      const taken = frames.find(({ state }) => state.phase !== "play")!.now;
      const { line, alive, patches, extras, badges } = frames.find(({ now }) => now >= taken + later - 1e-6)!;
      return [line, alive, ...patches, ...extras, ...badges];
    };
    for (const later of [0.3, 0.7, 1.2, 1.9, 2.6, 3.4, 4.3]) {
      const as = at(60, later);
      for (const rate of [30, 144]) at(rate, later).forEach((value, i) => expect(Math.abs(value - as[i]), `${rate} a second, ${later} s later, ${i}`).toBeLessThan(0.16));
    }
  });

  it("begins with nothing again for another round", () => {
    const shown = new PictureShown();
    play(1, 4, { shown });
    const state = startSkyDrawing(2, 9, 200);
    shown.show(state, 1 / 60, false);
    expect(shown.line).toBe(0);
    expect(shown.picture).toEqual(pictureOf("fish", state.turned));
    expect(shown.puffs.map(({ size }) => size)).toEqual(state.puffs.map(() => 1));
    for (const all of [shown.badges, shown.patches, shown.extras]) expect(all.every((size) => size === 0)).toBe(true);
    expect(shown.alive).toBe(0);
  });
});

describe("the pieces its lines are drawn in", () => {
  const near = ({ x, z }: Point2) => ({ x: expect.closeTo(x, 9), z: expect.closeTo(z, 9) });

  it("go from corner to corner of the outline, the last of them as far as it is drawn, and at the end back to where it closes", () => {
    for (const figure of FIGURES) {
      const state = startSkyDrawing(FIGURES.indexOf(figure) + 1, 4, 0);
      const shown = new PictureShown();
      shown.show(state, 1 / 60, false);
      expect(shown.outline()).toEqual([]);
      const { corners, closes, extras } = shown.picture;
      shown.line = 2.25;
      const some = shown.outline();
      expect(some).toHaveLength(3);
      some.forEach(({ ax, az, bx, bz }, i) => {
        expect({ x: ax, z: az }).toEqual(near(corners[i]));
        const far = i < 2 ? 1 : 0.25;
        expect({ x: bx, z: bz }).toEqual(near({ x: corners[i].x + (corners[i + 1].x - corners[i].x) * far, z: corners[i].z + (corners[i + 1].z - corners[i].z) * far }));
      });
      shown.line = corners.length;
      const all = shown.outline();
      expect(all).toHaveLength(corners.length);
      expect({ x: all[all.length - 1].bx, z: all[all.length - 1].bz }).toEqual(near(corners[closes]));
      // What is drawn upon the patches is not there before its time.
      expect(shown.inner()).toEqual([]);
      extras.forEach((_, i) => (shown.extras[i] = 1));
      expect(shown.inner()).toHaveLength(extras.reduce((sum, line) => sum + line.length - 1, 0));
    }
  });
});

describe("a number that does not come next", () => {
  const wrongly = (calm: boolean) => play(1, 4, { calm, most: 12, hands: (s) => pointAt(s.plane, s.puffs.find(({ step }) => step === null)!) });

  it("shakes softly as she flies through it, and stays", () => {
    const frames = wrongly(false);
    const strange = frames[0].state.puffs.findIndex(({ step }) => step === null);
    const n = frames[0].state.puffs[strange].n;
    const inside = frames.filter(({ state }) => state.inside === n);
    expect(inside.length).toBeGreaterThan(20);
    const tilts = inside.map(({ puffs }) => puffs[strange].tilt);
    expect(Math.max(...tilts)).toBeGreaterThan(0.05);
    expect(Math.min(...tilts)).toBeLessThan(-0.05);
    expect(Math.max(...tilts.map(Math.abs))).toBeLessThan(0.3);
    for (const { puffs, state } of frames) {
      expect(puffs[strange].size).toBe(1);
      puffs.forEach(({ tilt }, i) => state.puffs[i].n !== n && state.inside === n && expect(Math.abs(tilt)).toBeLessThan(0.05));
    }
    // And it comes to rest again.
    const out = frames.findIndex(({ state }, i) => i > 0 && state.inside === null && frames[i - 1].state.inside === n);
    if (out > 0 && frames[out + 90]) expect(Math.abs(frames[out + 90].puffs[strange].tilt)).toBeLessThan(0.02);
  });

  it("keeps still where less motion is wanted; and so does the finished picture", () => {
    for (const { puffs } of wrongly(true)) for (const { tilt } of puffs) expect(Math.abs(tilt)).toBe(0);
    const frames = play(3, 4, { calm: true });
    for (const { patches, alive } of frames) {
      expect(Math.max(...patches)).toBeLessThanOrEqual(1);
      expect(alive).toBe(0);
    }
    expect(frames[frames.length - 1].patches.every((size) => size === 1)).toBe(true);
  });
});

describe("the finished picture comes alive", () => {
  it("a little: it stays where it is and level, and stands still before", () => {
    for (const figure of FIGURES) {
      expect(Object.values(bobOf(figure, 7, 0)).every((value) => Math.abs(value) < 1e-9)).toBe(true);
      const moves = Array.from({ length: 600 }, (_, i) => bobOf(figure, i / 60, 1));
      const widest = (of: (bob: (typeof moves)[number]) => number) => Math.max(...moves.map(of)) - Math.min(...moves.map(of));
      expect(widest(({ x }) => x) + widest(({ z }) => z) + 10 * widest(({ yaw }) => yaw), figure).toBeGreaterThan(0.8);
      for (const { x, z, yaw } of moves) {
        expect(Math.hypot(x, z)).toBeLessThan(1.2);
        expect(Math.abs(yaw)).toBeLessThan(0.12);
      }
      for (let i = 1; i < moves.length; i++) expect(Math.hypot(moves[i].x - moves[i - 1].x, moves[i].z - moves[i - 1].z) * 60).toBeLessThan(3);
    }
  });
});

describe("where it all hangs", () => {
  const place = (at: Point2, { y, north }: { y: number; north: number }) => ({ x: SKY_FIELD.x + at.x, y, z: SKY_FIELD.z + at.z - north });

  it("is just under Buttercup, the numbers under the picture, so that she is never hidden", () => {
    const { y } = lowCraft(startSkyDrawing(1, 4, 0).plane, SKY_FIELD);
    expect(PAPER.y).toBeLessThan(y);
    expect(PAPER.y).toBeGreaterThan(y - 1);
    // A puff leans to the camera: its far edge is higher than its middle.
    expect(PUFFS_AT.y + PUFF.halfHigh * Math.sin(PUFFS_AT.leans) + PUFF.thick).toBeLessThan(PAPER.y + 0.5);
    expect(PUFFS_AT.y).toBeGreaterThan(5);
  });

  it("leans towards the camera, so that every number is seen straight from the front", () => {
    for (const [wide, high] of SCREENS) {
      const state = startSkyDrawing(1, 4, 0);
      const shot = lowShot({ id: "drawing", state }, wide, high, newShot());
      const eye = [shot.x - shot.lookX, shot.y - shot.lookY, shot.z - shot.lookZ];
      // A puff lies face up and is turned about the way from west to east.
      const front = [0, Math.cos(PUFFS_AT.leans), Math.sin(PUFFS_AT.leans)];
      expect(eye.reduce((sum, v, i) => sum + v * front[i], 0) / Math.hypot(...eye)).toBeGreaterThan(0.99);
    }
  });

  it("is seen just where she flies through it, though it is lower: that is what it is moved to the north for", () => {
    for (const [wide, high] of SCREENS) {
      for (const figure of FIGURES) {
        SKY_FIGURES[figure].corners.forEach((corner, i) => {
          const state = startSkyDrawing(FIGURES.indexOf(figure) + 1, 4, 0);
          const shot = lowShot({ id: "drawing", state } as Parameters<typeof lowShot>[0], wide, high, newShot());
          const her = seen({ x: SKY_FIELD.x + corner.x, y: SKY_FIELD.height + MIDDLE * LOW_SIZE, z: SKY_FIELD.z + corner.z }, shot, wide / high);
          // So many metres there are from the middle of the screen to its upper edge.
          const metres = her.far * Math.tan((50 * Math.PI) / 360);
          for (const what of [PAPER, PUFFS_AT]) {
            const it = seen(place(corner, what), shot, wide / high);
            expect(Math.abs(it.y - her.y) * metres, `${wide}x${high} ${figure} ${i}`).toBeLessThan(1.7);
          }
        });
      }
    }
  });

  it("is wholly in the part of the screen that is left for the game, every number of it, on every screen", () => {
    for (const [wide, high] of SCREENS) {
      const room = roomOn("beside", screenOf(wide, high), high, 2);
      for (const { figure, picture, label } of BOTH) {
        const state = startSkyDrawing(FIGURES.indexOf(figure) + 1, 4, 0);
        const shot = lowShot({ id: "drawing", state } as Parameters<typeof lowShot>[0], wide, high, newShot());
        const free = SKY_FIGURES[figure].free;
        for (const at of [...picture.corners, ...free, ...free.map(({ x, z }) => ({ x: -x, z }))]) {
          for (const [side, up] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const { x, y } = seen(place({ x: at.x + side * PUFF.halfWide, z: at.z + up * PUFF.halfHigh }, PUFFS_AT), shot, wide / high);
            expect([x > room.left, x < room.right, y > room.bottom, y < room.top], `${wide}x${high} ${label} ${at.x} ${at.z}: ${x.toFixed(2)} ${y.toFixed(2)}`).toEqual([true, true, true, true]);
          }
        }
      }
    }
  });
});

import { describe, expect, it } from "vitest";
import { BELL_SIGN, HANDLE_SIGN, LAMP_SIGNS, litSign, ORDER_SIGNS, outlinePath, QUESTION_SIGN, waySign, type Outline } from "./signs";

/** How much of the square an outline covers. */
const area = (outline: Outline) => Math.abs(outline.reduce((sum, [x, y], i) => sum + x * outline[(i + 1) % outline.length][1] - outline[(i + 1) % outline.length][0] * y, 0) / 2);
const inside = (outline: Outline, x: number, y: number) =>
  outline.reduce((within, [ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length];
    return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !within : within;
  }, false);
const covers = (outlines: readonly Outline[], x: number, y: number) => outlines.some((outline) => inside(outline, x, y));
const most = (outlines: readonly Outline[], by: (p: readonly [number, number]) => number) => outlines.flat().reduce((best, p) => (by(p) > by(best) ? p : best));

describe("the pictures on the order cards", () => {
  it("are big enough to read at a glance, and stay within their square", () => {
    for (const [card, outlines] of Object.entries(ORDER_SIGNS)) {
      for (const [x, y] of outlines.flat()) expect(Math.max(Math.abs(x), Math.abs(y)), card).toBeLessThanOrEqual(0.9);
      const across = most(outlines, ([x]) => x)[0] - most(outlines, ([x]) => -x)[0];
      const high = most(outlines, ([, y]) => y)[1] - most(outlines, ([, y]) => -y)[1];
      expect(Math.max(across, high), card).toBeGreaterThan(1.4);
      expect(outlines.reduce((sum, outline) => sum + area(outline), 0), card).toBeGreaterThan(0.7);
    }
  });

  it("point the way they say: on, round to the left, round to the right, and on up to a wall", () => {
    const { forward, left, right, until } = ORDER_SIGNS;
    const top = most(forward, ([, y]) => y);
    expect(top[0]).toBeCloseTo(0);
    // One arrow turns off to the left at the top, and the other is the same one in a mirror.
    expect(most(left, ([x]) => -x)[1]).toBeGreaterThan(0);
    expect(most(left, ([, y]) => -y)[0]).toBeGreaterThan(0);
    const mirrored = left.map((outline) => outline.map(([x, y]) => [-x, y] as const));
    for (let x = -0.875; x < 1; x += 0.25) for (let y = -0.875; y < 1; y += 0.25) expect(covers(right, x, y), `${x}, ${y}`).toBe(covers(mirrored, x, y));
    // The wall lies right across the top, with a gap under it.
    const wall = most(until, ([, y]) => y)[1];
    expect([-0.5, 0, 0.5].every((x) => covers(until, x, wall - 0.05))).toBe(true);
    const column = Array.from({ length: 60 }, (_, i) => covers(until, 0.01, -0.9 + i * 0.03));
    expect(column.filter((on, i) => i > 0 && on !== column[i - 1]).length).toBeGreaterThanOrEqual(3);
  });

  it("can be told apart by their shapes alone", () => {
    const grid = Array.from({ length: 400 }, (_, i) => [-0.95 + (i % 20) * 0.1, -0.95 + Math.floor(i / 20) * 0.1] as const);
    const cards = Object.values(ORDER_SIGNS);
    for (const a of cards) for (const b of cards) if (a !== b) expect(grid.filter(([x, y]) => covers(a, x, y) !== covers(b, x, y)).length).toBeGreaterThan(36);
  });

  it("are the same ones on the screen's buttons, where down is more", () => {
    const path = outlinePath([[[-1, 1], [1, 1], [0, -1]]], 100);
    expect(path).toBe("M0 0L100 0L50 100Z");
    expect(outlinePath(ORDER_SIGNS.until, 48).match(/M/g)).toHaveLength(ORDER_SIGNS.until.length);
  });
});

describe("the pictures of the Gear Train", () => {
  const all = { clockwise: waySign(1), against: waySign(-1), question: QUESTION_SIGN, bell: BELL_SIGN, handle: HANDLE_SIGN };

  it("are big enough to read, and stay within their square", () => {
    for (const [name, outlines] of Object.entries(all)) {
      for (const [x, y] of outlines.flat()) expect(Math.max(Math.abs(x), Math.abs(y)), name).toBeLessThanOrEqual(0.92);
      expect(most(outlines, ([, y]) => y)[1] - most(outlines, ([, y]) => -y)[1], name).toBeGreaterThan(1.2);
      expect(outlines.reduce((sum, outline) => sum + area(outline), 0), name).toBeGreaterThan(0.4);
    }
  });

  it("have round arrows that go the way they mean, over the top and down on the other side", () => {
    // Where the head is, the arrow is at its widest from its middle outwards.
    const thick = (outlines: readonly Outline[], degrees: number) => {
      const angle = (degrees * Math.PI) / 180;
      return Array.from({ length: 100 }, (_, i) => i / 100).filter((r) => covers(outlines, Math.cos(angle) * r, Math.sin(angle) * r)).length;
    };
    const angles = Array.from({ length: 72 }, (_, i) => i * 5);
    const headOf = (outlines: readonly Outline[]) => angles.reduce((a, b) => (thick(outlines, b) > thick(outlines, a) ? b : a));
    const right = headOf(waySign(1));
    expect(right <= 20 || right >= 320, `${right}`).toBe(true);
    const left = headOf(waySign(-1));
    expect(left).toBeGreaterThanOrEqual(160);
    expect(left).toBeLessThanOrEqual(220);
    // Beyond the head there is nothing, so that nobody takes it for a ring.
    for (const angle of [270, 290]) expect(thick(waySign(1), angle)).toBe(0);
    expect(thick(waySign(1), 90)).toBeGreaterThan(15);
  });

  it("have a question mark with its dot, open on the left, and a bell wider at its foot", () => {
    expect(QUESTION_SIGN).toHaveLength(2);
    expect(covers(QUESTION_SIGN, 0, -0.7)).toBe(true);
    expect(Array.from({ length: 10 }, (_, i) => covers(QUESTION_SIGN, 0, -0.5 + i * 0.01)).includes(false)).toBe(true);
    const wide = (y: number) => Array.from({ length: 180 }, (_, i) => covers(BELL_SIGN, -0.9 + i / 100, y)).filter(Boolean).length;
    expect(wide(-0.45)).toBeGreaterThan(wide(0.4) * 1.5);
  });
});

describe("the pictures of the lamps of Bright Sparks", () => {
  const names = ["lamp", "star", "moon"] as const;
  const grid = Array.from({ length: 1600 }, (_, i) => [-0.975 + (i % 40) * 0.05, -0.975 + Math.floor(i / 40) * 0.05] as const);
  const covered = (outlines: readonly Outline[]) => grid.filter(([x, y]) => covers(outlines, x, y));

  it("are big enough to read, stay within their square, and are three shapes that nobody takes for each other", () => {
    for (const name of names) {
      for (const outlines of [LAMP_SIGNS[name], litSign(name)]) for (const [x, y] of outlines.flat()) expect(Math.max(Math.abs(x), Math.abs(y)), name).toBeLessThanOrEqual(1);
      expect(covered(LAMP_SIGNS[name]).length / grid.length, name).toBeGreaterThan(0.2);
      for (const other of names) if (other !== name) expect(grid.filter(([x, y]) => covers(LAMP_SIGNS[name], x, y) !== covers(LAMP_SIGNS[other], x, y)).length, `${name} and ${other}`).toBeGreaterThan(200);
    }
    // The bulb is wide at the top and has its screw at the foot; the star has five points; the moon is hollow on one side.
    const wide = (y: number) => covered(LAMP_SIGNS.lamp).filter((p) => Math.abs(p[1] - y) < 0.026).length;
    expect(wide(0.225)).toBeGreaterThan(wide(-0.575) * 1.6);
    expect(LAMP_SIGNS.star[0]).toHaveLength(10);
    expect(covers(LAMP_SIGNS.moon, -0.4, 0)).toBe(true);
    expect(covers(LAMP_SIGNS.moon, 0.3, 0)).toBe(false);
    expect(covers(LAMP_SIGNS.moon, 0.3, 0.6)).toBe(true);
  });

  it("have rays all round them when they are lit, so that it can be told without the colour", () => {
    for (const name of names) {
      const [dark, lit] = [LAMP_SIGNS[name], litSign(name)];
      const rays = lit.slice(dark.length);
      expect(rays).toHaveLength(8);
      const quarters = new Set(rays.map((ray) => ray.reduce(([x, y], [px, py]) => [x + px, y + py], [0, 0])).map(([x, y]) => `${x > 0} ${y > 0}`));
      expect(quarters.size).toBe(4);
      // The lamp in the middle is the same one, smaller, and no ray touches it.
      const small = dark[0][0][0] === 0 ? lit[0][0][1] / dark[0][0][1] : lit[0][0][0] / dark[0][0][0];
      lit.slice(0, dark.length).forEach((outline, i) => outline.forEach(([x, y], k) => expect([x, y]).toEqual([expect.closeTo(dark[i][k][0] * small, 6), expect.closeTo(dark[i][k][1] * small, 6)])));
      expect(small).toBeGreaterThan(0.5);
      const reach = Math.max(...lit.slice(0, dark.length).flat().map(([x, y]) => Math.hypot(x, y)));
      for (const [x, y] of rays.flat()) expect(Math.hypot(x, y), name).toBeGreaterThan(reach + 0.05);
    }
  });
});

/** The pictures on the buttons of Lantern Fair's games: a part of a turn, and the stage's tiles. What is drawn is what is meant. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Turn } from "@/game/logic/bigWheel";
import { TURNS, WHOLE, tileSquares, type TileKind } from "@/game/logic/stageShapes";
import { TILE_COLOURS } from "../../canvas/worlds/funfair/palette";
import { TileArt, TurnArt } from "./funfairArt";

const KINDS: readonly TileKind[] = ["two", "three", "four", "corner", "half"];
const turned = (turn: Turn) => renderToStaticMarkup(createElement("svg", null, createElement(TurnArt, { turn })));
const tiled = (kind: TileKind, turn: number, across = 4) => renderToStaticMarkup(createElement("svg", null, createElement(TileArt, { kind, turn, across })));
type Spot = readonly [number, number];
/** The corners of every closed shape in a path of straight lines. */
const shapes = (d: string): Spot[][] => d.split("M").slice(1).map((one) => [...one.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const));
const area = (corners: readonly Spot[]) => Math.abs(corners.reduce((sum, [x, y], i) => sum + x * corners[(i + 1) % corners.length][1] - corners[(i + 1) % corners.length][0] * y, 0)) / 2;

describe("a part of a turn as a picture", () => {
  it("fills as much of the round as is turned, from the top, the way it goes, and has its arrow's point at the end", () => {
    for (const quarters of [1, 2, 3, 4] as const) {
      for (const way of [1, -1] as const) {
        const html = turned({ quarters, way });
        const angle = (way * quarters * Math.PI) / 2;
        const at = (r: number): Spot => [24 + r * Math.sin(angle), 24 - r * Math.cos(angle)];
        const name = `${quarters} ${way}`;
        const piece = /data-piece="" d="M24 24L([-\d.]+) ([-\d.]+)A([\d.]+) [\d.]+ 0 ([01]) ([01]) ([-\d.]+) ([-\d.]+)Z"/.exec(html);
        if (quarters === 4) {
          expect(piece, name).toBeNull();
          expect(html).toMatch(/<circle data-piece=""/);
        } else {
          const [x0, y0, r, large, sweep, x1, y1] = piece!.slice(1).map(Number);
          expect([x0, y0]).toEqual([24, 24 - r]);
          // To the right is with the clock where y runs down, as on every screen.
          expect([large, sweep], name).toEqual([quarters > 2 ? 1 : 0, way === 1 ? 1 : 0]);
          expect(x1, name).toBeCloseTo(at(r)[0], 1);
          expect(y1, name).toBeCloseTo(at(r)[1], 1);
        }
        const [tip] = shapes(/data-tip="" d="([^"]+)"/.exec(html)![1]).map((corners) => corners[0]);
        const far = Math.hypot(tip[0] - 24, tip[1] - 24);
        expect(tip[0], name).toBeCloseTo(at(far)[0], 0);
        expect(tip[1], name).toBeCloseTo(at(far)[1], 0);
      }
    }
  });

  it("is another picture for each turn, by its shape and not by its colour alone", () => {
    const all = ([1, 2, 3, 4] as const).flatMap((quarters) => ([1, -1] as const).map((way) => turned({ quarters, way }).replace(/#[0-9a-f]{3,6}/g, "")));
    expect(new Set(all).size).toBe(8);
    for (const html of all) expect(html).not.toMatch(/NaN|undefined/);
  });
});

describe("a tile as a picture", () => {
  it("covers just the squares it covers on the stage, turned as it is turned, all kinds to the scale it is given", () => {
    for (const kind of KINDS) {
      for (let turn = 0; turn < TURNS[kind]; turn++) {
        const across = kind === "four" ? 4 : 2 + ((turn + 1) % 3);
        if (kind === "three" && across < 3) continue;
        const html = tiled(kind, turn, across);
        const squares = tileSquares(kind, turn);
        const bodies = shapes(/data-body="" d="([^"]+)"/.exec(html)![1]);
        const whole = squares.reduce((sum, s) => sum + (s.part === WHOLE ? 1 : 0.5), 0);
        const unit = Math.sqrt(area(bodies[0]) * (squares[0].part === WHOLE ? 1 : 2));
        expect(unit, `${kind} ${turn}`).toBeCloseTo(42 / across, 3);
        expect(bodies.reduce((sum, one) => sum + area(one), 0) / unit ** 2, `${kind} ${turn}`).toBeCloseTo(whole, 3);
        // In the middle of the button, and all of it on it.
        const [xs, ys] = [bodies.flat().map(([x]) => x), bodies.flat().map(([, y]) => y)];
        expect(Math.min(...xs) + Math.max(...xs), `${kind} ${turn}`).toBeCloseTo(48, 3);
        expect(Math.min(...ys) + Math.max(...ys), `${kind} ${turn}`).toBeCloseTo(48, 3);
        expect(Math.min(...xs, ...ys)).toBeGreaterThan(2);
        // Every square is where it is on the stage: to the right is to the right, and further from Milo is higher up.
        const corner = squares.map((s) => `${s.x},${s.z}`).sort();
        const drawn = bodies.map((one) => `${Math.round((Math.min(...one.map(([x]) => x)) - Math.min(...xs)) / unit)},${Math.round((Math.min(...one.map(([, y]) => y)) - Math.min(...ys)) / unit)}`).sort();
        expect(drawn, `${kind} ${turn}`).toEqual(corner);
        expect(html).toContain(TILE_COLOURS[kind]);
      }
    }
  });

  it("has a half square cut on the side where nothing is", () => {
    // As it lies before it is turned it is at the far left: the near right corner is not there.
    const [corners] = shapes(/data-body="" d="([^"]+)"/.exec(tiled("half", 0))![1]);
    const right = Math.max(...corners.map(([x]) => x));
    const near = Math.max(...corners.map(([, y]) => y));
    expect(corners).toHaveLength(3);
    expect(corners.some(([x, y]) => x === right && y === near)).toBe(false);
    const seen = [0, 1, 2, 3].map((turn) => tiled("half", turn));
    expect(new Set(seen).size).toBe(4);
  });
});

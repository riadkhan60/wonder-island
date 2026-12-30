import { describe, expect, it } from "vitest";
import { createRng } from "@/game/core/rng";
import { MINIGAMES, buildRound, layoutStage, stageShape, targetFocusX } from "@/game/logic/minigames";
import { isActionGame, type MatPuzzleId } from "@/game/world/types";
import { apart } from "@/test/colours";
import { PLAY_MATS } from "../lib/palette";
import { arrowMark, BEAT_SECONDS, helpBeat, Hops, MARK_COLOURS, markSpot, ringMark } from "./helpMarks";
import { targetGeometry } from "./pieces";

const GAMES = (Object.keys(MINIGAMES) as MatPuzzleId[]).filter((id) => !isActionGame(id));

describe("the rings that show the way on a mat", () => {
  it("stand out from every rug, and from each other", () => {
    for (const game of GAMES) {
      for (const colour of PLAY_MATS[MINIGAMES[game].host]!) {
        for (const mark of [MARK_COLOURS.help, MARK_COLOURS.keys]) expect(apart(mark, colour), `${mark} on ${game}'s ${colour}`).toBeGreaterThan(0.2);
      }
    }
    expect(apart(MARK_COLOURS.help, MARK_COLOURS.keys)).toBeGreaterThan(0.25);
  });

  it("lie round the whole place, or round the one gap of a row that is meant", () => {
    for (const game of GAMES) {
      const round = buildRound(game, 2, createRng(5));
      for (const aspect of [0.5625, 16 / 9]) {
        const drawn = layoutStage(round.targets.length, round.items.length, aspect, stageShape(game));
        for (const target of round.targets) {
          const spot = markSpot(game, target, drawn);
          if (drawn.targetReach > 0) {
            expect(spot.x, game).toBeCloseTo(targetFocusX(game, target) * drawn.targetScale, 9);
            expect(spot.width * 2, game).toBeLessThan(drawn.targetReach);
            continue;
          }
          const geometry = targetGeometry(game, target);
          geometry.computeBoundingBox();
          const { min, max } = geometry.boundingBox!;
          expect(spot.x - spot.width, game).toBeLessThan(min.x * drawn.targetScale);
          expect(spot.x + spot.width, game).toBeGreaterThan(max.x * drawn.targetScale);
          if (game === "heights") expect(spot.top).toBeGreaterThan(max.y * drawn.targetScale);
          else expect(spot.top, game).toBeGreaterThan(0);
          // Over the crown of a tree, and behind a card: never on what a child has to read there.
          if (game === "heights") expect(spot.back).toBe(0);
          else expect(spot.back, game).toBeGreaterThan((max.z - min.z) * 0.5 * drawn.targetScale);
        }
      }
    }
  });

  it("are few triangles, built once", () => {
    const count = (g: ReturnType<typeof arrowMark>) => (g.index ? g.index.count : g.attributes.position.count) / 3;
    expect(ringMark(MARK_COLOURS.help)).toBe(ringMark(MARK_COLOURS.help));
    expect(count(ringMark(MARK_COLOURS.help)) + count(arrowMark())).toBeLessThan(400);
  });
});

describe("the beat of the help", () => {
  it("goes up once and comes to rest, never fast enough to flash", () => {
    expect(BEAT_SECONDS).toBeGreaterThan(1);
    const beats = Array.from({ length: 131 }, (_, i) => helpBeat(i / 100));
    expect(Math.max(...beats)).toBeCloseTo(1, 2);
    expect(Math.min(...beats)).toBeGreaterThanOrEqual(0);
    expect(helpBeat(BEAT_SECONDS * 0.7)).toBe(0);
    expect(helpBeat(3 * BEAT_SECONDS + 0.2)).toBeCloseTo(helpBeat(0.2), 6);
  });
});

describe("the hops of pieces and places", () => {
  it("go up and come down once", () => {
    const hops = new Hops();
    hops.start("a", 2, 0.4, 1);
    expect(hops.height("a", 1.9)).toBe(0);
    expect(hops.height("a", 2.21)).toBeCloseTo(0.4, 2);
    expect(hops.height("a", 2.5)).toBe(0);
    expect(hops.height("b", 2.2)).toBe(0);
  });

  it("are not begun again in the air, however fast a child taps, but can follow one another", () => {
    const hops = new Hops();
    hops.start("a", 0, 0.4, 0);
    const before = hops.height("a", 0.2);
    hops.start("a", 0.2, 0.4, 0.2);
    expect(hops.height("a", 0.2)).toBe(before);
    hops.start("a", 0.6, 0.4, 0.5);
    expect(hops.height("a", 0.8)).toBeGreaterThan(0.3);
  });
});

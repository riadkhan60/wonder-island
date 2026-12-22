import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createRng } from "@/game/core/rng";
import {
  LETTER_KINDS,
  LETTER_THINGS,
  MINIGAMES,
  SEQUENCE_GAP,
  SEQUENCE_PLACES,
  buildRound,
  sequencePlaceX,
  stageShape,
} from "@/game/logic/minigames";
import { PUZZLE_ROUNDS } from "@/game/logic/progression";
import { isActionGame, type MatPuzzleId, type PuzzleId } from "@/game/world/types";
import { GAME_TOYS } from "../lib/palette";
import { ROW_HEIGHT, TILE_HEIGHT, itemGeometry, kindColor, restPose, sparkleColor, targetGeometry } from "./pieces";

/** The games played on a play mat: the mountain's games are played out in the world, with no pieces. */
const GAMES = (Object.keys(MINIGAMES) as PuzzleId[]).filter((id): id is MatPuzzleId => !isActionGame(id));
const NUMBERS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
const THINGS = LETTER_KINDS.map((letter) => LETTER_THINGS[letter]);

const triangles = (geometry: THREE.BufferGeometry) =>
  (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;

function bounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

/** The corners of a piece, split into those painted in one colour and all the others. */
function sortByColor(geometry: THREE.BufferGeometry, color: string): { own: THREE.Vector3[]; others: number[] } {
  const wanted = new THREE.Color(color);
  const colors = geometry.attributes.color;
  const positions = geometry.attributes.position;
  const own: THREE.Vector3[] = [];
  const others: number[] = [];
  for (let i = 0; i < colors.count; i++) {
    const matches =
      Math.abs(colors.getX(i) - wanted.r) < 1e-4 &&
      Math.abs(colors.getY(i) - wanted.g) < 1e-4 &&
      Math.abs(colors.getZ(i) - wanted.b) < 1e-4;
    if (matches) own.push(new THREE.Vector3().fromBufferAttribute(positions, i));
    else others.push(positions.getX(i), positions.getY(i), positions.getZ(i), colors.getX(i), colors.getY(i), colors.getZ(i));
  }
  return { own, others };
}

/** What is written on a piece: everything in the dark ink of the numbers and letters. */
const ink = (geometry: THREE.BufferGeometry) => sortByColor(geometry, GAME_TOYS.numeral).own;

const xs = (corners: THREE.Vector3[]) => corners.map((corner) => corner.x);
const zs = (corners: THREE.Vector3[]) => corners.map((corner) => corner.z);
const spread = (values: number[]) => Math.max(...values) - Math.min(...values);
const middle = (values: number[]) => (Math.max(...values) + Math.min(...values)) / 2;

/** How far from its middle a piece reaches over the mat. */
function footprint(geometry: THREE.BufferGeometry): number {
  const positions = geometry.attributes.position;
  let reach = 0;
  for (let i = 0; i < positions.count; i++) reach = Math.max(reach, Math.hypot(positions.getX(i), positions.getZ(i)));
  return reach;
}

const letterCard = (letter: string) => targetGeometry("letters", { kind: letter });
const thing = (name: string) => itemGeometry("letters", { kind: "?", shows: [name] });
const pumpkin = (n: string) => itemGeometry("sequence", { kind: n });
const numberRow = (shows: string[]) => targetGeometry("sequence", { kind: "?", shows });

describe("the pieces of every game", () => {
  it.each(GAMES)("has a model for every piece of every round of the %s game, resting on the mat", (game) => {
    for (let level = 1; level <= PUZZLE_ROUNDS; level++) {
      for (const seed of [1, 2, 3]) {
        const round = buildRound(game, level, createRng(seed));
        for (const piece of [...round.items.map((item) => itemGeometry(game, item)), ...round.targets.map((target) => targetGeometry(game, target))]) {
          expect(piece, `${game}, round ${level}`).toBeDefined();
          expect(piece.attributes.color).toBeDefined();
          expect(Math.abs(bounds(piece).min.y)).toBeLessThan(0.05);
        }
      }
    }
  });

  it.each(GAMES)("keeps the things a child picks up in the %s game big enough to press and small enough to sit side by side", (game) => {
    const shape = stageShape(game);
    for (let level = 1; level <= PUZZLE_ROUNDS; level++) {
      const round = buildRound(game, level, createRng(7));
      for (const item of round.items) {
        const box = bounds(itemGeometry(game, item));
        expect(Math.max(box.max.x - box.min.x, box.max.z - box.min.z), item.id).toBeGreaterThan(0.5);
        expect(box.max.x - box.min.x, item.id).toBeLessThan(shape.itemSpacing + 0.45);
      }
      for (const target of round.targets) {
        const box = bounds(targetGeometry(game, target));
        expect(box.max.x - box.min.x, target.id).toBeLessThan(shape.targetWidth + 0.02);
      }
    }
  });

  it("sparkles in the colour of the place a piece went to", () => {
    expect(sparkleColor("colors", "red")).toBe(kindColor("red"));
    expect(sparkleColor("counting", "3")).toBe(kindColor("3"));
    // The letter cards and the pumpkins have one colour each, whatever is written on them.
    expect(sparkleColor("letters", "A")).toBe(GAME_TOYS.letterCard);
    expect(sparkleColor("letters", "S")).toBe(GAME_TOYS.letterCard);
    expect(sparkleColor("sequence", "3")).toBe(GAME_TOYS.pumpkin);
    expect(sparkleColor("sequence", "10")).toBe(GAME_TOYS.pumpkin);
  });
});

describe("Sadie's letter cards", () => {
  it("writes each letter big, on the left of its card, with the spot for the thing on the right", () => {
    for (const letter of LETTER_KINDS) {
      const written = ink(letterCard(letter));
      expect(written.length, letter).toBeGreaterThan(0);
      expect(Math.min(...xs(written)), letter).toBeGreaterThan(-0.72);
      expect(Math.max(...xs(written)), letter).toBeLessThan(0.05);
      expect(spread(zs(written)), letter).toBeGreaterThan(0.85);
      expect(spread(zs(written)), letter).toBeLessThan(1.1);
      // Raised a little from the card, like the numbers on Finn's tiles.
      for (const corner of written) expect(corner.y).toBeGreaterThan(TILE_HEIGHT);
    }
  });

  it("makes all the cards alike but for the letter, so nothing but the letter gives the answer away", () => {
    const plain = (letter: string) => sortByColor(letterCard(letter), GAME_TOYS.numeral).others;
    const first = plain(LETTER_KINDS[0]);
    for (const letter of LETTER_KINDS) expect(plain(letter), letter).toEqual(first);
  });

  it("writes eleven different letters", () => {
    const signatures = LETTER_KINDS.map((letter) =>
      ink(letterCard(letter))
        .map((corner) => `${corner.x.toFixed(3)},${corner.z.toFixed(3)}`)
        .join(" "),
    );
    expect(new Set(signatures).size).toBe(LETTER_KINDS.length);
  });

  it("writes the letters the right way up and the right way round for a child at the front of the mat", () => {
    // The far side of the mat is -z, so that is where the top of a letter is.
    const top = (corners: THREE.Vector3[]) => corners.filter((corner) => corner.z < -0.3);
    const bottom = (corners: THREE.Vector3[]) => corners.filter((corner) => corner.z > 0.3);
    // A: a point at the top and two feet at the bottom.
    const a = ink(letterCard("A"));
    expect(spread(xs(top(a)))).toBeLessThan(0.3);
    expect(spread(xs(bottom(a)))).toBeGreaterThan(0.35);
    // L: a stem on the left, and a foot along the bottom that points right.
    const l = ink(letterCard("L"));
    expect(spread(xs(top(l)))).toBeLessThan(0.2);
    expect(spread(xs(bottom(l)))).toBeGreaterThan(0.3);
    expect(middle(xs(top(l)))).toBeLessThan(middle(xs(bottom(l))) - 0.1);
    // P: the bowl is at the top, on the right of the stem.
    const p = ink(letterCard("P"));
    expect(Math.max(...xs(top(p)))).toBeGreaterThan(Math.max(...xs(bottom(p))) + 0.15);
    // C: open on the right.
    const c = ink(letterCard("C"));
    const waist = c.filter((corner) => Math.abs(corner.z) < 0.1);
    expect(Math.max(...xs(waist))).toBeLessThan(middle(xs(c)));
  });

  it("keeps a card light enough for five of them", () => {
    for (const letter of LETTER_KINDS) expect(triangles(letterCard(letter)), letter).toBeLessThan(3600);
  });
});

describe("the eleven things of Sadie's game", () => {
  it("has a thing for every letter, each one different", () => {
    expect(THINGS).toHaveLength(11);
    const shapes = THINGS.map((name) => {
      const box = bounds(thing(name));
      return `${triangles(thing(name))} ${box.max.x.toFixed(3)} ${box.max.y.toFixed(3)} ${box.max.z.toFixed(3)}`;
    });
    expect(new Set(shapes).size).toBe(THINGS.length);
  });

  it.each(THINGS)("makes the %s about as big as the other things, and no taller than it is wide", (name) => {
    const box = bounds(thing(name));
    const across = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
    expect(across).toBeGreaterThan(0.7);
    expect(across).toBeLessThan(1.12);
    expect(box.max.y).toBeLessThan(0.95);
    // Centred, so it turns and settles about its middle.
    expect(Math.abs(box.min.x + box.max.x)).toBeLessThan(0.02);
    expect(Math.abs(box.min.z + box.max.z)).toBeLessThan(0.02);
  });

  it.each(THINGS)("draws the %s in under 1,600 triangles", (name) => {
    expect(triangles(thing(name))).toBeLessThan(1600);
  });

  it("shrinks a thing to fit the spot on its card, and puts it there", () => {
    const card = { kind: "A" };
    const pose = restPose("letters", card, 0, 1);
    // The spot is on the right half of the card, clear of the letter.
    expect(pose.x).toBeGreaterThan(0.3);
    expect(pose.x).toBeLessThan(0.45);
    expect(pose.y).toBeGreaterThan(TILE_HEIGHT);
    expect(pose.y).toBeLessThan(TILE_HEIGHT + 0.06);
    for (const name of THINGS) {
      expect(footprint(thing(name)) * pose.scale, name).toBeLessThan(0.37);
      // It stays on the card, and off the letter.
      expect(pose.x + footprint(thing(name)) * pose.scale, name).toBeLessThan(0.78);
      const letter = Math.max(...xs(ink(letterCard("M"))));
      expect(pose.x - footprint(thing(name)) * pose.scale, name).toBeGreaterThan(letter - 0.06);
    }
  });
});

describe("Rosie's numbered pumpkins", () => {
  it("writes a number from 1 to 10 on a label on top of each pumpkin, flat and easy to read", () => {
    for (const n of NUMBERS) {
      const written = ink(pumpkin(n));
      expect(written.length, n).toBeGreaterThan(0);
      // On top: nothing of the pumpkin itself is in the way, looking down at it.
      const ys = written.map((corner) => corner.y);
      expect(spread(ys), n).toBeLessThan(0.005);
      expect(Math.min(...ys), n).toBeGreaterThan(bounds(pumpkin(n)).max.y * 0.6);
      // Big: about a third of the pumpkin from top to bottom.
      expect(spread(zs(written)), n).toBeGreaterThan(0.3);
      // In the middle of the pumpkin, and inside its label.
      expect(Math.abs(middle(xs(written))), n).toBeLessThan(0.03);
      for (const corner of written) expect(Math.hypot(corner.x, corner.z), n).toBeLessThan(0.3);
    }
  });

  it("makes all the pumpkins alike but for the number", () => {
    const plain = (n: string) => sortByColor(pumpkin(n), GAME_TOYS.numeral).others;
    const first = plain("1");
    for (const n of NUMBERS) expect(plain(n), n).toEqual(first);
  });

  it("writes ten different numbers, the right way up", () => {
    const signatures = NUMBERS.map((n) =>
      ink(pumpkin(n))
        .map((corner) => `${corner.x.toFixed(3)},${corner.z.toFixed(3)}`)
        .join(" "),
    );
    expect(new Set(signatures).size).toBe(NUMBERS.length);
    // 7 has its bar across the top (the far side), and a single foot.
    const seven = ink(pumpkin("7"));
    const height = spread(zs(seven));
    const top = seven.filter((corner) => corner.z < Math.min(...zs(seven)) + height * 0.2);
    const bottom = seven.filter((corner) => corner.z > Math.max(...zs(seven)) - height * 0.2);
    expect(spread(xs(top))).toBeGreaterThan(spread(xs(bottom)) * 2);
    // 10 is two numerals side by side: wider than 8, and the 1 comes first. Furthest left is the little
    // flag at the top of the 1; furthest right is the round side of the 0, halfway up.
    const ten = ink(pumpkin("10"));
    expect(spread(xs(ten))).toBeGreaterThan(spread(xs(ink(pumpkin("8")))) * 1.3);
    const leftEdge = ten.filter((corner) => corner.x < Math.min(...xs(ten)) + 0.02);
    const rightEdge = ten.filter((corner) => corner.x > Math.max(...xs(ten)) - 0.02);
    expect(Math.max(...zs(leftEdge))).toBeLessThan(-0.05);
    expect(Math.abs(middle(zs(rightEdge)))).toBeLessThan(0.05);
  });

  it("keeps a pumpkin light enough for a mat full of them", () => {
    for (const n of NUMBERS) expect(triangles(pumpkin(n)), n).toBeLessThan(1500);
  });
});

describe("Rosie's rows of pumpkins", () => {
  const RUN = ["4", "5", "6", "7"];
  const rowWithGapAt = (gap: number) => RUN.map((n, place) => (place === gap ? SEQUENCE_GAP : n));
  /** Everything that stands on the board near one of its places. */
  const standingAt = (row: THREE.BufferGeometry, place: number) => {
    const positions = row.attributes.position;
    const found: THREE.Vector3[] = [];
    for (let i = 0; i < positions.count; i++) {
      const corner = new THREE.Vector3().fromBufferAttribute(positions, i);
      if (corner.y > ROW_HEIGHT + 0.06 && Math.abs(corner.x - sequencePlaceX(place)) < 0.29) found.push(corner);
    }
    return found;
  };

  it("has four places", () => {
    expect(SEQUENCE_PLACES).toBe(4);
  });

  it.each([0, 1, 2, 3])("stands three pumpkins on the board and leaves place %i open, marked with a ring of dots", (gap) => {
    const row = numberRow(rowWithGapAt(gap));
    for (let place = 0; place < SEQUENCE_PLACES; place++) {
      if (place === gap) expect(standingAt(row, place)).toHaveLength(0);
      else expect(standingAt(row, place).length).toBeGreaterThan(50);
    }
    const dots = sortByColor(row, GAME_TOYS.gap).own;
    expect(dots.length).toBeGreaterThan(0);
    expect(middle(xs(dots))).toBeCloseTo(sequencePlaceX(gap), 2);
    expect(Math.abs(middle(zs(dots)))).toBeLessThan(0.01);
  });

  it("writes on each pumpkin of a row the number that belongs in that place", () => {
    const row = numberRow(rowWithGapAt(1));
    const written = ink(row);
    RUN.forEach((n, place) => {
      const here = written.filter((corner) => Math.abs(corner.x - sequencePlaceX(place)) < 0.28);
      if (place === 1) {
        expect(here).toHaveLength(0);
        return;
      }
      // The same numeral as on the loose pumpkin, only smaller.
      const loose = ink(pumpkin(n));
      expect(here.length, n).toBe(loose.length);
      const scale = spread(zs(here)) / spread(zs(loose));
      expect(scale).toBeGreaterThan(0.5);
      expect(scale).toBeLessThan(0.7);
      expect(spread(xs(here)) / spread(xs(loose))).toBeCloseTo(scale, 2);
    });
  });

  it("keeps a row on its board, and the board inside the room the mat gives it", () => {
    const shape = stageShape("sequence");
    for (let gap = 0; gap < SEQUENCE_PLACES; gap++) {
      const box = bounds(numberRow(rowWithGapAt(gap)));
      expect(box.max.x - box.min.x).toBeLessThan(shape.targetWidth + 0.02);
      expect(box.max.x - box.min.x).toBeGreaterThan(shape.targetWidth - 0.2);
      expect(box.max.z - box.min.z).toBeLessThan(shape.targetDepth + 0.02);
    }
  });

  it("settles a loose pumpkin into the open place, as small as its neighbours", () => {
    const loose = bounds(pumpkin("5"));
    for (let gap = 0; gap < SEQUENCE_PLACES; gap++) {
      const shows = rowWithGapAt(gap);
      const pose = restPose("sequence", { kind: RUN[gap], shows }, 0, 1);
      expect(pose.x).toBeCloseTo(sequencePlaceX(gap), 9);
      expect(pose.z).toBe(0);
      expect(pose.y).toBeGreaterThanOrEqual(ROW_HEIGHT);
      expect(pose.y).toBeLessThan(ROW_HEIGHT + 0.03);
      // As wide as the pumpkins that stand there already.
      const neighbour = standingAt(numberRow(shows), gap === 0 ? 1 : 0);
      expect((loose.max.x - loose.min.x) * pose.scale).toBeCloseTo(spread(xs(neighbour)), 1);
    }
  });

  it("gives the pumpkins of a row the same skin as the loose one that joins them", () => {
    /** The corners round the widest part of a pumpkin: which way each one lies, and how far out, at full size. */
    const girth = (corners: THREE.Vector3[], x: number, scale: number) => {
      const away = (corner: THREE.Vector3) => Math.hypot(corner.x - x, corner.z);
      // Measured sideways: the stalk leans out further than that, but to the back.
      const widest = corners.reduce((a, b) => (Math.abs(b.x - x) > Math.abs(a.x - x) ? b : a));
      const round = corners.filter((corner) => Math.abs(corner.y - widest.y) < 1e-4 * scale);
      // Which way, in sixty-fourths of the way round, and how far, in hundredths.
      const seen = new Set(
        round.map((corner) => {
          const turn = (Math.round((Math.atan2(corner.x - x, corner.z) / Math.PI) * 32) + 64) % 64;
          return turn * 1000 + Math.round((away(corner) / scale) * 100);
        }),
      );
      return [...seen].sort((a, b) => a - b);
    };
    const shows = rowWithGapAt(0);
    const pose = restPose("sequence", { kind: RUN[0], shows }, 0, 1);
    const positions = pumpkin(RUN[0]).attributes.position;
    const loose = Array.from({ length: positions.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(positions, i));
    const standing = girth(standingAt(numberRow(shows), 1), sequencePlaceX(1), pose.scale);
    expect(standing.length).toBeGreaterThanOrEqual(16);
    expect(standing).toEqual(girth(loose, 0, 1));
  });

  it("keeps a row light enough for four of them", () => {
    expect(triangles(numberRow(["7", "8", "9", SEQUENCE_GAP]))).toBeLessThan(3000);
    expect(triangles(numberRow([SEQUENCE_GAP, "8", "9", "10"]))).toBeLessThan(3000);
  });
});

describe("where the pieces of the older games come to rest", () => {
  it("still puts a shell in the last place of its row, and a plate on the spot of its tile", () => {
    const shell = restPose("patterns", { kind: "fan", shows: ["fan", "snail", "fan", "snail", "fan"] }, 0, 1);
    expect(shell.x).toBeCloseTo(1, 9);
    expect(shell.y).toBeGreaterThan(ROW_HEIGHT);
    const plate = restPose("counting", { kind: "3" }, 0, 1);
    expect(plate.x).toBeGreaterThan(0.3);
    expect(plate.scale).toBe(0.5);
  });

  it("still stands a fish in the bucket of its size", () => {
    const big = restPose("sizes", { kind: "big" }, 0, 1);
    const small = restPose("sizes", { kind: "small" }, 0, 1);
    expect(big.noseDown).toBe(true);
    expect(big.y).toBeGreaterThan(small.y);
  });
});

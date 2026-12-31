import { describe, expect, it } from "vitest";
import { createRng } from "@/game/core/rng";
import { attemptPlace, createSortState, isRoundComplete } from "./sortingGame";
import {
  ARROW_WAYS,
  CLOCK_HOURS,
  DINO_KINDS,
  EGG_COLORS,
  EGG_PATTERNS,
  FLOAT_KINDS,
  FLOAT_THINGS,
  LETTER_KINDS,
  LETTER_THINGS,
  LIFE_CYCLES,
  MAT_RADIUS,
  MINIGAMES,
  MIX_RECIPES,
  MOON_PHASES,
  MORE_KINDS,
  MOST_LEAVES,
  MOST_ON_TRAY,
  OPPOSITE_PAIRS,
  PAIR_NUMBERS,
  PATTERN_PLACES,
  RACE_LANES,
  RACE_PLACES,
  ROSETTE_X,
  SEQUENCE_GAP,
  SEQUENCE_PLACES,
  SMALL_LETTERS,
  SOLID_KINDS,
  SOLID_THINGS,
  STAGE_FRIEND,
  STAGE_MILO,
  TEEN_NUMBERS,
  TRACK_ANIMALS,
  TRAY_HOLES,
  WAY_STEPS,
  WEATHER_KINDS,
  WEATHER_THINGS,
  buildRound,
  eggLook,
  CHEERS,
  dropTarget,
  feedbackLine,
  lookLine,
  pickFirstLine,
  showLine,
  layoutStage,
  meansTarget,
  minigameOfHost,
  nearestOnSegment,
  patternPlaceX,
  phaseLook,
  pickUpLine,
  racerX,
  sequenceGap,
  sequencePlaceX,
  stageShape,
  targetDistance,
  targetFocusX,
  trayPlaceX,
  type CapitalKind,
  type LetterKind,
  type OppositeKind,
  type PhaseKind,
} from "./minigames";
import type { PuzzleId } from "./progression";
import { SHELL_KINDS } from "@/game/world/beach/shells";
import { AIRFIELD_GAMES, BUILDING_GAMES, isActionGame, type MatPuzzleId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";

/** Every game played on a play mat: the games of the mountain are played out in the world and have no pieces. */
const ALL_GAMES = (Object.keys(MINIGAMES) as PuzzleId[]).filter((id): id is MatPuzzleId => !isActionGame(id));

describe("buildRound", () => {
  it.each([
    ["colors", 1, 2, 4],
    ["colors", 2, 3, 6],
    ["colors", 3, 4, 8],
    ["shapes", 1, 3, 3],
    ["shapes", 2, 4, 4],
    ["shapes", 3, 5, 5],
    ["counting", 1, 3, 3],
    ["counting", 2, 4, 4],
    ["counting", 3, 5, 5],
    ["sizes", 1, 2, 4],
    ["sizes", 2, 3, 3],
    ["sizes", 3, 3, 6],
    ["patterns", 1, 3, 3],
    ["patterns", 2, 3, 3],
    ["patterns", 3, 4, 4],
    ["adding", 1, 3, 3],
    ["adding", 2, 4, 4],
    ["adding", 3, 5, 5],
    ["letters", 1, 3, 3],
    ["letters", 2, 4, 4],
    ["letters", 3, 5, 5],
    ["sequence", 1, 3, 3],
    ["sequence", 2, 4, 4],
    ["sequence", 3, 4, 4],
    ["halves", 1, 3, 3],
    ["halves", 2, 4, 4],
    ["halves", 3, 5, 5],
    ["shadows", 1, 3, 3],
    ["shadows", 2, 4, 4],
    ["shadows", 3, 5, 5],
    ["subtracting", 1, 3, 3],
    ["subtracting", 2, 4, 4],
    ["subtracting", 3, 5, 5],
    ["mixing", 1, 3, 3],
    ["mixing", 2, 4, 4],
    ["mixing", 3, 5, 5],
    ["heights", 1, 3, 3],
    ["heights", 2, 4, 4],
    ["heights", 3, 5, 5],
    ["fives", 1, 3, 3],
    ["fives", 2, 4, 4],
    ["fives", 3, 4, 4],
    ["tracks", 1, 3, 3],
    ["tracks", 2, 4, 4],
    ["tracks", 3, 5, 5],
    ["solids", 1, 3, 3],
    ["solids", 2, 4, 4],
    ["solids", 3, 5, 5],
    ["opposites", 1, 3, 3],
    ["opposites", 2, 4, 4],
    ["opposites", 3, 5, 5],
    ["weather", 1, 3, 3],
    ["weather", 2, 3, 6],
    ["weather", 3, 4, 8],
    ["growing", 1, 3, 3],
    ["growing", 2, 3, 3],
    ["growing", 3, 4, 4],
    ["clocks", 1, 3, 3],
    ["clocks", 2, 4, 4],
    ["clocks", 3, 5, 5],
    ["phases", 1, 3, 3],
    ["phases", 2, 3, 3],
    ["phases", 3, 4, 4],
    ["arrows", 1, 3, 3],
    ["arrows", 2, 4, 4],
    ["arrows", 3, 5, 5],
    ["teens", 1, 3, 3],
    ["teens", 2, 4, 4],
    ["teens", 3, 5, 5],
    ["lowercase", 1, 3, 3],
    ["lowercase", 2, 4, 4],
    ["lowercase", 3, 5, 5],
    ["floating", 1, 2, 4],
    ["floating", 2, 2, 6],
    ["floating", 3, 2, 8],
    ["twos", 1, 3, 3],
    ["twos", 2, 4, 4],
    ["twos", 3, 5, 5],
    ["ordinals", 1, 3, 3],
    ["ordinals", 2, 4, 4],
    ["ordinals", 3, 4, 4],
    ["comparing", 1, 2, 4],
    ["comparing", 2, 3, 6],
    ["comparing", 3, 3, 6],
  ] as const)("%s round %i has %i targets and %i items", (game, level, targets, items) => {
    const round = buildRound(game, level, createRng(1));
    expect(round.targets).toHaveLength(targets);
    expect(round.items).toHaveLength(items);
  });

  it("gives every item exactly one matching target, so every round can be finished", () => {
    for (const game of ALL_GAMES) {
      for (const level of [1, 2, 3]) {
        const round = buildRound(game, level, createRng(level * 7));
        let state = createSortState(round);
        for (const item of round.items) {
          const matches = round.targets.filter((t) => t.kind === item.kind);
          expect(matches, `${game} ${level} ${item.id}`).toHaveLength(1);
          state = attemptPlace(state, item.id, matches[0].id).state;
        }
        expect(isRoundComplete(state)).toBe(true);
      }
    }
  });

  it("uses unique ids for items and targets", () => {
    for (const game of ALL_GAMES) {
      const round = buildRound(game, 3, createRng(3));
      expect(new Set(round.items.map((i) => i.id)).size, game).toBe(round.items.length);
      expect(new Set(round.targets.map((t) => t.id)).size, game).toBe(round.targets.length);
    }
  });

  it("shuffles the items differently for different random seeds", () => {
    const orders = new Set(
      Array.from({ length: 12 }, (_, seed) =>
        buildRound("colors", 3, createRng(seed + 1))
          .items.map((i) => i.id)
          .join(","),
      ),
    );
    expect(orders.size).toBeGreaterThan(6);
  });

  it("clamps the level into the playable range", () => {
    expect(buildRound("shapes", 0, createRng(1)).targets).toHaveLength(3);
    expect(buildRound("shapes", 42, createRng(1)).targets).toHaveLength(5);
  });

  it("starts easy: the first colour round only uses two clearly different colours", () => {
    const kinds = new Set(buildRound("colors", 1, createRng(5)).targets.map((t) => t.kind));
    expect(kinds).toEqual(new Set(["red", "blue"]));
  });
});

describe("first rounds of the snow games", () => {
  it("starts counting with one, two and three", () => {
    const kinds = buildRound("counting", 1, createRng(5)).targets.map((t) => t.kind).sort();
    expect(kinds).toEqual(["1", "2", "3"]);
    expect(buildRound("counting", 3, createRng(5)).targets.map((t) => t.kind).sort()).toEqual(["1", "2", "3", "4", "5"]);
  });

  it("starts the size game with only small and big, the two that are easiest to tell apart", () => {
    const kinds = new Set(buildRound("sizes", 1, createRng(5)).targets.map((t) => t.kind));
    expect(kinds).toEqual(new Set(["small", "big"]));
  });
});

/** Every way of reading a row as a short pattern that repeats: the shell each reading puts next. */
function nextShells(shown: readonly string[]): string[] {
  const next: string[] = [];
  for (let length = 1; length <= 3; length++) {
    const unit = shown.slice(0, length);
    if (shown.every((shell, i) => shell === unit[i % length])) next.push(unit[shown.length % length]);
  }
  return next;
}

describe("Coral's shell patterns", () => {
  const rounds = [1, 2, 3].flatMap((level) =>
    [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => ({ level, round: buildRound("patterns", level, createRng(seed * 13 + level)) })),
  );

  it("shows five shells in every row and leaves the sixth place open", () => {
    for (const { round } of rounds) {
      for (const row of round.targets) {
        expect(row.shows).toHaveLength(5);
        for (const shell of row.shows!) expect(SHELL_KINDS).toContain(shell);
        expect(SHELL_KINDS).toContain(row.kind);
      }
    }
  });

  it("repeats a short pattern, and the missing shell is the one that comes next", () => {
    for (const { round } of rounds) {
      for (const row of round.targets) {
        const readings = nextShells(row.shows!);
        expect(readings.length, row.shows!.join(" ")).toBeGreaterThan(0);
        // However a child reads the row, the same shell comes next.
        expect(new Set(readings), row.shows!.join(" ")).toEqual(new Set([row.kind]));
      }
    }
  });

  it("only asks for a shell the child can already see in the row", () => {
    for (const { round } of rounds) {
      for (const row of round.targets) expect(row.shows).toContain(row.kind);
    }
  });

  it("asks for a different shell in every row, and hands out exactly those shells", () => {
    for (const { round } of rounds) {
      const wanted = round.targets.map((row) => row.kind);
      expect(new Set(wanted).size).toBe(wanted.length);
      expect(round.items.map((shell) => shell.kind).sort()).toEqual([...wanted].sort());
    }
  });

  it("starts with rows that simply take turns: one, the other, one, the other", () => {
    for (const { level, round } of rounds) {
      if (level !== 1) continue;
      for (const row of round.targets) {
        const [a, b, c, d, e] = row.shows!;
        expect(a).not.toBe(b);
        expect([c, e]).toEqual([a, a]);
        expect(d).toBe(b);
      }
    }
  });

  it("brings in doubles in the second round and a pattern of three shells in the last", () => {
    const hasDouble = (shown: readonly string[]) => shown.some((shell, i) => i > 0 && shell === shown[i - 1]);
    for (const { level, round } of rounds) {
      const rows = round.targets.map((row) => row.shows!);
      if (level >= 2) expect(rows.some(hasDouble), `round ${level}`).toBe(true);
      expect(rows.some((shown) => new Set(shown).size === 3)).toBe(level === 3);
    }
  });

  it("lays different rows for different random seeds", () => {
    const seen = new Set(rounds.filter((r) => r.level === 2).map((r) => r.round.targets.map((row) => row.shows!.join("")).sort().join("|")));
    expect(seen.size).toBeGreaterThan(4);
  });
});

describe("Mango's coconut sums", () => {
  const rounds = [1, 2, 3].flatMap((level) =>
    [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => ({ level, round: buildRound("adding", level, createRng(seed * 17 + level)) })),
  );

  it("puts two little piles on every leaf, and the leaf belongs on how many there are together", () => {
    for (const { round } of rounds) {
      for (const leaf of round.items) {
        expect(leaf.shows).toHaveLength(2);
        const [left, right] = leaf.shows!.map(Number);
        for (const pile of [left, right]) {
          expect(pile).toBeGreaterThanOrEqual(1);
          expect(pile).toBeLessThanOrEqual(3);
        }
        expect(left + right).toBe(Number(leaf.kind));
      }
    }
  });

  it("goes up to four, then five, then six", () => {
    const sums = (level: number) => buildRound("adding", level, createRng(9)).targets.map((tile) => tile.kind).sort();
    expect(sums(1)).toEqual(["2", "3", "4"]);
    expect(sums(2)).toEqual(["2", "3", "4", "5"]);
    expect(sums(3)).toEqual(["2", "3", "4", "5", "6"]);
  });

  it("starts with 'one more': in the first round one of the piles is a single coconut", () => {
    for (const { level, round } of rounds) {
      if (level !== 1) continue;
      for (const leaf of round.items) expect(leaf.shows).toContain("1");
    }
  });

  it("puts the bigger pile sometimes on the left and sometimes on the right", () => {
    const leaves = rounds.flatMap(({ round }) => round.items.map((leaf) => leaf.shows!.map(Number)));
    expect(leaves.some(([left, right]) => left > right)).toBe(true);
    expect(leaves.some(([left, right]) => left < right)).toBe(true);
  });

  it("shows four in more than one way from the second round on", () => {
    const fours = new Set(
      rounds
        .filter(({ level }) => level >= 2)
        .flatMap(({ round }) => round.items.filter((leaf) => leaf.kind === "4").map((leaf) => [...leaf.shows!].sort().join("+"))),
    );
    expect(fours).toEqual(new Set(["1+3", "2+2"]));
  });
});

describe("Sadie's first letters", () => {
  const rounds = [1, 2, 3].flatMap((level) =>
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((seed) => ({ level, round: buildRound("letters", level, createRng(seed * 19 + level)) })),
  );
  const letters = (round: (typeof rounds)[number]["round"]) => round.targets.map((card) => card.kind).sort();

  it("knows eleven things, each starting with a letter of its own", () => {
    expect(LETTER_KINDS).toHaveLength(11);
    const things = LETTER_KINDS.map((letter) => LETTER_THINGS[letter]);
    expect(new Set(things).size).toBe(things.length);
    for (const letter of LETTER_KINDS) {
      expect(letter).toMatch(/^[A-Z]$/);
      // One plain word a small child knows, beginning with the letter on its card.
      expect(LETTER_THINGS[letter]).toMatch(/^[a-z]+$/);
      expect(LETTER_THINGS[letter][0].toUpperCase()).toBe(letter);
    }
  });

  it("puts one thing on the mat for every letter card, and each belongs on the card with its first letter", () => {
    for (const { round } of rounds) {
      expect(round.items.map((thing) => thing.kind).sort()).toEqual(letters(round));
      for (const thing of round.items) {
        expect(thing.shows).toHaveLength(1);
        expect(LETTER_THINGS[thing.kind as LetterKind]).toBe(thing.shows![0]);
      }
      for (const card of round.targets) expect(LETTER_KINDS).toContain(card.kind);
    }
  });

  it("never shows the same letter twice in a round", () => {
    for (const { round } of rounds) expect(new Set(letters(round)).size).toBe(round.targets.length);
  });

  it("starts with A, B and C", () => {
    for (const { level, round } of rounds) {
      if (level === 1) expect(letters(round)).toEqual(["A", "B", "C"]);
    }
  });

  it("brings four new letters in the second round", () => {
    for (const { level, round } of rounds) {
      if (level !== 2) continue;
      for (const letter of letters(round)) expect(["A", "B", "C"]).not.toContain(letter);
    }
  });

  it("mixes five letters from all of them in the last round, differently each time", () => {
    const last = rounds.filter((r) => r.level === 3).map((r) => letters(r.round).join(""));
    expect(new Set(last).size).toBeGreaterThan(6);
    const seen = new Set(rounds.filter((r) => r.level >= 2).flatMap((r) => letters(r.round)));
    expect(seen.size).toBe(LETTER_KINDS.length);
  });

  it("lays the cards in a mixed-up order, so the answer is never simply 'left to right'", () => {
    const orders = new Set(rounds.filter((r) => r.level === 1).map((r) => r.round.targets.map((card) => card.kind).join("")));
    expect(orders.size).toBeGreaterThan(2);
  });
});

describe("Rosie's missing numbers", () => {
  const rounds = [1, 2, 3].flatMap((level) =>
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((seed) => ({ level, round: buildRound("sequence", level, createRng(seed * 23 + level)) })),
  );
  /** The numbers of a row from left to right, with the missing one put in. */
  const filled = (row: { kind: string; shows?: readonly string[] }) =>
    row.shows!.map((shown) => Number(shown === SEQUENCE_GAP ? row.kind : shown));
  /** +1 for a row that counts up, -1 for one that counts down, 0 for anything else. */
  const direction = (numbers: readonly number[]) => {
    const step = numbers[1] - numbers[0];
    return Math.abs(step) === 1 && numbers.every((n, i) => i === 0 || n - numbers[i - 1] === step) ? step : 0;
  };

  it("lays four places in every row and leaves exactly one of them open", () => {
    expect(SEQUENCE_PLACES).toBe(4);
    for (const { round } of rounds) {
      for (const row of round.targets) {
        expect(row.shows).toHaveLength(SEQUENCE_PLACES);
        expect(row.shows!.filter((shown) => shown === SEQUENCE_GAP)).toHaveLength(1);
        // The number that is missing is not already somewhere else in the row.
        expect(row.shows).not.toContain(row.kind);
      }
    }
  });

  it("counts on by one along every row once the missing number is put in", () => {
    for (const { level, round } of rounds) {
      for (const row of round.targets) {
        const step = direction(filled(row));
        expect(step, `${row.shows!.join(" ")} with ${row.kind}`).not.toBe(0);
        // Only the last round counts backwards.
        if (level < 3) expect(step).toBe(1);
      }
    }
  });

  it("asks for a different number in every row, and hands out exactly those pumpkins", () => {
    for (const { round } of rounds) {
      const wanted = round.targets.map((row) => row.kind);
      expect(new Set(wanted).size).toBe(wanted.length);
      expect(round.items.map((pumpkin) => pumpkin.kind).sort()).toEqual([...wanted].sort());
    }
  });

  it("stays within five in the first round, and never opens the first place there", () => {
    for (const { level, round } of rounds) {
      if (level !== 1) continue;
      for (const row of round.targets) {
        for (const n of filled(row)) {
          expect(n).toBeGreaterThanOrEqual(1);
          expect(n).toBeLessThanOrEqual(5);
        }
        // "What comes next?" is easier than "what comes before?".
        expect(sequenceGap(row.shows!)).toBeGreaterThan(0);
      }
    }
  });

  it("goes up to ten from the second round on, and may open any place", () => {
    const later = rounds.filter((r) => r.level >= 2).flatMap((r) => r.round.targets);
    for (const row of later) {
      for (const n of filled(row)) {
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(10);
      }
    }
    expect(Math.max(...later.flatMap(filled))).toBe(10);
    expect(new Set(later.map((row) => sequenceGap(row.shows!)))).toEqual(new Set([0, 1, 2, 3]));
  });

  it("counts backwards in two of the four rows of the last round", () => {
    for (const { level, round } of rounds) {
      if (level !== 3) continue;
      const steps = round.targets.map((row) => direction(filled(row)));
      expect(steps.filter((step) => step === -1)).toHaveLength(2);
      expect(steps.filter((step) => step === 1)).toHaveLength(2);
    }
  });

  it("lays different rows for different random seeds", () => {
    const seen = new Set(rounds.filter((r) => r.level === 2).map((r) => r.round.targets.map((row) => row.shows!.join("")).sort().join("|")));
    expect(seen.size).toBeGreaterThan(6);
  });
});

describe("Stella's eggshells", () => {
  const rounds = [1, 2, 3].flatMap((level) =>
    [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => ({ level, round: buildRound("halves", level, createRng(seed * 13 + level)) })),
  );
  const looks = (round: (typeof rounds)[number]["round"]) => round.targets.map((shell) => eggLook(shell.kind));

  it("knows three colours and three patterns, which makes nine eggs", () => {
    expect(EGG_COLORS).toHaveLength(3);
    expect(EGG_PATTERNS).toHaveLength(3);
    expect(eggLook("pink-spots")).toEqual({ color: "pink", pattern: "spots" });
    for (const color of EGG_COLORS) {
      for (const pattern of EGG_PATTERNS) expect(eggLook(`${color}-${pattern}`)).toEqual({ color, pattern });
    }
  });

  it("lays one bottom half for every top half, and a top belongs on the bottom that looks the same", () => {
    for (const { round } of rounds) {
      expect(round.items.map((top) => top.kind).sort()).toEqual(round.targets.map((bottom) => bottom.kind).sort());
      for (const top of round.items) expect(top.id).toBe(`top-${top.kind}`);
      for (const bottom of round.targets) expect(bottom.id).toBe(`bottom-${bottom.kind}`);
      // No egg twice: every top has one home.
      expect(new Set(round.targets.map((bottom) => bottom.kind)).size).toBe(round.targets.length);
    }
  });

  it("starts with three eggs that share nothing: the colour alone tells them apart, and so does the pattern", () => {
    for (const { level, round } of rounds) {
      if (level !== 1) continue;
      expect(new Set(looks(round).map((egg) => egg.color)).size).toBe(3);
      expect(new Set(looks(round).map((egg) => egg.pattern)).size).toBe(3);
    }
  });

  it("makes a child look at both in the second round: two colours, each with the same two patterns", () => {
    for (const { level, round } of rounds) {
      if (level !== 2) continue;
      const colors = new Set(looks(round).map((egg) => egg.color));
      const patterns = new Set(looks(round).map((egg) => egg.pattern));
      expect(colors.size).toBe(2);
      expect(patterns.size).toBe(2);
      expect(new Set(round.targets.map((bottom) => bottom.kind)).size).toBe(4);
    }
  });

  it("mixes five of the nine eggs in the last round, with every colour and every pattern among them", () => {
    for (const { level, round } of rounds) {
      if (level !== 3) continue;
      expect(new Set(looks(round).map((egg) => egg.color)).size).toBe(3);
      expect(new Set(looks(round).map((egg) => egg.pattern)).size).toBe(3);
    }
  });

  it("lays different eggs for different random seeds", () => {
    for (const level of [1, 2, 3]) {
      const sets = new Set(rounds.filter((r) => r.level === level).map(({ round }) => round.targets.map((b) => b.kind).sort().join()));
      expect(sets.size, `round ${level}`).toBeGreaterThan(1);
    }
    // The halves lie in a mixed-up order, so a top is not simply above its bottom.
    const same = rounds.filter(({ round }) => round.items.every((top, i) => top.kind === round.targets[i].kind));
    expect(same.length).toBeLessThan(rounds.length / 2);
  });
});

describe("Rory's dinosaur shadows", () => {
  const round = (level: number, seed = 5) => buildRound("shadows", level, createRng(seed));

  it("knows the five dinosaurs who live in the valley", () => {
    expect([...DINO_KINDS].sort()).toEqual(["ankylosaurus", "brontosaurus", "stegosaurus", "trex", "triceratops"]);
  });

  it("has one shadow for every dinosaur on the mat", () => {
    for (const level of [1, 2, 3]) {
      const { items, targets } = round(level);
      expect(items.map((dino) => dino.kind).sort()).toEqual(targets.map((shadow) => shadow.kind).sort());
      for (const dino of items) expect(dino.id).toBe(`dino-${dino.kind}`);
      for (const shadow of targets) expect(shadow.id).toBe(`shadow-${shadow.kind}`);
    }
  });

  it("starts with the three whose outlines differ most: a long neck, a row of plates and a big head", () => {
    expect(round(1).targets.map((shadow) => shadow.kind).sort()).toEqual(["brontosaurus", "stegosaurus", "trex"]);
    expect(round(2).targets.map((shadow) => shadow.kind).sort()).toEqual(["brontosaurus", "stegosaurus", "trex", "triceratops"]);
    expect(round(3).targets.map((shadow) => shadow.kind).sort()).toEqual([...DINO_KINDS].sort());
  });

  it("turns the shadows the other way round in the last round only, so a child has to look at the shape itself", () => {
    for (const level of [1, 2]) {
      for (const shadow of round(level).targets) expect(shadow.shows ?? []).not.toContain("turned");
    }
    for (const shadow of round(3).targets) expect(shadow.shows).toEqual(["turned"]);
  });

  it("lays the shadows in a mixed-up order", () => {
    const orders = new Set(Array.from({ length: 10 }, (_, seed) => round(3, seed + 1).targets.map((t) => t.kind).join()));
    expect(orders.size).toBeGreaterThan(4);
  });
});

describe("Benny's take-away branches", () => {
  const rounds = [1, 2, 3].flatMap((level) =>
    Array.from({ length: 12 }, (_, seed) => ({ level, round: buildRound("subtracting", level, createRng(seed * 19 + level)) })),
  );
  const branches = (level: number) =>
    rounds.filter((r) => r.level === level).flatMap(({ round }) => round.items.map((branch) => branch.shows!.map(Number)));

  it("shows how many leaves a branch had and how many Benny ate, and it belongs on how many are left", () => {
    for (const { round } of rounds) {
      for (const branch of round.items) {
        expect(branch.shows).toHaveLength(2);
        const [had, eaten] = branch.shows!.map(Number);
        expect(eaten).toBeGreaterThanOrEqual(1);
        expect(eaten).toBeLessThanOrEqual(had);
        expect(had - eaten).toBe(Number(branch.kind));
        expect(branch.id).toBe(`branch-${branch.kind}`);
      }
    }
  });

  it("never grows more than five leaves on a branch: few enough to count on one hand", () => {
    expect(MOST_LEAVES).toBe(5);
    for (const { round } of rounds) {
      for (const branch of round.items) expect(Number(branch.shows![0])).toBeLessThanOrEqual(MOST_LEAVES);
    }
  });

  it("goes up to three left, then four, and brings in 'none left' in the last round", () => {
    const tiles = (level: number) => buildRound("subtracting", level, createRng(4)).targets.map((tile) => tile.kind).sort();
    expect(tiles(1)).toEqual(["1", "2", "3"]);
    expect(tiles(2)).toEqual(["1", "2", "3", "4"]);
    expect(tiles(3)).toEqual(["0", "1", "2", "3", "4"]);
  });

  it("starts with 'one less': in the first round exactly one leaf is gone from every branch", () => {
    for (const [, eaten] of branches(1)) expect(eaten).toBe(1);
  });

  it("takes away one or two in the second round, and up to three in the last", () => {
    expect(new Set(branches(2).map(([, eaten]) => eaten))).toEqual(new Set([1, 2]));
    expect(new Set(branches(3).map(([, eaten]) => eaten))).toEqual(new Set([1, 2, 3]));
  });

  it("shows two left in more than one way from the second round on", () => {
    const twos = new Set(
      rounds
        .filter(({ level }) => level >= 2)
        .flatMap(({ round }) => round.items.filter((branch) => branch.kind === "2").map((branch) => branch.shows!.join("-"))),
    );
    expect(twos).toEqual(new Set(["3-1", "4-2", "5-3"]));
  });

  it("lays the number tiles in a mixed-up order", () => {
    const orders = new Set(rounds.filter((r) => r.level === 3).map(({ round }) => round.targets.map((t) => t.kind).join()));
    expect(orders.size).toBeGreaterThan(4);
  });
});

describe("Annie's paint pots", () => {
  const rounds = [1, 2, 3].flatMap((level) =>
    Array.from({ length: 10 }, (_, seed) => ({ level, round: buildRound("mixing", level, createRng(seed * 23 + level)) })),
  );
  // What every paint box teaches, written down again here on purpose.
  const MAKES: Record<string, string> = {
    "red+yellow": "orange",
    "blue+yellow": "green",
    "blue+red": "purple",
    "red+white": "pink",
    "blue+white": "sky",
  };

  it("puts two blobs of paint on every palette, and it belongs on the pot of the colour they make", () => {
    for (const { round } of rounds) {
      for (const palette of round.items) {
        expect(palette.shows).toHaveLength(2);
        expect(MAKES[[...palette.shows!].sort().join("+")], palette.id).toBe(palette.kind);
        expect(palette.id).toBe(`palette-${palette.kind}`);
      }
      for (const pot of round.targets) expect(pot.id).toBe(`pot-${pot.kind}`);
    }
  });

  it("keeps its recipes where the pieces can read them", () => {
    for (const [paints, makes] of Object.entries(MAKES)) {
      expect([...MIX_RECIPES[makes as keyof typeof MIX_RECIPES]].sort().join("+")).toBe(paints);
    }
    expect(Object.keys(MIX_RECIPES)).toHaveLength(5);
  });

  it("starts with the three colours that red, yellow and blue make", () => {
    const pots = (level: number) => buildRound("mixing", level, createRng(2)).targets.map((pot) => pot.kind).sort();
    expect(pots(1)).toEqual(["green", "orange", "purple"]);
    // White comes later: it makes a colour lighter.
    expect(pots(2)).toEqual(["green", "orange", "pink", "purple"]);
    expect(pots(3)).toEqual(["green", "orange", "pink", "purple", "sky"]);
  });

  it("puts the two paints sometimes one way round and sometimes the other", () => {
    const orange = new Set(rounds.flatMap(({ round }) => round.items.filter((p) => p.kind === "orange").map((p) => p.shows!.join("+"))));
    expect(orange).toEqual(new Set(["red+yellow", "yellow+red"]));
  });

  it("lays the pots in a mixed-up order", () => {
    const orders = new Set(rounds.filter((r) => r.level === 3).map(({ round }) => round.targets.map((t) => t.kind).join()));
    expect(orders.size).toBeGreaterThan(4);
  });
});

describe("Gigi's giraffes", () => {
  const rounds = [1, 2, 3].flatMap((level) =>
    Array.from({ length: 10 }, (_, seed) => ({ level, round: buildRound("heights", level, createRng(seed * 29 + level)) })),
  );
  const trees = (level: number) => buildRound("heights", level, createRng(6)).targets.map((tree) => tree.kind).sort();

  it("has one tree for every giraffe, and a giraffe belongs by the tree that is just as tall", () => {
    for (const { round } of rounds) {
      expect(round.items.map((giraffe) => giraffe.kind).sort()).toEqual(round.targets.map((tree) => tree.kind).sort());
      for (const giraffe of round.items) expect(giraffe.id).toBe(`giraffe-${giraffe.kind}`);
      for (const tree of round.targets) expect(tree.id).toBe(`tree-${tree.kind}`);
    }
  });

  it("starts with three heights that differ a lot, then four, then all five, the closest together", () => {
    expect(trees(1)).toEqual(["1", "3", "5"]);
    expect(trees(2)).toEqual(["1", "2", "4", "5"]);
    expect(trees(3)).toEqual(["1", "2", "3", "4", "5"]);
  });

  it("plants the trees in a mixed-up order, so the answer is never simply 'shortest first'", () => {
    const orders = new Set(rounds.filter((r) => r.level === 3).map(({ round }) => round.targets.map((t) => t.kind).join()));
    expect(orders.size).toBeGreaterThan(4);
  });
});

describe("Hugo's melon trays", () => {
  const rounds = [1, 2, 3].flatMap((level) =>
    Array.from({ length: 10 }, (_, seed) => ({ level, round: buildRound("fives", level, createRng(seed * 31 + level)) })),
  );
  const needs = (level: number) => buildRound("fives", level, createRng(8)).targets.map((tray) => tray.kind).sort();

  it("holds five melons in a full tray", () => {
    expect(TRAY_HOLES).toBe(5);
  });

  it("shows how many melons are in each tray, and a tray belongs with the plate that fills it up to five", () => {
    for (const { round } of rounds) {
      for (const tray of round.targets) {
        expect(tray.shows).toHaveLength(1);
        expect(Number(tray.shows![0]) + Number(tray.kind)).toBe(TRAY_HOLES);
        expect(tray.id).toBe(`tray-${tray.kind}`);
      }
      expect(round.items.map((plate) => plate.kind).sort()).toEqual(round.targets.map((tray) => tray.kind).sort());
      for (const plate of round.items) expect(plate.id).toBe(`melons-${plate.kind}`);
    }
  });

  it("needs one, two or three to start with, and up to four in the second round", () => {
    expect(needs(1)).toEqual(["1", "2", "3"]);
    expect(needs(2)).toEqual(["1", "2", "3", "4"]);
  });

  it("brings in the empty tray in the last round, and leaves out the one that only needs one more", () => {
    expect(needs(3)).toEqual(["2", "3", "4", "5"]);
    const empty = buildRound("fives", 3, createRng(8)).targets.find((tray) => tray.kind === "5")!;
    expect(empty.shows).toEqual(["0"]);
  });

  it("lays the trays in a mixed-up order", () => {
    const orders = new Set(rounds.filter((r) => r.level === 3).map(({ round }) => round.targets.map((t) => t.kind).join()));
    expect(orders.size).toBeGreaterThan(4);
  });
});

describe("Zara's tracks", () => {
  const round = (level: number, seed = 5) => buildRound("tracks", level, createRng(seed));

  it("knows five animals, each with feet of its own", () => {
    expect([...TRACK_ANIMALS].sort()).toEqual(["duck", "elephant", "giraffe", "hippo", "zebra"]);
  });

  it("has one set of tracks for every animal on the mat", () => {
    for (const level of [1, 2, 3]) {
      const { items, targets } = round(level);
      expect(items.map((animal) => animal.kind).sort()).toEqual(targets.map((tracks) => tracks.kind).sort());
      for (const animal of items) expect(animal.id).toBe(`animal-${animal.kind}`);
      for (const tracks of targets) expect(tracks.id).toBe(`tracks-${tracks.kind}`);
    }
  });

  it("starts with the three whose feet differ most: big and round, webbed, and a hoof", () => {
    expect(round(1).targets.map((tracks) => tracks.kind).sort()).toEqual(["duck", "elephant", "zebra"]);
    // Then four toes, beside the round feet of the elephant; and at last a hoof split in two, beside the zebra's.
    expect(round(2).targets.map((tracks) => tracks.kind).sort()).toEqual(["duck", "elephant", "hippo", "zebra"]);
    expect(round(3).targets.map((tracks) => tracks.kind).sort()).toEqual([...TRACK_ANIMALS].sort());
  });

  it("lays the tracks in a mixed-up order", () => {
    const orders = new Set(Array.from({ length: 10 }, (_, seed) => round(3, seed + 1).targets.map((t) => t.kind).join()));
    expect(orders.size).toBeGreaterThan(4);
  });
});

describe("Mika's shapes", () => {
  const round = (level: number, seed = 5) => buildRound("solids", level, createRng(seed));

  it("knows five 3D shapes, and a thing a child knows for each", () => {
    expect([...SOLID_KINDS].sort()).toEqual(["cone", "cube", "cylinder", "pyramid", "sphere"]);
    expect(SOLID_THINGS).toEqual({ sphere: "ball", cube: "present", cone: "party hat", cylinder: "drum", pyramid: "tent" });
  });

  it("has one thing for every block, and a block belongs by the thing with its shape", () => {
    for (const level of [1, 2, 3]) {
      const { items, targets } = round(level);
      expect(items.map((block) => block.kind).sort()).toEqual(targets.map((thing) => thing.kind).sort());
      for (const block of items) expect(block.id).toBe(`block-${block.kind}`);
      for (const thing of targets) {
        expect(thing.id).toBe(`thing-${thing.kind}`);
        expect(thing.shows).toEqual([SOLID_THINGS[thing.kind as keyof typeof SOLID_THINGS]]);
      }
    }
  });

  it("starts with a sphere, a cube and a cone, then brings in the cylinder and at last the pyramid", () => {
    expect(round(1).items.map((block) => block.kind).sort()).toEqual(["cone", "cube", "sphere"]);
    expect(round(2).items.map((block) => block.kind).sort()).toEqual(["cone", "cube", "cylinder", "sphere"]);
    expect(round(3).items.map((block) => block.kind).sort()).toEqual([...SOLID_KINDS].sort());
  });

  it("lays the things in a mixed-up order", () => {
    const orders = new Set(Array.from({ length: 10 }, (_, seed) => round(3, seed + 1).targets.map((t) => t.kind).join()));
    expect(orders.size).toBeGreaterThan(4);
  });
});

describe("Cleo's opposites", () => {
  const round = (level: number, seed = 5) => buildRound("opposites", level, createRng(seed));
  const TWO_THINGS = ["day-night", "hot-cold", "fast-slow"];

  it("knows six pairs of opposites", () => {
    expect(OPPOSITE_PAIRS).toEqual({
      "happy-sad": ["happy", "sad"],
      "full-empty": ["full", "empty"],
      "open-shut": ["open", "shut"],
      "day-night": ["day", "night"],
      "hot-cold": ["hot", "cold"],
      "fast-slow": ["fast", "slow"],
    });
  });

  it("puts one picture on the mat for every card, and it belongs on the card that shows its opposite", () => {
    for (const level of [1, 2, 3]) {
      for (const seed of [1, 2, 3, 4]) {
        const { items, targets } = round(level, seed);
        expect(items.map((picture) => picture.kind).sort()).toEqual(targets.map((card) => card.kind).sort());
        for (const card of targets) {
          const picture = items.find((p) => p.kind === card.kind)!;
          expect(card.id).toBe(`card-${card.kind}`);
          expect(picture.id).toBe(`picture-${picture.kind}`);
          expect(card.shows).toHaveLength(1);
          expect(picture.shows).toHaveLength(1);
          // One side of the pair on the card, the other on the picture.
          expect([card.shows![0], picture.shows![0]].sort()).toEqual([...OPPOSITE_PAIRS[card.kind as OppositeKind]].sort());
        }
      }
    }
  });

  it("starts with one thing shown two ways: a happy and a sad face, a full and an empty glass, an open and a shut door", () => {
    for (const seed of [1, 2, 3]) {
      expect(round(1, seed).targets.map((card) => card.kind).sort()).toEqual(["full-empty", "happy-sad", "open-shut"]);
    }
  });

  it("brings in two different things that are opposites in the second round, and all three in the last", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      expect(round(2, seed).targets.filter((card) => TWO_THINGS.includes(card.kind)), `seed ${seed}`).toHaveLength(2);
      expect(round(3, seed).targets.filter((card) => TWO_THINGS.includes(card.kind)), `seed ${seed}`).toHaveLength(3);
    }
    const second = new Set(Array.from({ length: 12 }, (_, seed) => round(2, seed + 1).targets.map((card) => card.kind).sort().join()));
    expect(second.size).toBeGreaterThan(3);
  });

  it("puts sometimes one side of a pair on the card and sometimes the other", () => {
    const sides = new Set(
      Array.from({ length: 12 }, (_, seed) => round(1, seed + 1).targets.find((card) => card.kind === "happy-sad")!.shows![0]),
    );
    expect(sides).toEqual(new Set(["happy", "sad"]));
  });

  it("lays the cards in a mixed-up order", () => {
    const orders = new Set(Array.from({ length: 10 }, (_, seed) => round(3, seed + 1).targets.map((t) => t.kind).join()));
    expect(orders.size).toBeGreaterThan(4);
  });
});

describe("Toby's weather", () => {
  const round = (level: number, seed = 5) => buildRound("weather", level, createRng(seed));

  it("knows four kinds of weather, and two things to take out in each", () => {
    expect([...WEATHER_KINDS]).toEqual(["sunny", "rainy", "snowy", "windy"]);
    expect(WEATHER_THINGS).toEqual({
      "sun-hat": "sunny",
      sunglasses: "sunny",
      umbrella: "rainy",
      "rain-boots": "rainy",
      mittens: "snowy",
      sled: "snowy",
      kite: "windy",
      pinwheel: "windy",
    });
  });

  it("puts each thing by the weather it is for", () => {
    for (const level of [1, 2, 3]) {
      const { items, targets } = round(level);
      for (const weather of targets) expect(weather.id).toBe(`weather-${weather.kind}`);
      for (const thing of items) {
        expect(thing.shows).toHaveLength(1);
        expect(thing.id).toBe(`thing-${thing.shows![0]}`);
        expect(thing.kind).toBe(WEATHER_THINGS[thing.shows![0] as keyof typeof WEATHER_THINGS]);
      }
      // Every kind of weather on the mat has something to take out in it.
      expect(new Set(items.map((thing) => thing.kind))).toEqual(new Set(targets.map((weather) => weather.kind)));
    }
  });

  it("starts with sun, rain and snow, and one thing for each: a sun hat, an umbrella and mittens", () => {
    const { items, targets } = round(1);
    expect(targets.map((weather) => weather.kind).sort()).toEqual(["rainy", "snowy", "sunny"]);
    expect(items.map((thing) => thing.shows![0]).sort()).toEqual(["mittens", "sun-hat", "umbrella"]);
  });

  it("brings a second thing for each in the second round, and windy weather in the last", () => {
    const second = round(2);
    expect(second.targets.map((weather) => weather.kind).sort()).toEqual(["rainy", "snowy", "sunny"]);
    expect(second.items.map((thing) => thing.shows![0]).sort()).toEqual(
      ["mittens", "rain-boots", "sled", "sun-hat", "sunglasses", "umbrella"],
    );
    const last = round(3);
    expect(last.targets.map((weather) => weather.kind).sort()).toEqual(["rainy", "snowy", "sunny", "windy"]);
    expect(last.items.map((thing) => thing.shows![0]).sort()).toEqual(Object.keys(WEATHER_THINGS).sort());
  });

  it("lays the weather in a mixed-up order", () => {
    const orders = new Set(Array.from({ length: 10 }, (_, seed) => round(3, seed + 1).targets.map((t) => t.kind).join()));
    expect(orders.size).toBeGreaterThan(4);
  });
});

describe("Fern's life cycles", () => {
  const round = (level: number, seed = 5) => buildRound("growing", level, createRng(seed));
  /** The life cycle a row belongs to: the one every picture shown in it comes from. */
  const cycleOf = (shows: readonly string[]): string =>
    Object.entries(LIFE_CYCLES).find(([, stages]) =>
      shows.every((shown) => shown === SEQUENCE_GAP || (stages as readonly string[]).includes(shown)),
    )![0];

  it("knows how a flower, a frog and a butterfly grow, in four stages each, every one with a name of its own", () => {
    expect(LIFE_CYCLES).toEqual({
      flower: ["seed", "sprout", "bud", "flower"],
      frog: ["frogspawn", "tadpole", "froglet", "frog"],
      butterfly: ["egg", "caterpillar", "chrysalis", "butterfly"],
    });
    expect(new Set(Object.values(LIFE_CYCLES).flat()).size).toBe(12);
  });

  it("lays four places in every row and leaves exactly one of them open", () => {
    for (const level of [1, 2, 3]) {
      for (const row of round(level).targets) {
        expect(row.shows).toHaveLength(SEQUENCE_PLACES);
        expect(row.shows!.filter((shown) => shown === SEQUENCE_GAP)).toHaveLength(1);
      }
    }
  });

  it("shows one life cycle in order along every row, and the missing picture is the one that belongs in the open place", () => {
    for (const level of [1, 2, 3]) {
      for (const seed of [1, 2, 3, 4, 5, 6]) {
        for (const row of round(level, seed).targets) {
          const filled = row.shows!.map((shown) => (shown === SEQUENCE_GAP ? row.kind : shown));
          expect(filled, `round ${level}, seed ${seed}`).toEqual([...LIFE_CYCLES[cycleOf(row.shows!) as keyof typeof LIFE_CYCLES]]);
          expect(row.id).toBe(`row-${row.kind}`);
        }
      }
    }
  });

  it("hands out exactly the missing pictures", () => {
    for (const level of [1, 2, 3]) {
      const { items, targets } = round(level);
      expect(items.map((picture) => picture.kind).sort()).toEqual(targets.map((row) => row.kind).sort());
      for (const picture of items) expect(picture.id).toBe(`picture-${picture.kind}`);
    }
  });

  it("starts by asking what each one grows into: a flower, a frog and a butterfly", () => {
    for (const seed of [1, 2, 3]) {
      const { targets } = round(1, seed);
      expect(targets.map((row) => row.kind).sort()).toEqual(["butterfly", "flower", "frog"]);
      for (const row of targets) expect(sequenceGap(row.shows!)).toBe(SEQUENCE_PLACES - 1);
    }
  });

  it("leaves any stage after the first open in the second round, with a row for each life cycle", () => {
    const gaps = new Set<number>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const { targets } = round(2, seed);
      expect(targets.map((row) => cycleOf(row.shows!)).sort()).toEqual(["butterfly", "flower", "frog"]);
      for (const row of targets) {
        expect(sequenceGap(row.shows!)).toBeGreaterThan(0);
        gaps.add(sequenceGap(row.shows!));
      }
    }
    expect(gaps).toEqual(new Set([1, 2, 3]));
  });

  it("may open any place in the last round, and shows one life cycle twice, missing a different stage each time", () => {
    const gaps = new Set<number>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const { targets } = round(3, seed);
      const cycles = targets.map((row) => cycleOf(row.shows!));
      expect(new Set(cycles)).toEqual(new Set(["butterfly", "flower", "frog"]));
      expect(cycles).toHaveLength(4);
      for (const row of targets) gaps.add(sequenceGap(row.shows!));
    }
    expect(gaps).toEqual(new Set([0, 1, 2, 3]));
  });

  it("lays different rows for different random seeds", () => {
    const rows = new Set(Array.from({ length: 10 }, (_, seed) => round(3, seed + 1).targets.map((t) => t.kind).join()));
    expect(rows.size).toBeGreaterThan(4);
  });
});

describe("Sasha's clocks", () => {
  const round = (level: number, seed = 5) => buildRound("clocks", level, createRng(seed));
  /** How many hours apart two times are, round the clock either way. */
  const hoursApart = (a: string, b: string): number => {
    const d = Math.abs(Number(a) - Number(b)) % 12;
    return Math.min(d, 12 - d);
  };

  it("knows the twelve hours of a clock", () => {
    expect([...CLOCK_HOURS]).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"]);
  });

  it("puts each number by the clock whose short hand points to it", () => {
    for (const level of [1, 2, 3]) {
      const { items, targets } = round(level);
      expect(items.map((number) => number.kind).sort()).toEqual(targets.map((clock) => clock.kind).sort());
      for (const number of items) expect(number.id).toBe(`number-${number.kind}`);
      for (const clock of targets) {
        expect(clock.id).toBe(`clock-${clock.kind}`);
        expect(CLOCK_HOURS).toContain(clock.kind);
      }
    }
  });

  it("starts with the easiest times, where the hands stand in a straight line or a corner", () => {
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const hours = round(1, seed).targets.map((clock) => clock.kind);
      expect(hours).toHaveLength(3);
      for (const hour of hours) {
        expect(["12", "3", "6", "9"]).toContain(hour);
        seen.add(hour);
      }
    }
    expect(seen).toEqual(new Set(["12", "3", "6", "9"]));
  });

  it("keeps the short hands at least two hours apart in the second round", () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const hours = round(2, seed).targets.map((clock) => clock.kind);
      for (const [i, a] of hours.entries()) {
        for (const b of hours.slice(i + 1)) expect(hoursApart(a, b), `${hours} (seed ${seed})`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("brings five hours that follow one another in the last round, going on past twelve to one", () => {
    let pastTwelve = false;
    for (const seed of Array.from({ length: 16 }, (_, i) => i + 1)) {
      const hours = round(3, seed).targets.map((clock) => Number(clock.kind));
      const first = hours.find((hour) => !hours.includes(hour === 1 ? 12 : hour - 1))!;
      const run = Array.from({ length: 5 }, (_, i) => ((first - 1 + i) % 12) + 1);
      expect([...hours].sort((a, b) => a - b), `seed ${seed}`).toEqual([...run].sort((a, b) => a - b));
      if (hours.includes(12) && hours.includes(1)) pastTwelve = true;
    }
    expect(pastTwelve).toBe(true);
  });

  it("lays the clocks in a mixed-up order", () => {
    const orders = new Set(Array.from({ length: 10 }, (_, seed) => round(3, seed + 1).targets.map((t) => t.kind).join()));
    expect(orders.size).toBeGreaterThan(4);
  });
});

describe("Luna's moon shapes", () => {
  const round = (level: number, seed = 5) => buildRound("phases", level, createRng(seed));
  type Row = { kind: string; shows?: readonly string[] };
  /** A row with its missing moon put back. */
  const filled = (row: Row): string[] => row.shows!.map((shown) => (shown === SEQUENCE_GAP ? row.kind : shown));
  /** Where in the moon's month a row begins. */
  const startOf = (row: Row): number => MOON_PHASES.indexOf(filled(row)[0] as PhaseKind);
  /** The same shape lit on the other side: a growing crescent for a shrinking one. The new and the full moon are their own. */
  const mirrorOf = (kind: string): string =>
    MOON_PHASES[(MOON_PHASES.length - MOON_PHASES.indexOf(kind as PhaseKind)) % MOON_PHASES.length];
  const GROWING = [0, 1];
  const SHRINKING = [4, 5];
  const SEEDS = Array.from({ length: 16 }, (_, i) => i + 1);

  it("knows the eight shapes of the moon, in the order they come round", () => {
    expect([...MOON_PHASES]).toEqual([
      "new",
      "waxing-crescent",
      "first-quarter",
      "waxing-gibbous",
      "full",
      "waning-gibbous",
      "last-quarter",
      "waning-crescent",
    ]);
  });

  it("says how much of each shape is lit, and on which side", () => {
    expect(MOON_PHASES.map((phase) => phaseLook(phase).lit)).toEqual([0, 0.25, 0.5, 0.75, 1, 0.75, 0.5, 0.25]);
    // A growing moon is lit on the right, a shrinking one on the left.
    for (const phase of ["waxing-crescent", "first-quarter", "waxing-gibbous"] as const) expect(phaseLook(phase).side).toBe("right");
    for (const phase of ["waning-gibbous", "last-quarter", "waning-crescent"] as const) expect(phaseLook(phase).side).toBe("left");
  });

  it("lays four places in every row and leaves exactly one of them open", () => {
    for (const level of [1, 2, 3]) {
      for (const row of round(level).targets) {
        expect(row.shows).toHaveLength(SEQUENCE_PLACES);
        expect(row.shows!.filter((shown) => shown === SEQUENCE_GAP)).toHaveLength(1);
      }
    }
  });

  it("shows four shapes that follow one another along every row, and the missing moon is the one that belongs in the open place", () => {
    for (const level of [1, 2, 3]) {
      for (const seed of SEEDS) {
        for (const row of round(level, seed).targets) {
          const start = startOf(row);
          expect(start, `round ${level}, seed ${seed}`).toBeGreaterThanOrEqual(0);
          const run = Array.from({ length: SEQUENCE_PLACES }, (_, i) => MOON_PHASES[(start + i) % MOON_PHASES.length]);
          expect(filled(row), `round ${level}, seed ${seed}`).toEqual(run);
          expect(row.id).toBe(`row-${row.kind}`);
        }
      }
    }
  });

  it("hands out exactly the missing moons, every one a different shape", () => {
    for (const level of [1, 2, 3]) {
      for (const seed of SEEDS) {
        const { items, targets } = round(level, seed);
        expect(items.map((moon) => moon.kind).sort()).toEqual(targets.map((row) => row.kind).sort());
        expect(new Set(items.map((moon) => moon.kind)).size, `round ${level}, seed ${seed}`).toBe(items.length);
        for (const moon of items) expect(moon.id).toBe(`moon-${moon.kind}`);
      }
    }
  });

  it("starts with a moon that only grows, from new to full, and never opens the first place of a row", () => {
    const missing = new Set<string>();
    for (const seed of SEEDS) {
      for (const row of round(1, seed).targets) {
        expect(GROWING, `seed ${seed}`).toContain(startOf(row));
        expect(sequenceGap(row.shows!), `seed ${seed}`).toBeGreaterThan(0);
        missing.add(row.kind);
      }
    }
    expect(missing).toEqual(new Set(["waxing-crescent", "first-quarter", "waxing-gibbous", "full"]));
  });

  it("shows the moon growing in one row and shrinking in another in the second round", () => {
    for (const seed of SEEDS) {
      const starts = round(2, seed).targets.map(startOf);
      expect(starts.some((start) => GROWING.includes(start)), `seed ${seed}`).toBe(true);
      expect(starts.some((start) => SHRINKING.includes(start)), `seed ${seed}`).toBe(true);
      for (const start of starts) expect([...GROWING, ...SHRINKING], `seed ${seed}`).toContain(start);
      for (const row of round(2, seed).targets) expect(sequenceGap(row.shows!), `seed ${seed}`).toBeGreaterThan(0);
    }
  });

  it("never hands out two moons that mirror each other before the last round, so how much is lit tells them apart", () => {
    for (const level of [1, 2]) {
      for (const seed of SEEDS) {
        const moons = round(level, seed).items.map((moon) => moon.kind);
        for (const moon of moons) {
          if (mirrorOf(moon) !== moon) expect(moons, `round ${level}, seed ${seed}`).not.toContain(mirrorOf(moon));
        }
      }
    }
  });

  it("turns the moon round in the last round: past the full moon or the new one, with any place open", () => {
    const gaps = new Set<number>();
    let mirrored = false;
    for (const seed of SEEDS) {
      const { items, targets } = round(3, seed);
      const starts = targets.map(startOf);
      // A row that is neither all growing nor all shrinking.
      expect(starts.some((start) => ![...GROWING, ...SHRINKING].includes(start)), `seed ${seed}`).toBe(true);
      // Four different stretches of the moon's month.
      expect(new Set(starts).size, `seed ${seed}`).toBe(4);
      for (const row of targets) gaps.add(sequenceGap(row.shows!));
      const moons = items.map((moon) => moon.kind);
      if (moons.some((moon) => mirrorOf(moon) !== moon && moons.includes(mirrorOf(moon)))) mirrored = true;
    }
    expect(gaps).toEqual(new Set([0, 1, 2, 3]));
    expect(mirrored).toBe(true);
  });

  it("lays different rows for different random seeds", () => {
    for (const level of [1, 2, 3]) {
      const rows = new Set(Array.from({ length: 10 }, (_, seed) => round(level, seed + 1).targets.map((t) => t.shows!.join()).join("|")));
      expect(rows.size, `round ${level}`).toBeGreaterThan(4);
    }
  });
});

describe("Cosmo's arrows", () => {
  const round = (level: number, seed = 5) => buildRound("arrows", level, createRng(seed));
  const STRAIGHT = ["left", "right", "up", "down"];
  const SLANTED = ["up-left", "up-right", "down-left", "down-right"];

  it("knows eight ways to go, and the step each one takes", () => {
    expect([...ARROW_WAYS]).toEqual([...STRAIGHT, ...SLANTED]);
    expect(WAY_STEPS.left).toEqual({ x: -1, y: 0 });
    expect(WAY_STEPS.right).toEqual({ x: 1, y: 0 });
    expect(WAY_STEPS.up).toEqual({ x: 0, y: 1 });
    expect(WAY_STEPS.down).toEqual({ x: 0, y: -1 });
    expect(WAY_STEPS["up-left"]).toEqual({ x: -1, y: 1 });
    expect(WAY_STEPS["down-right"]).toEqual({ x: 1, y: -1 });
    // No two ways take the same step, and none stands still.
    expect(new Set(ARROW_WAYS.map((way) => `${WAY_STEPS[way].x},${WAY_STEPS[way].y}`)).size).toBe(ARROW_WAYS.length);
    for (const way of ARROW_WAYS) expect(Math.abs(WAY_STEPS[way].x) + Math.abs(WAY_STEPS[way].y), way).toBeGreaterThan(0);
  });

  it("puts each arrow on the card whose flag lies that way", () => {
    for (const level of [1, 2, 3]) {
      for (const seed of [1, 2, 3, 4]) {
        const { items, targets } = round(level, seed);
        expect(items.map((arrow) => arrow.kind).sort()).toEqual(targets.map((card) => card.kind).sort());
        expect(new Set(targets.map((card) => card.kind)).size).toBe(targets.length);
        for (const arrow of items) expect(arrow.id).toBe(`arrow-${arrow.kind}`);
        for (const card of targets) {
          expect(card.id).toBe(`card-${card.kind}`);
          expect(ARROW_WAYS).toContain(card.kind);
        }
      }
    }
  });

  it("starts with three of the four straight ways: left, right, up and down", () => {
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const ways = round(1, seed).targets.map((card) => card.kind);
      for (const way of ways) {
        expect(STRAIGHT, `seed ${seed}`).toContain(way);
        seen.add(way);
      }
    }
    expect(seen).toEqual(new Set(STRAIGHT));
  });

  it("has all four straight ways in the second round", () => {
    for (const seed of [1, 2, 3]) expect(round(2, seed).targets.map((card) => card.kind).sort()).toEqual([...STRAIGHT].sort());
  });

  it("brings in the slanted ways in the last round: three of them beside two straight ones", () => {
    const seen = new Set<string>();
    for (const seed of Array.from({ length: 12 }, (_, i) => i + 1)) {
      const ways = round(3, seed).targets.map((card) => card.kind);
      expect(ways.filter((way) => SLANTED.includes(way)), `seed ${seed}`).toHaveLength(3);
      expect(ways.filter((way) => STRAIGHT.includes(way)), `seed ${seed}`).toHaveLength(2);
      for (const way of ways) seen.add(way);
    }
    expect(seen).toEqual(new Set(ARROW_WAYS));
  });

  it("lays the cards in a mixed-up order", () => {
    const orders = new Set(Array.from({ length: 10 }, (_, seed) => round(3, seed + 1).targets.map((t) => t.kind).join()));
    expect(orders.size).toBeGreaterThan(4);
  });
});

describe("Nova's stars", () => {
  const round = (level: number, seed = 5) => buildRound("teens", level, createRng(seed));
  const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);

  it("knows the numbers from eleven to twenty", () => {
    expect([...TEEN_NUMBERS]).toEqual(["11", "12", "13", "14", "15", "16", "17", "18", "19", "20"]);
  });

  it("shows ten stars and some more on every card, as many in all as the number it belongs on", () => {
    for (const level of [1, 2, 3]) {
      for (const seed of [1, 2, 3, 4]) {
        const { items, targets } = round(level, seed);
        expect(items.map((card) => card.kind).sort()).toEqual(targets.map((number) => number.kind).sort());
        expect(new Set(targets.map((number) => number.kind)).size).toBe(targets.length);
        for (const number of targets) {
          expect(number.id).toBe(`number-${number.kind}`);
          expect(TEEN_NUMBERS).toContain(number.kind);
        }
        for (const card of items) {
          expect(card.id).toBe(`stars-${card.kind}`);
          expect(card.shows).toHaveLength(2);
          // A full frame of ten, and the stars to count on from it.
          expect(card.shows![0]).toBe("10");
          expect(Number(card.shows![1])).toBeGreaterThanOrEqual(1);
          expect(Number(card.shows![0]) + Number(card.shows![1])).toBe(Number(card.kind));
        }
      }
    }
  });

  it("starts with eleven, twelve and thirteen: ten and only a few more", () => {
    for (const seed of [1, 2, 3]) expect(round(1, seed).targets.map((number) => number.kind).sort()).toEqual(["11", "12", "13"]);
  });

  it("goes up to sixteen in the second round", () => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      for (const number of round(2, seed).targets) {
        expect(Number(number.kind), `seed ${seed}`).toBeLessThanOrEqual(16);
        seen.add(number.kind);
      }
    }
    expect(seen).toEqual(new Set(["11", "12", "13", "14", "15", "16"]));
  });

  it("goes up to twenty in the last round, with three numbers past fifteen among the five", () => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      const numbers = round(3, seed).targets.map((number) => number.kind);
      expect(numbers.filter((number) => Number(number) > 15), `seed ${seed}`).toHaveLength(3);
      for (const number of numbers) seen.add(number);
    }
    expect(seen).toEqual(new Set(TEEN_NUMBERS));
  });

  it("lays the numbers in a mixed-up order", () => {
    const orders = new Set(Array.from({ length: 10 }, (_, seed) => round(1, seed + 1).targets.map((t) => t.kind).join()));
    expect(orders.size).toBeGreaterThan(3);
  });
});

describe("Dusty's small letters", () => {
  const round = (level: number, seed = 5) => buildRound("lowercase", level, createRng(seed));
  const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);
  const EASY = ["A", "E", "M", "T"];

  it("knows ten letters whose small shape is more than a smaller capital", () => {
    expect(SMALL_LETTERS).toEqual({ A: "a", B: "b", D: "d", E: "e", G: "g", H: "h", M: "m", N: "n", R: "r", T: "t" });
    for (const [capital, small] of Object.entries(SMALL_LETTERS)) expect(small).toBe(capital.toLowerCase());
  });

  it("puts each small letter on the card with its capital", () => {
    for (const level of [1, 2, 3]) {
      for (const seed of [1, 2, 3, 4]) {
        const { items, targets } = round(level, seed);
        expect(items.map((letter) => letter.kind).sort()).toEqual(targets.map((card) => card.kind).sort());
        expect(new Set(targets.map((card) => card.kind)).size).toBe(targets.length);
        for (const card of targets) expect(card.id).toBe(`card-${card.kind}`);
        for (const letter of items) {
          expect(letter.shows).toEqual([SMALL_LETTERS[letter.kind as CapitalKind]]);
          expect(letter.id).toBe(`small-${letter.shows![0]}`);
        }
      }
    }
  });

  it("starts with three letters whose small shapes are easy to tell apart", () => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      for (const card of round(1, seed).targets) {
        expect(EASY, `seed ${seed}`).toContain(card.kind);
        seen.add(card.kind);
      }
    }
    expect(seen).toEqual(new Set(EASY));
  });

  it("brings four new letters in the second round, and never b and d together", () => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      const letters = round(2, seed).targets.map((card) => card.kind);
      for (const letter of letters) {
        expect(EASY, `seed ${seed}`).not.toContain(letter);
        seen.add(letter);
      }
      expect(letters.includes("B") && letters.includes("D"), `seed ${seed}`).toBe(false);
    }
    expect(seen).toEqual(new Set(["B", "D", "G", "H", "N", "R"]));
  });

  it("puts b and d side by side in the last round, where a child has to look which way each one faces", () => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      const letters = round(3, seed).targets.map((card) => card.kind);
      expect(letters, `seed ${seed}`).toContain("B");
      expect(letters, `seed ${seed}`).toContain("D");
      for (const letter of letters) seen.add(letter);
    }
    expect(seen).toEqual(new Set(Object.keys(SMALL_LETTERS)));
  });

  it("lays the cards in a mixed-up order", () => {
    const orders = new Set(Array.from({ length: 10 }, (_, seed) => round(3, seed + 1).targets.map((t) => t.kind).join()));
    expect(orders.size).toBeGreaterThan(4);
  });
});

describe("Otis's float or sink", () => {
  const round = (level: number, seed = 5) => buildRound("floating", level, createRng(seed));
  const FLOATS = ["ball", "duck", "boat", "leaf"];
  const SINKS = ["rock", "anchor", "key", "coin"];

  it("knows four things that float and four that sink", () => {
    expect([...FLOAT_KINDS]).toEqual(["floats", "sinks"]);
    expect(Object.keys(FLOAT_THINGS).filter((thing) => FLOAT_THINGS[thing as keyof typeof FLOAT_THINGS] === "floats")).toEqual(FLOATS);
    expect(Object.keys(FLOAT_THINGS).filter((thing) => FLOAT_THINGS[thing as keyof typeof FLOAT_THINGS] === "sinks")).toEqual(SINKS);
  });

  it("always has the top of the water and the sand at the bottom, and puts each thing by where it ends up", () => {
    for (const level of [1, 2, 3]) {
      for (const seed of [1, 2, 3, 4]) {
        const { items, targets } = round(level, seed);
        expect(targets.map((place) => place.kind).sort()).toEqual(["floats", "sinks"]);
        for (const place of targets) expect(place.id).toBe(`place-${place.kind}`);
        for (const thing of items) {
          expect(thing.shows).toHaveLength(1);
          expect(thing.id).toBe(`thing-${thing.shows![0]}`);
          expect(FLOAT_THINGS[thing.shows![0] as keyof typeof FLOAT_THINGS]).toBe(thing.kind);
        }
        // As many things that float as things that sink, so neither answer is the safe guess.
        expect(items.filter((thing) => thing.kind === "floats")).toHaveLength(items.length / 2);
      }
    }
  });

  it("starts with the things a small child is surest of: a beach ball and a rubber duck, a rock and an anchor", () => {
    for (const seed of [1, 2, 3]) expect(round(1, seed).items.map((thing) => thing.shows![0]).sort()).toEqual(["anchor", "ball", "duck", "rock"]);
  });

  it("brings in a toy boat and a key in the second round, and has all eight things in the last", () => {
    for (const seed of [1, 2, 3]) {
      expect(round(2, seed).items.map((thing) => thing.shows![0]).sort()).toEqual(["anchor", "ball", "boat", "duck", "key", "rock"]);
      expect(round(3, seed).items.map((thing) => thing.shows![0]).sort()).toEqual([...FLOATS, ...SINKS].sort());
    }
  });

  it("lays the things out in a mixed-up order, and the two places on either side", () => {
    const orders = new Set(Array.from({ length: 10 }, (_, seed) => round(3, seed + 1).items.map((t) => t.id).join()));
    expect(orders.size).toBeGreaterThan(6);
    const sides = new Set(Array.from({ length: 12 }, (_, seed) => round(1, seed + 1).targets[0].kind));
    expect(sides).toEqual(new Set(["floats", "sinks"]));
  });
});

describe("Opal's pairs of pearls", () => {
  const round = (level: number, seed = 5) => buildRound("twos", level, createRng(seed));

  it("knows the numbers that counting in twos lands on, up to ten", () => {
    expect([...PAIR_NUMBERS]).toEqual(["2", "4", "6", "8", "10"]);
  });

  it("shows the pearls in pairs on every tray: half as many pairs as the number it belongs on", () => {
    for (const level of [1, 2, 3]) {
      for (const seed of [1, 2, 3, 4]) {
        const { items, targets } = round(level, seed);
        expect(items.map((tray) => tray.kind).sort()).toEqual(targets.map((number) => number.kind).sort());
        expect(new Set(targets.map((number) => number.kind)).size).toBe(targets.length);
        for (const number of targets) {
          expect(number.id).toBe(`number-${number.kind}`);
          expect(PAIR_NUMBERS).toContain(number.kind);
        }
        for (const tray of items) {
          expect(tray.id).toBe(`pairs-${tray.kind}`);
          expect(tray.shows).toHaveLength(1);
          expect(Number(tray.shows![0]) * 2).toBe(Number(tray.kind));
          expect(Number(tray.shows![0])).toBeGreaterThanOrEqual(1);
        }
      }
    }
  });

  it("starts with two, four and six", () => {
    for (const seed of [1, 2, 3]) expect(round(1, seed).targets.map((number) => number.kind).sort()).toEqual(["2", "4", "6"]);
  });

  it("goes up to ten in the second round, and has all five numbers in the last", () => {
    const byNumber = (a: string, b: string) => Number(a) - Number(b);
    for (const seed of [1, 2, 3]) {
      expect(round(2, seed).targets.map((number) => number.kind).sort(byNumber)).toEqual(["4", "6", "8", "10"]);
      expect(round(3, seed).targets.map((number) => number.kind).sort(byNumber)).toEqual(["2", "4", "6", "8", "10"]);
    }
  });

  it("lays the numbers in a mixed-up order", () => {
    const orders = new Set(Array.from({ length: 10 }, (_, seed) => round(3, seed + 1).targets.map((t) => t.kind).join()));
    expect(orders.size).toBeGreaterThan(4);
  });
});

describe("Della's fish race", () => {
  const round = (level: number, seed = 5) => buildRound("ordinals", level, createRng(seed));
  const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);

  it("knows the places from first to fifth, and has a lane for five fish", () => {
    expect([...RACE_PLACES]).toEqual(["1", "2", "3", "4", "5"]);
    expect(RACE_LANES).toBe(5);
  });

  it("shows the whole race on every card, with one fish in orange, and has a rosette for the place of each", () => {
    for (const level of [1, 2, 3]) {
      for (const seed of [1, 2, 3, 4]) {
        const { items, targets } = round(level, seed);
        expect(items.map((rosette) => rosette.kind).sort()).toEqual(targets.map((card) => card.kind).sort());
        expect(new Set(targets.map((card) => card.kind)).size).toBe(targets.length);
        const racers = new Set(targets.map((card) => card.shows![0]));
        // The same race on every card of a round: only the orange fish changes.
        expect(racers.size).toBe(1);
        for (const card of targets) {
          expect(card.id).toBe(`race-${card.kind}`);
          expect(RACE_PLACES).toContain(card.kind);
          expect(card.shows).toHaveLength(1);
          // The orange fish is one of the fish in the race.
          expect(Number(card.kind)).toBeLessThanOrEqual(Number(card.shows![0]));
          expect(Number(card.shows![0])).toBeLessThanOrEqual(RACE_LANES);
        }
        for (const rosette of items) expect(rosette.id).toBe(`rosette-${rosette.kind}`);
      }
    }
  });

  it("starts with a race of three fish: first, second and third", () => {
    for (const seed of [1, 2, 3]) {
      const { targets } = round(1, seed);
      expect(targets.map((card) => card.kind).sort()).toEqual(["1", "2", "3"]);
      for (const card of targets) expect(card.shows).toEqual(["3"]);
    }
  });

  it("has four fish in the second round, and a card for each of them", () => {
    for (const seed of [1, 2, 3]) {
      const { targets } = round(2, seed);
      expect(targets.map((card) => card.kind).sort()).toEqual(["1", "2", "3", "4"]);
      for (const card of targets) expect(card.shows).toEqual(["4"]);
    }
  });

  it("has five fish in the last round: the fifth always has a card, and three of the other four", () => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      const { targets } = round(3, seed);
      for (const card of targets) {
        expect(card.shows, `seed ${seed}`).toEqual(["5"]);
        seen.add(card.kind);
      }
      expect(targets.map((card) => card.kind), `seed ${seed}`).toContain("5");
    }
    expect(seen).toEqual(new Set(RACE_PLACES));
  });

  it("lays the cards in a mixed-up order", () => {
    const orders = new Set(Array.from({ length: 10 }, (_, seed) => round(2, seed + 1).targets.map((t) => t.kind).join()));
    expect(orders.size).toBeGreaterThan(4);
  });

  it("swims the fish in single file from the flag: the winner on the left, where a child starts to count", () => {
    for (let place = 2; place <= RACE_LANES; place++) expect(racerX(place)).toBeGreaterThan(racerX(place - 1) + 0.3);
    // The whole file, and the place for the rosette after it, lie on the card, which is 2.5 wide.
    expect(racerX(1)).toBeGreaterThan(-1.25 + 0.4);
    expect(ROSETTE_X).toBeGreaterThan(racerX(RACE_LANES) + 0.3);
    expect(ROSETTE_X).toBeLessThan(1.25 - 0.2);
  });
});

describe("Polly's trays", () => {
  const round = (level: number, seed = 5) => buildRound("comparing", level, createRng(seed));
  const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);
  const counts = (tray: { shows?: readonly string[] }) => (tray.shows ?? []).map(Number);

  it("knows three answers: more starfish, more shells, or just as many", () => {
    expect([...MORE_KINDS]).toEqual(["starfish", "shells", "same"]);
    expect(MOST_ON_TRAY).toBe(6);
  });

  it("puts starfish and shells on every tray, and each tray by the sign for what it has more of", () => {
    for (const level of [1, 2, 3]) {
      for (const seed of SEEDS) {
        const { items, targets } = round(level, seed);
        expect(new Set(targets.map((sign) => sign.kind)).size).toBe(targets.length);
        for (const sign of targets) {
          expect(sign.id).toBe(`sign-${sign.kind}`);
          expect(MORE_KINDS).toContain(sign.kind);
        }
        for (const tray of items) {
          const [starfish, shells] = counts(tray);
          expect(tray.shows).toHaveLength(2);
          expect(tray.id).toBe(`tray-${starfish}-${shells}`);
          for (const count of [starfish, shells]) {
            expect(count, `seed ${seed}`).toBeGreaterThanOrEqual(1);
            expect(count, `seed ${seed}`).toBeLessThanOrEqual(MOST_ON_TRAY);
          }
          expect(tray.kind).toBe(starfish > shells ? "starfish" : shells > starfish ? "shells" : "same");
        }
        // Two trays for every sign, and no two trays alike.
        for (const sign of targets) expect(items.filter((tray) => tray.kind === sign.kind), `seed ${seed}`).toHaveLength(2);
        expect(new Set(items.map((tray) => tray.id)).size, `seed ${seed}`).toBe(items.length);
      }
    }
  });

  it("starts with two signs and trays where one heap is much bigger: three more at least", () => {
    for (const seed of SEEDS) {
      const { items, targets } = round(1, seed);
      expect(targets.map((sign) => sign.kind).sort()).toEqual(["shells", "starfish"]);
      for (const tray of items) {
        const [starfish, shells] = counts(tray);
        expect(Math.abs(starfish - shells), `seed ${seed}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("brings in the sign for just as many in the second round, with heaps that are two or three apart", () => {
    for (const seed of SEEDS) {
      const { items, targets } = round(2, seed);
      expect(targets.map((sign) => sign.kind).sort()).toEqual(["same", "shells", "starfish"]);
      for (const tray of items.filter((t) => t.kind !== "same")) {
        const [starfish, shells] = counts(tray);
        expect(Math.abs(starfish - shells), `seed ${seed}`).toBeGreaterThanOrEqual(2);
        expect(Math.abs(starfish - shells), `seed ${seed}`).toBeLessThanOrEqual(3);
      }
    }
  });

  it("ends with heaps only one apart, of three things or more, so they have to be counted", () => {
    const seen = new Set<string>();
    for (const seed of SEEDS) {
      const { items } = round(3, seed);
      for (const tray of items) {
        const [starfish, shells] = counts(tray);
        expect(Math.min(starfish, shells), `seed ${seed}`).toBeGreaterThanOrEqual(3);
        if (tray.kind !== "same") expect(Math.abs(starfish - shells), `seed ${seed}`).toBe(1);
        seen.add(tray.id);
      }
    }
    // Over a few games a child meets every tray there is: three with more starfish, three with more shells, four with just as many.
    expect(seen.size).toBe(10);
    expect([...seen].some((id) => id === `tray-${MOST_ON_TRAY}-${MOST_ON_TRAY - 1}`)).toBe(true);
  });

  it("lays the trays in a mixed-up order", () => {
    const orders = new Set(Array.from({ length: 10 }, (_, seed) => round(3, seed + 1).items.map((t) => t.kind).join()));
    expect(orders.size).toBeGreaterThan(4);
  });
});

describe("game definitions", () => {
  it("has three rounds, a host and spoken instructions for every game", () => {
    expect(MINIGAMES.colors.host).toBe("olive");
    expect(MINIGAMES.shapes.host).toBe("bruno");
    expect(MINIGAMES.counting.host).toBe("finn");
    expect(MINIGAMES.sizes.host).toBe("wally");
    expect(MINIGAMES.patterns.host).toBe("coral");
    expect(MINIGAMES.adding.host).toBe("mango");
    expect(MINIGAMES.letters.host).toBe("sadie");
    expect(MINIGAMES.sequence.host).toBe("rosie");
    expect(MINIGAMES.halves.host).toBe("stella");
    expect(MINIGAMES.shadows.host).toBe("rory");
    expect(MINIGAMES.subtracting.host).toBe("benny");
    expect(MINIGAMES.mixing.host).toBe("annie");
    expect(MINIGAMES.heights.host).toBe("gigi");
    expect(MINIGAMES.fives.host).toBe("hugo");
    expect(MINIGAMES.tracks.host).toBe("zara");
    expect(MINIGAMES.solids.host).toBe("mika");
    expect(MINIGAMES.opposites.host).toBe("cleo");
    expect(MINIGAMES.weather.host).toBe("toby");
    expect(MINIGAMES.growing.host).toBe("fern");
    expect(MINIGAMES.clocks.host).toBe("sasha");
    expect(MINIGAMES.phases.host).toBe("luna");
    expect(MINIGAMES.arrows.host).toBe("cosmo");
    expect(MINIGAMES.teens.host).toBe("nova");
    expect(MINIGAMES.lowercase.host).toBe("dusty");
    expect(MINIGAMES.floating.host).toBe("otis");
    expect(MINIGAMES.twos.host).toBe("opal");
    expect(MINIGAMES.ordinals.host).toBe("della");
    expect(MINIGAMES.comparing.host).toBe("polly");
    expect(MINIGAMES.racing.host).toBe("yuki");
    expect(MINIGAMES.flying.host).toBe("skye");
    expect(MINIGAMES.climbing.host).toBe("gus");
    expect(MINIGAMES.herding.host).toBe("lola");
    expect(MINIGAMES.laps.host).toBe("zola");
    expect(MINIGAMES.gates.host).toBe("ozzie");
    expect(MINIGAMES.jumps.host).toBe("roxy");
    expect(MINIGAMES.parcels.host).toBe("humphrey");
    expect(MINIGAMES.parking.host).toBe("daisy");
    expect(MINIGAMES.skittles.host).toBe("arlo");
    expect(MINIGAMES.galloping.host).toBe("leo");
    expect(MINIGAMES.reading.host).toBe("tabitha");
    expect(MINIGAMES.spelling.host).toBe("cordelia");
    expect(MINIGAMES.rhyming.host).toBe("percy");
    expect(MINIGAMES.telling.host).toBe("walter");
    expect(MINIGAMES.shelving.host).toBe("pandora");
    expect(Object.keys(MINIGAMES)).toHaveLength(86);
    for (const game of Object.values(MINIGAMES)) {
      expect(game.rounds).toBe(3);
      expect(game.instruction.length).toBeGreaterThan(10);
    }
  });

  it("hosts each town game by its own friend, with its title and its card's words", () => {
    expect(BUILDING_GAMES.map((id) => MINIGAMES[id].host)).toEqual(["digby", "nell", "hazel", "mabel", "sprout", "wilf"]);
    expect(BUILDING_GAMES.map((id) => MINIGAMES[id].title)).toEqual(["Digger Dig", "Crane Stack", "Bridge Builder", "Weighbridge", "Ramp Roll", "Pipe Tunnels"]);
    expect(BUILDING_GAMES.map((id) => MINIGAMES[id].instruction)).toEqual([
      "Scoop sand with the digger and fill the truck. Count the scoops!",
      "Swing the crane and lower the hook. Build what is in the picture!",
      "Drive to the ditch. Which plank fits across?",
      "Add bricks until the scale is level. Just the same!",
      "Set the ramp, then let the barrel go. Roll it into the cart!",
      "Tap the pipes to turn them. Bring the water to the fountain!",
    ]);
    const friends = getWorld("town").npcs.map((npc) => npc.id);
    for (const id of BUILDING_GAMES) {
      expect(MINIGAMES[id].id).toBe(id);
      expect(friends, id).toContain(MINIGAMES[id].host);
      expect(minigameOfHost(MINIGAMES[id].host), id).toBe(id);
    }
  });

  it("hosts each airfield game by its own friend, with its title and its card's words", () => {
    expect(AIRFIELD_GAMES.map((id) => MINIGAMES[id].host)).toEqual(["amelia", "marco", "stefan", "quinn", "yasmin", "rufus"]);
    expect(AIRFIELD_GAMES.map((id) => MINIGAMES[id].title)).toEqual(["Ring Race", "Sky Drawing", "World Post", "Photo Flight", "High and Low", "Level Load"]);
    expect(AIRFIELD_GAMES.map((id) => MINIGAMES[id].instruction)).toEqual([
      "Fly through the rings, round and round. Down is quick, and up is slow!",
      "Fly from puff to puff in order, and draw a picture in the sky!",
      "Fly over the World Garden. Let each parcel down on the right continent!",
      "Look at the photo. Find the same thing down below, and take its picture!",
      "Each plane flies as high as its number. Call down the one I ask for!",
      "Load the crates so that the big plane stands level. Near in, or far out?",
    ]);
    const friends = getWorld("airfield").npcs.map((npc) => npc.id);
    for (const id of AIRFIELD_GAMES) {
      expect(MINIGAMES[id].id).toBe(id);
      expect(friends, id).toContain(MINIGAMES[id].host);
      expect(minigameOfHost(MINIGAMES[id].host), id).toBe(id);
    }
  });

  it("gives every game a title and a kind of learning of its own", () => {
    const games = Object.values(MINIGAMES);
    expect(new Set(games.map((game) => game.title)).size).toBe(games.length);
    expect(new Set(games.map((game) => game.skill)).size).toBe(games.length);
  });

  it("says what a child practises with every game, in words that can stand in a list", () => {
    const games = Object.values(MINIGAMES);
    for (const game of games) {
      expect(game.practice.length, game.id).toBeGreaterThan(10);
      expect(game.practice[0], game.id).toBe(game.practice[0].toLowerCase());
      expect(game.practice.endsWith("."), game.id).toBe(false);
    }
    expect(new Set(games.map((game) => game.practice)).size).toBe(games.length);
  });

  it("words Parcel Post's card for all three rounds alike, naming no point of the compass, since each round asks for different ones", () => {
    expect(MINIGAMES.parcels.instruction).not.toMatch(/north|east|south|west/i);
  });

  it("keeps the instructions short enough to read aloud in one breath", () => {
    for (const game of Object.values(MINIGAMES)) expect(game.instruction.length, game.id).toBeLessThanOrEqual(80);
  });
});

describe("what is said to a child who is stuck", () => {
  /** Every piece of every round, dealt a dozen ways, with the place it belongs on. */
  const pieces = ALL_GAMES.flatMap((game) =>
    [1, 2, 3].flatMap((level) =>
      Array.from({ length: 12 }, (_, seed) => buildRound(game, level, createRng(seed * 31 + level))).flatMap((round) =>
        round.items.map((item) => {
          const target = round.targets.find((t) => t.kind === item.kind)!;
          return { game, detail: { itemKind: item.kind, targetKind: target.kind, itemShows: item.shows, targetShows: target.shows } };
        }),
      ),
    ),
  );

  it("says which piece to pick up first, and which place to look for, in a few words of each game's own", () => {
    expect(pickFirstLine("colors")).toBe("First pick up a berry!");
    expect(lookLine("colors")).toBe("Look for the basket with the ring!");
    for (const game of ALL_GAMES) {
      expect(pickFirstLine(game), game).toMatch(/^First pick up [a-z ]+!$/);
      expect(lookLine(game), game).toMatch(/^Look for the [a-z]+ with the ring!$/);
    }
  });

  it("names the piece in hand and its place in the end", () => {
    const show = (game: MatPuzzleId, itemKind: string, itemShows?: string[], targetShows?: string[]) => showLine(game, { itemKind, targetKind: itemKind, itemShows, targetShows });
    expect(show("colors", "blue")).toBe("The blue berry goes in the blue basket!");
    expect(show("counting", "1")).toBe("One berry goes on the number one!");
    expect(show("adding", "5", ["2", "3"])).toBe("Two and three make five. Put it on the five!");
    expect(show("sequence", "5", undefined, ["3", "4", SEQUENCE_GAP, "6"])).toBe("Three, four, five, six. Put the five there!");
    expect(show("subtracting", "0", ["2", "2"])).toBe("No leaves are left. Put it on the zero!");
    expect(show("opposites", "hot-cold", ["hot"])).toBe("The opposite of hot is cold!");
    expect(show("floating", "sinks", ["key"])).toBe("A key sinks. Put it on the sand!");
    expect(show("phases", "full")).toBe("The full moon goes in the row with the ring!");
    // Trees and shadows have no names: the ring says which.
    expect(show("heights", "3")).toBe("The tree with the ring is just as tall as this giraffe!");
    expect(show("shadows", "stegosaurus")).toMatch(/^The shadow with the ring has .+!$/);
  });

  it("has whole, kind and short words for every piece of every round", () => {
    for (const { game, detail } of pieces) {
      const line = showLine(game, detail);
      expect(line, game).toMatch(/^[A-Z].*[.!]$/);
      expect(line, game).not.toMatch(/undefined|null|NaN|wrong|no,|\bnot\b| {2}/i);
      // The help on a mat is a ring and an arrow: nothing there glows.
      expect(line, game).not.toMatch(/glow|\blit\b|lights? up/i);
      // Two lines of big letters on a small phone, as for every other line here.
      expect(line.length, line).toBeLessThanOrEqual(60);
    }
  });
});

describe("the cheer for a piece in its place", () => {
  it("is never the one that was said for the piece before", () => {
    const detail = { itemKind: "3", targetKind: "3" };
    const cheerOf = (line: string) => CHEERS.find((cheer) => line.startsWith(cheer));
    for (const game of ["colors", "ordinals"] as const) {
      const rng = createRng(4);
      let last = "";
      const heard = new Set<string | undefined>();
      for (let i = 0; i < 60; i++) {
        const line = feedbackLine(game, "correct", { ...detail, lastPraise: last }, rng);
        expect(cheerOf(line), line).toBeDefined();
        if (last) expect(cheerOf(line), line).not.toBe(cheerOf(last));
        heard.add(cheerOf(line));
        last = line;
      }
      expect(heard.size, game).toBeGreaterThanOrEqual(3);
    }
  });

  it("leaves the words of the round's end to the round's end", () => {
    expect(CHEERS).not.toContain("Great job!");
    expect(CHEERS).not.toContain("You did it!");
  });
});

describe("feedbackLine", () => {
  it("names the colour of the basket after a wrong try, so the child learns it", () => {
    const line = feedbackLine("colors", "wrong", { itemKind: "red", targetKind: "blue" });
    expect(line.toLowerCase()).toContain("blue");
    expect(line.toLowerCase()).toContain("try");
  });

  it("names the shape after a wrong try in the shape game", () => {
    const line = feedbackLine("shapes", "wrong", { itemKind: "circle", targetKind: "square" });
    expect(line.toLowerCase()).toContain("square");
  });

  it("celebrates a correct answer by naming what was matched", () => {
    expect(feedbackLine("colors", "correct", { itemKind: "yellow", targetKind: "yellow" }).toLowerCase()).toContain(
      "yellow",
    );
    expect(feedbackLine("shapes", "correct", { itemKind: "star", targetKind: "star" }).toLowerCase()).toContain("star");
  });

  it("says the number on the tile as a word after a wrong try, and asks to count again", () => {
    const line = feedbackLine("counting", "wrong", { itemKind: "3", targetKind: "4" }).toLowerCase();
    expect(line).toContain("four");
    expect(line).toContain("count");
    expect(line).toContain("try");
  });

  it("counts aloud up to the number after a correct answer", () => {
    expect(feedbackLine("counting", "correct", { itemKind: "3", targetKind: "3" })).toContain("One, two, three");
    const one = feedbackLine("counting", "correct", { itemKind: "1", targetKind: "1" });
    expect(one).toContain("One berry");
    expect(one).not.toContain("berries");
  });

  it("names the size of the bucket after a wrong try in the size game", () => {
    const line = feedbackLine("sizes", "wrong", { itemKind: "small", targetKind: "big" }).toLowerCase();
    expect(line).toContain("big");
    expect(line).toContain("try");
  });

  it("names the size after a correct answer in the size game", () => {
    expect(feedbackLine("sizes", "correct", { itemKind: "medium", targetKind: "medium" }).toLowerCase()).toContain("medium");
  });

  const takingTurns = ["fan", "snail", "fan", "snail", "fan"];

  it("says the whole row aloud by its colours once the right shell is added", () => {
    const line = feedbackLine("patterns", "correct", { itemKind: "snail", targetKind: "snail", targetShows: takingTurns });
    expect(line).toContain("Pink, blue, pink, blue, pink, blue!");
  });

  it("says a row as far as it goes after a wrong try, and leaves the next shell for the child to find", () => {
    const line = feedbackLine("patterns", "wrong", { itemKind: "cone", targetKind: "snail", targetShows: takingTurns });
    expect(line).toContain("Pink, blue, pink, blue, pink…");
    expect(line.match(/pink|blue|orange|purple/gi)).toHaveLength(5);
    expect(line.toLowerCase()).toContain("try");
  });

  it("keeps every line short enough for two lines of big letters on a phone", () => {
    // Measured in the game: 60 letters fill two lines of the bubble on a small phone held upright.
    const longest = (game: MatPuzzleId): number => {
      let most = 0;
      for (let level = 1; level <= 3; level++) {
        for (let seed = 1; seed <= 12; seed++) {
          const round = buildRound(game, level, createRng(seed * 31 + level));
          for (const item of round.items) {
            for (const target of round.targets) {
              const result = item.kind === target.kind ? "correct" : "wrong";
              const detail = { itemKind: item.kind, targetKind: target.kind, itemShows: item.shows, targetShows: target.shows };
              // Try every cheer the game knows.
              for (let pickAt = 0; pickAt < 1; pickAt += 0.1) {
                most = Math.max(most, feedbackLine(game, result, detail, () => pickAt).length);
              }
            }
          }
        }
      }
      return most;
    };
    for (const game of ALL_GAMES) expect(longest(game), game).toBeLessThanOrEqual(60);
  });

  it("says the little sum aloud after a correct answer", () => {
    const line = feedbackLine("adding", "correct", { itemKind: "3", targetKind: "3", itemShows: ["2", "1"] });
    expect(line).toContain("Two and one make three!");
    expect(feedbackLine("adding", "correct", { itemKind: "6", targetKind: "6", itemShows: ["3", "3"] })).toContain(
      "Three and three make six!",
    );
  });

  it("names the number on the tile after a wrong try, without giving the answer away", () => {
    const line = feedbackLine("adding", "wrong", { itemKind: "3", targetKind: "4", itemShows: ["2", "1"] }).toLowerCase();
    expect(line).toContain("four");
    expect(line).toContain("count");
    expect(line).toContain("try");
    expect(line).not.toContain("three");
  });

  it("says the letter and what it is for after a correct answer in the letter game", () => {
    const detail = { itemKind: "A", targetKind: "A", itemShows: ["apple"] };
    expect(feedbackLine("letters", "correct", detail)).toContain("A is for apple!");
    expect(feedbackLine("letters", "correct", { itemKind: "U", targetKind: "U", itemShows: ["umbrella"] })).toContain(
      "U is for umbrella!",
    );
  });

  it("names the letter on the card after a wrong try, without giving the answer away", () => {
    const line = feedbackLine("letters", "wrong", { itemKind: "A", targetKind: "B", itemShows: ["apple"] });
    expect(line).toContain("the letter B");
    expect(line.toLowerCase()).toContain("try");
    expect(line).not.toMatch(/\bA\b/);
  });

  it("counts along the whole row once the missing number is in", () => {
    const up = { itemKind: "5", targetKind: "5", targetShows: ["3", "4", SEQUENCE_GAP, "6"] };
    expect(feedbackLine("sequence", "correct", up)).toContain("Three, four, five, six!");
    const down = { itemKind: "10", targetKind: "10", targetShows: [SEQUENCE_GAP, "9", "8", "7"] };
    expect(feedbackLine("sequence", "correct", down)).toContain("Ten, nine, eight, seven!");
  });

  it("counts along the row after a wrong try, and leaves the missing number for the child to find", () => {
    const detail = { itemKind: "7", targetKind: "5", targetShows: ["3", "4", SEQUENCE_GAP, "6"] };
    const line = feedbackLine("sequence", "wrong", detail);
    expect(line).toContain("Three, four, something, six…");
    expect(line.toLowerCase()).not.toContain("five");
    expect(line.toLowerCase()).toContain("try");
  });

  it("says what an eggshell looks like, and that two halves make one egg", () => {
    const line = feedbackLine("halves", "correct", { itemKind: "pink-spots", targetKind: "pink-spots" });
    expect(line).toContain("Pink with spots!");
    expect(line).toContain("Two halves make one egg!");
    expect(feedbackLine("halves", "correct", { itemKind: "yellow-zigzags", targetKind: "yellow-zigzags" })).toContain(
      "Yellow with zigzags!",
    );
  });

  it("describes the bottom half a top was put on after a wrong try, so the child can compare", () => {
    const line = feedbackLine("halves", "wrong", { itemKind: "pink-spots", targetKind: "blue-stripes" });
    expect(line).toContain("blue with stripes");
    expect(line.toLowerCase()).toContain("try");
    expect(line).not.toContain("pink");
    expect(line).not.toContain("spots");
  });

  it("says what gives each dinosaur's shadow away", () => {
    const said = (kind: string) => feedbackLine("shadows", "correct", { itemKind: kind, targetKind: kind });
    expect(said("brontosaurus")).toContain("A brontosaurus has a very long neck!");
    expect(said("stegosaurus")).toContain("A stegosaurus has plates on its back!");
    expect(said("trex")).toContain("A T-rex has a big head and tiny arms!");
    expect(said("triceratops")).toContain("A triceratops has three horns!");
    expect(said("ankylosaurus")).toContain("An ankylosaurus has a club on its tail!");
  });

  it("points at what the shadow shows after a wrong try, without naming either dinosaur", () => {
    const line = feedbackLine("shadows", "wrong", { itemKind: "trex", targetKind: "brontosaurus" });
    expect(line).toContain("That shadow has a very long neck.");
    expect(line.toLowerCase()).toContain("try");
    expect(line.toLowerCase()).not.toContain("rex");
    expect(line.toLowerCase()).not.toContain("saurus");
  });

  it("says the take-away aloud after a correct answer", () => {
    const line = feedbackLine("subtracting", "correct", { itemKind: "3", targetKind: "3", itemShows: ["5", "2"] });
    expect(line).toContain("Five take away two is three!");
    expect(feedbackLine("subtracting", "correct", { itemKind: "1", targetKind: "1", itemShows: ["2", "1"] })).toContain(
      "Two take away one is one!",
    );
  });

  it("says 'none left' when Benny ate every leaf", () => {
    const line = feedbackLine("subtracting", "correct", { itemKind: "0", targetKind: "0", itemShows: ["3", "3"] });
    expect(line).toContain("Three take away three is zero. None left!");
  });

  it("names the number on the tile after a wrong take-away, without giving the answer away", () => {
    const line = feedbackLine("subtracting", "wrong", { itemKind: "3", targetKind: "1", itemShows: ["5", "2"] }).toLowerCase();
    expect(line).toContain("the number one");
    expect(line).toContain("count");
    expect(line).toContain("try");
    expect(line).not.toContain("three");
    expect(feedbackLine("subtracting", "wrong", { itemKind: "3", targetKind: "0", itemShows: ["5", "2"] })).toContain("zero");
  });

  it("says which two paints make the new colour", () => {
    const said = (kind: string, shows: string[]) => feedbackLine("mixing", "correct", { itemKind: kind, targetKind: kind, itemShows: shows });
    expect(said("orange", ["red", "yellow"])).toContain("Red and yellow make orange!");
    expect(said("orange", ["yellow", "red"])).toContain("Yellow and red make orange!");
    expect(said("pink", ["red", "white"])).toContain("Red and white make pink!");
    // The pot's kind is "sky"; a child hears what the colour is called.
    expect(said("sky", ["white", "blue"])).toContain("White and blue make light blue!");
  });

  it("names the colour of the pot after a wrong try, without giving the answer away", () => {
    const line = feedbackLine("mixing", "wrong", { itemKind: "orange", targetKind: "green", itemShows: ["red", "yellow"] });
    expect(line).toContain("That pot is green.");
    expect(line.toLowerCase()).toContain("try");
    expect(line).not.toContain("orange");
    expect(feedbackLine("mixing", "wrong", { itemKind: "orange", targetKind: "sky", itemShows: ["red", "yellow"] })).toContain(
      "That pot is light blue.",
    );
  });

  it("says a giraffe is just as tall as its tree", () => {
    const line = feedbackLine("heights", "correct", { itemKind: "3", targetKind: "3" });
    expect(line).toContain("Just as tall as the tree!");
  });

  it("says whether the tree was too tall or too short after a wrong try, so the child knows which way to look", () => {
    const tooTall = feedbackLine("heights", "wrong", { itemKind: "2", targetKind: "4" });
    expect(tooTall).toContain("too tall");
    expect(tooTall).toContain("shorter");
    const tooShort = feedbackLine("heights", "wrong", { itemKind: "5", targetKind: "1" });
    expect(tooShort).toContain("too short");
    expect(tooShort).toContain("taller");
  });

  it("says the two numbers that make five once a tray is full", () => {
    const said = (need: string) =>
      feedbackLine("fives", "correct", { itemKind: need, targetKind: need, targetShows: [String(TRAY_HOLES - Number(need))] });
    expect(said("2")).toContain("Three and two make five!");
    expect(said("1")).toContain("Four and one make five!");
    expect(said("4")).toContain("One and four make five!");
    // An empty tray takes a whole plate of five.
    expect(said("5")).toContain("Five melons fill the whole tray!");
  });

  it("counts the empty holes of the tray after a wrong try, without giving the plate away", () => {
    const line = feedbackLine("fives", "wrong", { itemKind: "2", targetKind: "3", targetShows: ["2"] });
    expect(line).toContain("That tray has three empty holes.");
    expect(line.toLowerCase()).toContain("try");
    expect(line.toLowerCase()).not.toContain("two");
    expect(feedbackLine("fives", "wrong", { itemKind: "2", targetKind: "1", targetShows: ["4"] })).toContain(
      "That tray has one empty hole.",
    );
  });

  it("says what gives each animal's tracks away", () => {
    const said = (kind: string) => feedbackLine("tracks", "correct", { itemKind: kind, targetKind: kind });
    expect(said("elephant")).toContain("An elephant has big round feet!");
    expect(said("duck")).toContain("A duck has webbed feet!");
    expect(said("zebra")).toContain("A zebra has one round hoof on each foot!");
    expect(said("hippo")).toContain("A hippo has four toes on each foot!");
    expect(said("giraffe")).toContain("A giraffe has hooves split in two!");
  });

  it("describes the tracks after a wrong try, without naming either animal", () => {
    const line = feedbackLine("tracks", "wrong", { itemKind: "elephant", targetKind: "hippo" });
    expect(line).toContain("These prints have four toes.");
    expect(line.toLowerCase()).toContain("try");
    for (const animal of TRACK_ANIMALS) expect(line.toLowerCase()).not.toContain(animal);
    expect(feedbackLine("tracks", "wrong", { itemKind: "zebra", targetKind: "giraffe" })).toContain(
      "These hoof prints are split in two.",
    );
  });

  it("names the thing and its shape once a block is by it", () => {
    const said = (kind: string) => feedbackLine("solids", "correct", { itemKind: kind, targetKind: kind });
    expect(said("sphere")).toContain("A ball is shaped like a sphere!");
    expect(said("cube")).toContain("A present is shaped like a cube!");
    expect(said("cone")).toContain("A party hat is shaped like a cone!");
    expect(said("cylinder")).toContain("A drum is shaped like a cylinder!");
    expect(said("pyramid")).toContain("A tent is shaped like a pyramid!");
  });

  it("names the thing and its shape after a wrong try, so the child hears the word for it", () => {
    const line = feedbackLine("solids", "wrong", { itemKind: "cube", targetKind: "cylinder" });
    expect(line).toContain("That drum is a cylinder.");
    expect(line.toLowerCase()).toContain("try");
    expect(line.toLowerCase()).not.toContain("cube");
  });

  it("says which two opposites the child paired", () => {
    const said = (kind: string, card: string, picture: string) =>
      feedbackLine("opposites", "correct", { itemKind: kind, targetKind: kind, itemShows: [picture], targetShows: [card] });
    expect(said("day-night", "day", "night")).toContain("Day and night are opposites!");
    expect(said("day-night", "night", "day")).toContain("Day and night are opposites!");
    expect(said("open-shut", "shut", "open")).toContain("Open and shut are opposites!");
    expect(said("full-empty", "full", "empty")).toContain("Full and empty are opposites!");
  });

  it("says what the card shows after a wrong try in the opposites game", () => {
    const line = feedbackLine("opposites", "wrong", {
      itemKind: "hot-cold",
      targetKind: "happy-sad",
      itemShows: ["cold"],
      targetShows: ["sad"],
    });
    expect(line).toContain("That card shows a sad face.");
    expect(line.toLowerCase()).toContain("try");
    expect(line.toLowerCase()).not.toContain("hot");
    const lines = (["happy", "sad", "full", "empty", "open", "shut", "day", "night", "hot", "cold", "fast", "slow"] as const).map((side) =>
      feedbackLine("opposites", "wrong", { itemKind: "x", targetKind: "y", targetShows: [side] }),
    );
    expect(lines).toContain("That card shows an empty glass. Try another one!");
    expect(lines).toContain("That card shows a shut door. Try another one!");
    expect(lines).toContain("That card shows the night. Try another one!");
    expect(lines).toContain("That card shows a cold snowman. Try another one!");
    expect(lines).toContain("That card shows a slow snail. Try another one!");
    expect(new Set(lines).size).toBe(lines.length);
  });

  it("says what each thing is for once it is by its weather", () => {
    const said = (thing: string, weather: string) =>
      feedbackLine("weather", "correct", { itemKind: weather, targetKind: weather, itemShows: [thing] });
    expect(said("rain-boots", "rainy")).toContain("Rain boots for a rainy day!");
    expect(said("kite", "windy")).toContain("A kite for a windy day!");
    expect(said("umbrella", "rainy")).toContain("An umbrella for a rainy day!");
    expect(said("sun-hat", "sunny")).toContain("A sun hat for a sunny day!");
    expect(said("mittens", "snowy")).toContain("Mittens for a snowy day!");
  });

  it("names the weather after a wrong try, without giving the answer away", () => {
    const line = feedbackLine("weather", "wrong", { itemKind: "sunny", targetKind: "snowy", itemShows: ["sunglasses"] });
    expect(line).toContain("That is a snowy day.");
    expect(line.toLowerCase()).toContain("try");
    expect(line.toLowerCase()).not.toContain("sunny");
  });

  it("says the whole life cycle aloud once the missing picture is in", () => {
    const line = feedbackLine("growing", "correct", {
      itemKind: "chrysalis",
      targetKind: "chrysalis",
      targetShows: ["egg", "caterpillar", SEQUENCE_GAP, "butterfly"],
    });
    expect(line).toContain("Egg, caterpillar, chrysalis, butterfly!");
    expect(
      feedbackLine("growing", "correct", { itemKind: "seed", targetKind: "seed", targetShows: [SEQUENCE_GAP, "sprout", "bud", "flower"] }),
    ).toContain("Seed, sprout, bud, flower!");
  });

  it("says a row of the life cycle after a wrong try, and leaves the missing picture for the child to find", () => {
    const line = feedbackLine("growing", "wrong", {
      itemKind: "tadpole",
      targetKind: "bud",
      targetShows: ["seed", "sprout", SEQUENCE_GAP, "flower"],
    });
    expect(line).toContain("Seed, sprout, something, flower…");
    expect(line.toLowerCase()).toContain("try");
    expect(line).not.toContain("bud");
    expect(line).not.toContain("tadpole");
  });

  it("says where the short hand points, and the time, once a number is by its clock", () => {
    const said = (hour: string) => feedbackLine("clocks", "correct", { itemKind: hour, targetKind: hour });
    expect(said("3")).toContain("The short hand is on three. Three o'clock!");
    expect(said("12")).toContain("The short hand is on twelve. Twelve o'clock!");
    expect(said("11")).toContain("The short hand is on eleven. Eleven o'clock!");
  });

  it("says the time a clock shows after a wrong try, without giving the answer away", () => {
    const line = feedbackLine("clocks", "wrong", { itemKind: "4", targetKind: "11" });
    expect(line).toContain("That clock says eleven o'clock.");
    expect(line.toLowerCase()).toContain("try");
    expect(line.toLowerCase()).not.toContain("four");
  });

  it("names the moon that was missing, and says which way the moon is going along its row", () => {
    const said = (moon: string, shows: string[]) =>
      feedbackLine("phases", "correct", { itemKind: moon, targetKind: moon, targetShows: shows });
    expect(said("first-quarter", ["new", "waxing-crescent", SEQUENCE_GAP, "waxing-gibbous"])).toContain(
      "A half moon! The moon is growing!",
    );
    expect(said("waning-crescent", ["full", "waning-gibbous", "last-quarter", SEQUENCE_GAP])).toContain(
      "A crescent moon! The moon is shrinking!",
    );
    expect(said("full", ["first-quarter", "waxing-gibbous", SEQUENCE_GAP, "waning-gibbous"])).toContain(
      "A full moon! It grows, then it shrinks!",
    );
    expect(said("waxing-crescent", ["last-quarter", "waning-crescent", "new", SEQUENCE_GAP])).toContain(
      "A crescent moon! It shrinks, then it grows!",
    );
    // A row it cannot read still gets its moon named.
    expect(feedbackLine("phases", "correct", { itemKind: "full", targetKind: "full" })).toMatch(/A full moon!$/);
  });

  it("says which way the moon is going along a row after a wrong try, and leaves the missing shape to the child", () => {
    const said = (missing: string, shows: string[]) =>
      feedbackLine("phases", "wrong", { itemKind: "new", targetKind: missing, targetShows: shows });
    const growing = said("first-quarter", ["new", "waxing-crescent", SEQUENCE_GAP, "waxing-gibbous"]);
    expect(growing).toBe("Here the moon is growing. Try another one!");
    expect(growing.toLowerCase()).not.toContain("half");
    expect(said("last-quarter", ["full", "waning-gibbous", SEQUENCE_GAP, "waning-crescent"])).toBe(
      "Here the moon is shrinking. Try another one!",
    );
    expect(said("waning-gibbous", ["waxing-gibbous", "full", SEQUENCE_GAP, "last-quarter"])).toBe(
      "Here the moon gets full and then shrinks. Try another one!",
    );
    expect(said("waxing-crescent", ["waning-crescent", "new", SEQUENCE_GAP, "first-quarter"])).toBe(
      "Here the moon goes dark and then grows. Try another one!",
    );
    expect(feedbackLine("phases", "wrong", { itemKind: "new", targetKind: "full" })).toBe("Look at that row again. Try another one!");
  });

  it("says which way the buggy drives once an arrow is on its card", () => {
    const said = (way: string) => feedbackLine("arrows", "correct", { itemKind: way, targetKind: way });
    expect(said("left")).toContain("The buggy drives left to its flag!");
    expect(said("up")).toContain("The buggy drives up to its flag!");
    expect(said("down-right")).toContain("The buggy drives down and right to its flag!");
    expect(said("up-left")).toContain("The buggy drives up and left to its flag!");
  });

  it("says where the flag is after a wrong try, so the child hears the word for it", () => {
    const said = (way: string) => feedbackLine("arrows", "wrong", { itemKind: "left", targetKind: way });
    expect(said("right")).toBe("That flag is to the right of the buggy. Try another one!");
    expect(said("up")).toBe("That flag is above the buggy. Try another one!");
    expect(said("down")).toBe("That flag is below the buggy. Try another one!");
    expect(said("up-right")).toBe("That flag is above the buggy, on the right. Try another one!");
    expect(said("down-left")).toBe("That flag is below the buggy, on the left. Try another one!");
    const lines = ARROW_WAYS.map((way) => feedbackLine("arrows", "wrong", { itemKind: "x", targetKind: way }));
    expect(new Set(lines).size).toBe(lines.length);
  });

  it("says ten and how many more make each number once a card of stars is on it", () => {
    const said = (number: string) =>
      feedbackLine("teens", "correct", { itemKind: number, targetKind: number, itemShows: ["10", String(Number(number) - 10)] });
    expect(said("13")).toContain("Ten and three make thirteen!");
    expect(said("11")).toContain("Ten and one make eleven!");
    expect(said("18")).toContain("Ten and eight make eighteen!");
    expect(said("20")).toContain("Ten and ten make twenty!");
    expect(feedbackLine("teens", "correct", { itemKind: "15", targetKind: "15" })).toContain("That makes fifteen!");
  });

  it("names the number after a wrong try in the stars game, and says how to count it", () => {
    const line = feedbackLine("teens", "wrong", { itemKind: "12", targetKind: "17", itemShows: ["10", "2"] });
    expect(line).toBe("That number is seventeen. Count on from ten and try again!");
    expect(line.toLowerCase()).not.toContain("twelve");
    expect(feedbackLine("teens", "wrong", { itemKind: "12", targetKind: "20" })).toContain("That number is twenty.");
  });

  it("names the big and the small letter once they are together", () => {
    const said = (capital: string, small: string) =>
      feedbackLine("lowercase", "correct", { itemKind: capital, targetKind: capital, itemShows: [small] });
    expect(said("B", "b")).toContain("Big B and small b!");
    expect(said("G", "g")).toContain("Big G and small g!");
    expect(feedbackLine("lowercase", "correct", { itemKind: "R", targetKind: "R" })).toContain("Big R and small r!");
  });

  it("names the big letter on a card after a wrong try, without giving the answer away", () => {
    const line = feedbackLine("lowercase", "wrong", { itemKind: "B", targetKind: "D", itemShows: ["b"] });
    expect(line).toBe("That is a big D. Try another one!");
    expect(line).not.toContain("B");
  });

  it("says whether a thing floats or sinks once it is in its place, and which way it goes", () => {
    const said = (thing: string, kind: string) => feedbackLine("floating", "correct", { itemKind: kind, targetKind: kind, itemShows: [thing] });
    expect(said("ball", "floats")).toContain("A beach ball floats. Up it goes!");
    expect(said("duck", "floats")).toContain("A rubber duck floats. Up it goes!");
    expect(said("anchor", "sinks")).toContain("An anchor sinks. Down it goes!");
    expect(said("coin", "sinks")).toContain("A coin sinks. Down it goes!");
    expect(feedbackLine("floating", "correct", { itemKind: "sinks", targetKind: "sinks" })).toContain("It sinks. Down it goes!");
  });

  it("says what the place is for after a wrong try in the floating game, without naming the thing", () => {
    const top = feedbackLine("floating", "wrong", { itemKind: "sinks", targetKind: "floats", itemShows: ["rock"] });
    expect(top).toBe("That is where things float. Try the other one!");
    const bottom = feedbackLine("floating", "wrong", { itemKind: "floats", targetKind: "sinks", itemShows: ["leaf"] });
    expect(bottom).toBe("That is where things sink. Try the other one!");
    expect(top).not.toContain("rock");
    expect(bottom).not.toContain("leaf");
  });

  it("counts in twos up to the number, and says how many pairs make it", () => {
    const said = (number: string) =>
      feedbackLine("twos", "correct", { itemKind: number, targetKind: number, itemShows: [String(Number(number) / 2)] });
    expect(said("6")).toContain("Two, four, six! Three pairs make six!");
    expect(said("10")).toContain("Two, four, six, eight, ten! Five pairs make ten!");
    expect(said("4")).toContain("Two, four! Two pairs make four!");
    expect(said("2")).toContain("One pair makes two!");
    expect(said("2")).not.toContain("pairs");
  });

  it("names the number after a wrong try in the pairs game, and says how to count it", () => {
    const line = feedbackLine("twos", "wrong", { itemKind: "4", targetKind: "8", itemShows: ["2"] });
    expect(line).toBe("That is the number eight. Count in twos and try again!");
    expect(line.toLowerCase()).not.toContain("four");
  });

  it("counts the places from the flag, and names the place the orange fish is in", () => {
    const said = (place: string) => feedbackLine("ordinals", "correct", { itemKind: place, targetKind: place, targetShows: ["5"] });
    expect(said("3")).toContain("First, second, third! Third place!");
    // The longest line of the game: it always starts with a short cheer, so it fits the bubble.
    expect(said("5")).toMatch(/^(Yes|Lovely|Hooray)! First, second, third, fourth, fifth! Fifth place!$/);
    expect(said("2")).toContain("First, second! Second place!");
    expect(said("1")).toContain("The orange fish is first. It leads the race!");
  });

  it("says where the orange fish is on a card after a wrong try, so the child hears the word for it", () => {
    const line = feedbackLine("ordinals", "wrong", { itemKind: "2", targetKind: "4", targetShows: ["5"] });
    expect(line).toBe("On that card, the orange fish is fourth. Try another one!");
    expect(line).not.toContain("second");
    expect(feedbackLine("ordinals", "wrong", { itemKind: "2", targetKind: "9" })).toBe("Count from the flag again. Try another one!");
  });

  it("says which number is more once a tray is by its sign, or that there are just as many", () => {
    const said = (starfish: number, shells: number) => {
      const kind = starfish > shells ? "starfish" : shells > starfish ? "shells" : "same";
      return feedbackLine("comparing", "correct", { itemKind: kind, targetKind: kind, itemShows: [String(starfish), String(shells)] });
    };
    expect(said(5, 2)).toContain("Five is more than two. More starfish!");
    expect(said(1, 4)).toContain("Four is more than one. More shells!");
    expect(said(4, 4)).toContain("Four and four. Just as many!");
    expect(feedbackLine("comparing", "correct", { itemKind: "shells", targetKind: "shells" })).toContain("More shells!");
    expect(feedbackLine("comparing", "correct", { itemKind: "same", targetKind: "same" })).toContain("Just as many!");
  });

  it("says what a sign is for after a wrong try in the trays game, and to count both heaps", () => {
    const said = (sign: string) => feedbackLine("comparing", "wrong", { itemKind: "x", targetKind: sign, itemShows: ["3", "4"] });
    expect(said("starfish")).toBe("That sign is for more starfish. Count both and try again!");
    expect(said("shells")).toBe("That sign is for more shells. Count both and try again!");
    expect(said("same")).toBe("That sign is for just as many. Count both and try again!");
  });

  it("never scolds: wrong-answer lines contain no negative words", () => {
    const tries: Record<MatPuzzleId, Parameters<typeof feedbackLine>[2]> = {
      colors: { itemKind: "red", targetKind: "blue" },
      shapes: { itemKind: "circle", targetKind: "square" },
      counting: { itemKind: "2", targetKind: "5" },
      sizes: { itemKind: "small", targetKind: "big" },
      patterns: { itemKind: "cone", targetKind: "snail", targetShows: takingTurns },
      adding: { itemKind: "3", targetKind: "5", itemShows: ["1", "2"] },
      letters: { itemKind: "K", targetKind: "M", itemShows: ["kite"] },
      sequence: { itemKind: "4", targetKind: "8", targetShows: ["7", SEQUENCE_GAP, "9", "10"] },
      halves: { itemKind: "pink-spots", targetKind: "blue-zigzags" },
      shadows: { itemKind: "trex", targetKind: "ankylosaurus" },
      subtracting: { itemKind: "2", targetKind: "0", itemShows: ["4", "2"] },
      mixing: { itemKind: "purple", targetKind: "pink", itemShows: ["blue", "red"] },
      heights: { itemKind: "1", targetKind: "5" },
      fives: { itemKind: "1", targetKind: "3", targetShows: ["2"] },
      tracks: { itemKind: "duck", targetKind: "zebra" },
      solids: { itemKind: "cone", targetKind: "pyramid" },
      opposites: { itemKind: "fast-slow", targetKind: "open-shut", itemShows: ["slow"], targetShows: ["shut"] },
      weather: { itemKind: "rainy", targetKind: "windy", itemShows: ["umbrella"] },
      growing: { itemKind: "egg", targetKind: "froglet", targetShows: ["frogspawn", "tadpole", SEQUENCE_GAP, "frog"] },
      clocks: { itemKind: "6", targetKind: "7" },
      phases: { itemKind: "full", targetKind: "new", targetShows: ["last-quarter", "waning-crescent", SEQUENCE_GAP, "waxing-crescent"] },
      arrows: { itemKind: "up", targetKind: "down-left" },
      teens: { itemKind: "14", targetKind: "19", itemShows: ["10", "4"] },
      lowercase: { itemKind: "N", targetKind: "H", itemShows: ["n"] },
      floating: { itemKind: "sinks", targetKind: "floats", itemShows: ["key"] },
      twos: { itemKind: "6", targetKind: "10", itemShows: ["3"] },
      ordinals: { itemKind: "1", targetKind: "5", targetShows: ["5"] },
      comparing: { itemKind: "starfish", targetKind: "same", itemShows: ["5", "4"] },
    };
    for (const game of ALL_GAMES) {
      const line = feedbackLine(game, "wrong", tries[game]).toLowerCase();
      for (const harsh of ["wrong", "no!", "bad", "fail", "lose"]) expect(line, game).not.toContain(harsh);
    }
  });
});

describe("pickUpLine", () => {
  it("names the thing a child picks up in the letter game: the word is what the first letter belongs to", () => {
    expect(pickUpLine("letters", { kind: "K", shows: ["kite"] })).toBe("Kite");
    expect(pickUpLine("letters", { kind: "A", shows: ["apple"] })).toBe("Apple");
  });

  it("reads out the number on a pumpkin, for children who cannot read numerals yet", () => {
    expect(pickUpLine("sequence", { kind: "7" })).toBe("Seven");
    expect(pickUpLine("sequence", { kind: "10" })).toBe("Ten");
  });

  it("says the take-away a branch shows, and leaves the answer to the child", () => {
    expect(pickUpLine("subtracting", { kind: "3", shows: ["5", "2"] })).toBe("Five take away two…");
    expect(pickUpLine("subtracting", { kind: "0", shows: ["1", "1"] })).toBe("One take away one…");
    expect(pickUpLine("subtracting", { kind: "3" })).toBeNull();
  });

  it("names the two paints on a palette, and leaves what they make to the child", () => {
    expect(pickUpLine("mixing", { kind: "green", shows: ["blue", "yellow"] })).toBe("Blue and yellow…");
    expect(pickUpLine("mixing", { kind: "green", shows: ["blue", "yellow"] })).not.toContain("green");
    expect(pickUpLine("mixing", { kind: "green" })).toBeNull();
  });

  it("names the animal a child picks up, and leaves its tracks to the child", () => {
    expect(pickUpLine("tracks", { kind: "elephant" })).toBe("An elephant…");
    expect(pickUpLine("tracks", { kind: "zebra" })).toBe("A zebra…");
  });

  it("says the name of the shape a block has, so the word is heard while the block is in hand", () => {
    expect(pickUpLine("solids", { kind: "cylinder" })).toBe("A cylinder…");
    expect(pickUpLine("solids", { kind: "sphere" })).toBe("A sphere…");
  });

  it("names the picture a child picks up in the opposites game, and leaves its opposite to the child", () => {
    expect(pickUpLine("opposites", { kind: "day-night", shows: ["night"] })).toBe("The night…");
    expect(pickUpLine("opposites", { kind: "happy-sad", shows: ["sad"] })).toBe("A sad face…");
    expect(pickUpLine("opposites", { kind: "full-empty", shows: ["empty"] })).toBe("An empty glass…");
    expect(pickUpLine("opposites", { kind: "hot-cold", shows: ["hot"] })).toBe("A hot drink…");
    expect(pickUpLine("opposites", { kind: "fast-slow", shows: ["fast"] })).toBe("A fast bunny…");
    expect(pickUpLine("opposites", { kind: "day-night" })).toBeNull();
  });

  it("names the thing a child picks up in the weather game, and leaves its weather to the child", () => {
    expect(pickUpLine("weather", { kind: "rainy", shows: ["umbrella"] })).toBe("An umbrella…");
    expect(pickUpLine("weather", { kind: "sunny", shows: ["sunglasses"] })).toBe("Sunglasses…");
    expect(pickUpLine("weather", { kind: "snowy", shows: ["sled"] })).toBe("A sled…");
    expect(pickUpLine("weather", { kind: "windy", shows: ["pinwheel"] })).toBe("A pinwheel…");
    expect(pickUpLine("weather", { kind: "sunny" })).toBeNull();
  });

  it("names the stage of growing a child picks up", () => {
    expect(pickUpLine("growing", { kind: "tadpole" })).toBe("A tadpole…");
    expect(pickUpLine("growing", { kind: "frogspawn" })).toBe("Frogspawn…");
    expect(pickUpLine("growing", { kind: "egg" })).toBe("An egg…");
    expect(pickUpLine("growing", { kind: "chrysalis" })).toBe("A chrysalis…");
  });

  it("reads out the time on a number card, for children who cannot read numerals yet", () => {
    expect(pickUpLine("clocks", { kind: "3" })).toBe("Three o'clock…");
    expect(pickUpLine("clocks", { kind: "12" })).toBe("Twelve o'clock…");
    expect(pickUpLine("clocks", { kind: "11" })).toBe("Eleven o'clock…");
  });

  it("names the shape of the moon a child picks up", () => {
    expect(pickUpLine("phases", { kind: "waxing-crescent" })).toBe("A crescent moon…");
    expect(pickUpLine("phases", { kind: "waning-crescent" })).toBe("A crescent moon…");
    expect(pickUpLine("phases", { kind: "last-quarter" })).toBe("A half moon…");
    expect(pickUpLine("phases", { kind: "waxing-gibbous" })).toBe("A nearly full moon…");
    expect(pickUpLine("phases", { kind: "full" })).toBe("A full moon…");
    expect(pickUpLine("phases", { kind: "new" })).toBe("A new moon…");
    expect(pickUpLine("phases", { kind: "blue" })).toBeNull();
  });

  it("says which way an arrow points, so the word is heard while the arrow is in hand", () => {
    expect(pickUpLine("arrows", { kind: "left" })).toBe("This arrow points left…");
    expect(pickUpLine("arrows", { kind: "up" })).toBe("This arrow points up…");
    expect(pickUpLine("arrows", { kind: "down-right" })).toBe("This arrow points down and right…");
    expect(pickUpLine("arrows", { kind: "round" })).toBeNull();
  });

  it("says ten and how many more a card of stars shows, and leaves the number to the child", () => {
    expect(pickUpLine("teens", { kind: "13", shows: ["10", "3"] })).toBe("Ten and three…");
    expect(pickUpLine("teens", { kind: "20", shows: ["10", "10"] })).toBe("Ten and ten…");
    expect(pickUpLine("teens", { kind: "13", shows: ["10", "3"] })).not.toContain("thirteen");
    expect(pickUpLine("teens", { kind: "13" })).toBeNull();
  });

  it("names the thing a child picks up in the floating game, and leaves where it ends up to the child", () => {
    expect(pickUpLine("floating", { kind: "floats", shows: ["ball"] })).toBe("A beach ball…");
    expect(pickUpLine("floating", { kind: "floats", shows: ["boat"] })).toBe("A toy boat…");
    expect(pickUpLine("floating", { kind: "sinks", shows: ["anchor"] })).toBe("An anchor…");
    expect(pickUpLine("floating", { kind: "sinks", shows: ["key"] })).toBe("A key…");
    for (const thing of Object.keys(FLOAT_THINGS)) {
      const line = pickUpLine("floating", { kind: FLOAT_THINGS[thing as keyof typeof FLOAT_THINGS], shows: [thing] })!;
      expect(line.toLowerCase(), thing).not.toMatch(/float|sink/);
    }
    expect(pickUpLine("floating", { kind: "floats" })).toBeNull();
  });

  it("says how many pairs of pearls a tray holds, and leaves the number to the child", () => {
    expect(pickUpLine("twos", { kind: "6", shows: ["3"] })).toBe("Three pairs…");
    expect(pickUpLine("twos", { kind: "10", shows: ["5"] })).toBe("Five pairs…");
    expect(pickUpLine("twos", { kind: "2", shows: ["1"] })).toBe("One pair…");
    expect(pickUpLine("twos", { kind: "6", shows: ["3"] })).not.toContain("six");
    expect(pickUpLine("twos", { kind: "6" })).toBeNull();
  });

  it("reads out the place on a rosette, for children who cannot read 1st, 2nd and 3rd yet", () => {
    expect(pickUpLine("ordinals", { kind: "1" })).toBe("First place…");
    expect(pickUpLine("ordinals", { kind: "3" })).toBe("Third place…");
    expect(pickUpLine("ordinals", { kind: "5" })).toBe("Fifth place…");
    expect(pickUpLine("ordinals", { kind: "9" })).toBeNull();
  });

  it("says how many starfish and shells a tray holds, and leaves which is more to the child", () => {
    expect(pickUpLine("comparing", { kind: "shells", shows: ["3", "5"] })).toBe("Three starfish and five shells…");
    expect(pickUpLine("comparing", { kind: "starfish", shows: ["4", "1"] })).toBe("Four starfish and one shell…");
    expect(pickUpLine("comparing", { kind: "same", shows: ["2", "2"] })).toBe("Two starfish and two shells…");
    expect(pickUpLine("comparing", { kind: "shells", shows: ["3", "5"] })!.toLowerCase()).not.toContain("more");
    expect(pickUpLine("comparing", { kind: "shells" })).toBeNull();
  });

  it("says nothing where naming the piece would give the answer away", () => {
    expect(pickUpLine("heights", { kind: "3" })).toBeNull();
    expect(pickUpLine("fives", { kind: "2" })).toBeNull();
    expect(pickUpLine("halves", { kind: "pink-spots" })).toBeNull();
    expect(pickUpLine("shadows", { kind: "trex" })).toBeNull();
    expect(pickUpLine("colors", { kind: "red" })).toBeNull();
    expect(pickUpLine("counting", { kind: "3" })).toBeNull();
    expect(pickUpLine("adding", { kind: "4", shows: ["1", "3"] })).toBeNull();
    expect(pickUpLine("patterns", { kind: "fan" })).toBeNull();
    expect(pickUpLine("lowercase", { kind: "B", shows: ["b"] })).toBeNull();
  });
});

describe("layoutStage", () => {
  it("returns one spot per target and per item", () => {
    const layout = layoutStage(4, 8, 16 / 9);
    expect(layout.targets).toHaveLength(4);
    expect(layout.items).toHaveLength(8);
  });

  it("keeps every spot inside the reported bounds", () => {
    for (const aspect of [0.46, 1, 16 / 9]) {
      const layout = layoutStage(5, 8, aspect);
      for (const p of [...layout.targets, ...layout.items]) {
        expect(Math.abs(p.x)).toBeLessThanOrEqual(layout.width / 2);
        expect(Math.abs(p.z)).toBeLessThanOrEqual(layout.depth / 2);
      }
    }
  });

  it("never overlaps two spots", () => {
    for (const aspect of [0.46, 16 / 9]) {
      const layout = layoutStage(5, 8, aspect);
      const all = [...layout.targets, ...layout.items];
      for (let i = 0; i < all.length; i++) {
        for (let j = i + 1; j < all.length; j++) {
          expect(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z)).toBeGreaterThan(1.1);
        }
      }
    }
  });

  it("puts targets at the back and items at the front", () => {
    const layout = layoutStage(3, 6, 16 / 9);
    const backmostItem = Math.min(...layout.items.map((p) => p.z));
    const frontmostTarget = Math.max(...layout.targets.map((p) => p.z));
    expect(frontmostTarget).toBeLessThan(backmostItem);
  });

  it("gives eight pieces two rows of four on a phone held upright, so the mat does not get too deep", () => {
    const { items } = layoutStage(4, 8, 0.5625);
    expect(new Set(items.map((p) => p.z)).size).toBe(2);
  });

  it("is narrower on a portrait phone than on a wide screen", () => {
    expect(layoutStage(4, 8, 0.46).width).toBeLessThan(layoutStage(4, 8, 16 / 9).width);
  });

  it("is centred on the mat", () => {
    const layout = layoutStage(4, 8, 16 / 9);
    const xs = [...layout.targets, ...layout.items].map((p) => p.x);
    expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(0, 5);
  });
});

describe("stageShape", () => {
  /** Who stands beside whom, and in which row, whatever size the loose pieces are drawn in. */
  const plan = ({ targets, items, targetScale }: ReturnType<typeof layoutStage>) => {
    const rows = (points: readonly { x: number; z: number }[]) => {
      const inRow = new Map<string, number>();
      for (const { z } of points) inRow.set(z.toFixed(6), (inRow.get(z.toFixed(6)) ?? 0) + 1);
      return [...inRow.values()];
    };
    return { targetScale, across: targets.map((p) => p.x), places: rows(targets), pieces: rows(items) };
  };

  it("leaves the four older games laid out exactly as they were", () => {
    for (const game of ["colors", "shapes", "counting", "sizes"] as const) {
      for (const aspect of [0.46, 16 / 9]) {
        expect(plan(layoutStage(4, 8, aspect, stageShape(game)))).toEqual(plan(layoutStage(4, 8, aspect)));
      }
    }
  });

  it("stacks the long shell rows like lines on a page on a portrait phone", () => {
    const shape = stageShape("patterns");
    for (const rows of [3, 4]) {
      const layout = layoutStage(rows, rows, 0.46, shape);
      expect(new Set(layout.targets.map((p) => p.x))).toEqual(new Set([0]));
      const depths = layout.targets.map((p) => p.z).sort((a, b) => a - b);
      for (let i = 1; i < depths.length; i++) expect(depths[i] - depths[i - 1]).toBeGreaterThanOrEqual(1.1);
    }
  });

  it("stands the shell rows in two columns on a wide screen: two and one, or two pairs", () => {
    const shape = stageShape("patterns");
    for (const aspect of [1, 4 / 3, 16 / 9, 2.2]) {
      const three = layoutStage(3, 3, aspect, shape).targets;
      expect(three[0].z).toBe(three[1].z);
      expect(three[2].z).toBeGreaterThan(three[0].z);
      expect(three[0].x).toBeCloseTo(-three[1].x, 6);
      expect(three[2].x).toBeCloseTo(0, 6);
      const four = layoutStage(4, 4, aspect, shape).targets;
      expect(new Set(four.map((p) => p.z)).size).toBe(2);
      expect(new Set(four.map((p) => p.x)).size).toBe(2);
    }
  });

  it("keeps the whole of every shell row on the middle of the mat, off its coloured rim", () => {
    const shape = stageShape("patterns");
    for (const aspect of [0.46, 0.5625, 0.75, 1, 4 / 3, 16 / 9, 2.2]) {
      for (const rows of [3, 4]) {
        const layout = layoutStage(rows, rows, aspect, shape);
        const halfWidth = (shape.targetWidth * layout.targetScale) / 2;
        const halfDepth = (shape.targetDepth * layout.targetScale) / 2;
        for (const p of layout.targets) {
          const corner = Math.hypot(Math.abs(p.x) + halfWidth, Math.abs(p.z) + halfDepth);
          expect(corner, `${rows} rows at ${aspect}`).toBeLessThanOrEqual(MAT_RADIUS - 0.4);
        }
      }
    }
  });

  it("never lets two shell rows touch, and keeps all of each in the picture", () => {
    const shape = stageShape("patterns");
    for (const aspect of [0.46, 0.5625, 0.75, 1, 16 / 9]) {
      for (const rows of [3, 4]) {
        const layout = layoutStage(rows, rows, aspect, shape);
        const width = shape.targetWidth * layout.targetScale;
        const depth = shape.targetDepth * layout.targetScale;
        for (const [i, a] of layout.targets.entries()) {
          expect(Math.abs(a.x) + width / 2).toBeLessThanOrEqual(layout.width / 2);
          for (const b of layout.targets.slice(i + 1)) {
            const apart = Math.abs(a.x - b.x) >= width + 0.2 || Math.abs(a.z - b.z) >= depth + 0.2;
            expect(apart, `${rows} rows at ${aspect}`).toBe(true);
          }
        }
      }
    }
  });

  it("draws the shell rows bigger on a phone held upright, where each row has a line to itself", () => {
    const shape = stageShape("patterns");
    for (const rows of [3, 4]) {
      for (const aspect of [0.46, 0.5625, 0.75]) {
        expect(layoutStage(rows, rows, aspect, shape).targetScale, `${rows} rows at ${aspect}`).toBeGreaterThanOrEqual(1.6);
      }
      // Two columns leave less room for each row than a line of its own does, but still more than life-size.
      for (const aspect of [1, 4 / 3, 16 / 9]) {
        const scale = layoutStage(rows, rows, aspect, shape).targetScale;
        expect(scale, `${rows} rows at ${aspect}`).toBeGreaterThanOrEqual(1.4);
        expect(scale, `${rows} rows at ${aspect}`).toBeLessThanOrEqual(1.6);
      }
    }
  });

  it("lays Rosie's rows of pumpkins out just like Coral's rows of shells", () => {
    expect(stageShape("sequence")).toEqual(stageShape("patterns"));
    for (const aspect of [0.46, 1, 16 / 9]) {
      for (const rows of [3, 4]) {
        const numbers = layoutStage(rows, rows, aspect, stageShape("sequence"));
        expect(numbers).toEqual(layoutStage(rows, rows, aspect, stageShape("patterns")));
      }
    }
  });

  it("lays Sadie's letter cards out like Finn's number tiles", () => {
    expect(plan(layoutStage(5, 5, 0.5625, stageShape("letters")))).toEqual(plan(layoutStage(5, 5, 0.5625, stageShape("counting"))));
  });

  it("lays Fern's rows of growing things out just like Rosie's rows of pumpkins", () => {
    expect(stageShape("growing")).toEqual(stageShape("sequence"));
  });

  it("lays Cleo's cards, Toby's weather and Sasha's clocks out like the baskets and tiles of the older games", () => {
    for (const aspect of [0.46, 16 / 9]) {
      expect(plan(layoutStage(5, 5, aspect, stageShape("opposites")))).toEqual(plan(layoutStage(5, 5, aspect)));
      expect(plan(layoutStage(4, 8, aspect, stageShape("weather")))).toEqual(plan(layoutStage(4, 8, aspect)));
      expect(plan(layoutStage(5, 5, aspect, stageShape("clocks")))).toEqual(plan(layoutStage(5, 5, aspect)));
    }
  });

  it("lays Luna's rows of moons out just like Rosie's rows of pumpkins", () => {
    expect(stageShape("phases")).toEqual(stageShape("sequence"));
  });

  it("lays Cosmo's cards and Dusty's letters out like the baskets and tiles of the older games", () => {
    for (const game of ["arrows", "lowercase"] as const) {
      for (const aspect of [0.46, 16 / 9]) {
        expect(plan(layoutStage(5, 5, aspect, stageShape(game)))).toEqual(plan(layoutStage(5, 5, aspect)));
      }
    }
  });

  it("gives Nova's cards of stars room on every side: each is wide enough for five stars and deep enough for four rows", () => {
    for (const aspect of [0.46, 0.5625, 1, 16 / 9]) {
      for (const cards of [3, 4, 5]) {
        const { items } = layoutStage(cards, cards, aspect, stageShape("teens"));
        // A card of stars is 1.4 wide and 1.25 deep: neighbours must not touch.
        for (const [i, a] of items.entries()) {
          for (const b of items.slice(i + 1)) {
            const apart = Math.abs(a.x - b.x) >= 1.5 || Math.abs(a.z - b.z) >= 1.35;
            expect(apart, `${cards} cards at ${aspect}`).toBe(true);
          }
        }
      }
    }
  });

  it("lays Otis's two places out like the baskets of the older games", () => {
    for (const aspect of [0.46, 16 / 9]) {
      expect(plan(layoutStage(2, 8, aspect, stageShape("floating")))).toEqual(plan(layoutStage(2, 8, aspect)));
    }
  });

  it("gives Opal's trays of pearls and Polly's trays of starfish and shells room from end to end", () => {
    for (const [game, most] of [["twos", 5], ["comparing", 6]] as const) {
      for (const aspect of [0.46, 0.5625, 1, 16 / 9]) {
        for (let trays = 3; trays <= most; trays++) {
          const { items } = layoutStage(3, trays, aspect, stageShape(game));
          // A tray is 1.3 long and 0.6 deep: neighbours must not touch.
          for (const [i, a] of items.entries()) {
            for (const b of items.slice(i + 1)) {
              const apart = Math.abs(a.x - b.x) >= 1.45 || Math.abs(a.z - b.z) >= 0.9;
              expect(apart, `${game}: ${trays} trays at ${aspect}`).toBe(true);
            }
          }
        }
      }
    }
  });

  it("lays Della's race cards out just like Rosie's rows of pumpkins: long, and big enough to count the fish", () => {
    expect(stageShape("ordinals")).toEqual(stageShape("sequence"));
  });

  it("draws Gigi's giraffes and Hugo's plates bigger by just as much as the trees and trays they are held against", () => {
    for (const game of ["heights", "fives"] as const) {
      for (const aspect of [0.46, 0.5625, 1, 16 / 9]) {
        const { targetScale, itemScale } = layoutStage(4, 4, aspect, stageShape(game));
        expect(itemScale, game).toBe(targetScale);
        expect(itemScale, game).toBeGreaterThan(1.2);
      }
    }
  });

  it("leaves free cloth between loose pieces that are drawn bigger than life, and never lets two of them be pressed at once", () => {
    for (const game of ALL_GAMES) {
      const { piece } = stageShape(game);
      if (!piece) continue;
      for (const aspect of [0.46, 0.5625, 1, 16 / 9]) {
        for (const count of [3, 4, 5, 8]) {
          const { items, itemScale, itemTouch } = layoutStage(3, count, aspect, stageShape(game));
          for (const [i, a] of items.entries()) {
            for (const b of items.slice(i + 1)) {
              const free = Math.max(Math.abs(a.x - b.x) - piece.width * itemScale, Math.abs(a.z - b.z) - piece.depth * itemScale);
              expect(free, `${game}: ${count} at ${aspect}`).toBeGreaterThanOrEqual(0.15);
              expect(itemTouch * 2, game).toBeLessThanOrEqual(Math.max(1.33, Math.hypot(a.x - b.x, a.z - b.z) + 0.001));
            }
          }
        }
      }
    }
  });

  it("draws every other game's targets life-size on every screen", () => {
    // Gigi's and Hugo's grow together with their pieces: see above.
    const rows = ["patterns", "sequence", "growing", "phases", "ordinals", "heights", "fives"];
    for (const game of ALL_GAMES.filter((g) => !rows.includes(g))) {
      for (const aspect of [0.46, 0.5625, 1, 16 / 9]) {
        expect(layoutStage(4, 4, aspect, stageShape(game)).targetScale, game).toBe(1);
      }
    }
  });

  it("lays the loose shells in a single row on a phone held upright, to leave the depth to the rows", () => {
    const shape = stageShape("patterns");
    for (const rows of [3, 4]) {
      const { items } = layoutStage(rows, rows, 0.5625, shape);
      expect(new Set(items.map((p) => p.z)).size).toBe(1);
      // A loose shell is 0.92 across: neighbours must not touch.
      for (let i = 1; i < items.length; i++) expect(items[i].x - items[i - 1].x).toBeGreaterThanOrEqual(1.2);
    }
  });

  it("gives Benny's long branches as much room as Mango's leaves", () => {
    expect(plan(layoutStage(5, 5, 16 / 9, stageShape("subtracting")))).toEqual(plan(layoutStage(5, 5, 16 / 9, stageShape("adding"))));
    expect(plan(layoutStage(5, 5, 0.46, stageShape("subtracting")))).toEqual(plan(layoutStage(5, 5, 0.46, stageShape("adding"))));
  });

  it("gives Rory's dinosaurs room from nose to tail", () => {
    for (const aspect of [0.46, 0.5625, 1, 16 / 9]) {
      const dinos = layoutStage(5, 5, aspect, stageShape("shadows")).items;
      const rows = new Map<number, number[]>();
      for (const p of dinos) rows.set(p.z, [...(rows.get(p.z) ?? []), p.x]);
      for (const xs of rows.values()) {
        // A dinosaur piece is 1.4 long: neighbours must not touch.
        for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1], `at ${aspect}`).toBeGreaterThanOrEqual(1.5);
      }
    }
  });

  it("lays Stella's eggs and Annie's pots out like the baskets and tiles of the older games", () => {
    for (const game of ["halves", "mixing"] as const) {
      for (const aspect of [0.46, 16 / 9]) {
        expect(plan(layoutStage(5, 5, aspect, stageShape(game)))).toEqual(plan(layoutStage(5, 5, aspect)));
      }
    }
  });

  it("plants Gigi's trees in one line on every screen, so their heights can be compared at a glance", () => {
    for (const aspect of [0.46, 0.5625, 1, 16 / 9]) {
      for (const trees of [3, 4, 5]) {
        const layout = layoutStage(trees, trees, aspect, stageShape("heights"));
        expect(new Set(layout.targets.map((p) => p.z)).size, `${trees} trees at ${aspect}`).toBe(1);
      }
    }
  });

  it("sets Hugo's trays out two side by side, and leaves room for a whole plate of melons", () => {
    const shape = stageShape("fives");
    for (const aspect of [0.46, 0.5625, 1, 16 / 9]) {
      for (const trays of [3, 4]) {
        const layout = layoutStage(trays, trays, aspect, shape);
        const trayRows = new Map<string, number>();
        for (const p of layout.targets) trayRows.set(p.z.toFixed(6), (trayRows.get(p.z.toFixed(6)) ?? 0) + 1);
        for (const inRow of trayRows.values()) expect(inRow, `${trays} trays at ${aspect}`).toBeLessThanOrEqual(2);
        for (const [i, a] of layout.targets.entries()) {
          for (const b of layout.targets.slice(i + 1)) {
            const apart = Math.abs(a.x - b.x) >= shape.targetWidth + 0.2 || Math.abs(a.z - b.z) >= shape.targetDepth + 0.2;
            expect(apart, `${trays} trays at ${aspect}`).toBe(true);
          }
        }
        const rows = new Map<number, number[]>();
        for (const p of layout.items) rows.set(p.z, [...(rows.get(p.z) ?? []), p.x]);
        // A plate of five melons is 1.75 long: neighbours must not touch.
        for (const xs of rows.values()) {
          for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1], `at ${aspect}`).toBeGreaterThanOrEqual(1.85);
        }
      }
    }
  });

  it("gives Zara's animals room from nose to tail", () => {
    for (const aspect of [0.46, 0.5625, 1, 16 / 9]) {
      const animals = layoutStage(5, 5, aspect, stageShape("tracks")).items;
      const rows = new Map<number, number[]>();
      for (const p of animals) rows.set(p.z, [...(rows.get(p.z) ?? []), p.x]);
      // An elephant is 1.3 from trunk to tail: neighbours must not touch.
      for (const xs of rows.values()) {
        for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1], `at ${aspect}`).toBeGreaterThanOrEqual(1.5);
      }
    }
  });

  it("lays Mika's things out like the baskets and tiles of the older games", () => {
    for (const aspect of [0.46, 16 / 9]) {
      expect(plan(layoutStage(5, 5, aspect, stageShape("solids")))).toEqual(plan(layoutStage(5, 5, aspect)));
    }
  });

  it("gives Mango's wide leaves more room than Finn's plates", () => {
    const leaves = layoutStage(5, 5, 16 / 9, stageShape("adding")).items;
    const plates = layoutStage(5, 5, 16 / 9, stageShape("counting")).items;
    expect(leaves[1].x - leaves[0].x).toBeGreaterThan(plates[1].x - plates[0].x);
    // A leaf with its stalk is 1.7 long: neighbours must not touch.
    expect(leaves[1].x - leaves[0].x).toBeGreaterThanOrEqual(1.75);
  });
});

describe("layoutStage for every round of every game", () => {
  const SCREENS = [0.46, 0.5625, 0.75, 1, 4 / 3, 16 / 9, 2.2];
  const rounds = ALL_GAMES.flatMap((game) =>
    [1, 2, 3].map((level) => {
      const round = buildRound(game, level, createRng(level));
      return { game, level, targets: round.targets.length, items: round.items.length };
    }),
  );

  it("keeps every target in front of the friend, who stands at the back of the mat", () => {
    for (const { game, level, targets, items } of rounds) {
      const shape = stageShape(game);
      for (const aspect of SCREENS) {
        const layout = layoutStage(targets, items, aspect, shape);
        const halfDepth = (shape.targetDepth * layout.targetScale) / 2;
        // The biggest friends are nearly a step wide from their middle to their toes.
        for (const p of layout.targets) {
          expect(p.z - halfDepth, `${game} round ${level} at ${aspect}`).toBeGreaterThanOrEqual(STAGE_FRIEND.z + 0.95);
        }
      }
    }
  });

  it("keeps every target clear of the place where Milo stands and watches", () => {
    for (const { game, level, targets, items } of rounds) {
      const shape = stageShape(game);
      for (const aspect of SCREENS) {
        const layout = layoutStage(targets, items, aspect, shape);
        const halfWidth = (shape.targetWidth * layout.targetScale) / 2;
        const halfDepth = (shape.targetDepth * layout.targetScale) / 2;
        for (const p of layout.targets) {
          const dx = Math.max(0, Math.abs(p.x - STAGE_MILO.x) - halfWidth);
          const dz = Math.max(0, Math.abs(p.z - STAGE_MILO.z) - halfDepth);
          // Milo is about half a step wide from his middle.
          expect(Math.hypot(dx, dz), `${game} round ${level} at ${aspect}`).toBeGreaterThanOrEqual(0.6);
        }
      }
    }
  });

  it("stands Milo beside the friend, on the mat", () => {
    expect(Math.abs(STAGE_MILO.x - STAGE_FRIEND.x)).toBeGreaterThanOrEqual(1.6);
    expect(Math.abs(STAGE_MILO.z - STAGE_FRIEND.z)).toBeLessThanOrEqual(0.6);
    expect(Math.hypot(STAGE_MILO.x, STAGE_MILO.z)).toBeLessThan(MAT_RADIUS - 0.6);
  });

  it("keeps every piece on the mat", () => {
    for (const { game, level, targets, items } of rounds) {
      for (const aspect of SCREENS) {
        const layout = layoutStage(targets, items, aspect, stageShape(game));
        for (const p of [...layout.targets, ...layout.items]) {
          expect(Math.hypot(p.x, p.z), `${game} round ${level} at ${aspect}`).toBeLessThanOrEqual(MAT_RADIUS - 0.8);
        }
      }
    }
  });

  it("still puts the loose pieces in front of the targets, with room to tell them apart", () => {
    for (const { game, level, targets, items } of rounds) {
      const shape = stageShape(game);
      for (const aspect of SCREENS) {
        const layout = layoutStage(targets, items, aspect, shape);
        const targetFront = Math.max(...layout.targets.map((p) => p.z)) + (shape.targetDepth * layout.targetScale) / 2;
        const itemBack = Math.min(...layout.items.map((p) => p.z));
        expect(itemBack - targetFront, `${game} round ${level} at ${aspect}`).toBeGreaterThanOrEqual(0.85);
      }
    }
  });
});

describe("patternPlaceX", () => {
  const places = Array.from({ length: PATTERN_PLACES }, (_, place) => patternPlaceX(place));

  it("lays the places of a row from left to right, evenly, with the open place last", () => {
    for (let i = 1; i < places.length; i++) expect(places[i] - places[i - 1]).toBeCloseTo(places[1] - places[0], 6);
    expect(places[1] - places[0]).toBeGreaterThan(0.3);
    expect(Math.max(...places)).toBe(places[PATTERN_PLACES - 1]);
  });

  it("keeps the whole row on its board, with the board's middle in the middle of the row", () => {
    const { targetWidth } = stageShape("patterns");
    expect(places[0] + places[PATTERN_PLACES - 1]).toBeCloseTo(0, 6);
    // Half a place of board is left beyond the first and the last shell.
    expect(places[PATTERN_PLACES - 1] + (places[1] - places[0]) / 2).toBeLessThanOrEqual(targetWidth / 2);
  });
});

describe("sequencePlaceX", () => {
  const places = Array.from({ length: SEQUENCE_PLACES }, (_, place) => sequencePlaceX(place));

  it("lays the four places of a row from left to right, evenly", () => {
    for (let i = 1; i < places.length; i++) expect(places[i] - places[i - 1]).toBeCloseTo(places[1] - places[0], 6);
    // Wider apart than the shells: a pumpkin has a number on it that must be easy to read.
    expect(places[1] - places[0]).toBeGreaterThan(0.5);
  });

  it("keeps the whole row on its board, with the board's middle in the middle of the row", () => {
    const { targetWidth } = stageShape("sequence");
    expect(places[0] + places[SEQUENCE_PLACES - 1]).toBeCloseTo(0, 6);
    expect(places[SEQUENCE_PLACES - 1] + (places[1] - places[0]) / 2).toBeLessThanOrEqual(targetWidth / 2);
  });
});

describe("trayPlaceX", () => {
  const holes = Array.from({ length: TRAY_HOLES }, (_, hole) => trayPlaceX(hole));

  it("lays the five holes of a tray from left to right, evenly", () => {
    for (let i = 1; i < holes.length; i++) expect(holes[i] - holes[i - 1]).toBeCloseTo(holes[1] - holes[0], 6);
    expect(holes[1] - holes[0]).toBeGreaterThan(0.3);
  });

  it("keeps the whole row of holes on its tray, with the tray's middle in the middle of the row", () => {
    const { targetWidth, targetReach } = stageShape("fives");
    expect(holes[0] + holes[TRAY_HOLES - 1]).toBeCloseTo(0, 6);
    expect(holes[TRAY_HOLES - 1] + (holes[1] - holes[0]) / 2).toBeLessThanOrEqual(targetWidth / 2);
    // A drop anywhere over the holes counts as on the tray.
    expect(targetReach).toBeGreaterThanOrEqual(holes[TRAY_HOLES - 1] - 0.05);
  });
});

describe("sequenceGap", () => {
  it("finds the open place of a row", () => {
    expect(sequenceGap([SEQUENCE_GAP, "2", "3", "4"])).toBe(0);
    expect(sequenceGap(["5", "6", SEQUENCE_GAP, "8"])).toBe(2);
    expect(sequenceGap(["7", "8", "9", SEQUENCE_GAP])).toBe(3);
  });
});

describe("targetFocusX", () => {
  it("is the middle of a round target", () => {
    for (const game of ["colors", "shapes", "counting", "sizes", "adding", "letters"] as const) {
      expect(targetFocusX(game, {})).toBe(0);
    }
  });

  it("is the open place at the end of a row of shells", () => {
    expect(targetFocusX("patterns", { shows: ["fan", "snail", "fan", "snail", "fan"] })).toBe(
      patternPlaceX(PATTERN_PLACES - 1),
    );
  });

  it("is the middle of the empty holes of a melon tray", () => {
    // Four melons in it: the one empty hole is the last.
    expect(targetFocusX("fives", { shows: ["4"] })).toBeCloseTo(trayPlaceX(4), 9);
    // Three in it: between the last two holes.
    expect(targetFocusX("fives", { shows: ["3"] })).toBeCloseTo((trayPlaceX(3) + trayPlaceX(4)) / 2, 9);
    // None in it: the middle of the tray.
    expect(targetFocusX("fives", { shows: ["0"] })).toBeCloseTo(0, 9);
    expect(targetFocusX("fives", { shows: ["0"] })).toBeLessThanOrEqual(stageShape("fives").targetReach);
  });

  it("is wherever the gap is in a row of numbers", () => {
    expect(targetFocusX("sequence", { shows: [SEQUENCE_GAP, "2", "3", "4"] })).toBe(sequencePlaceX(0));
    expect(targetFocusX("sequence", { shows: ["5", "6", SEQUENCE_GAP, "8"] })).toBe(sequencePlaceX(2));
    expect(targetFocusX("sequence", { shows: ["5", "6", SEQUENCE_GAP, "8"] })).toBeLessThanOrEqual(
      stageShape("sequence").targetReach,
    );
  });

  it("is wherever the gap is in a row of growing things", () => {
    expect(targetFocusX("growing", { shows: [SEQUENCE_GAP, "tadpole", "froglet", "frog"] })).toBe(sequencePlaceX(0));
    expect(targetFocusX("growing", { shows: ["egg", "caterpillar", "chrysalis", SEQUENCE_GAP] })).toBe(sequencePlaceX(3));
  });

  it("is wherever the gap is in a row of moons", () => {
    expect(targetFocusX("phases", { shows: [SEQUENCE_GAP, "waxing-crescent", "first-quarter", "waxing-gibbous"] })).toBe(sequencePlaceX(0));
    expect(targetFocusX("phases", { shows: ["full", "waning-gibbous", SEQUENCE_GAP, "waning-crescent"] })).toBe(sequencePlaceX(2));
  });

  it("is the middle of a buggy's card, a number and a letter card", () => {
    for (const game of ["arrows", "teens", "lowercase"] as const) expect(targetFocusX(game, { shows: ["10", "3"] })).toBe(0);
  });

  it("is the middle of a place to float or sink, a number of pearls and a sign", () => {
    for (const game of ["floating", "twos", "comparing"] as const) expect(targetFocusX(game, { shows: ["3"] })).toBe(0);
  });

  it("is the place for the rosette at the end of a race card, whoever is in orange", () => {
    expect(targetFocusX("ordinals", { shows: ["3"] })).toBe(ROSETTE_X);
    expect(targetFocusX("ordinals", { shows: ["5"] })).toBe(ROSETTE_X);
    expect(ROSETTE_X).toBeLessThanOrEqual(stageShape("ordinals").targetReach);
  });

  it("is the middle of a card, a weather picture and a clock", () => {
    for (const game of ["opposites", "weather", "clocks"] as const) expect(targetFocusX(game, { shows: ["day"] })).toBe(0);
  });
});

describe("targetDistance", () => {
  it("is the plain distance to the middle of a round target", () => {
    const shape = stageShape("colors");
    expect(targetDistance(shape, { x: 2, z: -1 }, 2, -1)).toBe(0);
    expect(targetDistance(shape, { x: 2, z: -1 }, 5, 3)).toBeCloseTo(5, 6);
  });

  it("counts anywhere along a row of shells as on the row", () => {
    const shape = stageShape("patterns");
    const row = { x: 3, z: -2 };
    expect(targetDistance(shape, row, row.x + patternPlaceX(PATTERN_PLACES - 1), row.z)).toBe(0);
    expect(targetDistance(shape, row, row.x + patternPlaceX(0), row.z + 0.4)).toBeCloseTo(0.4, 6);
  });

  it("measures from the end of the row for a point beyond it", () => {
    const shape = stageShape("patterns");
    expect(targetDistance(shape, { x: 0, z: 0 }, shape.targetReach + 0.6, 0.8)).toBeCloseTo(1, 6);
    expect(targetDistance(shape, { x: 0, z: 0 }, -shape.targetReach - 0.6, -0.8)).toBeCloseTo(1, 6);
  });

  it("reaches as far as the row is drawn: a bigger row can be dropped on anywhere along it", () => {
    const shape = stageShape("patterns");
    for (const aspect of [0.5625, 16 / 9]) {
      const layout = layoutStage(3, 3, aspect, shape);
      expect(layout.targetScale).toBeGreaterThan(1);
      expect(layout.targetReach).toBeCloseTo(shape.targetReach * layout.targetScale, 6);
    }
    // A round target has no reach at all, however it is drawn.
    expect(layoutStage(3, 3, 16 / 9, stageShape("colors")).targetReach).toBe(0);
    const tall = layoutStage(3, 3, 0.5625, shape);
    const row = tall.targets[0];
    const openPlace = row.x + patternPlaceX(PATTERN_PLACES - 1) * tall.targetScale;
    expect(targetDistance(tall, row, openPlace, row.z)).toBe(0);
    expect(targetDistance(tall, row, row.x + patternPlaceX(0) * tall.targetScale, row.z + 0.3)).toBeCloseTo(0.3, 6);
  });

  it("puts a shell dropped on the open place of a row nearer to that row than to any other, on every screen", () => {
    const shape = stageShape("patterns");
    for (const aspect of [0.46, 0.5625, 0.75, 1, 16 / 9]) {
      for (const rows of [3, 4]) {
        const layout = layoutStage(rows, rows, aspect, shape);
        for (const [i, row] of layout.targets.entries()) {
          const x = row.x + patternPlaceX(PATTERN_PLACES - 1) * layout.targetScale;
          const own = targetDistance(layout, row, x, row.z);
          for (const [j, other] of layout.targets.entries()) {
            if (j !== i) expect(targetDistance(layout, other, x, row.z), `${rows} rows at ${aspect}`).toBeGreaterThan(own + 0.5);
          }
        }
      }
    }
  });
});

describe("dropTarget", () => {
  const SCREENS = [0.46, 0.5625, 1, 16 / 9, 2.2];
  const mats = ALL_GAMES.flatMap((game) =>
    [1, 2, 3].flatMap((level) => {
      const round = buildRound(game, level, createRng(level));
      return SCREENS.map((aspect) => ({ name: `${game} ${level} at ${aspect}`, layout: layoutStage(round.targets.length, round.items.length, aspect, stageShape(game)) }));
    }),
  );

  it("takes a piece let go a finger's breadth beside the right place for that place", () => {
    const layout = layoutStage(2, 4, 0.5625);
    const [left, right] = layout.targets;
    expect(dropTarget(layout, layout.items[0], left.x - 1.5, left.z)).toBe(0);
    expect(dropTarget(layout, layout.items[0], right.x + 1.5, right.z)).toBe(1);
    expect(dropTarget(layout, layout.items[0], left.x - 1.7, left.z)).toBe(-1);
  });

  it("goes by the nearest, wherever on a place the piece is let go", () => {
    for (const { name, layout } of mats) {
      for (const [i, target] of layout.targets.entries()) {
        for (const home of layout.items) {
          expect(dropTarget(layout, home, target.x + layout.targetReach, target.z + 0.3), name).toBe(i);
        }
      }
    }
  });

  it("leaves a piece alone that was hardly moved from where it lay", () => {
    for (const { name, layout } of mats) {
      for (const home of layout.items) expect(dropTarget(layout, home, home.x + 0.1, home.z - 0.15), name).toBe(-1);
    }
  });
});

describe("nearestOnSegment", () => {
  const left = { x: 100, y: 200 };
  const right = { x: 300, y: 200 };

  it("finds the spot straight across from a point beside the line", () => {
    expect(nearestOnSegment({ x: 180, y: 260 }, left, right)).toEqual({ x: 180, y: 200 });
  });

  it("stops at the ends of the line", () => {
    expect(nearestOnSegment({ x: 40, y: 150 }, left, right)).toEqual(left);
    expect(nearestOnSegment({ x: 420, y: 230 }, left, right)).toEqual(right);
  });

  it("works for a slanted line", () => {
    const spot = nearestOnSegment({ x: 0, y: 10 }, { x: 0, y: 0 }, { x: 10, y: 10 });
    expect(spot.x).toBeCloseTo(5, 6);
    expect(spot.y).toBeCloseTo(5, 6);
  });

  it("gives the one point there is when both ends are the same", () => {
    expect(nearestOnSegment({ x: 7, y: 9 }, left, left)).toEqual(left);
  });
});

describe("meansTarget", () => {
  // A held berry floats up, and from the camera it can hang right over the rim of the basket behind it.
  const heldBerry = { x: 462, y: 400 };
  const basket = { x: 414, y: 317 };

  it("takes a press on the middle of the basket for the basket", () => {
    expect(meansTarget(basket, heldBerry, basket)).toBe(true);
  });

  it("takes a press on the middle of the held piece for the piece", () => {
    expect(meansTarget(heldBerry, heldBerry, basket)).toBe(false);
  });

  it("goes by whichever middle the finger is nearer to", () => {
    expect(meansTarget({ x: 425, y: 340 }, heldBerry, basket)).toBe(true);
    expect(meansTarget({ x: 450, y: 385 }, heldBerry, basket)).toBe(false);
  });

  it("takes a press exactly in between for the piece, so nothing is dropped in a basket by accident", () => {
    expect(meansTarget({ x: 438, y: 358.5 }, heldBerry, basket)).toBe(false);
  });
});

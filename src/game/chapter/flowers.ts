/**
 * The flowers of Friendship Field. The plain is laid out in cells, each with
 * a bud in it as it were: the first time somebody of the crowd runs over a
 * cell its flowers open, and they stay open. What colour they are is a matter
 * of the picture (see flowerPictures.ts); here it is only told where they are
 * open, and how far.
 *
 * What is open is kept with the progress as a short piece of text.
 */
import type { Point2 } from "@/game/world/types";
import { FIELD } from "./fieldPlaces";

export const MEADOW = {
  /** So many cells across, each so many metres wide. */
  across: 64,
  cell: (2 * FIELD.flowers) / 64,
  /** So many seconds it takes until the flowers of a cell are wide open. */
  opens: 0.7,
} as const;

const ALL = MEADOW.across * MEADOW.across;
const NOWHERE = -1;

/** The middle of the how-manieth cell or row of cells, in metres from the middle of the field. */
const middleOf = (nth: number): number => (nth + 0.5) * MEADOW.cell - FIELD.flowers;

/** The cells with grass in them, row by row; and how many there are. */
const ON_THE_GRASS: readonly number[] = Array.from({ length: ALL }, (_, cell) => cell).filter((cell) => {
  // A cell that is only half on the grass has flowers as well: the rim is not to look bitten off.
  const [x, z] = [middleOf(cell % MEADOW.across), middleOf(Math.floor(cell / MEADOW.across))];
  return Math.hypot(Math.max(0, Math.abs(x) - MEADOW.cell / 2), Math.max(0, Math.abs(z) - MEADOW.cell / 2)) < FIELD.flowers;
});
const GRASS = new Uint8Array(ALL);
for (const cell of ON_THE_GRASS) GRASS[cell] = 1;
export const CELLS = ON_THE_GRASS.length;
/** Whether a cell of the square has flowers in it, or buds: those in the corners lie outside of the field. */
export const hasFlowers = (cell: number): boolean => GRASS[cell] === 1;

/** So many bytes hold one bit for each of them. */
const BYTES = Math.ceil(CELLS / 8);

/** The bytes of a meadow that was kept, or null if it was none. */
function bytesOf(kept: unknown): Uint8Array | null {
  if (typeof kept !== "string" || kept === "") return null;
  try {
    const text = atob(kept);
    return text.length === BYTES ? Uint8Array.from(text, (letter) => letter.charCodeAt(0)) : null;
  } catch {
    return null;
  }
}

const isSet = (bytes: Uint8Array, nth: number): boolean => ((bytes[nth >> 3] >> (nth & 7)) & 1) === 1;

/** How much of a meadow that was kept is open, from 0 to 1; nothing of a broken one. */
export function openIn(kept: unknown): number {
  const bytes = bytesOf(kept);
  if (!bytes) return 0;
  let many = 0;
  for (let nth = 0; nth < CELLS; nth++) if (isSet(bytes, nth)) many++;
  return many / CELLS;
}

export class Meadow {
  /** For each cell of the square, row by row from the far side of the field: 1 where flowers are open. */
  readonly open = new Uint8Array(ALL);
  /** How far they are open, from 0 to 255: they take a moment to. */
  readonly bloom = new Uint8Array(ALL);
  /** Goes up whenever `bloom` is not what it was. */
  changes = 0;
  /** The same as `bloom`, but exactly, for those that are just opening. */
  private opening: { cell: number; t: number }[] = [];
  private many = 0;

  /** As it was kept, in full flower at once; with buds everywhere for anything else. */
  constructor(kept: unknown = "") {
    const bytes = bytesOf(kept);
    if (!bytes) return;
    ON_THE_GRASS.forEach((cell, nth) => {
      if (!isSet(bytes, nth)) return;
      this.open[cell] = 1;
      this.bloom[cell] = 255;
      this.many++;
    });
  }

  /** How much of the field is in flower, from 0 to 1. */
  get share(): number {
    return this.many / CELLS;
  }

  /** In which cell a place is, or -1 where no flowers grow. */
  cellAt(x: number, z: number): number {
    const [column, row] = [Math.floor((x + FIELD.flowers) / MEADOW.cell), Math.floor((z + FIELD.flowers) / MEADOW.cell)];
    if (!(column >= 0 && column < MEADOW.across && row >= 0 && row < MEADOW.across)) return NOWHERE;
    const cell = row * MEADOW.across + column;
    return GRASS[cell] === 1 ? cell : NOWHERE;
  }

  /** The middle of a cell: x and z. */
  placeOf(cell: number): [x: number, z: number] {
    return [middleOf(cell % MEADOW.across), middleOf(Math.floor(cell / MEADOW.across))];
  }

  private begin(cell: number): void {
    this.open[cell] = 1;
    this.many++;
    this.opening.push({ cell, t: 0 });
  }

  /** Somebody treads here. Tells whether flowers open there that were buds until now. */
  tread(x: number, z: number): boolean {
    const cell = this.cellAt(x, z);
    if (cell === NOWHERE || this.open[cell] === 1) return false;
    this.begin(cell);
    return true;
  }

  /** Everything within so many metres of a place opens. */
  wave(from: Point2, reach: number): void {
    for (const cell of ON_THE_GRASS) {
      if (this.open[cell] === 1) continue;
      const [x, z] = this.placeOf(cell);
      if (Math.hypot(x - from.x, z - from.z) <= reach) this.begin(cell);
    }
  }

  /** The flowers that are just opening go on doing so, `dt` seconds more. */
  go(dt: number): void {
    if (this.opening.length === 0 || dt <= 0) return;
    for (const one of this.opening) {
      one.t = Math.min(1, one.t + dt / MEADOW.opens);
      // Quickly at first and softly at the end.
      this.bloom[one.cell] = Math.round(255 * (1 - (1 - one.t) ** 2));
    }
    this.opening = this.opening.filter((one) => one.t < 1);
    this.changes++;
  }

  /** What is open, as a short piece of text; none at all as long as nothing is. */
  pack(): string {
    if (this.many === 0) return "";
    const bytes = new Uint8Array(BYTES);
    ON_THE_GRASS.forEach((cell, nth) => {
      if (this.open[cell] === 1) bytes[nth >> 3] |= 1 << (nth & 7);
    });
    return btoa(String.fromCharCode(...bytes));
  }
}

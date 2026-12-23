/**
 * The floors and tiles of Tile the Stage at Lantern Fair.
 *
 * A floor is laid out in squares, and some of its squares are only half there,
 * cut from corner to corner. A square is counted as four quarters, towards
 * each of its sides: a half square covers the two quarters at its corner, and
 * two halves make a whole one. That is all it takes to say whether tiles fit,
 * whatever way they are turned.
 */

/** The quarters of a square, by the side they touch: far, right, near and left; each the next one round to the right. */
const FAR = 1;
const RIGHT = 2;
const NEAR = 4;
const LEFT = 8;
export const WHOLE = FAR | RIGHT | NEAR | LEFT;

/** One square of a floor or a tile, or the half of one: x to the right, z towards Milo. */
export interface Square {
  x: number;
  z: number;
  /** The quarters of it that are there. */
  part: number;
}

/** The corners of a square that are there, going round to the right from its far left one: four of a whole one, three of a half. */
export function cornersOf({ x, z, part }: Square): [x: number, z: number][] {
  const corners: [number, number, number][] = [
    [x, z, LEFT | FAR],
    [x + 1, z, FAR | RIGHT],
    [x + 1, z + 1, RIGHT | NEAR],
    [x, z + 1, NEAR | LEFT],
  ];
  // The corner that is cut off is the one between the two sides that nothing touches.
  return corners.filter(([, , sides]) => (part & sides) !== 0).map(([cx, cz]) => [cx, cz]);
}

export type TileKind = "two" | "three" | "four" | "corner" | "half";

const row = (length: number): Square[] => Array.from({ length }, (_, x) => ({ x, z: 0, part: WHOLE }));
const SHAPES: Record<TileKind, readonly Square[]> = {
  two: row(2),
  three: row(3),
  four: row(4),
  corner: [
    { x: 0, z: 0, part: WHOLE },
    { x: 0, z: 1, part: WHOLE },
    { x: 1, z: 1, part: WHOLE },
  ],
  half: [{ x: 0, z: 0, part: FAR | LEFT }],
};

/** How many ways a tile can lie, a quarter turn after the other, until it lies as it did before. */
export const TURNS: Record<TileKind, number> = { two: 2, three: 2, four: 2, corner: 4, half: 4 };

/** Squares moved so that the leftmost is at 0 and the furthest is at 0. */
function toCorner(squares: readonly Square[]): Square[] {
  const [left, far] = [Math.min(...squares.map((s) => s.x)), Math.min(...squares.map((s) => s.z))];
  return squares.map((s) => ({ ...s, x: s.x - left, z: s.z - far }));
}

/** A tile in all the ways it can lie, each a quarter to the right of the one before: what was far is on the right then. */
function lyingWays(kind: TileKind): Square[][] {
  const ways: Square[][] = [[...SHAPES[kind]]];
  for (let turn = 1; turn < TURNS[kind]; turn++) {
    ways.push(toCorner(ways[turn - 1].map((s) => ({ x: -s.z, z: s.x, part: ((s.part << 1) | (s.part >> 3)) & WHOLE }))));
  }
  return ways;
}
const LYING: Record<TileKind, readonly (readonly Square[])[]> = { two: lyingWays("two"), three: lyingWays("three"), four: lyingWays("four"), corner: lyingWays("corner"), half: lyingWays("half") };

/** The squares of a tile, turned so many quarters to the right, from its own far left corner. */
export const tileSquares = (kind: TileKind, turn: number): readonly Square[] => LYING[kind][turn % TURNS[kind]];

/** Where a tile lies: how it is turned, and where its far left corner is. */
export interface Lying {
  kind: TileKind;
  turn: number;
  x: number;
  z: number;
}

export interface Floor {
  /** What the floor looks like. */
  name: string;
  wide: number;
  deep: number;
  /** The quarters that are there of every square, row by row from the far one. */
  parts: readonly number[];
  /** How many whole squares it takes. */
  squares: number;
}

const quarters = (part: number): number => (part & 1) + ((part >> 1) & 1) + ((part >> 2) & 1) + ((part >> 3) & 1);

/** A floor drawn in signs: a square, half ones by the corner that is there, and a dot for none. */
export function floorOf(name: string, rows: readonly string[]): Floor {
  const parts = rows.flatMap((line) => [...line].map((sign) => ({ "#": WHOLE, "◤": FAR | LEFT, "◥": FAR | RIGHT, "◢": NEAR | RIGHT, "◣": NEAR | LEFT })[sign] ?? 0));
  return { name, wide: rows[0].length, deep: rows.length, parts, squares: parts.reduce((sum, part) => sum + quarters(part), 0) / 4 };
}

/** Whether a tile has room where it would lie, with `free` the quarters that nothing lies on yet. */
export function hasRoom(floor: Pick<Floor, "wide" | "deep">, free: readonly number[], tile: Lying): boolean {
  return tileSquares(tile.kind, tile.turn).every((s) => {
    const [x, z] = [tile.x + s.x, tile.z + s.z];
    return x >= 0 && z >= 0 && x < floor.wide && z < floor.deep && (free[z * floor.wide + x] & s.part) === s.part;
  });
}

/** What is still free once a tile lies there. */
export function without(floor: Pick<Floor, "wide">, free: readonly number[], tile: Lying): number[] {
  const left = [...free];
  for (const s of tileSquares(tile.kind, tile.turn)) left[(tile.z + s.z) * floor.wide + tile.x + s.x] &= ~s.part;
  return left;
}

/** Every way a tile can still be laid. */
export function placesFor(floor: Floor, free: readonly number[], kind: TileKind): Lying[] {
  const places: Lying[] = [];
  for (let turn = 0; turn < TURNS[kind]; turn++) {
    for (let z = 0; z < floor.deep; z++) for (let x = 0; x < floor.wide; x++) if (hasRoom(floor, free, { kind, turn, x, z })) places.push({ kind, turn, x, z });
  }
  return places;
}

/**
 * Where all these tiles can lie so that nothing of `free` is left; null when
 * they cannot. It always fills the first gap there is, so it is done at once
 * for floors as small as these. `count` goes on and tells how many ways there
 * are, tiles of one kind being the same.
 */
export function coverWith(floor: Floor, free: readonly number[], tiles: readonly TileKind[], count?: { ways: number }): Lying[] | null {
  const gap = free.findIndex((part) => part !== 0);
  if (gap < 0) {
    if (tiles.length > 0) return null;
    if (count) count.ways++;
    return count ? null : [];
  }
  // The first quarter of that square that is still free: whatever comes there has to cover it.
  const first = free[gap] & -free[gap];
  for (const kind of new Set(tiles)) {
    const rest = [...tiles];
    rest.splice(rest.indexOf(kind), 1);
    for (const place of placesFor(floor, free, kind)) {
      const covers = tileSquares(kind, place.turn).some((s) => (place.z + s.z) * floor.wide + place.x + s.x === gap && (s.part & first) !== 0);
      if (!covers) continue;
      const others = coverWith(floor, without(floor, free, place), rest, count);
      if (others) return [place, ...others];
    }
  }
  return null;
}

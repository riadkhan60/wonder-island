/**
 * Every small thing that the games at the city's benches are played with, by
 * name: what `BenchPieces.tsx` makes its one batch of. No two games may give
 * a thing the same name.
 */
import { BEAM_PIECES } from "./beamsView";
import { SORT_PIECES } from "./sortView";
import { SPARK_PIECES } from "./sparksView";
import { TRAIN_PIECES } from "./trainView";
import { YARD_PIECES } from "./yardView";

export const BENCH_PIECES = { ...YARD_PIECES, ...TRAIN_PIECES, ...SPARK_PIECES, ...BEAM_PIECES, ...SORT_PIECES } as const;
export type BenchPiece = keyof typeof BENCH_PIECES;

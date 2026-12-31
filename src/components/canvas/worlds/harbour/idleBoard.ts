/** Flora's tally board while nobody plays there, built where it stands: her pictures and marks on it in one piece. */
import * as THREE from "three";
import type { Catch } from "@/game/logic/tallyCatch";
import { at, merge } from "../../lib/geometry";
import { buildCatch, buildMark } from "./gamePieces";
import { boardAtRest } from "./quayKit";

export function buildBoardAtRest(): THREE.BufferGeometry {
  return merge(
    boardAtRest().map(({ kind, x, y, z, yaw = 0, lean = 0, size = 1 }) => {
      const model = kind === "mark" ? buildMark() : buildCatch(kind as Catch);
      // Leaned over first and turned round after it, as the game does with its own.
      return at(at(model, { r: [0, 0, lean], s: [size, size, size] }), { p: [x, y, z], r: [0, yaw, 0] });
    }),
  );
}

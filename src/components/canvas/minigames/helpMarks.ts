/**
 * What shows a child where to go on a play mat: a ring round the place a piece
 * belongs in, with an arrow bobbing over it, and a ring in another colour round
 * whatever is chosen with the keyboard. Both have white edges, so that they
 * stand out on every rug. No React in here.
 */
import * as THREE from "three";
import { targetFocusX, type StageLayout } from "@/game/logic/minigames";
import type { SortTarget } from "@/game/logic/sortingGame";
import type { MatPuzzleId } from "@/game/world/types";
import { merge, paint } from "../lib/geometry";
import { dress } from "../lib/look";
import { signMaterial } from "../lib/materials";
import { ROW_HEIGHT, cached } from "./pieceKit";
import { targetGeometry } from "./pieces";

export const MARK_COLOURS = { help: "#cf4a00", keys: "#1c2f8c", edge: "#ffffff" } as const;

/** Free cloth between a place and the ring round it. */
const CLEAR = 0.14;
/** Half as wide as the open place of a long row, whose ring lies on the board itself. */
const GAP_REACH = 0.36;
/** Above the cloth, and above a board. */
const LIFT = 0.03;

/** A square with well rounded corners that reaches `reach` from its middle: round enough for a basket, and wide enough for a card. */
function outline(reach: number): THREE.Vector2[] {
  return Array.from({ length: 48 }, (_, i) => {
    const angle = (i / 48) * Math.PI * 2;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const far = reach / (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** 0.25;
    return new THREE.Vector2(c * far, s * far);
  });
}

function band(from: number, to: number, colour: string, y: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline(to));
  shape.holes.push(new THREE.Path(outline(from)));
  const flat = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0);
  flat.deleteAttribute("uv");
  return paint(flat, colour);
}

/** A ring that reaches 1 from its middle on the inside; its own width is outside that. */
export const ringMark = (colour: string): THREE.BufferGeometry =>
  cached(`ring-mark-${colour}`, () => merge([band(1, 1.27, MARK_COLOURS.edge, 0), band(1.045, 1.225, colour, 0.004)]));

/** An arrow that points down at its own foot, seen from the front. */
export const arrowMark = (): THREE.BufferGeometry =>
  cached("arrow-mark", () => {
    const arrow = (grow: number, colour: string, z: number) => {
      const g = grow;
      const shape = new THREE.Shape(
        [
          [0, -g * 1.5],
          [0.34 + g * 1.7, 0.36 + g * 0.7],
          [0.13 + g, 0.36 + g * 0.7],
          [0.13 + g, 0.74 + g],
          [-0.13 - g, 0.74 + g],
          [-0.13 - g, 0.36 + g * 0.7],
          [-0.34 - g * 1.7, 0.36 + g * 0.7],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
      );
      const flat = new THREE.ShapeGeometry(shape).translate(0, 0.1, z);
      flat.deleteAttribute("uv");
      return paint(flat, colour);
    };
    return merge([arrow(0.06, MARK_COLOURS.edge, 0), arrow(0, MARK_COLOURS.help, 0.01)]);
  });

/** The arrow is seen whole, even where a friend sits right in front of it. */
export const arrowMaterial = dress(signMaterial.clone(), "prize", "prize");
arrowMaterial.name = "arrow";
arrowMaterial.depthTest = false;
// Drawn after all that is solid.
arrowMaterial.transparent = true;

export interface MarkSpot {
  /** Where the middle of the ring is, from the middle of the place. */
  x: number;
  y: number;
  z: number;
  /** How far the ring reaches to the sides, and to the back and front. */
  width: number;
  depth: number;
  /** How high above the cloth the arrow points, and how far behind the middle of the ring. */
  top: number;
  back: number;
}

/** Where the ring and the arrow of a place go, as that place is drawn on this screen. */
export function markSpot(game: MatPuzzleId, target: SortTarget, drawn: Pick<StageLayout, "targetScale" | "targetReach">): MarkSpot {
  const big = drawn.targetScale;
  if (drawn.targetReach > 0) {
    // The one open place of a long row, not the whole row.
    const y = ROW_HEIGHT * big + LIFT;
    return { x: targetFocusX(game, target) * big, y, z: 0, width: GAP_REACH * big, depth: GAP_REACH * big, top: y + 0.1, back: 0 };
  }
  const geometry = targetGeometry(game, target);
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const depth = ((max.z - min.z) / 2) * big + CLEAR;
  // Over the crown of a tree; everywhere else at the far edge, so that what is written on the place can be read.
  const tall = game === "heights";
  return {
    x: ((min.x + max.x) / 2) * big,
    y: LIFT,
    z: ((min.z + max.z) / 2) * big,
    width: ((max.x - min.x) / 2) * big + CLEAR,
    depth,
    // Behind a basket it need not clear the handle.
    top: tall ? max.y * big + 0.1 : max.y * big * 0.5,
    back: tall ? 0 : depth,
  };
}

/** Seconds from one beat of the help to the next. */
export const BEAT_SECONDS = 1.3;

/** What shows the way moves in one beat: up and down again in the first half, and still in the second. 0 to 1. */
export function helpBeat(time: number): number {
  const k = (((time % BEAT_SECONDS) + BEAT_SECONDS) % BEAT_SECONDS) / BEAT_SECONDS;
  return k < 0.5 ? Math.sin(k * 2 * Math.PI) : 0;
}

const HOP_SECONDS = 0.42;

/**
 * The hops of everything on one mat: each piece and place has at most one, now
 * or soon. A thing that is up in the air already is not made to start again.
 */
export class Hops {
  private readonly all = new Map<string, { at: number; high: number }>();

  start(id: string, at: number, high: number, now: number): void {
    const old = this.all.get(id);
    if (old && now >= old.at && now < old.at + HOP_SECONDS && at < old.at + HOP_SECONDS) return;
    this.all.set(id, { at, high });
  }

  /** How high `id` is just now. */
  height(id: string, now: number): number {
    const hop = this.all.get(id);
    if (!hop || now <= hop.at || now >= hop.at + HOP_SECONDS) return 0;
    return hop.high * Math.sin(((now - hop.at) / HOP_SECONDS) * Math.PI);
  }
}

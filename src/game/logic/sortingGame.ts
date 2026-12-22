/**
 * The engine behind every mini-game. Items have a `kind` (a colour, a shape,
 * a number...); each belongs on the target of the same kind.
 *
 * There is no way to lose: wrong tries are counted only so the game can offer
 * a friendly hint, and attempts are unlimited.
 */

export interface SortItem {
  id: string;
  kind: string;
  /**
   * What the piece shows, where that is more than its kind: the two piles of
   * coconuts on a leaf whose kind is how many there are together.
   */
  shows?: readonly string[];
}

export interface SortTarget {
  id: string;
  kind: string;
  /** What the target shows: the shells of a row whose kind is the shell that comes next. */
  shows?: readonly string[];
}

export interface SortRound {
  items: SortItem[];
  targets: SortTarget[];
}

export interface SortState {
  round: SortRound;
  /** itemId -> targetId for every correctly placed item. */
  placed: Record<string, string>;
  /** Wrong tries this round. Never ends the game. */
  mistakes: number;
  /** Wrong tries since the last correct one; drives hints. */
  missStreak: number;
  /** The item of the latest wrong try, so a hint can point at it. */
  lastMissedItem: string | null;
}

export type PlaceResult = "correct" | "wrong" | "ignored";

/** Misses in a row before the game shows where an item goes. */
export const HINT_AFTER_MISSES = 2;

export function createSortState(round: SortRound): SortState {
  return { round, placed: {}, mistakes: 0, missStreak: 0, lastMissedItem: null };
}

export function attemptPlace(
  state: SortState,
  itemId: string,
  targetId: string,
): { state: SortState; result: PlaceResult } {
  const item = state.round.items.find((i) => i.id === itemId);
  const target = state.round.targets.find((t) => t.id === targetId);
  if (!item || !target || itemId in state.placed) return { state, result: "ignored" };

  if (item.kind === target.kind) {
    return {
      result: "correct",
      state: {
        ...state,
        placed: { ...state.placed, [itemId]: targetId },
        missStreak: 0,
        lastMissedItem: null,
      },
    };
  }

  return {
    result: "wrong",
    state: {
      ...state,
      mistakes: state.mistakes + 1,
      missStreak: state.missStreak + 1,
      lastMissedItem: itemId,
    },
  };
}

export function remainingItems(state: SortState): SortItem[] {
  return state.round.items.filter((item) => !(item.id in state.placed));
}

export function isRoundComplete(state: SortState): boolean {
  return remainingItems(state).length === 0;
}

export function correctTargetFor(round: SortRound, itemId: string): SortTarget | null {
  const item = round.items.find((i) => i.id === itemId);
  if (!item) return null;
  return round.targets.find((t) => t.kind === item.kind) ?? null;
}

/**
 * After a couple of misses in a row, returns which target an item belongs on.
 * Pass `itemId` to hint for the item the child is holding; otherwise the hint
 * is for the item they last missed with.
 */
export function hintFor(state: SortState, itemId?: string): { itemId: string; targetId: string } | null {
  if (state.missStreak < HINT_AFTER_MISSES) return null;
  const hintItem = itemId ?? state.lastMissedItem;
  if (!hintItem || hintItem in state.placed) return null;
  const target = correctTargetFor(state.round, hintItem);
  return target ? { itemId: hintItem, targetId: target.id } : null;
}

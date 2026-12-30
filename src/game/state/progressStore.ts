/**
 * Saved progress, the world Milo is in, and what has been read in the
 * storybook. Kept in the browser on this device only (see deviceStorage).
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { createProgress, describeRewards, hasStarted, type Progress, type RewardEvent } from "@/game/logic/progression";
import { NEW_BOOK, markRead, openAt, sanitizeBook, type Book } from "@/game/storybook/marks";
import { WORLD_IDS, type World, type WorldId } from "@/game/world/types";
import { getWorld, setActiveWorld } from "@/game/world/worlds";
import { deviceStorage } from "./deviceStorage";
import { PROGRESS_STORAGE_KEY, SAVE_VERSION, sanitizeProgress, sanitizeWorld } from "./save";

/** Everything that is kept of one adventure. */
export interface Adventure {
  progress: Progress;
  /** The world Milo is in. */
  world: WorldId;
  /** Which stories have been read, and at which page the storybook was closed. */
  book: Book;
}

interface ProgressState extends Adventure {
  /** The adventure that was played before somebody started over, for as long as it can be brought back. */
  aside: Adventure | null;
  /** Applies a pure change and returns what the player earned from it. */
  apply: (change: (progress: Progress) => Progress) => RewardEvent[];
  /** Moves the save to another world. The game store decides whether Milo may go. */
  travel: (world: WorldId) => void;
  /** The story of `who` has been read. */
  readStory: (who: string) => void;
  /** The storybook is open at the page about `who`, and opens there the next time. */
  openBookAt: (who: string) => void;
  /** Starts a new adventure. What there was of the old one is put aside. */
  reset: () => void;
  /** Goes on with the adventure that was put aside, and puts the present one aside in its place. */
  bringBack: () => void;
}

interface SavedState {
  progress?: unknown;
  world?: unknown;
  book?: unknown;
  aside?: unknown;
}

const NEW_ADVENTURE = (): Adventure => ({ progress: createProgress(), world: "forest", book: NEW_BOOK });

/** What to put aside when another adventure takes the place of this one: nothing where nothing has happened in it. */
const worthKeeping = ({ progress, world, book }: Adventure): Adventure | null => (hasAnythingSaved({ progress, book }) ? { progress, world, book } : null);

/** Saves are rebuilt field by field, so a damaged or old save can never break the game. */
const readAdventure = (saved: SavedState): Adventure => ({
  progress: sanitizeProgress(saved.progress),
  world: sanitizeWorld(saved.world),
  book: sanitizeBook(saved.book),
});

/** While the save is read again in the middle of a game: the island where Milo is, and stays. */
let staysOn: WorldId | null = null;

export const useProgressStore = create<ProgressState>()(
  persist(
    (set, get) => ({
      ...NEW_ADVENTURE(),
      aside: null,
      apply: (change) => {
        const before = get().progress;
        const after = change(before);
        if (after === before) return [];
        set({ progress: after });
        return describeRewards(before, after);
      },
      travel: (world) => set({ world }),
      readStory: (who) => {
        const { book } = get();
        const read = markRead(book, who);
        if (read !== book) set({ book: read });
      },
      openBookAt: (who) => {
        const { book } = get();
        const open = openAt(book, who);
        if (open !== book) set({ book: open });
      },
      reset: () => set((now) => ({ ...NEW_ADVENTURE(), aside: worthKeeping(now) ?? now.aside })),
      bringBack: () => set((now) => (now.aside ? { ...now.aside, aside: worthKeeping(now) } : now)),
    }),
    {
      name: PROGRESS_STORAGE_KEY,
      version: SAVE_VERSION,
      storage: createJSONStorage(() => deviceStorage),
      partialize: ({ progress, world, book, aside }) => ({ progress, world, book, aside }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as SavedState;
        const adventure = readAdventure(saved);
        return { ...current, ...adventure, world: staysOn ?? adventure.world, aside: worthKeeping(readAdventure((saved.aside ?? {}) as SavedState)) };
      },
      // Old saves keep their shape here; `merge` recognises and converts them.
      migrate: (persisted) => persisted as SavedState,
    },
  ),
);

/** Reads the save again, because another copy of the game has written it. Milo stays where he is. */
export function readAdventureAgain(): void {
  staysOn = useProgressStore.getState().world;
  // The storage answers at once, and so this is done before the next line.
  void useProgressStore.persist.rehydrate();
  staysOn = null;
}

// Game code outside React asks `activeWorld()`, so keep it in step with the save.
setActiveWorld(useProgressStore.getState().world);
useProgressStore.subscribe((state) => setActiveWorld(state.world));

/** The world Milo is in, for components. They draw again when he travels. */
export function useWorld(): World {
  return getWorld(useProgressStore((state) => state.world));
}

/** True where starting over would clear something: a game, or what is marked in the storybook. */
export function hasAnythingSaved({ progress, book }: Pick<ProgressState, "progress" | "book">): boolean {
  return hasSavedProgress(progress) || book.read.length > 0 || book.page !== null;
}

/** True once the player has done anything worth continuing, in any world. */
export function hasSavedProgress(progress: Progress): boolean {
  const { home, field } = progress.chapter;
  return WORLD_IDS.some((id) => hasStarted(progress, id)) || home.length > 0 || field.followed || field.pictures > 0 || field.open !== "";
}

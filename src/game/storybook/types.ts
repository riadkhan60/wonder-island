/**
 * What a page of the storybook is made of. The words of every page are in
 * `chapters/`, one island to a file, in the order in which they are read.
 */
import type { WorldId } from "@/game/world/types";
import type { Prop } from "./things";

/**
 * Who and what stands round an animal in its picture: behind it on the left
 * and on the right, beside it on the left and on the right, and at its feet.
 */
export type Scene<W extends WorldId = WorldId> = readonly [
  behindLeft: Prop<W> | null,
  behindRight: Prop<W> | null,
  left: Prop<W> | null,
  right: Prop<W> | null,
  atItsFeet?: Prop<W> | null,
];

/** The words of one page. */
export interface PageWords {
  /** Whose page it is: the id they have in the game. */
  who: string;
  /** What the book calls them, where the game has no name for each: the lambs, and all ponies but Milo's. */
  name?: string;
  /** What kind of animal they are: "Owl", as in Olive the Owl. */
  kind: string;
  /** What they say when they say hello. */
  says: string;
  /** Goes on after "Olive loves". */
  loves: string;
  /** Goes on after "Olive is good at". */
  goodAt: string;
  /** The id of their best friend. */
  friend: string;
  /** What they do in the story is made up; this is true, and about real animals of their kind. */
  fact: string;
  title: string;
  /** Every line is read aloud in one breath, and an empty line begins a new paragraph. */
  story: string;
  /** A bedtime story, told under the stars. */
  night?: true;
  /** It happens in the snow, on an island that is green. */
  snowy?: true;
}

/** One page as it is written down. */
export interface PageText<W extends WorldId> extends PageWords {
  scene: Scene<W>;
}

/** Everybody of one island. */
export interface Chapter {
  world: WorldId;
  pages: readonly (PageWords & { scene: readonly (string | null | undefined)[] })[];
}

/** Writes down an island's pages; only what there is on the islands can stand in their pictures. */
export const chapter = <W extends WorldId>(world: W, pages: readonly PageText<W>[]): Chapter => ({ world, pages });

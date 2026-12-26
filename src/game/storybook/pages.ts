/** All pages of the storybook, in the order in which they are read. */
import { passenger } from "@/game/chapter/cast";
import type { WorldId } from "@/game/world/types";
import { getWorld } from "@/game/world/worlds";
import { AIRFIELD } from "./chapters/airfield";
import { BEACH } from "./chapters/beach";
import { CANYON } from "./chapters/canyon";
import { CASTLE } from "./chapters/castle";
import { CITY } from "./chapters/city";
import { FOREST } from "./chapters/forest";
import { FUNFAIR } from "./chapters/funfair";
import { GARDEN } from "./chapters/garden";
import { HARBOUR } from "./chapters/harbour";
import { JUNGLE } from "./chapters/jungle";
import { MEADOW } from "./chapters/meadow";
import { MOON } from "./chapters/moon";
import { PEAKS } from "./chapters/peaks";
import { RAILWAY } from "./chapters/railway";
import { REEF } from "./chapters/reef";
import { SAVANNA } from "./chapters/savanna";
import { SNOW } from "./chapters/snow";
import { TOWN } from "./chapters/town";
import { VALLEY } from "./chapters/valley";
import type { Chapter, PageWords } from "./types";

/** One page, with all that is known about whose page it is. */
export interface Page extends Omit<PageWords, "name" | "story"> {
  /** "Olive". */
  name: string;
  /** "Olive the Owl". */
  fullName: string;
  /** What the game's plates call them, if that is not their name: "Esme's pony". */
  known: string | null;
  world: WorldId;
  /** What their island is called. */
  island: string;
  /** Counted from 1, as in a book. */
  number: number;
  /** Paragraphs of sentences. */
  story: readonly (readonly string[])[];
  /** What stands in each of the five places of the picture. */
  scene: readonly (string | null)[];
}

const CHAPTERS: readonly Chapter[] = [FOREST, SNOW, BEACH, MEADOW, VALLEY, SAVANNA, JUNGLE, MOON, REEF, PEAKS, CANYON, TOWN, RAILWAY, HARBOUR, GARDEN, CITY, CASTLE, FUNFAIR, AIRFIELD];

const paragraphs = (story: string) =>
  story
    .trim()
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.split("\n").map((line) => line.trim()));

function bound({ name: given, story, scene, ...text }: Chapter["pages"][number], world: WorldId): Omit<Page, "number"> {
  const known = text.who === "milo" ? "Milo" : text.who.startsWith("lamb-") ? "Lola's lamb" : passenger(text.who).name;
  const name = given ?? known;
  return {
    ...text,
    name,
    fullName: `${name} the ${text.kind}`,
    known: given === undefined ? null : known,
    world,
    island: getWorld(world).name,
    story: paragraphs(story),
    scene: [0, 1, 2, 3, 4].map((place) => scene[place] ?? null),
  };
}

export const PAGES: readonly Page[] = CHAPTERS.flatMap(({ world, pages }) => pages.map((text) => bound(text, world))).map((page, i) => ({ ...page, number: i + 1 }));
export const NUMBER_OF_PAGES = PAGES.length;

const BY_WHO = new Map(PAGES.map((page) => [page.who, page]));

export function pageOf(who: string): Page {
  const page = BY_WHO.get(who);
  if (!page) throw new Error(`There is no page about ${who}`);
  return page;
}

/** Everybody of one island. */
export const pagesOf = (world: WorldId): readonly Page[] => PAGES.filter((page) => page.world === world);

// A book that goes round has no last page to be stuck on.
export const nextPage = ({ number }: Page): Page => PAGES[number % NUMBER_OF_PAGES];
export const previousPage = ({ number }: Page): Page => PAGES[(number - 2 + NUMBER_OF_PAGES) % NUMBER_OF_PAGES];

import { MINIGAMES } from "../logic/minigames";
import { numberWord } from "../logic/narration";
import { LITTLE_ONES, TREASURES } from "../logic/progression";
import type { WorldDef } from "../world/types";
import { ALL_WORLDS } from "../world/worlds";

/** A list the way it is said: "one", "one and two", "one, two and three". */
export function inWords(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** One world in a sentence, for the grown-ups' page: what there is to find in it, and what its games practise. */
export function worldSummary(world: WorldDef): string {
  const toFind = [
    `${world.stars.length} stars`,
    `${world.mission.littleOnes.length} ${LITTLE_ONES[world.mission.kind]}`,
    ...(world.hunt ? [`${world.hunt.items.length} ${TREASURES[world.hunt.kind]}`] : []),
  ];
  const parts = [`${inWords(toFind)} to find`];
  parts.push(`a music box with ${world.chimes.length} singing ${world.chimeWord}`);
  const skills = inWords(world.puzzles.map((id) => MINIGAMES[id].skill));
  return `${parts.join(", ")}, and ${skills} games.`;
}

/** Which worlds are open from the start, and how many stars each of the others takes. */
export function unlockSummary(worlds: readonly Pick<WorldDef, "name" | "unlockStars">[]): string {
  const open = worlds.filter((world) => world.unlockStars === 0).map((world) => world.name);
  const [first, ...rest] = worlds.filter((world) => world.unlockStars > 0);
  const sentences: string[] = [];
  if (open.length > 0) sentences.push(`${inWords(open)} ${open.length === 1 ? "is" : "are"} open from the start.`);
  if (first) {
    const others = rest.map((world) => `${world.name} at ${world.unlockStars}`);
    sentences.push(`${inWords([`${first.name} opens once a child has found ${first.unlockStars} stars`, ...others])}.`);
  }
  return sentences.join(" ");
}

/** What a child practises with each game of the island, in the order the games are met. */
export function practices(): string[] {
  return ALL_WORLDS.flatMap((world) => world.puzzles).map((id) => {
    const { practice } = MINIGAMES[id];
    return practice[0].toUpperCase() + practice.slice(1);
  });
}

// Both lists, and both counts, are read from the worlds themselves, so a new world or game is never left out.
const WORLD_NAMES = inWords(ALL_WORLDS.map((world) => world.name));
const GAME_KINDS = inWords(ALL_WORLDS.flatMap((world) => world.puzzles.map((id) => MINIGAMES[id].skill)));
const HOW_MANY_WORLDS = numberWord(ALL_WORLDS.length);
const HOW_MANY_GAMES = numberWord(ALL_WORLDS.flatMap((world) => world.puzzles).length);

/**
 * Who the game is for, said once so that every page agrees. The first worlds
 * are for four-year-olds upwards; Turbo Canyon, with its driving and its
 * sums, and the worlds after it, with their measuring, tens, clocks, coins,
 * charts, rows and halves, and then their circuits, words to spell and turns,
 * are for children of about six to nine.
 */
const AGES = "4 to 9";
const SHORT = `A gentle 3D adventure for children aged ${AGES}.`;
// How many worlds there are, and not all their names: a title has to fit a browser's tab and a list of pages.
const IN_A_FEW_WORDS = `${HOW_MANY_WORLDS} 3D worlds with Milo the bunny`;

/** How the game describes itself wherever a browser, a phone or a search engine asks. */
export const ABOUT = {
  name: "Wonder Island",
  ages: AGES,
  /** The game in one short sentence, for a phone's home screen. */
  short: SHORT,
  title: `Wonder Island – ${IN_A_FEW_WORDS}`,
  heading: `Wonder Island: ${IN_A_FEW_WORDS}`,
  description: `${SHORT} Explore ${WORLD_NAMES} with Milo the bunny, collect stars, help animal friends and play ${GAME_KINDS} games.`,
  /** For a search of hosted pages: what the page is, what a child does in it, how it looks and what else it may be called. */
  search: [
    `A gentle 3D adventure game for children aged ${AGES}, played in the browser with keyboard, mouse or touch.`,
    `Milo the bunny explores ${HOW_MANY_WORLDS} colorful worlds, finds stars and lost baby animals, helps friends, races karts and hover racers, builds with a crane, drives a digger and a train, sails a boat, flies a dragonfly, rides a pony, rolls in a big ball and plays ${HOW_MANY_GAMES} short learning games about colors, counting, letters, rhymes, sums, clocks and circuits.`,
    "The worlds are soft low-poly cartoon scenes with cute animals.",
    "People may also call it a kids' educational game or an open-world adventure.",
  ].join(" "),
  /** The colour a phone paints its own bars with: the sky. */
  themeColor: "#8fd3ff",
} as const;

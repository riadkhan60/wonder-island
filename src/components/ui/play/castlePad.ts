/**
 * What the screen shows in Storybook Castle's games: the keys each is played
 * with. Plain rules, no drawing.
 */
import type { CastleActivity } from "@/game/logic/castleHub";
import type { KeyHint } from "./actionPad";

type CastleGameId = CastleActivity["id"];

/** Domino's keys: a word to go on, a word to stop, the way to go, and a word to jump. */
const RIDING_KEYS: readonly KeyHint[] = [
  { keys: ["↑"], what: "Go, Domino!" },
  { keys: ["↓"], what: "Whoa" },
  { keys: ["←", "→"], what: "Steer" },
  { keys: ["Space"], what: "Jump" },
];

const KEYS: Record<CastleGameId, readonly KeyHint[]> = {
  galloping: RIDING_KEYS,
  reading: RIDING_KEYS,
  spelling: [
    { keys: ["←", "↑", "↓", "→"], what: "Pick a stone" },
    { keys: ["Space"], what: "Hop" },
  ],
  rhyming: [
    { keys: ["←", "→"], what: "Pick a banner" },
    { keys: ["Space"], what: "Hang it up" },
  ],
  telling: [
    { keys: ["←", "→"], what: "Pick a picture" },
    { keys: ["Space"], what: "Hang it up" },
  ],
  shelving: [
    { keys: ["←", "→"], what: "Pick a book" },
    { keys: ["Space"], what: "Put it on the shelf" },
  ],
};

/** The keys that play a game of the castle, on the card shown with a keyboard: a fresh copy, so that whoever is handed the card may change it. */
export function castleKeys(id: CastleGameId): KeyHint[] {
  return KEYS[id].map((hint) => ({ keys: [...hint.keys], what: hint.what }));
}

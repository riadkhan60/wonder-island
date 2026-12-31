/**
 * What the big green button does, as a picture: for the child who cannot read
 * the word on it. On the older islands the word itself says which picture
 * belongs to it; the city, the fair and the airfield name theirs where their
 * buttons are made. Plain rules, no drawing.
 */
import type { DialogAction } from "@/game/logic/dialogs";
import type { IconName } from "../kit/Icon";

export type DoPicture = "whistle" | "train" | "bell" | "purse" | "fair" | "level" | "sprout" | "sun" | "knife" | "plate" | "drum" | "peg" | "book" | "on";

const PICTURES: Readonly<Record<string, DoPicture>> = {
  // Whistle Junction
  "Whistle!": "whistle",
  "Send it!": "train",
  "Send!": "train",
  "Ring!": "bell",
  // Puffin Harbour
  "Pay!": "purse",
  "Give the change!": "purse",
  "All fair!": "fair",
  "Just as long!": "level",
  // Dewdrop Garden
  Plant: "sprout",
  Shine: "sun",
  Cut: "knife",
  Serve: "plate",
  Play: "drum",
  Tap: "drum",
  // Storybook Castle
  "Hang it up": "peg",
  "Put it here": "book",
  "Go on": "on",
};

/** The picture that goes before a big button's word, or null for a word that has none. */
export const doPicture = (word: string): DoPicture | null => PICTURES[word] ?? null;

const AFTER_A_TALK: Readonly<Record<DialogAction["type"], IconName>> = {
  "start-puzzle": "play",
  "start-rescue": "find",
  "complete-rescue": "hooray",
  fly: "planeIn",
  photograph: "camera",
};

/** What comes after a talk, on its last button: a game, somebody to look for, a cheer, a flight, a photograph, or only that all is well. */
export const talkPicture = (action: DialogAction | undefined): IconName => (action ? AFTER_A_TALK[action.type] : "check");

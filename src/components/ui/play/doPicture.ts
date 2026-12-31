/**
 * What the big green button does, as a picture: for the child who cannot read
 * the word on it. The word itself says which picture belongs to it, so the
 * same word wears the same one on every island. Plain rules, no drawing.
 */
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

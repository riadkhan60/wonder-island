/** The words of a note and the count it ends with ("3 / 5"), apart. */
export interface NoteParts {
  words: string;
  count: string;
}

/** A count at the very end, and whatever stands before it. */
const ENDS_WITH_COUNT = /^(?:([\s\S]*\S)\s+)?(\d+ \/ \d+)$/;

/**
 * Splits a note such as "Cheddar found!  5 / 5" into its words and its count.
 * Where a note is too wide for its place it may break between the two, but the
 * count itself is drawn in one piece.
 */
export function noteParts(text: string): NoteParts {
  const match = ENDS_WITH_COUNT.exec(text);
  return match ? { words: match[1] ?? "", count: match[2] } : { words: text, count: "" };
}

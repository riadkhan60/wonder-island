/** The sentences of a line, each with the marks that end it. A dot within a number ends none. */
export function sentencesOf(line: string): string[] {
  return line.match(/(?:[^.!?…]|[.!?…]+(?![.!?…"”’)]*(?:\s|$)))+[.!?…]*["”’)]*/g)?.map((sentence) => sentence.trim()).filter(Boolean) ?? [];
}

/** Whether sentences fill no more than two lines of so many letters each, if a line ends only where one of them does. */
export function fitInTwo(sentences: readonly string[], letters: number): boolean {
  return sentences.some((_, at) => [sentences.slice(0, at), sentences.slice(at)].every((part) => part.join(" ").length <= letters));
}

/** About as many letters fit on one line of a phone. */
const ONE_LINE = 30;

/**
 * A line of a few short sentences, for a plate over the game. Each is a piece
 * of its own, so that the line breaks between two of them before it breaks
 * within one: "You did it! / Yellow goes with yellow!". Where that would take
 * three lines on a phone it breaks between any two words instead, and takes
 * two: "Yes! Orange, purple, orange, / purple, orange, purple!".
 */
export function Sentences({ line }: { line: string }) {
  const sentences = sentencesOf(line);
  if (sentences.length < 2 || !fitInTwo(sentences, ONE_LINE)) return line;
  return sentences.flatMap((sentence, index) => [
    index > 0 && " ",
    // An element without a look or a meaning of its own.
    <bdi key={index} className="sentence">
      {sentence}
    </bdi>,
  ]);
}

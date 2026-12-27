/** The sentences of a line, each with the marks that end it. A dot within a number ends none. */
export function sentencesOf(line: string): string[] {
  return line.match(/(?:[^.!?…]|[.!?…]+(?![.!?…"”’)]*(?:\s|$)))+[.!?…]*["”’)]*/g)?.map((sentence) => sentence.trim()).filter(Boolean) ?? [];
}

/**
 * A line of a few short sentences, for a plate over the game. Each is a piece
 * of its own, so that the line breaks between two of them before it breaks
 * within one: "You did it! / Yellow goes with yellow!".
 */
export function Sentences({ line }: { line: string }) {
  const sentences = sentencesOf(line);
  if (sentences.length < 2) return line;
  return sentences.flatMap((sentence, index) => [
    index > 0 && " ",
    // An element without a look or a meaning of its own.
    <bdi key={index} className="sentence">
      {sentence}
    </bdi>,
  ]);
}

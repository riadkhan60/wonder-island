/** A page as it is read aloud: piece by piece, so that the one being read can be marked on the page. */
import { pageOf, type Page } from "./pages";

export interface Piece {
  /** Where on the page it stands: "name", "says", "loves", "goodAt", "title", "story-1-0" (paragraph and sentence), "fact" or "friend". */
  id: string;
  text: string;
}

/** Which piece a sentence of the story is. */
export const storyPiece = (paragraph: number, sentence: number) => `story-${paragraph}-${sentence}`;

export function spokenPieces(page: Page): readonly Piece[] {
  const { name, title } = page;
  return [
    { id: "name", text: `${page.fullName}, from ${page.island}.` },
    { id: "says", text: `${name} says "${page.says}"` },
    { id: "loves", text: `${name} loves ${page.loves}.` },
    { id: "goodAt", text: `${name} is good at ${page.goodAt}.` },
    { id: "title", text: /[.!?]$/.test(title) ? title : `${title}.` },
    ...page.story.flatMap((sentences, paragraph) => sentences.map((text, sentence) => ({ id: storyPiece(paragraph, sentence), text }))),
    { id: "fact", text: `Did you know? ${page.fact}` },
    { id: "friend", text: `${name}'s best friend is ${pageOf(page.friend).fullName}.` },
  ];
}

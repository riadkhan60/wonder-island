type Press = Pick<KeyboardEvent, "code" | "repeat" | "ctrlKey" | "metaKey" | "altKey">;

/**
 * E is the key that says yes in the game: it talks to a friend and starts a
 * game. On a card it presses the button that is marked, as Enter does, or the
 * card's main one while none is. Null when the press is not for a button.
 */
export function answered(press: Press, card: Pick<HTMLElement, "querySelector">, marked: Element | null): HTMLElement | null {
  if (press.code !== "KeyE" || press.repeat || press.ctrlKey || press.metaKey || press.altKey) return null;
  if (marked?.tagName === "BUTTON") return marked as HTMLElement;
  // The card itself, or nothing on it: neither a slider nor a list, which may have a use for a letter.
  if (marked && marked.tagName !== "DIALOG" && marked.tagName !== "BODY") return null;
  return card.querySelector<HTMLElement>("[data-autofocus]");
}

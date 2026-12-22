/**
 * Tells screen readers about something that just happened, without moving
 * focus. Uses the browser's notification call where it exists, and the hidden
 * live region rendered by <Announcer /> everywhere else.
 */
export const ANNOUNCER_ID = "game-announcer";

export function announce(text: string): void {
  if (typeof document === "undefined" || !text) return;
  const doc = document as Document & { ariaNotify?: (announcement: string) => void };
  if (typeof doc.ariaNotify === "function") {
    doc.ariaNotify(text);
    return;
  }
  const region = document.getElementById(ANNOUNCER_ID);
  if (region) region.textContent = text;
}

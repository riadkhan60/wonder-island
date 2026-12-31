/** What a card does as it goes: the page behind it, and the card itself. Only for the browser. */

let cards = 0;

/**
 * A card is up: the game behind it is dimmed until the last one has gone. The
 * dimming belongs to the page and not to each card, so that it stays as it is
 * where one card follows another. Returns what to call once this card is gone.
 */
export function dimBehind(): () => void {
  const show = () => document.documentElement.toggleAttribute("data-dimmed", cards > 0);
  cards += 1;
  show();
  return () => {
    cards -= 1;
    show();
  };
}

/** A card with more elements than this is not copied: that would take longer than it takes to go. */
const LIGHT = 700;
/** The copy goes after so many milliseconds, whatever becomes of its animation. */
const GONE_AFTER = 600;

/**
 * Lets a card that has just closed go softly. The card itself is taken away
 * at once, so that the game goes on without waiting for it; what shrinks and
 * fades is a copy, which nothing can press and nobody hears of. Returns that
 * copy, if there is one.
 */
export function leaveSoftly(dialog: HTMLDialogElement): HTMLElement | null {
  if (dialog.querySelector("canvas") || dialog.getElementsByTagName("*").length > LIGHT) return null;
  const copy = document.createElement("div");
  copy.className = `${dialog.className} sheet--leaving`;
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  copy.append(...dialog.cloneNode(true).childNodes);
  // A name belongs to one thing on a page, and a button marked for the keyboard would reach for it once more.
  for (const mark of ["id", "autofocus"]) for (const thing of copy.querySelectorAll(`[${mark}]`)) thing.removeAttribute(mark);
  dialog.after(copy);
  const rolled = dialog.querySelector(".sheet__body")?.scrollTop ?? 0;
  if (rolled > 0) copy.querySelector(".sheet__body")!.scrollTop = rolled;
  const remove = () => copy.remove();
  copy.addEventListener("animationend", (event) => {
    if (event.target === copy) remove();
  });
  window.setTimeout(remove, GONE_AFTER);
  return copy;
}

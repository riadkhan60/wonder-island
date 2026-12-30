/** A sticker that has just been won flies from its card into the sticker book's button. Only for the browser. */

type Box = Pick<DOMRect, "left" | "top" | "width" | "height">;

/** How long one is on its way, and how long after it the next one sets off. */
export const FLIGHT_MS = 640;
const APART_MS = 110;
/** More than this many would be a crowd. */
export const MOST = 3;
/** How big it is when it gets there, measured by the button, and how high its arc goes. */
const SMALL = 0.6;
const ARC = 46;

/** The way from its place on the card to the middle of the button, in an arc. */
export function pathOf(from: Box, to: Box) {
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const small = Math.min(1, (Math.min(to.width, to.height) * SMALL) / from.width);
  const step = (part: number, up: number, scale: number) => `translate(${dx * part}px, ${dy * part - up}px) scale(${scale})`;
  return [
    { transform: step(0, 0, 1), opacity: 1, offset: 0, easing: "ease-out" },
    { transform: step(0.4, ARC, (1 + small) / 2), opacity: 1, offset: 0.45, easing: "ease-in" },
    { transform: step(1, 0, small), opacity: 1, offset: 0.9, easing: "linear" },
    { transform: step(1, 0, small), opacity: 0, offset: 1 },
  ];
}

/** The button takes it with a little hop. */
export const HOP = [
  { translate: "0 0", scale: 1 },
  { translate: "0 -5px", scale: 1.09, offset: 0.35 },
  { translate: "0 0", scale: 0.97, offset: 0.7 },
  { translate: "0 0", scale: 1 },
];

/**
 * Lets the stickers of a card that is leaving fly into the book. They are
 * copies, on top of everything and in nobody's way: the game and the next card
 * do not wait for them, and each is taken away once it is there, or soon after
 * whatever becomes of its flight.
 */
export function flyIntoBook(leaving?: Element | null): void {
  const button = document.querySelector<HTMLElement>(".hud .pill");
  if (!leaving || !button || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const to = button.getBoundingClientRect();
  if (to.width === 0) return;

  // All are measured before anything is changed: the page is laid out once.
  const won = [...leaving.querySelectorAll<HTMLElement>("[data-won]")].slice(0, MOST).map((sticker) => ({ sticker, from: sticker.getBoundingClientRect(), edge: getComputedStyle(sticker).borderWidth }));
  won.forEach(({ sticker, from, edge }, index) => {
    if (from.width === 0) return;
    const copy = sticker.cloneNode(true) as HTMLElement;
    copy.className = "badge badge--flying";
    copy.inert = true;
    Object.assign(copy.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, borderWidth: edge });
    sticker.style.visibility = "hidden";
    document.body.append(copy);
    const delay = index * APART_MS;
    const flight = copy.animate(pathOf(from, to), { duration: FLIGHT_MS, delay, fill: "both" });
    flight.onfinish = () => {
      copy.remove();
      button.animate(HOP, { duration: 420, easing: "ease-out" });
    };
    window.setTimeout(() => copy.remove(), delay + FLIGHT_MS + 400);
  });
}

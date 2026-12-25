/** Every window the game may be played in, and what always stands in it: the count, Pause, the stick and Milo's own buttons. For tests of what else fits on the screen. */
import { pixels, rulesAt, type StyleRule } from "./styles";

/** Where something is on the screen, in pixels from its top left corner. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** What the screen itself keeps free at its rim, in pixels: a notch, and the bar at its foot. */
export type Rim = Readonly<Box>;
export const PLAIN: Rim = { left: 12, top: 12, right: 12, bottom: 12 };
/** Without a notch, and with one: only long phones have that. */
export const rims = (wide: number, high: number): Rim[] => {
  if (wide >= Math.max(780, 1.9 * high)) return [PLAIN, { left: 47, top: 12, right: 47, bottom: 21 }];
  return high >= Math.max(780, 1.9 * wide) ? [PLAIN, { left: 12, top: 47, right: 12, bottom: 21 }] : [PLAIN];
};

/** The count at its widest and Pause, with the edge they stand on, as measured. */
export const COUNT = { wide: 220, high: 60 + 5 };
/** With a keyboard: how high up "Talk to ..." reaches, over the card of keys, from where the screen may be used. */
export const TALK_KEYS = 155;

/** Every window from the smallest phone to a big desktop, a step at a time and at every edge where a layout changes. */
export const WINDOWS = [320, 340, 350, 352, 360, 375, 390, 412, 430, 480, 540, 568, 600, 640, 667, 690, 700, 740, 767, 768, 800, 832, 844, 895, 896, 932, 960, 1024, 1180, 1280, 1440, 1920].flatMap((wide) =>
  [304, 320, 360, 375, 390, 414, 416, 417, 430, 496, 497, 540, 560, 568, 600, 620, 623, 624, 640, 667, 700, 720, 768, 844, 900, 932, 1024, 1080, 1180, 1366]
    // Nobody has a window that is little in both ways, nor a strip of one.
    .filter((high) => (high > wide ? high >= 560 && high <= 2.4 * wide : wide >= 568 && high >= 0.4 * wide - 60))
    .map((high) => [wide, high] as const),
);

/** Every window, by touch and with keys, and with a notch where there may be one. */
export function* everywhere(hands: readonly boolean[] = [true, false]) {
  for (const [wide, high] of WINDOWS) for (const touch of hands) for (const rim of rims(wide, high)) {
    yield { wide, high, touch, rim, name: `${wide}x${high} ${touch ? "by touch" : "with keys"}${rim === PLAIN ? "" : " beside a notch"}` };
  }
}

/** Whether one thing stands over another. */
export const over = (a: Box, b: Box) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;

/** The count, Pause, and Milo's own controls for touch (see PlayControls). `rules` are those of hud.css for this window. */
export function whatIsAlwaysThere(rules: readonly StyleRule[], wide: number, high: number, rim: Rim, count = COUNT.wide) {
  const says = rulesAt(rules, wide, high);
  const stickSize = pixels(says[".ui"]["--stick-size"], wide, high);
  const foot = high - rim.bottom - 9.6;
  const stick: Box = { left: rim.left + 12, right: rim.left + 12 + stickSize, top: foot - 8 - stickSize, bottom: foot - 8 + 4 };
  const jump: Box = { left: wide - rim.right - 9.6 - 92, right: wide - rim.right - 9.6, top: foot - 92, bottom: foot + 8 };
  const straight = says[".pad__actions"]["flex-direction"] === "column";
  const talk: Box = straight
    ? { left: jump.left + 10, right: jump.right - 10, top: jump.top - 9.6 - 72, bottom: jump.top - 9.6 + 8 }
    : { left: jump.left - 12.8 - 72, right: jump.left - 12.8, top: foot - 68 - 72, bottom: foot - 68 + 8 };
  const pause: Box = { left: wide - rim.right - 60, right: wide - rim.right, top: rim.top, bottom: rim.top + COUNT.high };
  const counter: Box = { left: rim.left, right: rim.left + count, top: rim.top, bottom: rim.top + COUNT.high };
  return { stick, jump, talk, pause, counter };
}

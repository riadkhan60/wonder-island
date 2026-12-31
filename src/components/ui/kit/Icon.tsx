import type { ReactNode } from "react";
import { cx } from "./cx";

/**
 * The game's own line of chunky, single-colour symbols. They take the colour
 * of the text around them, so they work on every button.
 */
export type IconName =
  | "play"
  | "pause"
  | "close"
  | "check"
  | "next"
  | "back"
  | "everyone"
  | "home"
  | "gear"
  | "music"
  | "sound"
  | "talk"
  | "picture"
  | "restart"
  | "undo"
  | "jump"
  | "book"
  | "stories"
  | "expand"
  | "family"
  | "look"
  | "find"
  | "leaf"
  | "balloon"
  | "lock"
  | "can"
  | "lantern"
  | "castle"
  | "sprout"
  | "spade"
  | "jug"
  | "birdhouse"
  | "rocket"
  | "clam"
  | "kite"
  | "cable"
  | "flag"
  | "kartIn"
  | "kartOut"
  | "brush"
  | "diggerIn"
  | "diggerOut"
  | "engineIn"
  | "engineOut"
  | "bell"
  | "swimUp"
  | "scoop"
  | "brickAdd"
  | "brickTake"
  | "net"
  | "boatIn"
  | "boatOut"
  | "stake"
  | "racerIn"
  | "racerOut"
  | "windKey"
  | "tube"
  | "wingsIn"
  | "wingsOut"
  | "ponyIn"
  | "ponyOut"
  | "shutters"
  | "bubble"
  | "bubbleDown"
  | "pump"
  | "ballIn"
  | "ballOut"
  | "slide"
  | "carousel"
  | "putDown"
  | "hopOff"
  | "planeIn"
  | "planeOut"
  | "chute"
  | "pinwheel"
  | "loop"
  | "parcel"
  | "camera"
  | "hooray"
  | "line"
  | "heart"
  | "star"
  | "smile"
  | "ring"
  | "hug"
  | "less"
  | "more";

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** Filled shapes get a matching outline so their corners come out soft and round. */
const soft = { fill: "currentColor", stroke: "currentColor", strokeLinejoin: "round", strokeWidth: 3 } as const;

/** Milo's kart from the side, facing right and low to the ground: the big back wheel, the seat's back, the steering wheel and the nose. */
const kart = (
  <>
    <path d="M2.2 20.4c0-1.3 1-2.3 2.3-2.3h5.4l1.9 2.7h7.9l7.4-2.5c1.5-.5 3 .6 3 2.2v3.4H2.2Z" {...soft} strokeWidth={2} />
    <path d="M6.9 18.1 8.6 11.6" {...stroke} strokeWidth={3.8} />
    <path d="M20.6 19.4 22.7 14M20.7 13.2 25.6 15.2" {...stroke} strokeWidth={2.9} />
    <circle cx="7.6" cy="25.4" r="5" fill="currentColor" />
    <circle cx="7.6" cy="25.4" r="1.9" fill="var(--icon-cut, #fff)" />
    <circle cx="25.2" cy="25.8" r="4.4" fill="currentColor" />
    <circle cx="25.2" cy="25.8" r="1.7" fill="var(--icon-cut, #fff)" />
  </>
);

/** The town's digger from the side, facing right: its tracks on three wheels, its cab at the back with a window, and its arm reaching out in front to the bucket. */
const digger = (
  <>
    <rect x="2.4" y="23.8" width="19.6" height="6" rx="3" fill="currentColor" />
    <circle cx="6" cy="26.8" r="1.4" fill="var(--icon-cut, #fff)" />
    <circle cx="12.2" cy="26.8" r="1.4" fill="var(--icon-cut, #fff)" />
    <circle cx="18.4" cy="26.8" r="1.4" fill="var(--icon-cut, #fff)" />
    <path
      fillRule="evenodd"
      d="M4 22.4V14.8c0-.9.7-1.6 1.6-1.6h5.8c.9 0 1.6.7 1.6 1.6v3.6h5.4c.9 0 1.6.7 1.6 1.6v2.4ZM6.4 15.6v3.2h4.2v-3.2Z"
      {...soft}
      strokeWidth={1.4}
    />
    <path d="M17.6 18.6 22.4 9.4 27.4 16.4" {...stroke} strokeWidth={3} />
    <path d="M24.2 16.8h6.4c.2 3.4-1.4 5.6-4.8 6.2Z" {...soft} strokeWidth={1.6} />
  </>
);

/** The fair's big clear ball: round, with one of its open windows in the middle, and bars from the window's rim to its edge. */
const bigBall = (
  <>
    <circle cx="16" cy="21.6" r="8.4" {...stroke} strokeWidth={2.8} />
    <circle cx="16" cy="21.6" r="3.2" {...stroke} strokeWidth={2.2} />
    <path d="M16 13.6v4.400M16 25.200v4.400M8 21.6h4.400M19.600 21.6h4.400" {...stroke} strokeWidth={2.2} />
  </>
);

/** A pop-up book: open, with a bunny standing up out of its fold. */
const popUpBook = (
  <>
    <path d="M13.3 9.6C12 7.6 11.3 5.2 11.9 3.4M18.7 9.6C20 7.6 20.7 5.2 20.1 3.4" {...stroke} strokeWidth={3.2} />
    <circle cx="16" cy="12.8" r="5.3" fill="currentColor" />
    <circle cx="13.9" cy="12.6" r="1.1" fill="var(--icon-cut, #fff)" />
    <circle cx="18.1" cy="12.6" r="1.1" fill="var(--icon-cut, #fff)" />
    <path d="M3 17.2c4.6-1.2 9.4-.7 13 2 3.6-2.7 8.4-3.2 13-2v10.4c-4.6-1.1-9.4-.6-13 1.9-3.6-2.5-8.4-3-13-1.9Z" fill="currentColor" stroke="var(--icon-cut, #fff)" strokeWidth={1.7} strokeLinejoin="round" />
    <path d="M16 21.6v5.4" fill="none" stroke="var(--icon-cut, #fff)" strokeWidth={1.5} strokeLinecap="round" />
  </>
);

/** A building brick seen from a corner, its top face light, low on the left: room is left over it for a plus or a minus. */
const brick = (
  <>
    <path d="M1.8 20 7 14.8h12.6v8l-5.2 5.2H1.8Z" {...soft} strokeWidth={1.6} />
    <path d="M8 16.2h8.4l-2.6 2.6H5.4Z" fill="var(--icon-cut, #fff)" />
    <path d="M14.4 21.4v5.2" fill="none" stroke="var(--icon-cut, #fff)" strokeWidth={1.3} strokeLinecap="round" />
  </>
);

/** Milo's steam engine from the side: a boiler with its funnel, an open cab and two big wheels. */
const engine = (
  <>
    <path d="M10.5 15.4h15.8c1.3 0 2.3 1 2.3 2.3v4.4H3.4v-7.8h7.1Z" {...soft} strokeWidth={2} />
    <path d="M23.4 15v-4.6M21.2 10h4.4" {...stroke} strokeWidth={3} />
    <circle cx="9.4" cy="25" r="4.4" fill="currentColor" />
    <circle cx="9.4" cy="25" r="1.6" fill="var(--icon-cut, #fff)" />
    <circle cx="22.4" cy="25" r="4.4" fill="currentColor" />
    <circle cx="22.4" cy="25" r="1.6" fill="var(--icon-cut, #fff)" />
  </>
);

/** Milo's hover racer from the side, facing right: the soft ring round it, the tub inside, the key at its back, and the light it floats on. */
const racer = (
  <>
    <path d="M8.6 17.6V15c0-.8.6-1.4 1.4-1.4h1.2l1.8 2.7h8.2l4.8-1.7c1-.3 1.9.4 1.9 1.4v1.6Z" {...soft} strokeWidth={1.6} />
    <rect x="6.4" y="18.8" width="24" height="5.4" rx="2.7" fill="currentColor" />
    <path d="M6.4 21.5H4" {...stroke} strokeWidth={2.2} />
    <circle cx="3.1" cy="18.9" r="1.7" {...stroke} strokeWidth={1.8} />
    <circle cx="3.1" cy="24.1" r="1.7" {...stroke} strokeWidth={1.8} />
    <path d="M10.6 27.3h15.6M14.2 30.3h8.4" {...stroke} strokeWidth={2} />
  </>
);

/** Milo's boat from the side on its waves, facing right, with its pennant. */
const boat = (
  <>
    <path d="M3 18.6h26c-1 4.6-3.2 7-6.6 7H9.400C5.8 25.6 3.8 23.2 3 18.600Z" {...soft} strokeWidth={2} />
    <path d="M2.6 29.600q2.3-2 4.6 0t4.5 0 4.5 0 4.5 0 4.5 0 4.4 0" {...stroke} strokeWidth={2} />
    <path d="M25 17V8.500l-5 2.6 5 2.2" {...stroke} strokeWidth={2.2} />
  </>
);

/** Domino from the side, low in the picture: her head up at the right, with an ear, and a tail at the left. */
const pony = (
  <>
    <path d="M9 20.4h11" {...stroke} strokeWidth={7.4} />
    <path d="M7.4 22v7.2M11.8 23v6.2M18.2 23v6.2M22.2 21.4v7.8" {...stroke} strokeWidth={3} />
    <path d="M21.4 19.4 25.4 12.2" {...stroke} strokeWidth={5.6} />
    <path d="M25.4 12.2l3.6 2.8" {...stroke} strokeWidth={4.6} />
    <path d="M24.7 10.6l.3-3.2" {...stroke} strokeWidth={2.6} />
    <path d="M5.8 19.6c-2.7.8-3.3 3.4-2.9 6.4" {...stroke} strokeWidth={2.8} />
  </>
);

/** Shimmer the dragonfly from the side, low in the picture: two wings up, a round head and a long tail. */
const dragonfly = (
  <>
    <path d="M3 25.8h13" {...stroke} strokeWidth={3.6} />
    <ellipse cx="18.5" cy="25.2" rx="5.6" ry="3.8" fill="currentColor" />
    <circle cx="25.6" cy="23.6" r="4" fill="currentColor" />
    <circle cx="26.6" cy="22.8" r="1.2" fill="var(--icon-cut, #fff)" />
    <path d="M17 21.5 9.5 14.5M20.5 21.2 23.5 14.5" {...stroke} strokeWidth={3.6} />
  </>
);

/** Milo's plane from the side, low in the picture and facing right: her tail up at the left, the wing across her, her propeller and her wheels. */
const plane = (
  <>
    <path d="M5 21.4 3 14.2h2.8l4 5h12.4c2.8 0 4.6 1.6 4.6 3.4s-1.8 3.4-4.6 3.4H12c-3.4 0-5.6-1.6-7-4.6Z" {...soft} strokeWidth={2} />
    <path d="M11.6 23h7.6" {...stroke} stroke="var(--icon-cut, #fff)" strokeWidth={2.2} />
    <path d="M29.4 17.6v9.8" {...stroke} strokeWidth={2.6} />
    <circle cx="20.6" cy="29.2" r="2.3" fill="currentColor" />
    <circle cx="11.8" cy="29.2" r="2.3" fill="currentColor" />
  </>
);

const ICONS: Record<IconName, ReactNode> = {
  play: <path d="M12 8.5 25 16 12 23.5Z" {...soft} strokeWidth={5} />,
  pause: (
    <>
      <rect x="7.5" y="6" width="6.5" height="20" rx="3.25" fill="currentColor" />
      <rect x="18" y="6" width="6.5" height="20" rx="3.25" fill="currentColor" />
    </>
  ),
  close: <path d="M9 9 23 23M23 9 9 23" {...stroke} strokeWidth={5} />,
  check: <path d="M7 17.5 13.5 23.5 25 10" {...stroke} strokeWidth={5} />,
  next: <path d="M7 16H24M17 8.5 24.5 16 17 23.5" {...stroke} strokeWidth={5} />,
  back: <path d="M25 16H8M15 8.5 7.5 16 15 23.5" {...stroke} strokeWidth={5} />,
  // Four animals, each with its two ears.
  everyone: (
    <g fill="currentColor">
      {[8.8, 23.2].flatMap((x) =>
        [10.4, 24.4].map((y) => (
          <g key={`${x} ${y}`}>
            <circle cx={x} cy={y} r="5.1" />
            <circle cx={x - 3.9} cy={y - 4.5} r="2.3" />
            <circle cx={x + 3.9} cy={y - 4.5} r="2.3" />
          </g>
        )),
      )}
    </g>
  ),
  home: (
    <>
      <path d="M4.5 15.5 16 5.5 27.5 15.5" {...stroke} strokeWidth={4.5} />
      <path
        fillRule="evenodd"
        fill="currentColor"
        d="M8.5 15.5 16 9l7.5 6.5V25a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2ZM13.5 19.5V27h5v-7.5Z"
      />
    </>
  ),
  gear: (
    <>
      <circle cx="16" cy="16" r="10.2" {...stroke} strokeLinecap="butt" strokeWidth={6} strokeDasharray="4.4 3.61" />
      <path
        fillRule="evenodd"
        fill="currentColor"
        d="M16 7.3a8.7 8.7 0 1 0 0 17.4 8.7 8.7 0 0 0 0-17.4Zm0 5.1a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2Z"
      />
    </>
  ),
  music: (
    <>
      <path d="M12.5 22.5V8.2l12-3v14.3" {...stroke} strokeWidth={3.6} />
      <ellipse cx="9.2" cy="22.8" rx="4.3" ry="3.5" fill="currentColor" />
      <ellipse cx="21.2" cy="19.8" rx="4.3" ry="3.5" fill="currentColor" />
    </>
  ),
  sound: (
    <>
      <path d="M5.5 13h4.5l6.5-5.5v17L10 19H5.5Z" {...soft} />
      <path d="M21.5 12a6 6 0 0 1 0 8M25 8.3a11 11 0 0 1 0 15.4" {...stroke} strokeWidth={3.2} />
    </>
  ),
  talk: (
    <>
      <path d="M7 6.5h18a3.5 3.5 0 0 1 3.5 3.5v9a3.5 3.5 0 0 1-3.5 3.5H16.5L10 27.5v-5H7A3.5 3.5 0 0 1 3.5 19v-9A3.5 3.5 0 0 1 7 6.5Z" {...soft} strokeWidth={2} />
      <g fill="var(--icon-cut, #fff)">
        <circle cx="10.5" cy="14.5" r="2.1" />
        <circle cx="16" cy="14.5" r="2.1" />
        <circle cx="21.5" cy="14.5" r="2.1" />
      </g>
    </>
  ),
  picture: (
    <>
      <rect x="4.5" y="6.5" width="23" height="19" rx="4.5" {...stroke} strokeWidth={3.4} />
      <circle cx="11.5" cy="13" r="2.6" fill="currentColor" />
      <path d="M7.5 22.5 14 16l4.5 4.5 2.5-2.5 4.5 4.5Z" {...soft} strokeWidth={2} />
    </>
  ),
  restart: (
    <>
      <path d="M24.5 16.5a8.5 8.5 0 1 1-3-6.5" {...stroke} strokeWidth={4.2} />
      <path d="M22.5 4.5v6.5H16" {...stroke} strokeWidth={4.2} />
    </>
  ),
  // Out and back to where it came from: what was put down last is taken up again.
  undo: <path d="M11.5 6 5 12.5l6.5 6.5M6 12.5h12.5a7 7 0 0 1 0 14H12" {...stroke} strokeWidth={4.2} />,
  jump: <path d="M16 6 25.5 16.5H20V24a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-7.5H6.5Z" {...soft} />,
  // The jump arrow under the sea, with bubbles rising beside it: holding the button paddles Milo upwards.
  swimUp: (
    <>
      <path d="M12.5 6 21 15.5h-4.5V24a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-8.5H4Z" {...soft} />
      <circle cx="25.2" cy="22.6" r="2.8" {...stroke} strokeWidth={2.2} />
      <circle cx="26.4" cy="14" r="2" {...stroke} strokeWidth={2} />
      <circle cx="23.8" cy="7.4" r="1.5" fill="currentColor" />
    </>
  ),
  book: (
    <>
      <path d="M5 8.5a3 3 0 0 1 3-3h6.5v20H8a3 3 0 0 0-3 2Z" {...soft} strokeWidth={2} />
      <path d="M27 8.5a3 3 0 0 0-3-3h-6.5v20H24a3 3 0 0 1 3 2Z" {...soft} strokeWidth={2} />
    </>
  ),
  stories: popUpBook,
  expand: <path d="M6 12.5V6h6.5M19.5 6H26v6.5M26 19.5V26h-6.5M12.5 26H6v-6.5" {...stroke} strokeWidth={4.4} />,
  family: (
    <>
      <circle cx="11" cy="9.5" r="4.7" fill="currentColor" />
      <path d="M3.5 26.5V22a7.5 7.5 0 0 1 15 0v4.5Z" fill="currentColor" />
      <circle cx="23.3" cy="14.8" r="3.4" fill="currentColor" />
      <path d="M17.8 26.5v-2.3a5.5 5.5 0 0 1 11 0v2.3Z" fill="currentColor" />
    </>
  ),
  look: (
    <>
      <circle cx="16" cy="16" r="4" fill="currentColor" />
      <path d="M9 10.5 3.5 16 9 21.5M23 10.5 28.5 16 23 21.5" {...stroke} strokeWidth={4} />
    </>
  ),
  // A glass to look for somebody with.
  find: (
    <>
      <circle cx="13" cy="13" r="8.4" {...stroke} strokeWidth={4.2} />
      <path d="m19.6 19.6 7.2 7.2" {...stroke} strokeWidth={5.6} />
    </>
  ),
  leaf: <path d="M6 26C5 14 12 6 26 6c1 13-6 20-17 19.5M6 26l9-9" {...stroke} strokeWidth={3.6} />,
  // A hot-air balloon: the envelope with one dark stripe down the middle, two ropes and the basket.
  balloon: (
    <>
      <path
        d="M16 3.2c-5.9 0-10 4-10 8.9 0 4.2 3.2 7.2 6 9.4h8c2.8-2.2 6-5.2 6-9.4 0-4.9-4.1-8.9-10-8.9Z"
        {...stroke}
        strokeWidth={2.8}
      />
      <path d="M16 3.2c-2.5 2.7-3.7 5.6-3.7 8.9 0 3.2 1 6.3 2 9.4h3.4c1-3.1 2-6.2 2-9.4 0-3.3-1.2-6.2-3.7-8.9Z" fill="currentColor" />
      <path d="M12.8 22.5l0.9 2.5M19.2 22.5l-0.9 2.5" {...stroke} strokeWidth={2} />
      <rect x="12.2" y="25" width="7.6" height="4.8" rx="1.5" fill="currentColor" />
    </>
  ),
  lock: (
    <>
      <path d="M10.5 14v-3.5a5.5 5.5 0 0 1 11 0V14" {...stroke} strokeWidth={3.6} />
      <rect x="6.5" y="13.5" width="19" height="14" rx="3.8" fill="currentColor" />
    </>
  ),
  // The helping jobs, one picture each: what Milo does them with, or what he makes.
  // A watering can with its handle over the top, the spout up to the right, and two drops falling.
  can: (
    <>
      <path d="M9 13.5V12a4.5 4.5 0 0 1 9 0v1.5" {...stroke} strokeWidth={3} />
      <path d="M5.5 14h14a2 2 0 0 1 2 2v8a3 3 0 0 1-3 3h-10a3 3 0 0 1-3-3Z" {...soft} strokeWidth={2} />
      <path d="M21 18.5 26.5 12.5" {...stroke} strokeWidth={3.2} />
      <path d="M24.8 10.2 29 14" {...stroke} strokeWidth={3} />
      <circle cx="28.4" cy="18.6" r="1.5" fill="currentColor" />
      <circle cx="26.2" cy="22.4" r="1.5" fill="currentColor" />
    </>
  ),
  // A lantern with a flame inside: the glass is an outline, so the flame shows through it.
  lantern: (
    <>
      <path d="M13 7a3 3 0 0 1 6 0" {...stroke} strokeWidth={2.6} />
      <rect x="9.5" y="7.5" width="13" height="3.8" rx="1.6" fill="currentColor" />
      <path d="M11 11.5h10l1 12.5H10Z" {...stroke} strokeWidth={2.6} />
      <path d="M16 13.8c2.3 2.3 3.1 4 3.1 5.6a3.1 3.1 0 0 1-6.2 0c0-1.6.8-3.3 3.1-5.6Z" fill="currentColor" />
      <rect x="8.5" y="24" width="15" height="3.8" rx="1.6" fill="currentColor" />
    </>
  ),
  // A sandcastle: two walls and a tall keep, a door, and a flag on top.
  castle: (
    <>
      <path d="M16 3.5V10" {...stroke} strokeWidth={2.2} />
      <path d="M16.8 3.6 22.5 5.6 16.8 7.6Z" {...soft} strokeWidth={1.6} />
      <path
        fillRule="evenodd"
        d="M4.5 27.5v-10h3v2h2.5v-2h3V10h2v2h2v-2h2v7.5h3v2h2.5v-2h3v10ZM14 27.5v-4a2 2 0 0 1 4 0v4Z"
        {...soft}
        strokeWidth={1.6}
      />
    </>
  ),
  // A sprout with two leaves, coming up out of a little mound of earth.
  sprout: (
    <>
      <path d="M16 25V14.5" {...stroke} strokeWidth={3} />
      <path d="M15.6 16.5C14.8 11.6 11 8.8 5.5 9.2c-.1 5.1 3.9 8 10.1 7.3Z" {...soft} strokeWidth={1.6} />
      <path d="M16.4 13.6c.7-4.5 4.4-7.1 9.6-6.7.1 4.7-3.6 7.4-9.6 6.7Z" {...soft} strokeWidth={1.6} />
      <path d="M5 27.5c2.6-3 6.4-4.6 11-4.6s8.4 1.6 11 4.6Z" {...soft} strokeWidth={1.6} />
    </>
  ),
  // A spade: a T handle, a shaft and a round-ended blade.
  spade: (
    <>
      <path d="M11.5 5h9" {...stroke} strokeWidth={3.4} />
      <path d="M16 5v11.5" {...stroke} strokeWidth={3.4} />
      <path d="M10.5 16h11v5.5a5.5 5.5 0 0 1-11 0Z" {...soft} strokeWidth={2} />
    </>
  ),
  // A pitcher tipped over to pour, its water running from the spout down to the water below. The
  // handle stands well clear of the jug, so the gap shows even on the smallest button.
  jug: (
    <>
      <g transform="translate(13 13) rotate(45) scale(0.85)">
        <path
          d="M-5 9H5C6.6 6.4 7 2.6 6.2-0.6 5.6-3 4.6-4.6 4.6-6.4L8.8-9.4H-4.8L-4.6-6.4C-4.6-4.6-5.6-3-6.2-0.6-7 2.6-6.6 6.4-5 9Z"
          {...soft}
          strokeWidth={2}
        />
        <path d="M-4.6-7C-11.5-7.5-12 2.8-6.6 3.2" {...stroke} strokeWidth={2.6} />
      </g>
      <path d="M24.2 14.4c1.2 2.6 1.4 5.6 1 8.6" {...stroke} strokeWidth={2.4} />
      <path d="M13.5 26.4c2.6-1.8 5.2-1.8 7.8 0s5.2 1.8 7.8 0" {...stroke} strokeWidth={2.6} />
    </>
  ),
  // A birdhouse hanging by its string: a pointed roof over a box with a round door in it.
  birdhouse: (
    <>
      <path d="M16 2.8v4.6" {...stroke} strokeWidth={2.4} />
      <path d="M4.6 15.6 16 7.6l11.4 8" {...stroke} strokeWidth={3.4} />
      <path
        fillRule="evenodd"
        d="M8 15.4h16v10.8a2.6 2.6 0 0 1-2.6 2.6H10.6A2.6 2.6 0 0 1 8 26.2ZM16 17.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 1 0 0-7.6Z"
        {...soft}
        strokeWidth={1.6}
      />
    </>
  ),
  // A toy rocket standing ready: a plump body with a pointed nose and a round window, a fin on each side and its fire below.
  rocket: (
    <>
      <path
        fillRule="evenodd"
        d="M16 3.4c4.4 3.6 6 8.4 6 13.2v5.2H10v-5.2c0-4.8 1.6-9.6 6-13.2ZM16 9.8a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 1 0 0-6.8Z"
        {...soft}
        strokeWidth={1.6}
      />
      <path d="M9.4 18 5.4 23.6h4Z" {...soft} strokeWidth={1.8} />
      <path d="M22.6 18l4 5.6h-4Z" {...soft} strokeWidth={1.8} />
      <path d="M16 25.4v3.8M12.2 25.4v1.8M19.8 25.4v1.8" {...stroke} strokeWidth={2.4} />
    </>
  ),
  // A clam awake: its upper shell open like a fan, its pearl in the middle, and the round lower shell under it.
  clam: (
    <>
      <path d="M5.4 17.2Q6 5.6 16 4.6Q26 5.6 26.6 17.2Z" {...stroke} strokeWidth={2.6} />
      <path d="M16 13.2V6M16 13.2 10.6 7.8M16 13.2l5.4-5.4M16 13.2 8 12.4M16 13.2l8-.8" {...stroke} strokeWidth={1.8} />
      <circle cx="16" cy="14.6" r="3.6" fill="currentColor" />
      <path d="M3.8 19.8Q4.8 28.2 16 28.2Q27.2 28.2 28.2 19.8Z" {...soft} strokeWidth={2} />
    </>
  ),
  // A kite in the breeze: a diamond with two of its panels filled in and its spars crossing, and its tail waving under it.
  kite: (
    <>
      <path d="M17 2.6 25.8 11.6 17 21.8 8.2 11.6Z" {...stroke} strokeWidth={2.6} />
      <path d="M17 2.6V11.6H8.2ZM17 11.6H25.8L17 21.8Z" {...soft} strokeWidth={1.4} />
      <path d="M17 2.6V21.8M8.2 11.6H25.8" {...stroke} strokeWidth={1.8} />
      <path d="M17 21.8c-3.8 1.4-.8 4.2-4.2 5.6s-3 1.2-5.2 2.2" {...stroke} strokeWidth={2.2} />
    </>
  ),
  // A cable car's cabin, hanging from the rope by its arm: a window band across it and a door.
  cable: (
    <>
      <path d="M3.5 8.2 28.5 3.6" {...stroke} strokeWidth={2.4} />
      <path d="M16 6v5.2" {...stroke} strokeWidth={2.6} />
      <path d="M9.6 11.2h12.8c1.6 0 2.8 1.2 2.8 2.8v10.8c0 1.6-1.2 2.8-2.8 2.8H9.6c-1.6 0-2.8-1.2-2.8-2.8V14c0-1.6 1.2-2.8 2.8-2.8Z" {...stroke} strokeWidth={2.8} />
      <path d="M9.8 14.6h12.4v4.6H9.8Z" {...soft} strokeWidth={1.4} />
      <path d="M16 19.2v8.4" {...stroke} strokeWidth={2.2} />
    </>
  ),
  // A race flag on its pole: chequered, every other square filled in, flying from the top of the pole.
  flag: (
    <>
      <path d="M8 28.4V4" {...stroke} strokeWidth={2.8} />
      <path d="M8 5.2h18v12.6H8Z" {...stroke} strokeWidth={2.2} />
      <path d="M8 5.2h4.5v4.2H8ZM17 5.2h4.5v4.2H17ZM12.5 9.4H17v4.2h-4.5ZM21.5 9.4H26v4.2h-4.5ZM8 13.6h4.5v4.2H8ZM17 13.6h4.5v4.2H17Z" fill="currentColor" />
    </>
  ),
  // Milo's kart with an arrow down into its seat: hop in.
  kartIn: (
    <>
      {kart}
      <path d="M14.6 2.4v10.2M10.2 8.4l4.4 4.4 4.4-4.4" {...stroke} strokeWidth={3.4} />
    </>
  ),
  // And with the arrow up out of the seat: hop out.
  kartOut: (
    <>
      {kart}
      <path d="M14.6 13V2.8M10.2 7.2l4.4-4.4 4.4 4.4" {...stroke} strokeWidth={3.4} />
    </>
  ),
  // A paintbrush held at a slant, its bristles down: the handle, the band round the bristles, and under it the stroke of paint it has just laid.
  brush: (
    <>
      <g transform="translate(1.6 -1.8) rotate(45 16 16)">
        <path d="M16 1v10.4" {...stroke} strokeWidth={3.6} />
        <rect x="12.6" y="12" width="6.8" height="3.4" rx="0.8" {...stroke} strokeWidth={2} />
        <path d="M12.6 17.4h6.8v2.8c0 2.6-1.3 4.4-3.4 5.6-2.1-1.2-3.4-3-3.4-5.6Z" {...soft} strokeWidth={1.6} />
      </g>
      <path d="M3.6 26.6c3.2 2.2 7 2.4 10.6.6s6.8-1.8 9.8-.2" {...stroke} strokeWidth={3} />
    </>
  ),
  // The digger with an arrow down into its cab: hop in.
  diggerIn: (
    <>
      {digger}
      <path d="M8.5 1.8v7.4M5 5.8l3.5 3.5L12 5.8" {...stroke} strokeWidth={3.2} />
    </>
  ),
  // And with the arrow up out of the cab: hop out.
  diggerOut: (
    <>
      {digger}
      <path d="M8.5 9.6V2M5 5.5 8.5 2 12 5.5" {...stroke} strokeWidth={3.2} />
    </>
  ),
  // The digger's bent arm, with its joint, and the bucket on the end over a heap of sand: Scoop.
  scoop: (
    <>
      <path d="M2.8 15.5 9 4.8 18.5 8.8" {...stroke} strokeWidth={3.6} />
      <circle cx="9" cy="4.8" r="2.3" fill="var(--icon-cut, #fff)" stroke="currentColor" strokeWidth={1.7} />
      <path d="M14.5 8.4 28.5 11.2c-.5 6.6-4.3 10.6-11.2 11.6Z" {...soft} strokeWidth={2.2} />
      <path d="M4 30.2c2.4-4 6-6 10.6-6s8.2 2 10.6 6Z" {...soft} strokeWidth={1.4} />
    </>
  ),
  // A brick with a plus over it: one more on the truck.
  brickAdd: (
    <>
      {brick}
      <path d="M25 3.5v11M19.5 9h11" {...stroke} strokeWidth={4} />
    </>
  ),
  // And with a minus: one off again.
  brickTake: (
    <>
      {brick}
      <path d="M19.5 9h11" {...stroke} strokeWidth={4} />
    </>
  ),
  // Milo's steam engine, with the same two arrows over its cab.
  engineIn: (
    <>
      {engine}
      <path d="M10.4 2.2v9M6.4 7.4l4 4 4-4" {...stroke} strokeWidth={3.2} />
    </>
  ),
  engineOut: (
    <>
      {engine}
      <path d="M10.4 11.4v-9M6.4 6.2l4-4 4 4" {...stroke} strokeWidth={3.2} />
    </>
  ),
  // A brass bell, shining.
  bell: (
    <>
      <path d="M16 5.5c5 0 7.4 3.7 7.4 8.2 0 5 2 6.6 2.8 8H5.8c.8-1.4 2.8-3 2.8-8 0-4.5 2.4-8.2 7.4-8.2Z" {...soft} strokeWidth={2.4} />
      <path d="M13 25.4a3.2 3.2 0 0 0 6 0" {...stroke} strokeWidth={2.8} />
      <path d="M26.6 4.4v4.8M24.2 6.8H29" {...stroke} strokeWidth={2.2} />
    </>
  ),
  // A fishing net with a needle of twine: mend it.
  net: (
    <>
      <path d="M4 7.500q12 4 24 0M4 7.500v13q12 8 24 0v-13" {...stroke} strokeWidth={2.6} />
      <path d="M9.5 9 25 23M16 9.7 27.5 19.500M22.5 9 7 23M16 9.7 4.5 19.5" {...stroke} strokeWidth={1.9} />
      <path d="M16 13.500v7M12.5 17h7" stroke="var(--icon-cut, #fff)" strokeWidth={5.4} strokeLinecap="round" />
      <path d="M16 13.500v7M12.5 17h7" {...stroke} strokeWidth={2.8} />
    </>
  ),
  // Milo's boat with an arrow down into it, and one up out of it.
  boatIn: (
    <>
      {boat}
      <path d="M12.5 2.400v10.800M8 8.900l4.5 4.5 4.5-4.5" {...stroke} strokeWidth={3.4} />
    </>
  ),
  boatOut: (
    <>
      {boat}
      <path d="M12.5 13.600V3M8 7.400l4.5-4.5 4.5 4.5" {...stroke} strokeWidth={3.4} />
    </>
  ),
  // A seedling tied to a straight twig, to prop it up.
  stake: (
    <>
      <path d="M21 27V5" {...stroke} strokeWidth={3} />
      <path d="M13.5 26.5C12.6 20 12.8 15 14.5 10.5" {...stroke} strokeWidth={3} />
      <path d="M13 21C8.5 21.5 5.5 19.2 5 15c4.2-.3 7.4 1.8 8 6Z" {...soft} strokeWidth={1.6} />
      <circle cx="14.8" cy="8" r="4" fill="currentColor" />
      <path d="M13.5 16.5c2.5 1.6 5 1.6 7.5 0" {...stroke} strokeWidth={2.2} />
      <path d="M6 28h20" {...stroke} strokeWidth={3} />
    </>
  ),
  // The hover racer with an arrow down into its seat, and one up out of it.
  racerIn: (
    <>
      {racer}
      <path d="M17.2 2v9M12.9 6.9l4.3 4.3 4.3-4.3" {...stroke} strokeWidth={3.4} />
    </>
  ),
  racerOut: (
    <>
      {racer}
      <path d="M17.2 11.6V2.6M12.9 6.7l4.3-4.3 4.3 4.3" {...stroke} strokeWidth={3.4} />
    </>
  ),
  // A wind-up key, standing on its shaft, with an arrow round it the way it is turned.
  windKey: (
    <>
      <circle cx="9.8" cy="8.6" r="4.7" {...stroke} strokeWidth={3.6} />
      <circle cx="22.2" cy="8.6" r="4.7" {...stroke} strokeWidth={3.6} />
      <path d="M16 9.6v12.2" {...stroke} strokeWidth={4.4} />
      <path d="M7 21.4c-.6 4 3.4 7.2 9 7.2 4.8 0 8.4-2.3 9-5.6M20.9 24.6l4.3-2 2.3 4.1" {...stroke} strokeWidth={2.8} />
    </>
  ),
  // The letter tube, bending as it climbs, with a letter on its way through it.
  tube: (
    <>
      <path d="M10.5 30V17.5c0-3.9 3.1-7 7-7H30" {...stroke} strokeLinecap="butt" strokeWidth={16.5} />
      <path d="M10.5 30.6V17.5c0-3.9 3.1-7 7-7h13.1" {...stroke} stroke="var(--icon-cut, #fff)" strokeLinecap="butt" strokeWidth={11.5} />
      <path d="M6.2 18.6h8.6v6.6H6.2Z" {...soft} strokeWidth={1.4} />
      <path d="M6.7 19.3l3.8 3 3.8-3" {...stroke} stroke="var(--icon-cut, #fff)" strokeWidth={1.4} />
      <path d="M20 10.5h6.6" {...stroke} strokeWidth={2.4} />
    </>
  ),
  // Shimmer with an arrow down onto her back: hop on.
  wingsIn: (
    <>
      {dragonfly}
      <path d="M15.5 2.2v8.6M11.3 7l4.2 4.2L19.7 7" {...stroke} strokeWidth={3.4} />
    </>
  ),
  // And over the ground she comes down to: land.
  wingsOut: (
    <g transform="translate(0 -7)">
      {dragonfly}
      <path d="M4 37h24" {...stroke} strokeWidth={3.2} />
    </g>
  ),
  // Domino with an arrow down onto her back, and one up off it.
  ponyIn: (
    <>
      {pony}
      <path d="M13 1.8v9.4M8.8 7.2l4.2 4.2 4.2-4.2" {...stroke} strokeWidth={3.4} />
    </>
  ),
  ponyOut: (
    <>
      {pony}
      <path d="M13 11.8V2.4M8.8 6.4 13 2.2l4.2 4.2" {...stroke} strokeWidth={3.4} />
    </>
  ),
  // A window with both its shutters open.
  shutters: (
    <>
      <path d="M11 6h10v18H11ZM16 6v18M11 15h10" {...stroke} strokeWidth={2.4} />
      <path d="M8.2 6.6 4 4.6v21.4l4.2-2ZM23.8 6.6 28 4.6v21.4l-4.2-2Z" {...soft} strokeWidth={2} />
      <path d="M9 28.6h14" {...stroke} strokeWidth={3} />
    </>
  ),
  // One of Esme's soap bubbles, shining; and coming down.
  bubble: (
    <>
      <circle cx="14.6" cy="17" r="10.8" {...stroke} strokeWidth={3} />
      <path d="M8.6 15.6a6.4 6.4 0 0 1 4.6-4.9" {...stroke} strokeWidth={2.8} />
      <circle cx="26.2" cy="6.6" r="3.2" {...stroke} strokeWidth={2.4} />
    </>
  ),
  bubbleDown: (
    <>
      <circle cx="16" cy="11" r="8.6" {...stroke} strokeWidth={3} />
      <path d="M11.2 10a5 5 0 0 1 3.6-3.9" {...stroke} strokeWidth={2.4} />
      <path d="M16 21v7.6M12 25.2l4 4 4-4" {...stroke} strokeWidth={3.2} />
    </>
  ),
  // A pump: its handle pulled up out of the barrel, its foot on the ground, and a hose to the round thing it is filling.
  pump: (
    <>
      <path d="M5.4 4.4h10.8M10.8 4.4v8" {...stroke} strokeWidth={3} />
      <path d="M7.6 13.200h6.400v12.400H7.6Z" {...soft} strokeWidth={2} />
      <path d="M4.4 28h12.8" {...stroke} strokeWidth={3} />
      <path d="M14.600 23.6c5.400 1 3.400-5.400 7.400-7" {...stroke} strokeWidth={2.4} />
      <circle cx="24.4" cy="11.6" r="5" fill="currentColor" />
      <path d="M22.6 10.4c.3-.9 1-1.500 1.900-1.700" fill="none" stroke="var(--icon-cut, #fff)" strokeWidth={1.5} strokeLinecap="round" />
    </>
  ),
  // The big ball with an arrow down into it: hop in.
  ballIn: (
    <>
      {bigBall}
      <path d="M16 1.900v7M12.100 5.200 16 9.100l3.900-3.900" {...stroke} strokeWidth={3.2} />
    </>
  ),
  ballOut: (
    <>
      {bigBall}
      <path d="M16 9.200V2.200M12.100 6.100 16 2.200l3.900 3.900" {...stroke} strokeWidth={3.2} />
    </>
  ),
  // The helter-skelter: its pointed roof, its tower, and the slide that winds down round it and runs out at the bottom.
  slide: (
    <>
      <path d="M15 2.6 9.600 8.800h10.800Z" {...soft} strokeWidth={2} />
      <path d="M11.200 11.200h7.600l2 16.200H9.200Z" {...soft} strokeWidth={1.6} />
      <path d="M9.600 16.200c3.600 1.900 7.400 1.500 10.400-1.200M8.800 22.600c4.200 2.200 8.600 1.700 12-1.400" fill="none" stroke="var(--icon-cut, #fff)" strokeWidth={2} strokeLinecap="round" />
      <path d="M21.400 22.400c1 3.400 3.400 5.200 7 5.200" {...stroke} strokeWidth={3} />
      <path d="M4.400 28.400h16" {...stroke} strokeWidth={2.600} />
    </>
  ),
  // The carousel: its round roof, a pony on its pole to either side, and the boards they stand on.
  carousel: (
    <>
      <path d="M16 3.400 4.400 10.400h23.200Z" {...soft} strokeWidth={2.4} />
      <path d="M16 10.400v16M9 10.400v16M23 10.400v16" {...stroke} strokeWidth={2} />
      <path d="M4.800 19.800c0-1.400 1-2.300 2.400-2.300h2.600l1.900-2.400c1.200.4 1.700 1.500 1.400 2.600l-.9 3.100c-.3 1-1.100 1.600-2.100 1.600H7.200c-1.400 0-2.400-1.100-2.400-2.600ZM18.800 21.400c0-1.400 1-2.300 2.400-2.300h2.600l1.900-2.400c1.200.4 1.700 1.500 1.400 2.600l-.9 3.100c-.3 1-1.100 1.600-2.100 1.600h-2.900c-1.400 0-2.400-1.100-2.400-2.600Z" fill="currentColor" />
      <path d="M4 28h24" {...stroke} strokeWidth={3} />
    </>
  ),
  // Down onto the ground with it.
  putDown: (
    <>
      <path d="M16 4.5v14M9.6 13 16 19.4 22.4 13" {...stroke} strokeWidth={4.4} />
      <path d="M5.5 26.8h21" {...stroke} strokeWidth={4.4} />
    </>
  ),
  // A hop over and down to the ground: get off.
  hopOff: (
    <>
      <path d="M6.400 18.400C7.400 8 19 5.600 22.400 17.600" {...stroke} strokeWidth={3.4} />
      <path d="M17.200 14.800 22.800 19.400l3.600-6.200" {...stroke} strokeWidth={3.4} />
      <path d="M4.600 27.400h22.800" {...stroke} strokeWidth={3.2} />
    </>
  ),
  // Milo's plane with an arrow down into her seat, and one up out of it.
  planeIn: (
    <>
      {plane}
      <path d="M16.4 2v10.2M12 8l4.4 4.4L20.8 8" {...stroke} strokeWidth={3.4} />
    </>
  ),
  planeOut: (
    <>
      {plane}
      <path d="M16.4 12.8V2.6M12 6.8l4.4-4.4 4.4 4.4" {...stroke} strokeWidth={3.4} />
    </>
  ),
  // An open parachute, and a rabbit on its strings: jump out.
  chute: (
    <>
      <path d="M3.6 13.8C3.6 7.4 9 2.8 16 2.8s12.4 4.6 12.4 11c-1.4-1.3-2.8-1.9-4.2-1.9s-2.800.6-4.1 1.9c-1.3-1.3-2.7-1.9-4.1-1.9s-2.800.6-4.1 1.9c-1.3-1.3-2.7-1.9-4.1-1.9s-2.800.6-4.2 1.9Z" {...soft} strokeWidth={1.6} />
      <path d="M4.2 14.6 13.4 25.4M27.8 14.6 18.6 25.4" {...stroke} strokeWidth={1.8} />
      <path d="M14.5 23.6v-4.2M17.5 23.6v-4.2" {...stroke} strokeWidth={2.3} />
      <circle cx="16" cy="26.8" r="4" fill="currentColor" />
    </>
  ),
  // The way a plane goes round a loop, and on.
  loop: (
    <>
      <path d="M2.6 26.2H8.4C17.4 26.2 20.6 18.6 19 11.6C17.4 4.6 8.8 4 6 10.2C3.4 16.4 8 26.2 17.4 26.2H20" {...stroke} strokeWidth={4} />
      <path d="M21.4 20.6 29.6 26.2 21.4 30.6Z" {...soft} strokeWidth={2} />
    </>
  ),
  // A parcel coming down under its parachute.
  parcel: (
    <>
      <path d="M4.6 12.6C4.6 6.4 9.6 2.4 16 2.4s11.4 4 11.4 10.2c-1.3-1.2-2.5-1.7-3.8-1.7s-2.5.5-3.8 1.7c-1.3-1.2-2.5-1.7-3.8-1.7s-2.5.5-3.8 1.7c-1.3-1.2-2.5-1.7-3.8-1.7s-2.5.5-3.8 1.7Z" {...soft} strokeWidth={1.6} />
      <path d="M5.2 13.4 11 20M26.8 13.4 21 20" {...stroke} strokeWidth={1.8} />
      <path d="M9.4 19.6h5.2v10.2H9.4ZM17.4 19.6h5.2v10.2h-5.2Z" {...soft} strokeWidth={1.8} />
    </>
  ),
  camera: (
    <path
      fillRule="evenodd"
      d="M5.6 8.6h4.6l2-3.2q.7-1 1.9-1h3.8q1.2 0 1.9 1l2 3.2h4.6q3.2 0 3.2 3.2v12.6q0 3.2-3.2 3.2H5.6q-3.2 0-3.2-3.2V11.8q0-3.2 3.2-3.2ZM16 11a7 7 0 1 0 0 14a7 7 0 1 0 0-14ZM16 14.2a3.8 3.8 0 1 1 0 7.6a3.8 3.8 0 1 1 0-7.6Z"
      fill="currentColor"
    />
  ),
  // What Milo calls to everybody in Friendship Field. A little one with both arms up who leaps for joy.
  hooray: (
    <>
      <circle cx="16" cy="11.4" r="4.9" fill="currentColor" />
      <path d="M12 21.4 5.2 9.6M20 21.4 26.8 9.6" {...stroke} strokeWidth={4.2} />
      <path d="M13.8 24.4 10.4 28.6M18.2 24.4 21.6 28.6" {...stroke} strokeWidth={4} />
      <path d="M12.8 19.4h6.4l-.6 5h-5.2Z" {...soft} strokeWidth={4} />
      <path d="M16 1.8v2M9.2 2.6l1.1 1.8M22.8 2.6l-1.1 1.8" {...stroke} strokeWidth={2.4} />
    </>
  ),
  // One behind the other, the first the biggest.
  line: (
    <>
      <circle cx="23.6" cy="10.8" r="4.7" fill="currentColor" />
      <path d="M16.9 26.6v-3.6a6.7 6.7 0 0 1 13.4 0v3.6Z" fill="currentColor" />
      <circle cx="12.6" cy="14.2" r="3.5" fill="currentColor" />
      <path d="M8.7 26.6v-3a4.5 4.5 0 0 1 6.6-3.9q-.6 1.5-.6 3.3v3.6Z" fill="currentColor" />
      <circle cx="4.9" cy="17.2" r="2.6" fill="currentColor" />
      <path d="M1.7 26.6v-2.4a3.5 3.5 0 0 1 5.4-2.9q-.4 1-.4 2.3v3Z" fill="currentColor" />
    </>
  ),
  heart: <path d="M16 26.4C8.5 21 4.7 17 4.7 12.2a5.9 5.9 0 0 1 11.3-2.4a5.9 5.9 0 0 1 11.3 2.4C27.3 17 23.5 21 16 26.4Z" {...soft} strokeWidth={2.6} />,
  star: <path d="M16.0 5.0L19.5 12.2L27.4 13.3L21.6 18.8L23.1 26.7L16.0 22.9L8.9 26.7L10.4 18.8L4.6 13.3L12.5 12.2Z" {...soft} strokeWidth={3} />,
  smile: (
    <>
      <circle cx="16" cy="16" r="13" fill="currentColor" />
      <g fill="var(--icon-cut, #fff)">
        <ellipse cx="11.3" cy="13" rx="2" ry="2.7" />
        <ellipse cx="20.7" cy="13" rx="2" ry="2.7" />
      </g>
      <path d="M9.4 18.8q6.6 7.4 13.2 0" fill="none" stroke="var(--icon-cut, #fff)" strokeWidth="2.8" strokeLinecap="round" />
    </>
  ),
  // Everybody in a ring, and one in the middle.
  ring: (
    <>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((turn) => (
        <circle key={turn} cx="16" cy="4.9" r="3.5" fill="currentColor" transform={`rotate(${turn} 16 16)`} />
      ))}
      <circle cx="16" cy="16" r="4.2" fill="currentColor" />
    </>
  ),
  // Two who hold each other tight, and a little heart over them.
  hug: (
    <>
      <circle cx="10.6" cy="13.8" r="4.5" fill="currentColor" />
      <circle cx="21.4" cy="13.8" r="4.5" fill="currentColor" />
      <path d="M3.6 28.2v-2.6a7 7 0 0 1 7-7h10.8a7 7 0 0 1 7 7v2.6Z" fill="currentColor" />
      <path d="M8.2 24.8q4.6 2.4 8.6-.6q3.4-2.4 7-.8" fill="none" stroke="var(--icon-cut, #fff)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M16 8.8C13.2 6.9 12 5.5 12 3.9a2.1 2.1 0 0 1 4-.9a2.1 2.1 0 0 1 4 .9c0 1.6-1.2 3-4 4.9Z" fill="currentColor" />
    </>
  ),
  // A pinwheel of four sails on its stick.
  pinwheel: (
    <>
      <path d="M16 18v11.4M11.4 29.6h9.2" {...stroke} strokeWidth={3} />
      {[18, 108, 198, 288].map((turn) => (
        <path key={turn} d="M0-1.2V-9.8Q5.4-8.6 6-4.2Q4.6-1.4 0-1.2Z" transform={`translate(16 12.4) rotate(${turn})`} {...soft} strokeWidth={1.2} />
      ))}
      <circle cx="16" cy="12.4" r="1.5" fill="var(--icon-cut, #fff)" />
    </>
  ),
  less: <path d="M7 16h18" {...stroke} strokeWidth={5.4} />,
  more: <path d="M7 16h18M16 7v18" {...stroke} strokeWidth={5.4} />,
};

interface IconProps {
  name: IconName;
  className?: string;
  /** Extra label for the rare icon that stands alone; otherwise icons are decoration. */
  title?: string;
}

export function Icon({ name, className, title }: IconProps) {
  return (
    <svg
      className={cx("icon", className)}
      viewBox="0 0 32 32"
      width="32"
      height="32"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {ICONS[name]}
    </svg>
  );
}

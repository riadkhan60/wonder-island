/**
 * How the four games on Puffin Harbour's quay are set out: where everything
 * each is played with stands this moment, worked out from the game alone;
 * where Milo stands while he plays; and what the camera looks at. Nothing
 * here knows about React.
 */
import type { ActivityGame } from "@/game/logic/activities";
import { sharesHelp, type ShareState } from "@/game/logic/fairShares";
import { shopHelp, type Coin, type ShopState, type Ware } from "@/game/logic/harbourShop";
import { berthHelp, BERTHS, type BerthState } from "@/game/logic/measureBerth";
import { CATCH, onTable, type Catch, type TallyState } from "@/game/logic/tallyCatch";
import type { ShotRuntime } from "@/game/state/runtime";
import { supportHeight, SHOP, WHARF_EAST, WHARF_WEST } from "@/game/world/harbour/layout";
import { terrainHeight } from "@/game/world/harbour/terrain";
import type { Point3 } from "@/game/world/types";
import { fitShot, type Frame } from "../town/playKit";
import { BOAT_COLOURS, WHARF_BOAT } from "./boats";
import { CATCH_TABLE, COIN_TRAY, PRICE_AT, TALLY_BOARD } from "./gamePieces";
import { SIZES } from "./landmarks";

export type QuayGame = Extract<ActivityGame, { id: "paying" | "sharing" | "mooring" | "tallying" }>;
export const isQuayGame = (game: ActivityGame): game is QuayGame => game.id === "paying" || game.id === "sharing" || game.id === "mooring" || game.id === "tallying";

/** Every kind of thing the quay's games are played with; each is drawn in one go. */
export type ThingKind = `coin-${Coin}` | `ware-${Ware}` | "price" | "tray" | "line" | `digit-${number}` | "crate" | "box" | "bow" | "middle" | "stern" | "pole" | "mark" | Catch | "pointer";

export interface Thing {
  /** Which one it is from one moment to the next, so that it can glide from where it was. */
  key: string;
  kind: ThingKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  /** Tipped down at its front, as a coin on the sloping tray is. */
  tip?: number;
  /** Leaned over to the side, as the fifth mark of a tally is. */
  lean?: number;
  size?: number;
  /** For a rope: how long it is. */
  long?: number;
  colour?: string;
  /** Where it comes from when it first shows, if not from where it stands. */
  from?: Point3;
}

const NORTH = Math.PI;

// ---------------------------------------------------------------------------
// The shop
// ---------------------------------------------------------------------------

const COUNTER = { x: SHOP.x, y: SHOP.y + SIZES.shop.counter.top, z: SHOP.z - SIZES.shop.counter.out } as const;
/** The coins lie on a sloping tray in two rows of six, from the child's left to their right. The child looks south, so their left is east. */
const TIP = COIN_TRAY.slope;
const TRAY = { x: COUNTER.x - 0.72, y: COUNTER.y, z: COUNTER.z } as const;
const COIN_ROW = { first: 0.2, step: 0.37, count: 6, rows: [-0.19, 0.21] } as const;

/** Where a coin lies on the tray, by its place in the order they were put there. */
function onTray(index: number): Point3 {
  const along = COIN_ROW.rows[Math.floor(index / COIN_ROW.count)];
  return { x: COUNTER.x + COIN_ROW.first - (index % COIN_ROW.count) * COIN_ROW.step, y: COUNTER.y + COIN_TRAY.middle + along * Math.sin(TIP), z: COUNTER.z + along * Math.cos(TIP) };
}

function digits(key: string, number: number, at: Point3, size: number, yaw: number): Thing[] {
  const text = String(number);
  const wide = size * 0.62;
  return text.split("").map((digit, i) => {
    // Read from the reader's left to their right, whichever way it looks.
    const along = (i - (text.length - 1) / 2) * wide;
    return { key: `${key}-${i}`, kind: `digit-${Number(digit)}`, x: at.x + Math.cos(yaw) * along, y: at.y, z: at.z - Math.sin(yaw) * along, yaw, size };
  });
}

function shopThings(state: ShopState): Thing[] {
  const turn = state.dealt.length;
  const { x, y, z } = COUNTER;
  const left = x + 1.5;
  const things: Thing[] = [
    { key: "tray", kind: "tray", ...TRAY, yaw: NORTH },
    { key: `ware-${turn}`, kind: `ware-${state.ware}`, x: x + 0.86, y, z: z - 0.05, yaw: NORTH },
    { key: "price", kind: "price", x: left, y, z: z + 0.12, yaw: NORTH },
    ...digits(`price-${turn}`, state.price, { x: left, y: y + PRICE_AT[1], z: z + 0.12 - PRICE_AT[2] - 0.01 }, 0.4, NORTH),
  ];
  // In the last round, the coin the customer has handed over lies under the price.
  if (state.paid !== null) things.push({ key: `paid-${turn}`, kind: `coin-${state.paid}`, x: left, y: y + 0.09, z: z - 0.28, yaw: NORTH, tip: TIP, size: 1.1 });
  state.counter.forEach((coin, i) => {
    things.push({
      key: `coin-${turn}-${i}-${coin}`,
      kind: `coin-${coin}`,
      ...onTray(i),
      yaw: NORTH,
      tip: TIP,
      from: { x: x + 0.2, y: y + 0.5, z: z - 1 },
    });
  });
  const help = shopHelp(state);
  if (help === "back" && state.counter.length) {
    const last = onTray(state.counter.length - 1);
    things.push({ key: "pointer", kind: "pointer", ...last, y: last.y + 0.22, size: 0.5 });
  }
  return things;
}

// ---------------------------------------------------------------------------
// Fair shares
// ---------------------------------------------------------------------------

/** The boats lie side by side off the west wharf, their bows to the bay. */
const SHARE = { x: WHARF_WEST.x, z: 18.5, apart: 4.4, crate: 0.72, long: 4 } as const;
/** The crates that wait on the wharf: so many in a row, so far apart, the first row right behind the kerb. */
const PILE = { row: 8, apart: 0.84, rows: [22.85, 23.67] } as const;
const wharfTop = WHARF_WEST.startHeight;
const TIED: readonly string[] = [BOAT_COLOURS.teacup, "#ef7f6c", BOAT_COLOURS.custard, BOAT_COLOURS.plum];

export const shareBoatX = (index: number, count: number) => SHARE.x + (index - (count - 1) / 2) * SHARE.apart;

/** The water the boats of Fair Shares lie on, where a tap puts a crate in the boat under it. */
export const SHARE_WATER = { x: SHARE.x, y: 0.7, z: SHARE.z, width: SHARE.apart * 4 + 1, depth: SHARE.long + 0.6 } as const;

/** The boat a tap at `x` on that water is meant for, or -1 when it is beside them all. */
export function boatTapped(count: number, x: number): number {
  const index = Math.floor((x - SHARE.x) / SHARE.apart + count / 2);
  return index >= 0 && index < count ? index : -1;
}

/** A boat so many lengths long, from its stern to its bow. */
function boatThings(key: string, lengths: number, stern: Point3, yaw: number, unit: number, colour: string): Thing[] {
  return Array.from({ length: lengths }, (_, i) => {
    const along = (i + 0.5) * unit;
    return { key: `${key}-${i}`, kind: i === 0 ? "stern" : i === lengths - 1 ? "bow" : "middle", x: stern.x + Math.sin(yaw) * along, y: stern.y, z: stern.z + Math.cos(yaw) * along, yaw, size: unit, colour } as Thing;
  });
}

function shareThings(state: ShareState): Thing[] {
  const turn = state.dealt.length;
  const count = state.boats.length;
  const things: Thing[] = [];
  const spare = (i: number, of: number): Point3 => {
    const row = Math.floor(i / PILE.row);
    const inRow = Math.min(PILE.row, of - row * PILE.row);
    return { x: SHARE.x + ((i % PILE.row) - (inRow - 1) / 2) * PILE.apart, y: wharfTop, z: PILE.rows[row] };
  };
  for (let i = 0; i < state.left; i++) things.push({ key: `spare-${turn}-${i}`, kind: "crate", ...spare(i, state.left), size: SHARE.crate });
  state.boats.forEach((crates, b) => {
    const x = shareBoatX(b, count);
    things.push(...boatThings(`boat-${turn}-${b}`, SHARE.long, { x, y: 0, z: SHARE.z + SHARE.long / 2 }, NORTH, 1, TIED[b]));
    for (let i = 0; i < crates; i++) {
      // Three pairs along the boat, from behind its cabin forward.
      things.push({
        key: `load-${turn}-${b}-${i}`,
        kind: "crate",
        x: x + (i % 2 ? 0.39 : -0.39),
        y: WHARF_BOAT.floor,
        z: SHARE.z + 0.66 - Math.floor(i / 2) * 0.62,
        yaw: Math.PI,
        size: SHARE.crate,
        from: { x: SHARE.x, y: wharfTop + 1, z: PILE.rows[0] },
      });
    }
  });
  const help = sharesHelp(state);
  if (state.phase === "play" && state.step === "share") {
    const at = help && (help.do === "load" || help.do === "unload") ? help.boat : state.at;
    things.push({ key: "pointer", kind: "pointer", x: shareBoatX(at, count), y: 1.7, z: SHARE.z, size: 0.9 });
  }
  return things;
}

// ---------------------------------------------------------------------------
// Measure the berth
// ---------------------------------------------------------------------------

/**
 * One crate's length; where the boats lie, the nearest to the wharf first;
 * and how far on the near side of a boat's middle the rows float: crates
 * right beside it, and the boxes of the last round beside the crates. They
 * lie low in the water, as the boat does: laid on the wharf they would be so
 * much nearer to the child's eye that a row as long as the boat looked longer.
 */
const BERTH = { x: WHARF_EAST.x, unit: 1.15, boats: [18.6, 15.45], rows: [1.45, 2.31], afloat: -0.25 } as const;
/** The poles stand in the water at the front of the rows, each with a rope to its end of the boat: how far in front, how far down, and how high the rope is tied. */
const POLE = { front: 0.52, foot: -0.4, tie: 0.72 } as const;

/** Where every boat's stern and every row begin: so that the longest lies in the middle of the wharf's edge. */
export const berthStart = (boats: readonly number[]) => BERTH.x - (Math.max(...boats) * BERTH.unit) / 2;

function berthThings(state: BerthState): Thing[] {
  const turn = state.dealt.length;
  const start = berthStart(state.boats);
  const things: Thing[] = [];
  state.boats.forEach((lengths, b) => {
    things.push(...boatThings(`boat-${turn}-${b}`, lengths, { x: start, y: 0, z: BERTH.boats[b] }, Math.PI / 2, BERTH.unit, [BOAT_COLOURS.teacup, "#ef7f6c"][b]));
  });
  const now = state.boats[state.boat];
  // The row being laid: its middle, so far on the near side of the boat.
  const laying = BERTH.boats[state.boat] + BERTH.rows[state.round === 3 ? 1 : 0];
  for (const [i, x] of [start, start + now * BERTH.unit].entries()) {
    const z = laying + POLE.front;
    things.push({ key: `pole-${i}`, kind: "pole", x, y: POLE.foot, z });
    // A rope from the pole straight across to that end of the boat, so that it is plain which end the pole stands for.
    const down = POLE.tie - WHARF_BOAT.rim * BERTH.unit;
    const across = z - BERTH.boats[state.boat];
    things.push({ key: `line-${i}`, kind: "line", x, y: POLE.tie, z, yaw: NORTH, tip: Math.atan2(down, across), long: Math.hypot(down, across) });
  }
  const row = (key: string, kind: "crate" | "box", count: number, z: number) => {
    const long = kind === "crate" ? BERTH.unit : BERTH.unit / BERTHS.boxes;
    for (let i = 0; i < count; i++) {
      const x = start + (i + 0.5) * long;
      things.push({ key: `${key}-${turn}-${i}`, kind, x, y: BERTH.afloat, z, size: BERTH.unit, from: { x, y: BERTH.afloat + 1.6, z } });
    }
  };
  if (state.round === 3) {
    row("known", "crate", state.boats[0], BERTH.boats[0] + BERTH.rows[0]);
    row("laid-0", "box", state.laid, laying);
  } else {
    // A boat that has been measured keeps its row while the next is measured, so that the two can be seen together.
    state.boats.forEach((_, b) => {
      const count = b === state.boat ? state.laid : (state.measured[b] ?? 0);
      if (b <= state.boat) row(`laid-${b}`, "crate", count, BERTH.boats[b] + BERTH.rows[0]);
    });
  }
  const help = berthHelp(state);
  if (help && help.do !== "answer") {
    const long = state.unit === "crate" ? BERTH.unit : BERTH.unit / BERTHS.boxes;
    const along = help.do === "measured" ? now * BERTH.unit : (state.laid + (help.do === "lay" ? 0.5 : -0.5)) * long;
    things.push({ key: "pointer", kind: "pointer", x: start + along, y: 1.3, z: laying, size: 0.7 });
  }
  return things;
}

// ---------------------------------------------------------------------------
// Tally the catch
// ---------------------------------------------------------------------------

/** Where the board and the table stand, both looking north to the child. */
export const TALLY_AT = { x: 40, z: 36.1, y: terrainHeight(40, 36.1), yaw: NORTH } as const;
export const TABLE_AT = { x: 36, z: 34.7, y: terrainHeight(36, 34.7), yaw: NORTH } as const;
const MARKS = { first: -1.42, step: 0.2, bundle: 1.12, tall: 0.56 } as const;
const PICTURES = { first: -1.38, step: 0.56 } as const;

/** A spot on the board, `across` from its middle to the reader's right. */
const onBoard = (across: number, up: number, out = 0.14) => ({ x: TALLY_AT.x - across, y: TALLY_AT.y + up, z: TALLY_AT.z - out });

function tallyThings(state: TallyState): Thing[] {
  const things: Thing[] = [];
  const charted = state.asking !== null;
  CATCH.forEach((item, r) => {
    const up = TALLY_BOARD.rows[r];
    things.push({ key: `row-${item}`, kind: item, ...onBoard(TALLY_BOARD.first, up), yaw: NORTH, size: TALLY_BOARD.icon });
    for (let i = 0; i < state.marks[r]; i++) {
      if (charted) {
        things.push({ key: `chart-${item}-${i}`, kind: item, ...onBoard(PICTURES.first + i * PICTURES.step, up), yaw: NORTH, size: 0.5 });
        continue;
      }
      const bundle = Math.floor(i / 5) * MARKS.bundle + MARKS.first;
      const fifth = i % 5 === 4;
      // The fifth mark goes slanting across the four before it.
      things.push({
        key: `mark-${item}-${i}`,
        kind: "mark",
        ...onBoard(bundle + (fifth ? 1.5 : i % 5) * MARKS.step, up, fifth ? 0.17 : 0.13),
        yaw: NORTH,
        lean: fifth ? 0.95 : 0,
        size: fifth ? MARKS.tall * 1.3 : MARKS.tall,
      });
    }
  });
  const item = onTable(state);
  if (item && !charted) {
    const spot = { x: TABLE_AT.x, y: TABLE_AT.y + CATCH_TABLE.top + 0.5, z: TABLE_AT.z };
    things.push({ key: `item-${state.marked}`, kind: item, ...spot, yaw: NORTH, size: 1, from: { ...spot, x: spot.x - 1.8 } });
  }
  return things;
}

/** Everything a quay game is played with, where it stands this moment. */
export function quayThings(game: QuayGame): Thing[] {
  switch (game.id) {
    case "paying":
      return shopThings(game.state);
    case "sharing":
      return shareThings(game.state);
    case "mooring":
      return berthThings(game.state);
    case "tallying":
      return tallyThings(game.state);
  }
}

/** The most of each kind there can ever be at once. */
export function mostOf(kind: ThingKind): number {
  if (kind.startsWith("coin-")) return 13;
  if (kind === "crate") return 24;
  if (kind === "box") return BERTHS.boxes * 4 + BERTHS.extra;
  if (kind === "bow" || kind === "stern") return 4;
  if (kind === "middle") return 12;
  if (kind === "mark") return 24;
  if (kind === "biscuit" || kind === "shell" || kind === "weed") return 9;
  return 2;
}

// ---------------------------------------------------------------------------
// Milo and the camera
// ---------------------------------------------------------------------------

/** Where Milo stands while a quay game is played, beside what he plays with and never in front of it. */
export function miloAt(game: QuayGame): Point3 & { yaw: number } {
  const stand = (x: number, z: number, yaw: number) => ({ x, z, y: supportHeight(x, z), yaw });
  switch (game.id) {
    case "paying":
      return stand(SHOP.x + 2.85, SHOP.z - 2.9, -0.8);
    case "sharing":
      return stand(WHARF_WEST.x - 4.6, WHARF_WEST.z - 0.6, NORTH - 0.6);
    case "mooring":
      return stand(BERTH.x - 6.2, WHARF_EAST.z - 1.6, NORTH - 0.7);
    case "tallying":
      return stand(TALLY_AT.x + 3.5, TALLY_AT.z - 1.4, -0.6);
  }
}

/** A screen no higher than this, in pixels, is a phone held sideways: what is written on it takes up more of it. */
const SHORT = 500;
/** Under the game's plate and what the friend asks, and over the row of buttons: on a phone held sideways, and on one held upright. */
const BAND = { short: { top: 0.26, bottom: -0.47 }, tall: { top: 0.3, bottom: -0.34 } } as const;
/**
 * On a wide screen, what is written takes the same room however high the
 * window is, and a laptop's is often not very high: so many pixels at the top
 * for the plate and what the friend asks, and so many at the bottom for each
 * game's buttons with the card of keys under them.
 */
const WORDS = 245;
const BUTTONS: Readonly<Record<QuayGame["id"], number>> = { paying: 231, sharing: 231, mooring: 202, tallying: 191 };
/** The part of the screen a game is seen in, from its middle at 0 to its edges at 1. */
function bandOf(id: QuayGame["id"], aspect: number, height: number): { top: number; bottom: number } {
  if (aspect < 1) return BAND.tall;
  if (height < SHORT) return BAND.short;
  return { top: 1 - (2 * WORDS) / height, bottom: (2 * BUTTONS[id]) / height - 1 };
}
const FRAMES: Readonly<Record<QuayGame["id"], { yaw: number; pitch: number }>> = {
  paying: { yaw: 0, pitch: 0.36 },
  sharing: { yaw: NORTH, pitch: 0.98 },
  // From high up, so that the boat and the row beside it are measured by eye as truly as they lie.
  mooring: { yaw: NORTH, pitch: 1.3 },
  tallying: { yaw: 0, pitch: 0.16 },
};

const p = (x: number, y: number, z: number): Point3 => ({ x, y, z });

/** What must lie inside the frame, and what else must be on the screen. */
export function sightsOf(game: QuayGame): { played: Point3[]; also: Point3[] } {
  const milo = miloAt(game);
  const also = [p(milo.x, milo.y + 1.3, milo.z)];
  switch (game.id) {
    case "paying": {
      const { x, y, z } = COUNTER;
      return { played: [p(x + 1.95, y, z - 0.4), p(x - 1.95, y, z - 0.4), p(x + 1.95, y + 0.75, z + 0.2), p(x - 1.95, y + 0.6, z + 0.3)], also };
    }
    case "sharing": {
      const half = ((game.state.boats.length - 1) / 2) * SHARE.apart + 1;
      const [west, east] = [SHARE.x - Math.max(half, 3.6), SHARE.x + Math.max(half, 3.6)];
      // The front of the crates nearest the child.
      const front = PILE.rows[1] + SHARE.crate / 2 + 0.05;
      return { played: [p(west, 0.5, SHARE.z - 2.2), p(east, 0.5, SHARE.z - 2.2), p(west, 2.3, SHARE.z), p(east, 2.3, SHARE.z), p(west, wharfTop, front), p(east, wharfTop, front)], also };
    }
    case "mooring": {
      const start = berthStart(game.state.boats);
      const most = Math.max(...game.state.boats) + BERTHS.extra;
      const far = BERTH.boats[game.state.boats.length - 1] - 1;
      const near = BERTH.boats[0] + BERTH.rows[game.state.round === 3 ? 1 : 0] + POLE.front + 0.15;
      return { played: [p(start - 0.4, 0.6, far), p(start + most * BERTH.unit, 0.6, far), p(start - 0.4, 0.5, near), p(start + most * BERTH.unit, 0.5, near)], also };
    }
    case "tallying": {
      const { x, y, z } = TALLY_AT;
      return { played: [p(x + TALLY_BOARD.half, y + TALLY_BOARD.high, z), p(x + TALLY_BOARD.half, y + TALLY_BOARD.low, z), p(TABLE_AT.x - 0.7, TABLE_AT.y + 0.6, TABLE_AT.z), p(TABLE_AT.x - 0.7, TABLE_AT.y + 2, TABLE_AT.z)], also: [] };
    }
  }
}

/** Looks at a quay game from the child's side, near enough to see everything it is played with. */
export function quayShot(game: QuayGame, width: number, height: number, out: ShotRuntime): ShotRuntime {
  const aspect = width / height;
  const { played, also } = sightsOf(game);
  const tall = aspect < 1;
  // The shop is looked at from a little further off: what is right in front of the lens melts away.
  const frame: Frame = { ...FRAMES[game.id], across: game.id === "paying" && !tall ? 0.52 : 0.92, ...bandOf(game.id, aspect, height) };
  return fitShot(played, tall ? [] : also, aspect, frame, out);
}

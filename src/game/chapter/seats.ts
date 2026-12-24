/**
 * Where everybody sits on their island's cloud: in rows like in a theatre, the
 * little ones in front and the tall ones at the back, each row a step higher
 * than the one before it, so that all of them can see and be seen. All of them
 * look ahead, over the cloud's own face; the garden's dragonflies would rather
 * fly along beside it.
 */
import type { Point3 } from "@/game/world/types";
import { EXTRAS, GUEST_WORLDS, passengersOf, type GuestWorld, type Passenger } from "./cast";
import { sizeOf } from "./sizes";

export interface Seat {
  who: Passenger;
  /** From the middle of the deck: to the cloud's left, up, and towards its face. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** 0 for the front row; -1 for whoever flies. */
  row: number;
  flies: boolean;
}

/** The deck: half of its width and of its length, and how much higher every row is than the one before. */
export const DECK = { wide: 6.4, long: 5.4, step: 0.5 } as const;

/** The rows may take up so much of it, across and along, and so far apart people sit at the most, as a share of their sizes. */
const ROWS = { across: 9, along: 8.4, spread: 1.5 } as const;
/** Those at the sides look a little to their side: so many radians for every metre. */
const FAN = 0.07;
/** A row's ends are further back than its middle, as the rim of the cloud is. */
const BEND = 0.03;

const across = (row: readonly Passenger[]): number => row.reduce((sum, one) => sum + 2 * sizeOf(one).wide, 0);
const along = (row: readonly Passenger[]): number => 2 * Math.max(...row.map((one) => sizeOf(one).long));

/** Puts the tall ones of a row in the middle of it. The row comes with the smallest first. */
function arched(row: readonly Passenger[]): Passenger[] {
  const [left, right]: [Passenger[], Passenger[]] = [[], []];
  row.forEach((one, i) => (i % 2 === 0 ? left.push(one) : right.unshift(one)));
  return [...left, ...right];
}

/** The rows of an island's cloud, from the front to the back. */
function rowsOf(world: GuestWorld): Passenger[][] {
  const seated = passengersOf(world).filter((one) => !flies(one));
  // Lola's lambs, three on each side of the marmots.
  const lambs = EXTRAS.filter((one) => one.world === world);
  const guests = [...lambs.slice(0, 3), ...seated.filter((one) => one.kind === "guest"), ...lambs.slice(3)];
  const friends = seated.filter((one) => one.kind === "friend").sort((a, b) => sizeOf(a).tall - sizeOf(b).tall);
  const rows = Math.ceil(across(friends) / ROWS.across);
  // With one friend too many for equal rows, the row in front has fewer: it is nearer to the narrow end.
  const behind = Array.from({ length: rows }, (_, i) => friends.slice(Math.floor((i * friends.length) / rows), Math.floor(((i + 1) * friends.length) / rows)));
  return [seated.filter((one) => one.kind === "little"), guests, ...behind.map(arched)].filter((row) => row.length > 0);
}

const flies = (one: Passenger): boolean => one.world === "garden" && one.kind === "guest";

function seatsFor(world: GuestWorld): Seat[] {
  const rows = rowsOf(world);
  const spread = Math.min(ROWS.spread, ROWS.across / Math.max(...rows.map(across)), ROWS.along / rows.reduce((sum, row) => sum + along(row), 0));
  const seats: Seat[] = [];
  let z = (rows.reduce((sum, row) => sum + along(row), 0) * spread) / 2;
  rows.forEach((row, r) => {
    z -= (along(row) * spread) / 2;
    // Pushed together rather than strung out: two little ones do not sit a metre apart.
    let x = (-across(row) * spread) / 2;
    for (const who of row) {
      const { wide } = sizeOf(who);
      x += wide * spread;
      seats.push({ who, x, y: r * DECK.step, z: z - BEND * x * x, yaw: x * FAN, row: r, flies: false });
      x += wide * spread;
    }
    z -= (along(row) * spread) / 2;
  });
  // In twos, one pair before the other.
  passengersOf(world)
    .filter(flies)
    .forEach((who, i) => seats.push({ who, x: (i % 2 === 0 ? 1 : -1) * (DECK.wide + 2.4), y: 2.4 + i * 0.35, z: i < 2 ? 2.6 : -2.6, yaw: 0, row: -1, flies: true }));
  return seats;
}

const SEATS = Object.fromEntries(GUEST_WORLDS.map((world) => [world, seatsFor(world)])) as unknown as Readonly<Record<GuestWorld, readonly Seat[]>>;

export const seatsOn = (world: GuestWorld): readonly Seat[] => SEATS[world];

/** Where a seat is, with the cloud where it is. */
export function onCloud<P extends Point3 & { yaw: number }>(cloud: Readonly<Point3 & { yaw: number }>, seat: Pick<Seat, "x" | "y" | "z" | "yaw">, out: P): P {
  const [sin, cos] = [Math.sin(cloud.yaw), Math.cos(cloud.yaw)];
  const { x, y, z } = cloud;
  out.yaw = cloud.yaw + seat.yaw;
  out.x = x + seat.x * cos + seat.z * sin;
  out.y = y + seat.y;
  out.z = z - seat.x * sin + seat.z * cos;
  return out;
}

import { describe, expect, it } from "vitest";
import { EXTRAS, GUEST_WORLDS, passengersOf } from "./cast";
import { DECK, seatsOn, type Seat } from "./seats";
import { sizeOf } from "./sizes";

/** How far two of them are apart, less than nothing if one sits in the other. */
function between(a: Seat, b: Seat): number {
  const [one, other] = [sizeOf(a.who), sizeOf(b.who)];
  return Math.max(Math.abs(a.x - b.x) - one.wide - other.wide, Math.abs(a.z - b.z) - one.long - other.long, a.flies !== b.flies ? Math.abs(a.y - b.y) - 2 : -Infinity);
}

describe("on an island's cloud", () => {
  it("everybody has a place of their own", () => {
    for (const world of GUEST_WORLDS) {
      const seats = seatsOn(world);
      const along = EXTRAS.filter((one) => one.world === world);
      expect(seats.map((seat) => seat.who.id).sort(), world).toEqual([...passengersOf(world), ...along].map((one) => one.id).sort());
      seats.forEach((a, i) => seats.slice(i + 1).forEach((b) => expect(between(a, b), `${a.who.id} and ${b.who.id}`).toBeGreaterThan(-0.02)));
    }
  });

  it("Lola's six lambs sit in one row with the marmots, in front of her", () => {
    const seats = seatsOn("peaks");
    const lambs = seats.filter((seat) => EXTRAS.includes(seat.who));
    expect(lambs).toHaveLength(6);
    const lola = seats.find((seat) => seat.who.id === "lola")!;
    const marmots = seats.filter((seat) => seat.who.kind === "guest" && !EXTRAS.includes(seat.who));
    expect(marmots).toHaveLength(3);
    for (const { row, z } of [...lambs, ...marmots]) {
      expect(row).toBe(lambs[0].row);
      expect(z).toBeGreaterThan(lola.z);
    }
    // Three to the left of the marmots and three to the right.
    for (const { x } of marmots) for (const side of [-1, 1]) expect(lambs.filter((lamb) => side * (lamb.x - x) > 0)).toHaveLength(3);
  });

  it("nobody sits over the rim of it", () => {
    for (const world of GUEST_WORLDS) {
      for (const seat of seatsOn(world)) {
        if (seat.flies) continue;
        // The feet are on it, and nobody's shoulders are far out over the edge.
        expect(Math.hypot(seat.x / DECK.wide, seat.z / DECK.long), seat.who.id).toBeLessThan(0.9);
        const { wide } = sizeOf(seat.who);
        expect(Math.hypot((Math.abs(seat.x) + wide * 0.6) / DECK.wide, seat.z / DECK.long), seat.who.id).toBeLessThan(1);
      }
    }
  });

  it("the little ones sit in front and the tall ones at the back, each row higher than the one before it", () => {
    for (const world of GUEST_WORLDS) {
      const seats = seatsOn(world).filter((seat) => !seat.flies);
      const littleFrom = Math.min(...seats.filter((seat) => seat.who.kind === "little").map((seat) => seat.z));
      for (const seat of seats) if (seat.who.kind !== "little") expect(seat.z, seat.who.id).toBeLessThan(littleFrom);
      for (const a of seats) {
        for (const b of seats) {
          if (a.row >= b.row) continue;
          expect(b.y, `${b.who.id} behind ${a.who.id}`).toBeGreaterThan(a.y + 0.2);
          // Whoever sits right behind somebody looks out over them.
          if (Math.abs(a.x - b.x) < 0.6 && b.row === a.row + 1) expect(b.y + sizeOf(b.who).tall, `${b.who.id} behind ${a.who.id}`).toBeGreaterThan(a.y + sizeOf(a.who).tall + 0.2);
        }
      }
    }
  });

  it("nobody sits behind somebody who is taller", () => {
    for (const world of GUEST_WORLDS) {
      const friends = seatsOn(world).filter((seat) => seat.who.kind === "friend");
      for (const a of friends) for (const b of friends) if (a.row < b.row) expect(sizeOf(a.who).tall, `${b.who.id} behind ${a.who.id}`).toBeLessThanOrEqual(sizeOf(b.who).tall);
    }
  });

  it("they are in the middle of it, look ahead, and those at the sides a little to their side", () => {
    for (const world of GUEST_WORLDS) {
      const seats = seatsOn(world).filter((seat) => !seat.flies);
      const rows = new Map<number, Seat[]>();
      for (const seat of seats) rows.set(seat.row, [...(rows.get(seat.row) ?? []), seat]);
      for (const row of rows.values()) {
        const reach = row.map((seat) => [seat.x - sizeOf(seat.who).wide, seat.x + sizeOf(seat.who).wide]);
        expect(Math.abs(Math.min(...reach.map(([from]) => from)) + Math.max(...reach.map(([, to]) => to))), world).toBeLessThan(0.5);
      }
      const [front, back] = [Math.max(...seats.map((seat) => seat.z)), Math.min(...seats.map((seat) => seat.z))];
      expect(Math.abs(front + back), world).toBeLessThan(1.6);
      for (const seat of seats) {
        expect(Math.abs(seat.yaw), seat.who.id).toBeLessThan(0.6);
        if (Math.abs(seat.x) > 1) expect(Math.sign(seat.yaw), seat.who.id).toBe(Math.sign(seat.x));
      }
    }
  });

  it("the dragonflies fly along beside it", () => {
    const flying = seatsOn("garden").filter((seat) => seat.flies);
    expect(flying.map((seat) => seat.who.name).sort()).toEqual(["Glint", "Shimmer", "Sunbeam", "Twizzle"]);
    for (const seat of flying) {
      expect(Math.abs(seat.x)).toBeGreaterThan(DECK.wide + 1);
      expect(Math.abs(seat.x)).toBeLessThan(DECK.wide + 4);
      expect(seat.y).toBeGreaterThan(1.5);
    }
    expect(GUEST_WORLDS.flatMap(seatsOn).filter((seat) => seat.flies)).toHaveLength(4);
  });
});

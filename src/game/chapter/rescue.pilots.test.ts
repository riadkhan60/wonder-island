import { describe, expect, it } from "vitest";
import { ace, flat, fly, halting, held, idle, keys, mirrored, ofType, presses, taps, wants, wild, type Flown, type SeaChild } from "@/test/bigRescue";
import { SLOW_HANDS, slowly } from "@/test/airfieldGames";
import { handsTowards } from "@/game/logic/pilot";
import { littleOnesOf } from "./adrift";
import { GUEST_WORLDS, TO_BRING_HOME } from "./cast";
import { RESCUE, aboardSoFar } from "./rescue";
import { HOME_ISLET, ISLETS } from "./sea";
import { snoresOf } from "./snores";

/** The longest anybody has waited for the next thing to come to them, in seconds. */
function longestWait(events: Flown["events"]): number {
  let last = 0;
  let most = 0;
  for (const { type, at } of events) {
    if (type !== "near" && type !== "pop" && type !== "caught" && type !== "together") continue;
    most = Math.max(most, at - last);
    last = at;
  }
  return most;
}

describe("whoever flies", () => {
  // A pretend child, the longest it may take them to bring all two hundred home, in minutes, and the longest they may wait for the next thing to come, in seconds.
  it.each<[string, SeaChild, number, number]>([
    ["as well as can be", ace, 13, 15],
    ["with the arrow keys only", keys, 14, 15],
    ["without ever using Up and Down", flat, 14, 15],
    ["and rests half of the time", halting, 18, 20],
    ["not at all", idle, 14, 15],
    ["half a second late", slowly(ace, ...SLOW_HANDS[0], 30), 18, 20],
    ["eight tenths of a second late", slowly(ace, ...SLOW_HANDS[1], 30), 20, 25],
    ["more than a second late", slowly(ace, ...SLOW_HANDS[2], 30), 24, 35],
    ["more than a second and a half late", slowly(ace, ...SLOW_HANDS[3], 30), 28, 45],
    ["the wrong way every time", mirrored, 20, 45],
    ["with the wheel hard over all the time", held({ steer: 1 }), 24, 50],
    ["with Up held all the time", held({ throttle: 1 }), 20, 45],
    ["with Down held all the time", held({ brake: 1 }), 20, 45],
    ["with the wheel over and Up held", held({ steer: -1, throttle: 1 }), 24, 50],
    ["just anyhow", wild(3), 18, 45],
    ["just anyhow, another time", wild(11), 18, 45],
    ["with a tap every two seconds", taps(0.25, 2), 15, 20],
    ["with quick taps all the time", taps(0.15, 0.5), 15, 20],
    ["with a little press every four seconds", taps(0.6, 4), 15, 20],
    ["with a press of a second every five", taps(1, 5), 17, 25],
    ["tapping any button at all", presses(0.25, 2, 7), 15, 20],
    ["pressing any button for a second", presses(1, 5, 7), 19, 35],
    ["pressing any button for two seconds", presses(2, 6, 1), 21, 45],
    ["with nothing but Loop, held all the time", held({ hop: true }), 14, 15],
    ["with nothing but Loop, tapped every second", taps(0.2, 1, held({ hop: true })), 14, 15],
  ])("%s, brings all two hundred home, and something comes all the time", (_, child, most, waits) => {
    const { sea, events, minutes } = fly(child);
    expect(sea.phase).toBe("done");
    expect(aboardSoFar(sea)).toBe(TO_BRING_HOME);
    expect(ofType(events, "together").map((event) => event.world).sort()).toEqual([...GUEST_WORLDS].sort());
    expect(ofType(events, "caught").map((event) => event.who).sort()).toEqual(GUEST_WORLDS.flatMap(littleOnesOf).map((one) => one.id).sort());
    expect(ofType(events, "pop")).toHaveLength(GUEST_WORLDS.reduce((sum, world) => sum + snoresOf(world), 0));
    expect(ofType(events, "everybody")).toHaveLength(1);
    expect(minutes).toBeLessThan(most);
    expect(longestWait(events)).toBeLessThan(waits);
  });

  it("goes to another island than the one the arrow points to all the same, if that is what they want", () => {
    // Near ones beside the way and behind him, and some right across the sea.
    for (const world of ["beach", "valley", "jungle", "peaks", "town", "castle", "garden"] as const) {
      const { sea, minutes } = fly(wants(world), { most: 2, done: (s) => s.met.includes(world) });
      expect(sea.met, world).toContain(world);
      expect(minutes * 60, world).toBeLessThan(25);
    }
  });

  it("is not helped by the wind as long as they get on by themselves, and gets the wheel back when they do", () => {
    expect(ofType(fly(ace).events, "wind")).toEqual([]);
    expect(ofType(fly(keys).events, "wind")).toEqual([]);
    // Somebody who goes round and round out at sea, far from every island, for a good while, and then follows the arrow.
    const spots = Array.from({ length: 400 }, (_, i) => ({ x: ((i % 20) - 9.5) * 25, y: 14, z: (Math.floor(i / 20) - 9.5) * 25 }));
    const open = (at: { x: number; z: number }) => Math.min(280 - Math.hypot(at.x, at.z), ...[HOME_ISLET, ...ISLETS].map((islet) => Math.hypot(islet.x - at.x, islet.z - at.z)));
    const lonely = spots.reduce((best, at) => (open(at) > open(best) ? at : best));
    expect(open(lonely)).toBeGreaterThan(RESCUE.near);
    const later: SeaChild = (s) => (s.now < 100 ? handsTowards(s.plane, lonely) : ace(s));
    const { events, sea } = fly(later, { most: 4 });
    expect(ofType(events, "wind").length).toBeGreaterThan(0);
    expect(ofType(events, "wind").every((event) => event.at < 102)).toBe(true);
    expect(sea.quiet).toBeLessThan(RESCUE.wind[0]);
  });

  it("gets on as quickly at any number of pictures a second", () => {
    const minutes = [20, 30, 60, 144].map((fps) => fly(ace, { fps, done: (s) => s.islands.savanna.stage === "following" }).minutes);
    for (const one of minutes) expect(Math.abs(one / minutes[1] - 1)).toBeLessThan(0.12);
    expect(fly(idle, { fps: 144, done: (s) => s.islands.snow.stage === "following", most: 6 }).sea.islands.snow.stage).toBe("following");
  });

  it("is led on by the arrow without a stop: something comes to a good pilot every few seconds", () => {
    const { events } = fly(ace);
    const steps = events.filter((event) => ["pop", "up", "caught", "together", "everybody", "near", "great", "cheer", "party"].includes(event.type));
    steps.slice(1).forEach((event, i) => expect(event.at - steps[i].at, JSON.stringify([steps[i], event])).toBeLessThan(18));
  });
});

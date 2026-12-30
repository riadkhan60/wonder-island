import { describe, expect, it } from "vitest";
import { startBridge, tickBridge } from "./bridgeBuilder";
import { CANYON_PARK, CANYON_POST, CANYON_ROADS, CANYON_SKITTLES } from "./canyonDriving";
import { CASTLE_PARK } from "./castleSite";
import { DIGGING, startDig, tickDig, type DigState } from "./diggerDig";
import { parkedKart, wrapYaw, type Kart, type KartInput } from "./kart";
import { startSkittles, tickSkittles } from "./kartSkittles";
import { PARCELS, startPost, tickPost, type PostState } from "./parcelPost";
import { startPark, tickPark, type ParkState } from "./parkIt";
import { IDLE_REINS, PONY, standingPony } from "./pony";
import { MEADOW_THINGS } from "@/game/world/castle/layout";
import { startOrders, tickOrders, type OrdersState, type OrderStep } from "./royalOrders";
import { TOWN_BRIDGE, TOWN_DIG } from "./townSite";

/** A nose that is where a game wants it stays there; anywhere else it comes round for a child who only holds Go. */

const FPS = 60;
const GO: KartInput = { steer: 0, throttle: 1, brake: 0 };

/** Plays a game on with Go held for so many seconds, and tells how far the nose has turned at the most and everything that happened. */
function hold<S extends { time: number }, E extends { type: string }>(from: S, seconds: number, tick: (s: S, now: number) => { state: S; events: E[] }, kart: (s: S) => Kart, until?: E["type"]): { state: S; events: E[]; turned: number } {
  let state = from;
  const events: E[] = [];
  const { yaw } = kart(from);
  let turned = 0;
  for (let i = 0; i < seconds * FPS; i++) {
    const next = tick(state, state.time + 1 / FPS);
    state = next.state;
    events.push(...next.events);
    if (until && next.events.some((e) => e.type === until)) break;
    turned = Math.max(turned, Math.abs(wrapYaw(kart(state).yaw - yaw)));
  }
  return { state, events, turned };
}
const types = (events: readonly { type: string }[]) => events.map((e) => e.type).filter((t) => t !== "kart" && t !== "pony");

describe("Park It!", () => {
  /** Rolling into a bay, with its middle there. */
  const into = (bay: number, over: Partial<ParkState> = {}): ParkState => {
    const { x, z, yaw } = CANYON_PARK.bays[bay];
    const state = { ...startPark(1, 7, 0, CANYON_PARK), said: true, ...over };
    return { ...state, kart: parkedKart({ x: x - Math.sin(yaw) * 2, z: z - Math.cos(yaw) * 2, yaw }, CANYON_ROADS) };
  };
  const tick = (s: ParkState, now: number) => tickPark(s, now, GO, CANYON_PARK);

  it("leaves the nose of a kart in a bay alone until the stop is told of, so that it is as neatly parked as it was driven", () => {
    const state = startPark(1, 7, 0, CANYON_PARK);
    const right = state.shown.indexOf(state.sum.answer);
    const { events, turned } = hold(into(right), 6, tick, (s) => s.kart, "parked");
    expect(events.filter((e) => e.type === "parked")).toMatchObject([{ bay: right, neat: true }]);
    expect(turned).toBeLessThan(1e-6);
  });

  it("brings it round for the way out once it has been told", () => {
    const state = startPark(1, 7, 0, CANYON_PARK);
    const wrong = (state.shown.indexOf(state.sum.answer) + 2) % CANYON_PARK.bays.length;
    const { state: after, events } = hold(into(wrong), 9, tick, (s) => s.kart);
    expect(types(events)).toContain("slip");
    expect(Math.hypot(after.kart.x - CANYON_PARK.bays[wrong].x, after.kart.z - CANYON_PARK.bays[wrong].z)).toBeGreaterThan(4);
  });
});

describe("Parcel Post", () => {
  it("takes a kart that is pushed against something beside the right mailbox as pulled up there", () => {
    const start = startPost(1, 3, 0, CANYON_POST);
    const box = CANYON_POST.houses.find((h) => h.point === start.clue.house)!;
    // Something round in front of its nose, right by the box.
    const course = { ...CANYON_POST, world: { ...CANYON_ROADS, obstacles: [{ x: box.x, z: box.z + 1, reach: 0.6 }] } };
    const state: PostState = { ...start, said: true, kart: parkedKart({ x: box.x, z: box.z - 3, yaw: 0 }, CANYON_ROADS) };
    const { events, turned } = hold(state, 5, (s, now) => tickPost(s, now, GO, course), (s) => s.kart, "delivered");
    expect(types(events)).toContain("delivered");
    expect(turned).toBeLessThan(1e-6);
    // Away from every box it is no stop, and the nose comes round.
    const far = { ...course, houses: course.houses.map((h) => ({ ...h, x: h.x + 400 })) };
    const on = hold(state, 5, (s, now) => tickPost(s, now, GO, far), (s) => s.kart);
    expect(types(on.events)).toEqual([]);
    expect(on.turned).toBeGreaterThan(0.5);
    expect(PARCELS.reach).toBeGreaterThan(3);
  });
});

describe("Kart Skittles", () => {
  it("lets the hay hold a kart as before: the go is over and counted", () => {
    const state = startSkittles(1, 5, 0, CANYON_SKITTLES);
    const { events, turned } = hold(state, 12, (s, now) => tickSkittles(s, now, GO, CANYON_SKITTLES), (s) => s.kart, "ask");
    expect(types(events)).toContain("ask");
    expect(turned).toBeLessThan(1e-6);
  });
});

describe("Digger Dig", () => {
  /** The digger a little way off the pile, with its nose to it. */
  const atPile = (bucket: DigState["bucket"]): DigState => {
    const { pile } = TOWN_DIG;
    return { ...startDig(1, 5, 0, TOWN_DIG), said: true, bucket, kart: parkedKart({ x: pile.x, z: pile.z + pile.reach - 0.2, yaw: Math.PI }, TOWN_DIG.world) };
  };
  const tick = (s: DigState, now: number) => tickDig(s, now, GO, TOWN_DIG);

  it("keeps the nose at the pile while Scoop would fill the bucket", () => {
    const { turned } = hold(atPile("empty"), 5, tick, (s) => s.kart);
    expect(turned).toBeLessThan(1e-6);
  });

  it("brings it round for the way to the truck once the bucket is full", () => {
    const { turned } = hold(atPile("full"), 5, tick, (s) => s.kart);
    expect(turned).toBeGreaterThan(0.5);
    expect(DIGGING.gear).toBeGreaterThan(0);
  });
});

describe("Bridge Builder", () => {
  it("has the digger measured at the posts of an open ditch, its nose where the child drove it", () => {
    const { events, turned } = hold(startBridge(1, 5, 0, TOWN_BRIDGE), 20, (s, now) => tickBridge(s, now, GO, TOWN_BRIDGE), (s) => s.kart, "measure");
    expect(types(events)).toContain("measure");
    expect(turned).toBeLessThan(1e-6);
  });
});

describe("Royal Orders", () => {
  const { hay } = MEADOW_THINGS;
  const pushing = (steps: OrderStep[]): OrdersState => {
    const game = startOrders(1, 5, 0);
    return { ...game, said: true, sent: true, orders: [{ steps }, ...game.orders.slice(1)], pony: standingPony({ x: hay.x, z: hay.z + hay.radius + PONY.radius + 0.1, yaw: Math.PI }, CASTLE_PARK) };
  };
  const tick = (s: OrdersState, now: number) => tickOrders(s, now, { ...IDLE_REINS, throttle: 1 }, CASTLE_PARK);

  it("keeps Domino's nose at the hay when she is to stop next to it, and brings it round when she is not", () => {
    expect(hold(pushing([{ do: "stop", where: "hay" }]), 3, tick, (s) => s.pony.kart).turned).toBeLessThan(1e-6);
    expect(hold(pushing([{ do: "stop", where: "arch" }]), 3, tick, (s) => s.pony.kart).turned).toBeGreaterThan(0.4);
  });
});

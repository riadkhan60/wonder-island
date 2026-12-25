/** What of the last chapter is got ready first: what she flies towards, then what she may turn to, one short step at a time; and at the party and in the field whoever comes next. */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { GUEST_WORLDS, type GuestWorld } from "@/game/chapter/cast";
import type { Chapter } from "@/game/chapter/chapter";
import { newField, tickField } from "@/game/chapter/field";
import { COMING, newParty } from "@/game/chapter/party";
import { newSea, type SeaState } from "@/game/chapter/rescue";
import { ISLETS, inTheAir, isletOf, wayTo } from "@/game/chapter/sea";
import { angleDelta } from "@/game/core/math";
import type { WorldId } from "@/game/world/types";
import { ALL_WORLDS } from "@/game/world/worlds";
import { ace, fly } from "@/test/bigRescue";
import { propMaterial } from "../lib/materials";
import { simplifierReady } from "../lib/simplify";
import { ChapterStock, isEnough, nextPiece, nameOf, type Piece } from "./chapterWork";

const WORLDS = ALL_WORLDS.map(({ id }) => id);
const atSea = (sea: SeaState): Chapter => ({ stage: "sea", sea });
/** Everything there is to be made, in the order in which it would be if nothing changed meanwhile. */
function inOrder(chapter: Chapter): string[] {
  const done = new Set<string>();
  for (let next = nextPiece(chapter, done); next && done.size < 100; next = nextPiece(chapter, done)) done.add(nameOf(next));
  return [...done];
}
const islet = (world: WorldId): string => nameOf({ kind: "islet", world });
const family = (world: WorldId): string => nameOf({ kind: "family", world });

beforeAll(async () => {
  expect(await simplifierReady()).toBe(true);
});
afterEach(() => vi.restoreAllMocks());

describe("what is made next, over the sea", () => {
  const start = newSea([], 0);
  const order = inOrder(atSea(start));

  it("is every island and everybody of them, once each, and not those who live at the airfield", () => {
    expect([...order].sort()).toEqual([...WORLDS.map(islet), ...GUEST_WORLDS.map(family)].sort());
    expect(new Set(order).size).toBe(order.length);
  });

  it("is first what is under her and before her, and the family she flies to well before she is there", () => {
    expect(order[0]).toBe(islet("airfield"));
    const place = (name: string) => order.indexOf(name);
    // All that is to be seen from where she starts comes before whatever is behind her.
    const ahead = ISLETS.filter((one) => Math.abs(angleDelta(start.plane.yaw, wayTo(start.plane, one).yaw)) < 0.95);
    const behind = ISLETS.filter((one) => Math.abs(angleDelta(start.plane.yaw, wayTo(start.plane, one).yaw)) > 1.6);
    expect(ahead.length).toBeGreaterThan(4);
    for (const one of ahead) for (const other of behind) expect(place(islet(one.world)), `${one.world} before ${other.world}`).toBeLessThan(place(islet(other.world)));
    expect(start.target).toBe("forest");
    expect(place(family("forest"))).toBeLessThan(13);
    // Of the others, nobody comes before the last island.
    for (const world of GUEST_WORLDS.slice(1)) expect(place(family(world)), world).toBeGreaterThan(Math.max(...WORLDS.map((one) => place(islet(one)))));
  });

  it("goes by where she is: wherever she turns to is next, and whoever is waking up comes before everything else", () => {
    const { x, z } = isletOf("harbour");
    const by = { ...start, target: "harbour" as const, plane: inTheAir({ x, y: 14, z: z - 60, yaw: 0 }) };
    const all = inOrder(atSea(by));
    expect(all[0]).toBe(islet("harbour"));
    expect(all.indexOf(family("harbour"))).toBeLessThan(6);
    let waking: SeaState | null = null;
    fly(ace, { from: newSea([], 0), most: 2, done: (sea) => sea.show !== null, look: (sea) => void (waking = sea.show ? sea : waking) });
    const world = waking!.show!.world;
    expect(inOrder(atSea(waking!))[0]).toBe(family(world));
  });

  it("has those who fly behind her soon after what lies before her", () => {
    const home: GuestWorld[] = ["forest", "snow", "beach"];
    const all = inOrder(atSea(newSea(home, 0)));
    for (const world of home) expect(all.indexOf(family(world)), world).toBeLessThan(12);
    expect(all.indexOf(islet("airfield"))).toBe(0);
  });

  it("knows when there is enough of it for the picture to begin", () => {
    const chapter = atSea(newSea([], 0));
    const done = new Set<string>();
    expect(isEnough(chapter, done)).toBe(false);
    const all = inOrder(chapter);
    let first = 0;
    while (!isEnough(chapter, done)) done.add(all[first++]);
    // What she sees at first, and not what is behind her.
    expect(first).toBeGreaterThanOrEqual(7);
    expect(first).toBeLessThan(12);
    for (const world of ["airfield", "forest", "snow", "jungle", "reef", "peaks", "moon"] as const) expect(done.has(islet(world)), world).toBe(true);
  });
});

describe("what is made next, at the party", () => {
  it("is everybody, in the order in which they come, with the airfield's own, who are there all the while, right after the first; no island any more", () => {
    const chapter: Chapter = { stage: "party", party: newParty(0, false) };
    const all = inOrder(chapter);
    expect([...COMING].sort()).toEqual([...GUEST_WORLDS].sort());
    expect(all).toEqual([COMING[0], "airfield" as const, ...COMING.slice(1)].map(family));
    // It can begin with the first of them.
    expect(isEnough(chapter, new Set())).toBe(false);
    expect(isEnough(chapter, new Set([family(COMING[0])]))).toBe(true);
  });
});

describe("what is made next, in Friendship Field", () => {
  it("is everybody of all nineteen islands, in the order in which they come running", () => {
    let field = newField(0, 0, false);
    const chapter: Chapter = { stage: "field", field };
    const all = inOrder(chapter);
    const came: string[] = [];
    for (let now = 0; now < 20; now += 1 / 30) {
      const step = tickField(field, now, { milo: { x: 0, y: 1, z: 0, yaw: 0 }, hands: false, hopped: false, view: { yaw: 0, pitch: 0.6, distance: 18 }, ready: () => true, near: null, open: 0 });
      field = step.state;
      for (const event of step.events) if (event.type === "comes") came.push(family(event.world));
    }
    expect(came).toHaveLength(WORLDS.length);
    expect(all).toEqual(came);
    // It can begin with the first of them.
    expect(isEnough(chapter, new Set())).toBe(false);
    expect(isEnough(chapter, new Set([came[0]]))).toBe(true);
    // Whoever comes from the party has all of them already.
    expect(nextPiece(chapter, new Set(inOrder({ stage: "party", party: newParty(0, false) })))).toBeNull();
  });
});

describe("the work itself", () => {
  /** A clock that goes on by a step each time it is asked. */
  const ticking = (step: number) => {
    let now = 0;
    return () => (now += step);
  };

  it("is done in short turns, hands over what is ready, and is over when there is no more to do", () => {
    const stock = new ChapterStock();
    const chapter: Chapter = { stage: "party", party: newParty(0, false) };
    let turns = 0;
    let first: number | null = null;
    while (!stock.turn(chapter, false, 6, 3, ticking(2))) {
      turns++;
      if (stock.crowd.has(COMING[0])) first ??= turns;
      if (turns > 20_000) throw new Error("never over");
    }
    expect(first).toBeGreaterThan(5);
    expect(turns).toBeGreaterThan(first! * 5);
    for (const world of WORLDS) expect(stock.crowd.has(world), world).toBe(true);
    expect(stock.islets.has("forest")).toBe(false);
    // Whoever stands between the camera and Milo melts away before him.
    const drawn: THREE.Mesh[] = [];
    stock.crowd.group.traverse((one) => {
      if (one instanceof THREE.Mesh) drawn.push(one);
    });
    expect(drawn.length).toBeGreaterThanOrEqual(WORLDS.length);
    for (const { material } of drawn) expect(material).toBe(propMaterial);
    // Once it is all there, there is nothing to do; and over the sea the islands are still wanted.
    expect(stock.turn(chapter, false, 20, 3)).toBe(true);
    expect(stock.turn(atSea(newSea([], 0)), false, 0, 3)).toBe(false);
    stock.dispose();
    expect(stock.crowd.has("forest")).toBe(false);
    expect(stock.has({ kind: "family", world: "forest" })).toBe(false);
    // It can begin all over again.
    expect(stock.turn(chapter, false, 0, 3)).toBe(false);
    stock.dispose();
  }, 30_000);

  it("finishes what it has begun, and then goes on with whatever is wanted by then", () => {
    const stock = new ChapterStock();
    const started: string[] = [];
    const seen = (chapter: Chapter) => {
      stock.turn(chapter, false, 0, 0);
      const { making } = stock;
      if (making && started[started.length - 1] !== nameOf(making)) started.push(nameOf(making));
    };
    const start = newSea([], 0);
    seen(atSea(start));
    expect(started).toEqual([islet("airfield")]);
    // She is by the harbour all of a sudden.
    const { x, z } = isletOf("harbour");
    const there = atSea({ ...start, target: "harbour", plane: inTheAir({ x, y: 14, z: z - 60, yaw: 0 }) });
    for (let i = 0; i < 400 && started.length < 2; i++) seen(there);
    expect(stock.islets.has("airfield")).toBe(true);
    expect(started[1]).toBe(islet("harbour"));
    stock.dispose();
  });

  it("goes on without whatever cannot be made", () => {
    const said = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const stock = new ChapterStock((piece: Piece) => {
      if (piece.world === "snow") throw new Error("melted");
      return (function* () {
        yield;
        return () => undefined;
      })();
    });
    const chapter: Chapter = { stage: "party", party: newParty(0, false) };
    let turns = 0;
    while (!stock.turn(chapter, false, 5, 0) && turns++ < 200);
    expect(turns).toBeLessThan(100);
    expect(said).toHaveBeenCalledOnce();
    // Whoever waits for them does not wait for ever.
    expect(stock.has({ kind: "family", world: "snow" })).toBe(true);
    expect(stock.crowd.has("snow")).toBe(false);
  });
});

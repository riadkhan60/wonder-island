import { describe, expect, it } from "vitest";
import { MEADOW_FENCES, MEADOW_THINGS } from "@/game/world/castle/layout";
import { MEADOW } from "@/game/world/castle/sites";
import { carryOut, ordersHands, type OrdersMood } from "@/test/castleGames";
import { CASTLE_PARK } from "./castleSite";
import { TOLD_AGAIN } from "./castleGame";
import { IDLE_REINS, PONY, standingPony, stepOver, type PonyInput } from "./pony";
import { QUAY } from "./quayGame";
import { ORDERS, ORDERS_START, ORDER_FENCES, ORDER_PLACES, orderGoNow, orderJumpNow, orderText, ordersGuide, placeAt, startOrders, stepNow, stepText, tickOrders, type Order, type OrderPlace, type OrderStep, type OrdersEvent, type OrdersState } from "./royalOrders";

const PLACES = Object.keys(ORDER_PLACES) as OrderPlace[];
const { sun, moon } = ORDER_FENCES;
/** East of a fence, looking at it. */
const before = (fence: { x: number; z: number }) => ({ x: fence.x + 7, z: fence.z, yaw: -Math.PI / 2 });
const kinds = (events: readonly OrdersEvent[]) => events.map((e) => e.type);
const go = (more: Partial<PonyInput> = {}): PonyInput => ({ ...IDLE_REINS, throttle: 1, ...more });

/** A round with one order of our own in front of the child, and Domino where we like. */
function given(steps: OrderStep[], at: { x: number; z: number; yaw?: number }, more: Partial<OrdersState> = {}): OrdersState {
  const game = startOrders(1, 5, 0);
  return { ...game, said: true, orders: [{ steps }, ...game.orders.slice(1)], pony: standingPony({ yaw: 0, ...at }, CASTLE_PARK), ...more };
}
/** Holds the reins the same way for so many seconds. */
function hold(state: OrdersState, seconds: number, reins: PonyInput | ((s: OrdersState) => PonyInput) = IDLE_REINS, fps = 60): { state: OrdersState; events: OrdersEvent[] } {
  let s = state;
  const events: OrdersEvent[] = [];
  const from = state.time;
  for (let i = 1; i <= seconds * fps; i++) {
    const step = tickOrders(s, from + i / fps, typeof reins === "function" ? reins(s) : reins, CASTLE_PARK);
    s = step.state;
    events.push(...step.events);
  }
  return { state: s, events };
}
const jumpOver = (state: OrdersState) => hold(state, 2.8, (s) => go({ throttle: 0.6, jump: s.played > 1.1 }));
const answers = (events: readonly OrdersEvent[]) => events.filter((e) => ["step", "right", "other", "early"].includes(e.type));

describe("the orders", () => {
  const all = [1, 2, 3].flatMap((round) => Array.from({ length: 200 }, (_, seed) => startOrders(round, seed, 0)));

  it("are true and short sentences: twelve words at most, each thing by its plain name", () => {
    const said = new Set<string>();
    for (const game of all) {
      expect(game.orders).toHaveLength(ORDERS.turns[game.round - 1]);
      expect(game.need).toBe(game.orders.length);
      for (const order of game.orders) said.add(orderText(order));
    }
    for (const text of said) {
      expect(text).toMatch(/^[A-Z][a-z ,]+\.$/);
      expect(text.split(" ").length, text).toBeLessThanOrEqual(12);
      expect(text, text).toMatch(/^(Jump over the (star|moon|sun)|Stop (next to|behind|in front of|between|under) the|First (jump|stop) )/);
    }
    expect(said).toContain("Jump over the moon.");
    expect(said).toContain("Stop between the trees.");
    expect(said).toContain("First jump over the star, then stop behind the shed.");
    expect(said.size).toBeGreaterThan(40);
  });

  it("are one thing to do, then where to stop, then two things in the order asked", () => {
    for (const { round, orders } of all) {
      for (const { steps } of orders) expect(steps).toHaveLength(round === 3 ? 2 : 1);
      if (round === 1) expect(new Set(orders.map((o) => o.steps[0].do)).size).toBe(2);
      if (round === 2) {
        for (const o of orders) expect(o.steps[0].do).toBe("stop");
        // Behind and in front, or between, or under: never only next to things.
        expect(orders.some((o) => /shed/.test(orderText(o)))).toBe(true);
      }
      if (round === 3) for (const { steps } of orders) expect(steps.some((s) => s.do === "jump")).toBe(true);
    }
  });

  it("never ask the same twice in a round, nor for a place she is at already", () => {
    const pairs = new Set<string>();
    for (const { orders } of all) {
      expect(new Set(orders.map(orderText)).size).toBe(orders.length);
      const steps = orders.flatMap((o) => o.steps);
      for (let i = 1; i < steps.length; i++) {
        const [was, is] = [steps[i - 1], steps[i]];
        // Nowhere at all is she at both of two places that follow each other.
        if (was.do === "stop" && is.do === "stop") pairs.add(`${was.where} ${is.where}`);
        expect(stepText(was)).not.toBe(stepText(is));
      }
    }
    expect(pairs.size).toBeGreaterThan(15);
    for (const pair of pairs) {
      const [was, is] = pair.split(" ") as OrderPlace[];
      for (let x = MEADOW.x - MEADOW.halfX - 2; x < MEADOW.x + MEADOW.halfX + 2; x += 0.3) for (let z = MEADOW.z - MEADOW.halfZ - 2; z < MEADOW.z + MEADOW.halfZ + 2; z += 0.3) expect(ORDER_PLACES[was].inside(x, z) && ORDER_PLACES[is].inside(x, z), pair).toBe(false);
    }
  });

  it("ask for everything about as often, and the same seed asks the same", () => {
    const count = new Map<string, number>();
    for (const { round, orders } of all) if (round > 1) for (const o of orders) for (const s of o.steps) count.set(stepText(s), (count.get(stepText(s)) ?? 0) + 1);
    expect(count.size).toBe(MEADOW_FENCES.length + PLACES.length);
    const stops = PLACES.map((where) => count.get(stepText({ do: "stop", where }))!);
    expect(Math.min(...stops)).toBeGreaterThan(Math.max(...stops) * 0.2);
    expect(startOrders(3, 77, 0).orders).toEqual(startOrders(3, 77, 9).orders);
  });

  it("mean just one thing: every place is where its words say, with room for her, and none is in the middle of another", () => {
    const { shed, barrel, hay, treeWest, treeEast, archNorth, archSouth } = MEADOW_THINGS;
    const door = { x: Math.sin(shed.yaw), z: Math.cos(shed.yaw) };
    const doorSide = (p: { x: number; z: number }) => (p.x - shed.x) * door.x + (p.z - shed.z) * door.z;
    expect(doorSide(ORDER_PLACES["shed-front"])).toBeGreaterThan(shed.radius);
    expect(doorSide(ORDER_PLACES["shed-behind"])).toBeLessThan(-shed.radius);
    const middle = (a: { x: number; z: number }, b: { x: number; z: number }) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
    const off = (p: { x: number; z: number }, q: { x: number; z: number }) => Math.hypot(p.x - q.x, p.z - q.z);
    expect(off(ORDER_PLACES.trees, middle(treeWest, treeEast))).toBeLessThan(0.3);
    expect(off(ORDER_PLACES.arch, middle(archNorth, archSouth))).toBeLessThan(0.3);
    expect(off(ORDER_PLACES["barrel-hay"], middle(barrel, hay))).toBeLessThan(0.3);
    for (const id of PLACES) {
      const place = ORDER_PLACES[id];
      const inside = PLACES.filter((other) => ORDER_PLACES[other].inside(place.x, place.z));
      if (id !== "barrel" && id !== "hay") expect(inside).toEqual([id]);
      // Somewhere in it she can stand with a hand's breadth to spare all round.
      let room = 0;
      for (let x = place.x - 5; x <= place.x + 5; x += 0.25) {
        for (let z = place.z - 5; z <= place.z + 5; z += 0.25) if (place.inside(x, z) && CASTLE_PARK.obstacles.every((o) => off(o, { x, z }) > o.reach + PONY.radius + 0.1)) room++;
      }
      // Two square metres and a half at the least for her middle to be in.
      expect(room * 0.0625, id).toBeGreaterThan(2.5);
      expect(place.inside(MEADOW.x + 40, MEADOW.z)).toBe(false);
    }
  });

  it("says where she is by the place that fits, and nothing out in the open", () => {
    for (const id of PLACES) if (id !== "barrel" && id !== "hay") expect(placeAt(ORDER_PLACES[id].x, ORDER_PLACES[id].z)).toBe(id);
    const { barrel, hay } = MEADOW_THINGS;
    expect(placeAt(barrel.x, barrel.z + 2)).toBe("barrel");
    expect(placeAt(hay.x, hay.z - 2.3)).toBe("hay");
    expect(placeAt(MEADOW.x + 3, MEADOW.z - 7)).toBeNull();
    expect(placeAt(MEADOW.x, MEADOW.z + 30)).toBeNull();
  });
});

describe("doing what an order says", () => {
  it("begins with Domino clear of every jump, the course's and the meadow's: asked to jump, she hops where she stands", () => {
    let s = startOrders(1, 3, 0);
    const told: OrdersEvent[] = [];
    for (let now = 1 / 60; now < 1.5; now += 1 / 60) {
      const step = tickOrders(s, now, { ...IDLE_REINS, jump: now > 0.2 }, CASTLE_PARK);
      s = step.state;
      told.push(...step.events);
    }
    expect(told.filter((e) => e.type === "pony").map((e) => e.type === "pony" && e.event.type)).toEqual(["hop", "land"]);
    // With room behind her for her own tail.
    for (const h of CASTLE_PARK.hurdles) for (const back of [0, 1.1]) expect(stepOver(h, ORDERS_START.x - Math.sin(ORDERS_START.yaw) * back, ORDERS_START.z - Math.cos(ORDERS_START.yaw) * back), h.id).toBe(0);
  });

  it("is jumping the fence it names, with a leap or by stepping over", () => {
    const order: OrderStep[] = [{ do: "jump", what: "moon" }];
    const leapt = jumpOver(given(order, before(moon)));
    expect(answers(leapt.events)).toEqual([{ type: "right", did: order[0], left: 3 }]);
    expect(leapt.state).toMatchObject({ phase: "rest", right: 1 });
    // The answer comes when she is down again.
    const all = kinds(leapt.events);
    expect(leapt.events.findIndex((e) => e.type === "pony" && e.event.type === "land")).toBeLessThan(all.indexOf("right"));
    const stepped = hold(given(order, before(moon)), 6, go({ throttle: 0.3 }));
    expect(answers(stepped.events)[0]).toEqual({ type: "right", did: order[0], left: 3 });
  });

  it("tells which fence it was when it was another, costs nothing, and lets the child try again", () => {
    const { state, events } = jumpOver(given([{ do: "jump", what: "moon" }], before(sun)));
    expect(answers(events)).toEqual([{ type: "other", did: { do: "jump", what: "sun" } }]);
    expect(state).toMatchObject({ phase: "play", right: 0, tries: 1 });
  });

  it("is stopping at the place it names, with Go let go, and not riding through it", () => {
    const arch = ORDER_PLACES.arch;
    const order: OrderStep[] = [{ do: "stop", where: "arch" }];
    // Through it at a trot, and on.
    const through = hold(given(order, { x: arch.x + 5, z: arch.z, yaw: -Math.PI / 2 }), 3, go({ throttle: 0.35 }));
    expect(answers(through.events)).toEqual([]);
    // Stopping under it.
    const into = hold(given(order, { x: arch.x + 0.6, z: arch.z, yaw: -Math.PI / 2 }), ORDERS.stood + 0.2);
    expect(answers(into.events)).toEqual([{ type: "right", did: order[0], left: 3 }]);
    // Rolling through a wide one with Go let go is no stop either: she comes to a stand beyond it.
    const wide = ORDER_PLACES["barrel-hay"];
    const rolling = given([{ do: "stop", where: "barrel-hay" }], { x: wide.x + 1.8, z: wide.z, yaw: Math.PI });
    const rolled = hold({ ...rolling, pony: { ...rolling.pony, kart: { ...rolling.pony.kart, speed: 6 } } }, 0.9);
    expect(rolled.state.pony.kart.speed).toBeGreaterThan(2);
    expect(answers(rolled.events)).toEqual([]);
    // Too soon is no answer yet, and neither is pushing against something with Go held.
    expect(answers(hold(given(order, { x: arch.x, z: arch.z }), ORDERS.stood - 0.2).events)).toEqual([]);
    const { hay } = MEADOW_THINGS;
    const pushing = given([{ do: "stop", where: "hay" }], { x: hay.x, z: hay.z + hay.radius + PONY.radius + 0.1, yaw: Math.PI });
    expect(answers(hold(pushing, 2, go({ throttle: 0.2 })).events)).toEqual([]);
  });

  it("takes the whole of the place it names, though it may be near another as well", () => {
    // Between the barrel and the shed, a pony is next to the one and in front of the other: either is right when it is asked for.
    const both = { x: -27.7, z: 38.9 };
    for (const where of ["barrel", "shed-front"] as const) expect(answers(hold(given([{ do: "stop", where }], both), 1).events), where).toEqual([{ type: "right", did: { do: "stop", where }, left: 3 }]);
  });

  it("tells where she is when it is another place, once for each time she stops there", () => {
    const { state, events } = hold(given([{ do: "stop", where: "trees" }], { ...ORDER_PLACES.arch, yaw: -Math.PI / 2 }), 9);
    expect(answers(events)).toEqual([{ type: "other", did: { do: "stop", where: "arch" } }]);
    const away = hold(state, 2.2, go({ throttle: 0.4 }));
    const back = { ...away.state, pony: standingPony({ ...ORDER_PLACES.arch, yaw: 0 }, CASTLE_PARK) };
    expect(answers(hold(back, 2).events)).toEqual([{ type: "other", did: { do: "stop", where: "arch" } }]);
    // Out in the open is nowhere in particular.
    expect(answers(hold(given([{ do: "stop", where: "trees" }], { x: MEADOW.x + 3, z: MEADOW.z - 7 }), 5).events)).toEqual([]);
  });

  it("lets her jump for fun on the way to a place, and stand still to think before a jump", () => {
    expect(answers(jumpOver(given([{ do: "stop", where: "trees" }], before(sun))).events)).toEqual([]);
    expect(answers(hold(given([{ do: "jump", what: "moon" }], ORDER_PLACES.arch), 9).events)).toEqual([]);
  });

  it("wants two things in their order: the second before the first is told of and does not count yet", () => {
    const steps: OrderStep[] = [
      { do: "jump", what: "moon" },
      { do: "stop", where: "arch" },
    ];
    const early = hold(given(steps, ORDER_PLACES.arch), 1.5);
    expect(answers(early.events)).toEqual([{ type: "early", did: steps[1] }]);
    expect(stepNow(early.state)).toEqual(steps[0]);
    const first = jumpOver({ ...early.state, pony: standingPony(before(moon), CASTLE_PARK), played: 0, since: 0 });
    expect(answers(first.events)).toEqual([{ type: "step", did: steps[0] }]);
    expect(stepNow(first.state)).toEqual(steps[1]);
    const second = hold({ ...first.state, pony: standingPony({ ...ORDER_PLACES.arch, yaw: 0 }, CASTLE_PARK) }, 1.5);
    expect(answers(second.events)).toEqual([{ type: "right", did: steps[1], left: 3 }]);
    // The same for a stop before a jump.
    const turned = jumpOver(given([steps[1], steps[0]], before(moon)));
    expect(answers(turned.events)).toEqual([{ type: "early", did: steps[0] }]);
    // Something that is no part of the order is simply something else.
    expect(answers(jumpOver(given(steps, before(sun))).events)).toEqual([{ type: "other", did: { do: "jump", what: "sun" } }]);
  });

  it("does not take the place she stopped at for the next order, nor answer while a turn is being cheered", () => {
    const { state, events } = hold(given([{ do: "stop", where: "arch" }], ORDER_PLACES.arch), 1 + QUAY.rest + 6);
    expect(answers(events)).toHaveLength(1);
    expect(kinds(events).filter((k) => k === "order")).toHaveLength(1);
    expect(state.phase).toBe("play");
    const cheered = given([{ do: "jump", what: "sun" }], before(moon), { phase: "rest", right: 1, since: 1.5 });
    expect(answers(jumpOver(cheered).events)).toEqual([]);
  });
});

describe("help with an order", () => {
  it("shows the way after two tries, or when a while has gone by, and tells what to do again and again", () => {
    const trees: Order = { steps: [{ do: "stop", where: "trees" }] };
    const quiet = hold(given([...trees.steps], { x: MEADOW.x + 3, z: MEADOW.z - 7 }), 64);
    expect(kinds(quiet.events)).toEqual(["remind", "glow", "remind", "remind", "remind"]);
    expect(TOLD_AGAIN).toBeLessThan(15);
    expect(ordersGuide(given([...trees.steps], ORDER_PLACES.arch))).toBeNull();
    expect(ordersGuide(quiet.state)).toEqual({ x: ORDER_PLACES.trees.x, z: ORDER_PLACES.trees.z });
    const tried = hold(given([...trees.steps], ORDER_PLACES.arch, { tries: 1 }), 1.5);
    expect(kinds(tried.events)).toEqual(["other", "glow"]);
    expect(ordersGuide(tried.state)).not.toBeNull();
    // To the fence itself, for a jump; and the light goes out again with the next order.
    const jump = { ...given([{ do: "jump", what: "moon" }], ORDER_PLACES.arch), lit: true };
    expect(ordersGuide(jump)).toEqual({ x: ORDER_FENCES.moon.x, z: ORDER_FENCES.moon.z });
    const done = hold({ ...given([{ do: "stop", where: "arch" }], ORDER_PLACES.arch), lit: true }, 1.5);
    expect(ordersGuide(done.state)).toBeNull();
  });

  it("lights the word to jump once help is there, for as long as a press will leap the fence asked for", () => {
    const moonward = (order: OrderStep, lit: boolean, at = before(moon)) => ({ ...given([order], at), lit });
    const jump: OrderStep = { do: "jump", what: "moon" };
    const seen: { near: boolean; lit: boolean }[] = [];
    let state = moonward(jump, true);
    for (let i = 1; i <= 240 && state.phase === "play"; i++) {
      state = tickOrders(state, i / 60, go(), CASTLE_PARK).state;
      seen.push({ near: Math.hypot(state.pony.kart.x - moon.x, state.pony.kart.z - moon.z) < 4, lit: orderJumpNow(state) });
      if (!orderJumpNow(state) || state.pony.mind.leap) continue;
      const pressed = tickOrders(state, state.time + 1 / 60, go({ jump: true }), CASTLE_PARK).state;
      expect(pressed.pony.mind.asked?.id ?? pressed.pony.mind.leap?.hurdle?.id).toBe(moon.id);
    }
    expect(seen.some((s) => s.near && s.lit)).toBe(true);
    // Over it, or stepping over it, there is no more to say.
    expect(seen[seen.length - 1].lit).toBe(false);
    // Not before the help is there, nor for another fence, nor when it is a place she is to stop at.
    const almost = hold(moonward(jump, true), 1.2, go()).state;
    expect(orderJumpNow(almost)).toBe(true);
    expect(orderJumpNow({ ...almost, lit: false })).toBe(false);
    expect(orderJumpNow({ ...almost, orders: [{ steps: [{ do: "jump", what: "sun" }] }] })).toBe(false);
    expect(orderJumpNow({ ...almost, orders: [{ steps: [{ do: "stop", where: "arch" }] }] })).toBe(false);
    expect(orderJumpNow({ ...almost, phase: "rest" })).toBe(false);
  });

  it("lights Go for a child who still stands when the way is shown, but never where she is to stand", () => {
    const { x, z } = ORDER_PLACES.barrel;
    const away = { x: x + 8, z: z + 3 };
    const quiet = hold(given([{ do: "stop", where: "barrel" }], away), QUAY.litTime - 1);
    expect(orderGoNow(quiet.state)).toBe(false);
    const shown = hold(quiet.state, 2);
    expect(shown.state.lit).toBe(true);
    expect(orderGoNow(shown.state)).toBe(true);
    // She is off, and it has done what it was for; backwards is no way on.
    expect(orderGoNow(hold(shown.state, 0.6, go()).state)).toBe(false);
    expect(orderGoNow(hold(shown.state, 0.6, { ...IDLE_REINS, brake: 1 }).state)).toBe(true);
    // Standing where she is to stop is all there is to do, and a jump cannot be made from there.
    expect(orderGoNow(given([{ do: "stop", where: "barrel" }], { x, z }, { lit: true }))).toBe(false);
    expect(orderGoNow(given([{ do: "jump", what: "moon" }], { x, z }, { lit: true }))).toBe(true);
    expect(orderGoNow(given([{ do: "jump", what: "moon" }], { x, z }, { lit: true, phase: "rest" }))).toBe(false);
    // Far off the meadow the way back is shown, whatever the order.
    const far = hold(given([{ do: "stop", where: "trees" }], { x: 20, z: 60 }), 5).state;
    expect([far.astray, orderGoNow(far)]).toEqual([true, true]);
  });

  it("shows the way back to a child who has ridden far off, says so again, and leaves the order as it was", () => {
    const far = hold(given([{ do: "stop", where: "trees" }], { x: 20, z: 60 }), 40);
    const told = kinds(far.events);
    expect(told.filter((k) => k === "astray").length).toBeGreaterThanOrEqual(3);
    expect(told).not.toContain("remind");
    expect(ordersGuide(far.state)).toEqual({ x: MEADOW.x, z: MEADOW.z });
    const back = hold({ ...far.state, pony: standingPony({ x: MEADOW.x + 3, z: MEADOW.z - 7, yaw: 0 }, CASTLE_PARK) }, 1);
    expect(back.state.astray).toBe(false);
    expect(stepNow(back.state)).toEqual({ do: "stop", where: "trees" });
    // A canter round the edge of the meadow is not far off.
    expect(kinds(hold(given([{ do: "stop", where: "trees" }], { x: MEADOW.x, z: MEADOW.z + MEADOW.halfZ + 5 }), 10).events)).not.toContain("astray");
  });
});

describe("a round of Royal Orders", () => {
  it("starts with the whole meadow in front of her and a clear way ahead", () => {
    const { pony } = startOrders(1, 5, 0);
    const [headX, headZ] = [Math.sin(pony.kart.yaw), Math.cos(pony.kart.yaw)];
    for (const thing of [...Object.values(MEADOW_THINGS), ...MEADOW_FENCES]) expect((thing.x - pony.kart.x) * headX + (thing.z - pony.kart.z) * headZ, JSON.stringify(thing)).toBeGreaterThan(1.5);
    for (let d = 0; d < 13; d += 0.5) {
      const at = { x: pony.kart.x + headX * d, z: pony.kart.z + headZ * d };
      for (const o of CASTLE_PARK.obstacles) expect(Math.hypot(o.x - at.x, o.z - at.z), `${d}`).toBeGreaterThan(o.reach + PONY.radius);
    }
    expect(placeAt(pony.kart.x, pony.kart.z)).toBeNull();
  });

  it("is carried through by a child who reads well, one who muddles and one who goes at a tenth of the speed", () => {
    for (const mood of ["deft", "muddled", "slow"] as OrdersMood[]) {
      for (const round of [1, 2, 3]) {
        const seeds = mood === "slow" ? [3] : [3, 17, 58];
        for (const seed of seeds) {
          const { state, events } = carryOut(round, seed, mood);
          const what = `${mood}, round ${round}, seed ${seed}: ${events.map((e) => e.type).filter((t) => t !== "pony").join(" ")}`;
          expect(state.phase, what).toBe("done");
          expect(events[events.length - 1], what).toEqual({ type: "done", passed: true });
          expect(kinds(events).filter((k) => k === "right"), what).toHaveLength(ORDERS.turns[round - 1]);
          if (mood === "deft") expect(kinds(events), what).not.toContain("other");
          if (mood === "muddled") expect(kinds(events), what).toContain("glow");
        }
      }
    }
  }, 60_000);

  it("can be done from anywhere in the meadow, every single order", () => {
    const steps: OrderStep[] = [...MEADOW_FENCES.map((f) => ({ do: "jump" as const, what: f.sign })), ...PLACES.map((where) => ({ do: "stop" as const, where }))];
    for (const step of steps) {
      for (const from of [
        { x: -35.8, z: 34, yaw: 0 },
        { x: -9, z: 47, yaw: 2 },
        { x: -20, z: 41.5, yaw: -2 },
      ]) {
        let state = given([step], from);
        const hands = ordersHands("deft");
        for (let i = 1; i < 60 * 40 && state.right === 0; i++) state = tickOrders(state, i / 60, hands(state), CASTLE_PARK).state;
        expect(state.right, `${stepText(step)} from ${from.x}, ${from.z}`).toBe(1);
      }
    }
  }, 60_000);

  it("goes the same at 30, 60, 90, 120 and 144 pictures a second", () => {
    const runs = [30, 60, 90, 120, 144].map((fps) => carryOut(3, 17, "deft", fps));
    const story = (run: (typeof runs)[number]) => answers(run.events);
    for (const run of runs) expect(story(run)).toEqual(story(runs[0]));
    const took = runs.map((run) => run.state.played);
    expect(Math.max(...took) - Math.min(...took)).toBeLessThan(6);
  }, 30_000);

  it("can still be ridden after anything at all that small hands do", () => {
    const { state } = carryOut(2, 5, "random");
    expect(state.phase).toBe("done");
  }, 30_000);

  it("stands still while the child's hands are busy, and counts no time that nobody saw go by", () => {
    let game = hold(startOrders(1, 5, 0), 1, go()).state;
    for (let i = 1; i < 60 * 5; i++) game = tickOrders(game, 1 + i / 60, null, CASTLE_PARK).state;
    expect(game.pony.kart.speed).toBe(0);
    const later = tickOrders(game, game.time + 900, go(), CASTLE_PARK);
    expect(later.state.played - game.played).toBeLessThan(0.2);
    expect(kinds(later.events)).not.toContain("glow");
    expect(Math.hypot(later.state.pony.kart.x - game.pony.kart.x, later.state.pony.kart.z - game.pony.kart.z)).toBeLessThan(0.5);
    // Standing with the settings open is no answer to an order.
    let waiting = given([{ do: "stop", where: "arch" }], ORDER_PLACES.arch);
    for (let i = 1; i < 60 * 5; i++) waiting = tickOrders(waiting, i / 60, null, CASTLE_PARK).state;
    expect(waiting.right).toBe(0);
  });
});

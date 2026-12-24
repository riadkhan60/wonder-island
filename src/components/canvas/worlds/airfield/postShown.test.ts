import { describe, expect, it } from "vitest";
import { POST, POST_FIELD, parcelAt, postTo, startWorldPost, tickWorldPost, type WorldPostEvent, type WorldPostState } from "@/game/logic/worldPost";
import type { PlaneInput } from "@/game/logic/plane";
import { CONTINENT_IDS, continent, continentAt, type ContinentId } from "@/game/world/airfield/continents";
import { HEDGE_ANIMALS, HEDGE_LYING, SLAB_TOP } from "@/game/world/airfield/layout";
import { getWorld } from "@/game/world/worlds";
import { pointAt } from "@/test/airfieldGames";
import { MIDDLE } from "./planeRide";
import { LOW_SIZE } from "./lowShots";
import { NAME, nameCard, PLATE } from "./gardenMap";
import { MARK, PARCEL } from "./postPieces";
import { type PostBurst, PostShown, type ShownParcel } from "./postShown";

const ground = (x: number, z: number) => Math.max(0, getWorld("airfield").supportHeight(x, z));
const NOTHING: PlaneInput = { steer: 0, throttle: 0, brake: 0 };
const PRESS: PlaneInput = { ...NOTHING, hop: true };
const HER = POST_FIELD.height + MIDDLE * LOW_SIZE;

/** A game that is played and looked at, frame by frame. */
class Table {
  state: WorldPostState;
  readonly shown = new PostShown(ground);
  readonly events: WorldPostEvent[] = [];
  readonly bursts: (PostBurst & { t: number })[] = [];
  t = 0;
  constructor(round: number, readonly fps = 60, readonly calm = false, seed = 5) {
    this.state = startWorldPost(round, seed, 0);
    this.look();
  }
  private look(dt = 0) {
    this.shown.show(this.state, dt, this.calm);
    this.bursts.push(...this.shown.bursts.map((burst) => ({ ...burst, t: this.t })));
  }
  step(hands: PlaneInput | null) {
    this.t += 1 / this.fps;
    const step = tickWorldPost(this.state, this.t, hands);
    this.state = step.state;
    this.events.push(...step.events);
    this.look(1 / this.fps);
  }
  /** Lets so many seconds go by; `look` is called after every frame. */
  run(seconds: number, hands: PlaneInput | null | (() => PlaneInput | null) = null, look?: () => void) {
    for (let i = Math.round(seconds * this.fps); i > 0; i--) {
      this.step(typeof hands === "function" ? hands() : hands);
      look?.();
    }
  }
  /** Sets her down over a place, flying east. */
  over({ x, z }: { x: number; z: number }) {
    this.state = { ...this.state, plane: { ...this.state.plane, x, z, yaw: Math.PI / 2, turning: 0, idle: 0, led: false } };
  }
  /** Lets go right over a lawn, and waits till it is down. */
  bring(id: ContinentId, look?: () => void) {
    this.over(continent(id).middle);
    this.step(PRESS);
    look?.();
    while (this.state.falling) {
      this.step(NOTHING);
      look?.();
    }
  }
  /** Flies on as a child does that knows them all, till the round is over. */
  finish(look?: () => void) {
    for (let i = 0; this.state.phase !== "done" && i < 200 * this.fps; i++) {
      const s = this.state;
      const over = continentAt(s.plane.x, s.plane.z);
      this.step({ ...pointAt(s.plane, postTo(s)), hop: over !== null && s.wanted.includes(over) && !s.falling });
      look?.();
    }
    expect(this.state.phase).toBe("done");
  }
  nameOf = (id: ContinentId) => this.shown.names[CONTINENT_IDS.indexOf(id)];
  animalOf = (id: ContinentId) => this.shown.lying[CONTINENT_IDS.indexOf(id)];
  lightOf = (id: ContinentId) => this.shown.lights[CONTINENT_IDS.indexOf(id)];
}
const lowest = (parcels: readonly ShownParcel[]) => [...parcels].sort((a, b) => a.y - b.y)[0];
/** The parcels that lie at a place, and not one that hangs over it. */
const near = ({ shown }: Table, at: { x: number; z: number }) => shown.parcels.filter(({ x, y, z }) => Math.hypot(x - at.x, z - at.z) < 0.2 && y < 2.5);
/** A lawn that nothing of this flight is for. */
const other = (s: WorldPostState, not: ContinentId[] = []) => CONTINENT_IDS.find((id) => !s.wanted.includes(id) && !not.includes(id))!;

describe("the parcels on the rope", () => {
  it("come down from her as a flight begins, one under the other, as many as there are to bring", () => {
    for (const round of [1, 2, 3]) {
      const table = new Table(round);
      table.run(0.05, NOTHING);
      expect(table.shown.parcels).toHaveLength(table.state.wanted.length);
      for (const { y, size } of table.shown.parcels) {
        expect(y).toBeGreaterThan(POST_FIELD.height - 2);
        expect(size).toBeLessThan(0.6);
      }
      table.run(1.5, NOTHING);
      const { parcels, rope } = table.shown;
      expect(parcels).toHaveLength(table.state.wanted.length);
      const [low, high] = [...parcels].sort((a, b) => a.y - b.y);
      expect(low.y).toBeCloseTo(POST.hangs, 2);
      if (high) {
        expect(high.y - low.y).toBeGreaterThan(PARCEL.tied);
        expect(high.y + PARCEL.tied).toBeLessThan(POST_FIELD.height);
        expect(high.ribbon).not.toBe(low.ribbon);
      }
      for (const { x, z, size } of parcels) {
        expect(size).toBeCloseTo(1, 6);
        expect(Math.hypot(x - table.state.plane.x, z - table.state.plane.z)).toBeLessThan(0.05);
      }
      // The rope goes from under her down to where the lowest is tied.
      expect(rope!.from).toBeGreaterThan(POST_FIELD.height);
      expect(rope!.from).toBeLessThan(HER);
      expect(rope!.to).toBeCloseTo(low.y + PARCEL.tied, 1);
    }
  });

  it("swing out a little as she turns, and never far", () => {
    for (const steer of [-1, 1]) {
      const table = new Table(1);
      table.run(1.5, NOTHING);
      const { plane } = table.state;
      // To the right of her on a turn to the left, and the other way round.
      const way = pointAt(plane, { x: plane.x + steer * 50, z: plane.z });
      let furthest = 0;
      table.run(0.6, way, () => {
        const { x, z, yaw } = table.state.plane;
        const [parcel] = table.shown.parcels;
        const right = (parcel.x - x) * -Math.cos(yaw) + (parcel.z - z) * Math.sin(yaw);
        furthest = Math.abs(right) > Math.abs(furthest) ? right : furthest;
        expect(Math.hypot(parcel.x - x, parcel.z - z)).toBeLessThan(0.9);
      });
      expect(Math.abs(furthest)).toBeGreaterThan(0.2);
      expect(Math.sign(furthest)).toBe(-steer);
    }
  });
});

describe("a parcel on its way down", () => {
  it("goes on from where it hung, out to the side in a bend as well, and the other one sinks to its place on the rope", () => {
    const table = new Table(3);
    table.over({ x: -20, z: -45 });
    table.run(1.5, NOTHING);
    const { plane } = table.state;
    const bend = { ...pointAt(plane, { x: plane.x, z: plane.z - 50 }) };
    table.run(0.35, bend);
    const [lower, upper] = [...table.shown.parcels].sort((a, b) => a.y - b.y).map((parcel) => ({ ...parcel }));
    const out = Math.hypot(lower.x - table.state.plane.x, lower.z - table.state.plane.z);
    expect(out).toBeGreaterThan(0.2);
    const of = (ribbon: number) => table.shown.parcels.find((parcel) => parcel.ribbon === ribbon)!;
    let [was, above] = [lower, upper];
    table.step({ ...bend, hop: true });
    for (let i = 0; i < 40; i++) {
      const [falls, sinks] = [of(lower.ribbon), of(upper.ribbon)].map((parcel) => ({ ...parcel }));
      // She flies on at nine metres a second and more; what falls stays behind.
      expect(Math.hypot(falls.x - was.x, falls.z - was.z), `${i}`).toBeLessThan(0.21);
      expect(was.y - falls.y, `${i}`).toBeLessThan(0.1);
      expect(Math.abs(above.y - sinks.y), `${i}`).toBeLessThan(0.16);
      [was, above] = [falls, sinks];
      table.step(NOTHING);
    }
    expect(above.y).toBeCloseTo(POST.hangs, 1);
  });

  it("goes from the rope to the ground without a jump, under a parachute that opens and folds, and the other takes its place on the rope", () => {
    for (const fps of [24, 60, 144]) {
      const table = new Table(3, fps);
      table.run(1.5, NOTHING);
      const [first] = table.state.wanted;
      const { ribbon } = lowest(table.shown.parcels);
      table.over(continent(first).middle);
      table.step(NOTHING);
      const mine = () => table.shown.parcels.find((parcel) => parcel.ribbon === ribbon)!;
      let was = { ...mine() };
      let widest = 0;
      let frames = 0;
      table.step(PRESS);
      while (table.state.falling) {
        const now = mine();
        expect(now.y).toBeLessThanOrEqual(was.y + 1e-9);
        expect(Math.hypot(now.x - was.x, now.y - was.y, now.z - was.z) * fps).toBeLessThan(12);
        widest = Math.max(widest, table.shown.chute!.open);
        if (++frames < fps * 0.05) expect(table.shown.chute!.open).toBeLessThan(0.2);
        // Its parachute is tied to it.
        expect(table.shown.chute).toMatchObject({ x: now.x, y: now.y, z: now.z });
        was = { ...now };
        table.step(NOTHING);
      }
      expect(widest).toBe(1);
      const { x, z } = table.state.landed[0];
      const down = mine();
      expect([down.x, down.z]).toEqual([expect.closeTo(x, 1), expect.closeTo(z, 1)]);
      expect(down.y).toBeCloseTo(ground(x, z), 0);
      // The other one hangs just as low now.
      const next = table.shown.parcels.find((parcel) => parcel.ribbon !== ribbon)!;
      expect(next.y).toBeCloseTo(POST.hangs, 1);
      table.run(0.5, NOTHING);
      expect(table.shown.chute).toBeNull();
    }
  });

  it("is there from the first moment, even if she lets go of it before it is wholly let down on its rope", () => {
    for (const wait of [0, 0.1, 0.3, 0.6]) {
      const table = new Table(1);
      table.run(wait, NOTHING);
      table.over(continent(table.state.wanted[0]).middle);
      table.step(PRESS);
      let before = Infinity;
      while (table.state.falling) {
        const at = parcelAt(table.state)!;
        expect(table.shown.parcels).toHaveLength(1);
        const [parcel] = table.shown.parcels;
        expect(Math.hypot(parcel.x - at.x, parcel.z - at.z)).toBeLessThan(1);
        expect(parcel.y).toBeLessThanOrEqual(before + 1e-9);
        before = parcel.y;
        table.step(NOTHING);
      }
      expect(before).toBeLessThan(0.4);
    }
  });
});

describe("a parcel that is where it belongs", () => {
  it("is opened with a cheer, once; the animal lies down on its plate, and the name of its land comes and stays till the round is over", () => {
    for (const round of [1, 2, 3]) {
      const table = new Table(round);
      table.run(1.6, NOTHING);
      const [first] = table.state.wanted;
      expect(table.nameOf(first)).toBe(0);
      expect(table.animalOf(first)).toBeCloseTo(round === 2 ? 1 : 0, 6);
      table.bring(first);
      expect(table.state.landed.map(({ at }) => at)).toEqual([first]);
      const { x, z } = table.state.landed[0];
      const there = () => near(table, { x, z }).length;
      expect(there()).toBe(1);
      table.run(0.3, NOTHING);
      expect(there()).toBe(1);
      table.run(1.6, NOTHING);
      expect(there()).toBe(0);
      const cheers = table.bursts.filter(({ kind }) => kind === "gift");
      expect(cheers).toHaveLength(1);
      expect([cheers[0].x, cheers[0].z]).toEqual([expect.closeTo(x, 3), expect.closeTo(z, 3)]);
      expect(cheers[0].y).toBeGreaterThan(ground(x, z) + 0.5);
      expect(table.animalOf(first)).toBeCloseTo(1, 1);
      expect(table.nameOf(first)).toBeCloseTo(1, 6);
      table.finish(() => {
        for (const { at } of table.state.landed) if (at === first) expect(table.nameOf(at)).toBeCloseTo(1, 6);
      });
      table.run(1, null);
      for (const id of CONTINENT_IDS) {
        const brought = table.state.landed.some(({ at }) => at === id);
        expect(table.nameOf(id), id).toBeCloseTo(brought ? 1 : 0, 6);
        expect(table.animalOf(id), id).toBeCloseTo(brought || round === 2 ? 1 : 0, 1);
      }
      expect(table.bursts.filter(({ kind }) => kind === "gift")).toHaveLength(table.state.landed.length);
      expect(table.bursts.filter(({ kind }) => kind !== "gift")).toEqual([]);
      // Nothing is left on the rope, on the ground or in the air.
      expect(table.shown.parcels).toEqual([]);
      expect(table.shown.rope).toBeNull();
      expect(table.shown.mark).toBeNull();
    }
  });

  it("lies on whatever is there: on the lawn, on the plate that comes up under it, or on one that has been there before", () => {
    const table = new Table(1);
    table.run(1.5, NOTHING);
    const [first] = table.state.wanted;
    const rests: number[] = [];
    table.bring(first);
    const { x, z } = table.state.landed[0];
    table.run(0.5, NOTHING, () => rests.push(near(table, { x, z })[0].y));
    expect(Math.min(...rests)).toBeGreaterThan(ground(x, z) - 0.02);
    // In the second round the animals lie there from the start.
    const second = new Table(2);
    second.run(2, NOTHING);
    second.bring(second.state.wanted[0]);
    const [lies] = near(second, second.state.landed[0]);
    expect(lies.y).toBeCloseTo(PLATE.top, 2);
  });

  it("is lifted by the animal that lies down under it, and never sinks into it", () => {
    for (const { animal, continent: id, x, z } of HEDGE_ANIMALS) {
      const table = new Table(1);
      table.state = { ...table.state, wanted: [id], flights: [[id], ...table.state.flights.slice(1)] };
      table.run(1.5, NOTHING);
      table.bring(id);
      const { x: atX, z: atZ } = table.state.landed[0];
      // It stands beside the hedge, which is smaller than the figure that lies down.
      expect(Math.abs(atX - x) < HEDGE_LYING.half[animal] + PARCEL.halfWide && Math.abs(atZ - z) < HEDGE_LYING.long, animal).toBe(true);
      let lifted = 0;
      table.run(0.8, NOTHING, () => {
        for (const { y, size } of near(table, { x: atX, z: atZ })) {
          if (size < 0.3) continue;
          expect(y, animal).toBeGreaterThan(Math.min(1, table.animalOf(id)) * (PLATE.top + PLATE.animal * 0.45) - 0.01);
          lifted = Math.max(lifted, y - ground(atX, atZ));
        }
      });
      expect(lifted, animal).toBeGreaterThan(0.15);
    }
  });

  it("is never covered by a name: that makes way for it, and comes back", () => {
    for (const first of CONTINENT_IDS) {
      const table = new Table(3);
      const rest = CONTINENT_IDS.filter((id) => id !== first);
      table.state = { ...table.state, wanted: [first, rest[0]], flights: [[first, rest[0]], [rest[1], rest[2]], [rest[3], rest[4]]] };
      table.run(1.5, NOTHING);
      table.bring(first);
      table.run(2, NOTHING);
      expect(table.nameOf(first)).toBe(1);
      const card = nameCard(first);
      table.over({ x: card.x + 1, z: card.z });
      table.step(PRESS);
      const { to } = table.state.falling!;
      while (table.state.falling) table.step(NOTHING);
      const lies = () => near(table, to).length;
      expect(lies(), first).toBe(1);
      table.run(1.2, NOTHING, () => {
        if (lies() > 0) expect(table.nameOf(first), first).toBe(0);
      });
      table.run(1.5, NOTHING);
      expect(table.nameOf(first), first).toBe(1);
    }
  });

  it("never stands in an animal, neither as it hangs nor as it falls nor as it lies", () => {
    for (const { animal, continent: id, x, z, height, radius } of HEDGE_ANIMALS) {
      const table = new Table(1);
      table.run(1.5, NOTHING);
      const clear = () => {
        for (const parcel of table.shown.parcels) {
          const beside = Math.abs(parcel.x - x) > radius + PARCEL.halfWide * parcel.size - 0.05 || Math.abs(parcel.z - z) > radius + PARCEL.halfDeep * parcel.size - 0.05;
          if (!beside && parcel.y < height + SLAB_TOP && table.animalOf(id) === 0) expect.fail(`${animal}: a parcel at ${parcel.y.toFixed(2)}, ${(parcel.x - x).toFixed(2)}, ${(parcel.z - z).toFixed(2)}`);
        }
      };
      for (const [dx, dz] of [[0, 0], [1.4, -0.6], [-0.5, 1.2]]) {
        table.over({ x: x + dx, z: z + dz });
        table.step(PRESS);
        clear();
        table.run(5, NOTHING, clear);
      }
    }
  });
});

describe("a parcel in the round of the animals", () => {
  it("lies on the lawn or on the plate beside the animal, never on it, and never sinks into it on its way down", () => {
    for (const { animal, continent: id, x, z } of HEDGE_ANIMALS) {
      const table = new Table(2);
      table.run(2, NOTHING);
      const faults: string[] = [];
      let low = Infinity;
      const clear = () => {
        for (const parcel of table.shown.parcels) {
          const beside = Math.abs(parcel.x - x) > HEDGE_LYING.half[animal] + PARCEL.halfWide * parcel.size - 0.05 || Math.abs(parcel.z - z) > HEDGE_LYING.long + PARCEL.halfDeep * parcel.size - 0.05;
          if (!beside && parcel.y < PLATE.top + PLATE.animal) faults.push(`${parcel.y.toFixed(2)}, ${(parcel.x - x).toFixed(2)}, ${(parcel.z - z).toFixed(2)}`);
          if (Math.hypot(parcel.x - x, parcel.z - z) < 7) low = Math.min(low, parcel.y);
        }
      };
      expect(table.animalOf(id), animal).toBe(1);
      for (const [dx, dz] of [[0, 0], [1.4, -0.6], [-0.5, 1.2]]) {
        table.over({ x: x + dx, z: z + dz });
        table.step(PRESS);
        clear();
        table.run(5, NOTHING, clear);
      }
      expect(faults, animal).toEqual([]);
      // Down on its plate, not in it, and not over it as if it still lay on the animal.
      expect(low, animal).toBeGreaterThan(SLAB_TOP - 0.01);
      expect(low, animal).toBeLessThan(PLATE.top + 0.05);
    }
  });
});

describe("a parcel on a lawn it is not for", () => {
  it("lies there for a while and goes off in a puff, and then another comes down from her on the rope", () => {
    for (const round of [1, 2, 3]) {
      const table = new Table(round);
      table.run(1.6, NOTHING);
      const wrong = other(table.state);
      const count = table.state.wanted.length;
      let to = { x: 0, z: 0 };
      table.bring(wrong, () => (to = table.state.falling?.to ?? to));
      expect(table.events.some((e) => e.type === "other")).toBe(true);
      const there = () => near(table, to).length;
      const [t] = [table.t];
      expect(there()).toBe(1);
      expect(table.shown.parcels).toHaveLength(count);
      // On grass there is no ring that goes out round it, as there is on the water.
      table.run(1, NOTHING, () => expect(table.shown.ripple).toBeNull());
      expect(there()).toBe(1);
      expect(table.shown.parcels).toHaveLength(count);
      table.run(1, NOTHING);
      expect(there()).toBe(0);
      expect(table.bursts.map(({ kind }) => kind)).toEqual(["puff"]);
      expect(table.bursts[0].t - t).toBeGreaterThan(1);
      table.run(0.8, NOTHING);
      expect(table.shown.parcels).toHaveLength(count);
      expect(lowest(table.shown.parcels).y).toBeCloseTo(POST.hangs, 1);
      if (count === 2) expect(new Set(table.shown.parcels.map(({ ribbon }) => ribbon)).size).toBe(2);
    }
  });

  it("brings up the name of that land for as long as it is spoken of, unless it is an animal that is asked for: where that one lives is for the child to find", () => {
    for (const round of [1, 2, 3]) {
      const table = new Table(round);
      table.run(1.6, NOTHING);
      const wrong = other(table.state);
      table.bring(wrong);
      table.run(0.8, NOTHING);
      expect(table.nameOf(wrong)).toBeCloseTo(round === 2 ? 0 : 1, 6);
      expect(table.animalOf(wrong)).toBeCloseTo(round === 2 ? 1 : 0, 0);
      table.run(2.4, NOTHING);
      expect(table.nameOf(wrong)).toBeCloseTo(round === 2 ? 0 : 1, 6);
      table.run(2.4, NOTHING);
      expect(table.nameOf(wrong)).toBe(0);
    }
  });

  it("lets the animal whose lawn it is nod, in the round that is about the animals", () => {
    const table = new Table(2);
    table.run(2, NOTHING);
    const wrong = other(table.state);
    table.bring(wrong);
    let [least, most] = [1, 1];
    table.run(1.2, NOTHING, () => {
      least = Math.min(least, table.animalOf(wrong));
      most = Math.max(most, table.animalOf(wrong));
    });
    expect(most - least).toBeGreaterThan(0.05);
    expect(most).toBeLessThan(1.25);
    expect(table.animalOf(wrong)).toBeCloseTo(1, 1);
  });
});

describe("a parcel in the water", () => {
  it("splashes, floats with a ring going out round it, and goes off in a puff; and then there is another on the rope", () => {
    const table = new Table(1);
    table.run(1.6, NOTHING);
    table.over({ x: -40, z: -50 });
    table.step(PRESS);
    while (table.state.falling) table.step(NOTHING);
    expect(table.events.some((e) => e.type === "splash")).toBe(true);
    expect(table.bursts.map(({ kind }) => kind)).toEqual(["splash"]);
    let [far, strong] = [0, 2];
    table.run(1, NOTHING, () => {
      const floats = lowest(table.shown.parcels);
      expect(Math.hypot(floats.x + 40, floats.z + 50)).toBeLessThan(0.3);
      // It lies in the water, and most of it looks out.
      expect(floats.y).toBeLessThan(0.05);
      expect(floats.y).toBeGreaterThan(-0.75);
      const { ripple } = table.shown;
      expect(ripple!.far).toBeGreaterThan(far);
      expect(ripple!.strong).toBeLessThan(strong);
      [far, strong] = [ripple!.far, ripple!.strong];
    });
    expect(far).toBeGreaterThan(PARCEL.halfWide * 1.6);
    table.run(1, NOTHING);
    expect(table.shown.ripple).toBeNull();
    expect(table.bursts.map(({ kind }) => kind)).toEqual(["splash", "puff"]);
    table.run(0.8, NOTHING);
    expect(table.shown.parcels).toHaveLength(1);
    expect(table.shown.parcels[0].y).toBeCloseTo(POST.hangs, 1);
  });
});

describe("the mark", () => {
  it("is right under her as long as something hangs there, and tells nothing of the wind", () => {
    const table = new Table(3);
    table.run(1.2, NOTHING);
    // Along the shore of a lawn that is asked for: the wind would carry it there, and the mark does not say so.
    table.state = { ...table.state, wanted: ["australia", "asia"], flights: [["australia", "asia"], ...table.state.flights.slice(1)] };
    for (let x = 24; x < 34; x += 0.5) {
      table.over({ x, z: -52 });
      table.step(NOTHING);
      const { plane } = table.state;
      expect(table.shown.mark).toMatchObject({ x: plane.x, z: plane.z, size: 1 });
    }
  });

  it("stays where a parcel comes down until it is there, moves over to the shore if the wind takes it there, and is gone while there is none to let go of", () => {
    const table = new Table(1);
    table.run(1.5, NOTHING);
    const [first] = table.state.wanted;
    table.over(continent(first).middle);
    table.step(PRESS);
    const { to } = table.state.falling!;
    table.run(0.4, NOTHING);
    while (table.state.falling) {
      expect(table.shown.mark).toMatchObject({ x: to.x, z: to.z, size: 1 });
      table.step(NOTHING);
    }
    table.run(0.4, NOTHING);
    expect(table.state.wanted).toEqual([]);
    expect(table.shown.mark).toBeNull();
  });

  it("goes over to where the parcel comes down without a jump, and is there well before it", () => {
    for (const round of [1, 2]) {
      for (const { continent: id, x, z } of HEDGE_ANIMALS) {
        const table = new Table(round);
        table.run(2, NOTHING);
        // Right over the animal, so that the wind takes the parcel some way.
        table.over({ x: x + 0.2, z });
        table.step(PRESS);
        const { to } = table.state.falling!;
        const far = Math.hypot(to.x - table.shown.mark!.x, to.z - table.shown.mark!.z);
        expect(far, id).toBeGreaterThan(0.6);
        let was = { ...table.shown.mark! };
        for (let i = 0; i < 24; i++) {
          table.step(NOTHING);
          const now = { ...table.shown.mark! };
          expect(Math.hypot(now.x - was.x, now.z - was.z), `${id}, ${i}`).toBeLessThan(far * 0.1);
          was = now;
        }
        expect(Math.hypot(was.x - to.x, was.z - to.z), id).toBeLessThan(1e-6);
        expect(table.state.falling, id).not.toBeNull();
      }
    }
  });

  it("lies on whatever is there: over the flowers of a lawn, on the back of the bank, and on an animal on its plate", () => {
    const table = new Table(2);
    table.run(2, NOTHING);
    const around = Array.from({ length: 24 }, (_, i) => ({ dx: Math.cos((i / 24) * Math.PI * 2) * MARK.radius, dz: Math.sin((i / 24) * Math.PI * 2) * MARK.radius }));
    for (const { x, z } of [continent("africa").middle, continent("asia").middle, { x: 0, z: -25 }, { x: 14, z: -29 }, { x: -40, z: -50 }, { x: 12, z: -70 }]) {
      table.over({ x, z });
      table.step(NOTHING);
      const { mark, lying } = table.shown;
      const plate = HEDGE_ANIMALS.some((spec, i) => lying[i] > 0.9 && Math.hypot(x - spec.x, z - spec.z) < PLATE.radius + MARK.radius);
      const under = plate ? PLATE.top + PLATE.animal : Math.max(...around.map(({ dx, dz }) => ground(mark!.x + dx, mark!.z + dz))) + 0.3;
      expect(mark!.y, `${x}, ${z}`).toBeGreaterThan(under);
      expect(mark!.y, `${x}, ${z}`).toBeLessThan(under + 0.4);
    }
  });

  it("rises over a plate or a name before it touches it, and without a jump", () => {
    const table = new Table(1);
    table.run(1.6, NOTHING);
    const [first] = table.state.wanted;
    table.bring(first);
    table.run(3.5, NOTHING);
    const { x, z } = continent(first).middle;
    const card = nameCard(first);
    let was: number | null = null;
    for (let north = 14; north > -14; north -= 0.15) {
      table.over({ x: x + 0.3, z: z + north });
      table.step(NOTHING);
      const { mark } = table.shown;
      if (was !== null) expect(Math.abs(mark!.y - was), `${north}`).toBeLessThan(0.35);
      was = mark!.y;
      if (Math.hypot(mark!.x - x, mark!.z - z) < PLATE.radius + MARK.radius) expect(was, `${north}`).toBeGreaterThan(PLATE.top + PLATE.animal);
      if (Math.abs(mark!.z - card.z) < card.halfZ + MARK.radius) expect(was, `${north}`).toBeGreaterThan(NAME.top + 0.05);
    }
  });
});

describe("the light on the lawns", () => {
  it("is white on the one that a parcel hangs over, all its lands, and on no other", () => {
    const table = new Table(3);
    table.run(1.5, NOTHING);
    for (const id of CONTINENT_IDS) {
      table.over(continent(id).middle);
      table.run(0.25, NOTHING);
      expect(continentAt(table.state.plane.x, table.state.plane.z)).toBe(id);
      for (const each of CONTINENT_IDS) expect(table.lightOf(each), `${id} ${each}`).toEqual({ white: expect.closeTo(each === id ? 1 : 0, each === id ? 6 : 0), gold: 0 });
    }
  });

  it("is gold on those that are asked for once the child is to be helped, and an arrow beside her points the way to the nearest that is far off", () => {
    const table = new Table(3);
    table.run(1.5, NOTHING);
    const { wanted } = table.state;
    table.over({ x: -50, z: -45 });
    table.run(0.1, NOTHING);
    expect(table.shown.way.size).toBe(0);
    table.state = { ...table.state, lit: true };
    table.run(0.6, NOTHING);
    for (const id of CONTINENT_IDS) expect(table.lightOf(id).gold, id).toBe(wanted.includes(id) ? 1 : 0);
    const { way } = table.shown;
    const { plane } = table.state;
    const to = postTo(table.state);
    if (Math.hypot(to.x - plane.x, to.z - plane.z) > 20) {
      expect(way.size).toBe(1);
      const [dx, dz] = [way.x - plane.x, way.z - plane.z];
      expect(Math.hypot(dx, dz)).toBeGreaterThan(4);
      expect(Math.hypot(dx, dz)).toBeLessThan(9);
      expect(Math.cos(Math.atan2(dx, dz) - Math.atan2(to.x - plane.x, to.z - plane.z))).toBeGreaterThan(0.99);
      expect(Math.cos(way.yaw - Math.atan2(dx, dz))).toBeGreaterThan(0.99);
      expect(way.y).toBeCloseTo(HER, 1);
    }
    // While one comes down that is what there is to watch, and after that it is there again.
    table.over({ x: -50, z: -45 });
    table.step(PRESS);
    table.run(0.4, NOTHING);
    expect(table.state.falling).not.toBeNull();
    expect(table.shown.way.size).toBe(0);
    while (table.state.falling) table.step(NOTHING);
    table.over({ x: -50, z: -45 });
    table.run(0.4, NOTHING);
    if (Math.hypot(postTo(table.state).x + 50, postTo(table.state).z + 45) > 20) expect(table.shown.way.size).toBe(1);
    // Over it there is no need of an arrow.
    table.over(to);
    table.run(0.5, NOTHING);
    expect(table.shown.way.size).toBe(0);
  });
});

describe("a round of World Post as it is seen", () => {
  it("has all seven animals lie there from the start if they are what is asked for, and none of them otherwise", () => {
    for (const round of [1, 2, 3]) {
      const table = new Table(round);
      expect(Math.max(...table.shown.lying)).toBe(0);
      table.run(2, NOTHING);
      for (const share of table.shown.lying) expect(share).toBeCloseTo(round === 2 ? 1 : 0, 6);
    }
  });

  it("is the same at any number of pictures a second", () => {
    const seen = [24, 60, 144].map((fps) => {
      const table = new Table(2, fps);
      table.run(1.5, NOTHING);
      table.bring(other(table.state));
      table.run(3, NOTHING);
      table.finish();
      table.run(1, null);
      return { bursts: table.bursts.map(({ kind }) => kind), names: table.shown.names, lying: table.shown.lying, parcels: table.shown.parcels };
    });
    expect(seen[0].bursts).toEqual(seen[1].bursts);
    expect(seen[2].bursts).toEqual(seen[1].bursts);
    for (const each of seen) {
      expect(each.parcels).toEqual([]);
      expect(each.names).toEqual(seen[1].names);
      each.lying.forEach((share) => expect(share).toBeCloseTo(1, 6));
    }
  });

  it("shows everything without a spring to whoever wants less motion", () => {
    const table = new Table(2, 60, true);
    let most = 0;
    const look = () => (most = Math.max(most, ...table.shown.lying, ...table.shown.names, ...table.shown.parcels.map(({ size }) => size)));
    table.run(1.5, NOTHING, look);
    table.bring(table.state.wanted[0], look);
    // It neither hops nor sways.
    const rests = new Set<number>();
    table.run(0.4, NOTHING, () => {
      look();
      for (const { y } of near(table, table.state.landed[0])) rests.add(Math.round(y * 1000));
    });
    expect(rests.size).toBe(1);
    table.run(1.5, NOTHING, look);
    expect(most).toBeLessThanOrEqual(1);
    expect(table.shown.names.filter((size) => size === 1)).toHaveLength(1);
  });

  it("hangs and floats quite still for whoever wants less motion, in a bend as well", () => {
    const sway = (calm: boolean) => {
      const table = new Table(1, 60, calm);
      table.run(1.5, NOTHING);
      const { plane } = table.state;
      let [out, turned] = [0, 0];
      table.run(0.7, pointAt(plane, { x: plane.x + 50, z: plane.z }), () => {
        const [{ x, z, yaw }] = table.shown.parcels;
        out = Math.max(out, Math.hypot(x - table.state.plane.x, z - table.state.plane.z));
        turned = Math.max(turned, Math.abs(yaw));
      });
      table.over({ x: -40, z: -50 });
      table.step(PRESS);
      while (table.state.falling) table.step(NOTHING);
      const floats: number[] = [];
      table.run(1, NOTHING, () => floats.push(lowest(table.shown.parcels).y));
      return { out, turned, bobs: Math.max(...floats) - Math.min(...floats) };
    };
    expect(sway(true)).toEqual({ out: 0, turned: 0, bobs: 0 });
    const { out, turned, bobs } = sway(false);
    expect(Math.min(out, turned, bobs)).toBeGreaterThan(0.1);
  });

  it("leaves nothing lying about if a round is begun while a parcel is still on its way or on the ground", () => {
    for (const wait of [1.3, 2.3]) {
      const table = new Table(1);
      table.run(1.5, NOTHING);
      table.over(continent(other(table.state)).middle);
      table.step(PRESS);
      table.run(wait, NOTHING);
      expect(table.shown.parcels.some(({ y }) => y < 3)).toBe(true);
      table.state = startWorldPost(2, 78, table.t);
      table.step(NOTHING);
      const { parcels, chute, bursts } = table.shown;
      expect(parcels).toHaveLength(table.state.wanted.length);
      for (const { y } of parcels) expect(y).toBeGreaterThan(POST_FIELD.height - 2);
      expect(chute).toBeNull();
      expect(bursts).toEqual([]);
      expect(table.shown.lights.every(({ white, gold }) => white < 0.1 && gold === 0)).toBe(true);
    }
  });

  it("begins afresh with every round", () => {
    const table = new Table(3);
    table.finish();
    expect(table.shown.names.filter((size) => size > 0).length).toBeGreaterThan(4);
    table.state = startWorldPost(1, 77, table.t);
    table.run(1.5, NOTHING);
    expect(table.shown.names).toEqual(CONTINENT_IDS.map(() => 0));
    expect(table.shown.lying).toEqual(CONTINENT_IDS.map(() => 0));
    expect(table.shown.parcels).toHaveLength(1);
    expect(NAME.top).toBeGreaterThan(PLATE.top - 0.1);
  });
});

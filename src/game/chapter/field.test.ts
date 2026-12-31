import { describe, expect, it } from "vitest";
import { angleDelta } from "@/game/core/math";
import { CAMERA, PLAYER } from "@/game/config/player";
import { orbit, type Shot } from "@/game/logic/cameraGlide";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { SCREENS, seen } from "@/test/screen";
import {
  TOGETHER,
  callAll,
  fieldShot,
  howManyFollow,
  isEverybodyThere,
  isFieldFree,
  lookFromAbove,
  newField,
  nextShape,
  sowAgain,
  tapOn,
  tickField,
  type CallName,
  type FieldEvent,
  type FieldInput,
  type FieldState,
} from "./field";
import type { Room } from "@/game/state/runtime";
import { fieldHeight } from "./fieldGround";
import { FieldCrowd } from "./fieldCrowd";
import { FIELD, FIELD_START } from "./fieldPlaces";
import { FLIERS, WALKERS, shapePlaces } from "./formations";

const VIEW = { yaw: Math.PI, pitch: 0.64, distance: 18 };

/** What a pretend child does in a moment: which way they run and how fast; and everything else they may do. */
interface Does {
  way?: number;
  speed?: number;
  hop?: boolean;
  hands?: boolean;
  busy?: boolean;
  call?: CallName;
  tap?: string;
  up?: boolean;
  sow?: boolean;
  /** They tap on the picture, and on nobody in it. */
  touch?: boolean;
}

/** A visit to the field. Who is near him and how much of it is in flower is made up. */
class Visit {
  field: FieldState;
  readonly milo = { x: FIELD_START.x, y: FIELD_START.y, z: FIELD_START.z, yaw: Math.PI };
  now = 100;
  open = 0;
  near: string | null = null;
  /** Whether they have asked for less motion. */
  calm = false;
  view = { ...VIEW };
  ready: (world: WorldId) => boolean = () => true;
  readonly events: (FieldEvent & { at: number })[] = [];
  readonly stages: { stage: string; at: number }[] = [];

  constructor(
    private readonly fps = 30,
    known: { picture?: number; followed?: boolean } = {},
  ) {
    this.field = newField(this.now, known.picture ?? 0, known.followed ?? false);
    this.note();
  }

  private note(): void {
    if (this.field.stage !== this.stages[this.stages.length - 1]?.stage) this.stages.push({ stage: this.field.stage, at: this.now - 100 });
  }

  private take({ state, events }: { state: FieldState; events: FieldEvent[] }): void {
    this.field = state;
    for (const event of events) this.events.push({ ...event, at: this.now - 100 });
    this.note();
  }

  go(seconds: number, does: Does | ((spent: number) => Does) = {}): this {
    for (let i = 0; i < Math.round(seconds * this.fps); i++) {
      const { way, speed = PLAYER.runSpeed, hop = false, hands = false, busy = false, call, tap, up, sow, touch = false } = typeof does === "function" ? does(i / this.fps) : i === 0 || typeof does.way === "number" || does.busy || does.hands ? does : {};
      this.now += 1 / this.fps;
      const free = isFieldFree(this.field);
      if (call) this.take(callAll(this.field, call, this.view.yaw));
      if (tap) this.take(tapOn(this.field, tap));
      if (up) this.take(lookFromAbove(this.field));
      if (sow) this.take(sowAgain(this.field));
      if (free && way !== undefined) {
        this.milo.x += (Math.sin(way) * speed) / this.fps;
        this.milo.z += (Math.cos(way) * speed) / this.fps;
        this.milo.y = fieldHeight(this.milo.x, this.milo.z);
        this.milo.yaw = way;
      }
      const input: FieldInput = { milo: this.milo, hands: hands || hop || way !== undefined, hopped: free && hop, touched: touch, busy, calm: this.calm, view: this.view, ready: this.ready, near: this.near, open: this.open };
      this.take(tickField(this.field, this.now, input));
    }
    return this;
  }

  /** Everybody has come, and he stands among them. */
  settled(): this {
    return this.go(TOGETHER.arrives.most + 12);
  }

  of<T extends FieldEvent["type"]>(type: T): (Extract<FieldEvent, { type: T }> & { at: number })[] {
    return this.events.filter((event): event is Extract<FieldEvent, { type: T }> & { at: number } => event.type === type);
  }

  get spent(): number {
    return this.now - 100;
  }
}

describe("as he comes to Friendship Field", () => {
  it("he sees how wide and empty it is, and the first families come up to him, and then the camera is with him", () => {
    const visit = new Visit().go(14);
    expect(visit.stages.map(({ stage }) => stage)).toEqual(["arrival", "together"]);
    const [, together] = visit.stages;
    expect(visit.of("comes").filter(({ at }) => at < together.at - TOGETHER.reach).length).toBeGreaterThanOrEqual(3);
    // And no longer than that.
    expect(together.at).toBeLessThan(10.5);
  });

  it("and he need not wait long for families that are slow in coming", () => {
    const visit = new Visit();
    visit.ready = () => visit.spent > 60;
    visit.go(14);
    expect(visit.stages[1]?.stage).toBe("together");
    expect(visit.stages[1].at).toBeGreaterThan(5);
  });

  it("and whoever wants to be off is off at once, with the camera after him in a moment", () => {
    const visit = new Visit();
    expect(isFieldFree(visit.field)).toBe(true);
    visit.go(4, { way: 0 });
    expect(visit.milo.z).toBeGreaterThan(20);
    expect(visit.stages[1].at).toBeGreaterThan(1);
    expect(visit.stages[1].at).toBeLessThan(2.5);
  });

  it("everybody comes running, one family after another in the order in which he has met them", () => {
    const visit = new Visit();
    expect(howManyFollow(visit.field)).toBe(0);
    // At first there is nobody: the field has to be seen empty.
    visit.go(1);
    expect(visit.of("comes")).toHaveLength(0);
    let before = 0;
    for (let i = 0; i < 14; i++) {
      visit.go(1);
      expect(howManyFollow(visit.field)).toBeGreaterThanOrEqual(before);
      before = howManyFollow(visit.field);
    }
    const came = visit.of("comes");
    expect(came.map(({ world }) => world)).toEqual(WORLD_IDS);
    came.slice(1).forEach(({ at }, i) => expect(at - came[i].at).toBeGreaterThan(0.25));
    expect(came[came.length - 1].at).toBeLessThan(11);
    expect(before).toBe(WALKERS.length + FLIERS.length);
    expect(isEverybodyThere(visit.field)).toBe(true);
    expect(visit.of("all-here")).toHaveLength(1);
    // Told when the last ones have reached him, not when they set out.
    expect(visit.of("all-here")[0].at - came[came.length - 1].at).toBeGreaterThan(3);
  });

  it("each as soon as it can be drawn, and nobody waits for one that cannot yet", () => {
    const visit = new Visit();
    visit.ready = (world) => world !== "snow" && (world !== "valley" || visit.spent > 20);
    visit.go(30);
    const at = Object.fromEntries(visit.of("comes").map((event) => [event.world, event.at]));
    expect(at.airfield).toBeLessThan(11);
    expect(at.valley).toBeGreaterThan(20);
    expect(at.valley).toBeLessThan(20.5);
    expect(at.snow).toBeUndefined();
    expect(visit.of("all-here")).toHaveLength(0);
    expect(isEverybodyThere(visit.field)).toBe(false);
    // The field works with whoever is there.
    visit.go(1, { call: "line" });
    expect(visit.field.call?.kind).toBe("line");
  });
});

describe("whoever he stands beside", () => {
  it("says who they are as soon as he has stood there for a moment, and nobody while he runs past, or walks", () => {
    const visit = new Visit().settled();
    visit.near = "pip";
    visit.go(5, { way: 0 });
    visit.go(5, { way: Math.PI, speed: PLAYER.walkSpeed });
    expect(visit.of("hello")).toHaveLength(0);
    expect(visit.field.near).toBeNull();
    visit.go(3);
    expect(visit.of("hello").map(({ who }) => who)).toEqual(["pip"]);
    expect(visit.field.near).toBe("pip");
    // As he runs off the plate goes, but not before it could be read.
    visit.go(0.5, { way: 0 });
    visit.go(3, { way: 0 });
    expect(visit.field.near).toBeNull();
  });

  it("one after another, each with time to be heard", () => {
    const visit = new Visit().settled();
    const names = ["pip", "pop", "bruno", "hazel"];
    visit.go(8, (t) => {
      visit.near = names[Math.floor(t * 4) % names.length];
      return {};
    });
    const said = visit.of("hello");
    expect(said.length).toBeGreaterThan(3);
    said.slice(1).forEach(({ at }, i) => expect(at - said[i].at).toBeGreaterThan(1.1));
  });

  it("is not heard again right away when he stops beside them once more, but their name is on the plate", () => {
    const visit = new Visit().settled();
    visit.near = "pip";
    visit.go(3);
    visit.go(3, { way: 0 });
    visit.go(3);
    expect(visit.of("hello")).toHaveLength(1);
    expect(visit.field.near).toBe("pip");
    visit.go(TOGETHER.again, { way: 0 });
    visit.go(2);
    expect(visit.of("hello")).toHaveLength(2);
  });

  it("waits while he reads a card", () => {
    const visit = new Visit().settled();
    visit.near = "pip";
    visit.go(6, { busy: true });
    expect(visit.of("hello")).toHaveLength(0);
    visit.go(1);
    expect(visit.of("hello")).toHaveLength(1);
  });

  it("answers a tap wherever they are, with a hop and their name", () => {
    const visit = new Visit().settled();
    visit.near = "pip";
    visit.go(2, (t) => (t === 0 ? { tap: "bruno" } : { way: 0 }));
    expect(visit.of("hello").map(({ who }) => who)).toEqual(["bruno"]);
    expect(visit.field.tapped).toEqual({ who: "bruno", at: expect.closeTo(visit.now - 2, 1) });
    // Each tap is answered, also a second one on the same friend.
    visit.go(0.5, { tap: "bruno" });
    expect(visit.of("hello")).toHaveLength(2);
  });

  it("leaves a name that was tapped for to be read, before whoever stands beside him has the plate again", () => {
    const visit = new Visit().settled();
    visit.near = "pip";
    visit.go(3).go(2.2, { tap: "bruno" });
    expect(visit.field.near).toBe("bruno");
    visit.go(1);
    expect(visit.field.near).toBe("pip");
  });

  it("is quiet while they all stand in a shape, for then that is what there is to be seen; but whoever is tapped answers", () => {
    const visit = new Visit().settled();
    visit.near = "pip";
    visit.go(3);
    visit.near = "pop";
    visit.go(0.05, { call: "shape" });
    expect(visit.field.near).toBeNull();
    visit.go(4);
    expect(visit.field.near).toBeNull();
    expect(visit.of("hello").map(({ who }) => who)).toEqual(["pip"]);
    visit.go(1, { tap: "bruno" });
    expect(visit.field.near).toBe("bruno");
    visit.go(TOGETHER.shape);
    expect(visit.field.call).toBeNull();
    expect(visit.field.near).toBe("pop");
  });

  it("nobody answers who has not come yet, or who is not there at all", () => {
    const visit = new Visit();
    visit.ready = (world) => world !== "snow";
    visit.settled().go(0.2, { tap: "penny" });
    expect(visit.of("hello")).toHaveLength(0);
    expect(visit.field.tapped).toBeNull();
    expect(tapOn(visit.field, "nobody").state).toBe(visit.field);
  });
});

describe("the four calls", () => {
  it("hooray: everybody cheers, and again once they have", () => {
    const visit = new Visit().settled();
    visit.go(0.4, { call: "hooray" });
    const first = visit.field.cheered;
    expect(first).toBeCloseTo(visit.now - 0.4, 1);
    // Pressed again and again: they are in the middle of it.
    visit.go(1, (t) => ({ call: t < 1 ? "hooray" : undefined }));
    expect(visit.field.cheered).toBe(first);
    expect(visit.of("calls")).toHaveLength(1);
    visit.go(1.5).go(0.2, { call: "hooray" });
    expect(visit.field.cheered).toBeGreaterThan(first);
    expect(visit.of("calls").map(({ call }) => call)).toEqual(["hooray", "hooray"]);
  });

  it("line: two by two behind him for as long as he likes, until it is called again", () => {
    const visit = new Visit().settled();
    visit.view = { ...VIEW, yaw: 1 };
    visit.go(1, { call: "line" });
    expect(visit.field.call).toMatchObject({ kind: "line", yaw: 1 });
    visit.go(40, { way: 0.3 });
    expect(visit.field.call?.kind).toBe("line");
    visit.go(1, { call: "line" });
    expect(visit.field.call).toBeNull();
    expect(visit.of("calls").map(({ call }) => call)).toEqual(["line", "together"]);
  });

  it("shapes: one after another, with him in the middle", () => {
    const visit = new Visit().settled();
    const shapes = [];
    for (let i = 0; i < 5; i++) {
      visit.go(3, { call: "shape" });
      shapes.push(visit.field.call?.shape);
    }
    expect(shapes).toEqual(["heart", "star", "smile", "dance", "heart"]);
    // And what comes next is known before.
    expect(nextShape(visit.field)).toBe("star");
    expect(nextShape(newField(0, 0, false))).toBe("heart");
    expect(visit.of("calls").map(({ call }) => call)).toEqual(shapes);
    // Each of them is a call of its own for the crowd.
    expect(visit.field.call!.at).toBeCloseTo(visit.now - 3, 1);
  });

  it("a shape is over when he walks off, or by itself after a while; the next one comes the next time", () => {
    const visit = new Visit().settled();
    visit.go(2, { call: "shape" });
    // A little step does not matter.
    visit.go(0.2, { way: 0, speed: 3 });
    expect(visit.field.call?.shape).toBe("heart");
    visit.go(1, { way: 0 });
    expect(visit.field.call).toBeNull();
    visit.go(2, { call: "shape" });
    expect(visit.field.call?.shape).toBe("star");
    visit.go(12);
    expect(visit.field.call).toBeNull();
    visit.go(2, { call: "shape" });
    visit.go(12);
    visit.go(11.5, { call: "shape" });
    // To dance once round takes longer.
    expect(visit.field.call?.shape).toBe("dance");
    visit.go(3.5);
    expect(visit.field.call).toBeNull();
    // Nothing is said when it is over by itself: they are simply round him again.
    expect(visit.of("calls")).toHaveLength(4);
  });

  it("two presses in one moment are one", () => {
    const visit = new Visit().settled();
    visit.go(0.2, () => ({ call: "shape" }));
    expect(visit.field.call?.shape).toBe("heart");
    expect(visit.of("calls")).toHaveLength(1);
  });

  it("hug: everybody comes close, and lets go again", () => {
    const visit = new Visit().settled();
    visit.go(2, { call: "hug" });
    expect(visit.field.call?.kind).toBe("hug");
    // Another press in the middle of it changes nothing.
    const { at } = visit.field.call!;
    visit.go(0.5, { call: "hug" });
    expect(visit.field.call!.at).toBe(at);
    visit.go(2);
    expect(visit.field.call).toBeNull();
    visit.go(0.5, { call: "hug" }).go(1, { way: 0 });
    expect(visit.field.call).toBeNull();
    expect(visit.of("calls").map(({ call }) => call)).toEqual(["hug", "hug"]);
  });

  it.each([["shape", "heart"], ["hug", "hug"]] as const)("a %s that he calls for on the run waits until he stands still, and begins there", (name, told) => {
    for (const speed of [PLAYER.runSpeed, 1.5]) {
      const visit = new Visit().settled().go(1, { way: 0, speed });
      visit.go(3, (t) => ({ way: 0, speed, call: t === 0 ? name : undefined }));
      expect(visit.field.call).toBeNull();
      expect(visit.field.waits?.call).toBe(name);
      expect(visit.of("calls")).toHaveLength(0);
      // It is not used up.
      expect(nextShape(visit.field)).toBe("heart");
      visit.view = { ...VIEW, yaw: 0.4 };
      visit.go(0.4);
      expect(visit.field.call).toMatchObject({ kind: name, yaw: 0.4 });
      expect(visit.field.waits).toBeNull();
      expect(visit.of("calls").map(({ call }) => call)).toEqual([told]);
      // And it is not over in a moment.
      visit.go(2.5);
      expect(visit.field.call?.kind).toBe(name);
    }
  });

  it("tells him to stand still for it if he runs on, once, and says nothing when he stops at once", () => {
    const visit = new Visit().settled().go(1, { way: 0 });
    visit.go(6, (t) => ({ way: 0, call: t === 0 || Math.abs(t - 2) < 0.01 ? "shape" : undefined }));
    expect(visit.of("waits")).toEqual([{ type: "waits", call: "heart", at: expect.closeTo(visit.spent - 5.4, 0) }]);
    visit.go(3).go(1, { way: 1 });
    // Another one is told of again.
    visit.go(2, (t) => ({ way: 1, call: t === 0 ? "hug" : undefined }));
    expect(visit.of("waits").map(({ call }) => call)).toEqual(["heart", "hug"]);
    const stops = new Visit().settled().go(1, { way: 0 }).go(0.3, (t) => ({ way: 0, call: t === 0 ? "hug" : undefined })).go(2);
    expect(stops.of("waits")).toHaveLength(0);
    expect(stops.field.call?.kind).toBe("hug");
  });

  it("waits for what he has called for last, and not once a line, the camera or a card comes in between", () => {
    const runs = () => new Visit().settled().go(1, { way: 0 });
    const presses = (visit: Visit, ...calls: CallName[]) => {
      for (const name of calls) visit.go(0.2, (t) => ({ way: 0, call: t === 0 ? name : undefined }));
      return visit;
    };
    expect(presses(runs(), "shape", "hug").go(1).field.call?.kind).toBe("hug");
    expect(presses(runs(), "hug", "shape").go(1).field.call?.kind).toBe("shape");
    // They can cheer as they run.
    expect(presses(runs(), "hug", "hooray").go(1).field.call?.kind).toBe("hug");
    const inLine = presses(runs(), "hug", "line");
    expect(inLine.field.waits).toBeNull();
    expect(inLine.go(1).field.call?.kind).toBe("line");
    // Behind him in a line until he stands, and then all round him.
    const line = presses(presses(runs(), "line").go(2, { way: 0 }), "shape");
    expect(line.field.call?.kind).toBe("line");
    expect(line.go(1).field.call?.kind).toBe("shape");
    const above = presses(runs(), "shape");
    above.go(0.1, { way: 0, up: true });
    expect(above.field.waits).toBeNull();
    expect(above.go(25).of("calls")).toHaveLength(0);
    const reads = presses(runs(), "shape").go(2, { busy: true });
    expect(reads.field.call).toBeNull();
    expect(reads.go(0.2).field.call?.kind).toBe("shape");
  });

  it("one takes the place of another", () => {
    const visit = new Visit().settled();
    visit.go(1, { call: "line" }).go(1, { call: "hug" });
    expect(visit.field.call?.kind).toBe("hug");
    visit.go(1, { call: "shape" });
    expect(visit.field.call?.kind).toBe("shape");
    visit.go(1, { call: "line" });
    expect(visit.field.call?.kind).toBe("line");
    // They can cheer where they stand.
    visit.go(1, { call: "hooray" });
    expect(visit.field.call?.kind).toBe("line");
  });
});

describe("a rest", () => {
  it("sends them to sleep one by one, and a step wakes them", () => {
    const visit = new Visit().settled();
    visit.go(1, { way: 0 }).go(TOGETHER.naps - 2);
    expect(visit.field.dozes).toBeNull();
    visit.go(4);
    expect(visit.field.dozes).not.toBeNull();
    expect(visit.of("dozes")).toHaveLength(1);
    visit.go(30);
    expect(visit.of("dozes")).toHaveLength(1);
    visit.go(1, { way: 0 });
    expect(visit.field.dozes).toBeNull();
    expect(visit.field.woke).toBeCloseTo(visit.now - 1, 1);
    expect(visit.of("wakes")).toHaveLength(1);
  });

  it.each<[string, Does]>([
    ["a hop", { hop: true }],
    ["a call", { call: "hooray" }],
    ["a tap", { tap: "pip" }],
    ["a tap on the grass", { touch: true }],
  ])("%s wakes them as well", (_, does) => {
    const visit = new Visit().settled().go(TOGETHER.naps + 5);
    expect(visit.field.dozes).not.toBeNull();
    visit.go(0.3, does);
    expect(visit.field.dozes).toBeNull();
    expect(visit.of("wakes")).toHaveLength(1);
    // They were awake all the time in between.
    visit.go(5);
    expect(visit.field.dozes).toBeNull();
  });

  it("does not come while he reads a card, stands in a line or a shape, or as long as somebody is still on the way", () => {
    const reads = new Visit().settled().go(60, { busy: true });
    expect(reads.of("dozes")).toHaveLength(0);
    const line = new Visit().settled().go(60, (t) => (t === 0 ? { call: "line" } : {}));
    expect(line.of("dozes")).toHaveLength(0);
    // The rest begins when they have let go of the heart, and not when he called for it.
    const heart = new Visit().settled().go(TOGETHER.shape + TOGETHER.naps - 2, (t) => (t === 0 ? { call: "shape" } : {}));
    expect(heart.of("dozes")).toHaveLength(0);
    expect(heart.go(4).of("dozes")).toHaveLength(1);
    const waits = new Visit();
    waits.ready = () => waits.spent > 40;
    waits.go(50);
    expect(waits.of("dozes")).toHaveLength(0);
  });

  it("while they sleep nobody says who they are", () => {
    const visit = new Visit().settled().go(TOGETHER.naps + 2);
    visit.near = "pip";
    visit.go(5);
    expect(visit.of("hello")).toHaveLength(0);
  });
});

describe("the flower picture", () => {
  /** He has run about until so much of the field is in flower. */
  const ran = (open: number, known = {}) => {
    const visit = new Visit(30, known).settled();
    visit.open = open;
    return visit;
  };

  it("opens by itself once nearly half of the field is in flower: the camera goes up, it is seen, and the camera comes down again", () => {
    const visit = ran(0.44).go(3, { way: 0 });
    expect(visit.field.painted).toBeNull();
    visit.open = 0.45;
    visit.go(25);
    expect(visit.stages.slice(2).map(({ stage }) => stage)).toEqual(["rises", "looks", "lands", "together"]);
    const [rises, looks, lands, back] = visit.stages.slice(2).map(({ at }) => at);
    expect(looks - rises).toBeGreaterThan(2);
    // By itself after a good while; and all in all it is over soon enough.
    expect(lands - looks).toBeGreaterThan(5);
    expect(back - rises).toBeLessThan(18);
    expect(visit.of("paints")).toEqual([{ type: "paints", n: 0, at: expect.closeTo(rises, 1) }]);
    // What it is, is told when it can be seen.
    expect(visit.of("picture")).toEqual([{ type: "picture", n: 0, at: expect.closeTo(looks, 0) }]);
    expect(visit.field.painted).toMatchObject({ x: visit.milo.x, z: visit.milo.z });
    // They all cheer for it as it is seen.
    expect(visit.field.cheered).toBeCloseTo(100 + looks, 1);
  });

  it("holds him still only as long as he is too small to be seen, and a touch brings the camera down", () => {
    const visit = ran(0.75);
    visit.go(0.2);
    expect(isFieldFree(visit.field)).toBe(false);
    visit.go(20, { hands: true });
    const [rises, looks, lands, back] = visit.stages.slice(2).map(({ at }) => at);
    expect(lands - looks).toBeGreaterThan(2);
    expect(lands - looks).toBeLessThan(4.5);
    expect(back - rises).toBeLessThan(11);
    expect(isFieldFree(visit.field)).toBe(true);
  });

  it("comes down for a tap or a key as well, as soon as it has been seen for a moment, however soon he taps", () => {
    for (const does of [{ touch: true }, { hands: true }] as const)
      for (const at of [0.2, 2.5, 5]) {
        const visit = ran(0.75).go(0.2);
        while (visit.field.stage !== "looks") visit.go(1 / 30);
        visit.go(at).go(1 / 30, does).go(12);
        const [, looks, lands] = visit.stages.slice(2).map((one) => one.at);
        expect(lands - looks, `${JSON.stringify(does)} after ${at} s`).toBeCloseTo(Math.max(3, at), 0);
      }
    // Whoever still runs as the picture opens and then lets go has not had enough of it yet; nor has he who taps while the camera goes up.
    for (const [does, lasts] of [[{ hands: true }, 5], [{ touch: true }, 3]] as const) {
      const visit = ran(0.75).go(lasts, () => does).go(14);
      const [, looks, lands] = visit.stages.slice(2).map((one) => one.at);
      expect(lands - looks, JSON.stringify(does)).toBeGreaterThan(8);
    }
  });

  it("may be seen for as long as ever the next time, though he has tapped the last time", () => {
    const visit = new Visit().settled().go(12, (t) => (t === 0 ? { up: true } : { touch: t > 5 && t < 5.5 }));
    expect(visit.field.stage).toBe("together");
    visit.go(20, (t) => (t === 0 ? { up: true } : {}));
    const [first, next] = [0, 1].map((n) => {
      const [looks, lands] = ["looks", "lands"].map((wanted) => visit.stages.filter(({ stage }) => stage === wanted)[n].at);
      return lands - looks;
    });
    expect(first).toBeLessThan(4);
    expect(next).toBeGreaterThan(8);
  });

  it("lets him go as soon as the camera is behind him again, which is at once for whoever wants less motion", () => {
    const [usual, calm] = [false, true].map((less) => {
      const visit = ran(0.75);
      visit.calm = less;
      const [, , lands, back] = visit.go(20).stages.slice(2).map(({ at }) => at);
      return back - lands;
    });
    expect(usual).toBeGreaterThan(2);
    expect(calm).toBeLessThan(0.1);
  });

  it("does not open a second time, though all of the field is in flower", () => {
    const visit = ran(0.7).go(20);
    visit.open = 1;
    visit.go(30, { way: 0 });
    expect(visit.of("paints")).toHaveLength(1);
  });

  it("waits until he has read his card", () => {
    const visit = ran(0.8).go(5, { busy: true });
    expect(visit.of("paints")).toHaveLength(0);
    visit.go(0.1);
    expect(visit.of("paints")).toHaveLength(1);
  });

  it("ends whatever they were doing, and wakes them", () => {
    const visit = ran(0.1).go(2, { call: "line" });
    visit.open = 0.7;
    visit.go(0.1);
    expect(visit.field.call).toBeNull();
    // And nothing is called or tapped while it is looked at.
    for (const does of [{ call: "hug" }, { call: "hooray" }, { tap: "pip" }, { up: true }, { sow: true }] as const) {
      const before = visit.events.length;
      visit.go(0.1, does);
      expect(visit.field.call, JSON.stringify(does)).toBeNull();
      expect(visit.events.length, JSON.stringify(does)).toBe(before);
    }
  });

  it("begins anew with the next one when he wants to, and not before this one is done", () => {
    const visit = ran(0.5, { picture: 2 }).go(0.1, { sow: true });
    expect(visit.field.picture).toBe(2);
    expect(visit.of("buds")).toHaveLength(0);
    visit.open = 0.7;
    visit.go(20);
    expect(visit.of("paints").map(({ n }) => n)).toEqual([2]);
    visit.open = 0;
    visit.go(0.5, { sow: true });
    expect(visit.field.picture).toBe(3);
    expect(visit.field.painted).toBeNull();
    expect(visit.of("buds").map(({ n }) => n)).toEqual([3]);
    visit.open = 0.72;
    visit.go(20, { way: 0 });
    expect(visit.of("paints").map(({ n }) => n)).toEqual([2, 3]);
  });

  it("can be looked at from above at any time, as far as it has come", () => {
    const visit = ran(0.3).go(0.2, { up: true });
    expect(visit.field.stage).toBe("rises");
    expect(visit.of("up")).toHaveLength(1);
    visit.go(20);
    expect(visit.stages.slice(2).map(({ stage }) => stage)).toEqual(["rises", "looks", "lands", "together"]);
    // It is no picture yet, and nobody says that it is.
    expect([...visit.of("paints"), ...visit.of("picture")]).toHaveLength(0);
    expect(visit.of("down")).toHaveLength(1);
    // A picture that is done is told again.
    visit.open = 0.7;
    visit.go(20).go(20, { up: true });
    expect(visit.of("picture")).toHaveLength(2);
  });

  it("shows him the line that they stand in, and does not send them out of it", () => {
    const visit = ran(0.3).go(5, (t) => ({ way: 0, call: t === 0 ? "line" : undefined })).go(20, { up: true });
    expect(visit.of("down")).toHaveLength(1);
    expect(visit.field.call?.kind).toBe("line");
    expect(visit.of("calls").map(({ call }) => call)).toEqual(["line"]);
    // Whatever they do round him is over by then.
    for (const call of ["shape", "hug"] as const) {
      const round = ran(0.3).go(1, { call }).go(1, { up: true });
      expect(round.field.call, call).toBeNull();
    }
  });

  it("rings a note now and then as the flowers open, but not over the cheers when all of them do", () => {
    const visit = ran(0);
    visit.go(30, (t) => {
      visit.open = 0.36 * (t / 30);
      return { way: Math.floor(t) };
    });
    const notes = visit.of("blooms");
    expect(notes.length).toBeGreaterThan(40);
    expect(notes.length).toBeLessThan(200);
    notes.slice(1).forEach(({ n }, i) => expect(n).toBeGreaterThan(notes[i].n));
    // Two families of cells in one picture are still one note.
    visit.open = 0.4;
    visit.go(0.2);
    expect(visit.of("blooms")).toHaveLength(notes.length + 1);
    visit.open = 0.45;
    visit.go(0.2);
    const so = visit.of("blooms").length;
    visit.open = 0.9;
    visit.go(20);
    expect(visit.of("blooms")).toHaveLength(so);
  });

  it("is told of twice: that flowers open wherever they run, and that it is going to be a picture", () => {
    const visit = ran(0);
    visit.go(40, (t) => {
      visit.open = 0.6 * (t / 40);
      return { way: Math.floor(t) };
    });
    expect(visit.of("flowers").map(({ n }) => n)).toEqual([1, 2]);
    const [first, second] = visit.of("flowers").map(({ at }) => at);
    expect(second - first).toBeGreaterThan(10);
    // Not in the middle of something else, but afterwards.
    const waits = ran(0.2).go(5, (t) => (t === 0 ? { call: "shape" } : {}));
    expect(waits.of("flowers")).toHaveLength(0);
    waits.go(9);
    expect(waits.of("flowers").map(({ n }) => n)).toEqual([1]);
    // With the next picture only that it is going to be one.
    const next = ran(0.7).go(20);
    next.open = 0;
    next.go(1, { sow: true });
    next.go(10, () => ({ way: 1 }));
    const so = next.of("flowers").length;
    next.open = 0.4;
    next.go(3);
    expect(next.of("flowers").slice(so).map(({ n }) => n)).toEqual([2]);
  });

  it("is told of one thing after the other, however fast the flowers open", () => {
    const visit = new Visit();
    visit.open = 0;
    visit.go(4);
    visit.open = 0.4;
    visit.settled().go(16);
    expect(visit.of("flowers").map(({ n }) => n)).toEqual([1, 2]);
    const [first, second] = visit.of("flowers").map(({ at }) => at);
    expect(first - visit.of("all-here")[0].at).toBeGreaterThan(4);
    expect(second - first).toBeGreaterThan(4);
  });

  it("rings no note on their way to him, when one family after another is heard to come", () => {
    const visit = new Visit();
    visit.go(6, (t) => {
      visit.open = 0.2 * (t / 6);
      return {};
    });
    expect(visit.field.stage).toBe("arrival");
    expect(visit.of("comes").length).toBeGreaterThan(5);
    expect(visit.of("blooms")).toHaveLength(0);
    // Nor when the camera is with him already, and the rest of them are still on their way.
    visit.go(6, (t) => {
      visit.open = 0.2 + 0.02 * (t / 6);
      return {};
    });
    expect(visit.field.stage).toBe("together");
    expect(visit.of("comes")).toHaveLength(19);
    expect(visit.of("all-here")).toHaveLength(0);
    expect(visit.of("blooms")).toHaveLength(0);
    visit.settled();
    expect(visit.of("blooms")).toHaveLength(0);
    visit.open = 0.23;
    visit.go(0.2);
    expect(visit.of("blooms")).toHaveLength(1);
  });

  it("nobody is told of what he has seen before", () => {
    for (const [open, picture, told] of [[0.2, 0, [2]], [0.4, 0, []], [0, 1, [2]], [0, 0, [1, 2]]] as const) {
      const visit = new Visit(30, { picture });
      visit.open = open;
      visit.settled();
      visit.go(20, (t) => {
        visit.open = Math.max(open, 0.6 * (t / 20));
        return { way: t };
      });
      expect(visit.of("flowers").map(({ n }) => n), `${open}, ${picture}`).toEqual(told);
    }
  });

  it("rings no note for the flowers that were open when he came", () => {
    const visit = new Visit();
    visit.open = 0.4;
    visit.go(20);
    expect(visit.of("blooms")).toHaveLength(0);
  });
});

describe("that everybody follows him", () => {
  it("is told once, when they all have run with him for a while", () => {
    const visit = new Visit().settled().go(30);
    expect(visit.of("follows")).toHaveLength(0);
    visit.go(4, { way: 0 });
    expect(visit.of("follows")).toHaveLength(0);
    visit.go(12, (t) => ({ way: t < 6 ? Math.PI : 0 }));
    expect(visit.of("follows")).toHaveLength(1);
    visit.go(20, (t) => ({ way: t < 10 ? Math.PI : 0 }));
    expect(visit.of("follows")).toHaveLength(1);
    // Nor as long as one family is still missing that is worth waiting for.
    const waits = new Visit();
    waits.ready = (world) => world !== "snow";
    waits.go(21, (t) => ({ way: t < 10 ? Math.PI : 0 }));
    expect(waits.of("follows")).toHaveLength(0);
    const again = new Visit(30, { followed: true }).settled().go(20, (t) => ({ way: t < 10 ? Math.PI : 0 }));
    expect(again.of("follows")).toHaveLength(0);
  });

  /** Round and round, all the time. */
  const runs = (t: number): Does => ({ way: t });

  it("and not before everybody has been there for the first time and that has been said, however far he has run by then: a card comes with it", () => {
    for (const slow of [0, 1.4, 3]) {
      const visit = new Visit();
      visit.ready = (world) => visit.spent > slow * WORLD_IDS.indexOf(world);
      visit.go(slow * 19 + 24, runs);
      expect(visit.of("follows"), `${slow}`).toHaveLength(1);
      expect(visit.of("follows")[0].at - visit.of("all-here")[0].at, `${slow}`).toBeGreaterThan(3);
    }
  });

  it("nor while they stand in a shape for him", () => {
    const visit = new Visit().settled().go(9, runs).go(1);
    expect(visit.of("follows")).toHaveLength(0);
    visit.go(1, { call: "shape" });
    // A few steps on the spot, round and round.
    visit.go(6, (t) => ({ way: 12 * t }));
    expect(visit.field.call?.kind).toBe("shape");
    expect(visit.of("follows")).toHaveLength(0);
    visit.go(5, runs);
    expect(visit.of("follows")).toHaveLength(1);
  });
});

describe("a family that is long in coming", () => {
  /** On a slow phone the last of them can take most of a minute to be got ready. */
  const without = (late: WorldId) => {
    const visit = new Visit();
    visit.ready = (world) => world !== late;
    return visit;
  };

  it("holds nobody else up: after a while they nap, follow him and are told of the flowers without them", () => {
    const visit = without("reef").go(16, { way: 0, speed: 2 });
    expect([...visit.of("flowers"), ...visit.of("follows"), ...visit.of("dozes")]).toHaveLength(0);
    visit.open = 0.1;
    visit.go(8, { way: 0, speed: 2 });
    expect(visit.of("flowers").map(({ n }) => n)).toEqual([1]);
    visit.go(12, { way: 2 });
    expect(visit.of("follows")).toHaveLength(1);
    visit.go(30);
    expect(visit.of("dozes")).toHaveLength(1);
    // But nobody says that everybody is there.
    expect(visit.of("all-here")).toHaveLength(0);
  });

  it("finds everybody awake: nobody dozes off while one family after another still comes, however slowly", () => {
    const visit = new Visit();
    visit.ready = (world) => visit.spent > 4 * WORLD_IDS.indexOf(world);
    visit.go(4 * 19 + 6);
    expect(visit.of("comes")).toHaveLength(19);
    expect(visit.of("all-here")).toHaveLength(1);
    expect(visit.of("dozes")).toHaveLength(0);
    visit.go(24);
    expect(visit.of("dozes")).toHaveLength(1);
    expect(visit.of("dozes")[0].at - visit.of("comes")[18].at).toBeGreaterThan(20);
  });

  it("wakes whoever has dozed off meanwhile, as it comes at last", () => {
    const visit = without("reef").go(60);
    expect(visit.of("dozes")).toHaveLength(1);
    expect(visit.field.dozes).not.toBeNull();
    visit.ready = () => true;
    visit.go(0.2);
    expect(visit.of("comes")).toHaveLength(19);
    expect(visit.of("wakes")).toHaveLength(1);
    expect(visit.field.dozes).toBeNull();
    visit.go(6);
    expect(visit.of("all-here")).toHaveLength(1);
    expect(visit.of("dozes")).toHaveLength(1);
  });

  it("is told of once it is there, and not in one breath with anything else", () => {
    const visit = without("reef").go(26, { way: 0, speed: 2 });
    visit.ready = () => true;
    visit.go(4, { way: 0, speed: 2 });
    expect(visit.of("all-here")).toHaveLength(0);
    // Just now he has heard of the flowers.
    visit.open = 0.1;
    visit.go(12, { way: 0, speed: 2 });
    const [flowers, all] = [visit.of("flowers")[0].at, visit.of("all-here")[0].at];
    expect(flowers).toBeLessThan(all);
    expect(all - flowers).toBeGreaterThan(4.9);
    expect(visit.of("all-here")).toHaveLength(1);
  });
});

describe("on a slow phone and on a fast one", () => {
  it("everything takes as long", () => {
    const all = [12, 30, 60, 144].map((fps) => {
      const visit = new Visit(fps).settled();
      visit.go(2, { call: "shape" }).go(12);
      visit.open = 0.7;
      visit.go(20);
      return visit;
    });
    for (const visit of all) {
      expect(visit.stages.map(({ stage }) => stage)).toEqual(all[0].stages.map(({ stage }) => stage));
      visit.stages.forEach(({ at, stage }, i) => expect(Math.abs(at - all[2].stages[i].at), stage).toBeLessThan(0.4));
      // One family after another in step with the clock, and not with the pictures.
      expect(visit.of("comes")).toHaveLength(WORLD_IDS.length);
      visit.of("comes").forEach(({ at }, i) => expect(Math.abs(at - all[3].of("comes")[i].at)).toBeLessThan(0.12));
    }
  });

  it("a hop is remembered for as long as it runs through the crowd", () => {
    const visit = new Visit().settled();
    visit.go(1, { hop: true });
    expect(visit.field.hops).toHaveLength(1);
    expect(visit.field.hops[0]).toMatchObject({ x: visit.milo.x, z: visit.milo.z });
    visit.go(8);
    expect(visit.field.hops).toHaveLength(0);
    // Whoever hops all the time does not fill the memory.
    visit.go(6, (t) => ({ hop: Math.round(t * 30) % 12 === 0 }));
    expect(visit.field.hops.length).toBeLessThanOrEqual(5);
  });
});

describe("the camera", () => {
  const newShot = (): Shot => ({ x: 0, y: 0, z: 0, lookX: 0, lookY: 0, lookZ: 0 });
  const at = (field: FieldState, aspect: number, calm = false, room?: Room) => ({ ...fieldShot(field, aspect, calm, room)! });
  /** Which way it looks. */
  const looking = (shot: Shot): [number, number, number] => {
    const [x, y, z] = [shot.lookX - shot.x, shot.lookY - shot.y, shot.lookZ - shot.z];
    const far = Math.hypot(x, y, z);
    return [x / far, y / far, z / far];
  };
  const turned = (a: Shot, b: Shot) => {
    const [u, v] = [looking(a), looking(b)];
    return Math.acos(Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]));
  };
  /** How it is behind him while he goes where he likes. */
  const behind = (visit: Visit, aspect: number, yaw = visit.view.yaw) =>
    orbit({ ...visit.milo, y: visit.milo.y + CAMERA.targetHeight }, yaw, visit.view.pitch, visit.view.distance * (aspect < 1 ? CAMERA.portraitDistance / CAMERA.distance : 1), newShot());

  it("follows him by itself while nothing is going on", () => {
    const visit = new Visit().settled();
    expect(fieldShot(visit.field, 1.6)).toBeNull();
    visit.go(1, { call: "line" });
    expect(fieldShot(visit.field, 1.6)).toBeNull();
    visit.go(1, { call: "hug" });
    expect(fieldShot(visit.field, 1.6)).toBeNull();
  });

  it("looks from low behind him, as he comes, to where they come from: over the grass to the sky", () => {
    for (const [wide, high] of SCREENS) {
      const aspect = wide / high;
      const visit = new Visit(60);
      const first = at(visit.go(0.02).field, aspect);
      const name = `${wide}x${high}`;
      const here = (spot: { x: number; y: number; z: number }) => seen(spot, first, aspect);
      // He himself is well to be seen in the lower half, and clear of the words at the top.
      const [ears, feet] = [here({ ...visit.milo, y: visit.milo.y + 1.4 }), here(visit.milo)];
      expect(feet.y, name).toBeGreaterThan(-0.8);
      expect(ears.y, name).toBeLessThan(0.1);
      expect((ears.y - feet.y) / 2, name).toBeGreaterThan(0.07);
      // Far away there is the edge of the plain, and sky above it.
      const edge = here({ x: 0, y: 1, z: -74 });
      expect(edge.y, name).toBeGreaterThan(0);
      expect(edge.y, name).toBeLessThan(0.62);
    }
  });

  it("stays there until the first families are with him, and then goes up to where it follows him from", () => {
    for (const [wide, high] of SCREENS) {
      const aspect = wide / high;
      const visit = new Visit(60).go(0.02);
      const name = `${wide}x${high}`;
      const first = at(visit.field, aspect);
      let before = first;
      while (visit.field.stage === "arrival") {
        const shot = at(visit.field, aspect);
        if (visit.of("comes").filter((event) => visit.spent - event.at >= TOGETHER.reach).length < 3) expect(shot, name).toEqual(first);
        expect(turned(before, shot) * 60, name).toBeLessThan(0.8);
        expect(shot.y, name).toBeGreaterThanOrEqual(before.y - 1e-6);
        before = shot;
        visit.go(1 / 60);
      }
      // There is only little left to go when it is let go.
      const next = behind(visit, aspect);
      expect(Math.hypot(before.x - next.x, before.y - next.y, before.z - next.z), name).toBeLessThan(3);
    }
  });

  it("says which way to look on once it follows him again, so that nothing swings round: as before, after a shape as the shape was seen, and behind him when it has come down", () => {
    const visit = new Visit();
    visit.view.yaw = 0.8;
    const coming = visit.go(1, { way: 2, speed: 3 });
    expect(fieldShot(coming.field, 1.6)!.leaves).toBeCloseTo(0.8, 9);
    visit.settled();
    visit.view.yaw = -2.1;
    visit.go(0.1).go(1, { call: "shape" });
    expect(fieldShot(visit.field, 1.6)!.leaves).toBeCloseTo(-2.1, 9);
    visit.go(12);
    visit.milo.yaw = 1.3;
    visit.go(0.1, { up: true });
    while (visit.field.stage !== "lands") visit.go(0.1);
    expect(fieldShot(visit.field, 1.6)!.leaves).toBeCloseTo(1.3, 9);
  });

  it("shows a whole shape from above, its top at the top, however he had turned the camera, and as big as fits into the room that the buttons leave", () => {
    const rooms = SCREENS.flatMap(([wide, high]) =>
      (wide > high
        ? [{ left: 0.2, right: 0.8, top: 0.11, bottom: 0.86 }, { left: 0.33, right: 0.85, top: 0.03, bottom: 0.74 }]
        : [{ left: 0.03, right: 0.78, top: 0.13, bottom: 0.78 }, { left: 0.03, right: 0.97, top: 0.3, bottom: 0.83 }]
      ).map((room) => [wide, high, room] as const),
    );
    for (const yaw of [Math.PI, 0.7, -2])
      for (const [wide, high, room] of rooms) {
        const aspect = wide / high;
        const visit = new Visit().settled();
        visit.view = { ...VIEW, yaw };
        visit.go(5, { way: 1 }).go(1);
        for (const name of ["heart", "star", "smile", "dance"] as const) {
          visit.go(2, { call: "shape" });
          expect(visit.field.call?.shape).toBe(name);
          const shot = at(visit.field, aspect, false, room);
          const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
          const where = `${name} at ${wide}x${high} in ${Object.values(room)}`;
          // In shares of the screen, from its top left corner.
          const takes = { left: 9, right: -9, top: 9, bottom: -9 };
          for (const place of shapePlaces(name)) {
            // As the crowd turns it: its top the way the camera looks, its right to the right.
            for (const y of [0.1, 2.5]) {
              const spot = { x: visit.milo.x - place.x * cos - place.z * sin, y: visit.milo.y + y, z: visit.milo.z + place.x * sin - place.z * cos };
              const point = seen(spot, shot, aspect);
              const [across, down] = [(1 + point.x) / 2, (1 - point.y) / 2];
              Object.assign(takes, { left: Math.min(takes.left, across), right: Math.max(takes.right, across), top: Math.min(takes.top, down), bottom: Math.max(takes.bottom, down) });
            }
          }
          // To a hair, or an ear.
          expect(takes.left, where).toBeGreaterThan(room.left - 0.01);
          expect(takes.right, where).toBeLessThan(room.right + 0.01);
          expect(takes.top, where).toBeGreaterThan(room.top - 0.01);
          expect(takes.bottom, where).toBeLessThan(room.bottom + 0.01);
          // To be known at a glance it fills the room, one way or the other, and is in the middle of it.
          const [across, deep] = [(takes.right - takes.left) / (room.right - room.left), (takes.bottom - takes.top) / (room.bottom - room.top)];
          expect(Math.max(across, deep), where).toBeGreaterThan(0.84);
          expect(Math.abs(takes.left + takes.right - room.left - room.right) / 2, where).toBeLessThan(0.05 * (room.right - room.left));
          expect(Math.abs(takes.top + takes.bottom - room.top - room.bottom) / 2, where).toBeLessThan(0.08 * (room.bottom - room.top));
          expect(looking(shot)[1]).toBeLessThan(-0.85);
        }
      }
  });

  it.each(["heart", "star", "smile", "dance"] as const)("shows all of a %s, and Milo, when he calls for it by the sea and they can only make it beside him", (shape) => {
    const room = { left: 0.2, right: 0.8, top: 0.13, bottom: 0.8 };
    for (const [out, yaw] of [[72, 0.7], [80, Math.PI], [88, -2], [95, 2.4]]) {
      const visit = new Visit().settled();
      const crowd = new FieldCrowd();
      visit.view = { ...VIEW, yaw };
      Object.assign(visit.milo, { x: out * Math.sin(2), z: out * Math.cos(2) });
      visit.milo.y = fieldHeight(visit.milo.x, visit.milo.z);
      visit.go(0.5);
      const told = () => ({ now: visit.now, came: visit.field.came, call: visit.field.call, cheered: -Infinity, hops: [], tapped: null, dozes: null, woke: -Infinity, view: visit.field.view });
      crowd.go(told(), visit.milo, 1 / 30);
      crowd.settle(told(), visit.milo);
      while (nextShape(visit.field) !== shape) visit.go(1, { call: "shape" });
      for (let i = 0; i < 7 * 30; i++) {
        visit.go(1 / 30, i === 0 ? { call: "shape" } : {});
        crowd.go(told(), visit.milo, 1 / 30);
      }
      expect(visit.field.call?.shape).toBe(shape);
      for (const aspect of [1280 / 720, 390 / 664]) {
        const shot = at(visit.field, aspect, false, room);
        const outside = (all: readonly { x: number; y: number; z: number }[]) =>
          all.filter(({ x, y, z }) =>
            [y + 0.1, y + 1.6].some((high) => {
              const point = seen({ x, y: high, z }, shot, aspect);
              const [across, down] = [(1 + point.x) / 2, (1 - point.y) / 2];
              return across < room.left - 0.015 || across > room.right + 0.015 || down < room.top - 0.015 || down > room.bottom + 0.015;
            }),
          ).length;
        const where = `${out} m out, ${aspect.toFixed(2)}`;
        expect(outside(crowd.figures.slice(0, WALKERS.length)), where).toBe(0);
        expect(outside([visit.milo]), `Milo, ${where}`).toBe(0);
      }
    }
  });

  it("goes softly from one shape to the next, however soon he calls for it, and is there at once for whoever wants less motion", () => {
    for (const aspect of [16 / 9, 9 / 16]) {
      const [visit, calm] = [new Visit(60), new Visit(60)].map((one) => one.settled().go(3, { call: "shape" }));
      let [last, ahead] = [at(visit.field, aspect), at(calm.field, aspect, true)];
      const speeds: number[] = [];
      let cuts = 0;
      for (const wait of [2, 0.5, 0.45, 0.6, 2]) {
        for (let i = 0; i < wait * 60; i++) {
          for (const one of [visit, calm]) one.go(1 / 60, i === 0 ? { call: "shape" } : {});
          const [now, there] = [at(visit.field, aspect), at(calm.field, aspect, true)];
          speeds.push(Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z) * 60);
          if (Math.hypot(there.x - ahead.x, there.y - ahead.y, there.z - ahead.z) > 0.001) cuts++;
          [last, ahead] = [now, there];
        }
      }
      expect(Math.max(...speeds), `${aspect}`).toBeGreaterThan(1);
      expect(Math.max(...speeds), `${aspect}`).toBeLessThan(26);
      // It speeds up and slows down again: no jump from one picture to the next.
      expect(Math.max(...speeds.slice(1).map((speed, i) => Math.abs(speed - speeds[i]))), `${aspect}`).toBeLessThan(6);
      expect(cuts, `${aspect}`).toBe(5);
      expect(last).toEqual(ahead);
    }
  });

  it("goes up from where it is when he wants to see the field while they stand in a shape", () => {
    for (const aspect of [16 / 9, 9 / 16]) for (const wait of [3, 0.4]) {
      const visit = new Visit(60).settled().go(3, { call: "shape" }).go(wait, { call: "shape" });
      const last = at(visit.field, aspect);
      visit.go(1 / 60, { up: true });
      expect(visit.field.stage).toBe("rises");
      const next = at(visit.field, aspect);
      expect(Math.hypot(next.x - last.x, next.y - last.y, next.z - last.z), `${aspect}`).toBeLessThan(0.5);
      expect(turned(last, next) * 60, `${aspect}`).toBeLessThan(1.5);
    }
    // And from behind him when the shape has been over for long.
    const visit = new Visit(60).settled().go(20, { call: "shape" });
    expect(visit.field.call).toBeNull();
    visit.go(1 / 60, { up: true });
    const [next, behindHim] = [at(visit.field, 1.6), behind(visit, 1.6)];
    expect(Math.hypot(next.x - behindHim.x, next.y - behindHim.y, next.z - behindHim.z)).toBeLessThan(0.5);
  });

  it("goes from a shape to the same shape seen another way without swinging round", () => {
    for (const turn of [2, 3, -3]) {
      const visit = new Visit(60).settled().go(3, { call: "shape" });
      visit.view.yaw += turn;
      const yaw = () => {
        const { x, z, lookX, lookZ } = at(visit.field, 1.6);
        return Math.atan2(lookX - x, lookZ - z);
      };
      let last = yaw();
      let fastest = 0;
      for (let i = 0; i < 150; i++) {
        visit.go(1 / 60, i === 0 ? { call: "shape" } : {});
        fastest = Math.max(fastest, Math.abs(angleDelta(last, yaw())) * 60);
        last = yaw();
      }
      expect(fastest, `${turn}`).toBeLessThan(Math.PI);
      expect(Math.abs(angleDelta(last, visit.view.yaw)), `${turn}`).toBeLessThan(1e-6);
    }
  });

  it("shows all of the field from high above, the top of the picture at the top", () => {
    for (const [wide, high] of SCREENS) {
      const aspect = wide / high;
      const visit = new Visit().settled();
      visit.open = 0.7;
      visit.go(TOGETHER.rises + 0.5);
      expect(visit.field.stage).toBe("looks");
      const shot = at(visit.field, aspect);
      let [widest, shore] = [0, 0];
      const most = (so: number, x: number, z: number) => {
        const point = seen({ x, y: 1, z }, shot, aspect);
        return Math.max(so, Math.abs(point.x), Math.abs(point.y));
      };
      for (let way = 0; way < 6.28; way += 0.1) {
        const [sin, cos] = [Math.sin(way), Math.cos(way)];
        widest = most(widest, FIELD.flowers * sin, FIELD.flowers * cos);
        let far: number = FIELD.flowers;
        while (fieldHeight(far * sin, far * cos) > 0) far += 0.5;
        shore = most(shore, far * sin, far * cos);
      }
      // The whole island, with nothing cut off, and the picture on it as big as that lets it be.
      expect(shore, `${wide}x${high}`).toBeLessThan(1.01);
      expect(widest, `${wide}x${high}`).toBeGreaterThan(0.81);
      const [up, right] = [seen({ x: 0, y: 2, z: -60 }, shot, aspect), seen({ x: 60, y: 2, z: 0 }, shot, aspect)];
      expect(up.y).toBeGreaterThan(0.25);
      expect(Math.abs(up.x)).toBeLessThan(0.01);
      expect(right.x).toBeGreaterThan(0.25);
    }
  });

  it("goes up from where it is and comes down behind him, softly and never faster than half a turn in a second", () => {
    for (const [wide, high] of SCREENS)
      for (const yaw of [Math.PI, 0, 1.8]) {
        const aspect = wide / high;
        const visit = new Visit(60).settled();
        visit.go(4, { way: 2.2 }).go(0.5);
        visit.view = { yaw, pitch: 0.5, distance: 21 };
        visit.go(1 / 60).go(1 / 60, { up: true });
        const name = `${wide}x${high}, ${yaw}`;
        let before: Shot = behind(visit, aspect);
        let highest = 0;
        while (visit.field.stage !== "together") {
          const shot = at(visit.field, aspect);
          expect(turned(before, shot) * 60, `${name}, ${visit.field.stage}`).toBeLessThan(Math.PI * 0.9);
          expect(shot.y).toBeGreaterThan(fieldHeight(shot.x, shot.z) + 1);
          // Out of the picture he never is on the way, until he is too small to be made out.
          const him = seen({ ...visit.milo, y: visit.milo.y + 0.7 }, shot, aspect);
          expect(Math.max(Math.abs(him.x), Math.abs(him.y)), name).toBeLessThan(1);
          highest = Math.max(highest, shot.y);
          before = shot;
          visit.go(1 / 60);
        }
        expect(highest).toBeGreaterThan(150);
        // Behind him, where the camera goes on.
        const last = behind(visit, aspect, visit.milo.yaw);
        expect(Math.hypot(before.x - last.x, before.y - last.y, before.z - last.z), name).toBeLessThan(0.6);
      }
  });

  it("cuts from one place to another for whoever wants less motion", () => {
    const visit = new Visit(60);
    const first = at(visit.field, 1.6, true);
    visit.go(4);
    expect(at(visit.field, 1.6, true)).toEqual(first);
    visit.settled().go(1 / 60, { up: true });
    const up = at(visit.field, 1.6, true);
    expect(up.y).toBeGreaterThan(150);
    while (visit.field.stage !== "lands") {
      expect(at(visit.field, 1.6, true)).toEqual(up);
      visit.go(1 / 60);
    }
    const down = at(visit.field, 1.6, true);
    expect(down.y).toBeLessThan(25);
    visit.go(1);
    expect(at(visit.field, 1.6, true)).toEqual(down);
  });
});

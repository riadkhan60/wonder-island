import { describe, expect, it } from "vitest";
import { askedFor, inFrame, PHOTO, PHOTO_THINGS, photoField, photoThing, photoTo, startPhotoFlight, tickPhotoFlight, type PhotoFlightEvent, type PhotoFlightState, type PhotoThingId } from "@/game/logic/photoFlight";
import type { PlaneInput } from "@/game/logic/plane";
import { pointAt } from "@/test/airfieldGames";
import { LOW_SIZE } from "./lowShots";
import { PhotoShown } from "./photoShown";
import { MIDDLE } from "./planeRide";

const NOTHING: PlaneInput = { steer: 0, throttle: 0, brake: 0 };
const PRESS: PlaneInput = { ...NOTHING, hop: true };

/** A game that is played and looked at, frame by frame. */
class Table {
  state: PhotoFlightState;
  readonly shown = new PhotoShown();
  readonly events: PhotoFlightEvent[] = [];
  readonly cheers: { x: number; z: number; t: number }[] = [];
  t = 0;
  constructor(round: number, readonly fps = 60, readonly calm = false, seed = 5) {
    this.state = startPhotoFlight(round, seed, 0);
    this.look(0);
  }
  private look(dt: number) {
    this.shown.show(this.state, dt, this.calm);
    this.cheers.push(...this.shown.cheers.map((at) => ({ ...at, t: this.t })));
  }
  step(hands: PlaneInput | null) {
    this.t += 1 / this.fps;
    const step = tickPhotoFlight(this.state, this.t, hands);
    this.state = step.state;
    this.events.push(...step.events);
    this.look(1 / this.fps);
  }
  run(seconds: number, hands: PlaneInput | null = null, look?: () => void) {
    for (let i = Math.round(seconds * this.fps); i > 0; i--) {
      this.step(hands);
      look?.();
    }
  }
  /** Sets her down over a place, flying east. */
  over({ x, z }: { x: number; z: number }) {
    this.state = { ...this.state, plane: { ...this.state.plane, x, z, yaw: Math.PI / 2, turning: 0, idle: 0, led: false } };
  }
  /** Flies on as a child does that knows them all, and presses once a photo is asked for, till the round is over. */
  finish(look?: () => void) {
    for (let i = 0; this.state.phase !== "done" && i < 200 * this.fps; i++) {
      const s = this.state;
      this.step({ ...pointAt(s.plane, photoTo(s)), hop: s.phase === "play" && inFrame(s)?.id === askedFor(s)?.thing && s.shutter === null });
      look?.();
    }
    expect(this.state.phase).toBe("done");
  }
}

const wantedOf = (s: PhotoFlightState) => photoThing(askedFor(s)!.thing);
/** Another thing of the same round. */
const other = (s: PhotoFlightState) => PHOTO_THINGS.find((t) => t.kind === wantedOf(s).kind && t.id !== wantedOf(s).id)!;
/** A place in the field with nothing to photograph for many metres round it. */
function empty(s: PhotoFlightState) {
  const field = photoField(s.round);
  for (let x = -field.halfX + 14; x < field.halfX - 14; x += 3)
    for (let z = -field.halfZ + 14; z < field.halfZ - 14; z += 3) if (PHOTO_THINGS.every((t) => Math.hypot(t.x - field.x - x, t.z - field.z - z) > 24)) return { x: field.x + x, z: field.z + z };
  throw new Error("nothing but things to photograph");
}

describe("the frame on the ground", () => {
  it("comes at the start, is right under her where there is nothing to photograph, and as big as the photo that is asked for", () => {
    for (const round of [1, 2, 3]) {
      const table = new Table(round);
      expect(table.shown.frame.size).toBe(0);
      table.over(empty(table.state));
      table.run(0.6, NOTHING);
      const { frame } = table.shown;
      expect(frame.size).toBe(1);
      expect(frame.x).toBeCloseTo(table.state.plane.x, 6);
      expect(frame.z).toBeCloseTo(table.state.plane.z, 6);
      expect(frame.half).toBeCloseTo(wantedOf(table.state).half, 1);
      expect(frame.caught).toBe(0);
    }
  });

  it("goes over to whatever she comes near, the right thing or another, and takes all of it in: just that will be on the picture", () => {
    for (const round of [1, 2, 3]) {
      for (const pick of [wantedOf, other]) {
        const table = new Table(round);
        table.run(0.6, NOTHING);
        const thing = pick(table.state);
        // She flies by, two metres to the south of it.
        table.over({ x: thing.x - 14, z: thing.z + 2 });
        let [held, all] = [0, 0];
        table.run(3, NOTHING, () => {
          const { frame } = table.shown;
          const sees = inFrame(table.state);
          // Further on she comes to the next one.
          if (!sees || table.state.plane.x > thing.x + 8) return;
          expect(sees.id).toBe(thing.id);
          all++;
          if (all < 24) return;
          held++;
          expect(Math.hypot(frame.x - thing.x, frame.z - thing.z), thing.id).toBeLessThan(0.25);
          expect(frame.half).toBeCloseTo(thing.half, 0);
          expect(frame.caught).toBe(1);
        });
        expect(held).toBeGreaterThan(15);
        // And comes back to her when she is past it.
        table.over(empty(table.state));
        table.run(0.6, NOTHING);
        const { frame } = table.shown;
        expect(Math.hypot(frame.x - table.state.plane.x, frame.z - table.state.plane.z)).toBeLessThan(0.25);
        expect(frame.caught).toBe(0);
      }
    }
  });

  it("never jumps, neither in where it is nor in how big it is, whatever comes into it, and is the same at any number of pictures a second", () => {
    for (const round of [1, 2, 3]) {
      const table = new Table(round, 60);
      let before = { ...table.shown.frame };
      let far = 0;
      const look = () => {
        const { frame } = table.shown;
        // It may be somewhere else the next time it comes.
        if (before.size > 0 && frame.size > 0) far = Math.max(far, Math.hypot(frame.x - before.x, frame.z - before.z));
        expect(Math.abs(frame.half - before.half)).toBeLessThan(before.size > 0 ? 1.6 : 99);
        expect(Math.abs(frame.size - before.size)).toBeLessThan(0.12);
        expect(Math.abs(frame.caught - before.caught)).toBeLessThan(0.13);
        before = { ...frame };
      };
      table.finish(look);
      expect(far).toBeLessThan(1.8);
      expect(far).toBeGreaterThan(0.1);
    }
    const at = [30, 60, 144].map((fps) => {
      const table = new Table(1, fps);
      table.run(0.5, NOTHING);
      const thing = wantedOf(table.state);
      table.over({ x: thing.x - 3, z: thing.z + 4 });
      table.run(0.2, NOTHING);
      return table.shown.frame;
    });
    for (const frame of at) for (const what of ["x", "z", "half", "caught"] as const) expect(frame[what]).toBeCloseTo(at[1][what], 0);
  });

  it("grows and shrinks to a thing of another size without a jump", () => {
    const table = new Table(1);
    // The pier is the biggest of them, and the heart one of the smallest.
    table.state = { ...table.state, photos: [{ thing: "pier", turned: 0 }, ...table.state.photos.slice(1)] };
    const heart = photoThing("heart");
    table.over({ x: heart.x - 14, z: heart.z });
    table.run(0.6, NOTHING);
    let before = table.shown.frame.half;
    const seen: number[] = [];
    table.run(1.9, NOTHING, () => {
      const { half } = table.shown.frame;
      expect(Math.abs(half - before)).toBeLessThan(0.75);
      seen.push((before = half));
    });
    expect(Math.min(...seen)).toBeCloseTo(heart.half, 6);
    expect(seen[seen.length - 1]).toBeCloseTo(photoThing("pier").half, 6);
  });

  it("closes a little at a click and lights up once, softly, whatever is in it", () => {
    for (const calm of [false, true]) {
      const table = new Table(1, 60, calm);
      table.over(empty(table.state));
      table.run(1, NOTHING);
      const { frame } = table.shown;
      expect(table.shown.flash).toBe(0);
      expect(frame.shuts).toBe(0);
      table.step(PRESS);
      let [peaks, before, rises, most, shuts] = [0, 0, true, 0, 0];
      const pressed = table.t;
      table.run(PHOTO.open + 0.3, NOTHING, () => {
        const { flash } = table.shown;
        // The light answers the finger at once.
        if (flash > most) expect(table.t - pressed).toBeLessThan(0.1);
        if (rises && flash < before) [peaks, rises] = [peaks + 1, false];
        if (!rises && flash > before) rises = true;
        most = Math.max(most, flash);
        shuts = Math.max(shuts, frame.shuts);
        before = flash;
      });
      expect(peaks).toBe(1);
      expect(most).toBeGreaterThan(0.8);
      expect(most).toBeLessThanOrEqual(1);
      expect(table.shown.flash).toBe(0);
      expect(shuts).toBeGreaterThan(calm ? -1 : 0.8);
      if (calm) expect(shuts).toBe(0);
      expect(frame.shuts).toBe(0);
    }
  });

  it("flashes no more often than twice a second, however quickly somebody presses", () => {
    const table = new Table(1, 60);
    table.over(empty(table.state));
    const lights: number[] = [];
    let before = 0;
    for (let i = 0; i < 300; i++) {
      table.step({ ...NOTHING, hop: i % 2 === 0 });
      if (table.shown.flash > 0 && before === 0) lights.push(table.t);
      before = table.shown.flash;
    }
    expect(lights.length).toBeGreaterThan(4);
    for (let i = 2; i < lights.length; i++) expect(lights[i] - lights[i - 2]).toBeGreaterThan(0.95);
  });

  it("goes when the picture is taken, from where that was taken, with a cheer; and comes again under her for the next", () => {
    for (const round of [1, 2, 3]) {
      const table = new Table(round);
      let taken: PhotoThingId[] = [];
      let gone = 0;
      let stays = Infinity;
      /** For which photos the frame has been there in full size. */
      const whole: number[] = [];
      table.finish(() => {
        const { frame } = table.shown;
        const { album, phase, plane } = table.state;
        if (album.length > taken.length) gone = 0;
        taken = [...album];
        if (phase === "play" && frame.size === 1 && !whole.includes(album.length)) whole.push(album.length);
        if ((phase === "rest" || phase === "finish") && frame.size < 1) stays = Math.min(stays, gone);
        if (phase === "rest" || phase === "finish") {
          gone += 1 / 60;
          const last = photoThing(album[album.length - 1]);
          if (frame.size > 0) expect(Math.hypot(frame.x - last.x, frame.z - last.z), last.id).toBeLessThan(1);
          if (gone > 1.2) expect(frame.size).toBe(0);
        } else if (phase === "play" && frame.size > 0 && frame.size < 1 && !inFrame(table.state)) expect(Math.hypot(frame.x - plane.x, frame.z - plane.z)).toBeLessThan(0.01);
      });
      // For half a second it stays wholly round what has been photographed, and for the next photo it is wholly there again.
      expect(stays).toBeGreaterThan(0.4);
      expect(whole).toEqual(table.state.photos.map((_, i) => i));
      expect(table.cheers.map(({ x, z }) => ({ x, z }))).toEqual(table.state.photos.map(({ thing }) => ({ x: photoThing(thing).x, z: photoThing(thing).z })));
      expect(table.shown.frame.size).toBe(0);
      expect(table.shown.sign.size).toBe(0);
    }
  });
});

describe("help", () => {
  it("is a second frame round the thing itself and an arrow beside her that points to it, but not before the child needs it", () => {
    for (const round of [1, 2, 3]) {
      const table = new Table(round);
      table.over(empty(table.state));
      table.run(1, NOTHING);
      expect(table.shown.sign.size).toBe(0);
      expect(table.shown.way.size).toBe(0);
      table.over(empty(table.state));
      table.state = { ...table.state, lit: true };
      table.run(1, NOTHING, () => (table.state = { ...table.state, lit: true }));
      const { sign, way } = table.shown;
      const wanted = wantedOf(table.state);
      const { plane } = table.state;
      expect([sign.x, sign.z, sign.size]).toEqual([wanted.x, wanted.z, 1]);
      // Round the frame that catches the thing, not upon it.
      expect(sign.half).toBeGreaterThan(wanted.half + 0.8);
      expect(sign.half).toBeLessThan(wanted.half + 3);
      expect(way.size).toBe(1);
      expect(way.y).toBeCloseTo(photoField(round).height + MIDDLE * LOW_SIZE, 1);
      expect(Math.cos(way.yaw - Math.atan2(wanted.x - way.x, wanted.z - way.z))).toBeGreaterThan(0.99);
      expect(Math.hypot(way.x - plane.x, way.z - plane.z)).toBeCloseTo(6.5, 1);
      // Over it there is no need of an arrow; and when it is found the light goes out.
      table.over(wanted);
      table.run(0.5, NOTHING, () => (table.state = { ...table.state, lit: true }));
      expect(table.shown.way.size).toBe(0);
      expect(table.shown.sign.size).toBe(1);
      table.over(wanted);
      table.step(PRESS);
      table.run(PHOTO.open + 0.6, NOTHING);
      expect(table.state.album).toEqual([wanted.id]);
      expect(table.shown.sign.size).toBe(0);
    }
  });

  it("stays where it is as it goes, and begins at the next thing from nothing", () => {
    const table = new Table(1);
    let before = { ...table.shown.sign };
    table.finish(() => {
      table.state = { ...table.state, lit: table.state.phase === "play" };
      const { sign } = table.shown;
      if (before.size > 0 && sign.size > 0) expect(Math.hypot(sign.x - before.x, sign.z - before.z)).toBe(0);
      before = { ...sign };
    });
  });
});

describe("a new round", () => {
  it("begins with nothing of the last", () => {
    const table = new Table(1);
    table.run(2, NOTHING);
    table.state = { ...table.state, lit: true };
    table.run(0.5, NOTHING);
    table.state = startPhotoFlight(2, 9, table.t);
    table.step(null);
    const { frame, sign, way } = table.shown;
    expect(frame.size).toBeLessThan(0.1);
    expect(frame.x).toBeCloseTo(table.state.plane.x, 6);
    expect(frame.half).toBe(wantedOf(table.state).half);
    expect([sign.size, way.size]).toEqual([0, 0]);
    expect(table.shown.cheers).toEqual([]);
  });
});

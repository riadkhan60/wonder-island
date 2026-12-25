/** The arrow over the sea: where it stands on the screen and where it points, and that whoever does no more than what it shows wakes the clouds. */
import { describe, expect, it } from "vitest";
import { SeaCamera } from "@/components/canvas/chapter/seaCamera";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { Parade } from "@/game/chapter/parade";
import { guide, newSea, type SeaState } from "@/game/chapter/rescue";
import { inTheAir } from "@/game/chapter/sea";
import { createRng, randRange } from "@/game/core/rng";
import { onScreen } from "@/game/logic/onScreen";
import type { PlaneInput } from "@/game/logic/plane";
import type { ShotRuntime } from "@/game/state/runtime";
import type { Point3 } from "@/game/world/types";
import { fly } from "@/test/bigRescue";
import { SCREENS } from "@/test/screen";
import { SEA_ROOMS } from "@/test/seaRooms";
import { SURE, arrowTo, follow, goalPoint, lit, moved, stageOn, type ArrowPlace, type Gliding, type Pressing, type Stage } from "./arrow";

/** A camera 10 m over the sea that looks north, a little down. */
const SHOT: ShotRuntime = { x: 0, y: 10, z: 0, lookX: 0, lookY: 8, lookZ: -20 };
/** A phone held sideways, and what is free on it between the buttons. */
const PHONE: Stage = { wide: 844, high: 390, half: 28, free: { left: 260, top: 95, right: 610, bottom: 300 } };
/** At so much to the right of straight ahead, in degrees, so far off, and so much higher than the camera. */
const off = (degrees: number, far = 60, up = -2): Point3 => ({ x: Math.sin((degrees * Math.PI) / 180) * far, y: SHOT.y + up, z: -Math.cos((degrees * Math.PI) / 180) * far });
const place = (goal: Point3, was: ArrowPlace | null = null, stage = PHONE, shot = SHOT) => arrowTo(goal, shot, stage, was);

describe("the arrow over the sea", () => {
  it("stands over what it points to, and nothing has to be pressed", () => {
    const ahead = place(off(0, 20, -5));
    expect(ahead).toMatchObject({ way: "down", press: null });
    expect(ahead.x).toBeCloseTo(422, 6);
    // Its tip is right over it: as far from its middle as half of it is high.
    const under = place(off(0, 20, -5), null, { ...PHONE, half: 0 });
    expect(under.y - ahead.y).toBeCloseTo(28, 6);
    expect(place(off(8, 20, -5)).x).toBeGreaterThan(470);
    expect(place(off(-8, 20, -5)).x).toBeLessThan(374);
  });

  it("stands at the side to turn to for what is out of the middle, and that is the button to press", () => {
    for (const degrees of [30, 60, 90, 120, 179]) {
      expect(place(off(degrees)), `${degrees}`).toEqual({ way: "right", press: "right", x: 610, y: 95 });
      expect(place(off(-degrees)), `${-degrees}`).toEqual({ way: "left", press: "left", x: 260, y: 95 });
    }
  });

  it("points up at what is under the edge of the plate, but has nobody climb for that", () => {
    // Far off everything lies along the horizon, high up in the picture.
    const far = place(off(3, 200, 20));
    expect(far).toMatchObject({ way: "up", press: null, y: 95 });
    expect(far.x).toBeGreaterThan(422);
    // Higher still it is behind the plate: in the picture all the same.
    expect(place(off(3, 200, 40))).toMatchObject({ way: "up", press: null, y: 95 });
  });

  it("has her climb or sink for what is over or under the picture", () => {
    const high = place(off(0, 20, 14));
    expect(high).toMatchObject({ way: "up", press: "up", y: 95 });
    const low = place(off(0, 14, -14));
    expect(low).toMatchObject({ way: "down", press: "down", y: 300 });
    // First she turns to it.
    expect(place(off(40, 20, 14)).press).toBe("right");
    expect(place(off(-70, 14, -14)).press).toBe("left");
  });

  it("makes up its mind: straight behind her it does not go from side to side", () => {
    let was = place(off(178));
    expect(was.press).toBe("right");
    for (const degrees of [179, 180, -179, -178, -170, 177, -165]) {
      was = place(off(degrees), was);
      expect(was.press, `${degrees}`).toBe("right");
    }
    // But further round it is the other way.
    was = place(off(-140), was);
    expect(was.press).toBe("left");
    expect(place(off(178), was).press).toBe("left");
  });

  it("does not flicker where it is just in or just out of the middle, or just under the plate", () => {
    const edge = { ...PHONE.free };
    let was: ArrowPlace | null = null;
    const turns: string[] = [];
    // Bobbing up and down and from side to side, as snores do, about every rim.
    for (const [x, y] of [[edge.left, 200], [edge.right, 200], [422, edge.top + PHONE.half], [422, edge.bottom + PHONE.half]]) {
      was = null;
      let changes = 0;
      for (let i = 0; i < 60; i++) {
        // Back from the screen to a place 40 m ahead of the camera.
        const now = place(from(x + 7 * Math.sin(i * 1.3), y + 7 * Math.cos(i * 1.7)), was);
        if (was && (now.way !== was.way || now.press !== was.press)) changes++;
        was = now;
      }
      if (changes > 1) turns.push(`${x} ${y}: ${changes}`);
    }
    expect(turns).toEqual([]);
  });

  /** A place 40 m from the camera that is drawn there on the phone. */
  function from(px: number, py: number): Point3 {
    const long = Math.hypot(20, 2);
    const ahead = { x: 0, y: -2 / long, z: -20 / long };
    const up = { x: 0, y: 20 / long, z: -2 / long };
    const tall = 40 * Math.tan((25 * Math.PI) / 180);
    const [right, over] = [((px / PHONE.wide) * 2 - 1) * tall * (PHONE.wide / PHONE.high), (1 - (py / PHONE.high) * 2) * tall];
    return { x: right, y: SHOT.y + ahead.y * 40 + up.y * over, z: ahead.z * 40 + up.z * over };
  }

  /** Milo on the ground at the party, and the camera behind him. */
  const MILO = { x: 0, y: 1.6, z: 0 };
  const behind: ShotRuntime = { x: 0, y: 5.37, z: 9.27, lookX: 0, lookY: 3.3, lookZ: 0 };

  it("shows somebody on foot which way to run, as he sees it: also straight back, to the camera", () => {
    // Milo runs 10 m ahead of the camera, in the middle of the picture.
    const milo = { x: 0, y: 0, z: -10 };
    const onFoot = (degrees: number, far = 30, was: ArrowPlace | null = null) => {
      const turn = (degrees * Math.PI) / 180;
      return arrowTo({ x: milo.x + Math.sin(turn) * far, y: 4, z: milo.z - Math.cos(turn) * far }, SHOT, PHONE, was, { at: milo, top: 3.5, foot: 2 });
    };
    // In the picture the arrow stands over it, for him as for anybody.
    expect(onFoot(5)).toMatchObject({ way: "down", press: null });
    expect(onFoot(5)).toEqual(arrowTo({ x: Math.sin((5 * Math.PI) / 180) * 30, y: 4, z: -10 - Math.cos((5 * Math.PI) / 180) * 30 }, SHOT, PHONE, null));
    for (const degrees of [50, 90, 125]) {
      expect(onFoot(degrees), `${degrees}`).toMatchObject({ way: "right", press: "right", x: 610 });
      expect(onFoot(-degrees), `${-degrees}`).toMatchObject({ way: "left", press: "left", x: 260 });
    }
    // Whoever flies has to turn round for it; he only has to run the other way.
    for (const degrees of [155, 180, -160]) expect(onFoot(degrees), `${degrees}`).toMatchObject({ way: "down", press: "down", y: 300 });
    // It goes by where he is, not by where the camera is: what lies between the two is behind him.
    expect(arrowTo({ x: 0, y: 0, z: -2 }, SHOT, PHONE, null, { at: milo, top: 0, foot: 0 })).toMatchObject({ way: "down", press: "down" });
  });

  it("points to a side for him from out in the open, not from up between the count and Pause", () => {
    const milo = { x: 0, y: 0, z: -10 };
    const aside = (degrees: number, top: number, high = PHONE.high) => {
      const turn = (degrees * Math.PI) / 180;
      const stage = { ...PHONE, high, free: { ...PHONE.free, top, bottom: high - 90 } };
      return arrowTo({ x: Math.sin(turn) * 30, y: 4, z: -10 - Math.cos(turn) * 30 }, SHOT, stage, null, { at: milo, top: 3.5, foot: 2 });
    };
    for (const degrees of [60, 100, -80]) {
      // The strip along the top ends 88 points down.
      expect(aside(degrees, 40).y - 28, `${degrees}`).toBeGreaterThan(68);
      // It is over his ears all the same.
      expect(aside(degrees, 40).y, `${degrees}`).toBeLessThan(0.3 * PHONE.high);
      expect(aside(degrees, 40), `${degrees}`).toEqual(aside(degrees, 70));
      // On a phone held upright it is as far down in its picture.
      expect(aside(degrees, 40, 844).y / 844, `${degrees}`).toBeCloseTo(aside(degrees, 40).y / 390, 6);
      // Where there are words over its room it keeps to its room.
      expect(aside(degrees, 180).y, `${degrees}`).toBe(180);
    }
    // For whoever flies it is where it always was.
    expect(place(off(60), null, { ...PHONE, free: { ...PHONE.free, top: 40 } })).toMatchObject({ way: "right", y: 40 });
  });

  it("is still over whoever stands only a little beside its room, and then points to the side", () => {
    /** Somebody right over whom the arrow would be so many points beside its room. */
    const beside = (points: number, onFoot: boolean) => {
      const x = (((610 + points) / PHONE.wide) * 2 - 1) * 20 * Math.tan((25 * Math.PI) / 180) * (PHONE.wide / PHONE.high);
      return arrowTo({ x, y: 9, z: -20 }, { ...SHOT, lookY: 10 }, PHONE, null, onFoot ? { at: { x: 0, y: 0, z: -10 }, top: 8, foot: 6 } : null);
    };
    for (const points of [2, 9, 13]) expect(beside(points, true), `${points}`).toMatchObject({ x: 610, way: "down", press: null });
    for (const points of [16, 40]) expect(beside(points, true), `${points}`).toMatchObject({ x: 610, way: "right", press: "right" });
    // Whoever flies has further to go, and turns first.
    expect(beside(9, false)).toMatchObject({ x: 610, way: "right", press: "right" });
  });

  it("points straight back from right under his feet, wherever the middle of its room is", () => {
    const back = (free: Stage["free"]) => arrowTo({ x: 0, y: 5, z: 12 }, behind, { ...PHONE, free }, null, { at: MILO, top: 3.5, foot: 1.6 });
    expect(back(PHONE.free)).toEqual({ x: 422, y: 300, way: "down", press: "down" });
    expect(back({ ...PHONE.free, left: 276, right: 732 })).toEqual({ x: 422, y: 300, way: "down", press: "down" });
    expect(back({ ...PHONE.free, left: 450 })).toMatchObject({ x: 450, y: 300 });
  });

  /** How far down on the phone a place straight ahead of the camera is that is so high. */
  const down = (y: number, far: number) => ((1 - onScreen({ x: 0, y, z: -far }, SHOT, PHONE.wide / PHONE.high).y) / 2) * PHONE.high;
  /** Somebody 20 m ahead who reaches from `foot` to `top`, with the arrow for them as high as `y` if there is the room. */
  const runs = (y: number, top: number, foot: number, was: ArrowPlace | null = null) => arrowTo({ x: 0, y, z: -20 }, SHOT, PHONE, was, { at: { x: 0, y: 0, z: -10 }, top, foot });

  it("comes closer over whoever he runs to where the plate leaves less room, but does not stand in front of them", () => {
    // There is the room: it stands where it is to be.
    expect(runs(8, 7, 5)).toMatchObject({ way: "down", y: down(8, 20) - 28 });
    // There is less: it goes no higher than it may, and is over them still.
    expect(down(12, 20) - 28).toBeLessThan(95);
    expect(down(11, 20)).toBeGreaterThan(95 + 28);
    expect(runs(12, 11, 9)).toEqual({ x: 422, y: 95, way: "down", press: null });
    // There is not enough of it: it points up at them from under their feet.
    expect(down(12, 20)).toBeLessThan(95 + 28);
    expect(runs(13, 12, 10)).toMatchObject({ x: 422, way: "up", press: null, y: down(10, 20) + 28 });
    expect(runs(13, 12, 10).hides).toBeUndefined();
    // They are behind the plate, feet and all.
    expect(down(14.5, 20)).toBeLessThan(95 - 28);
    expect(runs(16, 15, 14.5)).toEqual({ x: 422, y: 95, way: "up", press: null });
  });

  /** The arrow for somebody he looks at who is so far off and reaches so high; on a phone so high. */
  const after = (far: number, tall: number, high: number, x = 0, was: ArrowPlace | null = null, free = { ...PHONE.free, bottom: high - 90 }) =>
    arrowTo({ x, y: MILO.y + tall + 1.7, z: -far }, behind, { ...PHONE, high, free }, was, { at: MILO, top: MILO.y + tall, foot: MILO.y });

  it("is not there where it would only be in front of them or of Milo: they are in the picture as they are", () => {
    // There is the room over them on a phone that is not all too small.
    expect(after(9, 1.9, 390)).toMatchObject({ way: "down" });
    expect(after(9, 1.9, 390).hides).toBeUndefined();
    // On this one there is not, and under their feet there is Milo.
    const small = after(4, 3.4, 300);
    expect(small).toMatchObject({ way: "up", hides: true });
    // To the side of him there is nobody in front of whom it would be.
    expect(after(4, 3.4, 300, 2.4)).toMatchObject({ way: "up" });
    expect(after(4, 3.4, 300, 2.4).hides).toBeUndefined();
    // Nor is there room under them where the buttons begin.
    expect(after(4, 3.4, 300, 2.4, null, { ...PHONE.free, bottom: 110 })).toMatchObject({ way: "up", hides: true });
  });

  it("is not in front of anybody whichever way the camera looks", () => {
    // The same place, with everything turned round to the east.
    const east: ShotRuntime = { x: -9.27, y: 5.37, z: 0, lookX: 0, lookY: 3.3, lookZ: 0 };
    const eastward = (far: number, tall: number, high: number, z = 0) =>
      arrowTo({ x: far, y: MILO.y + tall + 1.7, z }, east, { ...PHONE, high, free: { ...PHONE.free, bottom: high - 90 } }, null, { at: MILO, top: MILO.y + tall, foot: MILO.y });
    const hides: (true | undefined)[] = [];
    for (const aside of [0, 1.2, 1.45, 1.6, 1.8, 2.4]) {
      const [north, there] = [after(4, 3.4, 300, aside), eastward(4, 3.4, 300, aside)];
      hides.push(there.hides);
      expect(there.x, `${aside}`).toBeCloseTo(north.x, 6);
      expect(there.y, `${aside}`).toBeCloseTo(north.y, 6);
      expect(there.hides, `${aside}`).toBe(north.hides);
    }
    expect([hides[0], hides[hides.length - 1]]).toEqual([true, undefined]);
  });

  it("is not at the side in front of them either, where the room for it is narrow and they are in the picture beside it", () => {
    const narrow = { ...PHONE.free, left: 390, right: 450, bottom: 300 };
    // Their head is as high up as the arrow: it would be right over their face.
    const there = after(9, 3.4, 390, 2, null, narrow);
    expect(there).toMatchObject({ way: "right", press: "right", x: 450, hides: true });
    // Further off to the side there is nobody behind it.
    const beside = after(9, 3.4, 390, 5, null, narrow);
    expect(beside).toMatchObject({ way: "right", press: "right", x: 450 });
    expect(beside.hides).toBeUndefined();
    // Nor where it is all over their heads.
    expect(after(9, 1.2, 390, 2, null, narrow).hides).toBeUndefined();
  });

  it("points straight back from beside Milo where there is no room under his feet", () => {
    const back = (degrees: number, bottom: number) => {
      const turn = (degrees * Math.PI) / 180;
      return arrowTo({ x: Math.sin(turn) * 12, y: 5, z: -Math.cos(turn) * 12 }, behind, { ...PHONE, free: { ...PHONE.free, bottom } }, null, { at: MILO, top: 3.5, foot: 1.6 });
    };
    // His feet are 265 points down on this phone.
    expect(back(180, 300)).toMatchObject({ x: 422, y: 300, way: "down", press: "down" });
    for (const bottom of [285, 260, 220]) {
      for (const degrees of [165, 180, -165]) {
        const at = back(degrees, bottom);
        expect(at, `${degrees} ${bottom}`).toMatchObject({ way: "down", press: "down", y: bottom });
        // Clear of him, but right beside him, and always on the same side of him.
        expect(at.x - 422, `${degrees} ${bottom}`).toBeGreaterThan(28 + 10);
        expect(at.x - 422, `${degrees} ${bottom}`).toBeLessThan(28 + 50);
      }
    }
  });

  it("makes up its mind where there is only just the room over them, or only just not", () => {
    // Up and down by as much as somebody hops who is glad to see him.
    for (const first of [10.6, 12.5]) {
      let was = runs(first + 1, first, first - 1.5);
      let changes = 0;
      for (let i = 0; i < 80; i++) {
        const top = 11.4 + 0.3 * Math.sin(i * 1.3);
        const now = runs(top + 1, top, top - 1.5, was);
        if (now.way !== was.way) changes++;
        was = now;
      }
      expect(changes, `from ${first}`).toBeLessThanOrEqual(1);
    }
  });

  it("makes up its mind whether it is there at all, where it would only just be in front of Milo", () => {
    const there = (aside: number, was: ArrowPlace | null = null) => after(4, 3.4, 300, aside, was);
    // So far beside him it is just clear of him.
    let [in_front, clear] = [0, 2.4];
    expect([there(in_front).hides, there(clear).hides]).toEqual([true, undefined]);
    for (let i = 0; i < 30; i++) {
      const middle = (in_front + clear) / 2;
      if (there(middle).hides) in_front = middle;
      else clear = middle;
    }
    for (const first of [clear - 0.5, clear + 0.5]) {
      let was = there(first);
      let changes = 0;
      for (let i = 0; i < 80; i++) {
        const now = there(clear + 0.03 * Math.sin(i * 1.3), was);
        if (now.hides !== was.hides) changes++;
        was = now;
      }
      expect(changes, `from ${first}`).toBeLessThanOrEqual(1);
    }
  });

  it("makes up its mind for him as well, between a side and straight back", () => {
    const milo = { x: 0, y: 0, z: -10 };
    const at = (degrees: number, was: ArrowPlace | null) =>
      arrowTo({ x: Math.sin((degrees * Math.PI) / 180) * 30, y: 4, z: -10 - Math.cos((degrees * Math.PI) / 180) * 30 }, SHOT, PHONE, was, { at: milo, top: 3.5, foot: 2 });
    for (const first of [100, 175]) {
      let was = at(first, null);
      let changes = 0;
      for (let i = 0; i < 80; i++) {
        const now = at(138 + 6 * Math.sin(i * 1.3), was);
        if (now.way !== was.way) changes++;
        was = now;
      }
      expect(changes, `from ${first}`).toBeLessThanOrEqual(1);
    }
  });

  it("is always in the free part of the screen, wherever anything is", () => {
    const rng = createRng(3);
    const out: string[] = [];
    let was: ArrowPlace | null = null;
    for (let i = 0; i < 4000; i++) {
      const goal = { x: randRange(rng, -200, 200), y: randRange(rng, 0, 40), z: randRange(rng, -200, 200) };
      const shot = { ...SHOT, y: randRange(rng, 3, 40), lookX: randRange(rng, -20, 20) || 1, lookY: randRange(rng, 0, 20), lookZ: randRange(rng, -20, 20) };
      was = place(goal, was, PHONE, shot);
      const { left, right, top, bottom } = PHONE.free;
      const slack = 16;
      if (!(was.x >= left - slack && was.x <= right + slack && was.y >= top - slack && was.y <= bottom + slack)) out.push(`${i}: ${was.x} ${was.y}`);
    }
    expect(out).toEqual([]);
  });

  it("does not jump: it glides over to its new place, and then keeps to it exactly", () => {
    const start = moved(null, { way: "left", press: "left", x: 260, y: 95 }, 1 / 60);
    expect(start).toMatchObject({ x: 260, y: 95 });
    const over: ArrowPlace = { way: "down", press: null, x: 420, y: 180 };
    let now = moved(start, over, 1 / 60);
    expect(now.x).toBeLessThan(300);
    let last = now.x;
    for (let i = 0; i < 40; i++) {
      now = moved(now, over, 1 / 60);
      expect(now.x).toBeGreaterThanOrEqual(last);
      last = now.x;
    }
    expect(now.x).toBeCloseTo(420, 0);
    // What it stands over moves: it moves with it, and does not trail behind.
    const on = moved(now, { ...over, x: 470 }, 1 / 60);
    expect(on.x - now.x).toBeCloseTo(50, 0);
    // Its room is another once something is said, or no more: it glides to its new place at the side as well.
    const side: ArrowPlace = { way: "left", press: "left", x: 260, y: 192 };
    const lower = moved(start, side, 1 / 60, true);
    expect(lower.y).toBeGreaterThan(95);
    expect(lower.y).toBeLessThan(130);
    expect(moved(lower, side, 1 / 60).y).toBeGreaterThan(lower.y);
    expect(moved(lower, side, 1).y).toBeCloseTo(192, 3);
    // As quick on a slow phone as on a fast one.
    const after = (fps: number) => {
      let on = start;
      for (let i = 0; i < fps / 5; i++) on = moved(on, over, 1 / fps);
      return on.x;
    };
    expect(after(20)).toBeCloseTo(after(60), 6);
  });
});

describe("the arrow from one moment to the next", () => {
  /** Straight ahead, so high up on the phone's screen as `y` says. */
  const ahead = (y: number): Point3 => {
    let [low, high] = [-60, 60];
    for (let i = 0; i < 60; i++) {
      const middle = (low + high) / 2;
      if (((1 - onScreen({ x: 0, y: middle, z: -30 }, SHOT, PHONE.wide / PHONE.high).y) / 2) * PHONE.high > y) low = middle;
      else high = middle;
    }
    return { x: 0, y: low, z: -30 };
  };
  const at = (goal: Point3, was: Gliding | null, stage = PHONE) => follow(was, { goal, shot: SHOT }, stage, 1 / 60);

  it("stays the way it is where there is only just the room over it, but in another room it finds its place anew", () => {
    const up = at(ahead(100), null);
    expect(up.way).toBe("up");
    const barely = ahead(95 + 28 + 6);
    expect(at(barely, up).way).toBe("up");
    // Something is said no more, or the phone is turned: this is another room, if only by a little.
    expect(at(barely, up, { ...PHONE, free: { ...PHONE.free, bottom: 310 } }).way).toBe("down");
    expect(at(barely, null).way).toBe("down");
  });

  it("does not change sides for that while she turns to what is behind her", () => {
    const left = at(off(-170), null);
    expect(left.press).toBe("left");
    const wider = { ...PHONE, free: { ...PHONE.free, top: 130 } };
    expect(at(off(175), left).press).toBe("left");
    expect(at(off(175), left, wider).press).toBe("left");
    expect(at(off(175), null, wider).press).toBe("right");
  });

  it("glides over into its new room, and back into the picture it comes where it belongs", () => {
    const left = at(off(-90), null);
    const wider = { ...PHONE, free: { ...PHONE.free, top: 155 } };
    const lower = at(off(-90), left, wider);
    expect(lower.y).toBeGreaterThan(95);
    expect(lower.y).toBeLessThan(120);
    expect(at(off(-90), lower, wider).y).toBeGreaterThan(lower.y);

    // Milo is right in front of whom he runs to, and they are up at the plate.
    const milo = { x: 0, y: 7, z: -12 };
    const onFoot = (goal: Point3, was: Gliding | null) => follow(was, { goal, shot: SHOT, onFoot: { at: milo, top: goal.y - 0.8, foot: goal.y - 2.8 } }, PHONE, 1 / 60);
    const gone = onFoot({ x: 0, y: 12.4, z: -20 }, null);
    expect(gone.hides).toBe(true);
    const back = onFoot({ x: 4, y: 8, z: -20 }, gone);
    expect(back.hides).toBeUndefined();
    expect(back).toMatchObject(arrowTo({ x: 4, y: 8, z: -20 }, SHOT, PHONE, null, { at: milo, top: 7.2, foot: 5.2 }));
  });
});

describe("what the arrow is put over", () => {
  it("is over a snore or a little one, clear of it, and over a cloud's top or the great cloud as they are", () => {
    const at = { world: "forest", x: 3, y: 14, z: -5 } as const;
    for (const what of ["snore", "little"] as const) expect(goalPoint({ what, ...at })).toEqual({ x: 3, y: 16.4, z: -5 });
    expect(goalPoint({ what: "cloud", ...at })).toEqual({ x: 3, y: 14, z: -5 });
    expect(goalPoint({ what: "home", ...at, world: "airfield" })).toEqual({ x: 3, y: 14, z: -5 });
  });

  it("knows its room from what is measured on the page: the whole of the arrow stays inside it", () => {
    const [screen, room] = [{ left: 10, top: 20, right: 854, bottom: 410 }, { left: 240, top: 120, right: 640, bottom: 340 }];
    expect(stageOn(screen, room, 28)).toEqual({ wide: 844, high: 390, half: 28, free: { left: 258, top: 128, right: 602, bottom: 292 } });
    // With no room at all it keeps to the middle of what there is, and is never turned inside out.
    const { free } = stageOn(screen, { left: 240, top: 120, right: 280, bottom: 130 }, 28);
    expect(free).toEqual({ left: 250, right: 250, top: 105, bottom: 105 });
  });
});

describe("the button that is lit", () => {
  const after = (seconds: number, press: ArrowPlace["press"], was: Pressing | null) => {
    let now = was;
    for (let t = 0; t < seconds - 1e-9; t += 1 / 60) now = lit(now, press, 1 / 60);
    return now!;
  };

  it("is lit once the arrow has pointed there for a moment, and goes out as soon as it does not", () => {
    expect(after(SURE - 0.05, "left", null).glow).toBeNull();
    const on = after(SURE + 0.05, "left", null);
    expect(on.glow).toBe("left");
    expect(lit(on, "left", 1 / 60).glow).toBe("left");
    // The other side is lit just as late, and this one is out at once.
    expect(lit(on, "right", 1 / 60).glow).toBeNull();
    expect(after(SURE + 0.05, "right", on).glow).toBe("right");
    expect(lit(on, null, 1 / 60).glow).toBeNull();
  });

  it("does not come on for a glance to the side", () => {
    let now: Pressing | null = null;
    for (let i = 0; i < 20; i++) {
      now = after(SURE * 0.6, i % 2 ? "left" : null, now);
      expect(now.glow).toBeNull();
    }
  });
});

/** The room there is on some screens, by touch: the smallest it can be, while the longest line stands under the plate. */
const STAGES = SCREENS.map(([wide, high]): Stage => {
  const room = SEA_ROOMS.find((one) => one.touch && one.wide === wide && one.high === high)!;
  return stageOn({ left: 0, top: 0, right: wide, bottom: high }, room, 28);
});

describe("whoever does what the arrow shows", () => {
  /** Presses the button that is lit, and while none is lit steers so that the arrow comes to the middle of the screen. */
  function follower(stage: Stage) {
    const camera = new SeaCamera();
    let parade: Parade | null = null;
    let was: ArrowPlace | null = null;
    let last = 0;
    return (sea: SeaState): PlaneInput => {
      parade ??= new Parade(sea);
      const dt = Math.min(0.1, sea.now - last);
      last = sea.now;
      parade.go(sea, dt);
      const shot = camera.go(sea, parade.clouds, stage.wide / stage.high, dt, false);
      was = arrowTo(goalPoint(guide(sea)), shot, stage, was);
      const { press, x } = was;
      const aside = (x / stage.wide) * 2 - 1;
      const steer = press === "left" ? -1 : press === "right" ? 1 : press === null && Math.abs(aside) > 0.14 ? Math.sign(aside) : 0;
      return { steer, throttle: press === "up" ? 1 : 0, brake: press === "down" ? 1 : 0, hop: sea.phase === "round" && Math.floor(sea.now * 2) % 2 === 0 };
    };
  }

  it("wakes the first clouds one after another, on every screen", () => {
    for (const stage of STAGES) {
      const { sea, minutes } = fly(follower(stage), { most: 8, done: (sea) => GUEST_WORLDS.filter((world) => sea.islands[world].stage === "following").length >= 3 });
      const with3 = GUEST_WORLDS.filter((world) => sea.islands[world].stage === "following");
      expect(with3.length, `${stage.wide}x${stage.high} after ${minutes.toFixed(1)} minutes`).toBeGreaterThanOrEqual(3);
      expect(minutes, `${stage.wide}x${stage.high}`).toBeLessThan(6);
    }
  });

  it("finds the way to the last islands and to the great cloud, from anywhere", () => {
    const rng = createRng(8);
    for (const stage of STAGES.slice(1, 4)) {
      const plane = inTheAir({ x: randRange(rng, -300, 300), y: 34, z: randRange(rng, -300, 300), yaw: randRange(rng, -3, 3) });
      const { sea, minutes } = fly(follower(stage), { from: { ...newSea(GUEST_WORLDS.slice(0, 16), 0), plane }, most: 9 });
      expect(sea.phase, `${stage.wide}x${stage.high} after ${minutes.toFixed(1)} minutes`).toBe("done");
    }
  });
});

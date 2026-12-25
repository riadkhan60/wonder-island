/** The arrow over the sea: where it stands on the screen and where it points, and that whoever does no more than what it shows wakes the clouds. */
import { describe, expect, it } from "vitest";
import { SeaCamera } from "@/components/canvas/chapter/seaCamera";
import { GUEST_WORLDS } from "@/game/chapter/cast";
import { Parade } from "@/game/chapter/parade";
import { guide, newSea, type SeaState } from "@/game/chapter/rescue";
import { inTheAir } from "@/game/chapter/sea";
import { createRng, randRange } from "@/game/core/rng";
import type { PlaneInput } from "@/game/logic/plane";
import type { ShotRuntime } from "@/game/state/runtime";
import type { Point3 } from "@/game/world/types";
import { fly } from "@/test/bigRescue";
import { SCREENS } from "@/test/screen";
import { SEA_ROOMS } from "@/test/seaRooms";
import { SURE, arrowTo, goalPoint, lit, moved, stageOn, type ArrowPlace, type Pressing, type Stage } from "./arrow";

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

/** What Milo does with his head and his paws: he waves, giggles, helps, and makes himself comfortable. */
import { describe, expect, it } from "vitest";
import { JOB_KINDS } from "@/game/world/types";
import { EASE, GESTURES, HELPS, easeNow, gesture, newGesture, settle, sitsDown, type GestureKind } from "./miloGestures";

const KINDS = Object.keys(GESTURES) as GestureKind[];
/** All of a gesture, in steps of a thirtieth of a second. */
const through = (kind: GestureKind) => {
  const { seconds } = GESTURES[kind];
  return Array.from({ length: Math.ceil(seconds * 30) + 1 }, (_, i) => ({ ...gesture(kind, i / 30, newGesture()) }));
};
/** All the numbers of a pose. */
const numbers = (pose: ReturnType<typeof newGesture>) => Object.entries(pose);

describe("every gesture", () => {
  it.each(KINDS)("begins and ends in how he stands: %s", (kind) => {
    const { seconds } = GESTURES[kind];
    for (const time of [0, seconds, seconds + 1]) for (const [name, value] of numbers(gesture(kind, time, newGesture()))) expect(Math.abs(value), `${name} at ${time}`).toBeLessThan(0.02);
  });

  it.each(KINDS)("is seen, and is soft: nothing jumps from one picture to the next: %s", (kind) => {
    const poses = through(kind);
    let most = 0;
    for (let i = 1; i < poses.length; i++) {
      const [now, before] = [numbers(poses[i]), numbers(poses[i - 1])];
      now.forEach(([name, value], k) => {
        most = Math.max(most, Math.abs(value));
        // A paw may wave quickly.
        expect(Math.abs(value - before[k][1]), `${name} at ${i / 30}`).toBeLessThan(0.55);
      });
    }
    expect(most).toBeGreaterThan(0.2);
  });

  it.each(KINDS)("keeps his feet from going into the ground and his head on his neck: %s", (kind) => {
    for (const { up, nod, look, cock } of through(kind)) {
      expect(up).toBeGreaterThanOrEqual(-0.12);
      expect(Math.abs(nod)).toBeLessThan(0.7);
      expect(Math.abs(look)).toBeLessThan(1.25);
      expect(Math.abs(cock)).toBeLessThan(0.5);
    }
  });
});

describe("a wave", () => {
  it.each(["wave", "hello"] as const)("shows the child his face and one paw that goes to and fro: %s", (kind) => {
    const poses = through(kind);
    const middle = poses[Math.floor(poses.length / 2)];
    expect(middle.faces).toBeGreaterThan(0.9);
    expect(middle.right).toBeGreaterThan(0.9);
    const raised = poses.filter(({ right }) => right > 0.9).map(({ rightUp }) => rightUp);
    let turns = 0;
    for (let i = 2; i < raised.length; i++) if (Math.sign(raised[i] - raised[i - 1]) !== Math.sign(raised[i - 1] - raised[i - 2])) turns++;
    expect(turns).toBeGreaterThanOrEqual(3);
    expect(Math.min(...raised)).toBeGreaterThan(1.2);
    // Beside his head and not behind it.
    expect(Math.max(...raised)).toBeLessThan(2.2);
  });

  it("is only a turn of the head for somebody who asks for less motion", () => {
    for (const pose of through("glance")) for (const [name, value] of numbers(pose)) if (name !== "look") expect(value, name).toBe(0);
    expect(Math.max(...through("glance").map(({ look }) => Math.abs(look)))).toBeGreaterThan(0.8);
  });
});

describe("a helping job", () => {
  it("is something his paws do, on every island", () => {
    for (const job of JOB_KINDS) {
      const kind = HELPS[job];
      expect(Math.max(...through(kind).map(({ left, right }) => Math.max(left, right))), job).toBeGreaterThan(0.9);
      // Not longer than the thing itself takes to grow.
      expect(GESTURES[kind].seconds, job).toBeLessThanOrEqual(1.2);
    }
  });
});

describe("being glad", () => {
  it("takes less time over a gem than over a star", () => {
    expect(GESTURES.joy.seconds).toBeLessThan(0.95);
    expect(Math.max(...through("joy").map(({ up }) => up))).toBeGreaterThan(0.2);
  });
});

describe("Milo at his ease", () => {
  /** Everything he does by himself in so many seconds. */
  const does = (seconds: number) => {
    const done: { kind: GestureKind; at: number }[] = [];
    for (let i = 1; i <= seconds * 30; i++) {
      const kind = easeNow((i - 1) / 30, i / 30);
      if (kind) done.push({ kind, at: i / 30 });
    }
    return done;
  };

  it("does nothing at first, then looks about and scratches his ear", () => {
    expect(does(5)).toEqual([]);
    expect(does(19).map(({ kind }) => kind)).toEqual(["about", "scratch"]);
  });

  it("sits down after some twenty seconds, and not before", () => {
    expect(sitsDown(15)).toBe(false);
    expect(sitsDown(EASE.sits)).toBe(true);
    expect(EASE.sits).toBeGreaterThanOrEqual(18);
    expect(EASE.sits).toBeLessThanOrEqual(24);
  });

  it("yawns after a minute, and goes on now and then for as long as it takes", () => {
    const done = does(300);
    expect(done.find(({ kind }) => kind === "yawn")!.at).toBeGreaterThan(55);
    expect(done.find(({ kind }) => kind === "yawn")!.at).toBeLessThan(75);
    expect(done.filter(({ at }) => at > 200).length).toBeGreaterThan(1);
    // Never one on top of the other.
    for (let i = 1; i < done.length; i++) expect(done[i].at - done[i - 1].at).toBeGreaterThan(GESTURES[done[i - 1].kind].seconds + 2);
  });
});

describe("leaving a gesture", () => {
  it("takes a fifth of a second, whatever he was in the middle of", () => {
    const pose = gesture("wave", GESTURES.wave.seconds / 2, newGesture());
    const still = newGesture();
    // In the first picture he has hardly begun to: nothing jumps.
    const { faces } = pose;
    settle(pose, still, 1 / 60);
    expect(pose.faces).toBeGreaterThan(0.6 * faces);
    for (let i = 1; i < 12; i++) settle(pose, still, 1 / 60);
    for (const [name, value] of numbers(pose)) expect(Math.abs(value), name).toBeLessThan(0.12);
  });
});

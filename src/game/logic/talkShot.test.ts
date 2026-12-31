import { describe, expect, it } from "vitest";
import { viewAngle } from "@/game/config/player";
import { MILO_TALKS, TALK, sideOfTalk, talkShot, type Talker, type TalkShotInput } from "./talkShot";

/** A friend as tall as a grown-up is to a child of Milo's size, standing on two legs. */
const FRIEND: Talker = { tall: 1.9, face: 0.45, eyes: 0.22, back: 0.6, side: 0.5 };
/** One on four legs, whose head is far before its middle. */
const LONG: Talker = { tall: 1.8, face: 1.08, eyes: 0.22, back: 1.1, side: 0.6 };

const SCREENS = { "a phone held sideways": [844, 390], "a phone held upright": [390, 664], "a laptop": [1280, 720], "a tall phone": [360, 780], "a very narrow window": [280, 653] } as const;

const input = (over: Partial<TalkShotInput> = {}, screen: readonly [number, number] = [844, 390]): TalkShotInput => {
  const aspect = screen[0] / screen[1];
  return { friend: FRIEND, apart: 1.2, rise: 0, aspect, fov: (viewAngle(aspect) * Math.PI) / 180, card: 0.38, ...over };
};

/** Where a point is on the screen, from -1 to 1 either way, and how far before the lens. Milo is at the origin, looks along +z to the friend, and the camera is on his right, looking left. */
function onScreen(shot: ReturnType<typeof talkShot>, aspect: number, fov: number, floor: number, p: { x: number; y: number; z: number }, apart: number) {
  const look = { x: 0, y: floor + shot.up, z: apart * shot.along };
  // The way the camera looks along the ground: from Milo to the friend, turned to the left.
  const yaw = shot.side;
  const flat = Math.cos(shot.down) * shot.far;
  const eye = { x: look.x - Math.sin(yaw) * flat, y: look.y + Math.sin(shot.down) * shot.far, z: look.z - Math.cos(yaw) * flat };
  const ahead = { x: Math.sin(yaw) * Math.cos(shot.down), y: -Math.sin(shot.down), z: Math.cos(yaw) * Math.cos(shot.down) };
  const right = { x: -Math.cos(yaw), y: 0, z: Math.sin(yaw) };
  const up = { x: Math.sin(yaw) * Math.sin(shot.down), y: Math.cos(shot.down), z: Math.cos(yaw) * Math.sin(shot.down) };
  const d = { x: p.x - eye.x, y: p.y - eye.y, z: p.z - eye.z };
  const depth = d.x * ahead.x + d.y * ahead.y + d.z * ahead.z;
  const t = Math.tan(fov / 2);
  return {
    x: (d.x * right.x + d.y * right.y + d.z * right.z) / (depth * t * aspect),
    y: (d.x * up.x + d.y * up.y + d.z * up.z) / (depth * t),
    depth,
  };
}

describe("where the camera stands while Milo talks with a friend", () => {
  it.each(Object.entries(SCREENS))("shows the two side by side over the card, on %s", (_, screen) => {
    for (const friend of [FRIEND, LONG, { ...FRIEND, tall: 3.4 }]) {
      for (const apart of [1, 1.3, 2, 3.4]) {
        const given = input({ friend, apart }, screen);
        const shot = talkShot(given);
        const at = (x: number, y: number, z: number) => onScreen(shot, given.aspect, given.fov, 0, { x, y, z }, apart);
        // Feet over the card, heads under the upper edge.
        for (const z of [0, apart]) expect(at(0, 0, z).y, `the feet, ${apart} m apart`).toBeGreaterThan(-1 + 2 * given.card);
        expect(at(0, MILO_TALKS.tall, 0).y).toBeLessThan(0.9);
        expect(at(0, friend.tall, apart).y).toBeLessThan(0.9);
        // The taller of them fills what is free, unless it is the width that keeps the camera away.
        const highest = Math.max(at(0, MILO_TALKS.tall, 0).y, at(0, friend.tall, apart).y);
        if (given.aspect > 1.3 && apart <= 1.3) expect(highest).toBeGreaterThan(0.45);
        // Neither is cut off at the sides: not Milo's back on the left, nor the friend's on the right.
        const [aside, along] = [Math.cos(shot.side), Math.sin(shot.side)];
        const off = shot.side - shot.turn;
        const reach = friend.back * Math.sin(off) + friend.side * Math.cos(off);
        expect(at(aside * MILO_TALKS.back, 1, -along * MILO_TALKS.back).x, `Milo's back, ${apart} m apart`).toBeGreaterThan(-1);
        expect(at(-aside * reach, 1, apart + along * reach).x, `the friend's back, ${apart} m apart`).toBeLessThan(1);
      }
    }
  });

  it("sees the friend's eyes beside Milo's head, however near he has walked up", () => {
    for (const friend of [FRIEND, LONG]) {
      for (const apart of [friend === LONG ? 1.28 : 1, 1.5, 2, 3, 3.4]) {
        const { side, turn } = talkShot(input({ friend, apart }));
        // How far they are beside each other in the picture, in metres: Milo's middle and the middle of the friend's face.
        const off = side - turn;
        const between = apart * Math.sin(side) - friend.face * Math.sin(off);
        expect(between - MILO_TALKS.side - friend.eyes * Math.cos(off), `${apart} m apart`).toBeGreaterThan(0);
      }
    }
  });

  it("has both turn towards the child, the friend so far that both eyes show, and never away from each other", () => {
    for (const apart of [1, 1.3, 2, 3.4]) {
      const { side, turn } = talkShot(input({ apart }));
      expect(turn).toBeGreaterThanOrEqual(0);
      // Seen from no further off the front than this: both eyes are to be seen, and the nose does not cover one.
      expect(side - turn).toBeLessThanOrEqual(0.8);
      // They still talk with each other: a good half of the way is left.
      expect(turn).toBeLessThanOrEqual(0.7);
    }
  });

  it.each(Object.entries(SCREENS))("sees Milo's face too, on %s", (_, screen) => {
    for (const apart of [1, 1.3, 2, 2.3, 3.4]) {
      const { side, turn, milo, look } = talkShot(input({ apart }, screen));
      // From no further than this off his front: past his cheek, his nose and one eye are to be seen.
      expect(Math.PI - side - milo - look, `${apart} m apart`).toBeLessThan(1.4);
      // The further behind him it is, the more he turns; his body no further than the friend's may, and the rest is his head alone, no further than a head looks round.
      expect(milo).toBeGreaterThanOrEqual(turn);
      expect(milo).toBeLessThanOrEqual(TALK.turn);
      expect(look).toBeGreaterThanOrEqual(0);
      expect(look).toBeLessThanOrEqual(0.6);
      if (look > 0) expect(milo).toBeCloseTo(TALK.turn);
    }
  });

  it("has Milo turn no further than he must: seen well from the side, his head stays as his body is", () => {
    const { turn, milo, look } = talkShot(input({}, SCREENS["a laptop"]));
    expect(milo).toBe(turn);
    expect(look).toBe(0);
  });

  it("goes behind Milo on an upright screen where they stand far apart, before it goes far away", () => {
    const shots = [1, 1.3, 1.7, 2.2, 2.8, 3.4].map((apart) => talkShot(input({ apart }, SCREENS["a phone held upright"])));
    for (let i = 1; i < shots.length; i++) {
      expect(shots[i].side).toBeLessThanOrEqual(shots[i - 1].side);
      expect(shots[i].far).toBeGreaterThanOrEqual(shots[i - 1].far);
    }
    expect(shots[0].side).toBeGreaterThan(1);
    expect(shots[5].side).toBeLessThan(0.8);
    expect(shots[5].far).toBeLessThan(7);
    for (const { side } of shots) {
      expect(side).toBeGreaterThanOrEqual(TALK.side.least);
      expect(side).toBeLessThanOrEqual(TALK.side.most);
    }
  });

  it("never comes so near that anything melts before the lens", () => {
    for (const screen of Object.values(SCREENS)) {
      for (const apart of [1, 2, 3.4]) {
        const small: Talker = { tall: 1.1, face: 0.4, eyes: 0.2, back: 0.5, side: 0.5 };
        const shot = talkShot(input({ friend: small, apart }, screen));
        // Milo is so far before what it looks at, and the friend behind that, unless it looks past both; and half a metre of either is nearer still.
        const nearer = Math.max(apart * shot.along, apart * (shot.along - 1)) * Math.cos(shot.side) + 0.5;
        expect(shot.far * Math.cos(shot.down) - nearer).toBeGreaterThan(3.4);
      }
    }
  });

  it("takes in both where one is higher up than the other", () => {
    // The friend stands on a rock 1.5 m over Milo; in the sea Milo may be over the friend.
    for (const rise of [1.5, -1.5]) {
      const given = input({ rise });
      const shot = talkShot(given);
      const floor = Math.min(0, rise);
      const at = (y: number, z: number) => onScreen(shot, given.aspect, given.fov, floor, { x: 0, y, z }, given.apart).y;
      for (const [y, z] of [[0, 0], [rise, given.apart]]) expect(at(y, z)).toBeGreaterThan(-1 + 2 * given.card);
      for (const [y, z] of [[MILO_TALKS.tall, 0], [rise + FRIEND.tall, given.apart]]) expect(at(y, z)).toBeLessThan(0.9);
    }
  });

  it("has a place to stand even if Milo is right where his friend is", () => {
    for (const apart of [0, 0.2]) expect(talkShot(input({ apart }))).toEqual(talkShot(input({ apart: 0.5 })));
    expect(Object.values(talkShot(input({ apart: 0 }))).every(Number.isFinite)).toBe(true);
  });

  it("gives way to a card that covers more of the screen, and to one that covers nearly all of it no further", () => {
    const [low, high] = [talkShot(input({ card: 0.3 })), talkShot(input({ card: 0.5 }))];
    expect(high.far).toBeGreaterThan(low.far);
    const most = talkShot(input({ card: 0.6 }));
    expect(most.far).toBeGreaterThan(high.far);
    expect(most.far).toBeLessThan(14);
    // From there on it stays where it is, however much the card claims.
    for (const card of [0.7, 0.8, 0.95]) expect(talkShot(input({ card })).far, `a card over ${card}`).toBeCloseTo(most.far);
  });
});

describe("the side the camera takes", () => {
  it("is the one nearer to the view there was", () => {
    // Milo looks along +z to the friend; the camera looks a little to the left, or to the right.
    expect(sideOfTalk(0, 0.4)).toBe(1);
    expect(sideOfTalk(0, -0.4)).toBe(-1);
    // Also across the turn from half round one way to half round the other.
    expect(sideOfTalk(3, -3)).toBe(1);
    expect(sideOfTalk(-3, 3)).toBe(-1);
  });
});

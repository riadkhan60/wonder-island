import { describe, expect, it } from "vitest";
import { CAMERA, PLAYER } from "@/game/config/player";
import { TAU, angleDelta, dampAngle } from "@/game/core/math";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { everybodyRound } from "@/test/onTheField";
import { FieldCrowd, middleOf, type Follower, type Told } from "./fieldCrowd";
import { fieldHeight } from "./fieldGround";
import { FIELD, FIELD_START, FIELD_WORLD, MILOS_LIGHT, OBSTACLES } from "./fieldPlaces";
import { FLIERS, WALKERS, shapePlaces, type ShapeName } from "./formations";

const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const RADIUS = new Map([...WALKERS, ...FLIERS].map((body) => [body.who.id, body.radius]));
const FLIES = new Set(FLIERS.map((body) => body.who.id));

const everybodyCame = Object.fromEntries(WORLD_IDS.map((world) => [world, -100])) as Record<WorldId, number>;
const quiet: Told = { now: 0, came: everybodyCame, call: null, cheered: -Infinity, hops: [], tapped: null, dozes: null, woke: -Infinity, view: { yaw: Math.PI } };

/** A child who plays: where they send Milo, as long as a stretch lasts; `yaw` as everywhere, 0 along +z. */
type Stretch = { lasts: number; yaw?: number; speed?: number; turns?: number };

class Play {
  readonly crowd = new FieldCrowd();
  readonly milo = { x: 0, y: 0, z: 0, yaw: Math.PI };
  told: Told = quiet;
  now = 0;
  private speed = 0;

  /** Begins where nothing is in the way for as far as anybody runs here, unless it is told otherwise. */
  constructor(
    private readonly fps = 60,
    at = { x: 25, z: 25 },
  ) {
    Object.assign(this.milo, at);
    this.crowd.go(this.told, this.milo, 1 / fps);
    this.crowd.settle(this.told, this.milo);
  }

  /** Goes on for a while; `each` is asked after every picture. */
  go({ lasts, yaw = this.milo.yaw, speed = 0, turns = 0 }: Stretch, each?: (spent: number) => void): this {
    const dt = 1 / this.fps;
    let way = yaw;
    for (let spent = 0; spent < lasts - 1e-9; spent += dt) {
      way += turns * dt;
      this.milo.yaw += angleDelta(this.milo.yaw, way) * (1 - Math.exp(-12 * dt));
      this.speed += (speed - this.speed) * (1 - Math.exp(-10 * dt));
      this.milo.x += Math.sin(this.milo.yaw) * this.speed * dt;
      this.milo.z += Math.cos(this.milo.yaw) * this.speed * dt;
      this.now += dt;
      this.told = { ...this.told, now: this.now };
      this.crowd.go(this.told, this.milo, dt);
      each?.(spent + dt);
    }
    return this;
  }

  tell(told: Partial<Told>): this {
    this.told = { ...this.told, ...told };
    return this;
  }

  get walkers(): Follower[] {
    return this.crowd.figures.filter((one) => !FLIES.has(one.who));
  }

  /** How far ahead of him somebody is, the way he faces, and how far to the side. */
  from(one: { x: number; z: number }): { ahead: number; side: number } {
    const [dx, dz] = [one.x - this.milo.x, one.z - this.milo.z];
    const [sin, cos] = [Math.sin(this.milo.yaw), Math.cos(this.milo.yaw)];
    return { ahead: dx * sin + dz * cos, side: dx * cos - dz * sin };
  }

  crowding(): { worst: number; mean: number } {
    return crowding(this.walkers);
  }

  /** Nobody stands in Milo, in the sea or in the balloon. */
  mind(): void {
    for (const one of this.walkers) {
      const radius = RADIUS.get(one.who)!;
      expect(flat(one, this.milo), one.who).toBeGreaterThan(radius + PLAYER.radius * 0.6);
      expect(Math.hypot(one.x, one.z), one.who).toBeLessThan(FIELD.roam + 0.01);
      for (const thing of OBSTACLES) expect(flat(one, thing), one.who).toBeGreaterThan(thing.radius + radius * 0.5);
      expect(one.y).toBeCloseTo(FIELD_WORLD.groundHeight(one.x, one.z), 5);
    }
  }
}

const RUN = PLAYER.runSpeed;
const NORTH = Math.PI;
const EAST = Math.PI / 2;
const RATES = [12, 30, 60, 144];

/** How much of both of them two neighbours stand in each other at the worst, and how much of it there is between all of them. */
function crowding(all: readonly Follower[]): { worst: number; mean: number } {
  let [worst, sum] = [0, 0];
  all.forEach((a, i) => {
    for (const b of all.slice(i + 1)) {
      const over = 1 - flat(a, b) / (RADIUS.get(a.who)! + RADIUS.get(b.who)!);
      if (over <= 0) continue;
      worst = Math.max(worst, over);
      sum += over;
    }
  });
  return { worst, mean: sum / all.length };
}

describe("the crowd when Milo runs", () => {
  it.each(RATES)("comes after him as one cluster, at %i pictures a second", (fps) => {
    const play = new Play(fps);
    play.go({ lasts: 4, yaw: NORTH, speed: RUN });
    play.go({ lasts: 2, yaw: NORTH, speed: RUN }, () => play.mind());
    const all = play.walkers;
    expect(Math.max(...all.map((one) => flat(one, play.milo)))).toBeLessThan(17);
    // Behind and beside him, not in front.
    expect(Math.max(...all.map((one) => play.from(one).ahead))).toBeLessThan(3.6);
    expect(all.filter((one) => play.from(one).ahead < 0).length).toBeGreaterThan(0.75 * all.length);
    // On both sides of him, and close at his heels.
    for (const side of [-1, 1]) expect(all.filter((one) => side * play.from(one).side > 3).length).toBeGreaterThan(45);
    expect(all.filter((one) => flat(one, play.milo) < 4).length).toBeGreaterThan(8);
    expect(play.crowding().worst).toBeLessThan(0.3);
    expect(play.crowding().mean).toBeLessThan(0.05);
  });

  it("is one cluster: nobody runs by themselves", () => {
    const play = new Play();
    play.go({ lasts: 5, yaw: NORTH, speed: RUN });
    for (const one of play.walkers) expect(play.walkers.filter((other) => other !== one && flat(one, other) < 3).length, one.who).toBeGreaterThanOrEqual(2);
  });

  it("runs as fast as he does, facing the way they run", () => {
    const play = new Play();
    play.go({ lasts: 5, yaw: NORTH, speed: RUN });
    for (const one of play.walkers) {
      expect(one.speed, one.who).toBeGreaterThan(RUN - 1.6);
      expect(one.speed, one.who).toBeLessThan(RUN + 1.6);
      expect(Math.abs(angleDelta(one.yaw, NORTH)), one.who).toBeLessThan(0.75);
    }
  });

  it("sets out like a wave: those near him first, those far away a moment later", () => {
    const play = new Play();
    const started = new Map<string, number>();
    // Those behind him have a free way ahead; those before him step aside first.
    const behind = play.walkers.filter((one) => play.from(one).ahead < -1);
    const far = new Map(behind.map((one) => [one.who, flat(one, play.milo)]));
    play.go({ lasts: 2, yaw: NORTH, speed: RUN }, (spent) => {
      for (const one of behind) if (!started.has(one.who) && one.speed > 2) started.set(one.who, spent);
    });
    const mean = (from: number, to: number) => {
      const times = [...started].filter(([who]) => far.get(who)! >= from && far.get(who)! < to).map(([, at]) => at);
      return times.reduce((sum, at) => sum + at, 0) / times.length;
    };
    expect(started.size).toBe(behind.length);
    expect(mean(8.5, 13)).toBeGreaterThan(mean(0, 4) + 0.2);
    expect(Math.max(...started.values())).toBeLessThan(1.6);
  });

  it("follows him round a corner and back the way he came", () => {
    const play = new Play();
    play.go({ lasts: 3, yaw: NORTH, speed: RUN }, () => play.mind());
    play.go({ lasts: 3, yaw: EAST, speed: RUN }, () => play.mind());
    expect(Math.max(...play.walkers.map((one) => flat(one, play.milo)))).toBeLessThan(19);
    play.go({ lasts: 4, yaw: -EAST, speed: RUN }, () => {
      play.mind();
      expect(play.crowding().worst).toBeLessThan(0.5);
    });
    expect(Math.max(...play.walkers.map((one) => flat(one, play.milo)))).toBeLessThan(19);
    expect(play.walkers.filter((one) => play.from(one).ahead < 0).length).toBeGreaterThan(0.7 * play.walkers.length);
  });

  it.each(RATES)("keeps together while he runs round and round, and nobody runs in anybody else, at %i pictures a second", (fps) => {
    const play = new Play(fps);
    let next = 3;
    play.go({ lasts: 12, speed: RUN, turns: 1.2 }, (spent) => {
      play.mind();
      if (spent < next) return;
      next += 0.5;
      expect(Math.max(...play.walkers.map((one) => flat(one, play.milo)))).toBeLessThan(20);
      const { worst, mean } = play.crowding();
      expect(worst).toBeLessThan(0.5);
      expect(mean).toBeLessThan(0.06);
    });
  });

  it("walks when he walks", () => {
    const play = new Play();
    play.go({ lasts: 6, yaw: NORTH, speed: PLAYER.walkSpeed });
    expect(Math.max(...play.walkers.map((one) => flat(one, play.milo)))).toBeLessThan(17);
    const mean = play.walkers.reduce((sum, one) => sum + one.speed, 0) / play.walkers.length;
    expect(mean).toBeGreaterThan(PLAYER.walkSpeed - 0.6);
    expect(mean).toBeLessThan(PLAYER.walkSpeed + 0.6);
  });

  it("comes along even when he only creeps, and not only once he is far off", () => {
    const play = new Play();
    const [from, before] = [{ ...play.milo }, play.walkers.map(({ x, z }) => ({ x, z }))];
    let gone = 0;
    play.go({ lasts: 14, yaw: NORTH, speed: 0.8 }, () => {
      if (gone < 3 && flat(play.milo, from) >= 3) expect(play.walkers.filter((one, i) => flat(one, before[i]) > 0.5).length).toBeGreaterThan(107);
      gone = flat(play.milo, from);
    });
    expect(gone).toBeGreaterThan(9);
    expect(Math.max(...play.walkers.map((one) => flat(one, play.milo)))).toBeLessThan(17);
  });

  it("turns round as somebody on their feet does, and not like a top", () => {
    const play = new Play();
    let [fastest, yaws] = [0, play.walkers.map((one) => one.yaw)];
    const looks = () => {
      play.walkers.forEach((one, i) => (fastest = Math.max(fastest, Math.abs(angleDelta(yaws[i], one.yaw)) * 60)));
      yaws = play.walkers.map((one) => one.yaw);
    };
    play.go({ lasts: 3, yaw: NORTH, speed: RUN }, looks).go({ lasts: 2, yaw: 0, speed: RUN }, looks).go({ lasts: 3 }, looks);
    expect(fastest).toBeGreaterThan(5);
    expect(fastest).toBeLessThan(10);
  });

  it("makes a lane for him where he runs into them, before he is there", () => {
    const play = new Play();
    // Everybody is behind him; and then he turns round and runs right through them.
    play.go({ lasts: 4, yaw: NORTH, speed: RUN });
    let met = 0;
    play.go({ lasts: 2.5, yaw: 0, speed: RUN }, (spent) => {
      if (spent < 0.5) return;
      for (const one of play.walkers) {
        const { ahead, side } = play.from(one);
        if (ahead > 0 && ahead < 1 && Math.abs(side) < 2.5) met++;
        // The way is free as far as he gets in a tenth of a second and more.
        if (ahead > 0 && ahead < 0.9) expect(Math.abs(side) + ahead, one.who).toBeGreaterThan(PLAYER.radius + 0.12);
      }
    });
    expect(met, "he did run through them").toBeGreaterThan(200);
  });

  it("streams past the balloon on both sides and is one cluster again behind it", () => {
    const { balloon } = FIELD_WORLD;
    const play = new Play(60, { x: balloon.x + 3, z: balloon.z + 22 });
    let most = 0;
    play.go({ lasts: 8, yaw: NORTH, speed: RUN }, () => {
      play.mind();
      for (const one of play.walkers) most = Math.max(most, one.speed);
    });
    expect(Math.max(...play.walkers.map((one) => flat(one, play.milo)))).toBeLessThan(17);
    expect(most, "nobody is flung round it").toBeLessThan(14);
  });

  it("runs faster when it has been left far behind, but never like lightning", () => {
    const play = new Play(60, { x: 0, z: 0 });
    Object.assign(play.milo, { x: 0, z: -70 });
    let most = 0;
    play.go({ lasts: 9 }, () => {
      for (const one of play.walkers) most = Math.max(most, one.speed);
    });
    expect(most).toBeGreaterThan(8);
    expect(most).toBeLessThan(15);
    expect(Math.max(...play.walkers.map((one) => flat(one, play.milo)))).toBeLessThan(16);
  });

  it("stays on the grass when he goes down to the sea, waits there for him and looks at him", () => {
    const play = new Play(60, { x: 60, z: 0 });
    play.go({ lasts: 5.2, yaw: EAST, speed: RUN }, () => play.mind());
    play.go({ lasts: 4 }, () => play.mind());
    expect(Math.hypot(play.milo.x, play.milo.z)).toBeGreaterThan(FIELD.roam + 8);
    expect(Math.max(...play.walkers.map((one) => flat(one, play.milo)))).toBeLessThan(35);
    expect(Math.min(...play.walkers.map((one) => flat(one, play.milo)))).toBeLessThan(14);
    expect(play.crowding().worst).toBeLessThan(0.1);
    for (const one of play.walkers) expect(Math.abs(angleDelta(one.yaw, Math.atan2(play.milo.x - one.x, play.milo.z - one.z))), one.who).toBeLessThan(0.15);
  });

  it("goes with him along the shore", () => {
    const play = new Play(60, { x: 74, z: 0 });
    play.go({ lasts: 9, yaw: -0.15, speed: RUN, turns: -0.078 }, () => play.mind());
    expect(Math.hypot(play.milo.x, play.milo.z)).toBeGreaterThan(66);
    expect(play.crowding().mean).toBeLessThan(0.06);
    expect(Math.max(...play.walkers.map((one) => flat(one, play.milo)))).toBeLessThan(24);
  });
});

describe("the crowd when Milo stands", () => {
  it.each(RATES)("closes in round him, looks at him and stands still, at %i pictures a second", (fps) => {
    const play = new Play(fps);
    play.go({ lasts: 4, yaw: NORTH, speed: RUN }).go({ lasts: 4.5 });
    const all = play.walkers;
    expect(Math.max(...all.map((one) => flat(one, play.milo)))).toBeLessThan(14);
    for (let way = 0; way < 8; way++) {
      const at = (way / 8) * Math.PI * 2;
      const there = all.filter((one) => Math.abs(angleDelta(Math.atan2(one.x - play.milo.x, one.z - play.milo.z), at)) < Math.PI / 8);
      expect(there.length, `towards ${way}`).toBeGreaterThan(12);
    }
    for (const one of all) expect(Math.abs(angleDelta(one.yaw, Math.atan2(play.milo.x - one.x, play.milo.z - one.z))), one.who).toBeLessThan(0.12);
    expect(play.crowding().worst).toBeLessThan(0.06);
    const before = all.map(({ x, z }) => ({ x, z }));
    play.go({ lasts: 1 }, () => play.mind());
    all.forEach((one, i) => expect(flat(one, before[i]), one.who).toBeLessThan(0.05));
  });

  it("leaves him a clearing", () => {
    const play = new Play();
    play.go({ lasts: 4, yaw: NORTH, speed: RUN }).go({ lasts: 4.5 });
    for (const one of play.walkers) expect(flat(one, play.milo) - RADIUS.get(one.who)!, one.who).toBeGreaterThan(0.9);
    // Nobody stands on the ring of light he is found by.
    for (const one of play.walkers) expect(flat(one, play.milo) - RADIUS.get(one.who)!, one.who).toBeGreaterThan(MILOS_LIGHT - 0.03);
  });

  it("leaves him one by the sea as well, where all of them have to find room on the grass", () => {
    for (let way = 0; way < 8; way++) {
      const play = new Play(60, { x: 74 * Math.sin((way * Math.PI) / 4), z: 74 * Math.cos((way * Math.PI) / 4) });
      play.go({ lasts: 5 });
      for (const one of play.walkers) expect(flat(one, play.milo) - RADIUS.get(one.who)!, `${one.who} ${way}`).toBeGreaterThan(0.9);
    }
  });

  it("is not stirred up by a small step", () => {
    const play = new Play();
    play.go({ lasts: 3 });
    const before = play.walkers.map(({ x, z }) => ({ x, z }));
    play.go({ lasts: 0.25, yaw: NORTH, speed: 3.6 }).go({ lasts: 1.5 });
    play.walkers.forEach((one, i) => expect(flat(one, before[i]), one.who).toBeLessThan(0.5));
    expect(play.walkers.filter((one, i) => flat(one, before[i]) > 0.05).length).toBeLessThan(12);
  });

  it("does not run off when he only turns round on the spot", () => {
    const play = new Play();
    play.go({ lasts: 3 });
    const before = play.walkers.map(({ x, z }) => ({ x, z }));
    play.go({ lasts: 3, turns: 2 });
    play.walkers.forEach((one, i) => expect(flat(one, before[i])).toBeLessThan(0.05));
  });

  it("finds room beside the balloon, too", () => {
    const { balloon } = FIELD_WORLD;
    const play = new Play(60, { x: balloon.x + 3.4, z: balloon.z + 3 });
    play.go({ lasts: 6 }, () => play.mind());
    const before = play.walkers.map(({ x, z }) => ({ x, z }));
    play.go({ lasts: 1 });
    play.walkers.forEach((one, i) => expect(flat(one, before[i]), one.who).toBeLessThan(0.08));
    expect(play.crowding().worst).toBeLessThan(0.25);
  });

  it("knows who is nearest to him", () => {
    const play = new Play();
    play.go({ lasts: 3 });
    const nearest = play.walkers.reduce((best, one) => (flat(one, play.milo) < flat(best, play.milo) ? one : best));
    expect(play.crowd.nearest(play.milo, null)).toBe(nearest.who);
    // Whoever has just said their name keeps the word, unless somebody is clearly nearer.
    const second = play.walkers.filter((one) => one !== nearest).reduce((best, one) => (flat(one, play.milo) < flat(best, play.milo) ? one : best));
    expect(play.crowd.nearest(play.milo, second.who)).toBe(second.who);
    expect(play.crowd.nearest({ x: play.milo.x + 60, z: play.milo.z }, null)).toBeNull();
  });
});

describe("coming to the field", () => {
  const nobody = Object.fromEntries(WORLD_IDS.map((world) => [world, null])) as Record<WorldId, null>;

  it("is not on it before it has come", () => {
    const crowd = new FieldCrowd();
    crowd.go({ ...quiet, came: nobody }, { x: 0, y: 0, z: 0, yaw: NORTH }, 1 / 60);
    expect(crowd.figures).toHaveLength(218);
    expect(crowd.figures.every((one) => !one.here)).toBe(true);
    expect(crowd.nearest({ x: 0, z: 0 }, null)).toBeNull();
  });

  it("is done by one family after another, from all sides, running up to Milo", () => {
    const crowd = new FieldCrowd();
    const milo = { x: 0, y: 0, z: 0, yaw: NORTH };
    const came: Record<WorldId, number | null> = { ...nobody };
    let now = 0;
    const seen = new Map<string, { x: number; z: number }>();
    for (let i = 0; i < 60 * 14; i++) {
      now += 1 / 60;
      const next = WORLD_IDS[Math.floor(now / 0.3)];
      if (next && came[next] === null) came[next] = now;
      crowd.go({ ...quiet, now, came: { ...came } }, milo, 1 / 60);
      for (const one of crowd.figures) if (one.here && !seen.has(one.who)) seen.set(one.who, { x: one.x, z: one.z });
    }
    expect(seen.size).toBe(218);
    const starts = [...seen.values()];
    for (const start of starts) expect(Math.hypot(start.x, start.z)).toBeGreaterThan(48);
    for (let way = 0; way < 8; way++) {
      const at = (way / 8) * Math.PI * 2;
      expect(starts.filter((one) => Math.abs(angleDelta(Math.atan2(one.x, one.z), at)) < Math.PI / 8).length, `from ${way}`).toBeGreaterThan(5);
    }
    // A family is together as it comes.
    for (const world of WORLD_IDS) {
      const family = [...WALKERS, ...FLIERS].filter((body) => body.who.world === world).map((body) => seen.get(body.who.id)!);
      for (const one of family) expect(flat(one, family[0]), world).toBeLessThan(9);
    }
    expect(Math.max(...crowd.figures.map((one) => flat(one, milo)))).toBeLessThan(14);
  });

  it("begins straight ahead of him, where the camera looks as he comes: the first families from there, the others from further and further round", () => {
    const crowd = new FieldCrowd();
    crowd.go({ ...quiet, came: everybodyCame }, { x: 0, y: 0, z: 0, yaw: FIELD_START.yaw }, 1 / 60);
    const off = WORLD_IDS.map((world) => {
      const { x, z } = crowd.figures.find((one) => one.world === world)!;
      return angleDelta(FIELD_START.yaw, Math.atan2(x, z));
    });
    for (const way of off.slice(0, 3)) expect(Math.abs(way)).toBeLessThan(0.42);
    for (const way of off.slice(0, 8)) expect(Math.abs(way)).toBeLessThan(1.5);
    // From the right and from the left in turn.
    off.slice(2).forEach((way, i) => expect(Math.sign(way)).toBe(-Math.sign(off[i + 1])));
    off.slice(1).forEach((way, i) => expect(Math.abs(way)).toBeGreaterThan(Math.abs(off[i]) - 0.001));
  });

  it("begins far off wherever he is: whoever would come up right beside him comes from the other side", () => {
    for (let way = 0; way < 8; way++) {
      const crowd = new FieldCrowd();
      const milo = { x: 62 * Math.sin((way * Math.PI) / 4), y: 0, z: 62 * Math.cos((way * Math.PI) / 4), yaw: NORTH };
      crowd.go({ ...quiet, came: everybodyCame }, milo, 1 / 60);
      for (const one of crowd.figures) expect(flat(one, milo), `${one.who} ${way}`).toBeGreaterThan(38);
    }
  });

  /** Milo on the field while they come, one family every 0.3 s, all but those who never do. */
  function arrives(seconds: number, way: (now: number) => { yaw: number; speed: number }, never: readonly WorldId[] = []): { crowd: FieldCrowd; milo: { x: number; y: number; z: number; yaw: number }; walkers: Follower[] } {
    const crowd = new FieldCrowd();
    const milo = { x: 0, y: 0, z: 0, yaw: NORTH };
    const came: Record<WorldId, number | null> = { ...nobody };
    for (let i = 1; i <= 60 * seconds; i++) {
      const now = i / 60;
      const next = WORLD_IDS[Math.floor(now / 0.3)];
      if (next && !never.includes(next)) came[next] ??= now;
      const { yaw, speed } = way(now);
      milo.yaw = yaw;
      milo.x += (Math.sin(yaw) * speed) / 60;
      milo.z += (Math.cos(yaw) * speed) / 60;
      crowd.go({ ...quiet, now, came: { ...came } }, milo, 1 / 60);
    }
    return { crowd, milo, walkers: crowd.figures.filter((one) => one.here && !FLIES.has(one.who)) };
  }

  it("leaves one path of flowers for every family: the first of them sows it, and all the others only once they are with him", () => {
    const play = new Play();
    const crowd = new FieldCrowd();
    let [most, now] = [0, 0];
    for (let i = 0; i < 18 * 60; i++) {
      now += 1 / 60;
      const came = Object.fromEntries(WORLD_IDS.map((world, k) => [world, now > 1 + 0.42 * k ? 1 + 0.42 * k : null])) as Record<WorldId, number | null>;
      crowd.go({ ...quiet, now, came }, play.milo, 1 / 60);
      const far = crowd.figures.filter((one) => one.sows && one.here && Math.hypot(one.x - play.milo.x, one.z - play.milo.z) > 20);
      expect(new Set(far.map(({ world }) => world)).size).toBe(far.length);
      most = Math.max(most, far.length);
      // Nobody sows who is not there.
      expect(crowd.figures.some((one) => one.sows && !one.here)).toBe(false);
    }
    expect(most).toBeGreaterThan(5);
    expect(crowd.figures.every((one) => one.sows)).toBe(true);
    // And from then on wherever they are.
    play.go({ lasts: 4, yaw: NORTH, speed: RUN });
    expect(play.crowd.figures.every((one) => one.sows)).toBe(true);
  });

  it("ends in a place of their own for everybody, though he has never stirred", () => {
    const { milo, walkers } = arrives(16, () => ({ yaw: NORTH, speed: 0 }));
    expect(walkers).toHaveLength(214);
    expect(crowding(walkers).worst).toBeLessThan(0.06);
    for (const one of walkers) {
      expect(flat(one, milo) - RADIUS.get(one.who)!, one.who).toBeGreaterThan(0.9);
      expect(one.speed, one.who).toBeLessThan(0.1);
    }
    // Those from one side stand on that side.
    const forest = walkers.filter((one) => one.world === "forest");
    const start = new FieldCrowd();
    start.go({ ...quiet, now: 1, came: { ...nobody, forest: 1 } }, { x: 0, y: 0, z: 0, yaw: NORTH }, 1 / 60);
    const from = start.figures.find((one) => one.world === "forest")!;
    const near = forest.filter((one) => Math.abs(angleDelta(Math.atan2(one.x, one.z), Math.atan2(from.x, from.z))) < 1);
    expect(near.length).toBeGreaterThan(forest.length * 0.7);
  });

  it("ends well, too, when he runs to meet them and stops before all of them have come", () => {
    const { milo, walkers } = arrives(18, (now) => ({ yaw: EAST, speed: now > 1 && now < 4 ? RUN : 0 }));
    expect(walkers).toHaveLength(214);
    expect(crowding(walkers).worst).toBeLessThan(0.06);
    for (const one of walkers) expect(flat(one, milo) - RADIUS.get(one.who)!, one.who).toBeGreaterThan(0.9);
  });

  it("can be waited for: whoever is there already follows him without the others", () => {
    const { crowd, milo, walkers } = arrives(16, () => ({ yaw: NORTH, speed: 0 }), WORLD_IDS.slice(2));
    const here = crowd.figures.filter((one) => one.here);
    expect(here.length).toBeGreaterThan(8);
    expect(here.length).toBeLessThan(30);
    for (const one of here) expect(flat(one, milo)).toBeLessThan(14);
    expect(crowding(walkers).worst).toBeLessThan(0.06);
  });
});

describe("what everybody does together", () => {
  it("hops when he hops, in a wave from him outwards", () => {
    const play = new Play();
    play.go({ lasts: 3 });
    const start = play.now;
    play.tell({ hops: [{ x: play.milo.x, z: play.milo.z, at: start }] });
    const first = new Map<string, number>();
    play.go({ lasts: 4 }, (spent) => {
      for (const one of play.crowd.figures) if (one.hop > 0.05 && !first.has(one.who)) first.set(one.who, spent);
    });
    expect(first.size).toBe(218);
    const [near, far] = [play.walkers.filter((one) => flat(one, play.milo) < 4), play.walkers.filter((one) => flat(one, play.milo) > 9)];
    const mean = (all: Follower[]) => all.reduce((sum, one) => sum + first.get(one.who)!, 0) / all.length;
    expect(mean(far)).toBeGreaterThan(mean(near) + 0.4);
    expect(play.crowd.figures.every((one) => one.hop < 0.001)).toBe(true);
  });

  it("cheers: arms up and three hops for everybody, wherever they are", () => {
    const play = new Play();
    play.go({ lasts: 3 });
    play.tell({ cheered: play.now });
    const hops = new Map<string, number>();
    const up = new Map<string, number>();
    const was = new Map<string, number>();
    play.go({ lasts: 3.2 }, () => {
      for (const one of play.crowd.figures) {
        if (one.hop > 0.05 && (was.get(one.who) ?? 0) <= 0.05) hops.set(one.who, (hops.get(one.who) ?? 0) + 1);
        was.set(one.who, one.hop);
        up.set(one.who, Math.max(up.get(one.who) ?? 0, one.lift));
      }
    });
    for (const one of play.crowd.figures) {
      expect(hops.get(one.who), one.who).toBe(3);
      expect(up.get(one.who), one.who).toBeGreaterThan(0.95);
      expect(one.lift, one.who).toBeLessThan(0.02);
    }
  });

  it("goes two by two behind him on the way he went, once he calls for a line", () => {
    const play = new Play();
    play.go({ lasts: 2 });
    play.tell({ call: { kind: "line", at: play.now, yaw: NORTH } });
    const way: { x: number; z: number }[] = [];
    play.go({ lasts: 8, yaw: NORTH, speed: RUN }, () => way.push({ x: play.milo.x, z: play.milo.z }));
    play.go({ lasts: 7, yaw: EAST, speed: RUN }, () => {
      way.push({ x: play.milo.x, z: play.milo.z });
      play.mind();
    });
    play.go({ lasts: 9, yaw: 0, speed: RUN }, () => way.push({ x: play.milo.x, z: play.milo.z }));
    // He has gone about 150 metres: everybody is on his way, nobody beside it.
    for (const one of play.walkers) expect(Math.min(...way.map((spot) => flat(spot, one))), one.who).toBeLessThan(1.3);
    const sorted = [...play.walkers].map((one) => ({ one, at: way.reduce((best, spot, i) => (flat(spot, one) < flat(way[best], one) ? i : best), 0) })).sort((a, b) => b.at - a.at);
    // The line is long, and has no more than two side by side.
    expect(flat(sorted[0].one, play.milo)).toBeLessThan(4);
    const [first, last] = [sorted[0].at, sorted.at(-1)!.at];
    expect((first - last) * (RUN / 60)).toBeGreaterThan(90);
    for (let i = 0; i + 3 < sorted.length; i++) expect(flat(sorted[i].one, sorted[i + 3].one), sorted[i].one.who).toBeGreaterThan(0.5);
  });

  it("waits for its turn in a line where he called for it, and unwinds from there", () => {
    const play = new Play();
    play.go({ lasts: 3 });
    const start = { x: play.milo.x, z: play.milo.z };
    play.tell({ call: { kind: "line", at: play.now, yaw: NORTH } });
    play.go({ lasts: 6, yaw: NORTH, speed: RUN });
    const waiting = play.walkers.filter((one) => flat(one, start) < 14 && one.speed < 0.3);
    expect(waiting.length).toBeGreaterThan(60);
    expect(play.walkers.filter((one) => flat(one, play.milo) < 25).length).toBeGreaterThan(20);
  });

  it("does not go back along the way he came for a line: it begins where he calls for it", () => {
    const play = new Play();
    play.go({ lasts: 6, yaw: NORTH, speed: RUN }).go({ lasts: 4 });
    const before = play.walkers.map(({ x, z }) => ({ x, z }));
    play.tell({ call: { kind: "line", at: play.now, yaw: NORTH } });
    play.go({ lasts: 3 });
    play.walkers.forEach((one, i) => expect(flat(one, before[i]), one.who).toBeLessThan(1.5));
  });

  it.each(["heart", "star", "smile"] as ShapeName[])("makes a whole %s on the grass when he calls for it by the sea", (shape) => {
    const wanted = shapePlaces(shape);
    /** The middle of so many spots. */
    const middle = (spots: readonly { x: number; z: number }[]) => ({ x: spots.reduce((sum, { x }) => sum + x, 0) / spots.length, z: spots.reduce((sum, { z }) => sum + z, 0) / spots.length });
    for (const way of [0.6, 2.2, 3.9, 5.4]) {
      const play = new Play(60, { x: 76 * Math.sin(way), z: 76 * Math.cos(way) });
      play.go({ lasts: 3 });
      play.tell({ call: { kind: "shape", shape, at: play.now, yaw: NORTH } });
      play.go({ lasts: 6 }, () => play.mind());
      const [is, was] = [middle(play.walkers), middle(wanted)];
      const missed = wanted.map((spot) => Math.min(...play.walkers.map((one) => flat(one, { x: is.x + spot.x - was.x, z: is.z + spot.z - was.z }))));
      expect(missed.filter((far) => far > 0.5).length, `${way}`).toBeLessThan(10);
      expect(play.crowding().worst, `${way}`).toBeLessThan(0.3);
    }
  });

  it.each(["heart", "star", "smile", "dance"] as ShapeName[])("has the middle of a %s where he is, or by the sea as near to him as all of it has room on the grass, whichever way it is turned", (shape) => {
    expect(middleOf(shape, { x: 5, z: -7 })).toEqual({ x: 5, z: -7 });
    const { x, z } = middleOf(shape, { x: 57, z: -76 });
    let out = 0;
    for (let yaw = 0; yaw < 6.29; yaw += 0.02) {
      const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
      shapePlaces(shape).forEach((place, i) => {
        out = Math.max(out, Math.hypot(x - place.x * cos - place.z * sin, z + place.x * sin - place.z * cos) + WALKERS[i].radius);
      });
    }
    expect(out).toBeLessThanOrEqual(FIELD.roam + 1e-6);
    expect(out).toBeGreaterThan(FIELD.roam - 0.05);
    expect(x / z).toBeCloseTo(57 / -76, 6);
  });

  it("makes a shape where he has been told that its middle is", () => {
    const play = new Play(60, { x: 20, z: 10 });
    play.go({ lasts: 3 });
    play.tell({ call: { kind: "shape", shape: "star", middle: { x: 14, z: 6 }, at: play.now, yaw: NORTH } });
    play.go({ lasts: 5 }, () => play.mind());
    const missed = shapePlaces("star").map(({ x, z }) => Math.min(...play.walkers.map((one) => flat(one, { x: 14 + x, z: 6 + z }))));
    expect(missed.filter((off) => off > 0.4).length).toBeLessThan(12);
  });

  it.each(["heart", "star", "smile"] as ShapeName[])("makes a %s round him, with its top away from the camera, faces to the camera", (shape) => {
    const play = new Play(60, { x: 20, z: 10 });
    play.go({ lasts: 3, yaw: EAST });
    // The camera looks east: so east is the top of the picture.
    play.tell({ call: { kind: "shape", shape, at: play.now, yaw: EAST } });
    play.go({ lasts: 3.5 }, () => play.mind());
    const wanted = shapePlaces(shape).map(({ x, z }) => ({ x: play.milo.x - z, z: play.milo.z + x }));
    const missed = wanted.map((spot) => Math.min(...play.walkers.map((one) => flat(one, spot))));
    expect(missed.filter((far) => far > 0.3).length).toBeLessThan(10);
    expect(Math.max(...missed)).toBeLessThan(0.65);
    for (const one of play.walkers) expect(Math.abs(angleDelta(one.yaw, -EAST)), one.who).toBeLessThan(0.2);
    const before = play.walkers.map(({ x, z }) => ({ x, z }));
    play.go({ lasts: 1 });
    play.walkers.forEach((one, i) => expect(flat(one, before[i])).toBeLessThan(0.08));
  });

  it("dances round him in rings, one to the left and the next to the right", () => {
    const play = new Play();
    play.go({ lasts: 3 });
    play.tell({ call: { kind: "shape", shape: "dance", at: play.now, yaw: NORTH } });
    play.go({ lasts: 4 });
    const way = (one: Follower) => Math.atan2(one.x - play.milo.x, one.z - play.milo.z);
    const before = new Map(play.walkers.map((one) => [one.who, way(one)]));
    play.go({ lasts: 1 }, () => play.mind());
    const rings = new Map<number, number[]>();
    const order = shapePlaces("dance");
    play.walkers.forEach((one) => {
      const ring = Math.round(flat(one, play.milo) * 2) / 2;
      rings.set(ring, [...(rings.get(ring) ?? []), angleDelta(before.get(one.who)!, way(one))]);
    });
    const turned = play.walkers.map((one) => angleDelta(before.get(one.who)!, way(one)) * flat(one, play.milo));
    expect(turned.filter((one) => one > 0.4).length).toBeGreaterThan(50);
    expect(turned.filter((one) => one < -0.4).length).toBeGreaterThan(50);
    expect(order.length).toBe(play.walkers.length);
  });

  it("comes in close for a hug, closer than it stands round him, and lets go again", () => {
    const play = new Play();
    play.go({ lasts: 4 });
    const mean = () => play.walkers.reduce((sum, one) => sum + flat(one, play.milo), 0) / play.walkers.length;
    const nearest = () => Math.min(...play.walkers.map((one) => flat(one, play.milo) - RADIUS.get(one.who)!));
    const [usual, clearing] = [mean(), nearest()];
    play.tell({ call: { kind: "hug", at: play.now, yaw: NORTH } });
    let least = Infinity;
    let most = 0;
    let arms = 0;
    play.go({ lasts: 3 }, () => {
      play.mind();
      least = Math.min(least, mean());
      most = Math.max(most, mean());
      arms = Math.max(arms, Math.min(...play.walkers.map((one) => one.lift)));
    });
    expect(most).toBeGreaterThan(usual + 0.25);
    expect(least).toBeLessThan(usual - 0.6);
    expect(nearest()).toBeLessThan(clearing - 0.4);
    // He is still to be seen in the middle of them.
    expect(nearest()).toBeGreaterThan(PLAYER.radius + 0.4);
    expect(arms, "everybody has their arms out").toBeGreaterThan(0.5);
    play.tell({ call: null });
    play.go({ lasts: 3 });
    expect(Math.abs(mean() - usual)).toBeLessThan(0.3);
    expect(play.walkers.every((one) => one.lift < 0.02)).toBe(true);
  });

  it.each([78, 85, 90, 95])("comes as close to him for a hug as the grass reaches when he is by the sea, %i m from the middle of the field", (out) => {
    for (const way of [0.6, 3.9]) {
      const play = new Play(60, { x: out * Math.sin(way), z: out * Math.cos(way) });
      play.go({ lasts: 4 });
      const far = () => play.walkers.map((one) => flat(one, play.milo) - RADIUS.get(one.who)!);
      const mean = (all: readonly number[]) => all.reduce((sum, one) => sum + one, 0) / all.length;
      const before = far();
      play.tell({ call: { kind: "hug", at: play.now, yaw: NORTH } });
      play.go({ lasts: 2.6 }, () => play.mind());
      const hugs = far();
      expect(Math.min(...hugs), `${way}`).toBeLessThan(Math.min(...before) + 0.1);
      expect(mean(hugs), `${way}`).toBeLessThan(mean(before) - 1);
      // Those who can come no nearer do not go on pushing.
      const still = play.walkers.map(({ x, z }) => ({ x, z }));
      play.go({ lasts: 0.5 });
      const moved = play.walkers.map((one, i) => flat(one, still[i])).sort((a, b) => a - b);
      expect(moved[Math.floor(moved.length * 0.9)], `${way}`).toBeLessThan(0.15);
    }
  });

  it("comes in close to him for a hug, and not to where they were gathered before he took a step", () => {
    const play = new Play();
    play.go({ lasts: 3 }).go({ lasts: 1.6, yaw: NORTH, speed: 1 }).go({ lasts: 0.5 });
    const off = () => Math.hypot(...(["x", "z"] as const).map((axis) => play.walkers.reduce((sum, one) => sum + one[axis], 0) / play.walkers.length - play.milo[axis]));
    expect(off(), "they have not gone with him").toBeGreaterThan(1);
    play.tell({ call: { kind: "hug", at: play.now, yaw: NORTH } });
    play.go({ lasts: 2.8 });
    expect(off()).toBeLessThan(0.5);
  });

  it("dozes off one by one, while the dragonflies watch over them, and wakes up from him outwards", () => {
    const play = new Play();
    play.go({ lasts: 3 });
    expect(play.crowd.figures.every((one) => one.asleep === 0)).toBe(true);
    play.tell({ dozes: play.now });
    play.go({ lasts: 1.5 });
    const some = play.crowd.figures.filter((one) => one.asleep > 0.5).length;
    expect(some).toBeGreaterThan(20);
    expect(some).toBeLessThan(190);
    play.go({ lasts: 5 });
    expect(play.walkers.every((one) => one.asleep === 1)).toBe(true);
    expect(play.crowd.figures.filter((one) => FLIES.has(one.who)).map((one) => one.asleep)).toEqual([0, 0, 0, 0]);
    play.tell({ dozes: null, woke: play.now });
    play.go({ lasts: 0.62 });
    const [near, far] = [play.walkers.filter((one) => flat(one, play.milo) < 3), play.walkers.filter((one) => flat(one, play.milo) > 9)];
    expect(near.length).toBeGreaterThan(5);
    expect(far.length).toBeGreaterThan(20);
    for (const one of near) expect(one.asleep, one.who).toBeLessThan(0.3);
    for (const one of far) expect(one.asleep, one.who).toBeGreaterThan(0.3);
    play.go({ lasts: 1 });
    expect(play.crowd.figures.every((one) => one.asleep === 0)).toBe(true);
  });

  it("answers a tap: that one hops, and only that one", () => {
    const play = new Play();
    play.go({ lasts: 3 });
    const { who } = play.walkers[40];
    play.tell({ tapped: { who, at: play.now } });
    let most = 0;
    play.go({ lasts: 1.2 }, () => {
      most = Math.max(most, play.crowd.at(who).hop);
      for (const one of play.crowd.figures) if (one.who !== who) expect(one.hop).toBe(0);
    });
    expect(most).toBeGreaterThan(0.3);
    expect(play.crowd.at(who).hop).toBe(0);
  });

  it("bounces as it runs, each in their own step and as high as they like, and stands on its feet when it stands", () => {
    const play = new Play();
    play.go({ lasts: 3 });
    expect(play.walkers.every((one) => one.bounce === 0)).toBe(true);
    const highs = new Map<string, number>();
    play.go({ lasts: 3, yaw: NORTH, speed: RUN }, (spent) => {
      if (spent > 1.6) for (const one of play.walkers) highs.set(one.who, Math.max(highs.get(one.who) ?? 0, one.bounce));
    });
    for (const [who, high] of highs) {
      expect(high, who).toBeGreaterThan(0.04);
      expect(high, who).toBeLessThan(0.4);
    }
    expect(Math.max(...highs.values())).toBeGreaterThan(1.5 * Math.min(...highs.values()));
    const now = new Set(play.walkers.map((one) => Math.round(one.bounce * 100)));
    expect(now.size).toBeGreaterThan(6);
    play.go({ lasts: 4.5 });
    expect(play.walkers.every((one) => one.bounce < 0.005)).toBe(true);
  });
});

describe("everybody's feet", () => {
  it("are still while they stand, and all of them run as fast as he does", () => {
    const play = new Play();
    play.go({ lasts: 3 });
    expect(play.crowd.feet).toEqual({ many: 0, pace: 0 });
    play.go({ lasts: 4, yaw: NORTH, speed: RUN });
    const { many, pace } = play.crowd.feet;
    expect(many).toBeGreaterThan(0.97);
    expect(many).toBeLessThanOrEqual(1);
    expect(Math.abs(pace - RUN)).toBeLessThan(0.7);
    play.go({ lasts: 6 });
    expect(play.crowd.feet).toEqual({ many: 0, pace: 0 });
  });

  it("set out one after another, and there are more and more of them", () => {
    const play = new Play();
    play.go({ lasts: 3 });
    const many: number[] = [];
    play.go({ lasts: 2, yaw: NORTH, speed: RUN }, () => {
      many.push(play.crowd.feet.many);
      // As fast as those who run, however slowly the others set out.
      expect(play.crowd.feet.pace).toBeLessThanOrEqual(Math.max(...play.walkers.map((one) => one.speed)));
    });
    const [soon, later] = [many[Math.round(0.35 * 60)], many[Math.round(0.8 * 60)]];
    expect(soon).toBeGreaterThan(0.02);
    expect(soon).toBeLessThan(0.7);
    expect(later).toBeGreaterThan(soon + 0.15);
    // It swells, and does not stutter.
    many.slice(1).forEach((share, i) => expect(Math.abs(share - many[i])).toBeLessThan(0.08));
  });

  it("go slower when he walks", () => {
    const play = new Play();
    play.go({ lasts: 6, yaw: NORTH, speed: PLAYER.walkSpeed });
    expect(play.crowd.feet.many).toBeGreaterThan(0.9);
    expect(Math.abs(play.crowd.feet.pace - PLAYER.walkSpeed)).toBeLessThan(0.7);
  });

  it("are those of whoever has come, and never a dragonfly's, who has none to run on", () => {
    const play = new Play();
    const [few, none] = [new FieldCrowd(), new FieldCrowd()];
    const only = (...worlds: WorldId[]) => Object.fromEntries(WORLD_IDS.map((world) => [world, worlds.includes(world) ? 0 : null])) as Record<WorldId, number | null>;
    const forest = WALKERS.filter((body) => body.who.world === "forest").length;
    for (let i = 1; i <= 90; i++) {
      const now = i / 60;
      few.go({ ...quiet, now, came: only("forest") }, play.milo, 1 / 60);
      none.go({ ...quiet, now, came: only() }, play.milo, 1 / 60);
    }
    // All of the first family are on their way to him.
    expect(few.feet.many).toBeCloseTo(forest / WALKERS.length, 2);
    expect(few.feet.pace).toBeGreaterThan(4);
    expect(none.feet).toEqual({ many: 0, pace: 0 });
  });
});

describe("the dragonflies", () => {
  it("fly along over everybody's heads and near Milo, and not right over him", () => {
    const play = new Play();
    const tallest = Math.max(...WALKERS.map((body) => body.tall));
    const check = () => {
      for (const { who } of FLIERS) {
        const one = play.crowd.at(who.id);
        expect(one.y - fieldHeight(one.x, one.z)).toBeGreaterThan(tallest * 0.85);
        expect(one.y - fieldHeight(one.x, one.z)).toBeLessThan(6.5);
        expect(flat(one, play.milo)).toBeLessThan(13);
        expect(flat(one, play.milo)).toBeGreaterThan(1.8);
      }
    };
    play.go({ lasts: 4 });
    check();
    play.go({ lasts: 4, yaw: EAST, speed: RUN });
    check();
    play.go({ lasts: 3, yaw: 0, speed: RUN });
    check();
    const spots = FLIERS.map(({ who }) => play.crowd.at(who.id));
    spots.forEach((a, i) => {
      for (const b of spots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeGreaterThan(3.4);
    });
  });
});

describe("the dragonflies and the camera", () => {
  /** How near the nearest of them comes to the line from the camera to Milo's middle, while it is between the two. */
  const nearest = (stick: number, pitch: number, turns = 0): number => {
    const milo = { x: 0, y: 0, z: 0, yaw: NORTH };
    const crowd = everybodyRound(milo);
    let [yaw, behind, least] = [NORTH, NORTH, Infinity];
    for (let i = 1; i <= 60 * 9; i++) {
      // He goes the way the stick is held, as it is seen in the picture, and the camera comes round behind him by and by.
      milo.yaw += angleDelta(milo.yaw, yaw - stick) * (1 - Math.exp(-12 / 60));
      const [x, z] = [milo.x + (Math.sin(milo.yaw) * RUN) / 60, milo.z + (Math.cos(milo.yaw) * RUN) / 60];
      if (Math.hypot(x, z) < 70) Object.assign(milo, { x, z, y: fieldHeight(x, z) });
      behind += (turns !== 0 ? turns : Math.sin(angleDelta(behind, milo.yaw)) * CAMERA.autoTurnSpeed) / 60;
      yaw = dampAngle(yaw, behind, CAMERA.rotateLambda, 1 / 60);
      crowd.go({ ...quiet, now: 100 + i / 60, view: { yaw } }, milo, 1 / 60);
      if (i < 60) continue;
      const to = { x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) };
      for (const { who } of FLIERS) {
        const one = crowd.at(who.id);
        const [dx, dy, dz] = [one.x - milo.x, one.y - milo.y - 0.75, one.z - milo.z];
        const along = dx * to.x + dy * to.y + dz * to.z;
        if (along > 0) least = Math.min(least, Math.hypot(dx - along * to.x, dy - along * to.y, dz - along * to.z));
      }
    }
    return least;
  };

  it.each([["low", 0.25], ["as it is at first", 0.64], ["high", 1.1]] as const)("never come between it and Milo, whichever way he runs (%s)", (_, pitch) => {
    for (let k = 0; k < 16; k++) expect(nearest((k / 16) * TAU, pitch), `${Math.round((k / 16) * 360)}°`).toBeGreaterThan(2.2);
  });

  it("nor while it is turned by the keys", () => {
    for (const turns of [CAMERA.keyRotateSpeed, -CAMERA.keyRotateSpeed]) for (const stick of [0, 2.4, Math.PI]) expect(nearest(stick, 0.64, turns), `${turns}, ${stick}`).toBeGreaterThan(2.2);
  });
});

describe("being fetched away and coming back", () => {
  it("does not lose anybody when two pictures come at the same moment, as they do where a browser's clock ticks only now and then", () => {
    /** Running, standing and running again, with so many pictures at the same moment every so often. */
    const runs = (again: number): FieldCrowd => {
      const milo = { x: 0, y: 0, z: 0, yaw: NORTH };
      const crowd = everybodyRound(milo);
      for (let i = 1; i <= 240; i++) {
        const now = 100 + i / 60;
        if (i < 100 || i > 160) milo.z -= RUN / 60;
        for (let k = 0; k <= (i % 5 === 0 ? again : 0); k++) crowd.go({ ...quiet, now }, milo, k === 0 ? 1 / 60 : 0);
      }
      return crowd;
    };
    const [smooth, stutters] = [runs(0), runs(3)];
    for (const [i, one] of stutters.figures.entries()) expect(one, one.who).toEqual(smooth.figures[i]);
    // Nor when it is so from the first one on.
    const fresh = new FieldCrowd();
    for (const dt of [0, 0, 1 / 60]) fresh.go({ ...quiet, now: 100 }, { x: 0, y: 0, z: 0, yaw: NORTH }, dt);
    expect(fresh.figures.filter((one) => !Number.isFinite(one.x + one.y + one.z + one.yaw + one.speed + one.bounce))).toHaveLength(0);
  });

  it("does not fling anybody about when Milo is suddenly somewhere else", () => {
    const play = new Play();
    play.go({ lasts: 3 });
    Object.assign(play.milo, { x: 40, z: -30 });
    let [most, darts] = [0, 0];
    play.go({ lasts: 8 }, () => {
      for (const one of play.crowd.figures) {
        // A dragonfly darts when she is with him already, and only then.
        if (FLIES.has(one.who) && flat(one, play.milo) < 13) darts = Math.max(darts, one.speed);
        else most = Math.max(most, one.speed);
      }
    });
    expect(most).toBeLessThan(15);
    expect(darts).toBeLessThan(19);
    expect(Math.max(...play.walkers.map((one) => flat(one, play.milo)))).toBeLessThan(14);
  });
});

/** Everybody in Friendship Field, one picture after the other: running, hopping, cheering and asleep. */
import { describe, expect, it } from "vitest";
import { FieldCrowd, type Told } from "@/game/chapter/fieldCrowd";
import { FIELD_WORLD } from "@/game/chapter/fieldPlaces";
import { FLIERS } from "@/game/chapter/formations";
import { WORLD_IDS, type WorldId } from "@/game/world/types";
import { chapterView, clearView } from "./chapterView";
import { FieldShown } from "./fieldShown";

const FPS = 30;
const CAME = Object.fromEntries(WORLD_IDS.map((world) => [world, -100])) as Record<WorldId, number>;
const QUIET: Told = { now: 0, came: CAME, call: null, cheered: -Infinity, hops: [], tapped: null, dozes: null, woke: -Infinity, view: { yaw: Math.PI } };
const FLIES = new Set(FLIERS.map((body) => body.who.id));

interface Going {
  /** How fast Milo runs, and what they are told. */
  speed?: number;
  told?: Partial<Told>;
  calm?: boolean;
}

/** Everybody is round Milo; then he goes on for so many seconds, and every picture of it can be looked at. */
function field(seconds: number, look: (now: number) => void, { speed = 0, told = {}, calm = false }: Going = {}): FieldCrowd {
  const crowd = new FieldCrowd();
  const shown = new FieldShown();
  const milo = { x: 20, y: 0, z: 40, yaw: Math.PI };
  crowd.go(QUIET, milo, 1 / FPS);
  crowd.settle(QUIET, milo);
  for (let i = 1; i <= seconds * FPS; i++) {
    const now = i / FPS;
    milo.z -= speed / FPS;
    crowd.go({ ...QUIET, now, ...told }, milo, 1 / FPS);
    shown.go(crowd, 1 / FPS, calm);
    look(now);
  }
  return crowd;
}
const walkers = () => chapterView.people.filter(({ who }) => !FLIES.has(who));

describe("everybody in the field, in pictures", () => {
  it("has each of them once, where the rules have them, with their feet on the ground", () => {
    const crowd = field(1, () => {});
    expect(chapterView.people).toHaveLength(218);
    expect(new Set(chapterView.people.map(({ who }) => who)).size).toBe(218);
    for (const { who, x, y, z, yaw, world, hidden, size } of chapterView.people) {
      const { x: ax, y: ay, z: az, yaw: turned, world: from } = crowd.at(who);
      expect({ x, y, z, yaw, world, hidden, size }).toEqual({ x: ax, y: ay, z: az, yaw: turned, world: from, hidden: false, size: 1 });
    }
    for (const one of walkers()) expect(one.y).toBeCloseTo(FIELD_WORLD.groundHeight(one.x, one.z), 6);
    // There is nothing else in the picture that belongs to the sea or to the party.
    expect(chapterView.clouds).toEqual([]);
    expect(chapterView.puffs).toEqual([]);
    expect(chapterView.great).toBeNull();
    clearView();
    expect(chapterView.people).toEqual([]);
  });

  it("hides whoever's family has not come yet", () => {
    const crowd = new FieldCrowd();
    const shown = new FieldShown();
    const came = { ...CAME, ...Object.fromEntries(WORLD_IDS.slice(2).map((world) => [world, null])) } as Told["came"];
    crowd.go({ ...QUIET, came }, { x: 0, y: 0, z: 0, yaw: 0 }, 1 / FPS);
    shown.go(crowd, 1 / FPS, false);
    for (const { who, world, hidden } of chapterView.people) expect(hidden, who).toBe(!WORLD_IDS.slice(0, 2).includes(world));
  });

  it("lets them bounce along as they run, leaning into it, with soft knees whenever they touch down", () => {
    const seen = new Map<string, { highest: number; softest: number; knees: number }>();
    let [leans, rolls] = [0, 0];
    field(
      4,
      (now) => {
        if (now < 2) return;
        for (const { who, hop, landed, pitch, roll } of walkers()) {
          const mine = seen.get(who) ?? { highest: 0, softest: 0, knees: 0 };
          mine.highest = Math.max(mine.highest, hop);
          // On the ground their knees are soft, and up in the air they are not.
          if (hop < 0.02) mine.softest = Math.max(mine.softest, landed);
          if (hop > 0.07) mine.knees = Math.max(mine.knees, landed);
          seen.set(who, mine);
          leans = Math.max(leans, pitch);
          rolls = Math.max(rolls, Math.abs(roll));
          expect(pitch, who).toBeGreaterThanOrEqual(0);
          expect(pitch, who).toBeLessThan(0.2);
          expect(landed, who).toBeGreaterThanOrEqual(0);
          expect(landed, who).toBeLessThanOrEqual(1);
        }
      },
      { speed: 6.4 },
    );
    for (const [who, { highest, softest, knees }] of seen) {
      expect(highest, who).toBeGreaterThan(0.06);
      expect(highest, who).toBeLessThan(0.4);
      expect(softest, who).toBeGreaterThan(0.3);
      expect(knees, who).toBeLessThan(0.35);
    }
    expect(leans).toBeGreaterThan(0.05);
    expect(rolls).toBeGreaterThan(0.03);
    expect(rolls).toBeLessThan(0.12);
  });

  it("has them on one foot after the other as they bounce along, and lets the dragonflies fly level", () => {
    const sides = new Map<string, Set<number>>();
    field(
      4,
      (now) => {
        if (now < 2) return;
        for (const { who, roll } of chapterView.people) if (Math.abs(roll) > 0.02) sides.set(who, (sides.get(who) ?? new Set()).add(Math.sign(roll)));
      },
      { speed: 6.4 },
    );
    expect(walkers().filter(({ who }) => sides.get(who)?.size !== 2).map(({ who }) => who)).toEqual([]);
    for (const who of FLIES) expect(sides.has(who), who).toBe(false);
  });

  it("lets them land from a hop with soft knees, which are straight again at once", () => {
    const softest = new Map<string, number>();
    field(
      3.5,
      () => {
        for (const { who, hop, landed } of walkers()) if (hop < 0.02) softest.set(who, Math.max(softest.get(who) ?? 0, landed));
      },
      { told: { cheered: 0.3 } },
    );
    for (const { who, landed } of walkers()) {
      expect(softest.get(who), who).toBeGreaterThan(0.6);
      expect(landed, who).toBe(0);
    }
  });

  it("has nobody leaning, rolling or bouncing who stands", () => {
    // Somebody who still shifts from one foot to the other hardly leaves the ground.
    field(1, () => {
      for (const { who, hop, landed, pitch, roll } of walkers()) for (const [what, much] of Object.entries({ hop, landed, pitch, roll })) expect(Math.abs(much), `${who}: ${what}`).toBeLessThan(0.01);
    });
  });

  it("shows their hops for joy and their arms, higher than any bounce", () => {
    let [highest, arms] = [0, 0];
    field(
      3,
      () => {
        for (const { hop, lift } of chapterView.people) {
          highest = Math.max(highest, hop);
          arms = Math.max(arms, lift);
        }
      },
      { told: { cheered: 0.5 } },
    );
    expect(highest).toBeGreaterThan(0.5);
    expect(arms).toBeGreaterThan(0.9);
  });

  it("has them asleep as fast as they are, and nobody else", () => {
    const crowd = field(7, () => {}, { told: { dozes: 0.1 } });
    for (const { who, asleep } of chapterView.people) {
      expect(asleep, who).toBe(crowd.at(who).asleep);
      expect(asleep, who).toBe(FLIES.has(who) ? 0 : 1);
    }
  });

  it("with less motion lets nobody bounce, lean or roll as they run; a hop for joy stays one", () => {
    let highest = 0;
    field(
      4,
      (now) => {
        for (const { who, hop, landed, pitch, roll } of walkers()) {
          if (now < 1) expect([hop, landed, pitch, roll].map(Math.abs), who).toEqual([0, 0, 0, 0]);
          highest = Math.max(highest, hop);
        }
      },
      { speed: 6.4, calm: true, told: { cheered: 1 } },
    );
    expect(highest).toBeGreaterThan(0.5);
  });
});

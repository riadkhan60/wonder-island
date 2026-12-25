/**
 * Everybody in Friendship Field from picture to picture: where they are comes
 * from the rules (see fieldCrowd.ts), and here it is worked out how they carry
 * themselves. They bounce along with soft knees, lean into it the faster they
 * run, and sway from one foot to the other. No React in here.
 */
import type { FieldCrowd } from "@/game/chapter/fieldCrowd";
import { FLIERS, WALKERS } from "@/game/chapter/formations";
import { smoothstep } from "@/game/core/math";
import { chapterView } from "./chapterView";
import { newPerson, type Person } from "./crowdMeshes";

/** How far they lean into it and to either side at a full run, in radians, and between which speeds that grows. */
const RUNS = { leans: 0.12, sways: 0.075, from: 0.9, full: 5.5 } as const;
/** How soft their knees are as they bounce along and as they come down from a hop; from how high up on; and how quickly they are straight again. */
const KNEES = { running: 0.55, hopping: 0.9, below: 0.06, quick: 6, hop: 0.2 } as const;

/** What is remembered of somebody from the last picture. */
interface Before {
  bounce: number;
  /** Whether they were on their way down; and on which foot they are. */
  falls: boolean;
  foot: 1 | -1;
  /** How high they have been since they last stood on the ground. */
  high: number;
}

export class FieldShown {
  private readonly people: readonly Person[] = [...WALKERS, ...FLIERS].map(({ who }) => newPerson(who.id, who.world));
  private readonly before: readonly Before[] = this.people.map((_, i) => ({ bounce: 0, falls: false, foot: i % 2 ? 1 : -1, high: 0 }));

  /** On to the next picture, `dt` seconds after the last. With less motion wanted (`calm`) they only go along. */
  go(crowd: FieldCrowd, dt: number, calm: boolean): void {
    crowd.figures.forEach((figure, i) => {
      const [person, before] = [this.people[i], this.before[i]];
      const { x, y, z, yaw, lift, asleep, here, speed } = figure;
      Object.assign(person, { x, y, z, yaw, lift, asleep, hidden: !here });
      const bounce = calm ? 0 : figure.bounce;
      const runs = calm ? 0 : smoothstep(RUNS.from, RUNS.full, speed);
      // As they come off the ground again they are on the other foot.
      const falls = bounce < before.bounce;
      if (before.falls && !falls && bounce > 0) before.foot = before.foot === 1 ? -1 : 1;
      before.falls = falls || (before.falls && bounce === before.bounce);
      before.bounce = bounce;
      person.hop = Math.max(bounce, figure.hop);
      person.pitch = runs * RUNS.leans;
      person.roll = i < WALKERS.length ? before.foot * RUNS.sways * runs * Math.min(1, bounce / 0.12) : 0;

      const lands = person.hop < 0.02 && before.high > KNEES.hop;
      before.high = person.hop < 0.02 ? 0 : Math.max(before.high, person.hop);
      const straight = person.hop >= 0.02 ? 0 : Math.max(0, person.landed - KNEES.quick * dt);
      person.landed = Math.max(lands ? KNEES.hopping : straight, runs * KNEES.running * smoothstep(KNEES.below, 0, bounce));
    });
    Object.assign(chapterView, { people: this.people, clouds: NONE, great: null, puffs: NONE });
  }
}
const NONE: readonly never[] = [];

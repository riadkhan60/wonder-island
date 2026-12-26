/**
 * Everybody in Friendship Field from picture to picture: where they are comes
 * from the rules (see fieldCrowd.ts), and here it is worked out how they carry
 * themselves. They bounce along with soft knees, lean into it the faster they
 * run, and sway from one foot to the other; and to sleep they go down on their
 * bellies in the grass. No React in here.
 */
import type { Passenger } from "@/game/chapter/cast";
import type { FieldCrowd } from "@/game/chapter/fieldCrowd";
import { FLIERS, WALKERS } from "@/game/chapter/formations";
import { sizeOf } from "@/game/chapter/sizes";
import { smoothstep } from "@/game/core/math";
import { hashString } from "@/game/core/rng";
import { chapterView } from "./chapterView";
import { newPerson, type Person } from "./crowdMeshes";

/** How far they lean into it and to either side at a full run, in radians, and between which speeds that grows. */
const RUNS = { leans: 0.12, sways: 0.075, from: 0.9, full: 5.5 } as const;
/** How soft their knees are as they bounce along and as they come down from a hop; from how high up on; and how quickly they are straight again. */
const KNEES = { running: 0.55, hopping: 0.9, below: 0.06, quick: 6, hop: 0.2 } as const;

/** How far their heads sink in their sleep, and how far they lean over to a side of their own: the least and the most, in radians. */
const SLUMPS = { nods: [0.08, 0.2], leans: [0.05, 0.14] } as const;

/** How somebody lies when they are asleep: how far they have gone down, with their nose down and right side down, above 0. */
interface Asleep {
  down: number;
  pitch: number;
  roll: number;
}
function asleep(who: Passenger): Asleep {
  const own = (what: string, [least, most]: readonly [number, number]) => least + (most - least) * ((hashString(`${who.id} ${what}`) % 1000) / 999);
  const { legs } = sizeOf(who);
  return { down: legs, pitch: own("nods", SLUMPS.nods), roll: own("leans", SLUMPS.leans) * (hashString(who.id) % 2 ? 1 : -1) };
}

/** What is remembered of somebody from the last picture. */
interface Before {
  bounce: number;
  /** Whether they were on their way down; and on which foot they are. */
  falls: boolean;
  foot: 1 | -1;
  /** How high they have been since they last stood on the ground. */
  high: number;
}

const ALL = [...WALKERS, ...FLIERS].map(({ who }) => who);

export class FieldShown {
  private readonly people: readonly Person[] = ALL.map((who) => newPerson(who.id, who.world));
  private readonly lying: readonly Asleep[] = ALL.map(asleep);
  private readonly before: readonly Before[] = this.people.map((_, i) => ({ bounce: 0, falls: false, foot: i % 2 ? 1 : -1, high: 0 }));

  /** On to the next picture, `dt` seconds after the last. With less motion wanted (`calm`) they only go along. */
  go(crowd: FieldCrowd, dt: number, calm: boolean): void {
    crowd.figures.forEach((figure, i) => {
      const [person, before] = [this.people[i], this.before[i]];
      const { x, y, z, yaw, lift, here, speed } = figure;
      Object.assign(person, { x, y, z, yaw, lift, asleep: figure.asleep, hidden: !here });
      const bounce = calm ? 0 : figure.bounce;
      const runs = calm ? 0 : smoothstep(RUNS.from, RUNS.full, speed);
      // As they come off the ground again they are on the other foot.
      const falls = bounce < before.bounce;
      if (before.falls && !falls && bounce > 0) before.foot = before.foot === 1 ? -1 : 1;
      before.falls = falls || (before.falls && bounce === before.bounce);
      before.bounce = bounce;
      const up = Math.max(bounce, figure.hop);
      const sleeps = smoothstep(0, 1, figure.asleep);
      const { down, pitch, roll } = this.lying[i];
      person.hop = up - sleeps * down;
      person.pitch = runs * RUNS.leans + sleeps * pitch;
      person.roll = before.foot * RUNS.sways * runs * Math.min(1, bounce / 0.12) + sleeps * roll;

      const lands = up < 0.02 && before.high > KNEES.hop;
      before.high = up < 0.02 ? 0 : Math.max(before.high, up);
      const straight = up >= 0.02 ? 0 : Math.max(0, person.landed - KNEES.quick * dt);
      person.landed = Math.max(lands ? KNEES.hopping : straight, runs * KNEES.running * smoothstep(KNEES.below, 0, bounce));
    });
    Object.assign(chapterView, { people: this.people, clouds: NONE, great: null, puffs: NONE });
  }
}
const NONE: readonly never[] = [];
